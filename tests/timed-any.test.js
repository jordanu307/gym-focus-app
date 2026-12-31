import test from "node:test";
import assert from "node:assert/strict";
import { previousSets, setKind, findPRs } from "../src/lib/stats.js";
import { gradeWorkout, nextTargets } from "../src/lib/grade.js";
import { findExercise as find } from "../src/data/exercises.js";

const w = (id, day, sets, exId = "goblet-squat") => ({ id, unit: "lb", startedAt: day * 864e5, endedAt: day * 864e5 + 18e5,
  exercises: [{ exId, timed: !!sets[0].seconds, sets: sets.map((s, i) => ({ type: "normal", done: true, doneAt: day * 864e5 + (i + 1) * 3e5, weight: null, reps: null, seconds: null, ...s })) }] });

test("a lift done for time is graded and compared as time", () => {
  const reps = w("a", 1, [{ weight: 50, reps: 10 }, { weight: 50, reps: 10 }]);
  const before = w("b", 2, [{ seconds: 40 }, { seconds: 40 }]), now = w("c", 3, [{ seconds: 60 }, { seconds: 50 }]);
  assert.equal(setKind(now.exercises[0].sets[0], find("goblet-squat")), "time");
  assert.equal(previousSets([reps, before], "goblet-squat", now.startedAt, true).sets[0].seconds, 40);
  assert.equal(previousSets([reps, before], "goblet-squat", now.startedAt, false).sets[0].reps, 10);
  const g = gradeWorkout(now, [reps, before, now], find);
  assert.ok(g.parts.find((p) => p.id === "progress").score > 0 && g.score > 0);
  assert.match(nextTargets(now, find)[0].text, /65 seconds/);
  assert.deepEqual(findPRs(now, [reps, before]).map((p) => p.kind), ["time"]);
});
test("last time ignores the other way of doing it", () => {
  const timed = w("b", 2, [{ seconds: 40 }]);
  assert.equal(previousSets([timed], "goblet-squat", 9 * 864e5, false), null);
});
