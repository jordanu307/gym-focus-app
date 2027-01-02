// Logging a set from the camera: which set is next, the numbers to start from, and the + and − buttons.
import { isMain, lighter, setType } from "./settypes.js";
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
export const weightStep = () => 2.5;
// Where an empty weight box starts when you press +: an empty bar, or something light.
export const weightStart = (unit, bar) => (unit === "kg" ? (bar ? 20 : 5) : bar ? 45 : 10);

// What you type in one set fills the sets after it, so four sets of 100 × 10 only need typing once. It stops at the first
// set you changed yourself, leaves ticked sets and warm-ups alone, and keeps drop sets lighter. A new weight on any set moves
// the ones after it. Reps only come from the first set, so one rough set doesn't lower the goal for the next.
export function carryOn(sets, key, patch, unit) {
  const at = sets.findIndex((s) => s.key === key), was = sets[at], out = sets.map((s, i) => (i === at ? { ...s, ...patch } : s));
  if (at < 0 || !isMain(out[at].type)) return out;
  const first = !sets.slice(0, at).some((s) => isMain(s.type));
  for (const field of ["weight", "reps", "seconds"]) {
    if (!(field in patch) || patch[field] === was[field] || (field === "reps" && !first)) continue;
    let old = was[field], now = patch[field]; // what the next drop set is measured from
    for (let i = at + 1; i < out.length; i++) {
      const s = out[i], own = field === "weight" && setType(s.type).share, drop = s.type === "drop";
      if (s.type === "warmup" || (field === "reps" && !setType(s.type).alike && !isMain(s.type))) continue;
      const from = own ? lighter(drop ? old : was[field], s.type, unit) : was[field], to = own ? lighter(drop ? now : patch[field], s.type, unit) : patch[field];
      if (s.done) { if (drop) old = now = s[field]; continue; }
      if (s[field] != null && s[field] !== from) break;
      out[i] = { ...s, [field]: to };
      if (drop) { old = from; now = to; } else { old = was[field]; now = patch[field]; }
    }
  }
  return out;
}

// Changing what kind of set it is. A drop set or back-off set gets its lighter weight right away.
export function changeType(sets, key, type, unit) {
  const at = sets.findIndex((s) => s.key === key), set = sets[at];
  if (at < 0) return sets;
  const main = sets.slice(0, at).findLast((s) => isMain(s.type)), near = type === "drop" ? sets[at - 1] : main, from = near?.weight;
  const mine = setType(set.type).share ? lighter((set.type === "drop" ? sets[at - 1] : main)?.weight, set.type, unit) : main?.weight;
  const untouched = !set.done && (set.weight == null || set.weight === mine);
  const weight = untouched && from > 0 && type !== "warmup" ? lighter(setType(type).share ? from : main?.weight ?? from, type, unit) : set.weight;
  return sets.map((s, i) => (i === at ? { ...s, type, weight } : s));
}
