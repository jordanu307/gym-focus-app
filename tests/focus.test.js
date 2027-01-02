import test from "node:test";
import assert from "node:assert/strict";
import { phasesFor } from "../src/lib/goals.js";
import { SLOTS, autoFocus, fillCoach, focusPlan, focusName, planToday, canUse } from "../src/lib/focus.js";
import { COLLECTIONS, EXPLORE } from "../src/data/explore.js";
import { EXERCISES, findExercise as find } from "../src/data/exercises.js";
import { stretches } from "../src/data/stretches.js";

const now = new Date(2026, 11, 30, 18).getTime(), day = 864e5;
const profile = (coach = {}) => ({ unit: "lb", weekGoal: 3, sessionMinutes: 45, restByEx: {}, suggestRest: true,
  coach: { goal: "muscle", equipment: "gym", experience: "regular", pushups: true, metrics: { units: "us", age: "22" }, ...coach } });
const check = (x = {}) => ({ sore: [], feel: "", pain: false, ...x });
const workout = (exId, ago) => ({ id: exId + ago, unit: "lb", startedAt: now - ago - 36e5, endedAt: now - ago,
  exercises: [{ exId, sets: [1, 2, 3].map(() => ({ type: "normal", weight: 135, reps: 8, done: true })) }] });
const plan = (ids, w = [], c = {}, p = {}) => focusPlan(ids, w, profile(p), check(c), find, stretches, now);
// What each pick is allowed to contain.
const fits = { chest: (e) => e.muscle === "chest", back: (e) => e.muscle === "back", shoulders: (e) => e.muscle === "shoulders", arms: (e) => e.muscle === "arms",
  abs: (e) => e.muscle === "core", glutes: (e) => e.target === "Glutes", legs: (e) => ["Quads", "Hamstrings"].includes(e.target), calves: (e) => e.target === "Calves" };
const known = new Set(EXERCISES.map((e) => e.id));

