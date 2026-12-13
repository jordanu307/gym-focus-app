// Built-in exercise library. kind: "weight" (weight × reps), "reps" (bodyweight reps), "time" (seconds).
// Muscle groups map to bumper-plate colors in styles.css.
export const MUSCLES = [
  { id: "chest", name: "Chest" },
  { id: "back", name: "Back" },
  { id: "shoulders", name: "Shoulders" },
  { id: "arms", name: "Arms" },
  { id: "legs", name: "Legs" },
  { id: "core", name: "Core" },
  { id: "cardio", name: "Cardio" },
];

const E = (id, name, muscle, equipment, kind = "weight") => ({ id, name, muscle, equipment, kind });

export const EXERCISES = [
  // Chest
  E("bench-bb", "Bench press", "chest", "Barbell"),
  E("incline-bench-bb", "Incline bench press", "chest", "Barbell"),
  E("bench-db", "Bench press", "chest", "Dumbbell"),
  E("incline-bench-db", "Incline bench press", "chest", "Dumbbell"),
  E("fly-db", "Chest fly", "chest", "Dumbbell"),
  E("chest-press-m", "Chest press", "chest", "Machine"),
  E("pec-deck", "Pec deck", "chest", "Machine"),
  E("cable-fly", "Cable fly", "chest", "Cable"),
  E("push-up", "Push-up", "chest", "Bodyweight", "reps"),
  E("chest-dip", "Chest dip", "chest", "Bodyweight", "reps"),
  // Back
  E("deadlift", "Deadlift", "back", "Barbell"),
  E("row-bb", "Bent-over row", "back", "Barbell"),
  E("row-db", "One-arm row", "back", "Dumbbell"),
  E("tbar-row", "T-bar row", "back", "Machine"),
  E("lat-pulldown", "Lat pulldown", "back", "Cable"),
  E("cable-row", "Seated cable row", "back", "Cable"),
  E("pull-up", "Pull-up", "back", "Bodyweight", "reps"),
  E("chin-up", "Chin-up", "back", "Bodyweight", "reps"),
  E("assisted-pull-up", "Assisted pull-up", "back", "Machine"),
  E("face-pull", "Face pull", "back", "Cable"),
  E("back-ext", "Back extension", "back", "Bodyweight", "reps"),
  E("shrug-db", "Shrug", "back", "Dumbbell"),
  // Shoulders
  E("ohp-bb", "Overhead press", "shoulders", "Barbell"),
  E("shoulder-press-db", "Shoulder press", "shoulders", "Dumbbell"),
  E("shoulder-press-m", "Shoulder press", "shoulders", "Machine"),
  E("lateral-raise-db", "Lateral raise", "shoulders", "Dumbbell"),
  E("lateral-raise-cable", "Lateral raise", "shoulders", "Cable"),
  E("rear-delt-fly", "Rear delt fly", "shoulders", "Dumbbell"),
  E("arnold-press", "Arnold press", "shoulders", "Dumbbell"),
  E("upright-row", "Upright row", "shoulders", "Barbell"),
  // Arms
  E("curl-bb", "Bicep curl", "arms", "Barbell"),
  E("curl-db", "Bicep curl", "arms", "Dumbbell"),
  E("hammer-curl", "Hammer curl", "arms", "Dumbbell"),
  E("incline-curl", "Incline curl", "arms", "Dumbbell"),
  E("preacher-curl", "Preacher curl", "arms", "Machine"),
  E("cable-curl", "Cable curl", "arms", "Cable"),
  E("pushdown", "Triceps pushdown", "arms", "Cable"),
  E("overhead-ext", "Overhead triceps extension", "arms", "Cable"),
  E("skull-crusher", "Skull crusher", "arms", "Barbell"),
  E("close-grip-bench", "Close-grip bench press", "arms", "Barbell"),
  E("triceps-dip", "Triceps dip", "arms", "Bodyweight", "reps"),
  // Legs
  E("squat-bb", "Squat", "legs", "Barbell"),
  E("front-squat", "Front squat", "legs", "Barbell"),
  E("goblet-squat", "Goblet squat", "legs", "Dumbbell"),
  E("hack-squat", "Hack squat", "legs", "Machine"),
  E("leg-press", "Leg press", "legs", "Machine"),
  E("rdl", "Romanian deadlift", "legs", "Barbell"),
  E("split-squat", "Bulgarian split squat", "legs", "Dumbbell"),
  E("lunge-db", "Walking lunge", "legs", "Dumbbell"),
  E("hip-thrust", "Hip thrust", "legs", "Barbell"),
  E("leg-ext", "Leg extension", "legs", "Machine"),
  E("leg-curl", "Leg curl", "legs", "Machine"),
  E("calf-raise", "Calf raise", "legs", "Machine"),
  E("kb-swing", "Kettlebell swing", "legs", "Kettlebell"),
  // Core
  E("plank", "Plank", "core", "Bodyweight", "time"),
  E("crunch", "Crunch", "core", "Bodyweight", "reps"),
  E("cable-crunch", "Cable crunch", "core", "Cable"),
  E("hanging-leg-raise", "Hanging leg raise", "core", "Bodyweight", "reps"),
  E("ab-wheel", "Ab wheel", "core", "Bodyweight", "reps"),
  E("russian-twist", "Russian twist", "core", "Bodyweight", "reps"),
  // Cardio
  E("treadmill", "Treadmill", "cardio", "Machine", "time"),
  E("bike", "Stationary bike", "cardio", "Machine", "time"),
  E("rower", "Rowing machine", "cardio", "Machine", "time"),
  E("stairs", "Stair climber", "cardio", "Machine", "time"),
  E("jump-rope", "Jump rope", "cardio", "Bodyweight", "time"),
];

export function findExercise(id, custom = []) {
  return EXERCISES.find((e) => e.id === id) || custom.find((e) => e.id === id) || { id, name: "Unknown exercise", muscle: "core", equipment: "", kind: "weight" };
}

// "Bench press (Barbell)", the way lifters tell variations apart.
export const fullName = (e) => (e.equipment && e.equipment !== "Bodyweight" ? `${e.name} (${e.equipment})` : e.name);
