// A split is how you share your muscles between training days. "Pick for me" is Spotter's own choice (autoFocus in
// focus.js). Pick another one and Today's workout follows it, and Spotter can write a routine for each day.
// spots: which part of a muscle a day is about, like triceps on push day.
const d = (name, muscles, spots) => ({ name, muscles: muscles.split(" "), ...(spots ? { spots: spots.split(" ") } : {}) });
const TRICEPS = "tricepsLong tricepsSide", BICEPS = "bicepsLong bicepsShort brachialis";
export const SPLITS = [
  { id: "full", name: "Full body", days: [d("Full body A", "chest back legs abs"), d("Full body B", "shoulders back glutes arms")] },
  { id: "upper", name: "Upper and lower", days: [d("Upper body", "chest back shoulders arms"), d("Lower body", "legs glutes calves abs")] },
  { id: "ppl", name: "Push, pull, legs", days: [d("Push day", "chest shoulders arms", TRICEPS), d("Pull day", "back arms", BICEPS), d("Leg day", "legs glutes calves")] },
  { id: "pairs", name: "Two muscles a day", days: [d("Chest and back", "chest back"), d("Shoulders and arms", "shoulders arms"), d("Legs and glutes", "legs glutes")] },
  { id: "one", name: "One muscle a day", days: [d("Chest day", "chest"), d("Back day", "back"), d("Leg day", "legs glutes calves"), d("Shoulder day", "shoulders"), d("Arm day", "arms")] },
];
export const findSplit = (id) => SPLITS.find((s) => s.id === id);

// The days you train, with your own changes. Empty means "Pick for me".
export const splitDays = (profile) => (profile.split?.days || []).filter((x) => x.muscles.length);
export const splitName = (profile) => (!splitDays(profile).length ? "Pick for me" : findSplit(profile.split.id)?.name || "My own split");

// Which day is next: the one after the day your latest workout looks most like.
export function nextDay(days, trained) {
  if (!trained.length) return 0;
  const alike = days.map((x) => x.muscles.filter((m) => trained.includes(m)).length / new Set([...x.muscles, ...trained]).size);
  const best = Math.max(...alike);
  return best ? (alike.indexOf(best) + 1) % days.length : 0;
}
