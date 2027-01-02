// Workouts that arrive from the internet (a friend's, or your own from another phone) are rebuilt field by field before
// the app uses them. Whatever someone puts in their own account, it can't crash or trick yours.
import { sameRoutine, untouchedSplit } from "./routines.js";
import { cleanType } from "./settypes.js";
import { findExercise } from "../data/exercises.js";
import { saneWorkout } from "./limits.js";
import { isUnnamed, nameFor } from "./names.js";
import { isDate } from "./stats.js";

const text = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v, min, max) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : null);
const list = (v, max) => (Array.isArray(v) ? v.slice(0, max).filter((x) => x && typeof x === "object") : []);
const ID = /^[A-Za-z0-9_.()'&,+-]{1,90}$/;

const cleanSet = (s, i) => ({
  key: text(s.key, 40) || "s" + i, type: cleanType(s.type),
  weight: num(s.weight, 0, 5000), reps: num(s.reps, 0, 10000), seconds: num(s.seconds, 0, 604800),
  ...(num(s.miles, 0, 1000) != null ? { miles: num(s.miles, 0, 1000) } : {}), ...(num(s.rpe, 1, 10) != null ? { rpe: num(s.rpe, 1, 10) } : {}),
  done: s.done === true, ...(num(s.doneAt, 0, 1e14) != null ? { doneAt: num(s.doneAt, 0, 1e14) } : {}),
});
const cleanExercise = (e, i) => ({
  key: text(e.key, 40) || "e" + i, exId: ID.test(e.exId || "") ? e.exId : "unknown", notes: "", restSec: num(e.restSec, 0, 3600) ?? 0,
  ...(e.timed === true ? { timed: true } : {}), ...(/^[A-H]$/.test(e.superset || "") ? { superset: e.superset } : {}), sets: list(e.sets, 100).map(cleanSet),
});

export function cleanWorkout(raw, id) {
  const w = raw && typeof raw === "object" ? raw : {}, startedAt = num(w.startedAt, 0, 1e14) ?? 0;
  const exercises = list(w.exercises, 100).map(cleanExercise), title = text(w.title, 80);
  return saneWorkout({
    id: text(id ?? w.id, 64), title: isUnnamed(title) ? nameFor(exercises, findExercise) : title, startedAt, endedAt: Math.max(startedAt, num(w.endedAt, 0, 1e14) ?? startedAt),
    unit: w.unit === "kg" ? "kg" : "lb", notes: "", routineId: text(w.routineId, 64) || null, ...(num(w.plannedSets, 0, 5000) != null ? { plannedSets: num(w.plannedSets, 0, 5000) } : {}),
    ...(w.timed === true ? { timed: true } : {}), ...(num(w.fixedMs, 6e4, 12 * 36e5) != null ? { fixedMs: num(w.fixedMs, 6e4, 12 * 36e5) } : {}), ...(num(w.editedAt, 1, 1e14) != null ? { editedAt: num(w.editedAt, 1, 1e14) } : {}), visibility: w.visibility === "private" ? "private" : "friends", timelapse: null, exercises,
  }, findExercise);
}

// What goes online: the numbers of the workout and nothing else. Notes, heart rate, photos and anything added to the
// app later stay on the phone unless they're put on this list on purpose.
export const forOnline = (w) => {
  const { timelapse, ...clean } = cleanWorkout(w); // eslint-disable-line no-unused-vars
  return { ...clean, timelapse: w.timelapse ? { video: !!w.timelapse.video, seconds: w.timelapse.seconds ?? null } : null };
};

// Profile pictures are small pictures saved as text. A web address in their place could be used to track who looks.
export const safePicture = (src) => (typeof src === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src) ? src : null);

// ---------- Your backup ----------
// Routines, exercises you made and training settings, saved so only you can read them (the backups table). Anything not on
// this list stays on the phone: birthday, height, weight, check-ins, heart rate, stretches, your photo.
const SETTINGS = ["unit", "weekGoal", "weekMinutes", "availableDays", "sessionMinutes", "aim", "aims", "build", "spots", "split", "favorite", "style", "styles", "gym", "since", "bio", "link", "color",
  "theme", "suggestRest", "restSec", "restByEx", "restAlerts", "restFlash", "dimSec", "dimPicture", "dimClock", "haptics", "sound", "keepAwake", "recordAlerts", "livePr", "prevFrom", "plates", "bar", "rpe",
  "stopwatch", "supersetScroll", "warmUp", "warmUpSets", "nudges", "trainingPromptSeen", "welcomed"];
