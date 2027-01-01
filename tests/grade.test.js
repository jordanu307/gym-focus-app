// Run with: npm test
// Besides unit checks, these are calibration tests: typical sessions must land on sensible grades,
// so a solid workout gets a good grade and a harder one gets a higher grade.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gradeWorkout, restQuality, restByExercise, tapsUsable, fullness, workoutType, muscleSets, letterFor, setEffort } from "../src/lib/grade.js";
import { workoutMs, setClusters } from "../src/lib/stats.js";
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

test("fractional sets for assisting muscles", () => {
  const m = muscleSets(W(0, [["bench-bb", sets(135, 8, 3, 120)]]), find);
  assert.equal(m.chest, 3);
  assert.equal(m.arms, 1.5);
});

const push = (kg = 0, extra = 0) => [
  ["bench-bb", sets(155 + kg, 8, 4 + extra, 150)], ["incline-bench-db", sets(50 + kg, 10, 3 + extra, 120)],
  ["lateral-raise-db", sets(20, 12, 3 + extra, 80)], ["pushdown", sets(55, 12, 3 + extra, 80)],
];
const grade = (w, history = [lastWeek()], profile) => gradeWorkout(w, [...history, w], find, profile);
const part = (g, id) => g.parts.find((p) => p.id === id)?.score;

test("calibration: one set in one minute is an F, and no category looks good", () => {
  const w = W(0, [["bench-bb", [[155, 8, 0]]]], 3);
  w.startedAt = w.exercises[0].sets[0].doneAt - 50e3; w.endedAt = w.startedAt + 60e3;
  for (const history of [[], [lastWeek()]]) {
    const g = grade(w, history);
    assert.equal(g.letter, "F");
    assert.ok(g.score < 25, `one set scored ${g.score}`);
    for (const p of g.parts) assert.ok(p.score < 30, `${p.label} scored ${p.score}`);
    assert.equal(g.tips[0].part, "more");
    assert.match(g.summary, /1 set in 1 minute/);
  }
});

test("calibration: the exact workout Jordan reported: one timed set of 1:01, left open for 204 hours, 3 planned", () => {
  for (const exId of ["treadmill", "plank"]) for (const early of [true, false]) {
    const start = now - 9 * day, end = start + (204 * 3600 + 28 * 60 + 31) * 1000;
    const w = { id: "j", startedAt: start, endedAt: end, unit: "lb", plannedSets: 3,
      exercises: [{ key: "a", exId, sets: [{ key: "s", type: "normal", seconds: 61, done: true, doneAt: early ? start + 70e3 : end - 5e3 }] }] };
    assert.ok(workoutMs(w) < 5 * 60e3, `counted ${workoutMs(w) / 60e3} minutes`);
    const g = grade(w, []);
    assert.ok(g.score < 25, `${exId} scored ${g.score}`);
  }
});

test("calibration: more work means a higher grade, step by step", () => {
  const scores = [1, 3, 6, 9, 12, 15].map((n) => {
    const each = [["bench-bb", 155, 8, 150], ["incline-bench-db", 50, 10, 120], ["pushdown", 50, 12, 80]];
    return grade(W(0, each.slice(0, Math.min(3, n)).map(([id, kg, reps, rest]) => [id, sets(kg, reps, Math.ceil(n / Math.min(3, n)), rest)]))).score;
  });
  console.log("grade by set count 1,3,6,9,12,15:", scores.join(" "));
  for (let i = 1; i < scores.length; i++) assert.ok(scores[i] > scores[i - 1], scores.join(" "));
  assert.ok(scores[1] < 45 && scores[2] < 63 && scores[5] >= 88);
});

test("calibration: a solid session is a B+ or better, and a harder one beats it", () => {
  const solid = grade(W(0, push(), 13)), hard = grade(W(0, push(5, 1), 17));
  console.log("grade solid", solid.score, solid.letter, "hard", hard.score, hard.letter);
  assert.ok(solid.score >= 78 && solid.score < 95);
  assert.ok(hard.score > solid.score && hard.score >= 93);
});

test("calibration: light weights score lower and say so", () => {
  const g = grade(W(0, [["bench-bb", sets(115, 8, 4, 150)], ["incline-bench-db", sets(35, 10, 4, 120)], ["lateral-raise-db", sets(12, 12, 4, 80)]], 12));
  console.log("grade light", g.score, g.letter);
  assert.ok(g.score >= 45 && g.score < 73, `light scored ${g.score}`);
  assert.ok(g.tips.some((t) => t.part === "weight"));
});

