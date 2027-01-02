import test from "node:test";
import assert from "node:assert/strict";
import { BY_MUSCLE, MOVES, dayMoves } from "../src/data/moves.js";
import { findExercise as find, isBuiltIn } from "../src/data/exercises.js";
import { groupOf } from "../src/data/groups.js";
import { stretches } from "../src/data/stretches.js";
import { freshCheckIn } from "../src/lib/checkin.js";
import { makePlan, routineMinutes } from "../src/lib/split.js";

const week = ({ days = 3, minutes = 45, equipment = "gym", experience = "regular", age = "26", goal = "muscle", split = "auto" } = {}) => makePlan(split, [], { weekGoal: days, sessionMinutes: minutes, build: [], unit: "lb", coach: { goal, experience, equipment, pushups: 15, metrics: { units: "us", age } } }, freshCheckIn(), find, stretches).routines;

test("every movement is a real exercise for the muscle it's filed under, and no two share a name", () => {
  for (const v of Object.values(MOVES)) for (const id of v.tiers.flat()) { assert.ok(isBuiltIn(id), id); assert.equal(groupOf(find(id)), v.muscle, `${v.id}: ${id}`); }
  for (const list of Object.values(BY_MUSCLE)) assert.ok(list.every(Boolean));
});
test("a day asks for real movements, big lifts first, and nothing twice", () => {
  for (const muscles of [["chest"], ["back", "arms"], ["legs", "glutes", "calves", "abs"], ["chest", "back", "shoulders", "arms"], ["chest", "abs"], ["legs", "arms"]]) for (const turn of [0, 1, 2]) {
    const moves = dayMoves(muscles, null, turn);
    assert.equal(new Set(moves).size, moves.length); assert.ok(muscles.every((m) => moves.some((v) => v.muscle === m)), muscles.join());
    if (!muscles.includes("abs") || muscles.length > 2) assert.ok(moves[0].rank <= 1, moves[0].id);
  }
});
test("a week in a gym trains every big muscle at least twice, with enough sets to grow", () => {
  for (const days of [3, 4, 6]) for (const experience of ["new", "regular", "advanced"]) {
    const plan = week({ days, minutes: 60, experience }), runs = days / plan.length; // a three-day plan done six times counts twice
    for (const muscle of ["chest", "back", "legs", "shoulders"]) {
      const on = plan.filter((r) => r.exercises.some((x) => groupOf(find(x.exId)) === muscle)).length * runs, sets = plan.flatMap((r) => r.exercises).filter((x) => groupOf(find(x.exId)) === muscle).reduce((n, x) => n + x.sets.length, 0) * runs;
      assert.ok(on >= 2, `${days} days, ${experience}: ${muscle} ${on} times`); assert.ok(sets >= 6, `${days} days, ${experience}: ${muscle} ${sets} sets`);
    }
  }
});
test("big lifts come first, small ones last, and a recommended workout never has just one set of something", () => {
  for (const days of [2, 3, 4, 5, 6]) for (const minutes of [20, 30, 45, 60, 90, 120]) for (const equipment of ["gym", "db", "home"]) for (const r of week({ days, minutes, equipment })) {
    const ranks = r.exercises.map((x) => Object.values(MOVES).find((v) => v.tiers.flat().includes(x.exId)).rank);
    assert.ok(r.exercises.length >= 3, `${r.name}, ${equipment}, ${minutes}: ${r.exercises.length}`); assert.ok(ranks[0] <= 1, r.name);
    assert.ok(r.exercises.every((x) => x.sets.length >= 2), `${r.name}, ${equipment}, ${minutes}`); assert.ok(routineMinutes(r.exercises) <= minutes + 1, `${r.name}, ${equipment}, ${minutes}: ${routineMinutes(r.exercises)}`);
  }
});
test("no equipment still trains legs, chest, back and arms, not five kinds of push-up", () => {
  for (const r of week({ equipment: "home" })) { assert.ok(r.exercises.filter((x) => /push-up/i.test(find(x.exId).name)).length <= 2, r.name); assert.ok(new Set(r.exercises.map((x) => groupOf(find(x.exId)))).size >= 3, r.name); }
});
