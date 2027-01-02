// Training styles: how the sets in your plan are done. Each one only changes workouts Spotter wrote, when you start them, and
// leaves alone any exercise whose sets you set up yourself. Going up over time (the Target line) works with all of them.
//   bars: the little picture, one number per set. 1 is your full weight.
//   adult: only offered from 18, because those sets are heavier or go closer to the limit.
import { metricsOf, parseMetrics } from "./stats.js";

export const STYLES = [
  { id: "steady", name: "Progressive overload", line: "Same weight every set. Beat last time by a little.", bars: [1, 1, 1] },
  { id: "top", name: "Top set", line: "One heavy set first, then lighter sets with more reps.", bars: [1, .72, .72], adult: true },
  { id: "drop", name: "Drop sets", line: "On smaller lifts, lower the weight after your last set and keep going.", bars: [1, 1, 1, .6], adult: true },
  { id: "superset", name: "Supersets", line: "Two smaller lifts back to back, so you finish sooner.", bars: [1, .8, 1, .8] },
];
export const stylesFor = (profile) => { const { age } = parseMetrics(metricsOf(profile)); return STYLES.filter((s) => !s.adult || age >= 18); };
export const styleOf = (profile) => stylesFor(profile).find((s) => s.id === profile.style) || STYLES[0];

const plain = (x) => !x.timed && x.sets.every((s) => !s.type || s.type === "normal");
// The exercises of a workout in this style. find: an exercise by its id.
export function inStyle(exercises, style, find) {
  const lift = (x) => plain(x) && find(x.exId).kind === "weight";
  if (style === "top") return exercises.map((x) => (lift(x) && find(x.exId).compound && x.sets.length > 1 ? { ...x, sets: x.sets.map((s, i) => (i ? { ...s, type: "backoff" } : s)) } : x));
  if (style === "drop") return exercises.map((x) => (lift(x) && !find(x.exId).compound && x.sets.length > 1 ? { ...x, sets: [...x.sets, { type: "drop" }] } : x));
  if (style !== "superset" || exercises.some((x) => x.superset)) return exercises;
  // Pairs: each smaller lift with the next one for a different muscle. Big lifts keep their full rest.
  const out = [], left = [...exercises], small = (x) => plain(x) && !find(x.exId).compound && find(x.exId).kind !== "time";
  for (let letter = 0; left.length;) {
    const x = left.shift(), at = small(x) ? left.findIndex((y) => small(y) && find(y.exId).target !== find(x.exId).target) : -1;
    if (at < 0) { out.push(x); continue; }
    const superset = "ABCDEFGH"[letter++];
    out.push({ ...x, superset }, { ...left.splice(at, 1)[0], superset });
  }
  return out;
}