test("calibration: rushed, short and light is an F or D, with fixes", () => {
  const g = grade(W(0, [["bench-bb", [[135, 6, 0], [135, 5, 25], [135, 4, 600]]], ["pushdown", [[40, 8, 700], [40, 8, 20]]]], 10));
  assert.ok(g.score < 50, `scored ${g.score}`);
  assert.ok(g.tips.length === 2 && g.tips.every((t) => t.gain > 0 && t.title));
});

test("calibration: a beginner's first full workout gets a fair grade", () => {
  const w = W(0, [["chest-press-m", sets(70, 10, 4, 120)], ["lat-pulldown", sets(70, 10, 4, 120)], ["leg-press", sets(140, 10, 4, 150)]], 12);
  const g = grade(w, []);
  console.log("grade first", g.score, g.letter);
  assert.ok(g.score >= 75, `first workout scored ${g.score}`);
  assert.equal(part(g, "progress"), undefined);
});

// Copy a workout and change only when the sets were tapped.
const retap = (w, change) => {
  const c = structuredClone(w), all = c.exercises.flatMap((ex) => ex.sets);
  all.forEach((s, i) => { s.doneAt = change(s.doneAt, i, all); });
  return c;
};

test("late taps barely change the grade", () => {
  const w = W(0, push(), 13), exact = grade(w).score;
  const tapped = {
    "every third set logged 70 s late": retap(w, (t, i) => t + (i % 3 === 1 ? 70e3 : 0)),
    "all sets 15 to 45 s late": retap(w, (t, i) => t + 15e3 + (i * 7 % 4) * 10e3),
    "two sets logged together": retap(w, (t, i, all) => (i % 4 === 2 && all[i + 1] ? all[i + 1].doneAt - 3e3 : t)),
    "everything ticked at the end": retap(w, (t, i) => w.endedAt - 60e3 + i * 1500),
  };
  for (const [name, x] of Object.entries(tapped)) {
    const s = grade(x).score;
    console.log("grade", name, s, "exact", exact);
    assert.ok(Math.abs(s - exact) <= 4, `${name}: ${s} vs ${exact}`);
  }
  assert.ok(!tapsUsable(tapped["everything ticked at the end"]));
  assert.ok(setClusters(tapped["two sets logged together"]).some((c) => c.sets.length === 2));
});

test("average rest survives a late tap", () => {
  const w = W(0, [["bench-bb", sets(155, 8, 4, 150)]]);
  const late = retap(w, (t, i) => t + (i === 1 ? 60e3 : 0));
  assert.ok(Math.abs(restByExercise(w, find)[0].sec - 150) < 2);
  assert.ok(Math.abs(restByExercise(late, find)[0].sec - 150) < 2);
});

test("real bad pacing still costs points", () => {
  const rushed = grade(W(0, push().map(([id, s]) => [id, s.map(([a, b, r], i) => [a, b, i ? 15 : r])]), 13));
  const slow = grade(W(0, push().map(([id, s]) => [id, s.map(([a, b, r], i) => [a, b, i ? 840 : r])]), 13));
  assert.ok(part(rushed, "rest") < 60 && rushed.tips.some((t) => t.part === "rest"));
  assert.ok(part(slow, "rest") < 60);
});

test("leaving a workout open doesn't add training time", () => {
  const w = W(0, push(), 13), honest = workoutMs(w);
  const open = { ...w, endedAt: w.endedAt + 30 * 3600e3 };
  assert.ok(Math.abs(workoutMs(open) - honest) < 5 * 60e3);
  assert.ok(Math.abs(grade(open).score - grade(w).score) <= 2);
  assert.equal(workoutMs({ ...w, endedAt: w.startedAt + 15 * 60e3 }), 15 * 60e3);
});

test("a long run logged in one tap keeps its full time", () => {
  const w = { id: "run", startedAt: now, endedAt: now + 62 * 60e3, unit: "lb", plannedSets: 1,
    exercises: [{ key: "a", exId: "treadmill", sets: [{ key: "s", type: "normal", seconds: 3600, miles: 6, done: true, doneAt: now + 61 * 60e3 }] }] };
  assert.equal(workoutMs(w), 62 * 60e3);
  const g = grade(w, []);
  assert.equal(g.type, "Cardio");
  assert.deepEqual(g.parts.map((p) => p.id), ["time", "pace"]);
  assert.ok(g.score >= 88);
  const short = structuredClone(w); Object.assign(short.exercises[0].sets[0], { seconds: 600, miles: 1 });
  const s = grade(short, []);
  console.log("grade 60 min run", g.score, "10 min run", s.score);
  assert.ok(s.score < 53);
});

