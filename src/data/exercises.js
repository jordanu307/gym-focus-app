// Exercise library: a hand-picked list of the most common lifts (stable ids that saved workouts use),
// plus about 700 more imported from free-exercise-db (see scripts/import-exercises.mjs).
// kind: "weight" (weight × reps), "reps" (bodyweight reps), "time" (seconds).
// muscle is the group used for colors, charts and grading; target is the specific muscle.
import { LIBRARY } from "./library.js";

export const MUSCLES = [
  { id: "chest", name: "Chest", targets: ["Chest"] },
  { id: "back", name: "Back", targets: ["Lats", "Upper back", "Lower back", "Traps"] },
  { id: "shoulders", name: "Shoulders", targets: ["Shoulders", "Neck"] },
  { id: "arms", name: "Arms", targets: ["Biceps", "Triceps", "Forearms"] },
  { id: "legs", name: "Legs", targets: ["Quads", "Hamstrings", "Glutes", "Calves", "Adductors", "Abductors"] },
  { id: "core", name: "Core", targets: ["Abs"] },
  { id: "cardio", name: "Cardio", targets: ["Cardio"] },
];

// [id, name, muscle, equipment, kind, target, secondary groups, compound]
const C = [
  ["bench-bb", "Bench Press", "chest", "Barbell", "weight", "Chest", "arms shoulders", 1],
  ["incline-bench-bb", "Incline Bench Press", "chest", "Barbell", "weight", "Chest", "arms shoulders", 1],
  ["bench-db", "Bench Press", "chest", "Dumbbell", "weight", "Chest", "arms shoulders", 1],
  ["incline-bench-db", "Incline Bench Press", "chest", "Dumbbell", "weight", "Chest", "arms shoulders", 1],
  ["fly-db", "Chest Fly", "chest", "Dumbbell", "weight", "Chest", "shoulders", 0],
  ["chest-press-m", "Chest Press", "chest", "Machine", "weight", "Chest", "arms shoulders", 1],
  ["pec-deck", "Pec Deck", "chest", "Machine", "weight", "Chest", "shoulders", 0],
  ["cable-fly", "Chest Fly", "chest", "Cable", "weight", "Chest", "shoulders", 0],
  ["push-up", "Push-Up", "chest", "Bodyweight", "reps", "Chest", "arms shoulders", 1],
  ["chest-dip", "Chest Dip", "chest", "Bodyweight", "reps", "Chest", "arms shoulders", 1],
  ["deadlift", "Deadlift", "back", "Barbell", "weight", "Lower back", "legs", 1],
  ["row-bb", "Bent Over Row", "back", "Barbell", "weight", "Upper back", "arms", 1],
  ["row-db", "One Arm Row", "back", "Dumbbell", "weight", "Lats", "arms", 1],
  ["tbar-row", "T-Bar Row", "back", "Machine", "weight", "Upper back", "arms", 1],
  ["lat-pulldown", "Lat Pulldown", "back", "Cable", "weight", "Lats", "arms", 1],
  ["cable-row", "Seated Row", "back", "Cable", "weight", "Upper back", "arms", 1],
  ["pull-up", "Pull-Up", "back", "Bodyweight", "reps", "Lats", "arms", 1],
  ["chin-up", "Chin-Up", "back", "Bodyweight", "reps", "Lats", "arms", 1],
  ["assisted-pull-up", "Assisted Pull-Up", "back", "Machine", "weight", "Lats", "arms", 1],
  ["face-pull", "Face Pull", "back", "Cable", "weight", "Upper back", "shoulders", 0],
  ["back-ext", "Back Extension", "back", "Bodyweight", "reps", "Lower back", "legs", 0],
  ["shrug-db", "Shrug", "back", "Dumbbell", "weight", "Traps", "", 0],
  ["ohp-bb", "Overhead Press", "shoulders", "Barbell", "weight", "Shoulders", "arms", 1],
  ["shoulder-press-db", "Shoulder Press", "shoulders", "Dumbbell", "weight", "Shoulders", "arms", 1],
  ["shoulder-press-m", "Shoulder Press", "shoulders", "Machine", "weight", "Shoulders", "arms", 1],
  ["lateral-raise-db", "Lateral Raise", "shoulders", "Dumbbell", "weight", "Shoulders", "", 0],
  ["lateral-raise-cable", "Lateral Raise", "shoulders", "Cable", "weight", "Shoulders", "", 0],
  ["rear-delt-fly", "Rear Delt Fly", "shoulders", "Dumbbell", "weight", "Shoulders", "back", 0],
  ["arnold-press", "Arnold Press", "shoulders", "Dumbbell", "weight", "Shoulders", "arms", 1],
  ["upright-row", "Upright Row", "shoulders", "Barbell", "weight", "Shoulders", "back", 1],
  ["curl-bb", "Bicep Curl", "arms", "Barbell", "weight", "Biceps", "", 0],
  ["curl-db", "Bicep Curl", "arms", "Dumbbell", "weight", "Biceps", "", 0],
  ["hammer-curl", "Hammer Curl", "arms", "Dumbbell", "weight", "Biceps", "", 0],
  ["incline-curl", "Incline Curl", "arms", "Dumbbell", "weight", "Biceps", "", 0],
  ["preacher-curl", "Preacher Curl", "arms", "Machine", "weight", "Biceps", "", 0],
  ["cable-curl", "Bicep Curl", "arms", "Cable", "weight", "Biceps", "", 0],
  ["pushdown", "Triceps Pushdown", "arms", "Cable", "weight", "Triceps", "", 0],
  ["overhead-ext", "Overhead Triceps Extension", "arms", "Cable", "weight", "Triceps", "", 0],
  ["skull-crusher", "Skull Crusher", "arms", "Barbell", "weight", "Triceps", "", 0],
  ["close-grip-bench", "Close Grip Bench Press", "arms", "Barbell", "weight", "Triceps", "chest", 1],
  ["triceps-dip", "Triceps Dip", "arms", "Bodyweight", "reps", "Triceps", "chest", 1],
  ["squat-bb", "Squat", "legs", "Barbell", "weight", "Quads", "back", 1],
  ["front-squat", "Front Squat", "legs", "Barbell", "weight", "Quads", "core", 1],
  ["goblet-squat", "Goblet Squat", "legs", "Dumbbell", "weight", "Quads", "", 1],
  ["hack-squat", "Hack Squat", "legs", "Machine", "weight", "Quads", "", 1],
  ["leg-press", "Leg Press", "legs", "Machine", "weight", "Quads", "", 1],
  ["rdl", "Romanian Deadlift", "legs", "Barbell", "weight", "Hamstrings", "back", 1],
  ["split-squat", "Bulgarian Split Squat", "legs", "Dumbbell", "weight", "Quads", "", 1],
  ["lunge-db", "Walking Lunge", "legs", "Dumbbell", "weight", "Quads", "", 1],
  ["hip-thrust", "Hip Thrust", "legs", "Barbell", "weight", "Glutes", "", 1],
  ["leg-ext", "Leg Extension", "legs", "Machine", "weight", "Quads", "", 0],
  ["leg-curl", "Leg Curl", "legs", "Machine", "weight", "Hamstrings", "", 0],
  ["calf-raise", "Calf Raise", "legs", "Machine", "weight", "Calves", "", 0],
  ["kb-swing", "Kettlebell Swing", "legs", "Kettlebell", "weight", "Glutes", "back", 1],
  ["plank", "Plank", "core", "Bodyweight", "time", "Abs", "", 0],
  ["crunch", "Crunch", "core", "Bodyweight", "reps", "Abs", "", 0],
  ["cable-crunch", "Crunch", "core", "Cable", "weight", "Abs", "", 0],
  ["hanging-leg-raise", "Hanging Leg Raise", "core", "Bodyweight", "reps", "Abs", "", 0],
  ["ab-wheel", "Ab Wheel", "core", "Bodyweight", "reps", "Abs", "", 0],
  ["russian-twist", "Russian Twist", "core", "Bodyweight", "reps", "Abs", "", 0],
  ["treadmill", "Treadmill", "cardio", "Machine", "time", "Cardio", "", 0],
  ["bike", "Stationary Bike", "cardio", "Machine", "time", "Cardio", "", 0],
  ["rower", "Rowing Machine", "cardio", "Machine", "time", "Cardio", "", 0],
  ["stairs", "Stair Climber", "cardio", "Machine", "time", "Cardio", "", 0],
  ["jump-rope", "Jump Rope", "cardio", "Bodyweight", "time", "Cardio", "", 0],
];

