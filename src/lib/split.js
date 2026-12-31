// Writes a routine for each day of your split, with equipment you have.
import { focusPlan } from "./focus.js";

export function splitRoutines(days, workouts, profile, check, find, areas, now = Date.now()) {
  const used = new Set();
  // A routine is for every week, so today's soreness or yesterday's workout shouldn't make it shorter.
  const older = workouts.filter((w) => w.endedAt < now - 3 * 864e5), calm = { ...check, sore: [], pain: false, feel: "", picks: [], rotation: 0, minutes: undefined };
  return days.map((day) => {
    const plan = focusPlan(day.muscles, older, profile, { ...calm, focus: day.muscles, spots: day.spots ?? profile.spots }, find, areas, now);
    const exercises = plan.exercises.map((x) => {
      // Two days that share a muscle get different exercises when there's another good one.
      const id = used.has(x.exId) ? x.alternatives.find((a) => !used.has(a) && find(a).target === find(x.exId).target) || x.exId : x.exId;
      used.add(id);
      return { exId: id, restSec: x.restSec, sets: x.sets };
    });
    return { name: day.name, exercises };
  });
}
