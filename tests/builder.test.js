import test from "node:test";
import assert from "node:assert/strict";
import { exerciseTarget, dailyPlan } from "../src/lib/stats.js";
import { findExercise as find } from "../src/data/exercises.js";
import { stretches } from "../src/data/stretches.js";
import { gradeWorkout } from "../src/lib/grade.js";

const now = new Date(2026, 9, 14, 12).getTime();
const coach = { goal: "strength", metrics:{ age:"23" }, equipment:"gym", experience:"regular" };
const profile = { unit:"lb", coach, weekGoal:5 };
const lift = (day, reps = [8,8], weight = 100, unit = "lb") => ({
  id: String(day), unit, startedAt: now - day * 864e5 - 6e5, endedAt: now - day * 864e5,
  exercises: [{ exId: "bench-bb", sets: [
    { type:"warmup", reps:5, weight:20, done:true },
    ...reps.map(n => ({ type:"normal", weight, reps:n, done:true })),
    { type:"normal", weight:200, reps:5, done:false },
  ] }],
});
const target = (history, prefs = {}, easy = false) =>
  exerciseTarget(find("bench-bb"), history, { ...profile, coach:{...coach,...prefs} }, now, easy);
const plan = (check = {}, prefs = {}, settings = {}) =>
  dailyPlan([], { ...profile, coach:{...coach,...prefs}, ...settings }, { sore:[], ...check }, find, stretches, now);

test("increase only after repeat sets at the same load on two different days", () => {
  assert.equal(target([lift(6),lift(2)]).text, "105 lb × 5");
  assert.equal(target([lift(2,[7,6])]).text, "100 lb × 7");
  for (const history of [[lift(2)], [lift(2),lift(2)], [lift(1),lift(2,[8])],
    [lift(2),lift(6,[7,8])], [lift(2),lift(6,[8,8],95)], [lift(2),lift(29)]]) {
    assert.equal(target(history).increase,false);
  }
  const failure = lift(2);
  failure.exercises[0].sets[1].type = "failure";
  assert.equal(target([failure,lift(4)]).increase,false);
  assert.match(target([lift(31)]).text,/easy reps/);
  assert.match(target([]).text,/easy reps/);
  assert.equal(target([lift(1,[8,8],10),lift(5,[8,8],10)]).increase,false);
});
test("goals, readiness, unit conversion and age gate progression", () => {
  const history = [lift(2),lift(6)];
  for (const prefs of [{metrics:{}}, {metrics:{age:"17"}}, {phase:"cut"}, {experience:"new"}, {goal:"muscle"}])
    assert.equal(target(history,prefs).increase,false);
  assert.equal(target(history,{},true).increase,false);
  assert.equal(target([lift(3,[10,9])],{goal:"muscle"}).text,"100 lb × 10");
  assert.equal(target([lift(3,[10,9])],{goal:"muscle",phase:"cut"}).text,"100 lb × 9");
  assert.equal(target([lift(2,[7,6],50,"kg")]).text,"110.2 lb × 7");
  assert.equal(gradeWorkout(history[0],history,find,profile).next[0].text,target(history).text);
});
test("time budget accounts for rest, phase and setup", () => {
  assert.equal(plan({minutes:10}).exercises.length,1);
  assert.equal(plan({minutes:45},{phase:"bulk"}).exercises[0].sets.length,3);
  assert.equal(plan({minutes:45},{phase:"cut"}).exercises[0].sets.length,2);
  for (const minutes of [10,15,20,30,45,60,90]) {
    const result = plan({minutes}, {goal:"muscle"}, {suggestRest:false,restSec:300});
    assert.ok(result.estimate <= minutes);
    assert.ok(result.exercises.length > 0);
  }
});
test("gear, refresh and swaps respect equipment, soreness and movement families", () => {
  const limited = plan({sore:["triceps"], rotation:1, picks:["bench-bb","curl-db"]},{gear:["db"]});
  assert.equal(limited.exercises[0].exId,"curl-db");
  const all = limited.exercises.flatMap(x => [x.exId,...x.alternatives]);
  assert.ok(!all.includes("bench-db") && !all.includes("push-up") && !all.includes("row-db"));
  assert.ok(all.every(id => ["Dumbbell","Bodyweight"].includes(find(id).equipment)));
  assert.notEqual(plan().exercises[0].exId,plan({rotation:1}).exercises[0].exId);
  assert.ok(!plan({picks:["curl-db","hammer-curl"]}).exercises.some(x => x.exId === "hammer-curl"));
});
