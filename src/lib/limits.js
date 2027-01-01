// The most Spotter will log: a bit above the heaviest anyone has ever lifted, so a slip of the thumb (2250 for 225)
// can't wreck your records or the leaderboard, and a real lift always fits.
const LEGS = ["Quads", "Glutes", "Hamstrings", "Calves", "Adductors", "Abductors"];
const BACK = ["Lower back", "Upper back", "Lats", "Traps"];
const GEAR = { Dumbbell: 250, Kettlebell: 250, Cable: 600, "EZ bar": 400, Band: 400, "Medicine ball": 200, "Exercise ball": 400, Bodyweight: 500 }; // in pounds, one dumbbell
const BAR = { Chest: 900, Triceps: 800, Shoulders: 650, Biceps: 400, Forearms: 800, Abs: 600, Neck: 250 };
const WORKOUT = 200000, CLOCK = 12 * 3600, MILES = 150;

const inUnit = (lb, unit) => (unit === "kg" ? Math.round(lb / 2.20462 / 5) * 5 : lb);
export function maxWeight(e, unit = "lb") {
  const legs = LEGS.includes(e.target);
  return inUnit(GEAR[e.equipment] ?? (e.equipment === "Machine" ? (legs ? 2500 : 900) : legs || BACK.includes(e.target) ? 1400 : BAR[e.target] ?? 1400), unit);
}
export const maxReps = (e) => (e.kind === "reps" || !e.equipment || e.equipment === "Bodyweight" ? 500 : 100);
export const maxSeconds = () => CLOCK;
export const maxMiles = () => MILES;
export const maxVolume = (unit = "lb") => inUnit(WORKOUT, unit);

// Each number can be fine and the set still impossible, like 700 for 100 reps. Epley's formula gives the one rep max a
// set would mean; anything well past the limit gets sent back.
export function impossible(e, { weight, reps }, unit) {
  const most = maxWeight(e, unit);
  return weight > most || reps > maxReps(e) || (weight > 0 && reps > 1 && weight * (1 + reps / 30) > most * 1.25);
}

// Numbers that got in before there were limits, or came from someone else's phone, count as the limit at most.
export function sane(set, e, unit) {
  const s = { ...set };
  if (s.weight != null) s.weight = Math.min(s.weight, maxWeight(e, unit));
  if (s.reps != null) s.reps = Math.min(s.reps, maxReps(e));
  if (s.seconds != null) s.seconds = Math.min(s.seconds, CLOCK);
  if (s.miles != null) s.miles = Math.min(s.miles, MILES);
  if (s.weight > 0 && s.reps > 1 && impossible(e, s, unit)) s.reps = Math.max(1, Math.floor(30 * ((maxWeight(e, unit) * 1.25) / s.weight - 1)));
  return s;
}
export function saneWorkout(w, find) {
  let changed = false;
  const exercises = (w.exercises || []).map((x) => { const e = find(x.exId); return { ...x, sets: (x.sets || []).map((s) => { const t = sane(s, e, w.unit); if (t.weight !== s.weight || t.reps !== s.reps || t.seconds !== s.seconds || t.miles !== s.miles) { changed = true; return t; } return s; }) }; });
  return changed ? { ...w, exercises } : w;
}
