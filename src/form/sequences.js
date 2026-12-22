// Keyframed whole-body motions: Olympic lifts, kettlebell ballistics, jumps,
// throws and carries. Each key fixes the body at one moment of the rep. Between
// keys the body eases from one key to the next, and knees and elbows are solved
// with the same two-bone joint as every other motion, so bones never stretch.
// Units are metres and radians. +z is the athlete's front, +y is up, x is right.
import { Euler } from "three";
import { joint, lengths, v, sides } from "./poses.js";
import { FAMILIES } from "./families.js";

const { arm, forearm, thigh, shin, torso } = lengths;
const ARM = arm + forearm - .002, LEG = thigh + shin - .002;
const { sin, cos } = Math;
const ease = x => x * x * (3 - 2 * x);
const mix = (a, b, f) => a + (b - a) * f;
const mixArr = (a, b, f) => a.map((x, i) => mix(x, b[i], f));

// Key fields. A missing field carries over from the key before it.
//   t      moment in the rep, 0 to 1 (the last key is joined back to the first)
//   hip    [y, z] in the world, or legs [shank, femur]: angles from vertical that
//          place the hips above the feet. With reach, the femur is solved so the
//          arms are that fraction of full length to the hands (straight-arm pulls).
//   tilt   torso lean: 0 upright, negative forward, positive back. turn twists
//          the waist, lean bends the torso sideways (positive toward the right).
//   feet   [x, y, z, pitch] for both feet or [[left], [right]]. x is outward from the
//          middle, y and z place the ankle with the foot flat, pitch lifts the heel.
//   knee   pole the knee bends toward, [x out, y, z] or one per side.
//   hands  where each hand is: ["w", x, y, z] world, ["s", x, y, z] from its own
//          shoulder, ["b", up, front, out] from the middle of the shoulders along the
//          torso, ["o", out, height, z] above the shoulders, ["h", x, y, z] from the hips,
//          ["r", x, fraction, z] hanging below the shoulder with the arm at that fraction of full reach.
//   elbow  pole each elbow bends toward. grip "x" overhand, "u" underhand, "n" neutral,
//          "z" upright, or the direction of the handle as [x out, y, z].
//   kb     kettlebell: 0 continues past the hand along the forearm (hanging, or bottoms-up
//          when the forearm points up), 1 rests on the back of the forearm.
//   palm   1 when the ball of the kettlebell sits in the open palm, handle up; -1 when the
//          bell hangs straight down from the hands (held by the horns).
//   hold   which hand holds a single kettlebell: 0 left, 1 right, 0.5 both (between them).
//   scap   [lift, reach] shoulder blade movement in metres: up along the torso and forward.
//   footRoll  rolls both shoes about their length (radians), for a body lying on its side.
//   cross  true (or one per arm) when an arm reaches across the body, so its elbow may
//          sit inside the shoulder; otherwise elbows are kept from folding inward.
//   yaw    turns the whole athlete about the vertical; place [x, z] moves the athlete's
//          own spot in the room. Keys are written as if the athlete faced +z at (0, 0).
//   hip    may carry a third number, a sideways shift (positive to the right).
//   ball   [x, y, z] of a thrown ball when it isn't in the hands, or null.
const DEFAULTS = {
  tilt: 0, turn: 0, lean: 0, head: 0,
  feet: [.142, .087, .04, 0], knee: [.14, .62, 1],
  hands: ["s", .03, -.62, .06], elbow: [.3, -1, -.25], grip: "x", kb: 0, ball: null,
};
const pair = x => Array.isArray(x[0]) || (Array.isArray(x[0]) === false && typeof x[0] === "object" && x[0] !== null) ? x : [x, x];
const handPair = h => Array.isArray(h[0]) ? h : [h, h];

