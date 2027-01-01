// The Next time formula (exerciseTarget in stats.js), and names for workouts nobody named.
import test from "node:test";
import assert from "node:assert/strict";
import { exerciseTarget, nextWeight } from "../src/lib/stats.js";
import { missedSpots } from "../src/lib/spots.js";
import { nameFor, isUnnamed } from "../src/lib/names.js";
import { cleanWorkout } from "../src/lib/clean.js";
import { findExercise as find } from "../src/data/exercises.js";

const DAY = 864e5, now = new Date(2027, 0, 10, 12).getTime();
const W = (id, days, sets, unit = "lb") => ({ id: id + days, unit, startedAt: now - days * DAY - 36e5, endedAt: now - days * DAY, exercises: [{ exId: id, sets: sets.map(([weight, reps, type = "normal"]) => ({ type, weight, reps, done: true })) }] });
const person = (age, more = {}) => ({ unit: "lb", coach: { goal: "muscle", experience: "regular", metrics: { age } , ...more } });
const at = (weight, ...reps) => reps.map((n) => [weight, n]);
const next = (id, who, ...sessions) => exerciseTarget(find(id), sessions.map((s, i) => W(id, i * 4, s)), who, now);
const adult = person("25"), teen = person("16"), strong = person("25", { goal: "strength" });

