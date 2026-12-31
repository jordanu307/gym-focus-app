// Workouts that arrive from the internet (a friend's, or your own from another phone) are rebuilt field by field before
// the app uses them. Whatever someone puts in their own account, it can't crash or trick yours.
const text = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v, min, max) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : null);
const list = (v, max) => (Array.isArray(v) ? v.slice(0, max).filter((x) => x && typeof x === "object") : []);
const ID = /^[A-Za-z0-9_.()'&,+-]{1,90}$/;

const cleanSet = (s, i) => ({
  key: text(s.key, 40) || "s" + i, type: ["normal", "warmup", "drop", "failure"].includes(s.type) ? s.type : "normal",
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
  return {
    id: text(id ?? w.id, 64), title: text(w.title, 80) || "Workout", startedAt, endedAt: Math.max(startedAt, num(w.endedAt, 0, 1e14) ?? startedAt),
    unit: w.unit === "kg" ? "kg" : "lb", notes: "", routineId: text(w.routineId, 64) || null, ...(num(w.plannedSets, 0, 5000) != null ? { plannedSets: num(w.plannedSets, 0, 5000) } : {}),
    ...(w.timed === true ? { timed: true } : {}), visibility: w.visibility === "private" ? "private" : "friends", timelapse: null, exercises: list(w.exercises, 100).map(cleanExercise),
  };
}

// What goes online: the numbers of the workout and nothing else. Notes, heart rate, photos and anything added to the
// app later stay on the phone unless they're put on this list on purpose.
export const forOnline = (w) => {
  const { timelapse, ...clean } = cleanWorkout(w); // eslint-disable-line no-unused-vars
  return { ...clean, timelapse: w.timelapse ? { video: !!w.timelapse.video, seconds: w.timelapse.seconds ?? null } : null };
};

// Profile pictures are small pictures saved as text. A web address in their place could be used to track who looks.
export const safePicture = (src) => (typeof src === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src) ? src : null);
