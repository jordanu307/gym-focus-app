import { test } from "node:test";
import assert from "node:assert/strict";
import { recentAreas, recoveryOrder, weeklyPace, weeklySchedule } from "../src/lib/stats.js";
import { stretches, buildRoutine } from "../src/data/stretches.js";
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

test("recent work orders chosen areas without guessing soreness or adding areas", () => {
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
  const picks = ["hamstrings", "quads", "chest"];
  assert.deepEqual(recoveryOrder(picks, recent), ["chest", "quads", "hamstrings"]);
  assert.deepEqual(recoveryOrder(picks, {}), picks);
});

test("a routine alternates sides, supports repeats and counts shared holds once", () => {
  assert.deepEqual(buildRoutine(["chest", "calves"]).map(m => m.side), ["Both sides", "Left", "Right"]);
  assert.equal(buildRoutine(["lower"]).length, 6);
  assert.deepEqual(buildRoutine([]), []);
  for (const move of buildRoutine(Object.keys(stretches))) {
    assert.ok(move.seconds > 0 && move.cue && move.source.startsWith("https://"));
  }
});
