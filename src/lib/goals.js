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
export const AIMS = { muscle: "Build muscle", strength: "Get stronger", habit: "Stay consistent" };

export const buildRegions = (ids = []) => Object.fromEntries(BUILD.filter((b) => ids.includes(b.id)).flatMap((b) => b.regions.map((r) => [r, 1])));
export const buildFamilies = (ids = []) => new Set(BUILD.filter((b) => ids.includes(b.id)).flatMap((b) => b.families));
