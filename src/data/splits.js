// A split is how you share your muscles between training days. Spotter writes a routine for each day of it and Today's
// workout follows it. "Pick for me" is bestSplit below. Someone with no split yet gets autoFocus in focus.js.
import { INTERMEDIATE, levelOf } from "./levels.js";
import { groupOf } from "./groups.js";

// spots: which part of a muscle a day is about, like triceps on push day. turn: the A, B or C version of the day (data/moves.js).
const d = (name, muscles, spots, turn) => ({ name, muscles: muscles.split(" "), ...(spots ? { spots: spots.split(" ") } : {}), ...(turn ? { turn } : {}) });
const EVERYTHING = "legs chest back shoulders arms glutes abs"; // every big muscle, two or three times a week
const TRICEPS = "tricepsLong tricepsSide", BICEPS = "bicepsLong bicepsShort brachialis";
export const SPLITS = [
  { id: "full", name: "Full body", days: [d("Full body A", EVERYTHING), d("Full body B", EVERYTHING, "", 1)] },
  { id: "upper", name: "Upper and lower", days: [d("Upper body", "chest back shoulders arms"), d("Lower body", "legs glutes calves abs")] },
  { id: "ppl", name: "Push, pull, legs", days: [d("Push day", "chest shoulders arms", TRICEPS), d("Pull day", "back arms", BICEPS), d("Leg day", "legs glutes calves")] },
  { id: "pairs", name: "Two muscles a day", days: [d("Chest and back", "chest back"), d("Shoulders and arms", "shoulders arms"), d("Legs and glutes", "legs glutes")] },
  { id: "one", name: "One muscle a day", days: [d("Chest day", "chest"), d("Back day", "back"), d("Leg day", "legs glutes calves"), d("Shoulder day", "shoulders"), d("Arm day", "arms")] },
];
const FULL_C = d("Full body C", EVERYTHING, "", 2);
export const findSplit = (id) => SPLITS.find((s) => s.id === id);

// The days you train, with your own changes. Empty means "Pick for me".
export const splitDays = (profile) => (profile.split?.days || []).filter((x) => x.muscles.length);
export const splitName = (profile) => (!splitDays(profile).length ? "Pick for me" : findSplit(profile.split.id)?.name || "My own split");

// "Pick for me". Training a muscle twice a week beat once a week in a review by Schoenfeld and others (2016), so few days
// means the whole body each time, and more days means sharing the muscles out.
export function bestSplit(profile) {
  const days = profile.weekGoal || 3, coach = profile.coach || {};
  // Without equipment an upper body day is only push-ups, so the whole body every time works better.
  if (days <= 3 || coach.equipment === "home") return "full";
  if (days === 4) return "upper";
  return days >= 6 || levelOf(coach) >= INTERMEDIATE ? "ppl" : "upper";
}

// The days of a split for your week. Four days of upper and lower are Upper A, Lower A, Upper B and Lower B, with
// different exercises. A muscle you want to build that the split leaves out joins the day it fits best.
export function weekDays(split, profile) {
  const goal = profile.weekGoal || 3, base = split.id === "full" && goal >= 3 ? [...split.days, FULL_C] : split.days;
  const copies = split.id === "full" ? 1 : Math.min(3, Math.max(1, Math.floor(goal / base.length)));
  const days = Array.from({ length: copies }, (_, turn) => base.map((x) => ({ ...x, muscles: [...x.muscles], ...(copies > 1 ? { name: x.name.replace(/ (day|body)$/, "") + " " + "ABC"[turn], turn } : {}) }))).flat();
  for (const m of profile.build || []) if (!days.some((x) => x.muscles.includes(m))) {
    const legs = days.filter((x) => x.muscles.includes("legs"));
    (legs.length ? legs : days.slice(-1)).forEach((x) => x.muscles.push(m));
  }
  return days;
}

// Which day is next: the one after the day your latest workout looks most like.
export function nextDay(days, trained) {
  if (!trained.length) return 0;
  const alike = days.map((x) => x.muscles.filter((m) => trained.includes(m)).length / new Set([...x.muscles, ...trained]).size);
  const best = Math.max(...alike);
  return best ? (alike.indexOf(best) + 1) % days.length : 0;
}

// Which day of your split comes next. A workout named after a day counts as that day; otherwise the muscles decide.
export function nextUp(days, workouts, find, now = Date.now()) {
  const past = workouts.filter((w) => w.endedAt <= now).sort((a, b) => b.endedAt - a.endedAt);
  const trained = (w) => [...new Set(w.exercises.filter((x) => x.sets.some((s) => s.done && s.type !== "warmup")).map((x) => groupOf(find(x.exId))))];
  for (const w of past.slice(0, 10)) {
    const same = days.findIndex((x) => x.name === w.title);
    if (same >= 0) return (same + 1) % days.length;
    const did = trained(w);
    if (did.length && days.some((x) => x.muscles.filter((m) => did.includes(m)).length / new Set([...x.muscles, ...did]).size >= .5)) return nextDay(days, did);
  }
  return past.length ? nextDay(days, trained(past[0])) : 0;
}
