// Draws many moves on one big picture, a few moments of each side by side, so a person (or an AI) can look them all over.
// Used by scripts/look_at_moves.py. The app never loads this.
import * as T from "three";
import { athlete } from "../src/form/athlete.js";
import { apparatus } from "../src/form/apparatus.js";
import { sample } from "../src/form/movements.js";
import { resolveTiming, rigFor } from "../src/form/catalog.js";
import { modelTarget } from "../src/form/stage.js";
import { group } from "../src/form/shapes.js";
import { v } from "../src/form/poses.js";
import { EXERCISES, findExercise } from "../src/data/exercises.js";
import { library } from "../src/data/stretches.js";
import { stretchRig } from "../src/data/stretchRigs.js";
import { WARMUPS, warmUpRig } from "../src/data/warmups.js";

const canvas = document.createElement("canvas"), renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 30); scene.background = new T.Color(0xeef0f7);
scene.add(new T.HemisphereLight(0xfffaff, 0xd3d5f5, 1.5));
const key = new T.DirectionalLight(0xfffaf6, 2.4); key.position.set(2.6, 5, 3.3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.55, bottom: -1.6, near: .5, far: 12 }); key.shadow.bias = -.00035; key.shadow.normalBias = .004; scene.add(key);
const floor = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: .2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

export const all = () => ({ exercises: EXERCISES.map((e) => e.id), stretches: Object.keys(library), warmups: Object.keys(WARMUPS) });
function find(id) {
  if (library[id]) return { rig: stretchRig(id, "Left"), name: library[id].name, cycles: [0, .14, .5] };
  if (WARMUPS[id]) return { rig: warmUpRig(id, "Left"), name: WARMUPS[id].name, cycles: [0, .25, .5] };
  const e = findExercise(id); if (!rigFor(e)) throw Error("No such move: " + id); return { rig: resolveTiming({ ...rigFor(e) }), name: `${e.name} (${e.equipment})`, cycles: [0, .25, .5] };
}
const corners = (root) => { const out = []; root.updateMatrixWorld(true); root.traverse((o) => { if (!o.isMesh || !o.visible) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const { min, max } = g.boundingBox;
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) out.push(v(x, y, z).applyMatrix4(o.matrixWorld)); }); return out; };

// zoom: "hand" or "foot" closes in on the left hand or foot. turn: degrees added to the usual view.
export function sheet(ids, { size = 200, across = 3, cycles, turn = 0, pitch, zoom, female = false, reach = .34 } = {}) {
  const out = document.createElement("canvas"), pen = out.getContext("2d"), list = ids.map((id) => ({ id, ...find(id) })), shots = cycles?.length ?? 3, rows = Math.ceil(list.length / across);
  out.width = across * (shots * size + 10); out.height = rows * (size + 20); pen.fillStyle = "#fff"; pen.fillRect(0, 0, out.width, out.height); pen.font = "600 13px sans-serif"; renderer.setSize(size, size, false);
  list.forEach(({ rig, name, cycles: usual }, n) => {
    const root = group(scene), body = group(root), gear = group(root), glow = rig.glow && { parts: rig.glow, side: rig.both ? 0 : rig.direction };
    const move = athlete(body, modelTarget(rig), female, glow), use = apparatus(gear, rig, female), x0 = (n % across) * (shots * size + 10), y0 = Math.floor(n / across) * (size + 20), times = cycles || usual;
    const a = (rig.angle + turn) * Math.PI / 180, b = (pitch ?? rig.pitch) * Math.PI / 180, set = (c) => { const p = sample(rig, c, female); move(p); use(p, Math.sin(a) * Math.cos(b)); root.updateMatrixWorld(true); return p; };
    camera.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(7); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    const view = new T.Box3(); for (const c of times) { set(c); for (const p of corners(body)) view.expandByPoint(p.applyMatrix4(camera.matrixWorldInverse)); }
    const s = view.getSize(v()), m = view.getCenter(v()), half = Math.max(s.x, s.y) * .54;
    times.forEach((c, k) => {
      const p = set(c); let x = m.x, y = m.y, r = half;
      if (zoom) { const limb = p.limbs[1], q = (zoom === "foot" ? limb.ankle : limb.grip).clone().applyMatrix4(camera.matrixWorldInverse); x = q.x; y = q.y; r = reach; }
      Object.assign(camera, { left: x - r, right: x + r, top: y + r, bottom: y - r }); camera.updateProjectionMatrix(); renderer.render(scene, camera); pen.drawImage(canvas, x0 + k * size, y0 + 20);
    });
    pen.fillStyle = "#111"; pen.fillText(`${n + 1}. ${name}`.slice(0, 78), x0 + 4, y0 + 15);
    root.removeFromParent(); root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  });
  return out.toDataURL("image/jpeg", .86);
}
