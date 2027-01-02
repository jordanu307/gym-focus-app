import { maxVolume } from "./limits.js";
import { INTERMEDIATE, levelOf } from "../data/levels.js";
import { BUILD, aimsOf, buildFamilies, phasesFor } from "./goals.js";
import { restFor } from "./rest.js";
import { setType } from "./settypes.js";
// Workout math: volume, previous sets, personal records, weekly totals. No React here, so it's testable.
export const LB_PER_KG = 2.20462;

export function convert(w, from, to) {
  if (w == null || from === to) return w;
  const v = from === "kg" ? w * LB_PER_KG : w / LB_PER_KG;
  return Math.round(v * 10) / 10;
}

export const isWork = (set) => set.done && set.type !== "warmup";
// Half reps count as work, but 12 of them isn't a 12-rep record.
export const canRecord = (set) => isWork(set) && setType(set.type).record !== false;

// Estimated one-rep max (Epley formula).
export function e1rm(weight, reps) {
  if (!weight || !reps) return 0;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

// Volume in `unit`: weight × reps of completed working sets.
export function workoutVolume(w, unit = w.unit) {
  let v = 0;
  for (const ex of w.exercises) for (const s of ex.sets) if (isWork(s) && s.weight && s.reps) v += convert(s.weight, w.unit, unit) * s.reps;
  return Math.min(maxVolume(unit), Math.round(v));
}

// The last time you did anything in a workout: ticked a set, or started it.
export const lastTap = (w) => Math.max(w.startedAt, ...w.exercises.flatMap((x) => x.sets.map((s) => s.doneAt || 0)));
export const leftOpen = (w, now = Date.now()) => now - lastTap(w) > 3 * 3600e3;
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
  if (w.fixedMs > 0) return w.fixedMs; // you typed the length yourself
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
      if (!canRecord(s)) continue;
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
    const sets = w.exercises.filter((x) => x.exId === exId).flatMap((x) => x.sets.filter(canRecord));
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

// Weeks in a row (ending this week or last week) with at least one workout. A week off with a rest day logged in it keeps the
// streak going but doesn't add to it. Nobody checks: it's your own streak.
export function weekStreak(workouts, now = Date.now(), restDays = []) {
  const have = new Set(workouts.map((w) => weekStart(w.startedAt))), off = new Set(restDays.map((d) => weekStart(dayAt(d))));
  let wk = weekStart(now);
  if (!have.has(wk)) wk = shiftDays(wk, -7);
  let n = 0;
  while (have.has(wk) || off.has(wk)) { if (have.has(wk)) n++; wk = shiftDays(wk, -7); }
  return n;
}
// Rest days are saved as plain dates, like "2027-01-02", so they don't move when you travel.
export const dateOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const dayAt = (date) => new Date(date + "T00:00").getTime();
export const isDate = (x) => typeof x === "string" && /^20\d\d-\d\d-\d\d$/.test(x) && dateOf(dayAt(x)) === x;
// Logged rest days without the ones you ended up training on.
export const daysOff = (restDays = [], workouts = []) => { const trained = new Set(workouts.map((w) => dateOf(w.startedAt))); return restDays.filter((d) => !trained.has(d)); };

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
  return `${p.kind === "heaviest" ? fmtWeight(p.value) : fmtNum(p.value)} ${unit}`;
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

export function trainingPhase(coach) {
  const { age } = parseMetrics(coach.metrics ?? {});
  return phasesFor(age)[coach.phase] ? coach.phase : "base";
}

// ---------- Next time ----------
// One formula for every suggestion: after a workout, in today's plan and during a workout. In order:
//   1. RANGE. 8 to 12 reps, 12 to 15 if you already go past 12, 3 to 5 if you already lift that heavy, and 5 to 8 (or 3 to
//      6 past intermediate) on big lifts if your goal is strength. Muscle grows about the same from 5 to 30 hard reps, and
//      heavy sets are best for strength (Schoenfeld 2021, PMC7927075).
//   2. REPS FIRST. Beat your weakest set by one rep. Adding reps works about as well as adding weight (Plotkin 2022, PMC9528903).
//   3. THEN WEIGHT. When every set reaches the top of the range, go up about 2.5%, or 5% on big leg and back lifts when the
//      sets aren't heavy. ACSM says 2 to 10% once you beat your target reps (PMID 19204579).
//   4. ONLY IF YOU'RE READY. Your reps give an estimated max (Epley), which says how many reps the next weight leaves you.
//      Too few, like 20 to 25 lb on lateral raises, and you add reps until the jump fits.
//   5. EASE OFF. Worse two sessions in a row at the same weight or more, or last time was too much: 10% lighter.
//      That's a common coaching rule, not something studies have settled.
//   6. Under 18, or if Spotter doesn't know your age: two good days at the top before any weight, never a step over 10%,
//      and never fewer than 8 reps on purpose. Youth guidelines: 6 to 15 reps, about 5 to 10% more as you get stronger,
//      with someone qualified watching (NSCA 2009, PMID 19620931). Jordan approved this on Jan 1, 2027.
// Cardio goes up by 10% at most: runs more than 10% past the longest of the last month had more injuries (PMC12421110).
const RECENT = 28 * 864e5, MAX_REPS = 30, YOUNG_REPS = 15;
const epley = (weight, reps) => weight * (1 + reps / 30);
const repsAt = (max, weight) => Math.floor(30 * (max / weight - 1) + 0.2);

// The next weight you can really load: about 2.5% or 5% more, in steps a gym has.
export function nextWeight(e, weight, unit, { down = false, heavy = false, to = 0 } = {}) {
  const near = down ? weight * 0.9 : weight, inc = unit === "kg" ? (near < 10 ? 1.25 : 2.5) : near < 20 ? 2.5 : 5;
  if (down) return Math.max(inc, Math.floor((weight * 0.9) / inc + 1e-6) * inc);
  const big = !heavy && e.compound && (e.muscle === "legs" || (e.muscle === "back" && e.equipment === "Barbell"));
  let goal = Math.round(Math.max(to, weight * (big ? 1.05 : 1.025)) / inc) * inc;
  if (goal > weight * 1.1 && goal - inc > weight) goal -= inc; // never more than 10%, unless it's the smallest step there is
  return +(goal > weight ? goal : (Math.floor(weight / inc + 1e-6) + 1) * inc).toFixed(2);
}

// The sets to go by: the weight you did the most sets with, heavier if it's a tie. Drop sets, slow reps and the like don't count (alike in settypes.js).
function mainSets(sets) {
  const count = new Map();
  for (const s of sets) count.set(s.weight, (count.get(s.weight) || 0) + 1);
  const weight = [...count].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0];
  return sets.filter((s) => s.weight === weight);
}

