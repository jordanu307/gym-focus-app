// The weekly leaderboard. Your row comes from your own workouts; each friend's row from the workouts
// they share with you (social.js). The demo (?demo) shows sample friends instead.
import { gradeWorkout } from "./grade.js";
import { weekStart, workoutVolume } from "./stats.js";
import { IS_DEMO } from "./store.js";

// 41,200 is 41.2k and a million is 1M, so a huge week still fits next to a name.
export const shortNum = (v) => (v >= 999950 ? `${+(v / 1e6).toFixed(1)}M` : v >= 10000 ? `${(v / 1000).toFixed(1)}k` : Math.round(v).toLocaleString());
export const METRICS = [
  { id: "points", label: "Points", unit: "points", fmt: (v) => String(v) },
  { id: "volume", label: "Volume", fmt: (v, u) => `${shortNum(v)} ${u}` },
  { id: "workouts", label: "Workouts", fmt: (v) => String(v) },
];

const SAMPLE = [
  { id: "f1", name: "Maya", username: "maya.squats", week: { points: 214, volume: 41200, workouts: 3 } },
  { id: "f2", name: "Theo", username: "theo_lifts", week: { points: 171, volume: 52800, workouts: 4 } },
  { id: "f3", name: "Sam", username: "sam.k", week: { points: 158, volume: 23900, workouts: 2 } },
  { id: "f4", name: "Riley", username: "rileyruns", week: { points: 68, volume: 15100, workouts: 1 } },
];

// Points: your best workout score of each day, for up to five days. Good workouts and showing up both count,
// and training twice a day or seven days a week earns nothing extra.
export const POINT_DAYS = 5;
export function weekPoints(scores) {
  const days = {};
  for (const { at, score } of scores) { const d = new Date(at).toDateString(); days[d] = Math.max(days[d] || 0, score); }
  return Object.values(days).sort((a, b) => b - a).slice(0, POINT_DAYS).reduce((n, x) => n + x, 0);
}

// A friend's workouts come with their own score, from their phone, which knows their whole history.
export function myWeek(workouts, find, unit, now = Date.now()) {
  const start = weekStart(now), week = workouts.filter((w) => w.startedAt >= start);
  return {
    points: weekPoints(week.map((w) => ({ at: w.startedAt, score: w.grade ?? gradeWorkout(w, workouts, find).score }))),
    volume: week.reduce((n, w) => n + workoutVolume(w, unit), 0),
    workouts: week.length,
  };
}

export function board(metric, me, friends = []) {
  const rows = [{ id: "me", me: true, name: me.name || "You", username: me.username, photo: me.photo, color: me.color, week: me.week }, ...(IS_DEMO ? SAMPLE : friends)];
  return rows.sort((a, b) => (b.week[metric] || 0) - (a.week[metric] || 0));
}

// Who's just ahead of you and by how much, or how far you lead.
export function chase(rows, metric) {
  const i = rows.findIndex((r) => r.me), mine = rows[i]?.week[metric] || 0;
  if (i < 0 || rows.length < 2) return null;
  const other = rows[i ? i - 1 : 1];
  return { place: i + 1, ahead: i === 0, name: other.name, gap: Math.abs((other.week[metric] || 0) - mine), share: i ? mine / (other.week[metric] || 1) : 1 };
}
