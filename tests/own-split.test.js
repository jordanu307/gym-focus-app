// "Let me pick" in sign-up: your own days become routines.
import test from "node:test";
import assert from "node:assert/strict";
import { nameDays, splitRoutines } from "../src/lib/split.js";
import { findExercise } from "../src/data/exercises.js";
import { stretches } from "../src/data/stretches.js";
import { freshCheckIn } from "../src/lib/checkin.js";
import { groupOf } from "../src/data/groups.js";
import { fillCoach } from "../src/lib/focus.js";

test("days you picked get names people use, and no two are the same", () => {
  const names = (list) => nameDays(list).map((d) => d.name);
  assert.deepEqual(names([["chest"], ["legs"], ["chest", "arms"]]), ["Chest day", "Leg day", "Chest and arms"]);
  assert.deepEqual(names([["chest"], ["back"], ["chest"]]), ["Chest day A", "Back day", "Chest day B"]);
  assert.equal(names([["chest", "abs", "legs", "calves", "arms"]])[0], "Day 1"); // too long to be a name
  const all = nameDays([["chest"], ["chest"], ["chest"]]); assert.deepEqual(all.map((d) => d.turn), [0, 1, 2]); assert.equal(new Set(all.map((d) => d.name)).size, 3);
});

test("each day only trains what you picked for it", () => {
  const find = (id) => findExercise(id), profile = { weekGoal: 3, sessionMinutes: 45, build: [] }; profile.coach = fillCoach({ goal: "muscle", experience: "intermediate", equipment: "gym" }, [], profile, find);
  const days = nameDays([["chest", "arms"], ["legs"], ["back"]]), made = splitRoutines(days, [], profile, freshCheckIn(), find, stretches);
  made.forEach((r, i) => { assert.ok(r.exercises.length >= 2, r.name); for (const x of r.exercises) assert.ok(days[i].muscles.includes(groupOf(find(x.exId))), `${r.name}: ${x.exId}`); });
  assert.deepEqual(made.map((r) => r.name), ["Chest and arms", "Leg day", "Back day"]);
});

test("10 minutes is short, and two hours really is longer, without piling it all on one muscle", async () => {
  const { makePlan, routineMinutes, LENGTHS, lengthLabel } = await import("../src/lib/split.js"), find = (id) => findExercise(id);
  const plan = (sessionMinutes, experience, aims = ["muscle"]) => { const p = { weekGoal: 5, sessionMinutes, build: [], aims, aim: aims[0] }; p.coach = { ...fillCoach({ goal: aims[0], experience, equipment: "gym" }, [], p, find), metrics: { age: "26" } }; return makePlan("ppl", [], p, freshCheckIn(), find, stretches).routines; };
  for (const experience of ["new", "regular", "expert"]) {
    for (const r of plan(10, experience, ["muscle", "cardio"])) assert.ok(routineMinutes(r.exercises) <= 12, `${experience} ${r.name} ${routineMinutes(r.exercises)}`);
    const long = plan(120, experience), hour = plan(60, experience), most = (list, i) => { const by = {}; for (const x of list[i].exercises) by[groupOf(find(x.exId))] = (by[groupOf(find(x.exId))] || 0) + x.sets.length; return Math.max(...Object.values(by)); }, before = plan(90, experience);
    long.forEach((r, i) => {
      assert.ok(r.exercises.length > hour[i].exercises.length, `${experience} ${r.name}`); assert.ok(routineMinutes(r.exercises) <= 125);
      assert.ok(most(long, i) <= Math.max(12, most(before, i)), `${experience} ${r.name}: ${most(long, i)} sets for one muscle`);
    });
  }
  assert.deepEqual([LENGTHS[0], LENGTHS.at(-1), lengthLabel(10), lengthLabel(120)], [10, 120, "10 min", "120+ min"]);
});
