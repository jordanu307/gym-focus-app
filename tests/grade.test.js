// Run with: npm test
// Besides unit checks, these are calibration tests: typical sessions must land on sensible grades,
// so a solid workout gets a good grade and a harder one gets a higher grade.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gradeWorkout, restQuality, restGaps, longBreaks, muscleSets, letterFor, setEffort, nextTargets } from "../src/lib/grade.js";
import { recommendedRest } from "../src/lib/rest.js";
import { findExercise } from "../src/data/exercises.js";

const find = (id) => findExercise(id);
const day = 864e5;
const now = new Date(2026, 11, 12, 18).getTime();
let n = 0;
// exercises: [exId, [[weight, reps, restBeforeSeconds], ...]]
function W(daysAgo, exercises, plannedSets) {
  const start = now - daysAgo * day;
  let t = start + 5 * 60e3;
  const w = {
    id: "w" + n++, title: "t", startedAt: start, unit: "lb", plannedSets,
    exercises: exercises.map(([exId, sets]) => ({
      key: exId + n, exId, restSec: 90, notes: "",
      sets: sets.map(([weight, reps, rest]) => {
        t += (rest + 10 + reps * 3) * 1000;
        return { key: Math.random(), type: "normal", weight, reps, done: true, doneAt: t };
      }),
    })),
  };
  w.endedAt = t + 3 * 60e3;
  return w;
}
const sets = (weight, reps, count, rest) => Array.from({ length: count }, (_, i) => [weight, reps, i ? rest : 150]);

// Last week's push day: the history the sessions below are compared against.
const lastWeek = () => W(7, [
  ["bench-bb", sets(155, 8, 4, 150)], ["incline-bench-db", sets(50, 10, 3, 120)],
  ["lateral-raise-db", sets(20, 12, 3, 75)], ["pushdown", sets(50, 12, 3, 75)],
]);

test("suggested rest follows the lift: heavy barbell longest, small muscles shortest", () => {
  assert.equal(recommendedRest(find("squat-bb")), 180);
  assert.equal(recommendedRest(find("bench-bb")), 150);
  assert.equal(recommendedRest(find("lat-pulldown")), 120);
  assert.equal(recommendedRest(find("leg-ext")), 90);
  assert.equal(recommendedRest(find("curl-db")), 75);
  assert.equal(recommendedRest(find("crunch")), 45);
  assert.equal(recommendedRest(find("treadmill")), 0);
});

test("rest quality is judged against the suggestion for that exercise", () => {
  assert.equal(restQuality(150, 150), 1);
  assert.equal(restQuality(80, 75), 1);
  assert.ok(restQuality(40, 180) < 0.5, "40 s before a heavy squat is too short");
  assert.ok(restQuality(600, 90) < 0.5, "10 minutes is a phone break");
});

test("set effort: near your best counts fully, light sets count little", () => {
  assert.equal(setEffort(200, 210, "weight"), 1);
  assert.ok(setEffort(170, 210, "weight") > 0.4 && setEffort(170, 210, "weight") < 0.6);
  assert.equal(setEffort(130, 210, "weight"), 0);
});

test("rest gaps, long breaks and fractional sets", () => {
  const w = W(0, [["bench-bb", [[135, 8, 0], [135, 8, 120], [135, 8, 420]]]]);
  const g = restGaps(w, find);
  assert.equal(g.length, 2);
  assert.ok(Math.abs(g[0].sec - 120) < 1);
  assert.equal(longBreaks(w), 1);
  const m = muscleSets(w, find);
  assert.equal(m.chest, 3);
  assert.equal(m.arms, 1.5);
});

test("calibration: a solid, normal session earns a good grade (B+ or better)", () => {
  const prev = lastWeek();
  const w = W(0, [
    ["bench-bb", sets(155, 8, 4, 150)], ["incline-bench-db", sets(50, 10, 3, 120)],
    ["lateral-raise-db", sets(20, 12, 3, 80)], ["pushdown", sets(55, 12, 3, 80)],
  ], 13);
  const g = gradeWorkout(w, [prev, w], find);
  console.log("grade solid", g.score, g.letter);
  assert.ok(g.score >= 78, `solid session scored ${g.score}`);
});

