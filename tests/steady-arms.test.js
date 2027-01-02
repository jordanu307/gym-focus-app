// Arms and hands may only turn as fast as the move itself. A straight arm used to spin at random between frames.
import test from "node:test";
import assert from "node:assert/strict";
import { Matrix4, Quaternion } from "three";
import { EXERCISES } from "../src/data/exercises.js";
import { library } from "../src/data/stretches.js";
import { stretchRig } from "../src/data/stretchRigs.js";
import { WARMUPS, warmUpRig } from "../src/data/warmups.js";
import { rigFor } from "../src/form/catalog.js";
import { sample } from "../src/form/movements.js";
import { armFacing } from "../src/form/athlete.js";
import { modelTarget } from "../src/form/stage.js";

const FRAMES = 240, LIMIT = 1250, HAND = 2600; // degrees per second: about as fast as a sprinter's arm, and a wrist snapping as it throws
const turn = (from, to, facing) => {
  const y = to.clone().sub(from).normalize(), x = y.clone().cross(facing).normalize();
  return { y, q: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y))) };
};
const pieces = (pose, curl) => pose.limbs.flatMap((l) => {
  const f = armFacing(l, curl, pose);
  // The hand: where the fingers point and the palm faces, or the handle it's closed around.
  const fore = l.grip.clone().sub(l.elbow).normalize(), hand = l.fingers ? turn(l.grip, l.grip.clone().add(l.fingers), l.palm) : turn(l.elbow, l.grip, (l.hold || l.axis).clone().cross(fore));
  return [turn(l.elbow, l.shoulder, f.upper), turn(l.grip, l.elbow, f.lower), { ...hand, limit: HAND / LIMIT }];
});
function fastest(rig) {
  const seconds = (rig.duration || 2400) / FRAMES / 1000;
  let last, most = 0;
  for (let i = 0; i <= FRAMES; i++) {
    const now = pieces(sample(rig, i / FRAMES, false), modelTarget(rig) === "curl");
    if (last) now.forEach((p, j) => { const spin = p.q.angleTo(last[j].q) - p.y.angleTo(last[j].y); assert.ok(!Number.isNaN(spin), rig.name + " has no direction"); most = Math.max(most, spin * 180 / Math.PI / seconds / (p.limit || 1)); });
    last = now;
  }
  return most;
}
const check = (list) => { const bad = list.filter(([, rig]) => rig).map(([name, rig]) => [name, Math.round(fastest(rig))]).filter(([, n]) => n > LIMIT); assert.deepEqual(bad, []); };

test("arms stay steady in every warm-up", () => check(Object.keys(WARMUPS).flatMap((id) => ["Left", "Right"].map((side) => [id, warmUpRig(id, side)]))));
test("arms stay steady in every stretch", () => check(Object.keys(library).flatMap((id) => ["Left", "Right"].map((side) => [id, stretchRig(id, side)]))));
test("arms stay steady in every exercise", () => check(EXERCISES.map((e) => [e.name, rigFor(e)])));
