// A small tip during the workout, only when a set clearly went wrong (or the weight is clearly too light). Most workouts
// should never see one. Returns null, or { kind, title, body, yes, weight | reps }.
//   Taking 5 to 15% off is what studies use to keep reps up over several sets (Willardson 2010).
//   More weight is only ever suggested to adults. Under 18, or no birthday, weight goes up between workouts (exerciseTarget).
import { isMain } from "./settypes.js";
import { fmtClock, fmtWeight, setSeconds } from "./stats.js";

const inc = (weight, unit) => (unit === "kg" || weight < 30 ? 2.5 : 5);
const less = (weight, by, unit) => { const k = inc(weight, unit); return Math.max(k, Math.min(weight - k, Math.floor((weight * by) / k + 1e-6) * k)); };

// ex: the exercise with the set ticked. last: the same set last time. rest: the rest you were meant to take before it.
export function nudge({ ex, e, set, last = null, unit, rest = 0, adult = false }) {
  if (!isMain(set.type) || !set.reps || e.kind === "time" || /assisted/i.test(e.name)) return null;
  const at = ex.sets.findIndex((s) => s.key === set.key);
  if (!ex.sets.slice(at + 1).some((s) => !s.done && isMain(s.type))) return null; // nothing left to change
  const before = ex.sets.slice(0, at).findLast((s) => s.done && isMain(s.type) && s.reps > 0), weight = set.weight || 0;
  const lift = e.kind === "weight" && weight > 0;
  const fell = (from) => from - set.reps >= 3 && set.reps <= from * 0.7;

  if (before && weight >= (before.weight || 0) && fell(before.reps)) {
    const took = set.doneAt && before.doneAt ? (set.doneAt - before.doneAt) / 1000 - setSeconds(set) : null;
    // Under 15 seconds means both sets were ticked late, which says nothing about the rest.
    if (rest >= 60 && took >= 15 && took < rest * 0.6) return { kind: "rest", title: "That was a short rest", body: `You took ${fmtClock(took * 1000)}. Give this one longer.`, yes: "Add 30 sec" };
    if (!lift) return { kind: "reps", reps: set.reps, title: "That one was tough", body: `Aim for ${set.reps} on the next set.`, yes: `Use ${set.reps} reps` };
    const to = less(weight, set.reps <= before.reps * 0.5 ? 0.85 : 0.925, unit);
    return to < weight ? { kind: "lighter", weight: to, title: "That one was tough", body: `Try ${fmtWeight(to)} ${unit} on the next set.`, yes: `Use ${fmtWeight(to)} ${unit}` } : null;
  }
  // First set: you went heavier than last time and it was too much.
  if (!before && lift && last?.weight > 0 && last.weight < weight && last.reps > 0 && fell(last.reps))
    return { kind: "lighter", weight: last.weight, title: "That was a big jump", body: `Last time was ${fmtWeight(last.weight)} ${unit}. Go back to it for now.`, yes: `Use ${fmtWeight(last.weight)} ${unit}` };
  // Two sets in a row with lots of reps left in the tank.
  if (adult && lift && e.compound && before && set.type === "normal" && weight === before.weight && before.reps >= 15 && set.reps >= Math.max(15, before.reps) && !(set.rpe >= 8)) {
    const k = inc(weight, unit), to = +(Math.max(1, Math.round((weight * 0.05) / k)) * k + weight).toFixed(2);
    if (to <= weight * 1.1) return { kind: "heavier", weight: to, title: "Looking easy", body: `Try ${fmtWeight(to)} ${unit} on the next set.`, yes: `Use ${fmtWeight(to)} ${unit}` };
  }
  return null;
}
