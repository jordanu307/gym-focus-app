// Warm-ups: easy moves that keep you moving before you lift. Cues are Spotter's own words. A few minutes of
// easy movement, then a lighter first set, is the usual advice (Mayo Clinic, ACE).
import { findExercise } from "./exercises.js";
import { basicRig } from "../form/registry.js";
import { stretchRig } from "./stretchRigs.js";

const w = (name, seconds, cue, more = {}) => ({ name, seconds, cue, both: true, ...more });
export const WARMUPS = {
  march: w("March in place", 30, "Lift your knees and swing your arms. Speed up a little as you go.", { glow: ["Quads"], view: [34, 8], loop: 1350 }),
  jacks: w("Jumping jacks", 30, "Jump your feet out as your arms go up. Land softly.", { exId: "fx-jumping_jacks" }),
  armcircles: w("Arm circles", 30, "Hold your arms out and draw circles. Switch direction halfway.", { glow: ["Shoulders"], view: [38, 8], loop: 2100 }),
  torsotwist: w("Standing twists", 30, "Keep your feet planted and turn your chest side to side.", { glow: ["Obliques"], view: [14, 10], loop: 2600 }),
  cat: w("Cat stretch", 30, "On your hands and knees, round your back, then lower it. Move slowly.", { stretch: "cat" }),
  legswing: w("Leg swings", 20, "Hold a wall. Swing one leg forward and back, a bit higher each time.", { glow: ["Hamstrings"], view: [70, 7], loop: 1900, both: false }),
  hipcircle: w("Hip circles", 30, "Hands on your hips. Draw big slow circles. Switch direction halfway.", { glow: ["Glutes"], view: [30, 9], loop: 2800 }),
  squats: w("Easy squats", 30, "Sit down as low as feels good and stand back up. No weight.", { exId: "fx-bodyweight_squat" }),
};
for (const id in WARMUPS) Object.assign(WARMUPS[id], { id, picture: WARMUPS[id].exId || "warm-" + id });

const UPPER = ["chest", "back", "shoulders", "arms"], LOWER = ["legs", "glutes", "calves"];
// Four moves for the muscles you're about to train.
export function warmUpFor(muscles) {
  const upper = muscles.some((m) => UPPER.includes(m)), lower = muscles.some((m) => LOWER.includes(m));
  if (upper && lower) return ["march", "armcircles", "legswing", "squats"];
  if (lower) return ["march", "hipcircle", "legswing", "squats"];
  if (upper) return ["march", "armcircles", "torsotwist", "cat"];
  return ["march", "torsotwist", "hipcircle", "cat"];
}
// For any list of exercises. Cardio and an empty workout don't need one.
export function warmUpForExercises(exercises, find) {
  const muscles = [...new Set(exercises.map((x) => find(x.exId).muscle))].filter((m) => m !== "cardio" && m !== "other");
  return muscles.length ? warmUpFor(muscles) : [];
}
export const warmUpSteps = (ids) => ids.map((id) => WARMUPS[id]).filter(Boolean).flatMap((m) => (m.both ? ["Both sides"] : ["Left", "Right"]).map((side) => ({ ...m, side })));
export const warmUpSeconds = (ids) => warmUpSteps(ids).reduce((n, x) => n + x.seconds, 0);

export function warmUpRig(id, side) {
  const m = WARMUPS[id];
  if (m.exId) return basicRig(findExercise(m.exId));
  if (m.stretch) return stretchRig(m.stretch);
  const direction = side === "Right" ? -1 : 1, [angle, pitch] = m.view;
  return { id: "warm-" + id + direction, name: m.name, move: id, motion: "warmup", target: "", glow: m.glow, both: m.both, angle: angle * direction, pitch, direction, duration: m.loop, has: () => false };
}
