import test from "node:test";
import assert from "node:assert/strict";
import { WARMUPS, warmUpFor, warmUpForExercises, warmUpRig, warmUpSeconds, warmUpSteps } from "../src/data/warmups.js";
import { findExercise as find } from "../src/data/exercises.js";
import { sample } from "../src/form/movements.js";
import { lengths } from "../src/form/poses.js";
import { sink } from "./clearance.js";

const bones = [["shoulder", "elbow", "arm"], ["elbow", "grip", "forearm"], ["socket", "knee", "thigh"], ["knee", "ankle", "shin"]];
const joints = (p) => [p.hip, p.shoulder, ...p.limbs.flatMap((l) => [l.elbow, l.grip, l.knee, l.ankle])];

test("a warm-up fits what you're about to train", () => {
  assert.ok(warmUpFor(["chest"]).includes("armcircles") && !warmUpFor(["chest"]).includes("legswing"));
  assert.ok(warmUpFor(["legs"]).includes("legswing") && !warmUpFor(["legs"]).includes("armcircles"));
  for (const picks of [["chest"], ["legs"], ["abs"], ["chest", "legs"], ["core"]]) {
    const ids = warmUpFor(picks);
    assert.equal(ids.length, 4); assert.ok(ids.every((id) => WARMUPS[id])); assert.ok(warmUpSeconds(ids) >= 110 && warmUpSeconds(ids) <= 180);
  }
  assert.deepEqual(warmUpForExercises([{ exId: "treadmill" }], find), []);
  assert.ok(warmUpForExercises([{ exId: "squat-bb" }, { exId: "bench-bb" }], find).includes("squats"));
  assert.deepEqual(warmUpSteps(["legswing"]).map((x) => x.side), ["Left", "Right"]);
});
for (const [id, m] of Object.entries(WARMUPS)) test("Warm-up figure: " + m.name, () => {
  assert.ok(m.cue && m.seconds >= 20);
  for (const side of m.both ? ["Both sides"] : ["Left", "Right"]) for (const female of [false, true]) {
    const rig = warmUpRig(id, side); assert.ok(rig, id);
    if (rig.motion !== "warmup") continue; // shared with exercises and stretches, tested there
    const first = joints(sample(rig, 0, female)), end = joints(sample(rig, 1, female));
    first.forEach((q, i) => assert.ok(q.distanceTo(end[i]) < 1e-6, id + " doesn't loop"));
    let last, travel = 0;
    for (let i = 0; i <= 100; i++) {
      const p = sample(rig, i / 100, female), points = joints(p), tag = `${id} ${side} ${female ? "F" : "M"} at ${i}`;
      for (const limb of p.limbs) {
        for (const [a, b, key] of bones) assert.ok(Math.abs(limb[a].distanceTo(limb[b]) - lengths[key]) < 1e-6, `${tag}: ${key} changes length`);
        assert.ok(limb.ankle.y > .07, `${tag}: foot through the floor ${limb.ankle.y.toFixed(3)}`);
      }
      const { depth, what } = sink(p, female);
      assert.ok(depth <= .02, `${tag}: ${what} by ${Math.round(depth * 1000)} mm`);
      if (last) points.forEach((q, j) => assert.ok(q.distanceTo(last[j]) < .12, tag + " jumps"));
      travel = Math.max(travel, ...points.map((q, j) => q.distanceTo(first[j]))); last = points;
    }
    assert.ok(travel > .12, id + " barely moves");
  }
});
