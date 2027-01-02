import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { ownSteps, sameSteps, usualSteps } from "../src/data/steps.js";
import { library } from "../src/data/stretches.js";
import { stretchRig } from "../src/data/stretchRigs.js";
import { basicRig } from "../src/form/registry.js";
import { EXERCISES } from "../src/data/exercises.js";

const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("every exercise and stretch has a 3D demo, and that's the only demo", () => {
  for (const e of EXERCISES) assert.ok(basicRig(e), e.id);
  for (const id of Object.keys(library)) assert.ok(stretchRig(id), id);
  assert.ok(!existsSync(new URL("../public/forms", import.meta.url)), "the exercise videos are gone");
  for (const f of ["src/components/FormDemo.jsx", "src/components/StretchDemo.jsx", "src/components/Form3D.jsx", "src/components/HowTo.jsx", "src/screens/ExerciseDetail.jsx", "vite.config.js", "public/privacy.html"]) assert.doesNotMatch(read(f), /youtube|<video|\.mp4/i, f);
});

test("written steps belong to real exercises, and only one set each", () => {
  const ids = new Set(EXERCISES.map((e) => e.id)), seen = new Set();
  for (const id of [...ownSteps.flatMap(([keys]) => keys), ...Object.values(sameSteps).flat(), ...usualSteps]) { assert.ok(ids.has(id), id); assert.ok(!seen.has(id), id); seen.add(id); }
  for (const [keys, words] of ownSteps) assert.ok(words.length && words.every((w) => w.endsWith(".")), keys[0]);
});
