import { test } from "node:test";
import assert from "node:assert/strict";
import { recentAreas, weeklyPace, weeklySchedule } from "../src/lib/stats.js";
import { stretches, buildRoutine, defaultPicks, groupsFor, groupOf, library, routineSeconds, GROUPS, RECOVERY_ROUTINES } from "../src/data/stretches.js";
import { findExercise } from "../src/data/exercises.js";

const now = new Date(2026, 11, 15, 18).getTime(); // Tuesday
const hour = 3600000;
const session = (ago, mins = 30) => ({ startedAt: now - ago * hour - mins * 60000, endedAt: now - ago * hour });
const plan = { weekGoal: 3, weekMinutes: 90, sessionMinutes: 30 };

test("weekly count and time can be on different paces", () => {
  const result = weeklyPace([session(16, 20), session(80), session(-10), { startedAt: now }], plan, now);
  assert.deepEqual(result, { count: 1, minutes: 20, daysLeft: 5, workoutsStatus: "On track", minutesStatus: "Behind pace" });
  assert.equal(weeklyPace([session(24), session(8), session(1)], plan, now).minutesStatus, "Goal met");
  assert.equal(weeklyPace([], { weekGoal: 3 }, now).minutesStatus, null);
});

test("local Sunday resets the week, even across a clock change", () => {
  const sunday = new Date(2026, 2, 8, 12).getTime();
  const saturday = new Date(2026, 2, 7, 23).getTime();
  const result = weeklyPace([{ startedAt: saturday, endedAt: saturday + 60000 }], plan, sunday);
  assert.equal(result.workoutsStatus, "New week");
  assert.equal(result.daysLeft, 7);
  assert.equal(weeklyPace([], plan, saturday).workoutsStatus, "Behind pace");
});

test("recommend enough sessions for partial days and flag infeasible minutes", () => {
  assert.deepEqual(weeklySchedule(100, 45, 4), { sessions: 3, planned: 100, shortfall: 0 });
  assert.deepEqual(weeklySchedule(120, 30, 3), { sessions: 3, planned: 90, shortfall: 30 });
});

test("recent training is counted per area, for the last three days only", () => {
  const ex = (exId, n) => ({ exId, sets: [...Array(n).fill({ done: true }), { done: true, type: "warmup" }, { done: false }] });
  const workouts = [
    { ...session(72), exercises: [ex("bench-bb", 3), ex("squat-bb", 2), ex("missing", 8)] },
    { ...session(1), exercises: [ex("bench-db", 2), ex("custom", 1), ex("rdl", 0)] },
    { ...session(73), exercises: [ex("deadlift", 4)] },
    { ...session(-1), exercises: [ex("lateral-raise-db", 5)] },
  ];
  const find = id => findExercise(id, [{ id: "custom", name: "My lift", target: "Calves" }]);
  const recent = recentAreas(workouts, find, stretches, now);
  assert.deepEqual(Object.keys(recent).sort(), ["calves", "chest", "quads"]);
  assert.equal(recent.chest.count, 5);
});

test("a routine alternates sides, supports repeats and counts shared holds once", () => {
  assert.deepEqual(buildRoutine(["doorway", "calves"]).map(m => m.side), ["Both sides", "Left", "Right"]);
  assert.equal(buildRoutine(["cat"]).length, library.cat.repeats);
  assert.deepEqual(buildRoutine([]), []);
  assert.equal(routineSeconds(["doorway", "calves"]), library.doorway.seconds + 2 * library.calves.seconds);
  for (const move of buildRoutine(Object.keys(library))) assert.ok(move.seconds > 0 && move.cue && move.source.startsWith("https://"));
});

test("every sore spot belongs to one broad area, and each area has stretches to pick", () => {
  assert.deepEqual(GROUPS.flatMap(g => g.areas).sort(), Object.keys(stretches).sort());
  assert.ok(!GROUPS.some(g => /thigh/i.test(g.label)), "areas stay broad");
  assert.equal(groupOf("inner").label, "Hips and glutes");
  for (const g of GROUPS) {
    assert.ok(g.moves.length >= 2, g.id);
    assert.equal(defaultPicks(g).length, 2);
    assert.ok(defaultPicks(g).every(id => g.moves.some(m => m.id === id)));
  }
  assert.deepEqual(groupsFor(["quads", "chest"]).map(g => g.id), ["chest", "quads"]);
});

test("the stretches picked for you match the muscle you trained", () => {
  const arms = groupOf("triceps"), back = groupOf("upper");
  assert.equal(defaultPicks(arms, ["Triceps"])[0], "triceps");
  assert.equal(defaultPicks(back, ["Lower back"])[0], "lower");
  assert.ok(defaultPicks(arms, ["Quads"]).every(id => library[id].group === "arms"));
});

test("quick routines only use real stretches from the part of the body they name", () => {
  for (const r of RECOVERY_ROUTINES) assert.ok(r.ids.every(id => library[id]), r.id);
  const groups = id => RECOVERY_ROUTINES.find(r => r.id === id).ids.map(x => library[x].group);
  assert.ok(groups("upper").every(g => ["chest", "shoulders", "arms", "back", "neck"].includes(g)));
  assert.ok(groups("lower").every(g => ["quads", "hamstrings", "hips", "calves"].includes(g)));
});
