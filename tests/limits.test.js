// Limits stop typos, never real lifts, and an unfinished workout doesn't take over the app.
import test from "node:test";
import assert from "node:assert/strict";
import { EXERCISES, findExercise } from "../src/data/exercises.js";
import { impossible, maxReps, maxVolume, maxWeight, sane, saneWorkout } from "../src/lib/limits.js";
import { cleanWorkout } from "../src/lib/clean.js";
import { tidied, tidy, training } from "../src/lib/store.js";
import { workoutVolume } from "../src/lib/stats.js";

const e = (id) => findExercise(id), no = (id, weight, reps, unit = "lb") => impossible(e(id), { weight, reps }, unit);
test("the heaviest lifts ever done still fit", () => {
  for (const [id, lb, reps] of [["bench-bb", 782, 1], ["squat-bb", 1080, 1], ["deadlift", 1124, 1], ["bench-bb", 225, 51], ["squat-bb", 525, 23], ["leg-press", 2300, 8], ["bench-db", 200, 12], ["curl-bb", 250, 1], ["ohp-bb", 510, 1], ["kb-swing", 70, 100], ["push-up", null, 150], ["pull-up", null, 44]]) assert.ok(!no(id, lb, reps), `${id} ${lb} × ${reps}`);
  assert.ok(!no("deadlift", 510, 1, "kg")); assert.ok(!no("bench-bb", 355, 1, "kg"));
});
test("slips of the thumb don't", () => {
  for (const [id, lb, reps] of [["bench-bb", 2250, 5], ["bench-bb", 700, 100], ["curl-db", 300, 10], ["squat-bb", 225, 1000], ["push-up", null, 5000], ["lateral-raise-db", 250, 50]]) assert.ok(no(id, lb, reps), `${id} ${lb} × ${reps}`);
  assert.ok(no("bench-bb", 500, 3, "kg"));
});
test("every exercise has limits, in both units", () => {
  for (const x of EXERCISES) for (const unit of ["lb", "kg"]) { assert.ok(maxWeight(x, unit) >= 70 && maxWeight(x, unit) <= 2500, x.id); assert.ok([100, 500].includes(maxReps(x))); }
  assert.ok(maxVolume("kg") < maxVolume("lb"));
});
test("old or odd numbers come down to something possible", () => {
  for (const s of [{ weight: 99999, reps: 9999 }, { weight: 225, reps: 9999 }, { weight: 900, reps: 90 }, { weight: 0, reps: 9999 }, { weight: 135, reps: 8 }]) { const t = sane({ ...s, done: true }, e("bench-bb"), "lb"); assert.ok(!impossible(e("bench-bb"), t, "lb"), JSON.stringify(t)); assert.ok(t.reps >= 1); }
  const good = { id: "a", unit: "lb", startedAt: 1, endedAt: 2, exercises: [{ exId: "bench-bb", sets: [{ weight: 135, reps: 8, done: true }] }] };
  assert.equal(saneWorkout(good, e), good, "real workouts aren't touched");
  const friend = cleanWorkout({ ...good, exercises: [{ exId: "bench-bb", sets: [{ key: "a", type: "normal", weight: 5000, reps: 10000, done: true }] }] });
  assert.ok(workoutVolume(friend) < 10000, "a friend can't cheat the board with one set");
});
test("damaged data is left alone, never thrown away", () => {
  for (const bad of [{ workouts: [{ id: "w", exercises: 7 }] }, { workouts: 5 }, { workouts: [null] }, { workouts: [], active: { exercises: 3 } }, { workouts: [{ id: "w", exercises: [{ exId: "bench-bb", sets: "x" }] }] }]) assert.equal(tidied(bad), bad);
});
test("opening the app: back into a workout only if you're training right now", () => {
  const now = 1e12, set = { done: false, weight: null, reps: null, seconds: null }, a = (ago, sets) => ({ unit: "lb", startedAt: now - ago * 6e4, timelapse: null, exercises: [{ exId: "bench-bb", sets }] });
  const open = (active) => tidy({ active, workouts: [], customExercises: [] }, now).active;
  assert.equal(open(a(90, [set])), null, "nothing logged for an hour: gone"); assert.ok(open(a(30, [set]))); assert.ok(open(a(3000, [{ ...set, weight: 135 }])), "anything you typed is kept");
  assert.ok(open({ ...a(3000, [set]), timelapse: { frames: 4 } }), "a recording is kept");
  const done = (ago) => ({ ...set, weight: 135, reps: 8, done: true, doneAt: now - ago * 6e4 });
  assert.ok(training(a(60, [done(5)]), now)); assert.ok(!training(a(60, [done(45)]), now)); assert.ok(!training(a(5, [set]), now)); assert.ok(!training(null, now));
});