const make = ([id, name, muscle, equipment, kind, target, sec, compound]) =>
  ({ id, name, muscle, equipment, kind, target, secondary: sec ? sec.split(" ") : [], compound: !!compound });

export const CURATED = C.map(make);
// Small corrections to the source list: a walking lunge needs no equipment, a floor press is a chest press, and some of
// its names aren't what people in a gym call the lift.
const named = (name) => ({ name }), CHEST = { muscle: "chest", target: "Chest", secondary: ["arms", "shoulders"] };
const FIXES = {
  "fx-dumbbell_floor_press": CHEST, "fx-floor_press": CHEST,
  "fx-bodyweight_walking_lunge": { equipment: "Bodyweight" }, "fx-butt_lift_bridge": named("Glute Bridge"), "fx-hyperextensions_with_no_hyperextension_bench": named("Floor Back Extension"),
  "fx-bent_over_two-dumbbell_row": named("Bent Over Row"), "fx-bent_over_two-dumbbell_row_with_palms_in": named("Palms-In Row"), "fx-freehand_jump_squat": named("Jump Squat"), "fx-push-ups_-_close_triceps_position": named("Close Grip Push-Up"),
  "fx-push-up_wide": named("Wide Push-Up"), "fx-push-ups_with_feet_elevated": named("Feet Elevated Push-Up"), "fx-tricep_dumbbell_kickback": named("Triceps Kickback"),
  "fx-concentration_curls": named("Concentration Curl"), "fx-calf_press_on_the_leg_press_machine": named("Calf Press on Leg Press"),
  "fx-dumbbell_bench_press_with_neutral_grip": named("Neutral Grip Bench Press"),
};
export const EXERCISES = [...CURATED, ...LIBRARY.map(make).map((e) => (FIXES[e.id] ? { ...e, ...FIXES[e.id] } : e))];
const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));

// Exercises people made up themselves only exist on their own phone.
export const isBuiltIn = (id) => BY_ID.has(id);

export function findExercise(id, custom = []) {
  return BY_ID.get(id) || custom.find((e) => e.id === id) ||
    { id, name: "Unknown exercise", muscle: "core", equipment: "", kind: "weight", target: "", secondary: [], compound: false };
}

// "Bench Press (Barbell)", the way lifters tell variations apart.
export const fullName = (e) => (e.equipment && e.muscle !== "cardio" && !["Bodyweight", "Other"].includes(e.equipment) ? `${e.name} (${e.equipment})` : e.name);
export const muscleName = (id) => MUSCLES.find((m) => m.id === id)?.name || "Other";
