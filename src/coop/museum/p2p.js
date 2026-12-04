import * as Y from "yjs";
import { IndexeddbPersistence } from "y-indexeddb";
import { joinRoom } from "@trystero-p2p/mqtt";
import { APP_ID } from "./types";
import { getChunk, heldAmong, putChunk, sha256 } from "./chunks";
import { startReplication } from "./replication";
import { seedPublicArticles } from "./public-articles";
const ASK_TIMEOUT_MS = 3e3;
const CHUNK_TIMEOUT_MS = 15e3;
const PARALLEL_DOWNLOADS = 4;
const GET_LIMIT = 100;
const GET_WINDOW_MS = 1e4;
const MAX_HAVE_IDS = 1e4;
const RETRY_DELAYS_MS = [2e3, 4e3, 8e3];
const RESYNC_EVERY_MS = 3e4;
const RELAY_URLS = ["wss://public:public@public.cloud.shiftr.io", "wss://test.mosquitto.org:8081/mqtt"];
const env = import.meta.env;
const TURN_CONFIG = env.VITE_TURN_URL ? [{ urls: env.VITE_TURN_URL.split(",").map((u) => u.trim()), username: env.VITE_TURN_USERNAME, credential: env.VITE_TURN_CREDENTIAL }] : void 0;
function getDeviceId() {
  let id = localStorage.getItem("peerId");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("peerId", id);
  }
  return id;
}
function connect(roomId, selfId, token, existingDoc) {
  const deviceId = getDeviceId();
  const doc = existingDoc ?? new Y.Doc();
  const persistence = doc.persistence ?? new IndexeddbPersistence(`museum-${roomId}`, doc);
  if (token) {
    void persistence.whenSynced.then(() => {
      const profiles = doc.getMap("profiles");
      if (profiles.get(selfId) !== token) profiles.set(selfId, token);
    });
  }
  const room = joinRoom({ appId: APP_ID, relayConfig: { urls: env.VITE_MQTT_URLS ? env.VITE_MQTT_URLS.split(",").map(url => url.trim()).filter(Boolean) : RELAY_URLS }, turnConfig: TURN_CONFIG }, roomId);
  const updateAction = room.makeAction("yjs");
  const stateVectorAction = room.makeAction("yjs-sv");
  const helloAction = room.makeAction("hello");
  const haveAction = room.makeAction("have", { kind: "request" });
  const getAction = room.makeAction("get", { kind: "request" });
  const peerUsers = /* @__PURE__ */ new Map();
  const peerDevices = /* @__PURE__ */ new Map();
  const listeners = /* @__PURE__ */ new Set();
  const notify = () => listeners.forEach((fn) => fn());
  const onPeersChange = (fn) => {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  };
  const sendUpdate = (update, target) => {
    void updateAction.send(update, { target }).catch((error) => {
      console.error("Failed to send P2P update:", error);
    });
  };
  const handleLocalUpdate = (update, origin) => {
    if (origin !== "remote") sendUpdate(update);
  };
  doc.on("update", handleLocalUpdate);
  const stopReceivingUpdates = updateAction.onMessage((update) => {
    Y.applyUpdate(doc, update, "remote");
  });
  const stopStateVector = stateVectorAction.onMessage((stateVector, { peerId }) => {
    sendUpdate(Y.encodeStateAsUpdate(doc, stateVector), peerId);
  });
  const stopHello = helloAction.onMessage((msg, { peerId }) => {
    peerUsers.set(peerId, msg.userId);
    if (typeof msg.deviceId === "string") peerDevices.set(peerId, msg.deviceId);
    notify();
    replication.soon();
  });
  const served = /* @__PURE__ */ new Map();
  const allowGet = (peerId) => {
    const now = Date.now();
    const recent = (served.get(peerId) ?? []).filter((t) => now - t < GET_WINDOW_MS);
    const ok = recent.length < GET_LIMIT;
    if (ok) recent.push(now);
    served.set(peerId, recent);
    return ok;
  };
  const stopHave = haveAction.onRequest((ids) => {
    if (!Array.isArray(ids) || ids.length > MAX_HAVE_IDS) throw new Error("Bad request");
    return heldAmong(ids.filter((id) => typeof id === "string"));
  });
  const stopGet = getAction.onRequest(async (id, { peerId }) => {
    if (typeof id !== "string") throw new Error("Bad request");
    if (!allowGet(peerId)) throw new Error("Rate limited, slow down");
    const bytes = await getChunk(id);
    if (!bytes) throw new Error("Chunk not held");
    return bytes;
  });
  const fetchChunk = async (id, holders) => {
    for (let round = 0; round <= RETRY_DELAYS_MS.length; round++) {
      if (round) await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[round - 1]));
      for (const peerId of [...holders].sort(() => Math.random() - 0.5)) {
        try {
          const bytes = await getAction.request(id, { target: peerId, timeoutMs: CHUNK_TIMEOUT_MS });
          if (await sha256(bytes) !== id) {
            console.warn(`Corrupted chunk ${id} from ${peerId}, trying another holder`);
            continue;
          }
          const stored = await putChunk(id, bytes);
          return { bytes, stored };
        } catch (error) {
          console.warn(`Peer ${peerId} could not send chunk ${id}:`, error);
        }
      }
    }
    throw new Error("No holder online for part of this article");
  };
  const findHolders = async (ids) => {
    const holders = /* @__PURE__ */ new Map();
    const targets = Object.keys(room.getPeers());
    if (!ids.length || !targets.length) return holders;
    const replies = await haveAction.requestMany(ids, { targets, timeoutMs: ASK_TIMEOUT_MS });
    for (const reply of replies) {
      if (reply.status !== "fulfilled" || !Array.isArray(reply.value)) continue;
      for (const id of reply.value) holders.set(id, [...holders.get(id) ?? [], reply.peerId]);
    }
    return holders;
  };
  const fetchArticle = async (article, onProgress) => {
    const held = new Set(await heldAmong(article.chunks));
    const fetched = /* @__PURE__ */ new Map();
    const missing = [...new Set(article.chunks)].filter((id) => !held.has(id));
    onProgress(0, missing.length);
    if (missing.length) {
      const holders = await findHolders(missing);
      if (missing.some((id) => !holders.has(id))) throw new Error("No holder online for part of this article");
      let next = 0;
      let done = 0;
      const worker = async () => {
        while (next < missing.length) {
          const id = missing[next++];
          fetched.set(id, (await fetchChunk(id, holders.get(id))).bytes);
          onProgress(++done, missing.length);
        }
      };
      await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, worker));
    }
    const parts = await Promise.all(article.chunks.map(async (id) => fetched.get(id) ?? getChunk(id)));
    if (parts.some((p) => !p)) throw new Error("A chunk disappeared from local storage");
    return new Blob(parts, { type: article.mime });
  };
  const replication = startReplication({
    doc,
    deviceId,
    userId: selfId,
    ready: persistence.whenSynced,
    findHolders,
    fetchChunk,
    deviceOf: (peerId) => peerDevices.get(peerId)
  });
  void seedPublicArticles(doc, persistence.whenSynced);
  const stopPeerJoin = room.onPeerJoin(({ peerId }) => {
    void stateVectorAction.send(Y.encodeStateVector(doc), { target: peerId }).catch((error) => {
      console.error("Failed to send state vector:", error);
    });
    void helloAction.send({ userId: selfId, deviceId, token }, { target: peerId }).catch((error) => {
      console.error("Failed to send hello:", error);
    });
  });
  const resync = setInterval(() => {
    if (!Object.keys(room.getPeers()).length) return;
    void stateVectorAction.send(Y.encodeStateVector(doc)).catch((error) => {
      console.error("Failed to send state vector:", error);
    });
  }, RESYNC_EVERY_MS);
  const stopPeerLeave = room.onPeerLeave(({ peerId }) => {
    peerUsers.delete(peerId);
    peerDevices.delete(peerId);
    served.delete(peerId);
    notify();
    replication.soon();
  });
  const destroy = async () => {
    doc.off("update", handleLocalUpdate);
    stopReceivingUpdates();
    stopStateVector();
    stopHello();
    stopHave();
    stopGet();
    stopPeerJoin();
    stopPeerLeave();
    replication.stop();
    clearInterval(resync);
    listeners.clear();
    try {
      await Promise.all([room.leave(), persistence.destroy()]);
    } finally {
      doc.destroy();
    }
  };
  return { selfId, deviceId, doc, room, persistence, peerUsers, onPeersChange, fetchArticle, replication, destroy };
}
export {
  connect,
  getDeviceId
};
