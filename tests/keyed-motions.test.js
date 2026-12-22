import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EXERCISES } from "../src/data/exercises.js";
import { rigFor } from "../src/form/catalog.js";
import { KEYED } from "../src/form/sequences.js";
import { KEYED_RIGS } from "../src/form/keyedCatalog.js";

// Option names that the equipment code reacts to (h("...") in apparatus.js and gear.js).
const source = ["apparatus.js", "gear.js"].map(f => readFileSync(new URL("../src/form/" + f, import.meta.url), "utf8")).join("\n");
const reserved = new Set([...source.matchAll(/h\("([a-zA-Z]+)"\)/g)].map(m => m[1]));
// Options keyed families use on purpose to pick the equipment.
// Options that are meant to change the equipment: "planted" leaves a kettlebell on the floor,
// "towel" draws a towel from the hands, "plateHold" a plate held in the hands instead of a
// barbell, "slidePlate" a plate on the floor pushed by a foot, "cambered" a bar that dips in the middle,
// "landmine" a bar pivoting on the floor, "jammer" a cross handle on its end,
// "inLine" a dumbbell held by one end that follows the line of the arms,
// "bigBall" an exercise ball, "twoBars" a small bar under each hand.
const intended = new Set(["one", "pair", "smith", "light", "shared", "planted", "towel", "plateHold", "slidePlate", "cambered", "landmine", "jammer", "inLine", "bigBall", "twoBars"]);

test("Keyed family names never take over an existing motion", () => {
  const keyedIds = new Set(KEYED_RIGS.map(([id]) => id));
  for (const e of EXERCISES) {
    const r = rigFor(e);
    if (r && !keyedIds.has(e.id)) assert.ok(!KEYED.has(r.motion), e.id + " uses " + r.motion);
  }
});

test("Keyed options don't accidentally switch on other equipment", () => {
  for (const [id, [, row]] of KEYED_RIGS) {
    const [, ...options] = row.split(" ");
    for (const o of options) assert.ok(!reserved.has(o) || intended.has(o), id + " option " + o);
  }
});

test("Every keyed rig points at a real exercise with the same equipment", () => {
  for (const [id, [gear]] of KEYED_RIGS) {
    const e = EXERCISES.find(x => x.id === id);
    assert.ok(e, id);
    assert.equal(e.equipment, gear, id);
    assert.ok(rigFor(e), id);
  }
});
