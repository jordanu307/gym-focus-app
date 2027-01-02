import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { EXERCISES, findExercise } from "../src/data/exercises.js";
import { stretches } from "../src/data/stretches.js";
import { WARMUPS } from "../src/data/warmups.js";
import { SPLITS, nextDay, splitDays, splitName } from "../src/data/splits.js";
import { CLOSE, GROUPS, groupOf, partShapes, regionGroup } from "../src/data/groups.js";
import { regions } from "../src/data/muscleRegions.js";
import { SPOTS, spotsOf } from "../src/data/spots.js";
import { gearKey, movePicture } from "../src/lib/pictures.js";
import { matches, recommend } from "../src/lib/filter.js";
import { splitRoutines } from "../src/lib/split.js";
import { planToday, canUse } from "../src/lib/focus.js";
import { freshCheckIn } from "../src/lib/checkin.js";

const find = (id) => findExercise(id, []);
const file = (url) => new URL("../public/" + decodeURIComponent(url.replace(/^\.\//, "")), import.meta.url);

test("every exercise has its picture, for both figures, and none is blank or huge", () => {
  for (const e of [...EXERCISES, ...Object.values(WARMUPS)]) for (const female of [false, true]) {
    const path = file(movePicture(e, female));
    assert.ok(existsSync(path), `No picture for ${e.id}. Run scripts/make_pictures.py ${e.id}`);
    const { size } = statSync(path);
    assert.ok(size > 1500 && size < 20000, `${e.id} is ${size} bytes`);
  }
  assert.equal(movePicture({ id: "mine", custom: true, equipment: "Barbell" }), null);
});

test("every kind of equipment has a picture", () => {
  for (const name of [...new Set(EXERCISES.map((e) => e.equipment))]) assert.ok(existsSync(file("gear/" + gearKey(name) + ".webp")), name);
  for (const name of ["bench", "rack", "pulldown", "legs", "extension", "curl", "calves", "shoulder"]) assert.ok(existsSync(file("gear/" + name + ".webp")), name);
});

test("every exercise and every drawn muscle belongs to a group you can pick", () => {
  const ids = GROUPS.map((g) => g.id);
  for (const e of EXERCISES) assert.ok(ids.includes(groupOf(e)), e.id);
  for (const r of Object.keys(regions)) assert.ok(ids.includes(regionGroup(r)), r);
  for (const g of ids.filter((x) => x !== "cardio")) {
    assert.ok(CLOSE[g], g);
    for (const s of partShapes(g)) for (const r of s.regions) assert.ok(regions[r], `${s.id} is drawn with ${r}`);
  }
});

test("filters: muscles, exact parts and several kinds of equipment together", () => {
  const list = (f) => EXERCISES.filter((e) => matches(e, f));
  assert.equal(list({}).length, EXERCISES.length);
  assert.ok(list({ equip: ["Dumbbell", "Cable"] }).every((e) => ["Dumbbell", "Cable"].includes(e.equipment)));
  const long = list({ groups: ["arms"], parts: ["bicepsLong"] });
  assert.ok(long.length > 5 && long.every((e) => spotsOf(e).includes("bicepsLong")));
  // A part narrows its own muscle and leaves the other one whole.
  const both = list({ groups: ["back", "arms"], parts: ["bicepsLong"] });
  assert.equal(both.length, long.length + list({ groups: ["back"] }).length);
});

test("recommended exercises fit the part, the equipment and what you already do", () => {
  for (const muscle in SPOTS) for (const s of SPOTS[muscle]) {
    const best = recommend(EXERCISES, { groups: [muscle], parts: [s.id] });
    assert.ok(best.length > 0, s.id);
    assert.ok(best.every((x) => groupOf(x.e) === muscle && x.part === s.label), s.id);
  }
  assert.ok(recommend(EXERCISES, { groups: ["arms"], equip: ["Cable"] }).every((x) => x.e.equipment === "Cable"));
  const coach = { equipment: "db", experience: "new", pushups: 10 };
  assert.ok(recommend(EXERCISES, { groups: ["chest"] }, { coach }).every((x) => canUse(x.e, coach)));
  const did = [{ exercises: [{ exId: "chest-press-m", sets: [{ type: "normal", weight: 100, reps: 8, done: true }] }] }];
  assert.equal(recommend(EXERCISES, { groups: ["chest"] }, { workouts: did })[0].e.id, "chest-press-m");
  assert.deepEqual(recommend(EXERCISES, { groups: [] }), []);
});

const person = (equipment, split) => ({ split, build: [], spots: [], sessionMinutes: 60, coach: { goal: "muscle", experience: "regular", equipment, pushups: 10, metrics: { units: "us", age: "25" } } });
test("a split gives a full routine for every day, with equipment you have", () => {
  for (const s of SPLITS) for (const equipment of ["gym", "db"]) {
    const p = person(equipment), made = splitRoutines(s.days, [], p, freshCheckIn(), find, stretches);
    assert.equal(made.length, s.days.length);
    made.forEach((r, i) => {
      assert.ok(r.exercises.length >= 4, `${s.name}, ${r.name}, ${equipment}: ${r.exercises.length}`);
      for (const x of r.exercises) { assert.ok(s.days[i].muscles.includes(groupOf(find(x.exId))), `${r.name} has ${x.exId}`); assert.ok(canUse(find(x.exId), p.coach), x.exId); }
    });
  }
  // Push day trains triceps, pull day trains biceps.
  const ppl = splitRoutines(SPLITS.find((s) => s.id === "ppl").days, [], person("gym"), freshCheckIn(), find, stretches);
  assert.ok(ppl[0].exercises.some((x) => find(x.exId).target === "Triceps") && !ppl[0].exercises.some((x) => find(x.exId).target === "Biceps"));
  assert.ok(ppl[1].exercises.some((x) => find(x.exId).target === "Biceps") && !ppl[1].exercises.some((x) => find(x.exId).target === "Triceps"));
});

test("today's workout is the next day of your split", () => {
  const { days } = SPLITS.find((s) => s.id === "upper"), now = new Date("2026-12-31T12:00").getTime(), p = person("gym", { id: "upper", days });
  const did = (exId, ago) => ({ id: exId, startedAt: now - ago * 864e5 - 36e5, endedAt: now - ago * 864e5, unit: "lb", exercises: [{ exId, sets: [{ type: "normal", weight: 100, reps: 8, done: true }] }] });
  assert.equal(planToday([], p, freshCheckIn(), find, stretches, now).name, "Upper body");
  assert.equal(planToday([did("bench-bb", 2)], p, freshCheckIn(), find, stretches, now).name, "Lower body");
  assert.equal(planToday([did("bench-bb", 4), did("squat-bb", 2)], p, freshCheckIn(), find, stretches, now).name, "Upper body");
  assert.equal(nextDay(days, ["cardio"]), 0);
  assert.equal(splitName({}), "Pick for me");
  assert.equal(splitName({ split: { id: "own", days: [{ name: "A", muscles: ["chest"] }] } }), "My own split");
  assert.deepEqual(splitDays({ split: { id: "own", days: [{ name: "A", muscles: [] }] } }), []);
});
