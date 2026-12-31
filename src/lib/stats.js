import { INTERMEDIATE, levelOf } from "../data/levels.js";
import { BUILD, buildFamilies, phasesFor } from "./goals.js";
import { restFor } from "./rest.js";
// Workout math: volume, previous sets, personal records, weekly totals. No React here, so it's testable.
export const LB_PER_KG = 2.20462;

export function convert(w, from, to) {
  if (w == null || from === to) return w;
  const v = from === "kg" ? w * LB_PER_KG : w / LB_PER_KG;
  return Math.round(v * 10) / 10;
}

export const isWork = (set) => set.done && set.type !== "warmup";

// Estimated one-rep max (Epley formula).
export function e1rm(weight, reps) {
  if (!weight || !reps) return 0;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

// Volume in `unit`: weight × reps of completed working sets.
export function workoutVolume(w, unit = w.unit) {
  let v = 0;
  for (const ex of w.exercises) for (const s of ex.sets) if (isWork(s) && s.weight && s.reps) v += convert(s.weight, w.unit, unit) * s.reps;
  return Math.round(v);
}

export const doneSets = (w) => w.exercises.reduce((n, ex) => n + ex.sets.filter((s) => s.done).length, 0);
export const workoutReps = (w) => w.exercises.reduce((n, ex) => n + ex.sets.filter(isWork).reduce((m, s) => m + (s.reps || 0), 0), 0);

// Roughly how long one set takes to do: 3 seconds a rep, plus getting into position.
export const setSeconds = (s) => (s.seconds || 0) + (s.reps || 0) * 3 + 10;
export const isCardioSet = (s, e) => s.seconds > 0 && (e?.muscle === "cardio" || s.miles > 0 || s.seconds >= 240);

// Sets are timed by when you tap them. If two taps are closer together than the set could possibly
// take, the sets were logged together, so they form one group that shares the time before it.
// Returns [{ at, sets: [{ exId, set }], gap: ms since the group before (or the start), typical, idle }].
const IDLE = 20 * 60e3;
export function setClusters(w) {
  const all = (w.exercises || []).flatMap((ex) => ex.sets.filter((s) => s.done && s.doneAt).map((set) => ({ exId: ex.exId, set })))
    .sort((a, b) => a.set.doneAt - b.set.doneAt);
  const out = [];
  for (const x of all) {
    const last = out.at(-1);
    const quickest = (x.set.seconds || 0) * 0.8 + (x.set.reps || 0) * 1.2;
    if (last && (x.set.doneAt - last.at) / 1000 < Math.max(5, quickest)) { last.sets.push(x); last.at = x.set.doneAt; }
    else out.push({ at: x.set.doneAt, sets: [x] });
  }
  out.forEach((c, i) => {
    c.gap = Math.max(0, c.at - (i ? out[i - 1].at : w.startedAt));
    c.typical = c.sets.reduce((n, x) => n + setSeconds(x.set) + 90, 0) * 1000;
    c.idle = c.gap > IDLE + 2 * c.typical; // left open: far longer than these sets could need
  });
  return out;
}

// What the logged sets would normally take, with 90 seconds of rest each.
export const typicalMs = (w) => (w.exercises || []).reduce((n, ex) => n + ex.sets.filter((s) => s.done).reduce((m, s) => m + setSeconds(s) + 90, 0), 0) * 1000;

// How long you trained. If the workout was left open (over 20 minutes with nothing logged, on top
// of twice what the next sets needed), that idle stretch is replaced by what the sets would normally take.
export function workoutMs(w) {
  const end = w.endedAt || Date.now(), raw = Math.max(0, end - w.startedAt);
  if (raw <= IDLE) return raw;
  const clusters = setClusters(w);
  // Old workouts have no set times. Only step in when the length can't be real.
  if (!clusters.length) return raw <= 4 * 3600e3 ? raw : Math.max(IDLE, 2 * typicalMs(w));
  let ms = 0;
  for (const c of clusters) ms += c.idle ? c.typical : c.gap;
  const tail = Math.max(0, end - clusters.at(-1).at);
  return ms + (tail > IDLE ? 0 : tail);
}

// Store one duration in seconds so old logs, rest calculations and records
// keep working. A duration can be longer than an hour, e.g. 75 min 30 sec.
export function timeParts(seconds) {
  return { minutes: Math.floor(seconds / 60), seconds: seconds % 60 };
}

export function setDuration(minutes, seconds) {
  return Number(minutes) * 60 + Number(seconds);
}

export const fmtMiles = miles => Number(miles.toFixed(3)).toString();

// A saved timed workout contains only timed sets, unlike mixed training.
export const timedOnly = w => w.exercises.length > 0 &&
  w.exercises.every(ex => ex.sets.length > 0 && ex.sets.every(s => s.seconds > 0));

// A mile pace is meaningful only when the same interval has time and distance.
export function milePace({ seconds, miles }) {
  if (!Number.isFinite(seconds) || !Number.isFinite(miles) || miles <= 0 || seconds <= 0) return null;
  const pace = Math.round(seconds / miles);
  return pace > 0 ? fmtClock(pace * 1000) : null;
}

// A short sprint extrapolated to a mile isn't a recorded mile. Chart the
// fastest actual one-mile interval in each session, in exerciseHistory order.
export function mileTimes(history) {
  return history.flatMap(({ at, sets }) => {
    const seconds = sets.filter(s => s.done && s.miles === 1 && s.seconds > 0).map(s => s.seconds);
    return seconds.length ? [{ at, value: Math.min(...seconds) }] : [];
  });
}

export function workoutPace(w) {
  let seconds = 0, miles = 0;
  for (const ex of w.exercises) for (const set of ex.sets) {
    if (!set.done || !(set.seconds > 0 && set.miles > 0)) continue;
    seconds += set.seconds;
    miles += set.miles;
  }
  return milePace({ seconds, miles: Math.round(miles * 1000) / 1000 });
}

export function timedSetText(set) {
  const clock = fmtClock((set.seconds || 0) * 1000);
  return set.miles > 0 ? clock + ", " + fmtMiles(set.miles) + " mi" : clock;
}

// Logged intervals include warm-ups. Elapsed session time also includes breaks.
// A missing distance stays distinct from an explicitly logged zero.
export function timedTotals(w) {
  let seconds = 0, miles = null;
  for (const ex of w.exercises) for (const set of ex.sets) {
    if (!set.done || !(set.seconds > 0)) continue;
    seconds += set.seconds;
    if (Number.isFinite(set.miles) && set.miles >= 0) miles = (miles ?? 0) + set.miles;
  }
  return { seconds, miles: miles == null ? null : Math.round(miles * 1000) / 1000 };
}

// The sets you did for this exercise last time (most recent finished workout that has it).
// Any exercise can be done for time. A set with seconds and no reps is a timed set, whatever the exercise is.
export const isTimedSet = (s) => s.seconds > 0 && !s.reps;
export const setKind = (s, e) => (isTimedSet(s) ? "time" : e.kind);

// `timed` true or false looks only for timed or only for counted sets, so 40 seconds of squats never
// shows up as "last time" for a set of 8.
// With a routine id, the last time you did that routine wins over other workouts.
export function previousSets(workouts, exId, before = Infinity, timed = null, routineId = null) {
  const counts = (s) => s.done && (timed === null || isTimedSet(s) === timed);
  const past = workouts.filter((w) => w.startedAt < before).sort((a, b) => b.startedAt - a.startedAt);
  if (routineId) past.sort((a, b) => (b.routineId === routineId) - (a.routineId === routineId));
  for (const w of past) {
    const ex = w.exercises.find((e) => e.exId === exId && e.sets.some(counts));
    if (ex) return { unit: w.unit, sets: ex.sets.filter(counts) };
  }
  return null;
}

// Which of last time's sets lines up with set `i`: warm-ups with warm-ups, working sets with working sets.
export function matchPrevious(previous, sets, i) {
  const warm = (s) => s.type === "warmup", kind = warm(sets[i]);
  const nth = sets.slice(0, i).filter((s) => warm(s) === kind).length;
  return previous.filter((s) => warm(s) === kind)[nth] || null;
}

// Best numbers ever for an exercise, in `unit`.
export function records(workouts, exId, unit) {
  const r = { heaviest: 0, bestE1rm: 0, bestSetVolume: 0, mostReps: 0, longest: 0, sessions: 0 };
  for (const w of workouts) {
    const ex = w.exercises.filter((e) => e.exId === exId);
    if (!ex.length) continue;
    r.sessions++;
    for (const e of ex) for (const s of e.sets) {
      if (!isWork(s)) continue;
      const wt = convert(s.weight || 0, w.unit, unit);
      r.heaviest = Math.max(r.heaviest, wt);
      r.bestE1rm = Math.max(r.bestE1rm, e1rm(wt, s.reps));
      r.bestSetVolume = Math.max(r.bestSetVolume, wt * (s.reps || 0));
      r.mostReps = Math.max(r.mostReps, s.reps || 0);
      r.longest = Math.max(r.longest, s.seconds || 0);
    }
  }
  return r;
}

// New records set in `w` compared with everything before it.
export function findPRs(w, history) {
  const before = history.filter((h) => h.id !== w.id && h.startedAt < w.startedAt);
  const out = [];
  const ids = [...new Set(w.exercises.map((e) => e.exId))];
  for (const exId of ids) {
    const old = records(before, exId, w.unit);
    if (!old.sessions) continue; // first time doing it isn't a record
    const now = records([w], exId, w.unit);
    if (now.heaviest > old.heaviest) out.push({ exId, kind: "heaviest", value: now.heaviest });
    if (now.bestE1rm > old.bestE1rm + 0.01) out.push({ exId, kind: "e1rm", value: Math.round(now.bestE1rm) });
    if (now.bestSetVolume > old.bestSetVolume) out.push({ exId, kind: "volume", value: Math.round(now.bestSetVolume) });
    if (!now.heaviest && now.mostReps > old.mostReps) out.push({ exId, kind: "reps", value: now.mostReps });
    if (now.longest > old.longest) out.push({ exId, kind: "time", value: now.longest });
  }
  return out;
}

export const PR_LABELS = { heaviest: "Heaviest ever", e1rm: "Strongest set", volume: "Biggest set", reps: "Most reps", time: "Longest" };

// One set can break several records at once. Show the one that's easiest to understand per exercise,
// with the set that did it and what it beat.
export function topRecords(w, history) {
  const before = history.filter((h) => h.id !== w.id && h.startedAt < w.startedAt), prs = findPRs(w, history);
  return [...new Set(prs.map((p) => p.exId))].map((exId) => {
    const kind = ["heaviest", "e1rm", "reps", "time", "volume"].find((k) => prs.some((p) => p.exId === exId && p.kind === k));
    const field = { heaviest: "heaviest", e1rm: "bestE1rm", reps: "mostReps", time: "longest", volume: "bestSetVolume" }[kind];
    const score = { heaviest: (s) => (s.weight || 0) * 1000 + (s.reps || 0), e1rm: (s) => e1rm(s.weight, s.reps), reps: (s) => s.reps || 0, time: (s) => s.seconds || 0, volume: (s) => (s.weight || 0) * (s.reps || 0) }[kind];
    const sets = w.exercises.filter((x) => x.exId === exId).flatMap((x) => x.sets.filter(isWork));
    const set = sets.reduce((a, b) => (score(b) > score(a) ? b : a), sets[0]);
    return { exId, kind, label: PR_LABELS[kind], set, old: records(before, exId, w.unit)[field] };
  });
}

// The set worth showing for an exercise: strongest for lifts, longest for time, most reps for the rest.
export function bestSet(sets) {
  const value = (s) => (s.weight > 0 && s.reps > 0 ? 1e6 + e1rm(s.weight, s.reps) : s.seconds > 0 ? 1e3 + s.seconds : s.reps || 0);
  const list = sets.some(isWork) ? sets.filter(isWork) : sets;
  return list.reduce((a, b) => (a && value(a) >= value(b) ? a : b), null);
}

// Per-session history for one exercise, oldest first.
export function exerciseHistory(workouts, exId, unit) {
  return workouts
    .filter((w) => w.exercises.some((e) => e.exId === exId))
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((w) => {
      const sets = w.exercises.filter((e) => e.exId === exId).flatMap((e) => e.sets.filter((s) => s.done));
      const work = sets.filter((s) => s.type !== "warmup");
      const conv = (s) => convert(s.weight || 0, w.unit, unit);
      return {
        id: w.id, at: w.startedAt, sets,
        unit: w.unit,
        heaviest: Math.max(0, ...work.map(conv)),
        bestE1rm: Math.round(Math.max(0, ...work.map((s) => e1rm(conv(s), s.reps)))),
        mostReps: Math.max(0, ...work.map((s) => s.reps || 0)),
        volume: Math.round(work.reduce((n, s) => n + conv(s) * (s.reps || 0), 0)),
      };
    });
}

export const weekStart = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - d.getDay()); return d.getTime(); };

