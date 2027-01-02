// Takes the little exercise pictures (public/moves) with the same 3D model as the demos. Only used by
// scripts/make_pictures.py on a computer; the app itself just shows the finished images.
import * as T from "three";
import { athlete, working } from "../src/form/athlete.js";
import { apparatus } from "../src/form/apparatus.js";
import { sample } from "../src/form/movements.js";
import { resolveTiming, rigFor } from "../src/form/catalog.js";
import { modelTarget } from "../src/form/stage.js";
import { group } from "../src/form/shapes.js";
import { v } from "../src/form/poses.js";
import { EXERCISES, findExercise } from "../src/data/exercises.js";
import { WARMUPS, warmUpRig } from "../src/data/warmups.js";

export const ids = () => EXERCISES.map((e) => e.id);
const canvas = document.createElement("canvas");
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0, 0);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 30);
scene.add(new T.HemisphereLight(0xfffaff, 0xd3d5f5, 1.7));
const key = new T.DirectionalLight(0xfffaf6, 2.2); key.position.set(2.6, 5, 3.3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.55, bottom: -1.6, near: .5, far: 12 }); key.shadow.bias = -.00035; key.shadow.normalBias = .004; key.shadow.radius = 4; scene.add(key);
const rim = new T.DirectionalLight(0xd5deff, 2.3); rim.position.set(-2, 3, -3); scene.add(rim);
const floor = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: .16, color: 0x2e3156 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
// Brighter than in the demo, because these are seen at the size of a fingernail.
working.color.set(0x5b34ff); working.emissive = new T.Color(0x4a1fff); working.emissiveIntensity = .55;

const flat = (c) => new T.MeshBasicMaterial({ color: c });
const XRAY = new T.MeshBasicMaterial({ color: 0x5b34ff, transparent: true, opacity: .42, depthTest: false, depthWrite: false });
const RED = flat(0xff0000), GREEN = flat(0x00ff00), BLUE = flat(0x0000ff);
const corners = (root) => { const out = []; root.updateMatrixWorld(true); root.traverse((o) => { if (!o.isMesh || !o.castShadow || !o.visible) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const { min, max } = g.boundingBox;
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) out.push(v(x, y, z).applyMatrix4(o.matrixWorld)); }); return out; };

function aim(yaw, pitch) {
  const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180;
  camera.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(7); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  return Math.sin(a) * Math.cos(b);
}
const box = (points) => { const b = new T.Box3(), c = v(); points.forEach((p) => b.expandByPoint(c.copy(p).applyMatrix4(camera.matrixWorldInverse))); return b; };

// Frame the person first. Tall cable towers and long bars may run off the edge.
function frame(person, all, loose) {
  const p = box(person), a = box(all), ps = p.getSize(v()), as = a.getSize(v()), pc = p.getCenter(v()), ac = a.getCenter(v());
  const need = Math.max(ps.x, ps.y), whole = Math.max(as.x, as.y), side = Math.min(whole, need * loose) * 1.05, room = (x, half) => Math.max(0, half - x / 2);
  const slide = (from, to, limit) => from + Math.max(-limit, Math.min(limit, to - from));
  const x = slide(pc.x, ac.x, room(ps.x * 1.04, side / 2)), y = slide(pc.y, ac.y, room(ps.y * 1.04, side / 2));
  Object.assign(camera, { left: x - side / 2, right: x + side / 2, top: y + side / 2, bottom: y - side / 2 }); camera.updateProjectionMatrix();
}

