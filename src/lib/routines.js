// Compare what starting the routine will load. Labels, IDs and the original
// lifter's weight/reps don't matter. Superset letters only identify groupings.
export function sameRoutine(a, b) {
  const shape = r => {
    const groups = new Map();
    return r.exercises.map(e => {
      if (e.superset && !groups.has(e.superset)) groups.set(e.superset, groups.size);
      return [e.exId, e.restSec ?? null, !!e.timed, groups.get(e.superset), e.sets?.map(s => s.type || "normal")];
    });
  };
  return JSON.stringify(shape(a)) === JSON.stringify(shape(b));
}

// Older versions recorded only the generated exercise IDs in fromSplit.
// Keep recognizing edits to those lists as well as newer set and name edits.
export const untouchedSplit = r =>
  !!r.fromSplit && !r.splitEdited && r.exercises.map(e => e.exId).join() === r.fromSplit;
