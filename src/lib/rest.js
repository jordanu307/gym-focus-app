// Suggested rest between sets. Each exercise has a starting point, and restAfter() adds to it when a set was hard. Based on:
//   ACSM position stand (2009): heavy, low-rep lifting wants about 3 to 5 minutes; muscle-building
//     work in the 6 to 12 rep range, 1 to 2 minutes.
//   Singer et al. (2024, PMID 39205815): resting under about 60 to 90 s costs some growth; beyond 90 s makes
//     little difference, so isolation work doesn't need long breaks.
//   Bench press with 2 minutes held up for two sets, then lost 8 to 29% on sets 3 to 5. With 3 minutes it held for
//     three sets (Ratamess 2007, PMID 17237951). So later sets of a big lift get more.
//   Sets to failure tire you more than stopping 1 to 3 reps early (Refalo 2023, PMC9908800). So those get more.
//   Exercises done late in a workout always get fewer reps, big or small (Simão, PMID 17313265). So the end gets a bit more.
// Big lifts tire you most, so they get the most rest; small single-joint moves the least. How much to add is a product
// choice: the studies say which way, not how many seconds.
import { patternFor } from "../data/patterns.js";
import { isMain } from "./settypes.js";

const HEAVIEST = new Set(["squat", "frontsquat", "deadlift", "clean", "snatch"]);
const HEAVY = new Set(["bench", "incline", "ohp", "row", "rdl", "goodmorning", "legpress", "bridge", "hacksquat"]);
// Presses with dumbbells and your own bodyweight on a bar are as tiring as the barbell versions.
const PRESS = new Set(["dbbench", "dbpress", "incline"]), BODY = new Set(["pullup", "dip"]);
const SMALL = new Set(["curl", "barcurl", "cablecurl", "raise", "lateral", "shrug", "calf", "seatedcalf", "pushdown", "kickback", "facepull", "reversefly", "uprow", "wrist"]);
const CORE = new Set(["crunch", "situp", "legraise", "twist", "rollout", "cablecrunch"]);

export const REST_TIERS = {
  heaviest: { sec: 180, why: "Heavy barbell lift: about 3 minutes lets you keep your strength set after set." },
  heavy: { sec: 150, why: "Big compound lift: 2 to 3 minutes keeps your reps up on every set." },
  compound: { sec: 120, why: "Compound move: about 2 minutes between sets." },
  isolation: { sec: 90, why: "Single-joint move: 90 seconds is enough; longer adds little." },
  small: { sec: 75, why: "Small muscle: about a minute and a quarter recovers it." },
  core: { sec: 45, why: "Core work recovers quickly: under a minute." },
  hold: { sec: 60, why: "Timed hold: about a minute between holds." },
  cardio: { sec: 0, why: "Cardio: no rest timer." },
};

export function restTier(e) {
  const p = patternFor(e);
  if (e.muscle === "cardio") return "cardio";
  if (p === "plank" || p === "hold") return "hold";
  if (CORE.has(p) || e.muscle === "core") return "core";
  if (HEAVIEST.has(p) && (e.equipment === "Barbell" || e.equipment === "Smith Machine")) return "heaviest";
  if ((HEAVY.has(p) || HEAVIEST.has(p)) && (e.equipment === "Barbell" || e.equipment === "Machine" || e.equipment === "Smith Machine")) return "heavy";
  if (PRESS.has(p) && e.equipment === "Dumbbell" || BODY.has(p) && e.compound) return "heavy";
  if (SMALL.has(p)) return "small";
  if (e.compound) return "compound";
  return "isolation";
}

export const recommendedRest = (e) => REST_TIERS[restTier(e)].sec;
export const restReason = (e) => REST_TIERS[restTier(e)].why;

// What the timer starts at: the time you last picked for this exercise, else the suggestion
// (or your fixed default if you turned suggestions off).
export function restFor(e, profile) {
  const mine = profile.restByEx?.[e.id];
  if (mine != null) return mine;
  return profile.suggestRest === false ? profile.restSec : recommendedRest(e);
}

// Is the rest for this exercise Spotter's to decide, or did you pick one yourself?
export const autoRest = (exId, profile) => profile.suggestRest !== false && profile.restByEx?.[exId] == null;

// How long to rest after the set you just did. exercises: the workout so far, with that set ticked.
// A time you picked yourself is used as it is. Never more than half again the usual rest, so workouts stay quick.
export function restAfter({ exercises, ex, set, profile, find }) {
  const at = ex.sets.findIndex((s) => s.key === set.key), next = ex.sets.slice(at + 1).find((s) => !s.done);
  if (!ex.superset && next?.type === "drop") return 0;
  if (!ex.superset && next?.type === "restpause") return 15;
  const auto = autoRest(ex.exId, profile), mates = ex.superset ? exercises.filter((x) => x.superset === ex.superset) : [ex];
  if (!auto) return ex.restSec;
  const base = Math.max(...mates.map((x) => recommendedRest(find(x.exId)))), tier = restTier(find(ex.exId));
  if (!base || tier === "cardio") return base;
  if (set.type === "warmup") return Math.min(base, 60);
  if (tier === "hold" || tier === "core") return base;
  const big = base >= 120, work = ex.sets.slice(0, at + 1).filter((s) => s.done && s.type !== "warmup");
  const before = work.slice(0, -1).findLast((s) => isMain(s.type));
  const fell = before && isMain(set.type) && (set.weight || 0) >= (before.weight || 0) && set.reps <= before.reps - 2;
  let more = 0;
  if (set.type === "failure" || set.rpe >= 9.5 || fell) more += big ? 30 : 15;
  if (big && !fell && set.weight > 0 && set.reps > 0 && set.reps <= 5) more += 30; // heavy on purpose, not a set that fell apart
  if (big && work.length >= 3) more += 15;
  const total = exercises.reduce((n, x) => n + x.sets.filter((s) => s.done && s.type !== "warmup").length, 0);
  if (total >= 18) more += big ? 30 : 15; else if (big && total >= 12) more += 15;
  return Math.min(base + more, Math.round((base * 1.5) / 15) * 15, 300);
}
