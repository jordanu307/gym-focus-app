// Badges: earned by showing up, not by lifting heavier. Each one has steps, and the badge shows the
// highest step you've reached plus the next one.
import { MUSCLES } from "../data/exercises.js";
import { allRecords, isWork, shiftDays, weekStart } from "./stats.js";

export function longestStreak(workouts) {
  const weeks = [...new Set(workouts.map((w) => weekStart(w.startedAt)))].sort((a, b) => a - b);
  let best = 0, run = 0;
  weeks.forEach((wk, i) => { run = i && weeks[i - 1] === weekStart(shiftDays(wk, -7)) ? run + 1 : 1; best = Math.max(best, run); });
  return best;
}

// Weeks in which every muscle group got at least one working set.
export function balancedWeeks(workouts, find) {
  const need = MUSCLES.filter((m) => m.id !== "cardio").map((m) => m.id), weeks = {};
  for (const w of workouts) for (const ex of w.exercises) if (ex.sets.some(isWork)) (weeks[weekStart(w.startedAt)] ??= new Set()).add(find(ex.exId).muscle);
  return Object.values(weeks).filter((set) => need.every((id) => set.has(id))).length;
}

const hours = (w) => new Date(w.startedAt).getHours();
const DEFS = [
  { id: "workouts", name: "Regular", art: "dumbbell", color: "violet", steps: [1, 10, 25, 50, 100, 250, 500], text: (n) => (n === 1 ? "Log your first workout" : `Log ${n} workouts`), count: (s) => s.workouts.length },
  { id: "streak", name: "On fire", art: "flame", color: "orange", steps: [2, 4, 8, 12, 26, 52], text: (n) => `Train ${n} weeks in a row`, count: (s) => longestStreak(s.workouts) },
  { id: "records", name: "Record breaker", art: "medal", color: "yellow", steps: [1, 10, 25, 50, 100], text: (n) => (n === 1 ? "Set a personal record" : `Set ${n} personal records`), count: (s) => new Set(allRecords(s.workouts).map((r) => r.w.id + r.exId)).size },
  { id: "balance", name: "Balanced", art: "body", color: "teal", steps: [1, 4, 12, 26], text: (n) => (n === 1 ? "Train your whole body in one week" : `Train your whole body in ${n} weeks`), count: (s) => balancedWeeks(s.workouts, s.find) },
  { id: "film", name: "Director", art: "camera", color: "pink", steps: [1, 10, 25, 50, 100], text: (n) => (n === 1 ? "Film a workout" : `Film ${n} workouts`), count: (s) => s.workouts.filter((w) => w.timelapse?.frames > 0).length },
  { id: "variety", name: "Explorer", art: "target", color: "blue", steps: [10, 25, 50, 100], text: (n) => `Try ${n} different exercises`, count: (s) => new Set(s.workouts.flatMap((w) => w.exercises.map((e) => e.exId))).size },
  { id: "stretch", name: "Loose", art: "stretch", color: "green", steps: [1, 5, 15, 30, 60], text: (n) => (n === 1 ? "Finish a stretch routine" : `Stretch on ${n} days`), count: (s) => (s.profile.stretchDays || []).length },
  { id: "early", name: "Early bird", art: "sun", color: "yellow", steps: [1, 10, 25, 50], text: (n) => (n === 1 ? "Train before 9 in the morning" : `Train before 9 am ${n} times`), count: (s) => s.workouts.filter((w) => hours(w) >= 4 && hours(w) < 9).length },
  { id: "night", name: "Night owl", art: "moon", color: "navy", steps: [1, 10, 25, 50], text: (n) => (n === 1 ? "Train after 8 at night" : `Train after 8 pm ${n} times`), count: (s) => s.workouts.filter((w) => hours(w) >= 20).length },
];

// [{ id, name, art, color, count, level, of, earned, next, text }], earned ones first.
export function badges(workouts, profile, find) {
  const data = { workouts, profile, find };
  return DEFS.map(({ steps, text, count: value, ...d }) => {
    const count = value(data), level = steps.filter((n) => count >= n).length, next = steps[level] ?? null;
    return { ...d, count, level, of: steps.length, earned: level > 0, next, at: steps[level - 1] ?? 0, text: text(next ?? steps[steps.length - 1]) };
  }).sort((a, b) => b.earned - a.earned || b.level / b.of - a.level / a.of);
}
