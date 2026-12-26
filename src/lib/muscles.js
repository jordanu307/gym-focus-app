// Which muscles a workout (or a month of them) trained, for the body picture. Each working set counts
// once for the muscle the exercise is for, and lights up the assisting muscles at half strength.
import { muscleFocus } from "../data/muscleFocus.js";
import { MUSCLES } from "../data/exercises.js";
import { isWork } from "./stats.js";

// Returns { groups: [{ id, name, sets, regions }], regions: { region: amount }, idle: [names] }, most first.
export function trainedMuscles(workouts, find) {
  const groups = {}, regions = {};
  for (const w of workouts) for (const ex of w.exercises) {
    const n = ex.sets.filter(isWork).length;
    if (!n) continue;
    const e = find(ex.exId), focus = muscleFocus(e);
    const g = (groups[e.muscle] ??= { id: e.muscle, sets: 0, regions: {} });
    g.sets += n;
    for (const [list, share] of [[focus.primary, 1], [focus.secondary, 0.5]]) for (const r of list) {
      regions[r] = (regions[r] || 0) + n * share;
      if (share === 1) g.regions[r] = (g.regions[r] || 0) + n;
    }
  }
  const known = MUSCLES.filter((m) => m.id !== "cardio");
  return {
    regions,
    groups: MUSCLES.filter((m) => groups[m.id]).map((m) => ({ ...groups[m.id], name: m.name })).sort((a, b) => b.sets - a.sets),
    idle: known.filter((m) => !groups[m.id]).map((m) => m.name),
  };
}

// Four shades, compared with the muscle that worked most.
export const shade = (amount, max) => (!amount || !max ? 0 : Math.max(1, Math.ceil((4 * amount) / max)));
