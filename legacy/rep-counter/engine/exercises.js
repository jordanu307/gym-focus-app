// Exercise list. Only squats are counted for now. Each other entry notes the joints its
// counter will watch and the datasets to test it against, so adding one later is mostly config.
export const EXERCISES = [
  { id: "squat", name: "Squat", ready: true, camera: "Side or front, whole body", joints: "hip, knee, ankle" },
  { id: "bench", name: "Bench press", ready: false, camera: "Side", joints: "shoulder, elbow, wrist", data: "Penn Action, Kaggle Workout/Exercises" },
  { id: "deadlift", name: "Deadlift", ready: false, camera: "Side", joints: "shoulder, hip, knee", data: "Fit3D" },
  { id: "pullup", name: "Pull-up", ready: false, camera: "Front or back", joints: "shoulder, elbow, wrist", data: "Penn Action, RepCount" },
  { id: "pushup", name: "Push-up", ready: false, camera: "Side", joints: "shoulder, elbow, wrist", data: "Penn Action, RepCount" },
  { id: "ohp", name: "Overhead press", ready: false, camera: "Side or front", joints: "shoulder, elbow, wrist", data: "Fitness-AQA, Fit3D" },
  { id: "row", name: "Barbell row", ready: false, camera: "Side", joints: "shoulder, elbow, hip", data: "Fitness-AQA" },
  { id: "latpulldown", name: "Lat pulldown", ready: false, camera: "Front or back", joints: "shoulder, elbow, wrist", data: "Kaggle Workout/Exercises" },
  { id: "legpress", name: "Leg press", ready: false, camera: "Side", joints: "hip, knee, ankle", data: "Kaggle Workout/Exercises" },
];

export const exerciseById = (id) => EXERCISES.find((e) => e.id === id) || EXERCISES[0];
