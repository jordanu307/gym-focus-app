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

// An account that was deleted leaves its workouts on the phone (`gone` counts how often we've asked about them).
export function leftBehind() {
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(SYNC) || key === SYNC + slot) continue;
    try {
      const from = key.slice(SYNC.length), gone = JSON.parse(localStorage.getItem(key))?.gone, state = gone > 0 && gone < 3 && JSON.parse(localStorage.getItem("spotter.v4" + from));
      if (state?.workouts?.length || state?.routines?.length) return { from, gone, state };
    } catch { /* not ours to read */ }
  }
  return null;
}
// Added to the account you're in now: that copy is empty from here on. Or you said no: ask once more another day, then never.
export function settle({ from, gone }, added) {
  const key = SYNC + from;
  localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)), gone: added ? 9 : gone + 1 }));
  if (added) localStorage.removeItem("spotter.v4" + from);
}