function frame(tilt, turn, lean) {
  const torsoTurn = new Euler(-tilt, turn, lean, "XYZ"), pelvis = new Euler(-tilt, 0, lean, "XYZ");
  return {
    up: v(0, 1, 0).applyEuler(torsoTurn),
    front: v(0, 0, 1).applyEuler(torsoTurn),
    across: v(1, 0, 0).applyEuler(torsoTurn),
    hipAcross: v(1, 0, 0).applyEuler(pelvis),
  };
}
function ankleOf(f, s) {
  const [x, y, z, p = 0] = f;
  // Lifting the heel pivots the foot about the ball of the foot, 0.192 m ahead of the ankle.
  return { ankle: v(x * s, y - .087 + .087 * cos(p) + .192 * sin(p), z + .192 - .192 * cos(p) + .087 * sin(p)), shoe: p };
}
function body(k, hip, female) {
  const width = female ? .181 : .206, pelvis = female ? .107 : .096;
  const F = frame(k.tilt, k.turn, k.lean);
  const center = hip.clone().addScaledVector(F.up, torso);
  const sh = sides.map(s => center.clone().addScaledVector(F.across, width * s));
  const sockets = sides.map(s => hip.clone().addScaledVector(F.hipAcross, pelvis * s));
  return { ...F, hip, center, sh, sockets };
}
function handAt(spec, s, B) {
  const [mode, a = 0, b = 0, c = 0] = spec;
  if (mode === "w") return v(a * s, b, c);
  if (mode === "s") return B.sh[s > 0 ? 1 : 0].clone().add(v(a * s, b, c));
  if (mode === "b") return B.center.clone().addScaledVector(B.up, a).addScaledVector(B.front, b).addScaledVector(B.across, c * s);
  if (mode === "o") return v(a * s, B.center.y + b, B.center.z + c);
  if (mode === "h") return B.hip.clone().add(v(a * s, b, c));
  if (mode === "r") {
    // Hanging arm at a fraction of full reach: hand at bar half-width a, b of full arm length, c forward.
    const S = B.sh[s > 0 ? 1 : 0], dx = a * s - S.x;
    return v(a * s, S.y - Math.sqrt(Math.max(0, (b * ARM) ** 2 - dx * dx - c * c)), S.z + c);
  }
  throw new Error("Unknown hand " + mode);
}
const feetOf = k => pair(k.feet).map((f, i) => ankleOf(f, sides[i]));
function fitLegs(hip, k, female) {
  // Lower the hips just enough that both legs reach their feet.
  const feet = feetOf(k);
  for (let pass = 0; pass < 3; pass++) {
    const B = body(k, hip, female);
    let drop = 0;
    B.sockets.forEach((socket, i) => {
      const d = socket.clone().sub(feet[i].ankle);
      const flat = Math.hypot(d.x, d.z);
      if (d.length() > LEG) drop = Math.max(drop, d.y - Math.sqrt(Math.max(0, LEG * LEG - flat * flat)) + 1e-4);
    });
    if (!drop) break;
    hip.y -= drop;
  }
  return hip;
}
function resolve(k, female) {
  const feet = feetOf(k);
  const mid = feet[0].ankle.clone().lerp(feet[1].ankle, .5);
  const fromLegs = (shank, femur) => v(0, mid.y + shin * cos(shank) + thigh * cos(femur), mid.z + shin * sin(shank) - thigh * sin(femur));
  let hip;
  if (k.hip) hip = v(k.hip[2] || 0, k.hip[0], k.hip[1]);
  else {
    const [shank, femur] = k.legs;
    if (k.reach) {
      // Search the femur angle that leaves the arms at the asked fraction of full reach.
      let best, err = Infinity;
      for (let i = 0; i <= 240; i++) {
        const f = .02 + i * (2.3 / 240);
        const h = fitLegs(fromLegs(shank, f), k, female);
        const B = body(k, h, female);
        const reach = Math.max(...sides.map((s, j) => B.sh[j].distanceTo(handAt(handPair(k.hands)[j], s, B))));
        const e = Math.abs(reach - k.reach * ARM);
        if (e < err) { err = e; best = h; }
      }
      hip = best;
    } else hip = fromLegs(shank, femur);
  }
  return fitLegs(hip, k, female);
}

