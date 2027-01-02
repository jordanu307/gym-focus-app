import test from "node:test";
import assert from "node:assert/strict";
import { Box3, Group, Triangle, Vector3 } from "three";
import { EXERCISES } from "../src/data/exercises.js";
import { apparatus } from "../src/form/apparatus.js";
import { athlete } from "../src/form/athlete.js";
import { rigFor } from "../src/form/catalog.js";
import { sample } from "../src/form/movements.js";
import { modelTarget } from "../src/form/stage.js";

const demos = [
  "fx-lying_cambered_barbell_row", "fx-straight_bar_bench_mid_rows",
  "fx-front_box_jump", "fx-dumbbell_seated_box_jump",
  "fx-box_jump_multiple_response", "fx-side_hop-sprint",
];

// Test each solid separately. A single box around the whole bench or the
// cambered bar would fill the open spaces the bar passes through.
function solids(root) {
  const boxes = [];
  root.traverseVisible(obj => {
    if (obj.isMesh && obj.castShadow) boxes.push(new Box3().setFromObject(obj, true));
  });
  return boxes;
}

// Look at the actual surface, including edges that cross a corner even if
// both endpoints are outside. Permit half a millimeter at contact surfaces.
const tolerance = .0005;
function checkSurface(root, fixed, weights, pose, label, platform) {
  const bounds = new Box3(), face = new Box3(), tri = new Triangle(), p = new Vector3();
  const regions = [...fixed, ...weights];
  const support = new Set();
  root.traverseVisible(mesh => {
    if (!mesh.isMesh || !mesh.castShadow) return;
    const { geometry, matrixWorld } = mesh;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    bounds.copy(geometry.boundingBox).applyMatrix4(matrixWorld);
    const near = regions.filter(box => bounds.intersectsBox(box));
    const { position } = geometry.attributes;
    if (bounds.min.y < 0 || (platform && bounds.min.y <= platform.max.y + .001)) {
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i).applyMatrix4(matrixWorld);
        assert.ok(p.y >= -tolerance, label + " below floor");
        if (platform && p.y <= platform.max.y + .001) {
          assert.ok(p.x >= platform.min.x && p.x <= platform.max.x &&
            p.z >= platform.min.z && p.z <= platform.max.z, label + " shoe overhang");
          support.add(Math.sign(p.x));
        }
      }
    }
    if (!near.length) return;
    const index = geometry.index;
    const vertex = (out, i) => out.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrixWorld);
    for (let i = 0; i < (index || position).count; i += 3) {
      vertex(tri.a, i);
      vertex(tri.b, i + 1);
      vertex(tri.c, i + 2);
      face.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c);
      for (const box of near) {
        if (!box.intersectsBox(face) || !box.intersectsTriangle(tri)) continue;
        // The hands wrap around the handles. Only exempt that small region.
        if (weights.includes(box) && pose.limbs.some(({ grip, fingers }) =>
          [tri.a, tri.b, tri.c].every(v => v.distanceTo(grip) < (fingers ? .14 : .08)))) continue;
        assert.fail(label + (weights.includes(box) ? " intersects weight" : " intersects fixed equipment") +
          " at " + tri.getMidpoint(p).toArray().map(x => x.toFixed(3)));
      }
    }
  });
  if (platform) assert.ok(support.has(-1) && support.has(1), label + " both feet planted");
}

for (const id of demos) test(id + " clears equipment through a full rep", () => {
  const rig = rigFor(EXERCISES.find(e => e.id === id));
  for (const female of [false, true]) {
    const person = new Group(), equipment = new Group();
    const move = athlete(person, modelTarget(rig), female), draw = apparatus(equipment, rig, female);
    const frame = equipment.getObjectByName("stationary");
    const moving = equipment.children.find(group => group !== frame);
    equipment.updateMatrixWorld(true);
    const fixed = solids(frame);
    assert.ok(fixed.length);
    const platform = id === "fx-straight_bar_bench_mid_rows" && fixed[0].clone();
    fixed.forEach(box => box.expandByScalar(-tolerance));
    let landed = false, crossed = false, returned = false, sprinted = false;
    for (let i = 0; i <= 240; i++) {
      const pose = sample(rig, i / 240, female);
      move(pose);
      draw(pose, 0);
      person.updateMatrixWorld(true);
      equipment.updateMatrixWorld(true);
      const label = [id, female ? "female" : "male", i].join(" ");
      const weights = solids(moving).map(box => box.expandByScalar(-tolerance));
      if (rig.gear !== "Other") assert.ok(weights.length, label + " missing weight");
      checkSurface(moving, fixed, [], pose, label);
      checkSurface(person, fixed, weights, pose, label, platform);
      if (pose.limbs.every(({ ankle }) => ankle.z > .5 && Math.abs(ankle.y - fixed[0].max.y - .087) < .001)) landed = true;
      if (pose.hip.x > .8) crossed = true;
      if (crossed && pose.hip.x < .05) returned = true;
      if (returned && pose.hip.z > 2) sprinted = true;
    }
    if (rig.motion === "jumpBox") assert.ok(landed, "both feet land on the box");
    if (id === "fx-side_hop-sprint") assert.ok(sprinted, "hop across, hop back, sprint forward");
  }
});

