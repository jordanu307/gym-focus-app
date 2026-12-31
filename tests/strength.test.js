import test from "node:test";
import assert from "node:assert/strict";
import { ageFactor, strengthScores, setScore, muscleSplit, levelFor, bodyOf } from "../src/lib/strength.js";
import { EXERCISES, findExercise as find } from "../src/data/exercises.js";

const now = 1000 * 864e5;
const profile = (weight = "165", gender) => ({ unit: "lb", coach: { metrics: { units: "us", weight, gender } } });
const w = (ago, list, unit = "lb") => ({ id: "w" + ago, unit, startedAt: now - ago * 864e5, endedAt: now - ago * 864e5 + 36e5,
  exercises: list.map(([exId, weight, reps, n = 1]) => ({ exId, sets: Array.from({ length: n }, () => ({ type: "normal", weight, reps, done: true })) })) });

test("more sets never change the score, more weight does", () => {
  const score = (list) => strengthScores([w(1, list)], find, profile(), now).muscles[0].score;
  assert.equal(score([["bench-bb", 155, 8, 1]]), score([["bench-bb", 155, 8, 9]]));
  assert.ok(score([["bench-bb", 185, 8]]) > score([["bench-bb", 155, 8]]));
});
test("same lift scores higher for a lighter person, and pounds equal kilos", () => {
  const s = (kg, lb = false) => setScore({ weight: lb ? 220.462 : 100, reps: 5 }, find("bench-bb"), lb ? "lb" : "kg", { kg });
  assert.ok(s(60) > s(90));
  assert.equal(s(75), s(75, true));
});
test("ranked by score, with the change over 30 days", () => {
  const r = strengthScores([w(1, [["bench-bb", 185, 5], ["squat-bb", 135, 5]]), w(40, [["bench-bb", 155, 5]])], find, profile(), now);
  assert.deepEqual(r.muscles.map((m) => m.id), ["chest", "legs"]);
  assert.ok(r.muscles[0].change > 0 && r.muscles[1].change === null);
  assert.equal(r.level, levelFor(r.overall));
  assert.ok(r.regions.pec > r.regions.quadMid);
});
test("without a bodyweight only bodyweight moves are scored", () => {
  const r = strengthScores([w(1, [["bench-bb", 185, 5], ["push-up", null, 20]])], find, { coach: null }, now);
  assert.ok(r.needsWeight);
  assert.deepEqual(r.muscles.map((m) => m.exId), ["push-up"]);
  assert.equal(bodyOf({}).kg, null);
});
test("warm-ups, old lifts and assisted moves are left out", () => {
  const warm = w(1, [["bench-bb", 500, 5]]); warm.exercises[0].sets[0].type = "warmup";
  assert.equal(strengthScores([warm, w(200, [["bench-bb", 300, 5]]), w(1, [["assisted-pull-up", 80, 8]])], find, profile(), now).muscles.length, 0);
});
test("a strong lifter lands near 93 on the main lifts, and every lift stays in 0 to 100", () => {
  for (const [id, x] of [["bench-bb", 1.35], ["squat-bb", 1.75], ["deadlift", 2.1], ["ohp-bb", 0.85], ["curl-db", 0.24], ["row-bb", 1.1], ["incline-bench-db", 0.44], ["rdl", 1.5]])
    assert.equal(Math.round(setScore({ weight: 75 * x, reps: 1 }, find(id), "kg", { kg: 75 })), 93, id);
  assert.equal(setScore({ weight: 500, reps: 1 }, find("bench-bb"), "kg", { kg: 75 }), 100);
  for (const e of EXERCISES) { const s = setScore({ weight: 60, reps: 8, seconds: 30 }, e, "kg", { kg: 70 }); assert.ok(s === null || (s >= 0 && s <= 100), e.id); }
});
test("one huge leg day gets nowhere near 100", () => {
  const r = strengthScores([w(1, [["squat-bb", 700, 10, 12], ["leg-press", 1500, 10, 12]])], find, profile(), now);
  assert.equal(r.muscles[0].score, 40); assert.equal(r.overall, 7); assert.equal(r.level, "Starting out");
  assert.equal(r.missing.length, 5);
});
test("it builds up with every training day, and 100 takes every muscle", () => {
  const strong = [["bench-bb", 260, 1], ["row-bb", 220, 1], ["ohp-bb", 170, 1], ["curl-bb", 130, 1], ["squat-bb", 340, 1], ["cable-crunch", 130, 5]];
  const after = (days, list = strong) => strengthScores(Array.from({ length: days }, (_, i) => w(1 + 3 * i, list)), find, profile("165"), now).overall;
  const steps = [1, 2, 3, 5, 8, 10].map((d) => after(d));
  assert.ok(steps.every((x, i) => !i || x > steps[i - 1]), steps.join());
  assert.equal(steps[0], 40); assert.equal(steps.at(-1), 100);
  assert.ok(after(10, strong.slice(0, 3)) <= 50);
  // Twice in one day still counts as one day. Set by the local clock, so it holds in every time zone.
  const at = (hour) => ({ ...w(1, strong), id: "h" + hour, startedAt: new Date(2026, 5, 10, hour).getTime() });
  assert.equal(strengthScores([at(9), at(18)], find, profile("165"), new Date(2026, 5, 11, 12).getTime()).overall, 40);
});
test("one typo can't decide the score", () => {
  const normal = [3, 6, 9].map((d) => w(d, [["bench-bb", 135, 5]])), base = strengthScores(normal, find, profile(), now).muscles[0].score;
  const typo = strengthScores([w(1, [["bench-bb", 1350, 5]]), ...normal], find, profile(), now).muscles[0].score;
  assert.ok(typo < 75 && typo > base, `${base} to ${typo}`);
});
test("the target fits your age", () => {
  assert.deepEqual([null, 14, 16, 25, 40, 50, 60].map((a) => +ageFactor(a).toFixed(3)), [1, 0.75, 0.85, 1, 1, 0.885, 0.746]);
  const s = (age) => setScore({ weight: 60, reps: 5 }, find("bench-bb"), "kg", { kg: 70, age });
  assert.ok(s(15) > s(25) && s(60) > s(30) && s(90) > 0);
});
test("splits add up to 100", () => {
  const s = muscleSplit([{ id: "chest", sets: 6 }, { id: "arms", sets: 3 }, { id: "shoulders", sets: 3 }, { id: "cardio", sets: 4 }]);
  assert.deepEqual(s.map((g) => g.pct), [50, 25, 25]);
  assert.equal(muscleSplit([1, 1, 1].map((sets, i) => ({ id: "x" + i, sets }))).reduce((n, g) => n + g.pct, 0), 100);
});
