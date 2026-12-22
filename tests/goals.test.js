import test from "node:test";
import assert from "node:assert/strict";
import { alreadyDone, barLoad, bestSets, goalProgress, goalsReachedIn, isYouth, liftsFor, minReps, platesFor, reachedBy, setsToBeat, suggestTargets, trend } from "../src/lib/goals.js";
import { e1rm } from "../src/lib/stats.js";

const DAY = 864e5, NOW = 1.8e12;
const bench = { id: "bench-bb", name: "Bench Press", equipment: "Barbell", kind: "weight", compound: true };
const w = (daysAgo, weight, reps, extra = {}) => ({ id: "w" + daysAgo, startedAt: NOW - daysAgo * DAY, endedAt: NOW - daysAgo * DAY + 36e5, unit: "lb",
  exercises: [{ exId: "bench-bb", sets: [{ type: "warmup", weight: 400, reps: 5, done: true }, { type: "normal", weight, reps, done: true }] }], ...extra });
const goal = (weight = 185, reps = 5, extra = {}) => ({ id: "g", exId: "bench-bb", weight, reps, unit: "lb", createdAt: NOW - 30 * DAY, ...extra });

test("Plates load heaviest first and report what can't be made", () => {
  assert.deepEqual(platesFor(90, "lb"), { plates: [45, 45], left: 0 });
  assert.deepEqual(platesFor(57.5, "lb").plates, [45, 10, 2.5]);
  assert.deepEqual(platesFor(1, "lb"), { plates: [], left: 1 });
  assert.deepEqual(platesFor(21.25, "kg"), { plates: [20, 1.25], left: 0 });
});

test("The bar shows today's plates and the ones still to add", () => {
  const b = barLoad(185, 225, "lb");
  assert.deepEqual(b.on, [45, 25]);
  assert.deepEqual(b.toAdd, [10, 10]);
  assert.equal(b.bar + 2 * [...b.on, ...b.toAdd].reduce((a, c) => a + c, 0), 225);
  assert.deepEqual(barLoad(20, 45, "lb"), { bar: 45, on: [], toAdd: [] });
  assert.deepEqual(barLoad(300, 225, "lb").toAdd, []);
});

test("Best sets skip warm-ups, unfinished sets and convert units", () => {
  const kg = w(3, 100, 5, { unit: "kg" });
  kg.exercises[0].sets.push({ type: "normal", weight: 300, reps: 5, done: false });
  const [p] = bestSets([kg], "bench-bb", "lb");
  assert.equal(p.weight, 220.5);
  assert.equal(p.reps, 5);
});

test("A trend needs three sessions over two weeks", () => {
  assert.equal(trend(bestSets([w(20, 150, 5), w(1, 160, 5)], "bench-bb", "lb")), null);
  assert.equal(trend(bestSets([w(9, 150, 5), w(5, 155, 5), w(1, 160, 5)], "bench-bb", "lb")), null);
  const t = trend(bestSets([w(28, 150, 1), w(14, 154, 1), w(0, 158, 1)], "bench-bb", "lb"));
  assert.ok(Math.abs(t.weekly - 2) < 1e-9 && t.error < 1e-9);
});

test("Forecast: steady gains give a date, with the deadline compared", () => {
  const log = [w(28, 150, 1), w(14, 154, 1), w(0, 158, 1)];
  const p = goalProgress(goal(170, 1), log, NOW);
  assert.equal(p.status, "climbing");
  assert.ok(Math.abs(p.weeks - 6) < 1e-6);
  assert.ok(Math.abs(p.at - (NOW + 42 * DAY)) < 1000);
  const by = (d) => goalProgress(goal(170, 1, { by: NOW + d * DAY }), log, NOW).pace;
  assert.deepEqual([by(70), by(42), by(20)], ["ahead", "on", "behind"]);
});

test("Forecast is capped so a jump doesn't promise too much", () => {
  const p = goalProgress(goal(300, 1), [w(20, 100, 1), w(10, 150, 1), w(0, 200, 1)], NOW);
  assert.ok(p.weekly <= 200 * 0.015 + 1e-9);
});

test("Flat, far, first-time and learning states", () => {
  assert.equal(goalProgress(goal(), [w(28, 150, 5), w(14, 150, 5), w(1, 150, 5)], NOW).status, "flat");
  assert.equal(goalProgress(goal(400, 1), [w(28, 150, 1), w(14, 150.5, 1), w(1, 151, 1)], NOW).status, "far");
  assert.equal(goalProgress(goal(), [], NOW).status, "start");
  const l = goalProgress(goal(), [w(4, 150, 5)], NOW);
  assert.deepEqual([l.status, l.missing], ["learning", 2]);
});

test("Reaching a goal takes the real set, after the goal was set", () => {
  const before = w(40, 185, 5), close = w(5, 205, 3), done = w(2, 185, 6), later = w(1, 190, 5);
  assert.equal(reachedBy(goal(), [before]), null);
  assert.ok(alreadyDone(goal(), [before]));
  assert.equal(goalProgress(goal(), [close], NOW).status, "ready"); // strong enough, not done yet
  assert.equal(reachedBy(goal(), [later, done, close]).id, "w2");
  assert.equal(goalProgress(goal(), [later, done], NOW).status, "reached");
  assert.equal(goalsReachedIn(done, [goal()], [later, done]).length, 1);
  assert.equal(goalsReachedIn(later, [goal()], [later, done]).length, 0);
  const warm = w(2, 100, 5); // the 400 lb warm-up in every session never counts
  assert.equal(reachedBy(goal(), [warm]), null);
});

test("Progress is measured from where you started", () => {
  const g = goal(200, 1, { startMax: 150 });
  assert.equal(goalProgress(g, [w(3, 175, 1)], NOW).fraction, 0.5);
  assert.equal(goalProgress(g, [w(3, 140, 1)], NOW).fraction, 0);
});

test("Suggested sets really beat the best and can be loaded", () => {
  const p = goalProgress(goal(), [w(3, 155, 8)], NOW);
  for (const s of setsToBeat(goal(), bench, p, {})) {
    assert.ok(e1rm(s.weight, s.reps) > p.current);
    assert.equal(s.weight % 5, 0);
  }
  assert.deepEqual(setsToBeat(goal(), bench, goalProgress(goal(), [], NOW), {}), []);
});

test("Under 18 stays at five or more reps", () => {
  const teen = { coach: { metrics: { age: "16" } } };
  assert.ok(isYouth(teen));
  assert.equal(minReps(teen), 5);
  assert.equal(minReps({}), 1);
  assert.ok(setsToBeat(goal(), bench, goalProgress(goal(), [w(3, 155, 8)], NOW), teen).every((s) => s.reps >= 6));
});

test("Targets are above today's weight and lifts are ranked by use", () => {
  const t = suggestTargets(e1rm(165, 5), 5, bench, "lb");
  assert.ok(t.length >= 2 && t.every((x) => x > 165));
  assert.ok(t.includes(185));
  const lifts = liftsFor([w(1, 100, 5)], () => bench);
  assert.equal(lifts[0].e.id, "bench-bb");
  assert.deepEqual(liftsFor([w(1, 100, 5)], () => ({ ...bench, name: "Assisted Pull Up" })), []);
});
