import { test } from "node:test";
import assert from "node:assert/strict";
import { trainedMuscles, shade } from "../src/lib/muscles.js";
import { setBars } from "../src/lib/grade.js";
import { topRecords, setClusters } from "../src/lib/stats.js";
import { findExercise } from "../src/data/exercises.js";

const find = (id) => findExercise(id);
const set = (weight, reps, type = "normal") => ({ type, weight, reps, done: true });
const W = (startedAt, exercises) => ({ id: "w" + startedAt, startedAt, endedAt: startedAt + 36e5, unit: "lb", exercises: exercises.map(([exId, sets]) => ({ key: exId, exId, sets })) });
const old = W(1, [["bench-bb", [set(150, 8)]]]);
const now = W(2, [["bench-bb", [set(95, 10, "warmup"), set(155, 8), set(155, 7), set(160, 3)]], ["squat-bb", [set(225, 5)]]]);

test("muscles count working sets once, light up assisting muscles, and list what's missing", () => {
  const t = trainedMuscles([now], find);
  assert.deepEqual(t.groups.map((g) => [g.name, g.sets]), [["Chest", 3], ["Legs", 1]]);
  assert.ok(t.regions.pec === 3 && t.regions.triLong === 1.5);
  assert.deepEqual(t.idle, ["Back", "Shoulders", "Arms", "Core"]);
  assert.deepEqual(trainedMuscles([], find).groups, []);
});

test("shades run from none to the most trained", () => {
  assert.deepEqual([0, 1, 5, 8, 10].map((n) => shade(n, 10)), [0, 1, 2, 4, 4]);
  assert.equal(shade(3, 0), 0);
});

test("recap bars: one per working set, tallest near your best, gold when it beats it", () => {
  const bars = setBars(now, [old, now], find);
  assert.equal(bars.length, 4);
  assert.deepEqual(bars.map((b) => b.record), [true, false, false, false]);
  assert.equal(bars[0].h, 1);
  assert.ok(bars.every((b) => b.h >= 0 && b.h <= 1));
});

test("one record per exercise, with the set that did it and what it beat", () => {
  assert.deepEqual(topRecords(now, [old, now]).map((r) => [r.exId, r.kind, r.set.weight, r.old]), [["bench-bb", "heaviest", 160, 150]]);
  assert.deepEqual(topRecords(old, [old]), []);
});

test("a workout with nothing in it doesn't break the clock", () => assert.deepEqual(setClusters({ startedAt: 1 }), []));
