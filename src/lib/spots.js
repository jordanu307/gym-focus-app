// "You only did bench press: add an incline press for upper chest." Finds the parts of a muscle a workout missed,
// and an exercise for each with equipment you have.
import { SPOTS, spotsOf } from "../data/spots.js";
import { canUse } from "./focus.js";
import { isWork } from "./stats.js";

const RECENT = 6 * 864e5; // trained in the last six days still counts, so nobody is told to do everything at once
const groupOf = (id) => Object.keys(SPOTS).find((m) => SPOTS[m].some((s) => s.id === id));

export function missedSpots(w, history, find, profile, most = 2) {
  const count = {}, hit = new Set(), done = new Set(w.exercises.map((x) => x.exId)), gear = new Set(["Bodyweight"]);
  const each = (workout, fn) => workout.exercises.forEach((ex) => { const n = ex.sets.filter(isWork).length; if (n) fn(find(ex.exId), n); });
  each(w, (e, n) => {
    gear.add(e.equipment);
    const spots = spotsOf(e); spots.forEach((id) => hit.add(id));
    if (spots.length) { const m = groupOf(spots[0]); count[m] = (count[m] || 0) + n; }
  });
  for (const h of history) if (h.id !== w.id && h.startedAt < w.startedAt)
    each(h, (e) => { gear.add(e.equipment); if (h.startedAt > w.startedAt - RECENT) spotsOf(e).forEach((id) => hit.add(id)); });
  const coach = profile?.coach, wanted = profile?.spots || [];
  const can = (id) => { const e = find(id); return !done.has(id) && (coach ? canUse(e, coach) : gear.has(e.equipment)); };
  const out = [];
  // The muscle you trained most comes first. If you picked exact parts for it, only those count.
  for (const m of Object.keys(count).sort((a, b) => count[b] - count[a])) {
    const mine = SPOTS[m].filter((s) => wanted.includes(s.id));
    const spot = (mine.length ? mine : SPOTS[m].filter((s) => s.key)).find((s) => !hit.has(s.id) && s.moves.some(can));
    if (spot) out.push({ spot: spot.id, label: spot.label, exId: spot.moves.find(can) });
  }
  return out.slice(0, most);
}
