import test from "node:test";
import assert from "node:assert/strict";
import { badges, balancedWeeks, longestStreak } from "../src/lib/badges.js";
import { reviewTime, yearReview } from "../src/lib/year.js";
import { safeLink } from "../src/lib/links.js";
import { bestSet, metricsOf } from "../src/lib/stats.js";
import { findExercise as find } from "../src/data/exercises.js";

const w = (y, m, d, h, ids, extra = {}) => { const t = new Date(y, m, d, h).getTime(); return { id: `${t}`, unit: "lb", startedAt: t, endedAt: t + 45 * 6e4,
  exercises: ids.map((exId) => ({ exId, sets: [{ key: exId + t, type: "normal", weight: 100, reps: 10, done: true }] })), ...extra }; };
const get = (list, id) => list.find((b) => b.id === id);

test("badges count what you did and never how heavy it was", () => {
  const list = [w(2026, 11, 7, 7, ["bench-bb"]), w(2026, 11, 14, 21, ["squat-bb"], { timelapse: { frames: 20 } }), w(2026, 11, 21, 12, ["bench-bb"])];
  const b = badges(list, { stretchDays: ["a", "b"] }, find);
  assert.equal(get(b, "workouts").count, 3); assert.equal(get(b, "workouts").level, 1); assert.equal(get(b, "workouts").next, 10);
  assert.equal(get(b, "streak").count, 3); assert.ok(get(b, "early").earned && get(b, "night").earned && get(b, "film").earned && get(b, "stretch").earned);
  assert.ok(!get(b, "balance").earned);
  const heavy = list.map((x) => ({ ...x, exercises: x.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, weight: 900 })) })) }));
  assert.deepEqual(badges(heavy, {}, find).map((x) => [x.id, x.count]).sort(), badges(list, {}, find).map((x) => [x.id, x.count]).sort());
  assert.ok(badges([], {}, find).every((x) => !x.earned && x.next));
});
test("streaks need weeks in a row, and a balanced week needs every muscle", () => {
  assert.equal(longestStreak([w(2026, 0, 5, 9, []), w(2026, 0, 12, 9, []), w(2026, 1, 9, 9, [])]), 2);
  assert.equal(longestStreak([w(2026, 2, 2, 9, []), w(2026, 2, 9, 9, [])]), 2, "across a clock change");
  const all = ["bench-bb", "lat-pulldown", "squat-bb", "shoulder-press-db", "curl-db", "plank"];
  assert.equal(balancedWeeks([w(2026, 11, 7, 9, all.slice(0, 3)), w(2026, 11, 9, 9, all.slice(3))], find), 1);
  assert.equal(balancedWeeks([w(2026, 11, 7, 9, all.slice(0, 5))], find), 0);
});
test("your year counts only that year", () => {
  const r = yearReview([w(2025, 11, 31, 9, ["bench-bb"]), w(2026, 0, 1, 9, ["bench-bb"]), w(2026, 5, 2, 9, ["bench-bb", "squat-bb"]), w(2026, 5, 9, 9, ["squat-bb"])], 2026, find, "lb");
  assert.equal(r.workouts, 3); assert.equal(r.bestMonth, 5); assert.equal(r.bestDay, 2); assert.equal(r.volume, 4000); assert.equal(r.streak, 2);
  assert.deepEqual(r.top.map((x) => x.count), [2, 2]);
  assert.equal(yearReview([], 2026, find, "lb"), null);
  assert.deepEqual([new Date(2026, 11, 31), new Date(2027, 0, 9), new Date(2027, 11, 1), new Date(2028, 0, 1), new Date(2028, 11, 31)].map((d) => reviewTime(d)), [false, false, true, false, true]);
});
test("profile links can only be web pages", () => {
  assert.equal(safeLink("example.com/me"), "https://example.com/me"); assert.equal(safeLink(""), "");
  for (const bad of ["javascript:alert(1)", "data:text/html,hi", "file:///etc/hosts", "hello", "https://user:pw@evil.com", "JaVaScRiPt:alert(1)//.com"]) assert.equal(safeLink(bad), null, bad);
});
test("a birthday sets your age", () => {
  const at = new Date(2026, 11, 30).getTime(), age = (birthday) => metricsOf({ unit: "lb", birthday, metrics: { units: "us", age: "40" } }, at).age;
  assert.equal(age("2010-12-30"), "16"); assert.equal(age("2010-12-31"), "15"); assert.equal(age(""), "40"); assert.equal(age("nonsense"), "40");
});
test("the set shown for an exercise is the best one", () => {
  const s = (weight, reps, o = {}) => ({ weight, reps, done: true, type: "normal", ...o });
  assert.deepEqual(bestSet([s(100, 10), s(120, 8), s(200, 1, { type: "warmup" })]), s(120, 8));
  assert.equal(bestSet([{ seconds: 30, done: true }, { seconds: 45, done: true }]).seconds, 45); assert.equal(bestSet([]), null);
});