export function exerciseTarget(e, workouts, profile, now = Date.now(), easy = false) {
  const { coach = {}, unit = "lb" } = profile;
  const { age } = parseMetrics(coach?.metrics ?? metricsOf(profile));
  const adult = age >= 18, level = levelOf(coach), phase = trainingPhase(coach ?? {});
  const hold = ["cut", "maintain"].includes(phase), timed = e.kind === "time", cardio = e.muscle === "cardio";
  const hard = adult && level > 0 && !easy; // brand new, under 18 or no age: start easy
  const strong = adult && level >= INTERMEDIATE && (coach?.goal === "strength" || phase === "strength") && e.compound && e.kind === "weight";
  const sessions = [];
  for (const w of workouts.filter((w) => w.endedAt <= now && w.endedAt > w.startedAt).sort((a, b) => b.endedAt - a.endedAt)) {
    const done = w.exercises.filter((x) => x.exId === e.id).flatMap((x) => x.sets).filter((s) => isWork(s) && (timed ? s.seconds > 0 : s.reps > 0));
    if (!done.length) continue;
    const straight = done.filter((s) => setType(s.type).alike !== false), sets = (straight.length ? straight : done).map((s) => ({ ...s, weight: convert(s.weight, w.unit, unit) }));
    sessions.push({ sets, main: e.kind === "weight" ? mainSets(sets) : sets, end: w.endedAt });
    if (sessions.length === 3) break;
  }
  const last = sessions[0] && now - sessions[0].end <= RECENT ? sessions[0] : null;
  // move: "weight", "reps", "time", "same" or "lighter"
  const result = (text, move, why) => ({ exId: e.id, text, move, why, increase: move === "weight" });
  const plus = (values) => (Math.min(...values) < Math.max(...values) ? "+" : ""); // "10+" means at least 10 on every set

  if (cardio) {
    if (!last) return result("Easy pace", "same", "Use a comfortable pace and duration.");
    const sec = last.sets.reduce((n, s) => n + s.seconds, 0), min = Math.max(1, Math.round(sec / 60));
    if (easy || hold || min >= 60) return result(`${min} minutes`, "same", "Keep it steady.");
    return result(`${min + Math.max(1, Math.floor(min / 10))} minutes`, "time", "Up to 10% longer than last time.");
  }
  if (timed) {
    if (!last) return hard && !sessions.length ? result("30 sec", "same", "Stop when your form goes.") : result("15 sec", "same", "Start with a comfortable hold.");
    const min = Math.min(...last.sets.map((s) => s.seconds));
    if (easy || hold || min >= 60) return result(min + " sec", "same", "Hold it with steady form.");
    return result(Math.min(60, min + 5) + " sec", "time", "Five seconds longer than your shortest hold.");
  }

  // A first time has no numbers to beat, so it's a range and how it should feel. Muscle grows from sets that end close to the most
  // you can do, with heavy weights or light ones, so "easy" is only for people who are still learning the lift.
  const range = strong ? (level > INTERMEDIATE ? [3, 6] : [5, 8]) : e.kind === "reps" ? (/pull-?up|chin-?up|dip/i.test(e.name) ? [5, 10] : e.compound ? [8, 15] : [10, 15]) : e.compound ? [8, 12] : [10, 15];
  const back = sessions.length && !last; // after a month off the first set is easy too
  const first = () => (hard && !back ? result(`${range[0]} to ${range[1]} hard reps`, "same", "Pick a weight you could lift about two more times.") : result("8 easy reps", "same", "Log a comfortable first set."));
  if (!last) return first();
  const values = last.main.map((s) => s.reps), least = Math.min(...values);
  const addRep = (label = (n) => `${n} reps`, why = "One more rep than your weakest set.") =>
    least >= MAX_REPS ? result(label(least), "same", "That's plenty of reps.") : result(label(least + 1 + plus(values)), "reps", why);
  if (e.kind === "reps") return easy || hold ? result(least + " reps", "same", "Same reps, steady form.") : addRep();

  const weight = last.main[0].weight, name = (n) => `${n} ${unit}`;
  if (!(weight > 0)) return first();
  if (/assisted/i.test(e.name)) { // the weight helps you here, so less of it is harder
    const less = weight - (unit === "kg" ? 2.5 : 5);
    if (easy || hold) return result(`${name(weight)} help × ${least}`, "same", "Same help, steady form.");
    return least >= 10 && less > 0 ? result(`${name(less)} help × ${Math.max(6, least - 2)}`, "weight", "Every set hit 10, so use a little less help.")
      : addRep((n) => `${name(weight)} help × ${n}`);
  }
  const at = (n) => `${name(weight)} × ${n}`, lighter = nextWeight(e, weight, unit, { down: true });
  const fits = (w) => Math.min(12, Math.max(least, repsAt(epley(weight, least), w)));
  if (easy) return result(`${name(lighter)} × ${least}`, "lighter", "Last time was a lot, so take 10% off.");
  if (hold) return result(at(least), "same", "Keep your strength in this phase.");
  const power = (s) => s.main.reduce((n, x) => n + epley(x.weight || 0, x.reps), 0) / s.main.length;
  const [a, b, c] = sessions;
  if (c && power(a) < power(b) * 0.98 && power(b) < power(c) * 0.98 && weight >= b.main[0].weight && b.main[0].weight >= c.main[0].weight)
    return result(`${name(lighter)} × ${fits(lighter)}`, "lighter", "Down two sessions in a row. Go 10% lighter and build back up.");

  const usual = [...values].sort((x, y) => x - y)[values.length >> 1];
  const [floor, top] = strong ? (level > INTERMEDIATE ? [3, 6] : [5, 8]) : adult && usual <= 5 ? [3, 5] : usual > 12 ? [8, 15] : [8, 12];
  if (least < top) return addRep(at);
  const hit = (s) => s && s.main[0].weight === weight && s.main.every((x) => x.reps >= top) && now - s.end <= RECENT;
  const again = hit(b) && dayStart(b.end) !== dayStart(a.end);
  // Lots of reps with a strength goal means the weight is too light, so go up by as much as 10%.
  const catchUp = strong && least > top + 1 ? Math.min(weight * 1.1, epley(weight, least) / (1 + top / 30)) : 0;
  const up = nextWeight(e, weight, unit, { heavy: top <= 6, to: catchUp }), reps = repsAt(epley(weight, least), up);
  if (!adult && up > weight * 1.1 + 1e-9) return least >= YOUNG_REPS ? result(at(least), "same", `${name(up)} is a big jump. Ask a coach when to try it.`)
    : addRep(at, `${name(up)} is a big jump from here, so add reps first.`);
  if (reps < floor) return addRep(at, `${name(up)} is a big jump from here, so add reps first.`);
  if (!again && (!adult || last.main.length < 2)) return result(at(top), "same", "Do that once more, then go up.");
  return result(`${name(up)} × ${strong ? Math.min(top, reps) : reps}`, "weight", `Every set hit ${top}, so go up.`);
}

