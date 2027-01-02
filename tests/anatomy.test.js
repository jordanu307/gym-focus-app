// The figure has to move like a person: palms on the side they can be on, wrists and ankles that bend as far as real ones
// do, soles at the bottom of the feet, and weights that actually move. Angles come from tests/anatomy.js.
import test from "node:test";
import assert from "node:assert/strict";
import { EXERCISES } from "../src/data/exercises.js";
import { library } from "../src/data/stretches.js";
import { stretchRig } from "../src/data/stretchRigs.js";
import { WARMUPS, warmUpRig } from "../src/data/warmups.js";
import { rigFor } from "../src/form/catalog.js";
import { sample } from "../src/form/movements.js";
import { turnsFreely } from "../src/form/hands.js";
import { ankleOf, curls, wristOf } from "./anatomy.js";

const moves = EXERCISES.map((e) => [e, rigFor(e)]).filter(([, rig]) => rig);
const others = [...Object.keys(library).flatMap((id) => ["Left", "Right"].map((side) => [id + " " + side, stretchRig(id, side)])),
  ...Object.keys(WARMUPS).flatMap((id) => ["Left", "Right"].map((side) => [id + " " + side, warmUpRig(id, side)]))];
// Every hand, at some moments of the rep, with what's wrong with it.
const look = (list, steps, check) => list.flatMap(([move, rig]) => {
  for (const female of [false, true]) for (let i = 0; i < steps; i++) {
    const pose = sample(rig, i / steps, female);
    for (const limb of pose.limbs) { const wrong = check(limb, pose, rig, move); if (wrong) return [`${move.id || move} at ${(i / steps).toFixed(2)}: ${wrong}`]; }
  }
  return [];
});

test("palms stay on the side a forearm can turn to", () => assert.deepEqual(look(moves, 16, (limb, pose, rig) => {
  const { elbow, twist } = wristOf(limb, curls(rig), pose), spare = elbow > 48 ? 24 : 52;
  return !limb.fingers && elbow > 20 && (twist < -spare || twist > 180 + spare) && `palm turned ${Math.round(twist)}`;
}), []));
test("wrists stay close to straight on everything held", () => assert.deepEqual(look(moves, 16, (limb, pose, rig) => {
  if (limb.fingers || limb.flex) return false;
  const { off } = wristOf(limb, curls(rig), pose); return off > 30 && `wrist bent ${Math.round(off)}`;
}), []));
test("curls have the palms up, hammer curls have the thumbs up", () => {
  const bad = [];
  for (const [move, rig] of moves) {
    const hammer = /hammer curl/i.test(move.name), curl = /curl/i.test(move.name) && !/reverse|leg|hamstring|zottman|wrist|finger|nordic|ball/i.test(move.name);
    if (!hammer && !curl) continue;
    let most; for (let i = 0; i < 16; i++) for (const limb of sample(rig, i / 16).limbs) { if (limb.fingers) continue; const w = wristOf(limb, curls(rig), sample(rig, i / 16)); if (!most || w.elbow > most.elbow) most = w; }
    if (!most || (hammer ? Math.abs(most.twist - 90) > 25 : most.twist > 50)) bad.push([move.name, most && Math.round(most.twist)]);
  }
  assert.deepEqual(bad, []);
});
test("feet are never on backwards or upside down", () => assert.deepEqual([...look(moves, 12, foot), ...look(others, 24, foot)], []));
function foot(limb, pose) {
  const { knee, point, tip } = ankleOf(limb, pose);
  return knee < 110 && (point > 120 || point < -92) && `toes point ${Math.round(point)}, knee ${Math.round(knee)}` || Math.abs(tip) > 80 && `rolled ${Math.round(tip)}`;
}
test("hands in stretches bend like real ones", () => assert.deepEqual(look(others, 24, (limb, pose) => {
  const { elbow, twist, ext, dev } = wristOf(limb, false, pose), spare = elbow > 48 ? 38 : 78;
  return (twist < -spare || twist > 180 + spare) && `palm turned ${Math.round(twist)}` || Math.abs(ext) > 95 && `wrist bent ${Math.round(ext)}` || Math.abs(dev) > 58 && `wrist tipped ${Math.round(dev)}`;
}), []));
test("every exercise moves, unless it's a hold", () => {
  const still = moves.filter(([, rig]) => {
    const points = (p) => [p.hip, ...p.limbs.flatMap((l) => [l.grip, l.elbow, l.knee, l.ankle])], start = points(sample(rig, 0));
    return ![.15, .3, .5, .7].some((t) => points(sample(rig, t)).some((q, i) => q.distanceTo(start[i]) > .02) || Math.abs((sample(rig, t).limbs[1].shoe || 0) - (sample(rig, 0).limbs[1].shoe || 0)) > .2);
  }).map(([e]) => e.name);
  assert.deepEqual(still.filter((name) => !/plank|isometric|hold|bridge|wall sit|balance|neck|wrist|farmer|pronation|supination|finger|grip|pinch|hand squeeze/i.test(name)), []);
});
test("a dumbbell or a cable handle turns with the hand that holds it", () => assert.deepEqual(look(moves.filter(([, rig]) => turnsFreely(rig)), 8, (limb) => {
  if (!limb.hold || limb.fingers) return false;
  const apart = limb.hold.angleTo(limb.axis) * 180 / Math.PI; return Math.min(apart, 180 - apart) > 2 && "handle out of the hand";
}), []));
test("the five original moves work without the exercise list around them", () => {
  for (const id of ["bench", "squat", "curl", "lat", "hip"]) for (const limb of sample({ id }, .3).limbs) assert.ok(limb.grip.length() > 0, id);
});
