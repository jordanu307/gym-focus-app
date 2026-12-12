// Timelapse frames (small JPEGs), stored in IndexedDB so they survive reloads.
const DB = "spotter-frames";
const STORE = "frames";
let dbp;

function db() {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function tx(mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(out?.result ?? out);
    t.onerror = () => reject(t.error);
  }));
}

const key = (sessionId, setIdx) => `${sessionId}:${setIdx}`;

export const saveFrames = (sessionId, setIdx, blobs) => tx("readwrite", (s) => s.put(blobs, key(sessionId, setIdx)));
export const loadFrames = (sessionId, setIdx) => tx("readonly", (s) => s.get(key(sessionId, setIdx))).then((r) => r || []);
export const deleteFrames = (sessionId, sets) =>
  tx("readwrite", (s) => { for (let i = 0; i < sets; i++) s.delete(key(sessionId, i)); });