const COACH = ["goal", "experience", "equipment", "gear", "pushups", "phase"];
// Only plain values survive: text, numbers, yes or no, and lists and groups of those.
function plain(v, depth = 0) {
  if (typeof v === "string") return v.slice(0, 400);
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "boolean" || v === null) return v;
  if (depth > 5 || typeof v !== "object") return undefined;
  if (Array.isArray(v)) return v.slice(0, 200).map((x) => plain(x, depth + 1)).filter((x) => x !== undefined);
  return Object.fromEntries(Object.entries(v).slice(0, 1000).filter(([k]) => k !== "__proto__").map(([k, x]) => [k.slice(0, 90), plain(x, depth + 1)]).filter(([, x]) => x !== undefined));
}
const only = (keys, from) => Object.fromEntries(keys.filter((k) => from[k] !== undefined).map((k) => [k, plain(from[k])]).filter(([, v]) => v !== undefined));
const cleanRoutine = (r, i) => ({
  id: text(r.id, 64) || "r" + i, name: text(r.name, 80) || "Routine", ...(typeof r.fromSplit === "string" ? { fromSplit: text(r.fromSplit, 2000) } : {}),
  ...(r.splitEdited === true && typeof r.fromSplit === "string" ? { splitEdited: true } : {}),
  exercises: list(r.exercises, 60).filter((x) => ID.test(x.exId || "")).map((x) => ({
    exId: x.exId, restSec: num(x.restSec, 0, 3600) ?? 90, ...(x.timed === true ? { timed: true } : {}), ...(/^[A-H]$/.test(x.superset || "") ? { superset: x.superset } : {}),
    sets: list(x.sets, 50).map((s) => ({ type: cleanType(s.type) })),
  })),
});
const cleanMade = (e) => ({ id: e.id, name: text(e.name, 60) || "Exercise", muscle: text(e.muscle, 20), target: text(e.target, 30), secondary: [], compound: false, equipment: text(e.equipment, 30), kind: ["weight", "reps", "time"].includes(e.kind) ? e.kind : "weight", custom: true });

const cleanDates = (x) => [...new Set(x.filter(isDate))].sort().slice(-1000);
export function cleanBackup(raw) {
  const b = raw && typeof raw === "object" ? raw : {}, p = b.profile && typeof b.profile === "object" ? b.profile : {};
  return {
    routines: list(b.routines, 200).map(cleanRoutine).filter((r) => r.exercises.length),
    customExercises: list(b.customExercises, 500).filter((e) => /^custom-[a-z0-9]{4,30}$/.test(e.id || "")).map(cleanMade),
    profile: { ...only(SETTINGS, p), ...(Array.isArray(p.restDays) ? { restDays: cleanDates(p.restDays) } : {}), ...(p.coach && typeof p.coach === "object" ? { coach: only(COACH, p.coach) } : {}) },
  };
}

// Two phones, or a new phone where you already answered the questions: everything you made is kept from both. For
// settings and the week Spotter wrote, this phone wins, unless it never had a plan of its own.
export function mergeBackups(here, there) {
  const [win, other] = here.profile.coach ? [here, there] : [there, here];
  const add = (a, b) => [...a, ...b.filter((x) => !a.some((y) => y.id === x.id))];
  // A saved edit beats an untouched generated day, including when the other
  // phone changed a setting and would otherwise win the merge.
  const edits = other.routines.filter(r => r.fromSplit && !untouchedSplit(r));
  const preferred = win.routines.filter(r => !untouchedSplit(r) || !edits.some(e => e.id === r.id || e.name === r.name));
  const same = r => preferred.some(x => x.name === r.name && sameRoutine(x, r));
  return {
    routines: add(preferred, other.routines.filter(r => !same(r) && !(untouchedSplit(r) && win.profile.split))),
    customExercises: add(win.customExercises, other.customExercises),
    profile: { ...other.profile, ...win.profile, ...(here.profile.restDays || there.profile.restDays ? { restDays: cleanDates([...(here.profile.restDays || []), ...(there.profile.restDays || [])]) } : {}), restByEx: { ...other.profile.restByEx, ...win.profile.restByEx } },
  };
}