test("every exercise offered for a muscle trains that muscle", () => {
  for (const [id, slots] of Object.entries(SLOTS)) for (const exId of slots.flat()) {
    assert.ok(known.has(exId), "missing " + exId);
    assert.ok(fits[id](find(exId)), `${exId} (${find(exId).target}) is not ${id}`);
  }
});
test("picking chest gives a chest workout, even if chest is sore or was trained yesterday", () => {
  for (const [w, c] of [[[], {}], [[workout("bench-bb", day)], {}], [[], { sore: ["chest", "shoulders", "triceps"] }], [[workout("bench-bb", 36e5)], {}]]) {
    const p = plan(["chest"], w, c);
    assert.equal(p.name, "Chest day");
    assert.ok(p.exercises.length >= 3, p.exercises.length);
    assert.ok(p.exercises.every((x) => find(x.exId).muscle === "chest"));
  }
});
test("a sore or tired muscle makes the workout lighter and says why", () => {
  const usual = plan(["chest"]), sore = plan(["chest"], [], { sore: ["chest"] }), again = plan(["chest"], [workout("bench-bb", 20 * 36e5)]);
  assert.ok(sore.exercises[0].sets.length < usual.exercises[0].sets.length);
  assert.match(sore.notes[0], /chest is sore/);
  assert.match(again.notes[0], /trained chest yesterday/);
});
test("each pick fits, for every kind of equipment", () => {
  for (const id of Object.keys(SLOTS)) for (const equipment of ["home", "db", "gym"]) {
    const p = plan([id], [], {}, { equipment });
    for (const x of p.exercises) { assert.ok(fits[id](find(x.exId))); assert.ok(canUse(find(x.exId), profile({ equipment }).coach)); }
    if (!p.exercises.length) assert.match(p.reasons[0], /equipment/);
  }
});
test("two picks share the workout and swaps stay on the same muscle", () => {
  const p = plan(["chest", "back"]);
  const groups = p.exercises.map((x) => find(x.exId).muscle);
  assert.ok(groups.includes("chest") && groups.includes("back"));
  for (const x of p.exercises) for (const alt of x.alternatives) assert.equal(find(alt).muscle, find(x.exId).muscle);
  assert.equal(new Set(p.exercises.map((x) => x.exId)).size, p.exercises.length);
});
test("each training phase changes something, and under 18 only the easier week does", () => {
  const sets = (phase, minutes = 60, age = "22") => plan(["legs"], [], { minutes }, { phase, metrics: { units: "us", age } }).exercises[0].sets.length;
  assert.deepEqual(["base", "lean", "bulk", "cut", "recomp", "maintain", "strength", "deload"].map((x) => sets(x)), [3, 3, 4, 2, 3, 2, 3, 2]);
  assert.deepEqual(["base", "bulk", "cut", "strength", "deload"].map((x) => sets(x, 60, "16")), [2, 2, 2, 2, 1]);
  assert.deepEqual([Object.keys(phasesFor(16)), Object.keys(phasesFor(undefined)), Object.keys(phasesFor(18)).length], [["base", "deload"], ["base", "deload"], 8]);
  assert.match(plan(["legs"], [], {}, { phase: "deload" }).notes[0], /Deload/);
  assert.match(plan(["legs"], [workout("squat-bb", 9 * day)], {}, { phase: "strength" }).exercises[0].target.text, /× [5-8]$/);
});
test("skipped questions are filled from what you've logged, or with what works for anyone", () => {
  const blank = fillCoach({}, [], {}, find);
  assert.deepEqual(blank, { goal: "muscle", experience: "new", equipment: "home", pushups: 0 });
  assert.ok(planToday([], { ...profile(), coach: { ...blank, metrics: {} } }, check(), find, stretches, now).exercises.length >= 3);
  const lifter = fillCoach({ goal: "strength" }, Array.from({ length: 9 }, (_, i) => workout("leg-press", (i + 3) * day)), {}, find);
  assert.deepEqual([lifter.goal, lifter.experience, lifter.equipment], ["strength", "regular", "gym"]);
  assert.equal(fillCoach({ equipment: "db", pushups: 0 }, [workout("bench-bb", day)], {}, find).equipment, "db");
});
test("lifts you already do come first", () => {
  assert.equal(plan(["legs"], [workout("leg-press", 9 * day)]).exercises[0].exId, "leg-press");
});
test("pain means no workout, and short days stay short", () => {
  assert.equal(plan(["legs"], [], { pain: true }).exercises.length, 0);
  const short = plan(["legs"], [], { minutes: 15 });
  assert.ok(short.exercises.length >= 1 && short.estimate <= 16);
});
test("names", () => {
  assert.deepEqual(["legs", "arms", "chest", "calves", "abs"].map((x) => focusName([x])), ["Leg day", "Arm day", "Chest day", "Calf day", "Abs day"]);
  assert.equal(focusName(["chest", "back"]), "Chest and back");
  assert.equal(focusName(["chest", "shoulders", "arms"]), "Chest, shoulders and arms");
  assert.equal(focusName(["chest", "back", "shoulders"]), "Upper body");
  assert.equal(focusName(["chest", "back", "legs", "arms"]), "Full body");
});
test("without picks Spotter still chooses", () => {
  assert.ok(planToday([], profile(), check(), find, stretches, now).exercises.length);
});
test("Pick for me chooses one sensible day", () => {
  const pick = (w = [], c = {}, p = {}, extra = {}) => autoFocus(w, { ...profile(p), ...extra }, check(c), find, stretches, now);
  assert.deepEqual(pick([], {}, { experience: "new" }), ["chest", "back", "legs", "abs"]);
  const chestYesterday = pick([workout("bench-bb", 24 * 36e5)]);
  assert.ok(!chestYesterday.includes("chest"), chestYesterday);
  assert.ok(!pick([], { sore: ["quads"] }).includes("legs"));
  assert.ok(pick([workout("squat-bb", 3 * day), workout("lat-pulldown", 3 * day), workout("bench-bb", 5 * day)]).includes("chest"));
  assert.ok(pick([], {}, {}, { build: ["back"] }).includes("back"));
  const p = planToday([workout("bench-bb", 24 * 36e5)], profile(), check(), find, stretches, now);
  assert.ok(p.exercises.length >= 3 && p.exercises.every((x) => find(x.exId).muscle !== "chest"));
});
test("ready-made routines only use what their name says", () => {
  const gear = { home: ["Bodyweight"], travel: ["Bodyweight"], dumbbells: ["Dumbbell", "Bodyweight"], bands: ["Band"] };
  assert.equal(new Set(EXPLORE.map((x) => x.id)).size, EXPLORE.length);
  for (const c of COLLECTIONS) for (const x of c.routines) for (const e of x.exercises) {
    assert.ok(known.has(e.exId), "missing " + e.exId);
    if (gear[c.id]) assert.ok(gear[c.id].includes(find(e.exId).equipment), `${x.name}: ${e.exId} needs ${find(e.exId).equipment}`);
  }
  const only = (id, ok) => EXPLORE.find((x) => x.id === id).exercises.forEach((e) => assert.ok(ok(find(e.exId)), id + " " + e.exId));
  only("gym-legs", (e) => e.muscle === "legs"); only("home-legs", (e) => e.muscle === "legs"); only("home-core", (e) => e.muscle === "core");
  only("db-arms", (e) => e.muscle === "arms"); only("gym-push", (e) => ["chest", "shoulders", "arms"].includes(e.muscle)); only("gym-pull", (e) => ["back", "arms"].includes(e.muscle));
  only("cardio-mix", (e) => e.muscle === "cardio");
});
test("dragging today's exercises changes the order and nothing else", () => {
  const p = planToday([], profile(), check(), find, stretches, now), ids = p.exercises.map((x) => x.exId), turned = [...ids].reverse();
  const q = planToday([], profile(), check({ order: turned }), find, stretches, now);
  assert.deepEqual(q.exercises.map((x) => x.exId), turned);
  assert.deepEqual(q.exercises.map((x) => x.sets.length).reverse(), p.exercises.map((x) => x.sets.length)); assert.equal(q.estimate, p.estimate);
});
test("there is always a workout, however much you trained, unless something hurts", () => {
  const all = ["bench-bb", "squat-bb", "lat-pulldown", "shoulder-press-db", "curl-db", "hip-thrust", "calf-raise", "crunch"], busy = (ago) => all.map((id, i) => ({ ...workout(id, ago + i * 6e4), id: id + ago }));
  for (const level of ["beginner", "regular", "expert"]) for (const w of [busy(36e5), busy(36e5).concat(busy(day)), [0, 1, 2, 3, 4, 5, 6].flatMap((d) => busy(36e5 + d * day))]) {
    const p = planToday(w, { ...profile({ experience: level }), weekGoal: 1 }, check(), find, stretches, now);
    assert.ok(p.exercises.length > 1, `${level}: ${p.name}`); assert.ok(!/rest/i.test(p.name), p.name);
  }
  const p = planToday([], profile(), check({ pain: true }), find, stretches, now); assert.equal(p.exercises.length, 0); assert.match(p.reasons[0], /pain/);
});
