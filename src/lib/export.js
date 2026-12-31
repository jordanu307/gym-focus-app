// Your workouts as a file you keep.
import { getState } from "./store.js";

export function exportData() {
  const { workouts, routines, customExercises, goals, profile } = getState();
  const { photo, coach, metrics, birthday, checkIn, ...rest } = profile; // Keep private answers out of exports.
  const blob = new Blob([JSON.stringify({ app: "spotter", exportedAt: new Date().toISOString(), profile: rest, workouts, routines, customExercises, goals }, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `spotter-workouts-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
