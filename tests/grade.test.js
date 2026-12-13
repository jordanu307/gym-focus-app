// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { gradeWorkout, restQuality, restGaps, longBreaks, muscleSets, letterFor } from "../src/lib/grade.js";
import { findExercise } from "../src/data/exercises.js";

const find = (id) => findExercise(id);
const day = 864e5;
const now = new Date(2026, 11, 12, 18).getTime();
// sets: [weight, reps, restBeforeSeconds]
const W = (id, daysAgo, exercises, plannedSets) => {
  const start = now - daysAgo * day;
  let t = start;
  return {
    id, title: "t", startedAt: start, unit: "lb", plannedSets,
    exercises: exercises.map(([exId, sets]) => ({
      key: exId, exId, restSec: 90, notes: "",
      sets: sets.map(([weight, reps, rest]) => {
        t += (rest + 10 + reps * 3) * 1000;
        return { key: Math.random(), type: "normal", weight, reps, done: true, doneAt: t };
      }),
    })),
    get endedAt() { return t + 60e3; },
  };
};

test("rest quality: short rest costs, 90 s to 4 min is ideal on big lifts, long breaks cost", () => {
  assert.ok(restQuality(20, true) < 0.4);
  assert.equal(restQuality(120, true), 1);
  assert.equal(restQuality(90, false), 1);
  assert.ok(restQuality(60, true) < restQuality(90, true));
  assert.ok(restQuality(500, true) < 0.6);
});

test("rest is the gap between sets minus the set itself", () => {
  const w = W("a", 0, [["bench-bb", [[135, 8, 0], [135, 8, 120], [135, 8, 120]]]]);
  const gaps = restGaps(w, find);
  assert.equal(gaps.length, 2);
  for (const g of gaps) assert.ok(Math.abs(g.sec - 120) < 1);
  assert.equal(longBreaks(w), 0);
});

test("breaks over 5 minutes are counted", () => {
  const w = W("b", 0, [["bench-bb", [[135, 8, 0], [135, 8, 420], [135, 8, 100]]]]);
  assert.equal(longBreaks(w), 1);
});

test("secondary muscles count as half sets", () => {
  const w = W("c", 0, [["bench-bb", [[135, 8, 0], [135, 8, 120]]]]);
  const m = muscleSets(w, find);
  assert.equal(m.chest, 2);
  assert.equal(m.arms, 1);
  assert.equal(m.shoulders, 1);
});

test("a good session grades higher than a rushed, distracted one", () => {
  const prev = W("p", 3, [["bench-bb", [[135, 8, 0], [135, 8, 120], [135, 8, 120]]], ["row-bb", [[115, 8, 150], [115, 8, 120], [115, 8, 120]]]]);
  const good = W("g", 0, [
    ["bench-bb", [[140, 8, 0], [140, 8, 150], [140, 8, 150], [140, 7, 150]]],
    ["row-bb", [[120, 8, 150], [120, 8, 120], [120, 8, 120], [120, 8, 120]]],
    ["lateral-raise-db", [[20, 12, 120], [20, 12, 90], [20, 12, 90]]],
    ["curl-db", [[30, 10, 120], [30, 10, 90], [30, 10, 90]]],
  ], 14);
  const bad = W("x", 0, [
    ["bench-bb", [[115, 6, 0], [115, 5, 25], [115, 4, 600]]],
    ["row-bb", [[95, 6, 700], [95, 6, 20]]],
  ], 10);
  const gg = gradeWorkout(good, [prev, good], find);
  const gb = gradeWorkout(bad, [prev, bad], find);
  assert.ok(gg.score > gb.score + 25, `${gg.score} vs ${gb.score}`);
  assert.match(gg.letter, /^A/);
  assert.ok(gb.tips.length >= 2);
  assert.ok(gb.tips.some((t) => /short|break|below|skipped/.test(t)));
});

test("without set times, rest and focus are left out instead of guessed", () => {
  const w = W("n", 0, [["bench-bb", [[135, 8, 0], [135, 8, 120]]]]);
  for (const ex of w.exercises) for (const s of ex.sets) delete s.doneAt;
  const g = gradeWorkout(w, [w], find);
  assert.ok(!g.parts.some((p) => p.id === "rest" || p.id === "focus"));
  assert.ok(g.score >= 0 && g.score <= 100);
});

test("letters", () => {
  assert.equal(letterFor(95), "A+");
  assert.equal(letterFor(80), "B+");
  assert.equal(letterFor(30), "F");
});
