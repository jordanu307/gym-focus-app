import test from "node:test";
import assert from "node:assert/strict";
import { findExercise } from "../src/data/exercises.js";
import { groupOf } from "../src/data/groups.js";
import { swapExercise, swapsFor } from "../src/lib/swap.js";
import { dropAt, inOrder, moveTo } from "../src/lib/order.js";
import { inStyle, styleOf, stylesFor } from "../src/lib/styles.js";

const find = (id) => findExercise(id, []), grown = { coach: { equipment: "gym", experience: "regular" }, metrics: { units: "us", age: "25" } };
const swaps = (id, profile = grown, more = {}) => swapsFor(id, { find, profile, ...more });

test("a swap trains the same muscle", () => {
  for (const id of ["bench-bb", "lat-pulldown", "curl-db", "leg-ext", "leg-curl", "calf-raise", "lateral-raise-db", "hip-thrust", "crunch", "pushdown", "rdl", "squat-bb"]) {
    const list = swaps(id);
    assert.ok(list.length >= 3, id + " has " + list.length);
    assert.ok(!list.includes(id));
    for (const x of list) assert.equal(groupOf(find(x)), groupOf(find(id)), `${id} to ${x}`);
  }
  assert.ok(swaps("bench-bb").slice(0, 2).every((x) => ["bench-db", "chest-press-m"].includes(x)), "the same press with other equipment comes first");
  assert.ok(swaps("leg-ext").every((x) => find(x).target === "Quads"));
  assert.ok(swaps("pushdown").every((x) => find(x).target === "Triceps"), "never a curl for triceps");
});
test("a swap fits your equipment, your age and the rest of the workout", () => {
  assert.ok(swaps("push-up", { ...grown, coach: { equipment: "home", experience: "regular", pushups: 20 } }).every((x) => find(x).equipment === "Bodyweight"));
  assert.ok(swaps("bench-db", { ...grown, metrics: { units: "us", age: "16" } }).every((x) => find(x).equipment !== "Barbell"));
  assert.ok(!swaps("bench-bb", grown, { taken: ["bench-db"] }).includes("bench-db"));
  assert.ok(swaps("bench-bb", {}).length, "works before you've answered any questions");
});
test("swapping keeps the sets you did and your place", () => {
  const set = (n, done, type = "normal") => ({ key: "s" + n, type, weight: 100, reps: 8, done });
  const make = (n) => ({ key: "new", exId: "bench-db", notes: "", restSec: 90, sets: Array.from({ length: n }, (_, i) => ({ key: "n" + i, type: "normal", weight: null, reps: null, done: false })) });
  const list = [{ key: "a", exId: "squat-bb", sets: [set(1, false)] }, { key: "b", exId: "bench-bb", superset: "A", sets: [set(1, true), set(2, false), set(3, false, "drop")] }, { key: "c", exId: "fly-db", superset: "A", sets: [set(1, false)] }];
  const out = swapExercise(list, "b", make);
  assert.deepEqual(out.map((x) => [x.exId, x.sets.length]), [["squat-bb", 1], ["bench-bb", 1], ["bench-db", 2], ["fly-db", 1]]);
  assert.deepEqual(out[2].sets.map((s) => [s.type, s.weight, s.done]), [["normal", null, false], ["drop", null, false]]);
  assert.equal(out[2].superset, "A");
  assert.deepEqual(swapExercise(list, "a", make).map((x) => x.exId), ["bench-db", "bench-bb", "fly-db"]);
  assert.equal(swapExercise(list, "gone", make), list);
});
test("dragging a row puts it where you drop it", () => {
  assert.deepEqual(moveTo([1, 2, 3, 4], 0, 2), [2, 3, 1, 4]);
  assert.deepEqual(moveTo([1, 2, 3, 4], 3, 0), [4, 1, 2, 3]);
  const same = [1, 2]; assert.equal(moveTo(same, 1, 1), same); assert.equal(moveTo(same, 1, 5), same);
  const tops = [0, 70, 140, 210], heights = [70, 70, 70, 70];
  assert.equal(dropAt(tops, heights, 0, 30), 0); assert.equal(dropAt(tops, heights, 0, 75), 1);
  assert.equal(dropAt(tops, heights, 0, 900), 3); assert.equal(dropAt(tops, heights, 3, -900), 0); assert.equal(dropAt(tops, heights, 2, -75), 1);
});
test("training styles change the sets, never the sets you set up yourself", () => {
  const x = (exId, n = 3, type = "normal") => ({ exId, sets: Array.from({ length: n }, () => ({ type })) });
  const push = [x("bench-bb"), x("shoulder-press-db"), x("cable-fly"), x("lateral-raise-db"), x("pushdown"), x("plank")];
  assert.equal(inStyle(push, "steady", find), push);
  const top = inStyle(push, "top", find);
  assert.deepEqual(top[0].sets.map((s) => s.type), ["normal", "backoff", "backoff"]); assert.deepEqual(top[2], push[2]);
  const drop = inStyle(push, "drop", find);
  assert.deepEqual(drop[2].sets.map((s) => s.type), ["normal", "normal", "normal", "drop"]); assert.deepEqual(drop[0], push[0]); assert.deepEqual(drop[5], push[5]);
  const pairs = inStyle(push, "superset", find);
  assert.deepEqual(pairs.map((y) => [y.exId, y.superset]), [["bench-bb", undefined], ["shoulder-press-db", undefined], ["cable-fly", "A"], ["lateral-raise-db", "A"], ["pushdown", undefined], ["plank", undefined]]);
  const own = [x("bench-bb", 3, "failure")]; assert.deepEqual(inStyle(own, "top", find), own);
  assert.equal(push[0].sets.length, 3, "the saved routine isn't touched");
});
test("heavier styles are for adults", () => {
  const ids = (profile) => stylesFor(profile).map((s) => s.id);
  assert.deepEqual(ids({ metrics: { units: "us", age: "16" } }), ["steady", "superset"]);
  assert.deepEqual(ids({}), ["steady", "superset"]);
  assert.equal(ids(grown).length, 4);
  assert.equal(styleOf({ style: "drop", metrics: { units: "us", age: "16" } }).id, "steady");
});
test("today's workout stays in the order you dragged it into", () => {
  const list = ["a", "b", "c", "d"].map((exId) => ({ exId })), ids = (x) => x.map((y) => y.exId).join("");
  assert.equal(ids(inOrder(list, undefined)), "abcd"); assert.equal(ids(inOrder(list, [])), "abcd");
  assert.equal(ids(inOrder(list, ["c", "a", "d", "b"])), "cadb");
  assert.equal(ids(inOrder(list, ["c", "gone", "a"])), "cabd", "new ones go last, in their own order");
  assert.equal(ids(list), "abcd", "the plan itself isn't touched");
});
