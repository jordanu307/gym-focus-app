// The first account keeps the original phone data, including any workouts logged
// before sign-in. Later accounts each get their own local state AND sync history.
// Keep the chosen slot in memory too, so a tab cannot write into another tab's slot.
const SYNC = "spotter.sync.v1";
const CURRENT = "spotter.currentSlot";
let slot = "";
try { slot = localStorage.getItem(CURRENT) || ""; } catch { /* storage unavailable */ }

export const phoneKey = () => "spotter.v4" + slot;
export const readSync = () => JSON.parse(localStorage.getItem(SYNC + slot) || "null");
export const writeSync = saved => localStorage.setItem(SYNC + slot, JSON.stringify(saved));

export function selectAccount(id) {
  const first = JSON.parse(localStorage.getItem(SYNC) || "null");
  if (!first?.user) localStorage.setItem(SYNC, JSON.stringify({ user: id, done: {} }));
  // Old builds wrote at:null when switching into an empty account while still
  // holding the previous person's routines. Don't adopt that ambiguous copy.
  const next = (first?.user && first.user !== id) || first?.backup?.at === null ? "." + id : "";
  localStorage.setItem(CURRENT, next);
  if (slot === next) return false;
  slot = next;
  return true;
}
