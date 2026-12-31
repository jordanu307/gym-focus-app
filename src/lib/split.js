// Writes a routine for each day of your split, with equipment you have.
import { focusPlan } from "./focus.js";
import { bestSplit, findSplit, weekDays } from "../data/splits.js";

export function splitRoutines(days, workouts, profile, check, find, areas, now = Date.now()) {
  const used = new Set();
  // A routine is for every week, so today's soreness or yesterday's workout shouldn't make it shorter.
  const older = workouts.filter((w) => w.endedAt < now - 3 * 864e5), calm = { ...check, sore: [], pain: false, feel: "", picks: [], routine: undefined, minutes: undefined };
  return days.map((day) => {
    const plan = focusPlan(day.muscles, older, profile, { ...calm, rotation: day.turn || 0, focus: day.muscles, spots: day.spots ?? profile.spots }, find, areas, now);
    const exercises = plan.exercises.map((x) => {
      // Two days that share a muscle get different exercises when there's another good one.
      const id = used.has(x.exId) ? x.alternatives.find((a) => !used.has(a) && find(a).target === find(x.exId).target) || x.exId : x.exId;
      used.add(id);
      return { exId: id, restSec: x.restSec, sets: x.sets };
    });
    return { name: day.name, exercises };
  });
}

// Everything you told Spotter, turned into a week of workouts. id: a split from the list, or "auto" to let Spotter pick.
export function makePlan(id, workouts, profile, check, find, areas, now = Date.now()) {
  const auto = !findSplit(id), split = findSplit(auto ? bestSplit(profile) : id), days = weekDays(split, profile);
  const made = splitRoutines(days, workouts, profile, check, find, areas, now), ok = (_, i) => made[i].exercises.length > 0;
  return { split: { id: split.id, ...(auto ? { auto } : {}), days: days.filter(ok) }, routines: made.filter(ok) };
}

// About how long a routine takes: a warm-up, a minute to set up each exercise, a minute a set, and the rests.
export const routineMinutes = (exercises) => Math.round(5 + exercises.reduce((n, x) => n + 60 + x.sets.length * 60 + (x.sets.length - 1) * Math.max(60, x.restSec || 0), 0) / 60);
