// Goals you can combine, and what each one really changes. Push-ups from a slider.
import test from "node:test";
import assert from "node:assert/strict";
import { AIMS, aimsOf, mainAim, wantsCardio } from "../src/lib/goals.js";
import { makePlan, routineMinutes } from "../src/lib/split.js";
import { pushUpCount, pushUpWords } from "../src/lib/pushups.js";
import { cleanBackup } from "../src/lib/clean.js";
import { findExercise } from "../src/data/exercises.js";
import { stretches } from "../src/data/stretches.js";

const calm = { sore: [], pain: false, feel: "", focus: [], picks: [], rotation: 0 }, now = Date.UTC(2027, 0, 1, 15);
const me = (aims, more = {}, coach = {}) => ({ unit: "lb", weekGoal: 3, sessionMinutes: 45, build: [], spots: [], restByEx: {}, suggestRest: true, aims, aim: mainAim(aims), ...more, coach: { goal: mainAim(aims), experience: "regular", equipment: "gym", pushups: 20, metrics: { units: "us", age: "25" }, ...coach } });
const plan = (profile) => makePlan("auto", [], profile, calm, (id) => findExercise(id), stretches, now).routines;
const cardio = (r) => r.exercises.filter((x) => findExercise(x.exId).muscle === "cardio").map((x) => x.exId), sets = (r) => r.exercises.reduce((n, x) => n + x.sets.length, 0);

test("six goals, and older answers still count", () => {
  assert.equal(Object.keys(AIMS).length, 6); assert.deepEqual(aimsOf({ aims: ["muscle", "sport"] }), ["muscle", "sport"]); assert.deepEqual(aimsOf({ coach: { goal: "habit" } }), ["habit"]); assert.deepEqual(aimsOf({ aim: "strength" }), ["strength"]); assert.deepEqual(aimsOf({}), []);
  assert.deepEqual(aimsOf({ aims: ["constructor", "muscle", "muscle", "<b>"] }), ["muscle"], "nothing made up gets in"); assert.deepEqual(cleanBackup({ profile: { aims: ["cardio", "habit"] } }).profile.aims, ["cardio", "habit"], "goals are in the backup");
  for (const [aims, main] of [[["muscle", "strength"], "strength"], [["sport", "habit"], "strength"], [["muscle", "habit"], "muscle"], [["cardio"], "habit"], [["health", "cardio"], "habit"], [[], undefined]]) assert.equal(mainAim(aims), main, aims.join());
});
test("every mix of goals makes a full week of workouts", () => {
  const ids = Object.keys(AIMS);
  for (let n = 1; n < 2 ** ids.length; n++) for (const equipment of ["gym", "db", "home"]) { const aims = ids.filter((_, i) => n & (1 << i)), week = plan(me(aims, {}, { equipment })); assert.ok(week.length === 3 && week.every((r) => r.exercises.length >= 2), aims.join()); for (const r of week) assert.equal(cardio(r).length, wantsCardio({ aims }) ? 1 : 0, aims.join()); }
});
test("each goal changes the plan", () => {
  const [base] = plan(me(["muscle"])), [strong] = plan(me(["strength"])), [sport] = plan(me(["sport"])), [habit] = plan(me(["habit"])), [fit] = plan(me(["muscle", "cardio"])), [health] = plan(me(["health"]));
  assert.ok(Math.max(...strong.exercises.map((x) => x.sets.length)) > Math.max(...base.exercises.map((x) => x.sets.length))); assert.deepEqual(sport, strong); assert.ok(habit.exercises.length <= 4); assert.ok(sets(fit) <= sets(base)); assert.equal(cardio(fit).length, 1); assert.ok(health.exercises.length <= 5 && cardio(health).length === 1);
  assert.equal(new Set(plan(me(["cardio"])).flatMap(cardio)).size, 3, "a gym takes turns between machines"); assert.deepEqual(new Set(plan(me(["cardio"], {}, { equipment: "home" })).flatMap(cardio)), new Set(["fx-jumping_jacks"]), "no equipment needed at home"); assert.equal(fit.exercises.at(-1).exId, cardio(fit)[0], "cardio comes last");
});
test("cardio fits in the time you have", () => {
  for (const sessionMinutes of [10, 20, 30, 45, 60, 90, 120]) for (const r of plan(me(["muscle", "cardio"], { sessionMinutes }))) assert.ok(routineMinutes(r.exercises) <= sessionMinutes + 3, `${sessionMinutes}: ${routineMinutes(r.exercises)}`);
});
test("push-ups: 0 to 100 and more, and the old answers", () => {
  assert.deepEqual([null, undefined, "", true, false, 5, 10, 37, 100, 400, -3].map(pushUpCount), [null, null, null, 10, 0, 5, 10, 37, 100, 100, 0]); assert.deepEqual([0, 1, 99, 100].map(pushUpWords), ["None yet", "1", "99", "100+"]);
  const pushy = (pushups) => plan(me(["muscle"], {}, { equipment: "home", pushups })).flatMap((r) => r.exercises.map((x) => x.exId)); assert.ok(!pushy(0).includes("push-up")); assert.ok(pushy(1).includes("push-up"));
});
