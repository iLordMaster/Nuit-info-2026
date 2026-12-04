import { run, transact } from "./idb";
import { CHUNK_SIZE, STORAGE_CAP_BYTES } from "./types";
const TOUCH_EVERY_MS = 6e4;
const MB = 1024 * 1024;
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (data) => toHex(await crypto.subtle.digest("SHA-256", data));
let isProtected = () => true;
const setProtection = (fn) => {
  isProtected = fn;
};
const uploadedHere = /* @__PURE__ */ new Set();
const lastTouch = /* @__PURE__ */ new Map();
async function getChunk(id) {
  const bytes = await run("chunks", "readonly", (s) => s.get(id));
  if (bytes && Date.now() - (lastTouch.get(id) ?? 0) > TOUCH_EVERY_MS) {
    lastTouch.set(id, Date.now());
    void touch(id, bytes.byteLength).catch((e) => console.warn("Could not record chunk use:", e));
  }
  return bytes;
}
const touch = (id, size) => transact(["chunks", "chunkMeta"], "readwrite", (tx) => {
  const exists = tx.objectStore("chunks").count(id);
  exists.onsuccess = () => {
    if (exists.result) tx.objectStore("chunkMeta").put({ id, size, lastAccess: Date.now() }, id);
  };
});
async function heldAmong(ids) {
  const held = new Set(await run("chunks", "readonly", (s) => s.getAllKeys()));
  return ids.filter((id) => held.has(id));
}
const storageUsed = async () => (await run("chunkMeta", "readonly", (s) => s.getAll())).reduce((n, m) => n + m.size, 0);
let writes = Promise.resolve();
function serial(fn) {
  const result = writes.then(fn);
  writes = result.catch(() => {
  });
  return result;
}
const store = (id, bytes) => transact(["chunks", "chunkMeta"], "readwrite", (tx) => {
  tx.objectStore("chunks").put(bytes, id);
  tx.objectStore("chunkMeta").put({ id, size: bytes.byteLength, lastAccess: Date.now() }, id);
});
const remove = (id) => transact(["chunks", "chunkMeta"], "readwrite", (tx) => {
  tx.objectStore("chunks").delete(id);
  tx.objectStore("chunkMeta").delete(id);
});
async function makeRoom(need) {
  const metas = await run("chunkMeta", "readonly", (s) => s.getAll());
  let used = metas.reduce((n, m) => n + m.size, 0);
  if (used + need <= STORAGE_CAP_BYTES) return true;
  const evictable = metas.filter((m) => !isProtected(m.id) && !uploadedHere.has(m.id)).sort((a, b) => a.lastAccess - b.lastAccess);
  if (used - evictable.reduce((n, m) => n + m.size, 0) + need > STORAGE_CAP_BYTES) return false;
  for (const m of evictable) {
    if (used + need <= STORAGE_CAP_BYTES) break;
    await remove(m.id);
    used -= m.size;
  }
  return true;
}
const deleteChunk = (id) => serial(() => remove(id));
const putChunk = (id, bytes) => serial(async () => {
  if (await run("chunks", "readonly", (s) => s.count(id))) return true;
  if (!await makeRoom(bytes.byteLength)) return false;
  await store(id, bytes);
  return true;
});
const chunkFile = (file) => serial(async () => {
  if (!await makeRoom(file.size)) {
    throw new Error(`Not enough storage space: each device keeps at most ${STORAGE_CAP_BYTES / MB} MB of articles`);
  }
  const ids = [];
  for (let offset = 0; offset < file.size; offset += CHUNK_SIZE) {
    const bytes = await file.slice(offset, offset + CHUNK_SIZE).arrayBuffer();
    const id = await sha256(bytes);
    uploadedHere.add(id);
    await store(id, bytes);
    ids.push(id);
  }
  return ids;
});
export {
  chunkFile,
  deleteChunk,
  getChunk,
  heldAmong,
  putChunk,
  setProtection,
  sha256,
  storageUsed
};
