// The numbers behind "Your year": everything you logged in one calendar year.
import { allRecords, doneSets, workoutMs, workoutVolume } from "./stats.js";
import { longestStreak } from "./badges.js";
import { trainedMuscles } from "./muscles.js";

export function yearReview(workouts, year, find, unit) {
  const from = new Date(year, 0, 1).getTime(), to = new Date(year + 1, 0, 1).getTime();
  const list = workouts.filter((w) => w.startedAt >= from && w.startedAt < to);
  if (!list.length) return null;
  const months = Array(12).fill(0), days = Array(7).fill(0), lifts = {};
  for (const w of list) {
    const d = new Date(w.startedAt); months[d.getMonth()]++; days[d.getDay()]++;
    for (const id of new Set(w.exercises.map((e) => e.exId))) lifts[id] = (lifts[id] || 0) + 1;
  }
  const top = Object.entries(lifts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([exId, count]) => ({ exId, count }));
  const records = allRecords(workouts).filter((r) => r.w.startedAt >= from && r.w.startedAt < to);
  return {
    year, workouts: list.length, ms: list.reduce((n, w) => n + workoutMs(w), 0),
    volume: Math.round(list.reduce((n, w) => n + workoutVolume(w, unit), 0)), sets: list.reduce((n, w) => n + doneSets(w), 0),
    months, bestMonth: months.indexOf(Math.max(...months)), bestDay: days.indexOf(Math.max(...days)),
    records: new Set(records.map((r) => r.w.id + r.exId)).size, streak: longestStreak(list),
    top, muscles: trainedMuscles(list, find), films: list.filter((w) => w.timelapse?.frames > 0).length,
  };
}
// An end-of-year moment: only in December, starting with December 2027 so there's a full year to look back on.
export const reviewTime = (now = Date.now()) => { const d = new Date(now); return d.getMonth() === 11 && d.getFullYear() >= 2027; };
