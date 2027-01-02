// Everything the app saves, kept on this phone (localStorage). When you sign in, account.js also saves
// your profile and workouts to your Supabase account, so they're backed up and friends can see them.
import { useSyncExternalStore } from "react";
import { findExercise, isBuiltIn } from "../data/exercises.js";
import { RECIPE } from "../data/moves.js";
import { isUnnamed, nameFor } from "./names.js";
import { restFor } from "./rest.js";
import { saneWorkout } from "./limits.js";
import { sameRoutine, untouchedSplit } from "./routines.js";
import { phoneKey } from "./localAccount.js";
import { convert, dateOf } from "./stats.js";

const DEMO = typeof location !== "undefined" && new URLSearchParams(location.search).has("demo");
const key = () => DEMO ? "spotter.demo.v5" : phoneKey();

const empty = {
  profile: {
    name: "", username: "", photo: "",          // Edit profile (also bio, link, gym, since, styles, favorite, color)
    unit: "lb", weekGoal: 3,                    // Settings
    suggestRest: true, restSec: 90, restByEx: {}, // rest: suggested per exercise, or a fixed default
    dimSec: 10, haptics: true,
  },
  workouts: [],
  routines: [],
  customExercises: [],
  active: null,
};

// ?demo&welcome is the full tour, so it starts over for each person who opens it.
const TOUR = DEMO && new URLSearchParams(location.search).has("welcome");

function read() {
  if (TOUR) return demoState();
  try {
    const raw = JSON.parse(localStorage.getItem(key()) || "null");
    if (raw) return tidied({ ...empty, ...raw, profile: { ...empty.profile, ...raw.profile } });
  } catch { /* fall through */ }
  return DEMO ? demoState() : empty;
}

// When the app opens: a workout someone opened but never logged anything in goes away after an hour, and numbers from
// before there were limits come down to the limit.
export function tidy(s, now = Date.now()) {
  const find = (id) => findExercise(id, s.customExercises || []), a = s.active;
  const empty = a && !a.timelapse && a.exercises.every((x) => x.sets.every((t) => !t.done && t.weight == null && t.reps == null && !t.seconds));
  return { ...s, active: empty && now - a.startedAt > 3600e3 ? null : a && saneWorkout(a, find), workouts: s.workouts.map((w) => saneWorkout(w, find)) };
}
// Tidying must never cost anyone their workouts: if anything about the data is odd, leave it exactly as it was.
export const tidied = (s) => { try { return tidy(s); } catch { return s; } };
// In the middle of training: you ticked a set in the last 20 minutes. Only then does opening the app go straight back in.
export const training = (a, now = Date.now()) => !!a && a.exercises.some((x) => x.sets.some((s) => s.done && now - (s.doneAt || 0) < 20 * 60e3));

let state = read();
const listeners = new Set();

function write(next) {
  try { localStorage.setItem(key(), JSON.stringify(next)); } catch { /* storage full or blocked */ }
  replaceState(next);
}

export const loadAccountState = () => replaceState(read());

function replaceState(next) {
  state = next;
  listeners.forEach((l) => l());
}

export const getState = () => state;
export const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));
export function useStore(select = (s) => s) {
  return select(useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => state));
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export const updateProfile = (patch) => write({ ...state, profile: { ...state.profile, ...patch } });

// date: "2027-01-02"
export const setRestDay = (date, on) => updateProfile({ restDays: on ? [...new Set([...(state.profile.restDays || []), date])].sort() : (state.profile.restDays || []).filter((d) => d !== date) });

// ---------- Live workout ----------
const blankSet = (from = {}) => ({ key: newId(), type: "normal", weight: null, reps: null, seconds: null, done: false, ...from });

export function newExercise(exId, sets = 3, restSec = restFor(findExercise(exId, state.customExercises), state.profile), timed = false) {
  return { key: newId(), exId, notes: "", restSec, ...(timed ? { timed: true } : {}), sets: Array.from({ length: sets }, () => blankSet()) };
}

export function startWorkout(routine = null) {
  if (state.active) return null;
  const hour = new Date().getHours();
  const part = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
  const active = {
    id: newId(),
    title: routine?.name || `${part} workout`,
    routineId: routine?.id || null,
    ...(routine?.timed ? { timed: true } : {}),
    startedAt: Date.now(),
    unit: state.profile.unit,
    notes: "",
    exercises: routine
      ? routine.exercises.map((r) => ({ ...newExercise(r.exId, 0, state.profile.restByEx?.[r.exId] ?? r.restSec ?? restFor(findExercise(r.exId, state.customExercises), state.profile), r.timed), ...(r.superset ? { superset: r.superset } : {}), sets: r.sets.map((s) => blankSet({ type: s.type || "normal", weight: s.weight ?? null, reps: s.reps ?? null, seconds: s.seconds ?? null })) }))
      : [],
    timelapse: null,
  };
  write({ ...state, active });
  return active;
}