test("calibration: harder session with progress grades higher, A range", () => {
  const prev = lastWeek();
  const solid = W(0, [
    ["bench-bb", sets(155, 8, 4, 150)], ["incline-bench-db", sets(50, 10, 3, 120)],
    ["lateral-raise-db", sets(20, 12, 3, 80)], ["pushdown", sets(55, 12, 3, 80)],
  ], 13);
  const hard = W(0, [
    ["bench-bb", sets(160, 8, 4, 160)], ["incline-bench-db", sets(55, 10, 4, 130)], ["fly-db", sets(30, 12, 3, 90)],
    ["lateral-raise-db", sets(20, 13, 4, 80)], ["pushdown", sets(55, 13, 4, 80)],
  ], 19);
  const gs = gradeWorkout(solid, [prev, solid], find);
  const gh = gradeWorkout(hard, [prev, hard], find);
  assert.ok(gh.score > gs.score, `${gh.score} should beat ${gs.score}`);
  console.log("grade hard", gh.score, gh.letter);
  assert.ok(gh.score >= 88, `hard session scored ${gh.score}`);
});

test("calibration: a light session well under your best lands around C", () => {
  const prev = lastWeek();
  const light = W(0, [["bench-bb", sets(115, 8, 3, 150)], ["incline-bench-db", sets(35, 10, 3, 120)], ["lateral-raise-db", sets(12, 12, 3, 80)]], 9);
  const g = gradeWorkout(light, [prev, light], find);
  console.log("grade light", g.score, g.letter);
  assert.ok(g.score >= 50 && g.score < 73, `light session scored ${g.score}`);
  assert.equal(g.tips[0].part, "effort");
});

test("calibration: rushed and on the phone is a D or F, with fixes worth points", () => {
  const prev = lastWeek();
  const bad = W(0, [["bench-bb", [[135, 6, 0], [135, 5, 25], [135, 4, 600]]], ["pushdown", [[40, 8, 700], [40, 8, 20]]]], 10);
  const g = gradeWorkout(bad, [prev, bad], find);
  console.log("grade rushed", g.score, g.letter);
  assert.ok(g.score < 58, `bad session scored ${g.score}`);
  assert.ok(g.tips.length >= 2 && g.tips.every((t) => t.gain > 0));
});

test("calibration: a beginner's first workout still gets a fair grade", () => {
  const w = W(0, [["chest-press-m", sets(70, 10, 3, 120)], ["lat-pulldown", sets(70, 10, 3, 120)], ["leg-press", sets(140, 10, 3, 150)]], 9);
  const g = gradeWorkout(w, [w], find);
  console.log("grade first", g.score, g.letter);
  assert.ok(g.score >= 70, `first workout scored ${g.score}`);
  assert.ok(!g.parts.some((p) => p.id === "progress"), "no history, so progress is left out");
});

test("without set times, rest and focus are left out instead of guessed", () => {
  const w = W(0, [["bench-bb", [[135, 8, 0], [135, 8, 120]]]]);
  for (const ex of w.exercises) for (const s of ex.sets) delete s.doneAt;
  const g = gradeWorkout(w, [w], find);
  assert.ok(!g.parts.some((p) => p.id === "rest" || p.id === "focus"));
});

test("next time: add weight when reps held, otherwise add a rep", () => {
  const held = W(0, [["bench-bb", sets(155, 8, 3, 150)]]);
  assert.equal(nextTargets(held, find)[0].text, "160 lb × 6");
  const dropped = W(0, [["bench-bb", [[155, 8, 0], [155, 6, 150], [155, 5, 150]]]]);
  assert.equal(nextTargets(dropped, find)[0].text, "155 lb × 9");
  const squat = W(0, [["squat-bb", sets(225, 5, 3, 180)]]);
  assert.equal(nextTargets(squat, find)[0].text, "225 lb × 6", "5 reps is below the 6 needed to add weight");
});

test("letters", () => {
  assert.equal(letterFor(95), "A+");
  assert.equal(letterFor(80), "B+");
  assert.equal(letterFor(30), "F");
});

test("eleven full set credits give full effort, unaffected by future PRs", () => {
  const w = W(2, [["bench-bb", sets(100,8,11,150)]],11);
  const future = W(0, [["bench-bb",sets(200,8,3,150)]],3);
  const g = gradeWorkout(w,[w,future],find);
  assert.equal(g.hardSets,11);
  assert.equal(g.parts.find(p => p.id === "effort").score,100);
  assert.equal(g.score,gradeWorkout(w,[],find).score);
  assert.ok(Math.abs(g.parts.reduce((n,p)=>n+p.weight,0)-1)<1e-8);
});
