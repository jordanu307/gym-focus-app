// The weekly leaderboard. Your row comes from your own workouts; each friend's row from the workouts
// they share with you (social.js). The demo (?demo) shows sample friends instead.
import { gradeWorkout, letterFor } from "./grade.js";
import { weekStart, workoutVolume } from "./stats.js";
import { IS_DEMO } from "./store.js";

export const METRICS = [
  { id: "grade", label: "Grade", note: "Average workout grade: volume, rest, progress and focus together.", fmt: (v) => (v ? letterFor(v) : "–") },
  { id: "volume", label: "Volume", note: "Total weight lifted this week.", fmt: (v, u) => `${v >= 10000 ? `${(v / 1000).toFixed(1)}k` : Math.round(v).toLocaleString()} ${u}` },
  { id: "workouts", label: "Workouts", note: "Workouts finished this week.", fmt: (v) => String(v) },
  { id: "focus", label: "Focus", note: "How well you kept rest on track and the phone down.", fmt: (v) => (v ? `${Math.round(v)}` : "–") },
];

const SAMPLE = [
  { id: "f1", name: "Maya", username: "maya.squats", week: { grade: 91, volume: 41200, workouts: 4, focus: 94 } },
  { id: "f2", name: "Theo", username: "theo_lifts", week: { grade: 76, volume: 52800, workouts: 5, focus: 71 } },
  { id: "f3", name: "Sam", username: "sam.k", week: { grade: 84, volume: 23900, workouts: 3, focus: 88 } },
  { id: "f4", name: "Riley", username: "rileyruns", week: { grade: 68, volume: 15100, workouts: 2, focus: 63 } },
];

export function myWeek(workouts, find, unit) {
  const start = weekStart(Date.now());
  const week = workouts.filter((w) => w.startedAt >= start);
  const grades = week.map((w) => gradeWorkout(w, workouts, find));
  const avg = (xs) => (xs.length ? xs.reduce((n, x) => n + x, 0) / xs.length : 0);
  return {
    grade: Math.round(avg(grades.map((g) => g.score))),
    volume: week.reduce((n, w) => n + workoutVolume(w, unit), 0),
    workouts: week.length,
    focus: Math.round(avg(grades.map((g) => {
      const parts = g.parts.filter((p) => p.id === "rest" || p.id === "focus");
      return parts.length ? avg(parts.map((p) => p.score)) : null;
    }).filter((x) => x != null))),
  };
}

export function board(metric, me, friends = []) {
  const rows = [{ id: "me", me: true, name: me.name || "You", username: me.username, photo: me.photo, week: me.week }, ...(IS_DEMO ? SAMPLE : friends)];
  return rows.sort((a, b) => (b.week[metric] || 0) - (a.week[metric] || 0));
}

// A friend's week. Their grades come from their own phone (which knows their whole history), so the
// average uses those; the other numbers are worked out here.
export function friendWeek(workouts, find, unit) {
  const week = myWeek(workouts, find, unit);
  const start = weekStart(Date.now());
  const grades = workouts.filter((w) => w.startedAt >= start && w.grade != null).map((w) => w.grade);
  if (grades.length) week.grade = Math.round(grades.reduce((n, x) => n + x, 0) / grades.length);
  return week;
}
