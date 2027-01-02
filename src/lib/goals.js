import { spotsIn } from "../data/spots.js";

// What you want to build. No numbers on purpose: goals steer the workouts Spotter suggests, they
// aren't something to hit. `regions` color the body picture, `families` match movements in stats.js.
export const BUILD = [
  { id: "chest", label: "Chest", regions: ["upperPec", "pec"], families: ["press"] },
  { id: "back", label: "Back", regions: ["lats", "midBack", "trapTop", "trapLow", "spine"], families: ["row"] },
  { id: "shoulders", label: "Shoulders", regions: ["anterior", "lateral", "rear"], families: ["shoulders"] },
  { id: "arms", label: "Arms", regions: ["biLong", "biShort", "brachialis", "triOuter", "triLong", "triInner"], families: ["curl", "arms"] },
  { id: "abs", label: "Abs", regions: ["abs", "oblique"], families: ["core", "hold"] },
  { id: "glutes", label: "Glutes", regions: ["gluteMax", "gluteSide"], families: ["bridge"] },
  { id: "legs", label: "Legs", regions: ["quadOuter", "quadMid", "quadInner", "hamOuter", "hamInner"], families: ["squat", "legs"] },
  { id: "calves", label: "Calves", regions: ["gastroc", "soleus"], families: ["calves"] },
];
// What you want out of training. Pick as many as you like. What each one changes:
//   strength, sport   fewer reps and an extra set on the big lifts, for adults past the beginner levels (focus.js, stats.js)
//   muscle            the standard plan: 8 to 12 reps, a third set when there's time
//   cardio, health    10 minutes of easy cardio after the weights (split.js)
//   health, habit     shorter workouts, unless you also want muscle or strength
export const AIMS = { muscle: "Build muscle", strength: "Get stronger", cardio: "Better cardio", sport: "Get better at sports", health: "Feel healthier", habit: "Stay consistent" };
export const aimsOf = (profile) => { const list = profile.aims?.length ? profile.aims : [profile.coach?.goal || profile.aim]; return [...new Set(list)].filter((id) => Object.hasOwn(AIMS, id || "")); };
// The one that sets reps and sets. Wanting both muscle and strength trains like strength: heavy big lifts, normal small ones.
export const mainAim = (aims = []) => (aims.some((x) => x === "strength" || x === "sport") ? "strength" : aims.includes("muscle") ? "muscle" : aims.length ? "habit" : undefined);
export const wantsCardio = (profile) => aimsOf(profile).some((x) => x === "cardio" || x === "health");

// The body picture: whole muscles, or only the parts you picked inside a muscle.
export const buildRegions = (ids = [], parts = []) => Object.fromEntries(BUILD.filter((b) => ids.includes(b.id)).flatMap((b) => {
  const spots = spotsIn([b.id], parts);
  return (spots.length ? spots.flatMap((s) => s.regions) : b.regions).map((r) => [r, 1]);
}));
export const buildFamilies = (ids = []) => new Set(BUILD.filter((b) => ids.includes(b.id)).flatMap((b) => b.families));

// Training phases. Most are about eating more or less, or lifting very heavy, which isn't for anyone still
// growing, so under 18 (or with no age) only the standard plan and the easier week show up. What each one changes is in focus.js (sets) and stats.js (targets).
export const PHASES = {
  base: "Standard", lean: "Lean bulk", bulk: "Bulk", cut: "Cut",
  recomp: "Recomp", maintain: "Maintain", strength: "Strength block", deload: "Deload week",
};
export const phasesFor = (age) => (age >= 18 ? PHASES : { base: PHASES.base, deload: PHASES.deload });