// Every key becomes a list of numbers; each number follows a monotone cubic curve
// through the keys (Fritsch-Carlson), so motion flows through a key unless that key
// is a turning point, where it comes to a stop. Nothing overshoots a key.
function flatten(k, female) {
  const hip = k.resolvedHip, B = body(k, hip, female);
  const out = [hip.y, hip.z, k.tilt, k.turn, k.lean, k.head];
  for (const f of pair(k.feet)) out.push(f[0], f[1], f[2], f[3] || 0);
  const feet = feetOf(k);
  const scap = k.scap || [0, 0];
  sides.forEach((s, j) => {
    let g = handAt(handPair(k.hands)[j], s, B);
    // The shoulder as it will be drawn, shrugged and reached by the shoulder blades.
    const S = B.sh[j].clone().addScaledVector(B.up, scap[0]).addScaledVector(B.front, scap[1]), span = g.distanceTo(S);
    if (span > ARM) g = S.clone().lerp(g, ARM / span);
    // Store where the elbow and knee actually sit at this key, relative to the
    // shoulder and hip socket. Easing those positions keeps the joints on a smooth
    // path even when a hand passes close to its shoulder.
    const ep = pair(k.elbow)[j], np = pair(k.knee)[j];
    let e = joint(S, g, arm, forearm, safePole(v(ep[0] * s, ep[1], ep[2]), g.clone().sub(S), s)).sub(S);
    // Elbows don't fold in toward the middle of the body; if the pole sends one
    // there, lean the pole outward until the elbow sits on the outer side.
    // An arm that reaches across the body on purpose (cross) is left as it is.
    let used = v(ep[0] * s, ep[1], ep[2]);
    const crossing = Array.isArray(k.cross) ? k.cross[j] : !!k.cross;
    for (let push = .4; !crossing && e.x * s < -.01 && push < 3; push += .4) {
      used = v((ep[0] + push) * s, ep[1], ep[2]);
      e = joint(S, g, arm, forearm, safePole(used.clone(), g.clone().sub(S), s)).sub(S);
    }
    // Keep the direction the elbow bends, square to the arm. It stays meaningful even
    // when the arm is nearly straight and the elbow sits almost on the arm's line.
    const line = g.clone().sub(S).normalize();
    let bend = e.clone().addScaledVector(line, -line.dot(e));
    if (bend.length() < .02) bend = safePole(used.clone(), line, s).addScaledVector(line, -line.dot(used));
    e = bend.normalize();
    const A = feet[j].ankle, H = B.sockets[j];
    const n = v(np[0] * s, np[1], np[2]); // knees keep a bend direction (forward); legs are rarely folded tight
    const kb = Array.isArray(k.kb) ? k.kb[j] : k.kb;
    out.push(g.x * s, g.y, g.z, e.x * s, e.y, e.z, n.x * s, n.y, n.z);
    out.push(axisCode(gripOf(k, j)), kb);
  });
  out.push(...(k.ball || [NaN, NaN, NaN]));
  out.push(hip.x, ...sides.map((_, j) => Array.isArray(k.palm) ? k.palm[j] : k.palm || 0));
  out.push(k.hold ?? .5);
  out.push(scap[0], scap[1]);
  out.push(k.yaw || 0, ...(k.place || [0, 0]));
  out.push(k.footRoll || 0);
  // Handle directions: a grip given as [x out, y, z], or the direction its letter stands for.
  // The left hand mirrors the right, turned end for end so it matches the letters.
  sides.forEach((s, j) => {
    const g = gripOf(k, j), u = Array.isArray(g) ? g : GRIP_AXES[g] || GRIP_AXES.x;
    out.push(u[0], g === "z" ? 1 : u[1] * s, u[2] * s);
  });
  return out;
}
// A grip is a letter, a handle direction [x out, y, z], or a pair of either (left, right).
const gripOf = (k, j) => Array.isArray(k.grip) && typeof k.grip[0] !== "number" ? k.grip[j] : k.grip;
const GRIP_AXES = { x: [1, 0, 0], n: [0, 0, 1], u: [-1, 0, 0], z: [0, 1, 0] };
const axisCode = g => ({ x: 0, n: 1, u: 2, z: 3 })[g] ?? 0;
function tangents(ts, ys) {
  // Weighted harmonic mean of the neighbouring slopes (Fritsch-Butland): zero where
  // the value turns around, never steeper than its neighbours, so nothing overshoots.
  const n = ts.length, m = new Array(n).fill(0);
  const h = i => ts[i + 1] - ts[i], d = i => (ys[i + 1] - ys[i]) / h(i);
  for (let i = 0; i < n; i++) {
    const wrap = i === 0 || i === n - 1;
    const [a, ha] = wrap ? [d(n - 2), h(n - 2)] : [d(i - 1), h(i - 1)];
    const [b, hb] = wrap ? [d(0), h(0)] : [d(i), h(i)];
    if (a * b <= 0) continue;
    const w1 = 2 * hb + ha, w2 = hb + 2 * ha;
    m[i] = (w1 + w2) / (w1 / a + w2 / b);
  }
  return m;
}
function hermite(t0, t1, y0, y1, m0, m1, t) {
  const h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * h * m1;
}
function prepare(seq, female) {
  const keys = [];
  let last = { ...DEFAULTS };
  for (const raw of seq.keys) {
    const k = { ...last, ...raw };
    if (raw.hip) delete k.legs, delete k.reach;
    if (raw.legs) { delete k.hip; if (!("reach" in raw)) delete k.reach; }
    k.resolvedHip = resolve(k, female);
    keys.push(k);
    last = k;
  }
  if (keys.at(-1).t < 1) {
    // Close the loop. A rep that turns all the way round ends a full turn on, not back.
    const turns = Math.round(((keys.at(-1).yaw || 0) - (keys[0].yaw || 0)) / (2 * Math.PI));
    keys.push({ ...keys[0], t: 1, yaw: (keys[0].yaw || 0) + turns * 2 * Math.PI });
  }
  const rows = keys.map(k => flatten(k, female));
  return withTimes({ keys, rows }, keys.map(k => k.t));
}
function withTimes(prep, ts) {
  const slopes = [];
  for (let f = 0; f < prep.rows[0].length; f++) {
    const ys = prep.rows.map(r => r[f]);
    slopes.push(ys.some(Number.isNaN) ? ys.map(() => 0) : tangents(ts, ys));
  }
  return { ...prep, ts, slopes };
}
// Give fast segments more of the rep (taken from slow ones and holds) until no joint
// moves more than LIMIT between two of the 120 frames that make up one rep.
let RETIME = true;
export const setRetime = on => { RETIME = on; cache.clear(); };
// Joint speed cap at real playback speed, a little under the 2 m/s the tests allow.
// Explosive families (jumps) set their own, higher cap.
const SPEED = 1.8, JOINTS = ["grip", "elbow", "knee", "ankle"];
function retime(prep, r, female) {
  const LIMIT = (r.speed || SPEED) * (r.duration || 4200) / 1000 / 120;
  const authored = prep.ts.slice(1).map((t, i) => t - prep.ts[i]);
  let before = null;
  const stuck = new Set();
  for (let pass = 0; pass < 16; pass++) {
    const { ts } = prep, n = ts.length - 1, worst = new Array(n).fill(0);
    let prev = pose(prep, r, 0, female);
    for (let i = 1; i <= 240; i++) {
      const c = i / 240, P = pose(prep, r, c, female);
      let d = P.hip.distanceTo(prev.hip);
      for (let j = 0; j < 2; j++) for (const k of JOINTS) d = Math.max(d, P.limbs[j][k].distanceTo(prev.limbs[j][k]));
      let seg = 0;
      while (seg < n - 1 && ts[seg + 1] < c - 1e-9) seg++;
      worst[seg] = Math.max(worst[seg], d * 2);
      prev = P;
    }
    // A segment that was stretched but didn't get slower has a flip, not a speed
    // problem; stretching it further would only eat the rest of the rep.
    const span = ts.slice(1).map((t, i) => t - ts[i]);
    if (before) worst.forEach((w, i) => { if (before.worst[i] > 2 * LIMIT && span[i] > before.span[i] * 1.15 && w > before.worst[i] * .97) stuck.add(i); });
    before = { worst, span };
    if (Math.max(...worst.filter((_, i) => !stuck.has(i)), 0) <= LIMIT) break;
    // Pauses (holds) keep at least 60% of their authored time so the catch still reads.
    const spans = worst.map((w, i) => Math.max(w < .004 ? .6 * authored[i] : 0, (ts[i + 1] - ts[i]) * (stuck.has(i) ? 1 : Math.min(1.5, Math.max(.85, w / LIMIT * 1.04)))));
    const total = spans.reduce((a, b) => a + b, 0);
    const next = [0];
    for (const sp of spans) next.push(next.at(-1) + sp / total);
    next[n] = 1;
    prep = withTimes(prep, next);
  }
  return prep;
}
const cache = new Map();
export function keyed(r, c, female = false) {
  const id = r.id + "/" + female;
  if (!cache.has(id)) cache.set(id, (RETIME ? retime : x => x)(prepare(FAMILIES[r.motion](r), female), r, female));
  return pose(cache.get(id), r, c, female);
}
function pose(prep, r, c, female) {
  const { keys, ts, rows, slopes } = prep;
  c = c >= 1 ? 1 : ((c % 1) + 1) % 1;
  let i = 0;
  while (i < ts.length - 2 && ts[i + 1] <= c) i++;
  const val = f => {
    const y0 = rows[i][f], y1 = rows[i + 1][f];
    if (Number.isNaN(y0) || Number.isNaN(y1)) return NaN;
    return hermite(ts[i], ts[i + 1], y0, y1, slopes[f][i], slopes[f][i + 1], Math.min(ts[i + 1], Math.max(ts[i], c)));
  };
  const near = (c - ts[i]) / (ts[i + 1] - ts[i]) < .5 ? keys[i] : keys[i + 1];
  const x = Array.from({ length: rows[0].length }, (_, f) => val(f));
  const k = { tilt: x[2], turn: x[3], lean: x[4], head: x[5], feet: [x.slice(6, 10), x.slice(10, 14)] };
  const hip = v(x[39], x[0], x[1]);
  const feet = feetOf(k);
  // Between keys the eased hips and feet can drift a hair beyond leg length;
  // lower the hips just enough that both legs still reach.
  for (let pass = 0; pass < 2; pass++) {
    const test = body(k, hip, female);
    let drop = 0;
    test.sockets.forEach((socket, j) => {
      const d = socket.clone().sub(feet[j].ankle), flat = Math.hypot(d.x, d.z);
      if (d.length() > LEG) drop = Math.max(drop, d.y - Math.sqrt(Math.max(0, LEG * LEG - flat * flat)) + 1e-5);
    });
    if (!drop) break;
    hip.y -= drop;
  }
  const B = body(k, hip, female);
  const one = r.has("one");
  const limbs = sides.map((s, j) => {
    const o = 14 + j * 11;
    const socket = B.sockets[j], { ankle, shoe } = feet[j];
    const knee = joint(socket, ankle, thigh, shin, v(x[o + 6] * s, x[o + 7], x[o + 8]));
    // Shoulder blades: lift (shrug) along the torso and reach forward (protract).
    const shoulder = B.sh[j].clone().addScaledVector(B.up, x[43]).addScaledVector(B.front, x[44]);
    let grip = v(x[o] * s, x[o + 1], x[o + 2]);
    const span = grip.distanceTo(shoulder);
    if (span > ARM) grip = shoulder.clone().lerp(grip, ARM / span);
    if (span < .04) grip = shoulder.clone().add(v(0, -.04, 0));
    const elbow = joint(shoulder, grip, arm, forearm, safePole(v(x[o + 3] * s, x[o + 4], x[o + 5]), grip.clone().sub(shoulder), s));
    const code = Math.min(3, Math.max(0, x[o + 9]));
    const axisOf = g => [v(1, 0, 0), v(0, 0, s), v(-1, 0, 0), v(0, 1, 0)][g];
    const lo = Math.floor(code), named = [keys[i], keys[i + 1]].every(q => !Array.isArray(gripOf(q, j)));
    const axis = named ? axisOf(lo).lerp(axisOf(Math.min(3, lo + 1)), code - lo) : v(x[49 + j * 3], x[50 + j * 3], x[51 + j * 3]);
    if (axis.length() < 1e-3) axis.set(0, 0, s);
    axis.normalize();
    return { s, ankle, knee, socket, shoulder, elbow, grip, axis, shoe, kb: Math.min(1, Math.max(0, x[o + 10])), palm: Math.min(1, Math.max(-1, x[40 + j])) };
  });
  let bar = one ? limbs[1].grip.clone() : limbs[0].grip.clone().lerp(limbs[1].grip, .5);
  let ball = Number.isNaN(x[36]) ? null : v(x[36], x[37], x[38]);
  if (r.has("barSpot") && ball) bar = ball.clone();
  // The body is built facing +z at its own spot; turn it (yaw) and place it in the room.
  const yaw = x[45], place = v(x[46], 0, x[47]), Y = v(0, 1, 0);
  const move = p => p.applyAxisAngle(Y, yaw).add(place), turn = d => d.applyAxisAngle(Y, yaw);
  const center = B.center.clone();
  if (yaw || x[46] || x[47]) {
    for (const l of limbs) {
      for (const key of ["ankle", "knee", "socket", "shoulder", "elbow", "grip"]) move(l[key]);
      turn(l.axis); l.yaw = yaw;
    }
    move(hip); move(center); move(bar); if (ball) move(ball); turn(B.up); turn(B.front);
  }
  if (x[48]) for (const l of limbs) l.roll = x[48];
  const local = (y, z = 0) => hip.clone().addScaledVector(B.up, y).addScaledVector(B.front, z);
  return { id: r.id, hip, tilt: k.tilt, head: k.head, lean: k.lean, waistTurn: k.turn, yaw, bar, ball, limbs, holder: x[42], single: r.has("one"), level: r.has("barSpot"),
    up: B.up, front: B.front, shoulder: center, local, t: c, c, keyed: true, key: near };
}
// A bend pole nearly in line with the limb leaves the joint free to flip sides
// between frames. Lean it outward so the joint always has a stable side.
function safePole(pole, axis, s) {
  const d = axis.clone().normalize();
  const side = pole.clone().addScaledVector(d, -d.dot(pole));
  const w = Math.min(1, Math.max(0, (.55 - side.length() / pole.length()) / .35));
  return pole.add(v(s * .6 * w, -.3 * w, 0));
}
// Shortest rep length (ms) that lets every joint stay under the speed cap: the
// movement each segment carries, plus most of each pause, has to fit in one loop.
const durations = new Map();
export function neededDuration(r) {
  if (durations.has(r.id)) return durations.get(r.id);
  const prep = prepare(FAMILIES[r.motion](r), false);
  const { ts } = prep, n = ts.length - 1, worst = new Array(n).fill(0);
  let prev = pose(prep, r, 0, false);
  for (let i = 1; i <= 240; i++) {
    const c = i / 240, P = pose(prep, r, c, false);
    let d = P.hip.distanceTo(prev.hip);
    for (let j = 0; j < 2; j++) for (const k of JOINTS) d = Math.max(d, P.limbs[j][k].distanceTo(prev.limbs[j][k]));
    let seg = 0;
    while (seg < n - 1 && ts[seg + 1] < c - 1e-9) seg++;
    worst[seg] = Math.max(worst[seg], d * 2);
    prev = P;
  }
  let moving = 0, holds = 0;
  worst.forEach((w, i) => { const span = ts[i + 1] - ts[i]; if (w < .004) holds += .6 * span; else moving += span * w; });
  const perFrame = moving / Math.max(.3, 1 - holds);
  const ms = Math.ceil(perFrame * 120 / (r.speed || SPEED) * 1000 * 1.12 / 100) * 100;
  durations.set(r.id, ms);
  return ms;
}
export const KEYED = new Set(Object.keys(FAMILIES));
export const props = r => FAMILIES[r.motion]?.(r).props || [];
export const timing = r => FAMILIES[r.motion]?.(r) || {};
