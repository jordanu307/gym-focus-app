// The number pad, changing a finished workout, and doing one again.
import test from "node:test";
import assert from "node:assert/strict";
import { nextText, stepText } from "../src/lib/padkeys.js";
import { finishEdit, startEdit } from "../src/lib/editworkout.js";
import { copyOfWorkout, getState, mergeWorkouts, setVisibility, takeEdits, updateProfile, updateWorkout } from "../src/lib/store.js";
import { cleanWorkout, forOnline } from "../src/lib/clean.js";
import { findExercise } from "../src/data/exercises.js";
import { workoutMs, workoutVolume } from "../src/lib/stats.js";

test("number pad: typing", () => {
  const type = (start, keys, decimal = true) => { let t = start, first = true; for (const k of keys) { t = nextText(t, k, first, decimal) ?? t; first = false; } return t; };
  assert.equal(type("110", ["1", "3", "5"]), "135", "the first key replaces what was there"); assert.equal(type("", ["7", "2", ".", "5"]), "72.5");
  assert.equal(type("135", ["back"]), "13", "delete keeps the rest"); assert.equal(type("", [".", "5"]), "0.5"); assert.equal(type("", ["0", "8"]), "8");
  assert.equal(type("", ["1", ".", ".", "5"]), "1.5"); assert.equal(type("", ["8", ".", "5"], false), "85", "no halves of a rep");
});
test("number pad: + and −", () => {
  const w = { step: 5, start: 45, max: 900 };
  assert.equal(stepText({ ...w, text: "110" }, 1), "115"); assert.equal(stepText({ ...w, text: "112.5" }, 1), "115"); assert.equal(stepText({ ...w, text: "112.5" }, -1), "110");
  assert.equal(stepText({ ...w, text: "", hint: 110 }, 1), "115", "starts from last time"); assert.equal(stepText({ ...w, text: "", hint: null }, 1), "45"); assert.equal(stepText({ ...w, text: "900" }, 1), "900"); assert.equal(stepText({ ...w, text: "0" }, -1), "0");
  assert.equal(stepText({ step: 1, start: 8, text: "10" }, 1), "11"); assert.equal(stepText({ step: 2.5, text: "40" }, 1), "42.5");
});

const T = new Date(2026, 11, 18, 21).getTime(), min = 6e4, s = (key, weight, reps, at, type = "normal") => ({ key, type, weight, reps, seconds: null, done: true, doneAt: T + at * min });
const lift = () => ({ id: "w1", title: "Push day", startedAt: T, endedAt: T + 50 * min, unit: "lb", notes: "", plannedSets: 4, timelapse: { frames: 9, chunks: 1 }, exercises: [{ key: "a", exId: "bench-bb", restSec: 90, sets: [s("1", 45, 10, 3, "warmup"), s("2", 135, 8, 8), s("3", 135, 8, 12)] }, { key: "b", exId: "push-up", restSec: 60, sets: [s("4", null, 20, 20)] }] });
const info = (x) => findExercise(x.exId), edit = (fn, w = lift()) => { const d = startEdit(w); fn(d); return finishEdit(w, d, info); };
test("editing a finished workout", () => {
  const same = edit(() => {}).workout; assert.equal(same.fixedMs, undefined); assert.equal(same.endedAt, lift().endedAt); assert.deepEqual(same.exercises, lift().exercises, "saving without changes changes nothing");
  const moved = edit((d) => { d.startedAt -= 24 * 60 * min; }).workout; assert.equal(moved.endedAt - moved.startedAt, 50 * min); assert.equal(moved.exercises[0].sets[1].doneAt, T + 8 * min - 24 * 60 * min, "rest times move with the day");
  const shorter = edit((d) => { d.minutes = 35; }).workout; assert.equal(workoutMs({ ...lift(), ...shorter }), 35 * min); assert.equal(cleanWorkout({ ...lift(), ...shorter }).fixedMs, 35 * min, "the length you typed goes to your account too");
  const fixed = edit((d) => { d.exercises[0].sets[1].weight = 140; d.exercises[0].sets.push({ key: "n", type: "normal", weight: 140, reps: 6, done: true }, { key: "empty", type: "normal", weight: 100, reps: null, done: true }); }).workout;
  assert.equal(fixed.exercises[0].sets.length, 4, "a set without reps is left out"); assert.equal(workoutVolume({ ...lift(), ...fixed }), 140 * 8 + 135 * 8 + 140 * 6);
});
test("edits that can't be right are sent back", () => {
  assert.match(edit((d) => { d.exercises = []; }).error, /at least one set/); assert.match(edit((d) => { d.startedAt = Date.now() + 1e9; }).error, /hasn't happened/);
  assert.match(edit((d) => { d.exercises[0].sets[1].weight = 800; d.exercises[0].sets[1].reps = 90; }).error, /past every record/); assert.equal(edit((d) => { d.title = "  "; }).workout.title, "Push day");
});
test("saving an edit, and copying a workout", () => {
  mergeWorkouts([lift(), { ...lift(), id: "w0", startedAt: T - 1e9, endedAt: T - 1e9 + 1e6 }]);
  updateWorkout("w1", edit((d) => { d.exercises[0].sets.splice(2, 1); }).workout); let w = getState().workouts.find((x) => x.id === "w1");
  assert.equal(w.plannedSets, 3, "taking out a mistake isn't skipping a set"); assert.ok(w.timelapse.frames, "the timelapse stays");
  updateWorkout("w1", { ...edit((d) => { d.startedAt = T - 2e9; }, w).workout }); assert.deepEqual(getState().workouts.map((x) => x.id), ["w0", "w1"], "a new day moves it in the list");
  w = lift(); const c = copyOfWorkout(w); assert.equal(c.name, "Push day"); assert.deepEqual(c.exercises[0].sets[1], { type: "normal", weight: 135, reps: 8, seconds: null }); assert.ok(!c.exercises[0].sets.some((x) => x.done));
  updateProfile({ unit: "kg" }); assert.equal(copyOfWorkout(w).exercises[0].sets[1].weight, 61.2); updateProfile({ unit: "lb" });
});
test("the newest edit wins when you use two phones", () => {
  const id = "two", here = () => getState().workouts.find((x) => x.id === id); mergeWorkouts([{ ...lift(), id, notes: "Felt strong", exercises: lift().exercises.map((x) => ({ ...x, notes: "Seat 4" })) }]);
  const online = cleanWorkout(forOnline({ ...lift(), id, title: "Heavy push", editedAt: Date.now() + 5000, visibility: "private" }), id);
  assert.equal(takeEdits([online]), 1); assert.equal(here().title, "Heavy push"); assert.equal(here().visibility, "private");
  assert.equal(here().notes, "Felt strong", "notes never go online, so they stay"); assert.equal(here().exercises[0].notes, "Seat 4"); assert.equal(here().timelapse.frames, 9);
  assert.equal(takeEdits([online]), 0, "the same edit isn't taken twice"); assert.equal(takeEdits([{ ...online, title: "Old", editedAt: 5 }]), 0); assert.equal(takeEdits([{ ...online, title: "Never edited", editedAt: undefined }]), 0); assert.equal(here().title, "Heavy push");
  mergeWorkouts([{ ...lift(), id: "v" }]); setVisibility("v", "private"); assert.ok(getState().workouts.find((x) => x.id === "v").editedAt > 0, "going private counts as an edit, so an old phone can't undo it");
});
