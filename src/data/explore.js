// Ready-made routines, written for Spotter. Every exercise is in the library, and tests check that each
// routine only uses the equipment and muscles it says it does.
const r = (id, name, minutes, level, list) => ({
  id, name, minutes, level,
  exercises: list.split(" ").map((x) => { const [exId, sets = "3", reps] = x.split(":"); return { exId, sets: +sets, reps: reps || "" }; }),
});

import { findExercise } from "./exercises.js";

export const COLLECTIONS = [
  { id: "gym", name: "Gym", color: "blue", art: "rack", routines: [
    r("gym-full", "Full body", 45, "Beginner", "leg-press:3:10 chest-press-m:3:10 cable-row:3:10 shoulder-press-m:2:12 leg-curl:2:12 plank:2:30s"),
    r("gym-upper", "Upper body", 55, "Any level", "bench-db:3:8-10 lat-pulldown:3:8-10 shoulder-press-db:3:10 cable-row:3:10 curl-db:2:12 pushdown:2:12"),
    r("gym-lower", "Lower body", 55, "Any level", "squat-bb:3:8-10 rdl:3:8-10 leg-press:3:10 leg-curl:2:12 calf-raise:3:15 hanging-leg-raise:3:10"),
    r("gym-chest-back", "Chest and back", 55, "Intermediate", "bench-bb:3:6-8 row-bb:3:8-10 incline-bench-db:3:8-10 lat-pulldown:3:10 cable-fly:2:12 face-pull:2:15"),
    r("gym-shoulders-arms", "Shoulders and arms", 50, "Any level", "shoulder-press-db:3:8-10 lateral-raise-db:3:12 rear-delt-fly:3:15 curl-db:3:10 pushdown:3:12 hammer-curl:2:12"),
    r("gym-glutes", "Glutes and legs", 50, "Any level", "hip-thrust:3:8-10 split-squat:3:10 rdl:3:10 fx-thigh_abductor:3:15 leg-curl:2:12"),
    r("gym-push", "Push day", 55, "Intermediate", "bench-bb:3:6-8 incline-bench-db:3:8-10 shoulder-press-db:3:8-10 cable-fly:2:12 lateral-raise-db:3:12 pushdown:3:12"),
    r("gym-pull", "Pull day", 55, "Intermediate", "lat-pulldown:3:8-10 cable-row:3:10 row-db:3:10 face-pull:3:15 curl-bb:3:10 hammer-curl:2:12"),
    r("gym-legs", "Leg day", 60, "Intermediate", "squat-bb:3:6-8 rdl:3:8-10 leg-press:3:10 leg-ext:2:12 leg-curl:2:12 calf-raise:3:15"),
  ] },
  { id: "home", name: "At home", color: "green", art: "house", routines: [
    r("home-full", "Living room full body", 25, "Beginner", "fx-bodyweight_squat:3:15 fx-incline_push-up:3:10 fx-butt_lift_bridge:3:15 fx-dead_bug:3:10 plank:3:30s"),
    r("home-core", "Core at home", 15, "Any level", "plank:3:30s fx-reverse_crunch:3:12 russian-twist:3:20 fx-side_bridge:2:20s fx-dead_bug:2:10"),
    r("home-legs", "Legs and glutes", 25, "Any level", "fx-bodyweight_squat:3:15 fx-bodyweight_walking_lunge:3:12 fx-single_leg_glute_bridge:3:10 fx-glute_kickback:3:15 fx-butt_lift_bridge:3:20"),
  ] },
  { id: "dumbbells", name: "Dumbbells", color: "violet", art: "dumbbell", routines: [
    r("db-full", "Dumbbell full body", 40, "Beginner", "goblet-squat:3:10 row-db:3:10 shoulder-press-db:3:10 fx-stiff-legged_dumbbell_deadlift:3:10 curl-db:2:12 plank:2:30s"),
    r("db-upper", "Upper body", 45, "Intermediate", "bench-db:3:8-10 row-db:3:10 shoulder-press-db:3:10 lateral-raise-db:3:12 hammer-curl:2:12 fx-lying_dumbbell_tricep_extension:2:12"),
    r("db-arms", "Arm day", 30, "Any level", "curl-db:3:10 fx-lying_dumbbell_tricep_extension:3:10 hammer-curl:3:12 fx-seated_triceps_press:3:12 fx-concentration_curls:2:12"),
  ] },
  { id: "travel", name: "Travel", color: "orange", art: "suitcase", routines: [
    r("travel-room", "Hotel room", 20, "Any level", "fx-bodyweight_squat:3:15 push-up:3:10 fx-bodyweight_walking_lunge:3:12 fx-bench_dips:3:10 plank:3:30s"),
    r("travel-sweat", "No-equipment sweat", 15, "Intermediate", "fx-jumping_jacks:3:40s fx-bodyweight_squat:3:15 fx-burpees:3:30s fx-air_bike:3:20 plank:3:30s"),
  ] },
  { id: "cardio", name: "Cardio", color: "pink", art: "heart", routines: [
    r("cardio-mix", "Machine mix", 30, "Any level", "treadmill:1:10m rower:1:10m bike:1:10m"),
    r("cardio-hiit", "Quick intervals", 15, "Intermediate", "fx-jumping_jacks:4:30s fx-burpees:4:20s jump-rope:4:40s"),
  ] },
  { id: "bands", name: "Bands", color: "teal", art: "band", routines: [
    r("band-full", "Band full body", 30, "Beginner", "fx-squats_-_with_bands:3:15 fx-bench_press_-_with_bands:3:12 fx-shoulder_press_-_with_bands:3:12 fx-band_pull_apart:3:15 fx-hip_lift_with_band:3:15"),
  ] },
];

export const EXPLORE = COLLECTIONS.flatMap((c) => c.routines.map((x) => ({ ...x, collection: c.id })));
// Turns "30s" and "10m" into seconds; "8-10" stays a rep goal.
export const secondsOf = (reps) => (/^\d+s$/.test(reps) ? parseInt(reps, 10) : /^\d+m$/.test(reps) ? parseInt(reps, 10) * 60 : null);
// "3 × 8 to 10", "3 × 30 sec", "1 × 10 min"
export const goalText = (x) => `${x.sets} × ${x.reps.replace(/m$/, " min").replace(/s$/, " sec").replace("-", " to ")}`;
export const toRoutine = (x) => ({ name: x.name, exercises: x.exercises.map((e) => ({ exId: e.exId, ...(secondsOf(e.reps) && findExercise(e.exId).kind !== "time" ? { timed: true } : {}), sets: Array.from({ length: e.sets }, () => ({ type: "normal" })) })) });
