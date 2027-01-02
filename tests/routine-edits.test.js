import test from "node:test";
import assert from "node:assert/strict";
import { getState, saveRoutine, saveSplit } from "../src/lib/store.js";
import { cleanBackup, mergeBackups } from "../src/lib/clean.js";

const day = n => ({ name: "Push", exercises: [{ exId: "bench-bb", restSec: 90, sets: Array.from({length:n}, () => ({ type: "normal" })) }] });
const split = { id: "upper", days: [{ name: "Push" }] };

test("a plan refresh still replaces a generated day after saving without changes", () => {
  saveSplit(split, [day(2)]);
  saveRoutine(structuredClone(getState().routines[0]));
  saveSplit(split, [day(4)]);
  assert.deepEqual(getState().routines[0].exercises, day(4).exercises);
});

test("changing only set count survives plan refresh, backup, and a simultaneous settings change", () => {
  saveSplit(split, [day(2)]);
  const original = cleanBackup(getState());
  const before = getState().routines[0];
  saveRoutine({ ...before, exercises: day(3).exercises });
  const edited = cleanBackup(getState());
  saveSplit(split, [day(4)]);
  assert.equal(getState().routines.length, 1);
  assert.equal(getState().routines[0].id, before.id);
  assert.deepEqual(getState().routines[0].exercises, day(3).exercises);
  for (const backup of [mergeBackups(edited, original), mergeBackups(original, edited)]) {
    assert.equal(backup.routines.length, 1);
    assert.equal(backup.routines[0].splitEdited, true);
    assert.deepEqual(backup.routines[0].exercises, day(3).exercises);
  }
});
