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
export const workoutMs = (w) => (w.endedAt || Date.now()) - w.startedAt;

// The sets you did for this exercise last time (most recent finished workout that has it).
export function previousSets(workouts, exId, before = Infinity) {
  const past = workouts.filter((w) => w.startedAt < before).sort((a, b) => b.startedAt - a.startedAt);
  for (const w of past) {
    const ex = w.exercises.find((e) => e.exId === exId && e.sets.some((s) => s.done));
    if (ex) return { unit: w.unit, sets: ex.sets.filter((s) => s.done) };
  }
  return null;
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

export const PR_LABELS = { heaviest: "Heaviest weight", e1rm: "Best est. 1RM", volume: "Best set volume", reps: "Most reps", time: "Longest" };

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

// Last `n` weeks (oldest first): { start, workouts, ms, volume, reps }
export function weeks(workouts, n = 8, unit, now = Date.now()) {
  const cur = weekStart(now);
  return Array.from({ length: n }, (_, i) => {
    const start = cur - (n - 1 - i) * 7 * 864e5;
    const ws = workouts.filter((w) => w.startedAt >= start && w.startedAt < start + 7 * 864e5);
    return {
      start,
      workouts: ws.length,
      ms: ws.reduce((a, w) => a + workoutMs(w), 0),
      volume: ws.reduce((a, w) => a + workoutVolume(w, unit), 0),
      reps: ws.reduce((a, w) => a + workoutReps(w), 0),
    };
  });
}

// Weeks in a row (ending this week or last week) with at least one workout.
export function weekStreak(workouts, now = Date.now()) {
  const have = new Set(workouts.map((w) => weekStart(w.startedAt)));
  let wk = weekStart(now);
  if (!have.has(wk)) wk -= 7 * 864e5;
  let n = 0;
  while (have.has(wk)) { n++; wk -= 7 * 864e5; }
  return n;
}

// Completed working sets per muscle group in the last `days` days.
export function muscleSplit(workouts, find, days = 30, now = Date.now()) {
  const out = {};
  for (const w of workouts) {
    if (w.startedAt < now - days * 864e5) continue;
    for (const ex of w.exercises) {
      const m = find(ex.exId).muscle;
      out[m] = (out[m] || 0) + ex.sets.filter(isWork).length;
    }
  }
  return out;
}

// One week, Sunday to Saturday, for the stacked day chart. Each workout's time is split across
// muscle groups by its share of working sets. muscle = "all" or one group id.
export function weekDays(workouts, start, find, muscle = "all") {
  const days = Array.from({ length: 7 }, (_, i) => ({ day: dayStart(start + i * 864e5 + 3600e3), ms: 0, parts: {} }));
  for (const w of workouts) {
    if (w.startedAt < start || w.startedAt >= start + 7 * 864e5) continue;
    const d = days.find((x, i) => w.startedAt < (days[i + 1]?.day ?? Infinity)) || days[6];
    const sets = {};
    let total = 0;
    for (const ex of w.exercises) {
      const n = ex.sets.filter(isWork).length || ex.sets.filter((s) => s.done).length;
      const m = find(ex.exId).muscle;
      sets[m] = (sets[m] || 0) + n;
      total += n;
    }
    const ms = workoutMs(w);
    if (!total) { if (muscle === "all") { d.parts.other = (d.parts.other || 0) + ms; d.ms += ms; } continue; }
    for (const [m, n] of Object.entries(sets)) {
      if (muscle !== "all" && m !== muscle) continue;
      const part = (ms * n) / total;
      d.parts[m] = (d.parts[m] || 0) + part;
      d.ms += part;
    }
  }
  return days;
}

export function weekSummary(workouts, start, find, muscle = "all") {
  const days = weekDays(workouts, start, find, muscle);
  const last = weekDays(workouts, start - 7 * 864e5, find, muscle);
  const total = days.reduce((n, d) => n + d.ms, 0);
  const lastTotal = last.reduce((n, d) => n + d.ms, 0);
  const sessions = workouts.filter((w) => w.startedAt >= start && w.startedAt < start + 7 * 864e5 &&
    (muscle === "all" || w.exercises.some((e) => find(e.exId).muscle === muscle))).length;
  return { days, total, lastTotal, change: total - lastTotal, dailyAvg: total / 7, sessions, sessionAvg: sessions ? total / sessions : 0 };
}

const dayStart = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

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
  return workouts.filter((w) => w.startedAt >= s && w.startedAt < s + 7 * 864e5).length;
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
    const matches = area.targets.map(t => history.get(t)).filter(Boolean);
    if (matches.length) result[id] = {
      count: matches.reduce((n, m) => n + m.sets, 0),
      exercise: [...matches[0].names][0],
    };
  }
  return result;
}

