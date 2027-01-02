// Your answers become a week of routines, saved on the phone. Used by sign-up, the split page and the settings.
import { getState, saveSplit } from "./store.js";
import { findExercise } from "../data/exercises.js";
import { stretches } from "../data/stretches.js";
import { freshCheckIn } from "./checkin.js";
import { makePlan, nameDays, splitRoutines } from "./split.js";

export const planFor = (id) => {
  const { workouts, profile, customExercises } = getState();
  return makePlan(id, workouts, profile, freshCheckIn(), (x) => findExercise(x, customExercises), stretches);
};
export function savePlan(id = "auto") {
  const { split, routines } = planFor(id);
  if (routines.length) saveSplit(split, routines);
}
// The days you picked yourself ("Let me pick"): a list of muscles for each one.
export function saveOwnPlan(list) {
  const { workouts, profile, customExercises } = getState(), days = nameDays(list.filter((m) => m.length));
  const made = splitRoutines(days, workouts, profile, freshCheckIn(), (x) => findExercise(x, customExercises), stretches), ok = (_, i) => made[i].exercises.length > 0;
  if (made.some((r) => r.exercises.length)) saveSplit({ id: "own", days: days.filter(ok) }, made.filter(ok)); else savePlan();
}
const sign = (list) => JSON.stringify(list.map((r) => [r.name, r.exercises.map((x) => [x.exId, x.sets.length])]));

// Changing your training answers (goal, level, equipment) always gives you workouts that fit them.
export function refreshPlan() {
  const { profile } = getState();
  if (!profile.split?.days?.length) return savePlan();
  const id = newPlan();
  if (id) savePlan(id);
}

// After you change your days, goal, level or equipment: the new week, if it's different from the one you have.
// A split you built yourself is yours, so it's left alone.
export function newPlan() {
  const { profile, routines } = getState();
  if (!profile.coach || !profile.split?.days?.length || profile.split.id === "own") return null;
  const id = profile.split.auto ? "auto" : profile.split.id, next = planFor(id);
  return next.routines.length && sign(next.routines) !== sign(routines.filter((r) => r.fromSplit)) ? id : null;
}
