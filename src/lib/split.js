// Writes a routine for each day of your split, with equipment you have.
import { focusName, focusPlan } from "./focus.js";
import { bestSplit, findSplit, weekDays } from "../data/splits.js";
import { wantsCardio } from "./goals.js";

// Easy cardio at the end, for anyone whose goal is cardio or health. Ten minutes: weekly guidelines ask for 150 easy minutes, and
// this is a start that still fits. A gym takes turns between machines; anywhere else it's jumping jacks, which need nothing.
const CARDIO = ["treadmill", "bike", "rower"], ANYWHERE = "fx-jumping_jacks", CARDIO_MIN = 10;
// Under 20 minutes there's no room for it after the lifting.
const withCardio = (profile) => wantsCardio(profile) && (profile.sessionMinutes ?? 45) >= 20;
const finisher = (profile, i) => (!withCardio(profile) ? null : profile.coach?.equipment === "gym" && !profile.coach.gear ? CARDIO[i % CARDIO.length] : ANYWHERE);

export function splitRoutines(days, workouts, profile, check, find, areas, now = Date.now()) {
  const used = new Set();
  // A routine is for every week, so today's soreness or yesterday's workout shouldn't make it shorter.
  const older = workouts.filter((w) => w.endedAt < now - 3 * 864e5), calm = { ...check, sore: [], pain: false, feel: "", picks: [], order: undefined, routine: undefined, minutes: undefined };
  const lifting = withCardio(profile) ? { ...profile, sessionMinutes: Math.max(10, (profile.sessionMinutes ?? 45) - CARDIO_MIN - 2) } : profile;
  return days.map((day, i) => {
    const plan = focusPlan(day.muscles, older, lifting, { ...calm, rotation: day.turn || 0, focus: day.muscles, spots: day.spots ?? profile.spots }, find, areas, now);
    const exercises = plan.exercises.map((x) => {
      // Two days that share a movement get another exercise that's just as good, if there is one. Repeating a good lift is fine.
      const id = used.has(x.exId) ? x.twins.find((a) => !used.has(a)) || x.exId : x.exId;
      used.add(id);
      return { exId: id, restSec: x.restSec, sets: x.sets };
    });
    const end = finisher(profile, i);
    if (end && exercises.length) exercises.push({ exId: end, restSec: 0, sets: [{ type: "normal" }] });
    return { name: day.name, exercises };
  });
}

// Everything you told Spotter, turned into a week of workouts. id: a split from the list, or "auto" to let Spotter pick.
export function makePlan(id, workouts, profile, check, find, areas, now = Date.now()) {
  const auto = !findSplit(id), split = findSplit(auto ? bestSplit(profile) : id), days = weekDays(split, profile);
  const made = splitRoutines(days, workouts, profile, check, find, areas, now), ok = (_, i) => made[i].exercises.length > 0;
  return { split: { id: split.id, ...(auto ? { auto } : {}), days: days.filter(ok) }, routines: made.filter(ok) };
}

// Names for days you put together yourself: "Chest and back", "Leg day". A long mix is just "Day 3", and two the same are A and B,
// with different exercises when there are other good ones.
export function nameDays(list) {
  const names = list.map((muscles, i) => { const name = muscles.length ? focusName(muscles) : ""; return !name || name.split(/,| and /).length > 3 ? `Day ${i + 1}` : name; });
  return list.map((muscles, i) => {
    const same = names.filter((x) => x === names[i]).length > 1, turn = names.slice(0, i).filter((x) => x === names[i]).length;
    return { name: names[i] + (same ? " " + "ABCDEFG"[turn] : ""), muscles, ...(same ? { turn } : {}) };
  });
}

// The workout lengths you can pick. The last one means two hours or more.
export const LENGTHS = [10, 20, 30, 45, 60, 75, 90, 120];
export const lengthLabel = (n) => (n >= 120 ? "120+ min" : n + " min");

const warmUpTime = (exercises) => { const sets = exercises.reduce((n, x) => n + x.sets.length, 0); return sets <= 3 ? 3 : sets <= 6 ? 4 : 5; };
// About how long a routine takes: a warm-up (a short one for a few sets), a minute to set up each exercise, a minute a set, and the rests.
export const routineMinutes = (exercises) => Math.round(warmUpTime(exercises) + exercises.reduce((n, x) => n + 60 + x.sets.length * 60 * (x.exId === ANYWHERE || CARDIO.includes(x.exId) ? CARDIO_MIN : 1) + (x.sets.length - 1) * Math.max(60, x.restSec || 0), 0) / 60);
