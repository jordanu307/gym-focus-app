import test from "node:test";
import assert from "node:assert/strict";
import { platesFor, warmUpSets } from "../src/lib/plates.js";
import { afterSet, linkSuperset } from "../src/lib/superset.js";
import { heartSummary, readBpm } from "../src/lib/heart.js";
import { matchPrevious, previousSets, weeks } from "../src/lib/stats.js";
import { findExercise as find } from "../src/data/exercises.js";

test("plates add up to the weight", () => {
  assert.deepEqual(platesFor(225, "lb").plates, [45, 45]);
  assert.deepEqual(platesFor(170, "lb").plates, [45, 10, 5, 2.5]);
  assert.deepEqual(platesFor(100, "kg").plates, [25, 15]);
  assert.equal(platesFor(136, "lb").missing, 1);
  assert.ok(platesFor(30, "lb").tooLight && !platesFor(45, "lb").plates.length);
  for (let w = 45; w <= 600; w += 5) { const { plates, missing } = platesFor(w, "lb"); assert.equal(45 + 2 * plates.reduce((a, b) => a + b, 0) + missing, w); }
});
test("warm-up sets climb and stay under the working weight", () => {
  assert.deepEqual(warmUpSets(225, "lb"), [{ weight: 90, reps: 8 }, { weight: 135, reps: 5 }, { weight: 180, reps: 3 }]);
  assert.deepEqual(warmUpSets(100, "lb"), [{ weight: 50, reps: 8 }, { weight: 75, reps: 4 }]);
  for (const w of [5, 10, 45, 315]) { const s = warmUpSets(w, "lb"); assert.ok(s.every((x, i) => x.weight < w && (!i || x.weight > s[i - 1].weight))); }
});
test("supersets rest only after the last exercise, then go back to the first", () => {
  const ex = (key, done, total = 2, superset = "A") => ({ key, superset, sets: Array.from({ length: total }, (_, i) => ({ done: i < done })) });
  assert.deepEqual(afterSet([ex("a", 1), ex("b", 0)], ex("a", 1)), { rest: false, next: "b" });
  assert.deepEqual(afterSet([ex("a", 1), ex("b", 1)], ex("b", 1)), { rest: true, next: "a" });
  assert.deepEqual(afterSet([ex("a", 2), ex("b", 2)], ex("b", 2)), { rest: true, next: null });
  assert.deepEqual(afterSet([ex("a", 1), ex("b", 2)], ex("a", 1)), { rest: true, next: "a" });
  assert.deepEqual(afterSet([ex("a", 1, 2, undefined)], ex("a", 1, 2, undefined)), { rest: true, next: null });
});
test("linking and unlinking supersets", () => {
  const list = ["a", "b", "c", "d"].map((key) => ({ key }));
  const one = linkSuperset(list, "a", ["b"]); assert.deepEqual(one.map((x) => x.superset), ["A", "A", undefined, undefined]);
  const two = linkSuperset(one, "c", ["d"]); assert.deepEqual(two.map((x) => x.superset), ["A", "A", "B", "B"]);
  assert.deepEqual(linkSuperset(two, "a", []).map((x) => x.superset), [undefined, undefined, "B", "B"]);
  assert.deepEqual(linkSuperset(two, "a", ["c"]).map((x) => x.superset), ["A", undefined, "A", undefined]);
});
test("heart-rate readings in one or two bytes", () => {
  const view = (...b) => new DataView(Uint8Array.from(b).buffer);
  assert.equal(readBpm(view(0, 142)), 142); assert.equal(readBpm(view(1, 44, 1)), 300);
  assert.deepEqual(heartSummary([100, 120, 151]), { avg: 124, max: 151 }); assert.equal(heartSummary([]), null);
});
test("previous values can come from the same routine only", () => {
  const w = (id, routineId, weight) => ({ id, routineId, unit: "lb", startedAt: +id, endedAt: +id + 1, exercises: [{ exId: "bench-bb", sets: [{ weight, reps: 5, done: true }] }] });
  const list = [w("300", "r2", 100), w("200", "r1", 150)];
  assert.equal(previousSets(list, "bench-bb", 999).sets[0].weight, 100);
  assert.equal(previousSets(list, "bench-bb", 999, null, "r1").sets[0].weight, 150);
  assert.equal(previousSets(list, "bench-bb", 999, null, "r9").sets[0].weight, 100, "falls back when the routine has none");
});
test("weekly totals split by muscle add up", () => {
  const now = new Date(2026, 11, 30, 18).getTime(), at = now - 864e5;
  const work = { id: "x", unit: "lb", startedAt: at, endedAt: at + 36e5, exercises: [{ exId: "bench-bb", sets: [{ weight: 100, reps: 10, done: true, type: "normal" }] }, { exId: "squat-bb", sets: [{ weight: 200, reps: 5, done: true, type: "normal" }] }] };
  const wk = weeks([work], 6, "lb", now, find).at(-1), sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  assert.equal(sum(wk.parts.volume), wk.volume); assert.equal(sum(wk.parts.reps), wk.reps); assert.ok(Math.abs(sum(wk.parts.ms) - wk.ms) < 1);
  assert.deepEqual(wk.parts.volume, { chest: 1000, legs: 1000 });
});
test("last time's sets line up even when warm-ups are added", () => {
  const w = (type, weight) => ({ type, weight }), last = [w("warmup", 135), w("normal", 255), w("normal", 245)];
  const now = [w("warmup"), w("warmup"), w("normal"), w("failure"), w("normal")];
  assert.deepEqual(now.map((_, i) => matchPrevious(last, now, i)?.weight ?? null), [135, null, 255, 245, null]);
});
