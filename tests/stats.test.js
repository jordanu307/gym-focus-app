import { readFileSync } from "node:fs";
// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { convert, e1rm, workoutVolume, doneSets, previousSets, records, findPRs, weekStreak, weeks, fmtClock, fmtDuration, weekStart, weekSummary, dateOf, daysOff, isDate, longestWorkout, allRecords, thisWeekCount, ago } from "../src/lib/stats.js";
import { findExercise, fullName, EXERCISES } from "../src/data/exercises.js";
import { PATTERNS, patternFor } from "../src/data/patterns.js";

const day = 864e5;
const now = new Date(2026, 11, 12, 18).getTime(); // a Saturday
const W = (daysAgo, exercises, unit = "lb", mins = 60) => ({
  id: "w" + daysAgo, title: "t", startedAt: now - daysAgo * day, endedAt: now - daysAgo * day + mins * 60e3, unit,
  exercises: exercises.map(([exId, sets]) => ({ key: exId, exId, restSec: 90, notes: "", sets: sets.map(([weight, reps, type = "normal", done = true]) => ({ key: Math.random(), type, weight, reps, done })) })),
});

test("unit conversion goes both ways", () => {
  assert.equal(convert(100, "kg", "lb"), 220.5);
  assert.equal(convert(225, "lb", "kg"), 102.1);
  assert.equal(convert(135, "lb", "lb"), 135);
});

test("estimated 1RM uses Epley, and 1 rep is just the weight", () => {
  assert.equal(e1rm(225, 1), 225);
  assert.equal(Math.round(e1rm(200, 5)), 233);
  assert.equal(e1rm(0, 5), 0);
});

test("volume counts completed working sets only (not warm-ups or unticked sets)", () => {
  const w = W(0, [["bench-bb", [[95, 10, "warmup"], [155, 8], [155, 8, "normal", false]]]]);
  assert.equal(workoutVolume(w), 155 * 8);
  assert.equal(doneSets(w), 2);
});

test("volume converts when the workout was logged in kg", () => {
  const w = W(0, [["squat-bb", [[100, 5]]]], "kg");
  assert.equal(workoutVolume(w, "lb"), Math.round(220.5 * 5));
});

test("previous sets come from the latest earlier workout with that exercise", () => {
  const hist = [W(9, [["bench-bb", [[135, 8]]]]), W(2, [["bench-bb", [[145, 8], [145, 6]]]]), W(1, [["squat-bb", [[185, 5]]]])];
  const p = previousSets(hist, "bench-bb", now);
  assert.equal(p.sets.length, 2);
  assert.equal(p.sets[0].weight, 145);
  assert.equal(previousSets(hist, "deadlift", now), null);
});

test("records and new PRs", () => {
  const hist = [W(7, [["bench-bb", [[155, 8], [155, 6]]]])];
  const today = W(0, [["bench-bb", [[165, 5], [155, 9]]], ["deadlift", [[225, 5]]]]);
  const r = records(hist, "bench-bb", "lb");
  assert.equal(r.heaviest, 155);
  const prs = findPRs(today, [...hist, today]);
  const kinds = prs.filter((p) => p.exId === "bench-bb").map((p) => p.kind).sort();
  assert.deepEqual(kinds, ["e1rm", "heaviest", "volume"]);
  assert.ok(!prs.some((p) => p.exId === "deadlift"), "first time doing an exercise isn't a record");
});

test("week streak counts weeks in a row with a workout", () => {
  const ws = [W(0, []), W(7, []), W(14, []), W(28, [])];
  assert.equal(weekStreak(ws, now), 3);
  assert.equal(weekStreak([W(8, [])], now), 1); // last week still counts until this week ends
  assert.equal(weekStreak([], now), 0);
});
test("a rest day you log keeps the streak going through a week off, but doesn't add to it", () => {
  const at = (ago) => dateOf(now - ago * day), ws = [W(0, []), W(7, []), W(21, [])];
  assert.equal(weekStreak(ws, now), 2); assert.equal(weekStreak(ws, now, [at(14)]), 3);
  assert.equal(weekStreak(ws, now, [at(1)]), 2, "in a week you trained it changes nothing");
  assert.equal(weekStreak([], now, [at(0), at(7)]), 0, "only resting isn't a streak");
  assert.deepEqual(daysOff([at(0), at(3)], ws), [at(3)], "a day you trained isn't a rest day");
  assert.ok(isDate("2027-01-02")); for (const bad of ["2027-02-30", "2027-1-2", "x", null, 5, "2027-01-02T00:00"]) assert.ok(!isDate(bad), String(bad));
});

test("weekly totals line up oldest to newest", () => {
  const ws = weeks([W(0, [["bench-bb", [[100, 10]]]], "lb", 45)], 4, "lb", now);
  assert.equal(ws.length, 4);
  assert.equal(ws[3].workouts, 1);
  assert.equal(ws[3].volume, 1000);
  assert.equal(Math.round(ws[3].ms / 60e3), 45);
});


test("exercise library has unique ids and readable names", () => {
  const ids = EXERCISES.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(fullName(findExercise("bench-bb")), "Bench Press (Barbell)");
  assert.equal(fullName(findExercise("pull-up")), "Pull-Up");
  assert.ok(EXERCISES.length > 700, "imported library is loaded");
  for (const e of EXERCISES) {
    assert.ok(["chest", "back", "shoulders", "arms", "legs", "core", "cardio"].includes(e.muscle), e.id);
    assert.ok(["weight", "reps", "time"].includes(e.kind), e.id);
    assert.ok(e.name.length > 2 && !/[<>]/.test(e.name), e.id);
  }
});

