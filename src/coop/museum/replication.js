import { deleteChunk, heldAmong, setProtection, sha256 } from "./chunks";
import { catalogView } from "./data";
import { KNOWN_PEER_TTL_MS, REPLICATION_FACTOR } from "./types";
const RECONCILE_EVERY_MS = 45e3;
const SETTLE_MS = 3e3;
const LAST_SEEN_REFRESH_MS = 60 * 6e4;
const CLOCK_SKEW_MS = 5 * 6e4;
const knownPeersOf = (doc) => doc.getMap("knownPeers");
function recentDevices(doc, now = Date.now()) {
  const devices = [];
  for (const [key, p] of knownPeersOf(doc).entries()) {
    if (!p || p.peerId !== key || typeof p.lastSeen !== "number") continue;
    if (now - p.lastSeen < KNOWN_PEER_TTL_MS && p.lastSeen < now + CLOCK_SKEW_MS) devices.push(key);
  }
  return devices;
}
async function owners(chunkId, devices, r = REPLICATION_FACTOR) {
  const scored = await Promise.all(devices.map(async (d) => [await sha256(new TextEncoder().encode(chunkId + d)), d]));
  return scored.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0).slice(0, r).map(([, d]) => d);
}
function startReplication({ doc, deviceId, userId, ready, findHolders, fetchChunk, deviceOf }) {
  const known = knownPeersOf(doc);
  const touch = () => {
    const me = known.get(deviceId);
    if (!me || Date.now() - me.lastSeen > LAST_SEEN_REFRESH_MS) known.set(deviceId, { peerId: deviceId, lastSeen: Date.now() });
  };
  const run = async () => {
    await ready;
    touch();
    const articles = [...catalogView(doc).valid.values()];
    const all = [...new Set(articles.flatMap((a) => a.chunks))];
    const pinned = new Set(articles.filter((a) => a.uploaderId === userId).flatMap((a) => a.chunks));
    const devices = [.../* @__PURE__ */ new Set([...recentDevices(doc), deviceId])];
    const ownersOf = /* @__PURE__ */ new Map();
    for (const id of all) ownersOf.set(id, await owners(id, devices));
    const held = new Set(await heldAmong(all));
    const mine = all.filter((id) => ownersOf.get(id).includes(deviceId));
    const keep = /* @__PURE__ */ new Set([...mine, ...pinned]);
    setProtection((id) => keep.has(id));
    const toFetch = mine.filter((id) => !held.has(id));
    const dropCandidates = all.filter((id) => held.has(id) && !pinned.has(id) && !ownersOf.get(id).includes(deviceId));
    const holders = await findHolders([...toFetch, ...dropCandidates]);
    let fetched = 0;
    let unavailable = 0;
    let noSpace = 0;
    for (const id of toFetch) {
      const from = holders.get(id);
      if (!from?.length) {
        unavailable++;
        continue;
      }
      try {
        if ((await fetchChunk(id, from)).stored) fetched++;
        else noSpace++;
      } catch {
        unavailable++;
      }
    }
    let dropped = 0;
    for (const id of dropCandidates) {
      const holderDevices = new Set((holders.get(id) ?? []).map(deviceOf));
      if (ownersOf.get(id).every((d) => holderDevices.has(d))) {
        await deleteChunk(id);
        dropped++;
      }
    }
    return { referenced: all.length, owned: mine.length, fetched, dropped, unavailable, noSpace };
  };
  let running = null;
  const reconcile = () => running ??= run().finally(() => running = null);
  let timer;
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void reconcile().catch((e) => console.error("Replication failed:", e)), SETTLE_MS);
  };
  const interval = setInterval(soon, RECONCILE_EVERY_MS);
  const stopCatalog = catalogView(doc).subscribe(soon);
  void ready.then(() => {
    touch();
    soon();
  });
  const inspect = async (article) => {
    const devices = [.../* @__PURE__ */ new Set([...recentDevices(doc), deviceId])];
    const held = new Set(await heldAmong(article.chunks));
    const holders = await findHolders(article.chunks);
    return Promise.all(
      article.chunks.map(async (id) => {
        const chunkOwners = await owners(id, devices);
        const onlineDevices = new Set((holders.get(id) ?? []).map(deviceOf));
        return {
          id,
          copiesOnline: onlineDevices.size + (held.has(id) ? 1 : 0),
          ownersHolding: chunkOwners.filter((d) => d === deviceId ? held.has(id) : onlineDevices.has(d)).length,
          owners: chunkOwners.length,
          youHold: held.has(id),
          youOwn: chunkOwners.includes(deviceId)
        };
      })
    );
  };
  const stop = () => {
    clearTimeout(timer);
    clearInterval(interval);
    stopCatalog();
  };
  return { reconcile, soon, inspect, stop };
}
export {
  knownPeersOf,
  owners,
  recentDevices,
  startReplication
};
