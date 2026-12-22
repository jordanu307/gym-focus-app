// Lift goals: a weight for a number of reps on one exercise, how close you are, and an honest
// guess at when you'll get there. No React here, so it's testable.
//
// Sets with different reps are compared by estimated one-rep max (Epley, see stats.js). The
// forecast is a straight line through your best set of each session over the last 12 weeks.
// Limits below (12 weeks, 3 sessions, 2 weeks apart, 1.5% a week, one year) are Spotter's own
// choices to keep the forecast cautious, not medical or coaching rules.
import { convert, e1rm, isWork, parseMetrics } from "./stats.js";

const DAY = 864e5, WEEK = 7 * DAY;
export const WINDOW = 12 * WEEK;
const MIN_SESSIONS = 3, MIN_SPAN = 14 * DAY, MAX_WEEKLY = 0.015, MAX_WEEKS = 52;

// ---------- Weights you can load ----------
const PLATES = { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] };
const BAR = { lb: 45, kg: 20 };
export const usesBar = (e) => ["Barbell", "Smith Machine"].includes(e?.equipment);
// The smallest change you can usually make: a pair of the lightest plates, or one step on other equipment.
export const loadStep = (e, unit) => (unit === "kg" ? 2.5 : 5);
export const barWeight = (unit) => BAR[unit];

// Plates for one side of the bar, heaviest first. left is what the plates can't make up.
export function platesFor(perSide, unit) {
  const plates = [];
  let left = Math.round(perSide * 100) / 100;
  for (const p of PLATES[unit]) while (left >= p - 1e-9) { plates.push(p); left = Math.round((left - p) * 100) / 100; }
  return { plates, left: Math.max(0, left) };
}

// What's on each side for `now`, and what still has to go on to reach `goal`.
export function barLoad(now, goal, unit) {
  const bar = BAR[unit];
  const have = platesFor(Math.max(0, (Math.min(now, goal) - bar) / 2), unit);
  const used = have.plates.reduce((n, p) => n + p, 0);
  return { bar, on: have.plates, toAdd: platesFor(Math.max(0, (goal - bar) / 2 - used), unit).plates };
}

export const roundDown = (x, step) => Math.floor(x / step + 1e-6) * step;
const roundUp = (x, step) => Math.ceil(x / step - 1e-6) * step;
export const weightFor = (max, reps) => (reps === 1 ? max : max / (1 + reps / 30));

