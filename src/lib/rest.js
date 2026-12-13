// Suggested rest between sets, per exercise. Based on:
//   ACSM position stand (2009): heavy, low-rep lifting wants about 3 to 5 minutes; muscle-building
//     work in the 6 to 12 rep range, 1 to 2 minutes.
//   Singer et al. (2024): resting under about 60 to 90 s costs some growth; beyond 90 s makes
//     little difference, so isolation work doesn't need long breaks.
// Big barbell lifts tire you most, so they get the most rest; small single-joint moves the least.
import { patternFor } from "../data/patterns.js";

const HEAVIEST = new Set(["squat", "frontsquat", "deadlift", "clean", "snatch"]);
const HEAVY = new Set(["bench", "incline", "ohp", "row", "rdl", "goodmorning", "legpress", "bridge", "hacksquat"]);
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
