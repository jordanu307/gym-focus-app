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

test("goals, effort, phases, units and a long break change the target", () => {
  const history = [lift(2), lift(6)]; // strength goal, intermediate: 5 to 8 reps
  assert.equal(target(history).text, "105 lb × 6");
  assert.equal(target([lift(2,[7,6])]).text, "100 lb × 7+");
  assert.equal(target(history,{goal:"muscle"}).text, "100 lb × 9");
  assert.equal(target(history,{phase:"cut"}).text, "100 lb × 8");
  assert.equal(target(history,{},true).text, "90 lb × 8");
  assert.equal(target([lift(2,[7,6],50,"kg")]).text,"110.2 lb × 7+");
  assert.match(target([lift(31)]).text,/easy reps/);
  assert.equal(target([]).text,"5 to 8 hard reps"); assert.equal(target([],{goal:"muscle"}).text,"8 to 12 hard reps");
  for (const easier of [{experience:"new"},{metrics:{age:"16"}},{metrics:{}}]) assert.equal(target([],easier).text,"8 easy reps");
  assert.equal(target([],{},true).text,"8 easy reps");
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
