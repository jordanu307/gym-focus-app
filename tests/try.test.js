// "Try this workout": a friend's workout as your own routine.
import test from "node:test";
import assert from "node:assert/strict";
import { routineFromFriend, sameRoutine, freeName } from "../src/lib/store.js";
import { cleanWorkout } from "../src/lib/clean.js";
import { demoSocial } from "../src/lib/demoFriends.js";
import { isBuiltIn } from "../src/data/exercises.js";

const ex = (exId, more = {}) => ({ key: exId, exId, restSec: 120, sets: [{ key: "a", type: "warmup", weight: 45, reps: 10, done: true }, { key: "b", type: "normal", weight: 185, reps: 5, rpe: 9, done: true }], ...more });
const friend = (exercises) => cleanWorkout({ title: "Leg day", startedAt: 1, endedAt: 2, notes: "private", exercises }, "w1");

test("it copies the exercises and sets, never weights, reps or notes", () => {
  const r = routineFromFriend(friend([ex("squat-bb"), ex("rdl")]));
  assert.deepEqual(r, { name: "Leg day", exercises: ["squat-bb", "rdl"].map((exId) => ({ exId, restSec: 120, sets: [{ type: "warmup" }, { type: "normal" }] })) });
});
test("exercises only they have are left out, and so is a superset with nobody left in it", () => {
  const r = routineFromFriend(friend([ex("custom-abcd1234", { superset: "A" }), ex("squat-bb", { superset: "A" }), ex("rdl", { superset: "B" }), ex("leg-ext", { superset: "B" })]));
  assert.deepEqual(r.exercises.map((e) => [e.exId, e.superset]), [["squat-bb", undefined], ["rdl", "B"], ["leg-ext", "B"]]);
  assert.equal(routineFromFriend(friend([ex("custom-abcd1234")])), null);
  assert.equal(routineFromFriend(friend([])), null);
});
test("it knows when you already have it, and never makes two routines with one name", () => {
  const r = routineFromFriend(friend([ex("squat-bb"), ex("rdl")]));
  assert.ok(sameRoutine({ ...r, name: "My legs" }, r));
  assert.ok(!sameRoutine({ ...r, exercises: [...r.exercises].reverse() }, r));
  assert.equal(freeName("Leg day", []), "Leg day");
  assert.equal(freeName("Leg day", [{ name: "Leg day" }, { name: "Leg day 2" }]), "Leg day 3");
});
test("the demo's sample friends only use real exercises", () => {
  const { friends, workouts } = demoSocial();
  for (const w of workouts) { assert.ok(friends.some((f) => f.id === w.user_id)); for (const e of w.data.exercises) assert.ok(isBuiltIn(e.exId), e.exId); assert.ok(w.data.endedAt < Date.now()); }
});

test("same lifts can be different routines", () => {
  const r = routineFromFriend(friend([ex("squat-bb"), ex("rdl")]));
  const change = patch => ({ ...r, exercises: [{ ...r.exercises[0], ...patch }, r.exercises[1]] });
  assert.equal(sameRoutine(r, change({ sets: [{ type: "normal" }] })), false);
  assert.equal(sameRoutine(r, change({ sets: [{ type: "normal" }, { type: "normal" }] })), false);
  assert.equal(sameRoutine(r, change({ restSec: 90 })), false);
  assert.equal(sameRoutine(r, change({ timed: true })), false);
  const paired = tag => ({ ...r, exercises: r.exercises.map(e => ({ ...e, superset: tag })) });
  assert.equal(sameRoutine(r, paired("A")), false);
  assert.equal(sameRoutine(paired("A"), paired("B")), true);
});
