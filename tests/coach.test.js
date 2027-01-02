import { BUILD, buildRegions } from "../src/lib/goals.js";
import { regions } from "../src/data/muscleRegions.js";
import test from "node:test";
import assert from "node:assert/strict";
import { dailyPlan, movements, parseMetrics, switchUnits } from "../src/lib/stats.js";
import { findExercise } from "../src/data/exercises.js";
import { stretches } from "../src/data/stretches.js";

const now = new Date(2026, 11, 16, 12).getTime();
const workout = (days, exId, type = "normal") => ({
  endedAt: now - days * 864e5, startedAt: now - days * 864e5 - 60000,
  exercises: [{ exId, sets: [{ done: true, type }] }],
});
const plan = (check = {}, workouts = [], coach = {}, profile = {}) =>
  dailyPlan(workouts, { weekGoal: 3, coach: { goal: "strength", equipment: "gym", experience: "regular", ...coach }, ...profile },
    { sore: [], ...check }, findExercise, stretches, now);
const ids = p => p.exercises.map(e => e.exId);

test("goal, equipment, comfort and time affect the suggested routine", () => {
  assert.equal(ids(plan())[0], "leg-press");
  assert.equal(ids(plan({}, [], {goal:"muscle"}))[0], "cable-row");
  assert.equal(ids(plan({}, [], {goal:"habit"})).length, 3);
  const home = { equipment: "home", experience: "new" };
  assert.ok(plan({}, [], home).exercises.every(e => findExercise(e.exId).equipment === "Bodyweight" && e.sets.length === 1));
  assert.ok(!ids(plan({}, [], home)).includes("push-up"));
  assert.ok(ids(plan({}, [], {...home, pushups:true})).includes("push-up"));
  assert.equal(ids(plan({}, [], {}, {sessionMinutes:10})).length, 1);
});
test("recent training changes priority and yesterday's work excludes moves", () => {
  assert.ok(!ids(plan({}, [workout(1,"leg-press")])).includes("leg-press"));
  assert.notEqual(ids(plan({}, [workout(2,"leg-press")]))[0], "leg-press");
  assert.equal(ids(plan({}, [workout(1,"leg-press","warmup")]))[0], "leg-press");
  assert.deepEqual(ids(plan({}, [workout(4,"leg-press")])), ids(plan()));
});
test("sore muscles are left out and pain stops training, but nobody is told to rest", () => {
  assert.ok(!ids(plan({sore:["triceps"]})).includes("chest-press-m"));
  assert.ok(!ids(plan({sore:["biceps"]})).includes("cable-row"));
  for (const p of [plan({pain:true}), plan({sore:Object.keys(stretches)})]) assert.deepEqual(ids(p), []);
  for (const p of [plan({},[workout(0,"curl-db")]), plan({},[workout(1,"curl-db")], {}, {weekGoal:1})]) assert.ok(ids(p).length > 1);
});
test("a last workout that was too much reduces volume", () => {
  const p = plan({feel:"much"});
  assert.equal(p.exercises.length, 2);
  assert.ok(p.exercises.every(e => e.sets.length === 1));
  assert.deepEqual(ids(plan({feel:"hard"})), ids(plan()));
});

test("optional measurements validate independently and convert in both directions", () => {
  assert.deepEqual(parseMetrics({}).errors, {});
  const fields = { units:"us", feet:"5", inches:"10", weight:"150", age:"17", space:"68", capacity:"145" };
  const metric = switchUnits(fields,"metric");
  assert.equal(metric.height, "177.8");
  assert.equal(metric.weight, "68.04");
  assert.equal(metric.space, "172.72");
  assert.equal(parseMetrics(switchUnits(metric,"us")).height, 70);
  assert.equal(parseMetrics({weight:"60,5"}).weight, 60.5);
  assert.ok(parseMetrics({...fields, inches:"12"}).errors.inches);
  assert.ok(parseMetrics({...fields, age:"16.5"}).errors.age);
  assert.ok(parseMetrics({weight:"-10"}).errors.weight);
});
test("age limits volume without overriding pain or an easier check-in", () => {
  const teen = {metrics:{age:"17"}};
  const youth = plan({}, [], teen);
  assert.equal(youth.exercises.length, 3);
  assert.ok(youth.exercises.every(e => e.sets.length === 1));
  assert.equal(plan({}, [], {metrics:{age:"18"}}).exercises[0].sets.length, 2);
  assert.equal(plan({feel:"much"}, [], teen).exercises.length, 2);
  assert.deepEqual(ids(plan({pain:true}, [], teen)), []);
});
test("height and weight apply to space and user limits, never to lifting loads", () => {
  const metrics = {units:"metric", height:"180", weight:"75"};
  assert.deepEqual(ids(plan({}, [], {metrics})), ids(plan()));
  const small = plan({}, [], {equipment:"home", pushups:true, metrics:{...metrics, space:"160"}});
  assert.deepEqual(ids(small), ["fx-bodyweight_squat"]);
  const restricted = plan({}, [], {metrics:{...metrics, capacity:"70"}});
  assert.ok(ids(restricted).includes("goblet-squat"));
  assert.ok(ids(restricted).every(id => !["Machine","Cable"].includes(findExercise(id).equipment)));
  assert.ok(ids(plan({}, [], {metrics:{...metrics, capacity:"75"}})).includes("leg-press"));
});

test("muscles picked on the Goals page come first in the suggested workout", () => {
  const first = (build) => plan({}, [], {}, { build }).exercises.map((x) => findExercise(x.exId).muscle);
  assert.equal(first(["arms"])[0], "arms");
  assert.equal(first(["shoulders"])[0], "shoulders");
  assert.ok(first(["abs"]).includes("core"));
  assert.deepEqual(first([]), first(undefined));
});

test("a sore muscle is still skipped even when it's a goal", () => {
  assert.ok(!plan({ sore: ["biceps", "triceps"] }, [], {}, { build: ["arms"] }).exercises.some((x) => findExercise(x.exId).muscle === "arms"));
});

test("every goal lights up real muscles and leads to real movements", () => {
  const families = new Set(movements.map(([f]) => f));
  for (const b of BUILD) {
    assert.ok(b.regions.every((r) => r in regions), b.id);
    assert.ok(b.families.every((f) => families.has(f)), b.id);
  }
  assert.deepEqual(buildRegions(["calves"]), { gastroc: 1, soleus: 1 });
});
