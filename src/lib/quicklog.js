// Logging a set from the camera: which set is next, the numbers to start from, and the + and − buttons.
const open = (ex) => ex.sets.some((s) => !s.done);

// The exercise you're on: the one you last touched, or the next one down the list with sets left.
export function onNow(exercises, key) {
  const at = exercises.findIndex((e) => e.key === key);
  if (at >= 0 && open(exercises[at])) return exercises[at];
  return exercises.slice(at + 1).find(open) || exercises.find(open) || null;
}

// "Warm-up", "Set 2 of 3": counted the way the sets table counts, where warm-ups aren't numbered.
export function setLabel(sets, i) {
  const warm = sets[i].type === "warmup", same = sets.filter((s) => (s.type === "warmup") === warm);
  const n = same.indexOf(sets[i]) + 1;
  return warm ? (same.length > 1 ? `Warm-up ${n} of ${same.length}` : "Warm-up") : `Set ${n} of ${same.length}`;
}

// Numbers to show for a set before you've typed any. They start from the same set last time. If you changed
// something today (went 5 lb heavier on set 1), the next sets follow by the same amount.
export function suggestSet(set, before, last, lastBefore) {
  const pick = (field) => {
    if (set[field] != null) return set[field];
    const now = before?.[field], then = last?.[field], thenBefore = lastBefore?.[field];
    if (now == null) return then ?? null;
    if (then == null || thenBefore == null || field !== "weight") return field === "reps" && then != null ? then : now;
    return Math.max(0, +(now + then - thenBefore).toFixed(2));
  };
  return { weight: pick("weight"), reps: pick("reps"), seconds: pick("seconds"), miles: set.miles ?? null };
}

// One tap on + or −. A number that's between steps lands on the next step (137 goes to 140, or down to 135).
export function stepBy(value, step, dir, start = step) {
  if (value == null) return start;
  const at = value / step, near = Math.round(at);
  const next = Math.abs(at - near) < 1e-6 ? near + dir : dir > 0 ? Math.ceil(at) : Math.floor(at);
  return Math.max(0, +(next * step).toFixed(2));
}
export const weightStep = (unit) => (unit === "kg" ? 2.5 : 5);
