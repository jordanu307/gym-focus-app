// When someone lies down, their back has to rest on the bench or the floor: not float above it and not sink in.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { athlete } from "../src/form/athlete.js";
import { apparatus } from "../src/form/apparatus.js";
import { sample } from "../src/form/movements.js";
import { rigFor } from "../src/form/catalog.js";
import { modelTarget } from "../src/form/stage.js";
import { EXERCISES } from "../src/data/exercises.js";

// Held up by something else on purpose, or only the shoulders touch.
const AWAY = new Set(["bwHang", "ball", "straps", "climbing", "bbSissy", "balance", "twist", "heel", "hip", "elastic"]);
// These start with the chest lifted or the body turned.
const LIFTED = new Set(["fx-air_bike", "fx-bosu_ball_cable_crunch_with_side_bends", "fx-decline_oblique_crunch", "fx-extended_range_one-arm_kettlebell_floor_press", "fx-platform_hamstring_slides"]);
const ray = new T.Raycaster();
// How far the surface is past the skin of the back, in millimetres, at a height along the spine.
function gap(p, back, gear, y) {
  const from = p.hip.clone().addScaledVector(p.up, y), dir = p.front.clone().negate().normalize(), side = p.up.clone().cross(p.front).normalize();
  let skin = 0, surface = dir.y < -.2 ? from.y / -dir.y : Infinity;
  for (const off of [0, -.05, .05]) {
    ray.set(from.clone().addScaledVector(side, off), dir); ray.far = .24; for (const h of ray.intersectObjects(back, false)) skin = Math.max(skin, h.distance);
    ray.far = .4; for (const h of ray.intersectObjects(gear, false)) surface = Math.min(surface, h.distance);
  }
  return Math.round((surface - skin) * 1000);
}
test("nobody floats over the bench or sinks into it", () => {
  let checked = 0;
  for (const e of EXERCISES) for (const female of [false, true]) {
    const r = rigFor(e), p = sample(r, 0, female);
    if (AWAY.has(r.motion) || LIFTED.has(e.id) || !(p.front.y > .5) || p.hip.y > 1.1) continue;
    const body = new T.Group(), gear = new T.Group(), move = athlete(body, modelTarget(r), female), rig = apparatus(gear, r, female);
    move(p); rig(p, 0); body.updateMatrixWorld(true); gear.updateMatrixWorld(true);
    const back = [], solid = []; body.children[0].traverse((o) => { if (o.isMesh) { o.material.side = T.DoubleSide; back.push(o); } }); gear.traverse((o) => { if (o.isMesh && o.visible && !o.material.transparent) { o.material.side = T.DoubleSide; solid.push(o); } });
    const blades = gap(p, back, solid, .5), middle = gap(p, back, solid, .38);
    assert.ok(blades > -22 && blades < 20 && middle > -25 && middle < 20, `${e.id} ${female ? "woman" : "man"}: shoulder blades ${blades} mm, middle of the back ${middle} mm`); checked++;
  }
  assert.ok(checked > 200, String(checked));
});