// ---------- Progress ----------
// Best set of each session, oldest first: [{ id, at, max, weight, reps }] in `unit`.
export function bestSets(workouts, exId, unit) {
  const out = [];
  for (const w of workouts) {
    let best = null;
    for (const ex of w.exercises) if (ex.exId === exId) for (const s of ex.sets) {
      if (!isWork(s) || !s.weight || !s.reps) continue;
      const weight = convert(s.weight, w.unit, unit), max = e1rm(weight, s.reps);
      if (!best || max > best.max) best = { id: w.id, at: w.startedAt, max, weight, reps: s.reps };
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => a.at - b.at);
}

// Straight line through the points: strength gained per week, and how unsure that is.
export function trend(points) {
  const n = points.length;
  if (n < MIN_SESSIONS || points[n - 1].at - points[0].at < MIN_SPAN) return null;
  const t = points.map((p) => (p.at - points[0].at) / WEEK);
  const mt = t.reduce((a, b) => a + b, 0) / n, my = points.reduce((a, p) => a + p.max, 0) / n;
  const sxx = t.reduce((a, x) => a + (x - mt) ** 2, 0);
  const weekly = points.reduce((a, p, i) => a + (t[i] - mt) * (p.max - my), 0) / sxx;
  const miss = points.reduce((a, p, i) => a + (p.max - my - weekly * (t[i] - mt)) ** 2, 0);
  return { weekly, error: Math.sqrt(miss / (n - 2) / sxx) };
}

// Whether one logged set does it: at least the goal's weight for at least its reps.
export const meets = (s, unit, goal) => isWork(s) && (s.reps || 0) >= goal.reps && convert(s.weight || 0, unit, goal.unit) >= goal.weight - 0.05;

// The first workout after the goal was set that has a set at or above it.
export function reachedBy(goal, workouts) {
  return workouts
    .filter((w) => (w.endedAt || w.startedAt) >= goal.createdAt && w.exercises.some((ex) => ex.exId === goal.exId && ex.sets.some((s) => meets(s, w.unit, goal))))
    .sort((a, b) => a.startedAt - b.startedAt)[0] || null;
}
// Whether you had already lifted this (any time), so it isn't much of a goal.
export const alreadyDone = (goal, workouts) =>
  workouts.some((w) => w.exercises.some((ex) => ex.exId === goal.exId && ex.sets.some((s) => meets(s, w.unit, goal))));
export const goalsReachedIn = (w, goals, workouts) => goals.filter((g) => reachedBy(g, workouts)?.id === w.id);

// Everything the screens show about a goal.
//   status: "reached" | "ready" | "start" | "learning" | "flat" | "far" | "climbing"
export function goalProgress(goal, workouts, now = Date.now()) {
  const target = e1rm(goal.weight, goal.reps);
  const points = bestSets(workouts, goal.exId, goal.unit);
  const recent = points.filter((p) => p.at >= now - WINDOW && p.at <= now);
  const use = recent.length ? recent : points.slice(-1);
  const best = use.reduce((b, p) => (!b || p.max > b.max ? p : b), null);
  const current = best?.max || 0;
  const start = goal.startMax ?? current;
  // Share of the climb done since the goal was set.
  const fraction = Math.max(0, Math.min(1, target > start ? (current - start) / (target - start) : 1));
  const base = { target, points, recent, best, current, fraction, nowWeight: current ? weightFor(current, goal.reps) : 0, weekly: null, at: null, weeks: null, pace: null };
  const won = reachedBy(goal, workouts);
  if (won) return { ...base, fraction: 1, status: "reached", won };
  if (!best) return { ...base, status: "start" };
  if (current >= target) return { ...base, status: "ready" };
  const line = trend(recent);
  if (!line) return { ...base, status: "learning", missing: Math.max(1, MIN_SESSIONS - recent.length) };
  const weekly = Math.min(line.weekly, current * MAX_WEEKLY);
  if (weekly < current * 0.001) return { ...base, weekly, status: "flat" };
  const weeks = (target - current) / weekly;
  if (weeks > MAX_WEEKS) return { ...base, weekly, weeks, status: "far" };
  const from = Math.max(now, best.at), at = from + weeks * WEEK;
  // How far off the date could be if your real pace is a bit slower.
  const slow = weekly - line.error;
  const give = slow > 0 ? Math.min(8, Math.max(1, Math.round((target - current) / slow - weeks))) : 8;
  const pace = !goal.by ? null : at <= goal.by - WEEK ? "ahead" : at <= goal.by + 3 * DAY ? "on" : "behind";
  return { ...base, status: "climbing", weekly, weeks, at, give, pace };
}

// Sets that would beat your recent best, one per rep count, each a weight you can load.
export function setsToBeat(goal, e, progress, profile) {
  if (!progress.current) return [];
  const step = loadStep(e, goal.unit), floor = usesBar(e) ? BAR[goal.unit] : step;
  return (isYouth(profile) ? [6, 8, 10] : [4, 6, 8]).map((reps) => {
    let weight = Math.max(floor, roundUp(weightFor(progress.current, reps), step));
    if (e1rm(weight, reps) <= progress.current + 0.01) weight += step;
    return { weight, reps };
  });
}

// Under 18, goals stay at five or more reps: no single all-out lifts.
export const isYouth = (profile) => { const { age } = parseMetrics(profile?.coach?.metrics ?? {}); return age != null && age < 18; };
export const minReps = (profile) => (isYouth(profile) ? 5 : 1);

// Sensible targets for a lift: a little more, a bit further, and the next round number.
const ROUND = { lb: [95, 115, 135, 155, 185, 205, 225, 275, 315, 365, 405, 455, 495], kg: [40, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 220] };
export function suggestTargets(current, reps, e, unit) {
  const step = loadStep(e, unit);
  if (!current) return [];
  const now = weightFor(current, reps), first = roundDown(now, step) + step;
  const list = [Math.max(first, roundUp(now * 1.05, step)), Math.max(first + step, roundUp(now * 1.1, step))];
  const round = usesBar(e) && ROUND[unit].find((w) => w > now * 1.02 && w <= now * 1.3);
  if (round) list.push(round);
  return [...new Set(list)].sort((a, b) => a - b);
}

// Loaded lifts you've logged, most often first.
export function liftsFor(workouts, find) {
  const count = new Map();
  for (const w of workouts) for (const id of new Set(w.exercises.filter((x) => x.sets.some((s) => isWork(s) && s.weight && s.reps)).map((x) => x.exId))) count.set(id, (count.get(id) || 0) + 1);
  return [...count].map(([id, n]) => ({ e: find(id), n })).filter((x) => canSetGoal(x.e))
    .sort((a, b) => b.n - a.n || Number(b.e.compound) - Number(a.e.compound) || Number(usesBar(b.e)) - Number(usesBar(a.e)));
}
// More weight on an assisted machine makes it easier, so those can't have a weight goal.
export const canSetGoal = (e) => e?.kind === "weight" && !/assisted/i.test(e.name);