// The few worth showing after a workout: changes in weight first, then the big lifts. Kept in workout order.
export function topTargets(list, find, most = 4) {
  const worth = (t) => (t.move === "weight" || t.move === "lighter" ? 2 : 0) + (find(t.exId).compound ? 1 : 0);
  const keep = new Set([...list].sort((a, b) => worth(b) - worth(a)).slice(0, most));
  return list.filter((t) => keep.has(t));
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

// Pain is the only thing that stops a workout. Nobody gets told to rest because they trained a lot.
export const hurt = () => ({ name: "Something hurts", reasons: ["Skip training with pain or an injury. Ask a doctor or physical therapist."], notes: [], exercises: [] });

export function dailyPlan(workouts, profile, check, find, areas, now = Date.now()) {
  const { goal, equipment, pushups } = profile.coach, level = levelOf(profile.coach);
  const { sore, feel, pain } = check;
  if (pain) return hurt();
  const today = dayStart(now);
  const saved = workouts.filter(w => w.endedAt <= now && w.endedAt > w.startedAt);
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
  if (!pool.length) return { name: "Nothing fits today", reasons: ["No exercise fits everything you told Spotter today.", ...reasons], notes: [], exercises: [] };
  const minutes = check.minutes ?? profile.sessionMinutes ?? 45;
  const volume = phase === "bulk" || (aimsOf(profile).includes("muscle") && phase !== "cut");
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
