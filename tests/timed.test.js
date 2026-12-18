import test from "node:test";
import assert from "node:assert/strict";
import { mileTimes, milePace, workoutPace, setDuration, timeParts, timedTotals, timedSetText, workoutMs, records, workoutVolume } from "../src/lib/stats.js";

test("Minutes and seconds keep old second counts, including long sessions", () => {
  assert.equal(setDuration("12", "05"), 725);
  assert.equal(setDuration("", "90"), 90);
  assert.equal(setDuration("2", ""), 120);
  assert.deepEqual(timeParts(90), { minutes: 1, seconds: 30 });
  assert.deepEqual(timeParts(4507), { minutes: 75, seconds: 7 });
  assert.equal(timedSetText({ seconds: 90 }), "1:30");
  assert.equal(timedSetText({ seconds: 4507, miles: 6.215 }), "1:15:07 · 6.215 mi");
});

test("Only completed intervals count, without changing elapsed time, lifting volume or records", () => {
  const w = { startedAt: 0, endedAt: 800000, unit: "lb", exercises: [
    { exId: "run", sets: [
      { done: true, seconds: 35, miles: .1, type: "warmup" },
      { done: true, seconds: 85, miles: .2 },
      { done: false, seconds: 900, miles: 10 },
    ] },
    { exId: "plank", sets: [{ done: true, seconds: 50 }] },
    { exId: "bench", sets: [{ done: true, weight: 100, reps: 5 }] },
  ] };
  assert.deepEqual(timedTotals(w), { seconds: 170, miles: .3 });
  assert.equal(workoutMs(w), 800000);
  assert.equal(workoutVolume(w), 500);
  assert.equal(records([w], "run", "lb").longest, 85);
  assert.deepEqual(timedTotals({ exercises: w.exercises.slice(1) }), { seconds: 50, miles: null });
});

test("Per-mile time rounds to the nearest second and averages by distance", () => {
  assert.equal(milePace({ seconds: 645, miles: 1.25 }), "8:36");
  assert.equal(milePace({ seconds: 1799, miles: 3 }), "10:00");
  assert.equal(milePace({ seconds: 120, miles: 0 }), null);
  assert.equal(milePace({ seconds: 90 }), null);
  assert.equal(workoutPace({ exercises: [{ sets: [
    { done: true, seconds: 645, miles: 1.25 },
    { done: true, seconds: 330, miles: .75 },
    { done: true, seconds: 60 },
    { done: false, seconds: 2000, miles: 1 },
  ] }] }), "8:08");
});

test("Mile history only includes the fastest completed one-mile set per session", () => {
  const mile = seconds => ({ done: true, seconds, miles: 1 });
  assert.deepEqual(mileTimes([
    { at: 1, sets: [mile(456), mile(429), { ...mile(62), miles: .25 }] },
    { at: 2, sets: [{ ...mile(380), done: false }, { ...mile(970), miles: 2 }] },
    { at: 3, sets: [mile(411)] },
  ]), [{ at: 1, value: 429 }, { at: 3, value: 411 }]);
});