export function updateActive(fn) {
  if (!state.active) return;
  write({ ...state, active: fn(state.active) });
}

// Keeps only completed sets (and exercises that have some), like Hevy does.
export function finishActive({ title, notes, visibility = "friends", shareVideo = false, heart = null }) {
  const a = state.active;
  if (!a) return null;
  // Remember how many sets were planned, so the grade can tell finished from skipped.
  const plannedSets = a.exercises.reduce((n, e) => n + e.sets.filter((s) => s.type !== "warmup").length, 0);
  const exercises = a.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
    .filter((e) => e.sets.length);
  const { warmedUp, ...log } = a; // only matters while you train
  const done = { ...log, ...(heart ? { heart } : {}), title: isUnnamed(title ?? a.title) ? nameFor(exercises, (id) => findExercise(id, state.customExercises)) : (title ?? a.title).trim(), notes: notes ?? a.notes, endedAt: Date.now(), exercises, plannedSets, visibility, ...(shareVideo ? { shareVideo } : {}) };
  write({ ...state, active: null, workouts: [done, ...state.workouts].sort((x, y) => y.startedAt - x.startedAt) });
  return done;
}

export const discardActive = () => write({ ...state, active: null });

// ---------- History ----------
export const setTimelapse = (id, timelapse) =>
  write({ ...state, workouts: state.workouts.map((w) => (w.id === id ? { ...w, timelapse: { ...w.timelapse, ...timelapse } } : w)) });
// Saves a workout you changed afterwards (EditWorkout.jsx). If sets were added or removed, the plan it's scored against moves
// along, so fixing a mistake never counts as skipping sets.
export function updateWorkout(id, next) {
  const count = (w) => w.exercises.reduce((n, x) => n + x.sets.filter((s) => s.type !== "warmup").length, 0);
  write({ ...state, workouts: state.workouts.map((w) => (w.id !== id ? w : { ...w, ...next, editedAt: Date.now(), ...(w.plannedSets != null ? { plannedSets: Math.max(count(next), w.plannedSets + count(next) - count(w)) } : {}) })).sort((a, b) => b.startedAt - a.startedAt) });
}
export const deleteWorkout = (id) => write({ ...state, workouts: state.workouts.filter((w) => w.id !== id) });

// Who can see a workout once you're signed in: "friends" (default) or "private" (only you).
export const setVisibility = (id, visibility) =>
  write({ ...state, workouts: state.workouts.map((w) => (w.id === id ? { ...w, visibility, editedAt: Date.now() } : w)) });

// Friends only get the video of a workout if you said yes to that, for that workout.
export const setShareVideo = (id, shareVideo) =>
  write({ ...state, workouts: state.workouts.map((w) => (w.id === id ? { ...w, shareVideo } : w)) });

// Adds workouts that are saved to your account but not on this phone (from another phone, say).
export function mergeWorkouts(list) {
  const have = new Set(state.workouts.map((w) => w.id));
  const add = list.filter((w) => w?.id && !have.has(w.id));
  if (add.length) write({ ...state, workouts: [...state.workouts, ...add].sort((x, y) => y.startedAt - x.startedAt) });
  return add.length;
}

// The same workout changed on another phone: the newest edit wins. Notes, photos and heart rate never go online, so this
// phone keeps its own.
export function takeEdits(list) {
  const newer = new Map(list.map((r) => [r.id, r])), mine = (w) => { const r = newer.get(w.id); return r && (r.editedAt || 0) > (w.editedAt || 0) ? r : null; };
  if (!state.workouts.some(mine)) return 0;
  let n = 0;
  write({ ...state, workouts: state.workouts.map((w) => {
    const r = mine(w); if (!r) return w;
    n++; const notes = new Map(w.exercises.map((x) => [x.key, x.notes]));
    return { ...w, ...r, fixedMs: r.fixedMs, notes: w.notes, timelapse: w.timelapse, exercises: r.exercises.map((x) => ({ ...x, notes: notes.get(x.key) || "" })) };
  }).sort((a, b) => b.startedAt - a.startedAt) });
  return n;
}

