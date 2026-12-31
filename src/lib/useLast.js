// What you did last time and what to aim for, for one exercise in the live workout.
// The sets table and the filming page both use this, so they always show the same numbers.
import { useMemo } from "react";
import { useStore } from "./store.js";
import { useCheck } from "../components/CheckIn.jsx";
import { convert, exerciseTarget, matchPrevious, previousSets } from "./stats.js";

export function useLast(ex, e, { unit, workouts, startedAt, routineId }) {
  const profile = useStore((s) => s.profile);
  const { check } = useCheck();
  const easy = check.feel === "much";
  const target = useMemo(() => profile.coach && !check.pain
    ? exerciseTarget(e, workouts, { ...profile, unit }, startedAt, easy) : null,
    [profile, workouts, e, unit, startedAt, easy, check.pain]);
  const prev = useMemo(() => previousSets(workouts, ex.exId, startedAt, ex.timed ? true : e.kind === "time" ? null : false, routineId), [workouts, ex.exId, startedAt, ex.timed, e.kind, routineId]);
  const prevFor = (i) => {
    const p = prev && matchPrevious(prev.sets, ex.sets, i);
    if (!p) return null;
    return { ...p, weight: p.weight != null ? convert(p.weight, prev.unit, unit) : null };
  };
  // Cardio logs miles, timed lifts log weight, and holds like planks only need the time.
  const extra = e.muscle === "cardio" || ex.sets.some((s) => s.miles > 0) ? "miles" : ex.timed || !["Bodyweight", "None"].includes(e.equipment) ? "weight" : null;
  return { target, prevFor, extra };
}
