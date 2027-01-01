// A name for a workout nobody named, from what was done: "Chest and triceps", "Leg day", "Full body".
import { isWork } from "./stats.js";

const PLAIN = /^((morning|afternoon|evening) )?workout$/i;
export const isUnnamed = (title) => !title?.trim() || PLAIN.test(title.trim());

const ALONE = { chest: "Chest day", back: "Back day", shoulders: "Shoulder day", legs: "Leg day", core: "Core workout", arms: "Arm day", biceps: "Biceps", triceps: "Triceps" };
const join = (a, b) => `${a[0].toUpperCase()}${a.slice(1)} and ${b}`;

export function nameFor(exercises, find) {
  const sets = {}, moves = new Map();
  for (const x of exercises) {
    const n = x.sets.filter((s) => s.done === undefined ? s.type !== "warmup" : isWork(s)).length, e = find(x.exId);
    if (!n || e.name === "Unknown exercise") continue;
    moves.set(e.id, e);
    const part = e.muscle === "arms" && ["Biceps", "Triceps"].includes(e.target) ? e.target.toLowerCase() : e.muscle;
    sets[part] = (sets[part] || 0) + n;
  }
  const { cardio = 0, ...lifts } = sets, all = Object.values(lifts).reduce((a, b) => a + b, 0);
  if (!all && !cardio) return "Workout";
  if (moves.size === 1) return [...moves.values()][0].name;
  if (!all) return "Cardio";
  if (lifts.biceps && lifts.triceps) { lifts.arms = (lifts.arms || 0) + lifts.biceps + lifts.triceps; delete lifts.biceps; delete lifts.triceps; }
  // Only what the workout was really about: at least a sixth of the sets.
  const main = Object.keys(lifts).filter((m) => lifts[m] >= all / 6).sort((a, b) => lifts[b] - lifts[a]);
  const upper = main.filter((m) => m !== "legs" && m !== "core");
  if (main.includes("legs") && upper.length > 1) return "Full body";
  if (upper.length > 2) return main.every((m) => ["chest", "shoulders", "triceps", "core"].includes(m)) ? "Push day" : main.every((m) => ["back", "biceps", "shoulders", "core"].includes(m)) ? "Pull day" : "Upper body";
  const two = main.length > 2 ? main.filter((m) => m !== "core") : main;
  return two.length === 1 ? ALONE[two[0]] : join(two[0], two[1]);
}
