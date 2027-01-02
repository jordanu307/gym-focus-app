import test from "node:test";
import assert from "node:assert/strict";
import { makePlan, routineMinutes } from "../src/lib/split.js";
import { focusPlan, planToday, canUse } from "../src/lib/focus.js";
import { SPLITS, bestSplit, nextUp, weekDays } from "../src/data/splits.js";
import { LEVELS, levelOf } from "../src/data/levels.js";
import { groupOf } from "../src/data/groups.js";
import { findExercise as find } from "../src/data/exercises.js";
import { stretches } from "../src/data/stretches.js";
import { exerciseTarget } from "../src/lib/stats.js";

const now = new Date(2026, 11, 30, 12).getTime(), check = { sore: [], pain: false, feel: "" };
const person = ({ days = 4, min = 60, level = "regular", eq = "gym", goal = "muscle", age = "25", build = [], ...more } = {}) => ({ unit: "lb", weekGoal: days, sessionMinutes: min, build, spots: [], restByEx: {}, suggestRest: true,
  coach: { goal, experience: level, equipment: eq, pushups: 10, metrics: { units: "us", age } }, ...more });
const plan = (o, id = "auto") => makePlan(id, [], person(o), check, find, stretches, now);
const groups = (r) => r.exercises.map((x) => groupOf(find(x.exId)));

