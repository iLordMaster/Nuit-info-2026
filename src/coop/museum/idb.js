const STORES = ["chunks", "session", "chunkMeta"];
let dbPromise;
const openDb = () => dbPromise ??= new Promise((resolve, reject) => {
  const req = indexedDB.open("museum", 2);
  req.onupgradeneeded = (event) => {
    const db = req.result;
    for (const name of STORES) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
    if (event.oldVersion === 1) {
      const tx = req.transaction;
      const meta = tx.objectStore("chunkMeta");
      const cursorReq = tx.objectStore("chunks").openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (!cursor) return;
        meta.put({ id: cursor.key, size: cursor.value.byteLength, lastAccess: 0 }, cursor.key);
        cursor.continue();
      };
    }
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
function run(store, mode, fn) {
  return openDb().then(
    (db) => new Promise((resolve, reject) => {
      const req = fn(db.transaction(store, mode).objectStore(store));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    })
  );
}
function transact(stores, mode, fn) {
  return openDb().then(
    (db) => new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      fn(tx);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    })
  );
}
export {
  run,
  transact
};
