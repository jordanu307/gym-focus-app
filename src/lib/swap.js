// Swapping an exercise for another one that trains the same muscle: the bench is taken, a machine is broken, or it just hurts.
import { EXERCISES } from "../data/exercises.js";
import { MOVES } from "../data/moves.js";
import { groupOf } from "../data/groups.js";
import { spotsOf } from "../data/spots.js";
import { INTERMEDIATE, levelOf } from "../data/levels.js";
import { canUse, suits } from "./focus.js";
import { metricsOf, parseMetrics } from "./stats.js";
import { isMain } from "./settypes.js";

const MOST = 6;
const ODD = /jump|hop|skip|bound|sprint|throw|slam|toss|clean|snatch|jerk|drag|sled|balance|stone|tire|drill/i;
const bare = (e) => e.name.toLowerCase().replace(/[^a-z]/g, "").replace(/s$/, "") + e.equipment;
// The best swaps, closest first: the same movement with other equipment, then another movement for the same part of the muscle,
// then anything else for that muscle. Only what you have the equipment for, and nothing that's already in the workout.
export function swapsFor(exId, { find, profile, taken = [], known = [] }) {
  const was = find(exId), coach = profile.coach || { equipment: "gym" }, level = levelOf(coach), { age } = parseMetrics(metricsOf(profile));
  const young = age !== null && age < 18, parts = spotsOf(was), skip = new Set([exId, ...taken]);
  const ok = (e) => e && !skip.has(e.id) && (e.kind === "time") === (was.kind === "time") && groupOf(e) === groupOf(was) && canUse(e, coach) && suits(e.id, level)
    && !(e.equipment === "Barbell" && (young || (was.equipment !== "Barbell" && (age === null || level < INTERMEDIATE))));
  const mine = Object.values(MOVES).filter((v) => v.tiers.flat().includes(exId)), side = mine[0]?.side;
  const same = mine.flatMap((v) => v.tiers.flat());
  const near = Object.values(MOVES).filter((v) => v.muscle === groupOf(was) && !mine.includes(v) && v.side === side).flatMap((v) => v.tiers.flat());
  // Jumps, throws and Olympic lifts are their own thing, and the library has some lifts twice.
  const odd = (e) => ODD.test(e.name), twin = (e) => bare(e) === bare(was);
  const light = (e) => was.kind === "weight" && e.kind !== "weight" && !/pull-?up|chin-?up|dip/i.test(e.name); // push-ups aren't much of a swap for a heavy bench, but better than nothing
  const score = (e) => 8 * (e.target === was.target) + 6 * (e.compound === was.compound) + 4 * (spotsOf(e).filter((s) => parts.includes(s)).length > 0) + 3 * !e.id.startsWith("fx-") + 2 * known.includes(e.id) + (e.equipment !== was.equipment) - 4 * (e.equipment === "Other");
  // A lift for the same target always beats one that only shares the bigger muscle: no leg curl when you swap a leg extension.
  const rest = [...new Set([...near.map(find), ...EXERCISES])].filter((e) => e && e.target === was.target).map((e) => [score(e) + 5 * near.includes(e.id), e]).sort((a, b) => b[0] - a[0]).map(([, e]) => e);
  const all = [...new Set([...same.map(find), ...rest])].filter((e) => ok(e) && !twin(e) && odd(e) <= odd(was));
  return [...all.filter((e) => !light(e)), ...all.filter(light)].slice(0, MOST).map((e) => e.id);
}

// The workout with one exercise swapped. Sets you already did stay with the old one, and the new one takes the sets that are left.
// make(n) gives the new exercise with n empty sets. It keeps your place, your superset and the kind of sets you planned.
export function swapExercise(exercises, key, make) {
  const was = exercises.find((x) => x.key === key);
  if (!was) return exercises;
  const done = was.sets.filter((s) => s.done), open = was.sets.filter((s) => !s.done && s.type !== "warmup");
  const plan = open.length ? open : was.sets.filter((s) => isMain(s.type)).slice(0, 1), fresh = make(plan.length || 1);
  const next = { ...fresh, ...(was.superset ? { superset: was.superset } : {}), sets: fresh.sets.map((s, i) => ({ ...s, type: plan[i]?.type || "normal" })) };
  return exercises.flatMap((x) => (x !== was ? [x] : done.length ? [{ ...was, sets: done }, next] : [next]));
}