test("five levels, with intermediate in the middle, and old answers still count", () => {
  assert.deepEqual(Object.values(LEVELS), ["Brand new", "Beginner", "Intermediate", "Advanced", "Expert"]);
  assert.deepEqual(["new", "beginner", "regular", "advanced", "expert", undefined].map((experience) => levelOf({ experience })), [0, 1, 2, 3, 4, 0]);
});
test("every answer gives a whole week, for every split", () => {
  for (const days of [1, 2, 3, 4, 5, 6, 7]) for (const eq of ["home", "db", "gym"]) for (const level of Object.keys(LEVELS)) for (const min of [20, 45, 90]) for (const id of ["auto", ...SPLITS.map((s) => s.id)]) {
    const p = plan({ days, eq, level, min }, id), names = p.routines.map((r) => r.name);
    assert.ok(names.length, [days, eq, level, id].join()); assert.equal(new Set(names).size, names.length); assert.deepEqual(names, p.split.days.map((d) => d.name));
    for (const r of p.routines) { assert.ok(routineMinutes(r.exercises) <= min + 1, `${r.name} takes ${routineMinutes(r.exercises)} of ${min}`); for (const x of r.exercises) assert.ok(canUse(find(x.exId), person({ eq }).coach)); }
  }
});
test("the days you train decide the split", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((days) => bestSplit(person({ days }))), ["full", "full", "full", "upper", "ppl", "ppl", "ppl"]);
  assert.equal(bestSplit(person({ days: 5, level: "new" })), "upper"); assert.equal(bestSplit(person({ days: 6, eq: "home" })), "full", "an upper body day without equipment is only push-ups");
  assert.deepEqual(plan({ days: 4 }).routines.map((r) => r.name), ["Upper A", "Lower A", "Upper B", "Lower B"]);
  assert.equal(plan({ days: 3 }).routines.length, 3); assert.equal(plan({ days: 6 }).routines.length, 6); assert.equal(plan({ days: 4 }).split.auto, true);
  assert.equal(plan({ days: 3 }, "ppl").split.auto, undefined);
  // A and B are different workouts.
  const [a, , b] = plan({ days: 4 }).routines, same = a.exercises.filter((x) => b.exercises.some((y) => y.exId === x.exId));
  assert.ok(same.length <= 1, same.map((x) => x.exId).join());
});
test("the muscles you want to build get more, and are never left out", () => {
  const count = (build) => plan({ days: 4, build }).routines.flatMap(groups).filter((g) => g === "arms").length;
  assert.ok(count(["arms"]) > count([]), `${count(["arms"])} against ${count([])}`);
  assert.ok(plan({ days: 6, build: ["abs"] }).routines.flatMap(groups).includes("abs"));
  assert.ok(weekDays(SPLITS[0], person({ days: 2, build: ["calves"] })).some((d) => d.muscles.includes("calves")));
  for (const id of ["chest", "back", "shoulders", "arms", "legs", "glutes", "abs", "calves"]) for (const days of [2, 4, 6]) assert.ok(plan({ days, min: 30, build: [id] }).routines.flatMap(groups).includes(id), id + days);
  // Big lifts still come first.
  assert.notEqual(groups(plan({ days: 4, build: ["arms"] }).routines[0])[0], "arms");
});
test("your level and goal change the work", () => {
  const sets = (o) => plan({ min: 90, ...o }).routines[0].exercises[0].sets.length;
  assert.deepEqual(Object.keys(LEVELS).map((level) => sets({ level })), [3, 3, 3, 4, 4]);
  assert.equal(sets({ goal: "strength" }), 4); assert.equal(sets({ level: "expert", age: "16" }), 2);
  assert.ok(plan({ goal: "habit", min: 90 }).routines.every((r) => r.exercises.length <= 4));
  assert.ok(!plan({ level: "beginner" }).routines.some((r) => r.exercises.some((x) => find(x.exId).equipment === "Barbell")));
  const reps = (level) => exerciseTarget(find("squat-bb"), [], person({ level, goal: "strength" }), now).text;
  assert.deepEqual([reps("beginner"), reps("regular"), reps("expert")], ["8 to 12 hard reps", "5 to 8 hard reps", "3 to 6 hard reps"]);
});
test("today is your next routine, exactly as you saved it, and any day can be picked", () => {
  const { split, routines } = plan({ days: 4 }), me = person({ days: 4, split }), mine = routines.map((r, i) => ({ ...r, id: "r" + i, fromSplit: "x" }));
  const today = (workouts = [], c = {}) => planToday(workouts, me, { ...check, ...c }, find, stretches, now, mine);
  const did = (title, ago, exId = "bench-bb") => ({ title, startedAt: now - ago * 864e5 - 36e5, endedAt: now - ago * 864e5, unit: "lb", exercises: [{ exId, sets: [{ type: "normal", weight: 100, reps: 8, done: true }] }] });
  assert.equal(today().name, "Upper A"); assert.equal(today().id, "r0");
  assert.deepEqual(today().exercises.map((x) => x.exId), routines[0].exercises.map((x) => x.exId));
  assert.equal(today([did("Upper A", 3)]).name, "Lower A"); assert.equal(today([did("Upper B", 3), did("Upper A", 6)]).name, "Lower B"); assert.equal(today([did("Lower B", 3, "squat-bb")]).name, "Upper A");
  // A run in between doesn't lose your place.
  assert.equal(nextUp(split.days, [did("Morning run", 2, "treadmill"), did("Lower A", 3, "squat-bb")], find, now), 2);
  // A routine you changed yourself is kept: one exercise you added, one set.
  mine[0] = { ...mine[0], exercises: [{ exId: "calf-raise", restSec: 60, sets: [{ type: "normal" }] }] };
  assert.deepEqual(today().exercises.map((x) => [x.exId, x.sets.length]), [["calf-raise", 1]]);
  // Trained already, or reached the week's goal? The next day is there anyway. Sore muscles make a day lighter, pain still stops it.
  assert.equal(today([did("Upper A", 0.1)]).name, "Lower A"); assert.ok(today([did("Upper A", 0.1)]).exercises.length);
  assert.equal(today([1, 2, 3, 4, 5, 6].map((n) => did("Upper A", n * .4))).name, "Lower A"); assert.equal(today([did("Upper A", 0.1)], { splitDay: "Lower B" }).name, "Lower B");
  const sore = today([], { splitDay: "Lower A", sore: ["quads"] }); assert.ok(sore.exercises[0].sets.length < today([], { splitDay: "Lower A" }).exercises[0].sets.length);
  assert.equal(today([], { splitDay: "Lower A", pain: true }).exercises.length, 0);
  // Sore quads: a day without legs goes first.
  assert.equal(today([did("Upper A", 3)], { sore: ["quads"] }).name, "Upper B");
  // Less time today makes a routine shorter.
  assert.ok(today([], { splitDay: "Lower A", minutes: 20 }).exercises.length < today([], { splitDay: "Lower A" }).exercises.length);
});
test("push yesterday doesn't make pull day lighter", () => {
  const { split, routines } = plan({ days: 6 }), me = person({ days: 6, split }), mine = routines.map((r, i) => ({ ...r, id: "r" + i, fromSplit: "x" }));
  const push = { title: "Push A", startedAt: now - 25 * 36e5, endedAt: now - 24 * 36e5, unit: "lb", exercises: mine[0].exercises.map((x) => ({ exId: x.exId, sets: [{ type: "normal", weight: 100, reps: 8, done: true }] })) };
  const pull = planToday([push], me, check, find, stretches, now, mine);
  assert.equal(pull.name, "Pull A"); assert.deepEqual(pull.notes, []); assert.deepEqual(pull.exercises.map((x) => x.sets.length), mine[1].exercises.map((x) => x.sets.length));
  assert.match(planToday([push], me, { ...check, splitDay: "Push A" }, find, stretches, now, mine).notes[0], /yesterday/);
});
test("shuffling or swapping leaves the saved routine alone", () => {
  const { split, routines } = plan({ days: 4 }), me = person({ days: 4, split }), saved = routines[0].exercises, go = (c) => focusPlan(split.days[0].muscles, [], me, { ...check, routine: saved, ...c }, find, stretches, now).exercises.map((x) => x.exId);
  assert.notDeepEqual(go({ rotation: 1 }), saved.map((x) => x.exId));
  const swapped = saved.map((x) => x.exId); swapped[0] = focusPlan(split.days[0].muscles, [], me, { ...check, routine: saved }, find, stretches, now).exercises[0].alternatives[0];
  assert.deepEqual(go({ picks: swapped }).slice(0, 2), swapped.slice(0, 2));
});
test("an older plan gets offered the better workouts once, and nothing changes without a yes", async () => {
  const store = await import("../src/lib/store.js"), { betterPlan, keepMyPlan, savePlan, takeBetterPlan } = await import("../src/lib/plan.js");
  store.updateProfile({ ...person({ days: 4 }), split: null }); savePlan("auto"); assert.equal(betterPlan(), null, "a new plan is already the best one");
  const older = () => store.saveSplit({ id: "upper", auto: true, days: [{ name: "Upper A", muscles: ["chest"] }] }, [{ name: "Upper A", exercises: [{ exId: "fx-drag_curl", restSec: 60, sets: [{ type: "normal" }] }] }]);
  const from = (recipe) => store.updateProfile({ split: { ...store.getState().profile.split, recipe } }), names = () => store.getState().routines.map((r) => r.name).join();
  older(); from(undefined); store.saveRoutine({ name: "Mine", exercises: [{ exId: "curl-db", sets: [{ type: "normal" }] }] });
  assert.ok(betterPlan()); assert.match(names(), /Upper A/); assert.equal(store.getState().routines.filter((r) => r.fromSplit).length, 1);
  keepMyPlan(); assert.equal(betterPlan(), null); assert.equal(store.getState().routines.filter((r) => r.fromSplit).length, 1);
  from(1); takeBetterPlan(); assert.equal(betterPlan(), null); assert.equal(names().split(",").sort().join(), "Lower A,Lower B,Mine,Upper A,Upper B");
  // Days you chose yourself keep their names and muscles.
  store.saveSplit({ id: "own", days: [{ name: "Beach day", muscles: ["chest", "arms"] }] }, [{ name: "Beach day", exercises: [{ exId: "fx-drag_curl", restSec: 60, sets: [{ type: "normal" }] }] }]); from(1); takeBetterPlan();
  assert.deepEqual(store.getState().profile.split.days, [{ name: "Beach day", muscles: ["chest", "arms"] }]); assert.ok(store.getState().routines.find((r) => r.name === "Beach day").exercises.length >= 4);
});