export function recoveryOrder(ids, history) {
  return [...ids].sort((a, b) => (history[b]?.count || 0) - (history[a]?.count || 0));
}

// Movement choices include assisting areas so a sore triceps also rules out presses.
// Each family contributes at most one exercise. Prefer equipment the user has.
const movements = [
  ["squat", "quads glutes inner hamstrings lower sides", "leg-press", "goblet-squat", "fx-bodyweight_squat"],
  ["row", "upper biceps forearms shoulders lower sides", "cable-row", "row-db"],
  ["press", "chest shoulders triceps forearms", "chest-press-m", "bench-db"],
  ["press", "chest shoulders triceps forearms sides lower quads glutes", "push-up"],
  ["bridge", "glutes hamstrings lower sides quads", "fx-butt_lift_bridge"],
  ["curl", "biceps forearms", "cable-curl", "curl-db"],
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
  const { goal, equipment, experience, pushups } = profile.coach;
  const { sore, sleep, pulse, pain } = check;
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
  const easy = sleep === "less" || pulse === "higher";
  if (easy) reasons.push("One easy set per move because you reported " +
    [sleep === "less" && "less sleep", pulse === "higher" && "a higher resting pulse"].filter(Boolean).join(" and ") + ".");
  const { age, height, weight, space, capacity } = parseMetrics(profile.coach.metrics ?? {});
  const youth = age !== null && age < 18;
  const limitedSpace = height && space && height > space;
  const skipMachines = equipment === "gym" && weight && capacity && weight > capacity;
  if (youth) reasons.push("Under 18 · One set per move, up to three moves. Practice form with a qualified coach supervising.");
  if (limitedSpace) reasons.push("Skipping floor moves because your clear space is shorter than your height.");
  else if (height && !space) reasons.push("For floor moves, allow at least " + height + (profile.coach.metrics.units === "us" ? " in" : " cm") + " of clear length plus room to move.");
  if (skipMachines) reasons.push("Skipping machines and cables because your weight exceeds the equipment limit you entered. Check any bench separately.");
  else if (equipment === "gym" && weight && !capacity) reasons.push("Check the user-weight limit and seat fit on each machine before training.");
  const allowed = ["Bodyweight"];
  if (equipment !== "home") allowed.push("Dumbbell");
  if (equipment === "gym" && !skipMachines) allowed.push("Machine", "Cable");
  const choices = new Map();
  for (const [family, muscles, ...options] of movements) {
    if (choices.has(family)) continue;
    if (limitedSpace && ["bridge", "hold", "core"].includes(family)) continue;
    const ids = muscles.split(" ");
    if (ids.some(id => blocked.has(id))) continue;
    const exId = options.find(id => allowed.includes(find(id).equipment) &&
      (!limitedSpace || id !== "push-up") &&
      (id !== "push-up" || pushups));
    if (!exId) continue;
    const load = ids.reduce((n, id) => n + (history[id]?.count || 0), 0);
    const rank = priority[goal].indexOf(family);
    choices.set(family, { exId, score: load * 20 + (rank < 0 ? 10 : rank) });
  }
  if (!choices.size) return { ...rest("Rest today"), reasons: ["No suitable moves fit today’s constraints. Take today off.", ...reasons] };
  const minutes = profile.sessionMinutes ?? 45;
  const sets = youth || easy || experience === "new" || minutes <= 15 ? 1 : 2;
  const limit = Math.min(easy ? 2 : youth || goal === "habit" ? 3 : 5, Math.max(1, Math.floor((minutes - 5) / (sets * 4))));
  const exercises = [...choices.values()].sort((a,b) => a.score - b.score).slice(0, limit)
    .map(({ exId }) => ({ exId, sets: Array.from({ length: sets }, () => ({ type: "normal" })) }));
  const targets = [...new Set(exercises.map(e => find(e.exId).target))];
  const name = targets.slice(0, 2).join(" + ") + (targets.length > 2 ? " + more" : "");
  return { name, reasons, exercises };
}

// Keep the user's original units on edit. Conversions are only for comparing fit.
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
  return { units, age: fields.age, weight: mass(weight), capacity: mass(capacity), space: format(length(space)),
    ...(us ? { feet: total ? String(Math.floor(total / 12)) : "", inches: total ? format(total % 12) : "" }
      : { height: format(length(height)) }) };
}
