import test from "node:test";
import assert from "node:assert/strict";
import { dailyPlan } from "../src/lib/stats.js";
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
test("assist muscles, pain, weekly goal and finished sessions can block training", () => {
  assert.ok(!ids(plan({sore:["triceps"]})).includes("chest-press-m"));
  assert.ok(!ids(plan({sore:["biceps"]})).includes("cable-row"));
  for (const p of [plan({pain:true}), plan({sore:Object.keys(stretches)}), plan({},[workout(0,"curl-db")]),
    plan({},[workout(1,"curl-db")], {}, {weekGoal:1})]) assert.deepEqual(ids(p), []);
});
test("sleep and pulse independently reduce volume", () => {
  for (const input of [{sleep:"less"}, {pulse:"higher"}]) {
    const p = plan(input);
    assert.equal(p.exercises.length, 2);
    assert.ok(p.exercises.every(e => e.sets.length === 1));
  }
});