// Keep Sunday at local midnight when daylight saving time changes.
export function shiftDays(at, offset) {
  const d = new Date(at);
  return d.setDate(d.getDate() + offset);
}

// Rolling ranges end now. Clamp month-end dates (March 31 → February 28/29).
export function rangeStart(range, now = Date.now()) {
  if (range === "day") return now - 864e5;
  if (range === "week") return shiftDays(now, -7);
  const d = new Date(now), day = d.getDate();
  d.setMonth(d.getMonth() - ({ month: 1, half: 6, year: 12 })[range], 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return d.setDate(Math.min(day, last.getDate()));
}

// Timed sets reserve their logged seconds first. Split remaining time (including
// rests) by working sets. Don't charge an entire mixed session to each group.
export function timeByMuscle(w, find) {
  const ms = workoutMs(w), counts = {}, parts = {};
  let timed = 0, total = 0;
  for (const ex of w.exercises) {
    const id = find(ex.exId).muscle || "other";
    for (const set of ex.sets.filter(isWork)) {
      const duration = Math.max(0, set.seconds || 0) * 1000;
      timed += duration;
      parts[id] = (parts[id] || 0) + duration;
      counts[id] = (counts[id] || 0) + 1;
      total++;
    }
  }
  if (!total) return { other: ms };
  for (const id of Object.keys(parts)) {
    parts[id] = timed > ms ? ms * parts[id] / timed : parts[id] + (ms - timed) * counts[id] / total;
  }
  return parts;
}

// Last `n` weeks (oldest first): { start, workouts, ms, volume, reps }. With `find`, each week also gets
// parts: { ms, volume, reps }, the same totals split by muscle.
export function weeks(workouts, n = 8, unit, now = Date.now(), find) {
  const cur = weekStart(now);
  return Array.from({ length: n }, (_, i) => {
    const start = shiftDays(cur, (i + 1 - n) * 7);
    const ws = workouts.filter((w) => w.startedAt >= start && w.startedAt < shiftDays(start, 7));
    return {
      start,
      workouts: ws.length,
      ms: ws.reduce((a, w) => a + (w.groupMs ?? workoutMs(w)), 0),
      volume: ws.reduce((a, w) => a + workoutVolume(w, unit), 0),
      reps: ws.reduce((a, w) => a + workoutReps(w), 0),
      ...(find ? { parts: weekParts(ws, unit, find) } : {}),
    };
  });
}
function weekParts(ws, unit, find) {
  const parts = { ms: {}, volume: {}, reps: {} };
  const add = (kind, id, n) => { if (n > 0) parts[kind][id] = (parts[kind][id] || 0) + n; };
  for (const w of ws) {
    for (const [id, ms] of Object.entries(timeByMuscle(w, find))) add("ms", id, ms);
    for (const ex of w.exercises) {
      const one = { ...w, exercises: [ex] }, id = find(ex.exId).muscle || "other";
      add("volume", id, workoutVolume(one, unit)); add("reps", id, workoutReps(one));
    }
  }
  return parts;
}

// Weeks in a row (ending this week or last week) with at least one workout.
export function weekStreak(workouts, now = Date.now()) {
  const have = new Set(workouts.map((w) => weekStart(w.startedAt)));
  let wk = weekStart(now);
  if (!have.has(wk)) wk = shiftDays(wk, -7);
  let n = 0;
  while (have.has(wk)) { n++; wk = shiftDays(wk, -7); }
  return n;
}

// One week, Sunday to Saturday, for the stacked day chart. Each workout's time is split across
// muscle groups by its share of working sets. muscle = "all" or one group id.
export function weekDays(workouts, start, find, muscle = "all") {
  const days = Array.from({ length: 7 }, (_, i) => ({ day: shiftDays(start, i), ms: 0, sessions: 0, parts: {} }));
  for (const w of workouts) {
    if (w.startedAt < start || w.startedAt >= shiftDays(start, 7)) continue;
    const d = days[new Date(w.startedAt).getDay()];
    const parts = timeByMuscle(w, find);
    if (muscle !== "all" && !Object.hasOwn(parts, muscle)) continue;
    d.sessions++;
    for (const [id, ms] of Object.entries(parts)) {
      if (muscle !== "all" && muscle !== id) continue;
      d.parts[id] = (d.parts[id] || 0) + ms;
      d.ms += ms;
    }
  }
  return days;
}

export function weekSummary(workouts, start, find, muscle = "all") {
  const days = weekDays(workouts, start, find, muscle);
  const last = weekDays(workouts, shiftDays(start, -7), find, muscle);
  const total = days.reduce((n, d) => n + d.ms, 0);
  const lastTotal = last.reduce((n, d) => n + d.ms, 0);
  const sessions = days.reduce((n, d) => n + d.sessions, 0);
  const parts = {};
  for (const day of days) {
    for (const [id, ms] of Object.entries(day.parts)) parts[id] = (parts[id] || 0) + ms;
  }
  return { days, parts, total, lastTotal, change: total - lastTotal, dailyAvg: total / 7, sessions, sessionAvg: sessions ? total / sessions : 0 };
}

export const dayStart = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

export const longestWorkout = (workouts) => Math.max(0, ...workouts.map(workoutMs));
export const totalTime = (workouts) => workouts.reduce((n, w) => n + workoutMs(w), 0);

// Whole days since you last trained (0 if you trained today, null if never).
export function restDays(workouts, now = Date.now()) {
  if (!workouts.length) return null;
  const last = Math.max(...workouts.map((w) => w.startedAt));
  return Math.round((dayStart(now) - dayStart(last)) / 864e5);
}

// Workouts this week (Sunday to Saturday).
export const thisWeekCount = (workouts, now = Date.now()) => {
  const s = weekStart(now);
  return workouts.filter((w) => w.startedAt >= s && w.startedAt < shiftDays(s, 7)).length;
};

// Every record ever set, newest first: [{ exId, kind, value, w }]
export function allRecords(workouts) {
  return [...workouts].sort((a, b) => b.startedAt - a.startedAt).flatMap((w) => findPRs(w, workouts).map((p) => ({ ...p, w })));
}

export function prValue(p, unit) {
  if (p.kind === "time") return fmtClock(p.value * 1000);
  if (p.kind === "reps") return `${p.value} reps`;
  return `${fmtNum(p.value)} ${unit}`;
}

// "Today", "Yesterday", "3d", or a date.
export function ago(t, now = Date.now()) {
  const d = Math.round((dayStart(now) - dayStart(t)) / 864e5);
  if (d <= 0) {
    const h = Math.floor((now - t) / 3600e3);
    return h < 1 ? "Just now" : `${h}h ago`;
  }
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function fmtDuration(ms) {
  const t = Math.round(ms / 1000);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m`;
  return `${s}s`;
}

export function fmtClock(ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

export const fmtNum = (n) => Math.round(n).toLocaleString();
export const fmtWeight = (w) => (w == null ? "" : Number.isInteger(w) ? String(w) : w.toFixed(1).replace(/\.0$/, ""));

// Saved sessions only. A workout belongs to the local day it started.
export function weeklyPace(workouts, profile, now = Date.now()) {
  const start = weekStart(now);
  const week = workouts.filter(w => w.startedAt >= start && w.endedAt <= now && w.endedAt > w.startedAt);
  const minutes = Math.floor(week.reduce((sum, w) => sum + workoutMs(w), 0) / 60000);
  const elapsed = new Date(now).getDay(); // Full days since Sunday. Today is still available.
  const status = (done, goal, slots) => {
    if (done >= goal) return "Goal met";
    if (!done && !elapsed) return "New week";
    const due = Math.round(slots * elapsed / 7);
    return done * slots >= due * goal ? "On track" : "Behind pace";
  };
  const { weekGoal, weekMinutes, sessionMinutes = 45 } = profile;
  return {
    count: week.length, minutes, daysLeft: 7 - elapsed,
    workoutsStatus: status(week.length, weekGoal, weekGoal),
    minutesStatus: weekMinutes ? status(minutes, weekMinutes, Math.ceil(weekMinutes / sessionMinutes)) : null,
  };
}

// A scheduling suggestion based on the user's time budget, not a fitness prescription.
export function weeklySchedule(minutes, perSession, days) {
  const sessions = Math.min(days, Math.ceil(minutes / perSession));
  const planned = Math.min(minutes, sessions * perSession);
  return { sessions, planned, shortfall: minutes - planned };
}

// Only count primary targets for completed work sets in the last 72 hours.
export function recentAreas(workouts, find, areas, now = Date.now()) {
  const history = new Map();
  for (const w of workouts) {
    if (!(w.endedAt >= now - 72 * 3600000 && w.endedAt <= now)) continue;
    for (const ex of w.exercises) {
      const sets = ex.sets.filter(isWork).length;
      const { target, name } = find(ex.exId);
      if (!target || !sets) continue;
      const entry = history.get(target) || { sets: 0, names: new Set() };
      entry.sets += sets;
      entry.names.add(name);
      history.set(target, entry);
    }
  }
  const result = {};
  for (const [id, area] of Object.entries(areas)) {
    const matches = area.targets.filter(target => history.has(target))
      .map(target => ({ target, ...history.get(target) })).sort((a,b) => b.sets - a.sets);
    if (matches.length) result[id] = {
      count: matches.reduce((n, m) => n + m.sets, 0),
      exercise: [...matches[0].names][0], target: matches[0].target,
    };
  }
  return result;
}

// ACSM overview (2026, PMID 41843416) and progression guidance (PMID 11828249).
// Rep windows and the two-session check are Spotter defaults, not clinical thresholds.
export function trainingPhase(coach) {
  const { age } = parseMetrics(coach.metrics ?? {});
  return phasesFor(age)[coach.phase] ? coach.phase : "base";
}

export function exerciseTarget(e, workouts, profile, now = Date.now(), easy = false) {
  const { coach = {}, unit = "lb" } = profile;
  const age = parseMetrics(coach?.metrics ?? {}).age;
  const adult = age >= 18;
  const level = levelOf(coach), regular = level >= INTERMEDIATE;
  const phase = trainingPhase(coach ?? {}), maintain = ["cut", "maintain"].includes(phase);
  const strength = adult && regular && (coach.goal === "strength" || phase === "strength") && e.compound && e.kind === "weight";
  const [low, high] = strength ? level > INTERMEDIATE ? [3, 6] : [5, 8] : [8, 12]; // heavier sets of fewer reps once you're past intermediate
  const sessions = [];
  const past = workouts.filter(w => w.endedAt <= now && w.endedAt > w.startedAt)
    .sort((a, b) => b.endedAt - a.endedAt);
  for (const w of past) {
    const done = w.exercises.filter(x => x.exId === e.id).flatMap(x => x.sets).filter(isWork);
    if (!done.length) continue;
    const sets = done.filter(s => s.type === "normal" || !s.type)
      .map(s => ({ ...s, weight: convert(s.weight, w.unit, unit) }));
    sessions.push({ sets, clean: sets.length === done.length, end: w.endedAt });
    if (sessions.length === 2) break;
  }
  const last = sessions[0];
  const recent = last && now - last.end <= 28 * 864e5;
  const sets = recent ? last.sets : [];
  const timed = e.kind === "time";
  const values = sets.map(s => timed ? s.seconds : s.reps);
  const min = values.length && values.every(v => Number.isFinite(v) && v > 0) ? Math.min(...values) : 0;
  const result = (text, why, increase = false) => ({ exId: e.id, text, why, increase });
  if (e.id === "assisted-pull-up" || /assisted/i.test(e.name)) return result("Comfortable assistance", "Use enough support for controlled reps. More assistance makes the move easier.");
  if (e.muscle === "cardio") return result("Easy pace", "Use a comfortable pace and duration.");
  if (timed) {
    const seconds = min ? Math.min(60, min + (easy || !adult || !last.clean || maintain ? 0 : 5)) : 15;
    return result(seconds + " sec", min ? "Based on your shortest recent hold. Stop if form slips." : "Start with a comfortable hold.");
  }
  const reps = min ? Math.min(high, min + (easy || !adult || maintain || !last.clean ? 0 : 1)) : low;
  if (e.kind === "reps") return result(reps + " reps", min ? "Build from your last sets with steady form." : "Start with comfortable bodyweight reps.");
  const weights = sets.map(s => s.weight);
  const label = n => n + " " + unit;
  if (!min || !weights.every(n => Number.isFinite(n) && n > 0)) {
    return result(low + " easy reps", "No recent working weight. Log a comfortable first set to personalize this lift.");
  }
  const weight = Math.min(...weights);
  if (easy || !last.clean || weights.some(n => n !== weight)) {
    return result(low + " easy reps", "Last session included " + label(weight) + ". Choose an easier load today if needed.");
  }
  if (min < low) return result(label(weight) + " × " + min, "Repeat only if comfortable, or lower the load to work toward " + low + " controlled reps.");
  const met = s => s.clean && s.sets.length >= 2 && now - s.end <= 28 * 864e5 &&
    s.sets.every(x => x.weight === weight && x.reps >= high);
  const ready = sessions.length === 2 && sessions.every(met) && dayStart(sessions[0].end) !== dayStart(sessions[1].end);
  const keep = label(weight) + " × " + reps;
  if (!adult) return result(keep, "Check any load increase with a qualified coach. Keep reps controlled.");
  if (maintain) return result(keep, "Maintain comfortable performance. No automatic increases in this phase.");
  if (regular && ready) {
    const jump = unit === "kg" ? 1.25 : 2.5;
    const step = Math.max(jump, Math.floor(weight * .05 / jump) * jump);
    if (step <= weight * .10) return result(label(+(weight + step).toFixed(2)) + " × " + low,
      "Ready to go up from " + label(weight) + " if both sessions felt controlled. Keep the old weight if this step isn’t available.", true);
    return result(keep, "You hit the top twice. Keep this load unless a smaller increment is available.");
  }
  return result(keep, regular ? "Aim for " + high + " reps on every set at this load, at least two sets on two separate sessions."
    : "Practice with this load while it feels comfortable. Review increases with a coach.");
}

export const gearLabels = {
  db: "Dumbbells", bench: "Bench", bar: "Barbell", rack: "Safety rack",
  cable: "Cable station", pulldown: "Lat pulldown", press: "Chest press", legs: "Leg press",
  extension: "Leg extension", curl: "Leg curl", calves: "Calf machine", shoulder: "Shoulder press",
};
export function gearFor(coach) {
  return coach.gear ?? (coach.equipment === "gym" ? Object.keys(gearLabels)
    : coach.equipment === "db" ? ["db"] : []);
}

export const requirements = {
  "leg-press": ["legs"], "leg-ext": ["extension"], "leg-curl": ["curl"], "calf-raise": ["calves"],
  "chest-press-m": ["press"], "shoulder-press-m": ["shoulder"], "lat-pulldown": ["pulldown"],
  "row-db": ["db", "bench"], "bench-db": ["db", "bench"], "bench-bb": ["bar", "bench", "rack"],
  "squat-bb": ["bar", "rack"], "incline-bench-db": ["db", "bench"],
};

// Movement choices include assisting areas so a sore triceps also rules out presses.
// Each family contributes at most one exercise. Prefer equipment the user has.
export const movements = [
  ["squat", "quads glutes inner hamstrings lower sides", "leg-press", "goblet-squat", "fx-bodyweight_squat"],
  ["row", "upper biceps forearms shoulders lower sides", "cable-row", "row-db"],
  ["press", "chest shoulders triceps forearms", "chest-press-m", "bench-db"],
  ["press", "chest shoulders triceps forearms sides lower quads glutes", "push-up"],
  ["row", "upper shoulders forearms biceps", "lat-pulldown"],
  ["squat", "quads glutes inner hamstrings lower sides upper shoulders forearms", "squat-bb"],
  ["press", "chest shoulders triceps forearms upper", "bench-bb", "incline-bench-db"],
  ["legs", "quads", "leg-ext"],
  ["shoulders", "shoulders upper triceps forearms sides lower", "shoulder-press-m"],
  ["arms", "triceps shoulders forearms", "pushdown"],
  ["bridge", "glutes hamstrings lower sides quads", "fx-butt_lift_bridge"],
  ["curl", "biceps forearms", "cable-curl", "curl-db", "hammer-curl", "curl-bb"],
  ["legs", "hamstrings calves", "leg-curl"],
  ["shoulders", "shoulders upper forearms", "lateral-raise-db"],
  ["calves", "calves", "calf-raise"],
  ["core", "sides lower", "crunch"],
  ["hold", "sides lower shoulders chest triceps forearms glutes quads", "plank"],
];
const priority = {
  strength: ["squat", "row", "press", "bridge", "hold"],
  muscle: ["row", "press", "squat", "legs", "shoulders", "curl", "calves"],
  habit: ["bridge", "press", "core", "row", "squat"],
};

export function dailyPlan(workouts, profile, check, find, areas, now = Date.now()) {
  const { goal, equipment, pushups } = profile.coach, level = levelOf(profile.coach);
  const { sore, feel, pain } = check;
  const rest = reason => ({ name: "Rest day", reasons: [reason], exercises: [] });
  if (pain) return rest("Skip training with pain or injury. Ask a healthcare professional for guidance.");
  const today = dayStart(now);
  const saved = workouts.filter(w => w.endedAt <= now && w.endedAt > w.startedAt);
  if (saved.some(w => w.endedAt >= today)) return rest("You already logged a workout today.");
  if (weeklyPace(saved, profile, now).count >= profile.weekGoal) return rest("You reached your workout goal for this week.");
  const yesterday = dayStart(today - 1);
  const history = recentAreas(saved, find, areas, now);
  const last = recentAreas(saved.filter(w => w.endedAt >= yesterday), find, areas, now);
  const blocked = new Set([...sore, ...Object.keys(last)]);
  const reasons = [];
  const names = ids => ids.map(id => areas[id].label.toLowerCase()).join(", ");
  if (sore.length) reasons.push("Working around sore areas — " + names(sore) + ".");
  if (Object.keys(last).length) reasons.push("Resting yesterday’s targets — " + names(Object.keys(last)) + ".");
  if (Object.keys(history).length) reasons.push("Muscles with fewer sets in the last 72 hours come first.");
  const easy = feel === "much";
  if (easy) reasons.push("One easy set per move because your last workout was too much.");
  const { age, height, weight, space, capacity } = parseMetrics(profile.coach.metrics ?? {});
  const youth = age !== null && age < 18;
  const limitedSpace = height && space && height > space;
  const skipMachines = equipment === "gym" && weight && capacity && weight > capacity;
  if (youth) reasons.push("Under 18 · One set per move, up to three moves. Practice form with a qualified coach supervising.");
  if (limitedSpace) reasons.push("Skipping floor moves because your clear space is shorter than your height.");
  else if (height && !space) reasons.push("For floor moves, allow at least " + height + (profile.coach.metrics.units === "us" ? " in" : " cm") + " of clear length plus room to move.");
  if (skipMachines) reasons.push("Skipping machines and cables because your weight exceeds the equipment limit you entered. Check any bench separately.");
  else if (equipment === "gym" && weight && !capacity) reasons.push("Check the user-weight limit and seat fit on each machine before training.");
  // Short lines for the plan screen: only things you told Spotter that changed the workout.
  const resting = BUILD.filter(b => (profile.build || []).includes(b.id) && movements.filter(([f]) => b.families.includes(f)).every(([, m]) => m.split(" ").some(id => blocked.has(id))));
  const notes = [resting.length && resting.map(b => b.label).join(" and ") + (resting.length === 1 && !resting[0].label.endsWith("s") ? " rests" : " rest") + " today", sore.length && "Skipping " + names(sore), easy && "One easy set each today",
    youth && "Under 18: one set each, with a coach watching", limitedSpace && "Skipping floor moves",
    skipMachines && "Skipping machines and cables", !skipMachines && equipment === "gym" && weight && !capacity && "Check each machine’s weight limit"].filter(Boolean);
  const gear = gearFor(profile.coach);
  const phase = trainingPhase(profile.coach);
  const pool = [];
  const wanted = buildFamilies(profile.build); // muscles picked on the Goals page go first
  const known = new Set(saved.flatMap(w => w.exercises.filter(x => x.sets.some(isWork)).map(x => x.exId)));
  for (const [family, muscles, ...options] of movements) {
    if (limitedSpace && ["bridge", "hold", "core"].includes(family)) continue;
    const ids = muscles.split(" ");
    if (ids.some(id => blocked.has(id))) continue;
    const load = ids.reduce((n, id) => n + (history[id]?.count || 0), 0);
    const rank = priority[goal].indexOf(family);
    for (const exId of options) {
      const e = find(exId);
      if (exId === "goblet-squat" && ["biceps", "forearms", "shoulders"].some(x => blocked.has(x))) continue;
      if (exId === "push-up" && (!pushups || limitedSpace)) continue;
      if (skipMachines && ["Machine","Cable"].includes(e.equipment)) continue;
      if (e.equipment === "Barbell" && (level < INTERMEDIATE || !age || youth)) continue;
      const needs = requirements[exId] ?? ({ Dumbbell:["db"], Barbell:["bar"], Cable:["cable"], Bodyweight:[] })[e.equipment];
      if (!needs || !needs.every(item => gear.includes(item))) continue;
      const score = load * 30 + (rank < 0 ? 10 : rank) - (wanted.has(family) ? 45 : 0) - (known.has(exId) ? 0.5 : 0);
      pool.push({ exId, family, score, restSec: restFor(e, profile) });
    }
  }
  if (!pool.length) return { ...rest("Rest today"), reasons: ["No suitable moves fit today’s constraints. Take today off.", ...reasons] };
  const minutes = check.minutes ?? profile.sessionMinutes ?? 45;
  const volume = phase === "bulk" || (goal === "muscle" && phase !== "cut");
  const sets = youth || easy || level === 0 || minutes <= 15 ? 1
    : volume && minutes >= 40 ? 3 : 2;
  const limit = Math.min(easy ? 2 : youth || goal === "habit" ? 3 : phase === "cut" ? 4 : 5,
    Math.max(1, Math.floor((minutes - 5) / 3)));
  const sorted = pool.sort((a,b) => a.score - b.score);
  const offset = (check.rotation ?? 0) % pool.length;
  const order = [...sorted.slice(offset), ...sorted.slice(0, offset)];
  const pinned = (check.picks ?? []).map(id => pool.find(x => x.exId === id)).filter(Boolean);
  const chosen = [];
  let remaining = minutes * 60 - 300; // warm-up, then one minute to set up each station
  for (const item of [...pinned, ...order]) {
    if (chosen.length >= limit || chosen.some(x => x.family === item.family)) continue;
    const rest = Math.max(60, item.restSec);
    const count = Math.min(sets, Math.floor((remaining - 60 + rest) / (60 + rest)));
    if (count < 1) continue;
    remaining -= 60 + count * 60 + (count - 1) * rest;
    chosen.push({ ...item, count });
  }
  const exercises = chosen.map(({ exId, family, count, restSec }) => ({
    exId, restSec, sets: Array.from({ length: count }, () => ({ type: "normal" })),
    target: exerciseTarget(find(exId), saved, profile, now, easy),
    alternatives: pool.filter(x => x.exId !== exId && !chosen.some(c => c.family === x.family && c.family !== family))
      .sort((a,b) => Number(b.family === family) - Number(a.family === family)).map(x => x.exId),
  }));
  const targets = [...new Set(exercises.map(e => find(e.exId).target))];
  const name = targets.slice(0, 2).join(" + ") + (targets.length > 2 ? " + more" : "");
  if (phase === "cut") reasons.push("Cut · Maintain strength with up to two sets per move.");
  if (phase === "bulk") reasons.push("Bulk · Allow a third set when time and recovery permit.");
  return { name, reasons, notes, exercises, estimate: Math.ceil(minutes - remaining / 60), canRefresh: pool.length > 1 };
}

// Keep the user's original units on edit. Conversions are only for comparing fit.
// Age, height, weight and gender are private and stay on the phone. A birthday, once added, sets the age.
export function metricsOf(profile, now = Date.now()) {
  const m = { ...(profile.metrics ?? profile.coach?.metrics ?? { units: profile.unit === "lb" ? "us" : "metric" }) };
  const born = profile.birthday ? new Date(profile.birthday + "T00:00") : null, d = new Date(now);
  if (born && !Number.isNaN(born.getTime())) m.age = String(d.getFullYear() - born.getFullYear() - (d.getMonth() < born.getMonth() || (d.getMonth() === born.getMonth() && d.getDate() < born.getDate()) ? 1 : 0));
  return m;
}

export function parseMetrics(fields) {
  const us = fields.units === "us";
  const errors = {};
  const read = (key, min, max, whole = false) => {
    const raw = String(fields[key] ?? "").trim();
    if (!raw) return null;
    const n = Number(raw.replace(",", "."));
    if (!/^\d+([.,]\d+)?$/.test(raw) || n < min || n > max || (whole && !Number.isInteger(n))) {
      errors[key] = "Enter " + (whole ? "a whole number " : "") + "from " + min + " to " + max + ".";
      return null;
    }
    return n;
  };
  const age = read("age", 1, 120, true);
  const feet = us ? read("feet", 1, 9, true) : null;
  const inches = us ? read("inches", 0, 11.9999) : null;
  if (inches !== null && !feet) errors.feet = "Add feet or clear inches.";
  const height = us ? (feet ? feet * 12 + (inches ?? 0) : null) : read("height", 30, 300);
  const weight = read("weight", 1, us ? 1600 : 725);
  const space = read("space", 1, us ? 400 : 1000);
  const capacity = read("capacity", 1, us ? 3000 : 1400);
  return { age, height, weight, space, capacity, errors };
}

export function switchUnits(fields, units) {
  if (fields.units === units) return fields;
  const { height, weight, space, capacity } = parseMetrics(fields);
  const us = units === "us";
  const format = n => n == null ? "" : String(+n.toFixed(2));
  const length = n => n == null ? null : n * (us ? 1 / 2.54 : 2.54);
  const mass = n => n == null ? "" : format(n * (us ? LB_PER_KG : 1 / LB_PER_KG));
  const total = Number(format(length(height)));
  return { units, gender: fields.gender, age: fields.age, weight: mass(weight), capacity: mass(capacity), space: format(length(space)),
    ...(us ? { feet: total ? String(Math.floor(total / 12)) : "", inches: total ? format(total % 12) : "" }
      : { height: format(length(height)) }) };
}
