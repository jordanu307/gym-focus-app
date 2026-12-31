import test from "node:test";
import assert from "node:assert/strict";
import { ALL_SPOTS, SPOTS, findSpot, spotsOf } from "../src/data/spots.js";
import { EXERCISES, findExercise as find } from "../src/data/exercises.js";
import { regions } from "../src/data/muscleRegions.js";
import { BUILD, buildRegions } from "../src/lib/goals.js";
import { canUse, focusPlan } from "../src/lib/focus.js";
import { missedSpots } from "../src/lib/spots.js";
import { gradeWorkout } from "../src/lib/grade.js";
import { stretches } from "../src/data/stretches.js";

const now = new Date(2026, 11, 30, 18).getTime(), day = 864e5;
const workout = (ids, ago = 0, n = 3) => ({ id: ids.join() + ago, unit: "lb", startedAt: now - ago - 3600e3, endedAt: now - ago, exercises: ids.map((exId) => ({ exId, sets: Array.from({ length: n }, () => ({ type: "normal", weight: 100, reps: 8, done: true })) })) });
const profile = (more = {}) => ({ unit: "lb", weekGoal: 3, sessionMinutes: 60, coach: { goal: "muscle", experience: "regular", equipment: "gym", pushups: 10, metrics: { units: "us", age: "24" } }, ...more });
const check = (more = {}) => ({ sore: [], pain: false, feel: "", focus: [], picks: [], ...more });
const plan = (ids, spots, coach = {}) => focusPlan(ids, [], { ...profile(), coach: { ...profile().coach, ...coach } }, check({ spots }), find, stretches, now);

test("every part has a muscle, a place on the body and exercises that really train it", () => {
  assert.deepEqual(Object.keys(SPOTS), BUILD.map((b) => b.id));
  assert.equal(new Set(ALL_SPOTS.map((s) => s.id)).size, ALL_SPOTS.length);
  for (const s of ALL_SPOTS) {
    assert.ok(s.regions.every((r) => regions[r]), s.id);
    assert.ok(s.moves.length >= 2, s.id);
    for (const id of s.moves) assert.ok(EXERCISES.some((e) => e.id === id) && spotsOf(find(id)).includes(s.id), `${id} isn't a ${s.label} exercise`);
  }
  for (const e of EXERCISES) assert.ok(spotsOf(e).every(findSpot), e.name);
  // Every muscle has at least one part anyone can train at home.
  for (const m in SPOTS) assert.ok(SPOTS[m].some((s) => s.moves.some((id) => canUse(find(id), { equipment: "db", pushups: 10 }))), m);
});
test("exercises land on the right part", () => {
  const at = (id) => spotsOf(find(id));
  assert.deepEqual(at("bench-bb"), ["midChest"]); assert.deepEqual(at("incline-bench-db"), ["upperChest"]);
  assert.deepEqual(at("incline-curl"), ["bicepsLong"]); assert.deepEqual(at("preacher-curl"), ["bicepsShort"]); assert.deepEqual(at("curl-db"), ["bicepsLong", "bicepsShort"]);
  assert.deepEqual(at("fx-push-ups_with_feet_elevated"), ["upperChest"]); assert.deepEqual(at("fx-incline_push-up"), ["lowerChest"]);
  assert.deepEqual(at("treadmill"), []);
});
test("picked parts lead the workout and every exercise still fits the muscle", () => {
  const upper = plan(["chest"], ["upperChest"]);
  assert.equal(upper.exercises[0].spot, "Upper chest");
  assert.ok(upper.exercises.filter((x) => x.spot).length >= 2 && upper.exercises.length >= 3, JSON.stringify(upper.exercises.map((x) => x.exId)));
  assert.ok(upper.exercises.every((x) => find(x.exId).muscle === "chest"));
  const arms = plan(["arms"], ["bicepsLong", "tricepsLong"]);
  assert.deepEqual(new Set(arms.exercises.slice(0, 2).map((x) => x.spot)), new Set(["Biceps long head", "Triceps long head"]));
  assert.ok(plan(["chest"], []).exercises.every((x) => !x.spot));
  // A part of a muscle you didn't pick today changes nothing.
  assert.deepEqual(plan(["chest"], ["bicepsLong"]).exercises.map((x) => x.exId), plan(["chest"], []).exercises.map((x) => x.exId));
  // No equipment for it: say so, and still make a workout.
  const home = plan(["legs"], ["midQuads"], { equipment: "home" });
  assert.ok(home.exercises.length && home.notes.some((n) => /Middle quads needs equipment/.test(n)));
});
test("only bench press: next time adds a part of the chest you missed", () => {
  const only = workout(["bench-bb"]);
  const [a, ...rest] = missedSpots(only, [], find, {});
  assert.deepEqual([a.label, a.exId, rest.length], ["Upper chest", "incline-bench-bb", 0]); // same equipment as the bench press
  assert.equal(missedSpots(only, [], find, profile())[0].exId, "incline-bench-db");
  // Trained two days ago: move on to the next part. Trained long ago: back to upper chest.
  assert.equal(missedSpots(only, [workout(["incline-bench-bb"], 2 * day)], find, profile())[0].label, "Lower chest");
  assert.equal(missedSpots(only, [workout(["incline-bench-bb"], 9 * day)], find, profile())[0].label, "Upper chest");
  // If you picked exact parts, only those are suggested.
  assert.equal(missedSpots(only, [], find, profile({ spots: ["lowerChest"] }))[0].label, "Lower chest");
  assert.deepEqual(missedSpots(only, [], find, profile({ spots: ["midChest"] })), []);
  assert.deepEqual(missedSpots(workout(["treadmill"]), [], find, profile()), []);
  assert.equal(gradeWorkout(only, [], find, {}).missed[0].label, "Upper chest");
});
test("the body picture shows only the parts you picked", () => {
  assert.deepEqual(Object.keys(buildRegions(["chest"])), ["upperPec", "pec"]);
  assert.deepEqual(Object.keys(buildRegions(["chest", "calves"], ["upperChest"])), ["upperPec", "gastroc", "soleus"]);
});
