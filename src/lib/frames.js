// Timelapse frames (small JPEGs) in IndexedDB, saved in chunks while you film so a long workout
// never piles up in memory and a reload doesn't lose what was already saved.
const DB = "spotter-timelapse";
const STORE = "chunks";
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
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  }));
}

const key = (workoutId, n) => `${workoutId}:${n}`;

export const saveChunk = (workoutId, n, blobs) => tx("readwrite", (s) => s.put(blobs, key(workoutId, n)));

export async function loadFrames(workoutId, chunks) {
  const out = [];
  for (let i = 0; i < chunks; i++) {
    const part = await tx("readonly", (s) => s.get(key(workoutId, i))).catch(() => null);
    if (part) out.push(...part);
  }
  return out;
}

export async function loadCover(workoutId) {
  const first = await tx("readonly", (s) => s.get(key(workoutId, 0))).catch(() => null);
  return first?.length ? first[Math.min(first.length - 1, 6)] : null;
}

export const deleteTimelapse = (workoutId, chunks) =>
  tx("readwrite", (s) => { for (let i = 0; i < chunks; i++) s.delete(key(workoutId, i)); });
