// Lunges: a planted foot never slides, nothing goes through the floor, no leg gets longer than it is, and both knees end up bent
// about as far as a real lunge.
import test from "node:test";
import assert from "node:assert/strict";
import { findExercise } from "../src/data/exercises.js";
import { lunge } from "../src/form/lunges.js";
import { lengths } from "../src/form/poses.js";
import { rigFor } from "../src/form/catalog.js";
import { sample } from "../src/form/movements.js";

const KINDS = ["fixed", "rear", "walk", "forward", "back"], N = 240, LEG = lengths.thigh + lengths.shin;
const sole = (f) => f.y - .087 * Math.cos(f.p) - .196 * Math.sin(Math.max(0, f.p)); // the lowest point of a shoe that's flat or up on its toes
const ball = (f, z) => f.z + .192 * Math.cos(f.p) - .087 * Math.sin(f.p) + z;
const frames = (kind) => Array.from({ length: N + 1 }, (_, i) => lunge(kind, i / N));

test("nothing goes through the floor or stretches a leg", () => {
  for (const kind of KINDS) for (const [i, x] of frames(kind).entries()) for (const [k, f] of x.feet.entries()) {
    if (kind === "rear" && k === 0) continue; // on the bench
    assert.ok(sole(f) > -.012, `${kind} at ${i / N}: a shoe is ${sole(f).toFixed(3)} under the floor`);
    assert.ok(Math.hypot(x.y - f.y, x.z - f.z) <= LEG + .001, `${kind} at ${i / N}: a leg is too long`);
  }
});
test("a foot that's on the floor stays there", () => {
  for (const kind of ["fixed", "forward", "back"]) {
    const list = frames(kind);
    for (let i = 1; i <= N; i++) for (const k of [0, 1]) {
      const a = list[i - 1].feet[k], b = list[i].feet[k];
      if (sole(a) < .004 && sole(b) < .004) assert.ok(Math.abs(ball(b, 0) - ball(a, 0)) < .012, `${kind} at ${i / N}: foot ${k} slid ${(ball(b, 0) - ball(a, 0)).toFixed(3)}`);
    }
  }
  // Walking is seen from the hips, so the floor goes by: feet on it only ever move back.
  const list = frames("walk");
  for (let i = 1; i <= N; i++) for (const k of [0, 1]) if (sole(list[i - 1].feet[k]) < .002 && sole(list[i].feet[k]) < .002) assert.ok(list[i].feet[k].z <= list[i - 1].feet[k].z + .002, `walk at ${i / N}`);
});
test("the loop closes", () => {
  for (const kind of KINDS) { const a = lunge(kind, 0), b = lunge(kind, 1); assert.ok(Math.abs(a.y - b.y) < 1e-6 && a.feet.every((f, k) => Math.hypot(f.y - b.feet[k].y, f.z - b.feet[k].z) < 1e-6), kind); }
});
test("both knees bend to about a right angle at the bottom, and both legs get a turn", () => {
  const knee = (l) => l.socket.clone().sub(l.knee).angleTo(l.ankle.clone().sub(l.knee)) * 180 / Math.PI;
  for (const id of ["lunge-db", "fx-barbell_lunge", "fx-dumbbell_rear_lunge", "fx-split_squat_with_dumbbells", "split-squat"]) {
    const rig = rigFor(findExercise(id)), all = Array.from({ length: 60 }, (_, i) => sample(rig, i / 60)), low = all.reduce((a, b) => (b.hip.y < a.hip.y ? b : a));
    for (const l of low.limbs) assert.ok(knee(l) > (id === "split-squat" ? 48 : 62) && knee(l) < 112, `${id}: knee at ${Math.round(knee(l))}`);
    if (!/split/.test(id)) assert.ok(new Set(all.filter((p) => p.hip.y < low.hip.y + .03).map((p) => p.limbs[0].ankle.z > p.limbs[1].ankle.z)).size === 2, id + " only uses one leg");
  }
});