// How much of the person and of the working muscle you can see from here.
function look(body, gear) {
  const kept = new Map(), swap = (root, pick) => root.traverse((o) => { if (o.isMesh) { kept.set(o, o.material); o.material = pick(o); } });
  swap(body, (o) => (o.material === working ? GREEN : RED)); swap(gear, () => BLUE); floor.visible = false; renderer.shadowMap.autoUpdate = false;
  renderer.setSize(96, 96, false); renderer.render(scene, camera);
  const gl = renderer.getContext(), px = new Uint8Array(96 * 96 * 4); gl.readPixels(0, 0, 96, 96, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let muscle = 0, person = 0; for (let i = 0; i < px.length; i += 4) { if (px[i + 1] > 128) { muscle++; person++; } else if (px[i] > 128) person++; }
  kept.forEach((m, o) => { o.material = m; }); floor.visible = true; renderer.shadowMap.autoUpdate = true;
  return { muscle, person };
}

// Muscles on the back of the body are fine to see from behind. Everything else stays near the front.
const BEHIND = new Set(["Lats", "Upper back", "Lower back", "Traps", "Hamstrings", "Glutes", "Calves", "Triceps", "Abductors"]);
// Lying down, a turned view stops looking like the exercise, so those barely turn.
const LYING = [0, 15, -15, 30, -30], TURNS = [0, 20, -20, 40, -40, 60, -60], FAR = [80, -80, 105, -105, 130, -130, 155, -155];
// The moment that shows a move best: the bottom of a squat, the top of a curl. Lunges switch legs, so they're at the bottom sooner.
const peakOf = (rig) => (rig.motion === "walk" ? .28 : rig.motion === "split" && (rig.has("step") || rig.has("reverse")) ? .23 : .46);
export function picture(id, options) {
  const root = group(scene);
  try { return take(root, id, options); } finally { root.removeFromParent(); root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
}
function take(root, id, { size = 192, cycle, yaw, pitch, loose = 1.2, gearOnly = false, female = false, quality = .82, view } = {}) {
  const warm = id.startsWith("warm-") && id.slice(5), e = warm ? { target: WARMUPS[warm].glow?.[0] } : findExercise(id), rig = warm ? warmUpRig(warm, "Left") : resolveTiming({ ...rigFor(e) }), body = group(root), gear = group(root);
  const move = athlete(body, modelTarget(rig), female, rig.glow && { parts: rig.glow, side: rig.both ? 0 : rig.direction }), use = apparatus(gear, rig, female);
  const PEAK = peakOf(rig);
  body.traverse((o) => { if (o.isMesh && o.material === working) o.scale.multiplyScalar(1.1); });
  let pose; const set = (t) => { pose = sample(rig, t, female); }, draw = (side) => { move(pose); use(pose, side); root.updateMatrixWorld(true); };
  let best = view || { d: 0, t: cycle ?? PEAK, tilt: pitch ?? rig.pitch };
  if (!view && yaw == null && !gearOnly) {
    set(PEAK); draw(aim(rig.angle, rig.pitch));
    const shape = box(corners(body)).getSize(v()), lying = shape.x > shape.y * 1.2;
    const views = [], turns = lying ? LYING : BEHIND.has(e.target) ? [...TURNS, ...FAR] : TURNS;
    const scan = (t, tilt) => { set(t); draw(0); const mine = corners(body), all = corners(root); for (const d of turns) { aim(rig.angle + d, tilt); frame(mine, all, loose); views.push({ d, t, tilt, ...look(body, gear) }); } };
    scan(PEAK, rig.pitch);
    let most = Math.max(...views.map((x) => x.muscle));
    if (most < 70) { scan(PEAK, 4); scan(.25, rig.pitch); most = Math.max(...views.map((x) => x.muscle)); }
    const full = Math.max(...views.map((x) => x.person));
    // Seeing the muscle matters most, then the whole person, then staying close to the demo's own view.
    const score = (x) => Math.min(1, x.muscle / Math.max(30, .6 * most)) + .9 * x.person / full - Math.abs(x.d) / 260 - Math.abs(x.tilt - rig.pitch) / 90 - (x.t === PEAK ? 0 : .12);
    if (most >= 8) best = views.reduce((a, b) => (score(b) > score(a) ? b : a));
  }
  set(best.t); draw(aim((yaw ?? rig.angle) + best.d, best.tilt));
  // The working muscle glows faintly through whatever is in front of it.
  const glow = []; body.traverse((o) => { if (o.isMesh && o.material === working) glow.push(o); });
  for (const o of glow) { const x = new T.Mesh(o.geometry, XRAY); x.renderOrder = 9; o.add(x); }
  if (gearOnly) { body.visible = false; body.traverse((o) => { o.castShadow = false; }); }
  frame(gearOnly ? corners(gear) : corners(body), corners(root), gearOnly ? 1 : loose);
  renderer.setSize(size, size, false); renderer.render(scene, camera);
  const url = canvas.toDataURL("image/webp", quality);
  return { url, view: { d: best.d, t: best.t, tilt: best.tilt }, muscle: best.muscle ?? 0 };
}