test("reps first: beat the weakest set by one", () => {
  assert.equal(next("bench-bb", adult, at(135, 10, 10, 10)).text, "135 lb × 11");
  assert.equal(next("bench-bb", adult, at(135, 12, 11, 9)).text, "135 lb × 10+");
  assert.equal(next("pull-up", adult, at(null, 8, 7, 6)).text, "7+ reps");
});
test("then weight, once every set reaches the top", () => {
  assert.deepEqual([next("bench-bb", adult, at(135, 12, 12, 12)).text, next("bench-bb", adult, at(135, 12, 12, 11)).move], ["140 lb × 10", "reps"]);
  assert.equal(next("squat-bb", adult, at(225, 5, 5, 5, 5, 5)).text, "230 lb × 4", "5x5 goes up, in small steps");
  assert.equal(next("squat-bb", strong, at(225, 8, 8, 8)).text, "235 lb × 6");
  assert.equal(next("squat-bb", strong, at(135, 12, 12, 12)).text, "145 lb × 8", "too light for a strength goal: up to 10%");
  assert.equal(next("calf-raise", adult, at(200, 20, 20, 20)).text, "205 lb × 18", "high-rep lifters stay high");
});
test("only when it fits: small dumbbells earn the jump with reps", () => {
  for (const n of [12, 15, 17]) assert.equal(next("lateral-raise-db", adult, at(20, n, n, n)).text, `20 lb × ${n + 1}`);
  assert.equal(next("lateral-raise-db", adult, at(20, 18, 18, 18)).text, "25 lb × 8");
});
test("under 18 or no age: two good days first, and never below 8 reps on purpose", () => {
  const top = at(135, 12, 12, 12);
  for (const who of [teen, person(undefined), { unit: "lb" }]) {
    assert.deepEqual([next("bench-bb", who, top).move, next("bench-bb", who, top).text], ["same", "135 lb × 12"]);
    assert.equal(next("bench-bb", who, top, top).text, "140 lb × 10");
    assert.equal(next("bench-bb", who, at(185, 5, 5, 5), at(185, 5, 5, 5)).move, "reps");
  }
  // Youth guidelines say 5 to 10% at a time, so a small dumbbell's 25% jump is never suggested. Reps stop at 15.
  for (const who of [teen, { unit: "lb" }]) for (const n of [12, 15, 20, 30]) {
    const t = next("lateral-raise-db", who, at(20, n, n, n), at(20, n, n, n));
    assert.deepEqual([t.move, t.text], n < 15 ? ["reps", "20 lb × 13"] : ["same", `20 lb × ${n}`]);
  }
  const twice = [W("bench-bb", 0, top), { ...W("bench-bb", 0, top), id: "x", endedAt: now - 2 * 36e5, startedAt: now - 3 * 36e5 }];
  assert.equal(exerciseTarget(find("bench-bb"), twice, teen, now).move, "same", "twice in one day is one day");
});
test("worse twice in a row means 10% lighter, one bad day doesn't", () => {
  assert.deepEqual([next("bench-bb", adult, at(185, 6, 6, 5), at(185, 8, 7, 6), at(185, 8, 8, 8))].map((t) => [t.text, t.move])[0], ["165 lb × 9", "lighter"]);
  assert.equal(next("bench-bb", adult, at(185, 6, 6, 5), at(185, 8, 8, 8), at(185, 8, 8, 7)).move, "reps");
  assert.equal(next("bench-bb", adult, at(155, 8, 8, 8), at(170, 8, 8, 8), at(185, 8, 8, 8)).move, "reps", "going lighter on purpose isn't a bad day");
});
test("drop sets, one heavy single and pyramids don't confuse it", () => {
  assert.equal(next("bench-bb", adult, [[185, 8], [185, 8], [135, 12, "drop"]]).text, "185 lb × 9");
  assert.equal(next("bench-bb", adult, [[185, 8], [185, 8], [185, 8], [225, 1]]).text, "185 lb × 9");
  assert.equal(next("bench-bb", adult, [[135, 12], [155, 10], [175, 8]]).text, "175 lb × 9");
});
test("help on assisted pull-ups goes down, not up", () => {
  assert.equal(next("assisted-pull-up", adult, at(60, 10, 10, 10)).text, "55 lb help × 8");
  assert.equal(next("assisted-pull-up", adult, at(60, 8, 7)).text, "60 lb help × 8+");
});
test("cardio never grows more than 10%, and nobody is told to do less than they just did", () => {
  const run = (id, ...secs) => exerciseTarget(find(id), [{ id: "r", unit: "lb", startedAt: now - 9e6, endedAt: now, exercises: [{ exId: id, sets: secs.map((seconds) => ({ type: "normal", seconds, done: true })) }] }], adult, now).text;
  for (let min = 10; min < 60; min++) assert.ok(parseInt(run("treadmill", min * 60)) <= min * 1.1 && parseInt(run("treadmill", min * 60)) > min, String(min));
  assert.deepEqual([run("treadmill", 5400), run("treadmill", 300), run("plank", 45, 40), run("plank", 90)], ["90 minutes", "6 minutes", "45 sec", "90 sec"]);
});
test("for any weight and reps: steps stay at 10% or the smallest step there is, and always leave enough reps", () => {
  for (const id of ["bench-bb", "squat-bb", "curl-db", "leg-press", "deadlift"]) for (const who of [adult, teen, strong]) for (let w = 5; w <= 500; w += 2.5) for (const n of [1, 3, 5, 8, 10, 12, 15, 20, 30]) {
    const e = find(id), t = next(id, who, at(w, n, n, n), at(w, n, n, n)), [, to, reps] = /^([\d.]+) lb × (\d+)\+?$/.exec(t.text) || [];
    assert.ok(to, t.text);
    if (t.move !== "weight") { assert.equal(+to, w); assert.ok(+reps >= n); continue; }
    assert.ok(+to > w && (+to <= w * 1.1 + 1e-9 || (who !== teen && +to - w <= 5)), `${id} ${w} to ${to}`);
    assert.ok(+reps >= (who === teen ? 8 : 3) && +reps <= n, `${id} ${w}x${n} to ${t.text}`);
    assert.ok(w * (1 + n / 30) >= to * (1 + reps / 30) * 0.99, "the target is something they can already do");
  }
});
test("a part you missed: an extra exercise under 10 sets a week, a swap over it", () => {
  const many = { ...W("bench-bb", 0, at(135, 8, 8, 8)), id: "now" }, old = (d) => W("bench-db", d, at(50, 8, 8, 8, 8));
  assert.equal(missedSpots(many, [], find, {})[0].swap, false);
  assert.equal(missedSpots(many, [old(2), old(4)], find, {})[0].swap, true);
  assert.ok(!missedSpots({ ...many, exercises: [...many.exercises, ...W("lateral-raise-db", 0, at(20, 12, 12)).exercises] }, [], find, {}).some((m) => m.spot === "frontDelt"), "bench already works the front delts");
});
test("workouts nobody named get a name from what was done", () => {
  const done = (...list) => list.map(([exId, n]) => ({ exId, sets: Array.from({ length: n }, () => ({ type: "normal", done: true, weight: 50, reps: 10 })) }));
  const name = (...list) => nameFor(done(...list), find);
  assert.equal(name(["bench-bb", 4], ["pushdown", 3]), "Chest and triceps");
  assert.equal(name(["row-bb", 4], ["lat-pulldown", 3], ["curl-db", 3]), "Back and biceps");
  assert.equal(name(["squat-bb", 4], ["leg-curl", 3], ["calf-raise", 3]), "Leg day");
  assert.equal(name(["bench-bb", 3], ["ohp-bb", 3], ["pushdown", 3]), "Push day");
  assert.equal(name(["bench-bb", 3], ["row-bb", 3], ["squat-bb", 3]), "Full body");
  assert.equal(name(["curl-db", 3], ["pushdown", 3]), "Arm day");
  assert.equal(name(["squat-bb", 5]), "Squat");
  assert.equal(name(["treadmill", 1], ["bike", 1]), "Cardio");
  assert.equal(name(), "Workout");
  for (const t of ["", "  ", null, "Workout", "Evening workout"]) assert.ok(isUnnamed(t));
  for (const t of ["Push day", "Workout A", "My evening workout"]) assert.ok(!isUnnamed(t));
  assert.equal(cleanWorkout({ title: "Afternoon workout", startedAt: 1, endedAt: 2, exercises: done(["bench-bb", 4], ["pushdown", 3]) }, "a").title, "Chest and triceps");
  assert.equal(cleanWorkout({ title: "", exercises: [{ exId: "custom-x", sets: [{ done: true }] }] }, "a").title, "Workout");
});