// ---------- Routines ----------
export function saveRoutine(r) {
  const routine = { ...r, id: r.id || newId() };
  const old = state.routines.find(x => x.id === routine.id);
  if (old?.fromSplit) {
    routine.fromSplit = old.fromSplit;
    if (!untouchedSplit(old) || old.name !== routine.name || !sameRoutine(old, routine)) routine.splitEdited = true;
  }
  write({ ...state, routines: old ? state.routines.map((x) => (x.id === routine.id ? routine : x)) : [routine, ...state.routines] });
  return routine;
}
// Saves how you split your week, with a routine for each day. New ones replace the routines the last split made, unless
// you changed those yourself. Your own routines are never touched.
export function saveSplit(split, made = []) {
  const keep = state.routines.filter(r => !untouchedSplit(r));
  const edited = new Set(keep.filter((r) => r.fromSplit).map((r) => r.name));
  const fresh = made.filter((r) => !edited.has(r.name)).map((r) => ({ ...r, id: newId(), fromSplit: r.exercises.map((x) => x.exId).join() }));
  write({ ...state, routines: split ? [...fresh, ...keep] : state.routines, profile: { ...state.profile, split: split && { ...split, recipe: RECIPE } } });
}
export const deleteRoutine = (id) => write({ ...state, routines: state.routines.filter((r) => r.id !== id) });

export function routineFromWorkout(w) {
  return {
    name: isUnnamed(w.title) ? nameFor(w.exercises, (id) => findExercise(id, state.customExercises)) : w.title,
    exercises: w.exercises.map((e) => ({ exId: e.exId, restSec: e.restSec, ...(e.timed ? { timed: true } : {}), ...(e.superset ? { superset: e.superset } : {}), sets: e.sets.map((s) => ({ type: s.type })) })),
  };
}

// The same workout again, with the numbers from that day filled in, ready to start. Nothing is ticked yet.
export function copyOfWorkout(w) {
  const r = routineFromWorkout(w), to = state.profile.unit;
  return { ...r, exercises: r.exercises.map((e, i) => ({ ...e, sets: w.exercises[i].sets.map((s) => ({ type: s.type, weight: s.weight == null ? null : convert(s.weight, w.unit, to), reps: s.reps ?? null, seconds: s.seconds ?? null })) })) };
}

// A friend's workout as your own routine: their exercises and sets, without their weights, so you lift your own numbers.
// Exercises they made up themselves are left out, because this phone doesn't know them. Null if nothing is left.
// Their name isn't added to the title: your other friends see the title when you do the workout.
export function routineFromFriend(w) {
  const { name, exercises: all } = routineFromWorkout(w), exercises = all.filter((e) => isBuiltIn(e.exId) && e.sets.length);
  if (!exercises.length) return null;
  const pairs = (tag) => exercises.filter((e) => e.superset === tag).length > 1;
  return { name, exercises: exercises.map(({ superset, ...e }) => (superset && pairs(superset) ? { ...e, superset } : e)) };
}
export { sameRoutine };
// "Leg day", or "Leg day 2" if you already have one.
export function freeName(name, routines) {
  const taken = new Set(routines.map((r) => r.name));
  for (let n = 1; ; n++) { const next = n === 1 ? name : `${name} ${n}`; if (!taken.has(next)) return next; }
}

// Puts a backup from your account on this phone. What the backup never has (measurements, photo) stays as it is here.
export function applyBackup({ routines, customExercises, profile }) {
  const { coach, ...settings } = profile, mine = state.profile;
  write({ ...state, routines, customExercises, profile: { ...mine, ...settings, ...(coach ? { coach: { ...coach, metrics: mine.coach?.metrics ?? mine.metrics ?? {} } } : {}) } });
}

// Everything from another copy on this phone goes into this one (an account you deleted). What's already here wins, and your
// old answers only fill in when this account has none yet. A clip shared from the old account isn't online anymore.
export function adopt(old) {
  const from = tidied({ ...empty, ...old, profile: { ...empty.profile, ...old.profile } }), add = (a, b) => [...a, ...b.filter((x) => x?.id && !a.some((y) => y.id === x.id))];
  const mine = state.profile, clean = (w) => (w.timelapse?.clip === "shared" ? { ...w, timelapse: { ...w.timelapse, clip: "ready", clipPath: null, clipUntil: null } } : w);
  write({ ...state, workouts: add(state.workouts, from.workouts.map(clean)).sort((x, y) => y.startedAt - x.startedAt), routines: add(state.routines, from.routines), customExercises: add(state.customExercises, from.customExercises),
    profile: { ...(mine.coach ? mine : { ...from.profile, name: mine.name || from.profile.name, username: mine.username, photo: mine.photo || from.profile.photo }), restDays: [...new Set([...(mine.restDays || []), ...(from.profile.restDays || [])])].sort() } });
}

// ---------- Custom exercises ----------
export function addCustomExercise({ name, muscle, target, equipment, kind }) {
  const ex = { id: "custom-" + newId(), name: name.trim(), muscle, target: target || "", secondary: [], compound: false, equipment, kind, custom: true };
  write({ ...state, customExercises: [...state.customExercises, ex] });
  return ex;
}