const obstacles = new Set([
  "fx-barbell_step_ups", "fx-dumbbell_step_ups", "fx-step-up_with_knee_raise",
  "fx-bench_sprint", "fx-bench_jump", "fx-lateral_box_jump", "fx-linear_depth_jump",
  "fx-quick_leap", "fx-side_to_side_box_shuffle", "fx-single-leg_lateral_hop",
]);
const floorMoves = new Set([
  "fx-burpees", "fx-drop_push", "fx-hip_extension_with_bands", "fx-one-legged_cable_kickback",
  "fx-mountain_climbers", "fx-push_up_to_side_plank", "fx-rocking_standing_calf_raise",
  "fx-single_leg_butt_kick", "fx-kneeling_jump_squat", "fx-hyperextensions_with_no_hyperextension_bench",
  "fx-side_jackknife", "fx-spider_crawl", "fx-platform_hamstring_slides", "fx-hip_lift_with_band",
]);
const passes = new Set([
  "fx-lunge_pass_through", "fx-kettlebell_pass_between_the_legs", "fx-kettlebell_sumo_high_pull",
]);
const throws = new Set(["mbKneelPush", "mbBackward", "mbOverhead", "mbSlam", "mbTwist", "mbSupine"]);
const floorFamilies = new Set(["leglift", "kbFloorPress", "kbGetUp"]);

// A box around a ball would report spurious contacts at the corners.
// Check the rendered sphere against the athlete, except the hands catching it.
function checkBall(person, ball, pose, label) {
  const point = new Vector3(), bounds = new Box3();
  const sphere = ball.geometry.boundingSphere.clone().applyMatrix4(ball.matrixWorld);
  // Kettlebells are ellipsoids. Use the world sphere only to reject
  // distant meshes, then check the actual hull in its own coordinates.
  const inverse = ball.matrixWorld.clone().invert();
  const local = new Vector3();
  const radius = ball.geometry.boundingSphere.radius * (1 - tolerance / sphere.radius);
  person.traverseVisible(mesh => {
    if (!mesh.isMesh || !mesh.castShadow) return;
    const { geometry, matrixWorld } = mesh;
    if (!bounds.copy(geometry.boundingBox).applyMatrix4(matrixWorld).intersectsSphere(sphere)) return;
    const vertices = geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i).applyMatrix4(matrixWorld);
      if (local.copy(point).applyMatrix4(inverse).lengthSq() >= radius * radius) continue;
      if (pose.limbs.some(l => l.grip.distanceTo(point) < .08)) continue;
      // An open hand is longer: its fingers may press up to 2 cm into the ball as it's caught or let go.
      if ((radius - Math.sqrt(local.lengthSq())) * sphere.radius / radius < .02 && pose.limbs.some(l => l.fingers && l.grip.distanceTo(point) < .14)) continue;
      assert.fail(label + " inside load at " + point.toArray().map(x => x.toFixed(3)));
    }
  });
}

for (const exercise of EXERCISES) {
  const { id } = exercise;
  const rig = rigFor(exercise);
  const obstacle = obstacles.has(id), throwing = throws.has(rig.motion), passing = passes.has(id);
  if (!obstacle && !throwing && !passing && !floorMoves.has(id) && !floorFamilies.has(rig.motion)) continue;
  test(id + " clears " + (obstacle ? "obstacle" : throwing ? "medicine ball" : passing ? "kettlebell" : "floor"), () => {
    for (const female of [false, true]) {
      const person = new Group(), equipment = new Group();
      const move = athlete(person, modelTarget(rig), female), draw = apparatus(equipment, rig, female);
      const frame = equipment.getObjectByName("stationary");
      const fixed = obstacle ? solids(frame).map(box => box.expandByScalar(-tolerance)) : [];
      if (obstacle) assert.ok(fixed.length, "missing obstacle");
      let ball;
      if (throwing || passing) {
        equipment.children.find(g => g !== frame).traverseVisible(mesh => {
          if (mesh.geometry?.type === "SphereGeometry") ball = mesh;
        });
        assert.ok(ball, "missing load");
        ball.geometry.computeBoundingSphere();
      }
      for (let i = 0; i <= 120; i++) {
        const pose = sample(rig, i / 120, female);
        move(pose);
        draw(pose, 0);
        person.updateMatrixWorld(true);
        equipment.updateMatrixWorld(true);
        const label = [id, female ? "female" : "male", i].join(" ");
        checkSurface(person, fixed, [], pose, label);
        if (ball) checkBall(person, ball, pose, label);
      }
    }
  });
}

test("Power Stairs lifts the plates clear and sets them on the step", () => {
  const rig = rigFor(EXERCISES.find(e => e.id === "fx-power_stairs"));
  for (const female of [false, true]) {
    const equipment = new Group(), draw = apparatus(equipment, rig, female);
    const frame = equipment.getObjectByName("stationary");
    const steps = solids(frame).map(box => box.expandByScalar(-tolerance));
    assert.equal(steps.length, 2);
    const load = equipment.children.find(g => g !== frame);
    for (let i = 0; i <= 120; i++) {
      const pose = sample(rig, i / 120, female);
      draw(pose, 0);
      equipment.updateMatrixWorld(true);
      checkSurface(load, steps, [], pose, "Power Stairs " + i);
      if (i === 60) {
        const base = new Box3().setFromObject(load, true);
        assert.ok(Math.abs(base.min.y - steps[0].max.y) < .001);
        assert.ok(base.min.z >= steps[0].min.z && base.max.z <= steps[0].max.z);
      }
    }
  }
});
