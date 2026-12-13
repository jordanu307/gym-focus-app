// ?demo only: draws sample timelapses for the demo workouts (saved once in IndexedDB), so the
// feed, the profile grid and the player have something to show without filming.
import { loadCover, saveChunk } from "./frames.js";
import { drawGymScene } from "./scene.js";
import { drawStamp } from "./timelapse.js";
import { findExercise, fullName } from "../data/exercises.js";
import { fmtClock, workoutMs } from "./stats.js";

const LIFT = { legs: "squat", back: "deadlift" };

export async function seedDemoFrames(workouts) {
  try { await Promise.all(["700 20px \"Archivo Variable\"", "600 15px \"Archivo Variable\"", "800 20px \"Archivo Variable\""].map((f) => document.fonts.load(f))); } catch { /* fonts optional */ }
  const c = document.createElement("canvas");
  c.width = 360; c.height = 640;
  const g = c.getContext("2d");
  for (const [n, w] of workouts.entries()) {
    if (!w.timelapse?.frames || (await loadCover(w.id).catch(() => null))) continue;
    const blobs = [];
    const total = w.timelapse.frames;
    for (let i = 0; i < total; i++) {
      const exIdx = Math.min(w.exercises.length - 1, Math.floor((i / total) * w.exercises.length));
      const ex = w.exercises[exIdx];
      const e = findExercise(ex.exId);
      const per = total / w.exercises.length;
      const setIdx = Math.min(ex.sets.length - 1, Math.floor(((i - exIdx * per) / per) * ex.sets.length));
      const s = ex.sets[setIdx];
      const t = (1 - Math.cos((2 * Math.PI * i) / 5)) / 2;
      drawGymScene(g, 360, 640, LIFT[e.muscle] || "press", t, n);
      drawStamp(g, 360, 640, {
        title: fullName(e),
        detail: `Set ${setIdx + 1} of ${ex.sets.length}, ${s.weight} lb × ${s.reps}`,
        clock: fmtClock((i / total) * workoutMs(w)),
      });
      blobs.push(await new Promise((r) => c.toBlob(r, "image/jpeg", 0.72)));
    }
    for (let k = 0; k * 20 < blobs.length; k++) await saveChunk(w.id, k, blobs.slice(k * 20, k * 20 + 20));
  }
}