// ---------- Demo data (only with ?demo in the address) ----------
function demoState() {
  const day = 864e5;
  const now = Date.now();
  const mk = (daysAgo, title, list, mins, filmed = true) => {
    const startedAt = now - daysAgo * day - 3 * 3600e3;
    return {
      // Fixed ids, so the demo timelapses (drawn by demoFrames.js) stay matched to their workouts.
      id: "demo-" + daysAgo, title, routineId: null, startedAt, endedAt: startedAt + mins * 60e3, unit: "lb", notes: "",
      timelapse: filmed ? { chunks: 2, frames: 40, step: 0, bytes: 40 * 26e3 } : null,
      plannedSets: list.reduce((n, [, sets]) => n + sets.filter(([, , t]) => t !== "warmup").length, 0) + (daysAgo % 4 === 0 ? 2 : 0),
      exercises: timed(startedAt, daysAgo, list.map(([exId, sets]) => ({
        key: newId(), exId, notes: "", restSec: 90,
        sets: sets.map(([weight, reps, type = "normal"]) => ({ key: newId(), type, weight, reps, seconds: null, done: true })),
      }))),
    };
  };
  // Set times: rests near 2 minutes, shorter on some days, and the odd long phone break.
  const timed = (start, seed, exercises) => {
    let t = start + 4 * 60e3, r = seed * 9301 + 49297;
    const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    return exercises.map((ex, i) => ({
      ...ex,
      sets: ex.sets.map((s, j) => {
        const rest = j === 0 ? (i ? 150 : 0) : (seed % 3 === 1 ? 55 : 95) + rnd() * 70 + (rnd() < (seed % 5 === 0 ? 0.25 : 0.05) ? 420 : 0);
        t += (rest + 10 + (s.reps || 0) * 3) * 1000;
        return { ...s, doneAt: Math.round(t) };
      }),
    }));
  };
  const push = (b) => [
    ["bench-bb", [[95, 10, "warmup"], [155 + b, 8], [155 + b, 7], [155 + b, 6]]],
    ["incline-bench-db", [[50, 10], [50, 9], [50, 8]]],
    ["lateral-raise-db", [[20, 12], [20, 12], [20, 10]]],
    ["pushdown", [[50, 12], [50, 11], [50, 10]]],
  ];
  const legs = (b) => [
    ["squat-bb", [[135, 8, "warmup"], [205 + b, 6], [205 + b, 6], [205 + b, 5]]],
    ["rdl", [[155, 8], [155, 8], [155, 8]]],
    ["leg-ext", [[110, 12], [110, 12], [110, 10]]],
    ["calf-raise", [[140, 15], [140, 14]]],
  ];
  const pull = (b) => [
    ["deadlift", [[135, 5, "warmup"], [245 + b, 5], [245 + b, 5]]],
    ["lat-pulldown", [[120, 10], [120, 9], [120, 8]]],
    ["row-db", [[60, 10], [60, 10], [60, 9]]],
    ["curl-db", [[30, 10], [30, 10], [30, 8]]],
  ];
  const workouts = [
    mk(1, "Push day", push(10), 62), mk(3, "Leg day", legs(10), 71), mk(5, "Pull day", pull(10), 58),
    mk(8, "Push day", push(5), 60), mk(10, "Leg day", legs(5), 68, false), mk(12, "Pull day", pull(5), 55),
    mk(15, "Push day", push(0), 57, false), mk(17, "Leg day", legs(0), 66), mk(19, "Pull day", pull(0), 54),
    mk(23, "Push day", push(-5), 52, false), mk(26, "Leg day", legs(-5), 63, false), mk(29, "Pull day", pull(-5), 50, false),
  ];
  const routines = [
    { id: "r-push", name: "Push day", exercises: push(0).map(([exId, sets]) => ({ exId, sets: sets.map(([, , type = "normal"]) => ({ type })) })) },
    { id: "r-legs", name: "Leg day", exercises: legs(0).map(([exId, sets]) => ({ exId, sets: sets.map(([, , type = "normal"]) => ({ type })) })) },
    { id: "r-pull", name: "Pull day", exercises: pull(0).map(([exId, sets]) => ({ exId, sets: sets.map(([, , type = "normal"]) => ({ type })) })) },
  ];
  return { ...empty, profile: { ...empty.profile, name: "Alex", username: "alex.lifts", bio: "Chasing a two-plate bench. Mornings only.", gym: "Garage gym", since: "2023", color: "orange", restDays: [dateOf(now - 2 * day)], metrics: { units: "us", weight: "168", feet: "5", inches: "10", gender: "male" } }, workouts, routines };
}
export const IS_DEMO = DEMO;
