// Changing a finished workout: what the edit page starts from, and checking it before it's saved. No React here.
import { impossible, maxVolume } from "./limits.js";
import { fmtNum, fmtWeight, workoutMs, workoutVolume } from "./stats.js";

export const startEdit = (w) => ({ title: w.title || "", startedAt: w.startedAt, minutes: Math.max(1, Math.round(workoutMs(w) / 6e4)), notes: w.notes || "", exercises: w.exercises.map((x) => ({ ...x, sets: x.sets.map((s) => ({ ...s })) })) });

// Returns { workout } with only the parts that change, or { error } in plain words. info(x) is the exercise as it's logged.
export function finishEdit(w, d, info, now = Date.now()) {
  if (d.startedAt > now) return { error: "That day hasn't happened yet." };
  const by = d.startedAt - w.startedAt, full = (x, s) => (info(x).kind === "time" ? s.seconds > 0 : s.reps > 0);
  const exercises = d.exercises.map((x) => ({ ...x, sets: x.sets.filter((s) => full(x, s)).map((s) => ({ ...s, done: true, ...(info(x).kind === "weight" ? { weight: s.weight ?? 0 } : {}), ...(s.doneAt ? { doneAt: s.doneAt + by } : {}) })) })).filter((x) => x.sets.length);
  if (!exercises.length) return { error: "Keep at least one set, or delete the workout instead." };
  for (const x of exercises) { const e = info(x), bad = e.kind !== "time" && x.sets.find((s) => impossible(e, s, w.unit)); if (bad) return { error: `${e.name}: ${bad.weight > 0 ? `${fmtWeight(bad.weight)} ${w.unit} × ${bad.reps}` : `${bad.reps} reps`} is past every record.` }; }
  const whole = { ...w, exercises };
  if (workoutVolume(whole) >= maxVolume(w.unit) && workoutVolume(w) < maxVolume(w.unit)) return { error: `The most for one workout is ${fmtNum(maxVolume(w.unit))} ${w.unit}.` };
  // The length only changes if you typed a new one. Otherwise the clock and the set times decide, like before.
  const same = !d.minutes || d.minutes === startEdit(w).minutes, ms = same ? w.fixedMs : Math.min(720, d.minutes) * 6e4;
  return { workout: { title: d.title.trim() || w.title, notes: d.notes.trim(), startedAt: d.startedAt, endedAt: same ? w.endedAt + by : d.startedAt + ms, ...(ms ? { fixedMs: ms } : {}), exercises } };
}