test("workout types", () => {
  const type = (list) => workoutType(W(0, list), find);
  assert.equal(type(push()), "Strength");
  assert.equal(type([["squat-bb", sets(225, 4, 5, 180)]]), "Heavy strength");
  assert.equal(type([["push-up", sets(0, 15, 4, 60)]]), "Bodyweight");
  const mixed = W(0, push());
  mixed.exercises.push({ key: "r", exId: "treadmill", sets: [{ type: "normal", seconds: 900, done: true, doneAt: mixed.endedAt }] });
  assert.equal(workoutType(mixed, find), "Mixed");
  const g = grade(mixed);
  assert.ok(Math.abs(g.parts.reduce((n, p) => n + p.weight, 0) - 1) < 1e-8);
  assert.equal(new Set(g.parts.map((p) => p.id)).size, g.parts.length);
  assert.ok(g.score >= grade(W(0, push())).score - 2, "adding cardio doesn't lower the grade");
});

test("heavy low-rep and bodyweight workouts can earn top grades too", () => {
  const heavyWeek = W(7, [["squat-bb", sets(275, 4, 5, 200)], ["bench-bb", sets(205, 4, 5, 200)], ["deadlift", sets(315, 3, 4, 200)]]);
  const heavy = grade(W(0, [["squat-bb", sets(280, 4, 5, 200)], ["bench-bb", sets(205, 4, 5, 200)], ["deadlift", sets(320, 3, 5, 200)]], 15), [heavyWeek]);
  const body = grade(W(0, [["push-up", sets(0, 20, 5, 75)], ["pull-up", sets(0, 8, 5, 120)], ["crunch", sets(0, 20, 5, 45)]], 15), [W(7, [["push-up", sets(0, 19, 5, 75)], ["pull-up", sets(0, 7, 5, 120)]])]);
  console.log("grade heavy", heavy.score, "bodyweight", body.score);
  assert.ok(heavy.score >= 88 && body.score >= 78);
});

test("fullness rises with less and less for each extra set", () => {
  assert.equal(fullness(0, 15), 0); assert.equal(fullness(15, 15), 1); assert.equal(fullness(40, 15), 1);
  assert.ok(fullness(3, 15) - fullness(2, 15) > fullness(13, 15) - fullness(12, 15));
});

test("next time uses the one formula, shows four at most and keeps workout order", () => {
  const nextOf = (w, profile) => gradeWorkout(w, [], find, profile).next;
  const held = W(0, [["bench-bb", sets(155, 8, 3, 150)]]);
  assert.equal(nextOf(held)[0].text, "155 lb × 9", "8 reps isn't the top of the range yet");
  const many = W(0, ["curl-db", "pushdown", "lateral-raise-db", "bench-bb", "squat-bb", "row-bb"].map((id) => [id, sets(100, 10, 3, 120)]));
  assert.deepEqual(nextOf(many).map((n) => n.exId), ["curl-db", "bench-bb", "squat-bb", "row-bb"]);
});

test("letters", () => {
  assert.equal(letterFor(95), "A+");
  assert.equal(letterFor(80), "B+");
  assert.equal(letterFor(30), "F");
});

test("future records don't change an old grade, and a warm-up-only workout scores zero", () => {
  const w = W(2, [["bench-bb", sets(100, 8, 11, 150)]], 11), future = W(0, [["bench-bb", sets(200, 8, 3, 150)]], 3);
  assert.equal(gradeWorkout(w, [w, future], find).score, gradeWorkout(w, [], find).score);
  const warm = W(0, [["bench-bb", [[45, 10, 0]]]]);
  warm.exercises[0].sets[0].type = "warmup";
  const g = gradeWorkout(warm, [], find);
  assert.equal(g.score, 0);
  assert.match(g.summary, /nothing to grade/);
});

test("perfect scores require progress, not just a long first session or rounding", () => {
  const session = weight => W(0, [["bench-bb", sets(weight, 8, 15, 150)]], 15);
  const history = [W(7, [["bench-bb", sets(200, 8, 15, 150)]])];
  assert.ok(grade(session(200), []).score <= 90);
  assert.ok(grade(session(200), history).score < 95);
  assert.equal(grade(session(209.9), history).score, 99);
  assert.equal(grade(session(210), history).score, 100);
  assert.ok(grade(W(0, push(5, 1), 17)).score < 100);
});

test("longer time alone cannot earn 100 or turn missing miles into pace progress", () => {
  const run = (days, seconds, miles) => {
    const w = W(days, [["treadmill", [[0, 0, seconds]]]]);
    Object.assign(w.exercises[0].sets[0], {seconds, miles});
    return w;
  };
  assert.ok(grade(run(0, 3600), [run(7, 2700)]).score <= 90);
  const firstPace = grade(run(0, 3600, 6), [run(7, 2700)]);
  assert.equal(part(firstPace, "progress"), undefined);
  assert.equal(firstPace.score, 90);
  assert.equal(grade(run(0, 3600, 6), [run(7, 3600, 5)]).score, 100);
});