test("every exercise gets a movement for its animation", () => {
  for (const e of EXERCISES) assert.ok(PATTERNS[patternFor(e)], e.id);
  // Every animation has its own how-to steps (HowTo.jsx is JSX, so read its keys as text).
  const howTo = readFileSync(new URL("../src/components/HowTo.jsx", import.meta.url), "utf8");
  const cueKeys = new Set([...howTo.matchAll(/^  ([a-z]+): \[/gm)].map((m) => m[1]));
  const used = new Set(EXERCISES.map(patternFor));
  for (const p of used) assert.ok(cueKeys.has(p), `no how-to steps for "${p}"`);
  assert.equal(patternFor(findExercise("squat-bb")), "squat");
  assert.equal(patternFor(findExercise("lat-pulldown")), "pulldown");
  assert.equal(patternFor(findExercise("bench-db")), "dbbench");
  assert.equal(patternFor(findExercise("rdl")), "rdl");
});

test("time formatting", () => {
  assert.equal(fmtClock(65_000), "1:05");
  assert.equal(fmtClock(3_725_000), "1:02:05");
  assert.equal(fmtDuration(3_725_000), "1h 2m");
  assert.equal(fmtDuration(40_000), "40s");
});

test("week summary splits each workout's time across muscle groups by working sets", () => {
  const find = (id) => findExercise(id);
  // Thursday: 60 min, 2 chest sets + 2 back sets. Monday last week: 30 min legs.
  const ws = [W(2, [["bench-bb", [[135, 5], [135, 5]]], ["row-bb", [[95, 8], [95, 8]]]]), W(12, [["squat-bb", [[185, 5]]]], "lb", 30)];
  const s = weekSummary(ws, weekStart(now), find);
  assert.equal(s.total, 60 * 60e3);
  assert.equal(s.lastTotal, 30 * 60e3);
  assert.equal(s.change, 30 * 60e3);
  assert.equal(s.sessions, 1);
  const thu = s.days[4];
  assert.equal(Math.round(thu.parts.chest / 60e3), 30);
  assert.equal(Math.round(thu.parts.back / 60e3), 30);
  assert.equal(s.days.filter((d) => d.ms).length, 1);
});

test("longest workout and this week's count", () => {
  const ws = [W(2, [["bench-bb", [[135, 5]]]], "lb", 45), W(4, [["bench-bb", [[135, 5]]]], "lb", 80)];
  assert.equal(longestWorkout(ws), 80 * 60e3);
  assert.equal(thisWeekCount(ws, now), 2);
});

test("all records come newest first with their workout", () => {
  const ws = [W(1, [["bench-bb", [[165, 5]]]]), W(5, [["bench-bb", [[155, 5]]]])];
  const r = allRecords(ws);
  assert.ok(r.length >= 1);
  assert.equal(r[0].w.id, "w1");
  assert.equal(r.find((x) => x.kind === "heaviest").value, 165);
});

test("ago reads naturally", () => {
  assert.equal(ago(now - 864e5, now), "Yesterday");
  assert.equal(ago(now - 3 * 864e5, now), "3 days ago");
  assert.equal(ago(now - 2 * 3600e3, now), "2h ago");
});

import { rangeStart, shiftDays, timeByMuscle } from "../src/lib/stats.js";

test("day detail splits mixed sessions without losing timed work or counting warmups", () => {
  const min = 60000;
  const w = { startedAt: now, endedAt: now + 18 * min, exercises: [
    { exId: "chest", sets: [{done:true}, {done:true,type:"warmup"}] },
    { exId: "cardio", sets: [{done:true,seconds:600}] },
    { exId: "legs", sets: [{done:true}, {done:true}, {done:false}] },
  ] };
  const find = muscle => ({ muscle });
  assert.deepEqual(timeByMuscle(w, find), { chest:2*min, legs:4*min, cardio:12*min });
  assert.equal(weekSummary([w], weekStart(now), find, "legs").total, 4*min);
  assert.equal(timeByMuscle({...w, endedAt: now + min}, find).cardio, min);
});

test("set ranges clamp month boundaries and local weeks start on Sunday", () => {
  const t = new Date(2024,2,31,14).getTime();
  assert.equal(rangeStart("month",t), new Date(2024,1,29,14).getTime());
  assert.equal(rangeStart("half",t), new Date(2023,8,30,14).getTime());
  assert.equal(rangeStart("year",t), new Date(2023,2,31,14).getTime());
  assert.equal(rangeStart("week",t), shiftDays(t,-7));
  assert.equal(rangeStart("day",t), t-864e5);
  const spring = new Date(2026,2,8).getTime();
  const testWeek = weeks([], 2, "lb", shiftDays(spring, 7));
  assert.deepEqual(testWeek.map(w => w.start), [spring, new Date(2026,2,15).getTime()]);
});

test("daily counts and weekly muscle totals agree across mixed workouts and filters", () => {
  const ws = [
    W(2, [["bench-bb", [[135,5]]], ["row-bb", [[95,8]]]]),
    W(2, [["row-bb", [[95,8]]]], "lb", 15),
    W(3, [["bench-bb", [[135,5]]]], "lb", 10),
    W(8, [["row-bb", [[95,8]]]]),
  ];
  const week = muscle => weekSummary(ws, weekStart(now), id => findExercise(id), muscle);
  const all = week("all");
  assert.equal(all.days[4].sessions, 2);
  assert.equal(all.days[0].sessions, 0);
  assert.equal(all.sessions, 3);
  assert.deepEqual(all.parts, { chest: 40 * 60000, back: 45 * 60000 });
  assert.equal(week("chest").days[4].sessions, 1);
  assert.equal(week("chest").sessionAvg, 20 * 60000);
  assert.deepEqual(week("legs").parts, {});
  assert.equal(week("legs").sessions, 0);
});
