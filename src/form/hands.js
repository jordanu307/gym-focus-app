// Turns every gripping hand the way a real one can go. Moves only say which line a handle runs along, and a line has two
// sides, so a hand could end up backwards on it: curls had the knuckles up, and a hammer curl held the dumbbell along the
// forearm like a sword. This works out which side the palm is on, keeps the wrist close to straight, and lets anything a
// hand carries freely (dumbbells, kettlebells, cable handles) turn with it.
//
// twist says how the forearm is turned, in degrees: 0 is a palm facing the biceps side (underhand), 90 is thumbs up
// (hammer), 180 is overhand. A bent arm can't go past either end. A straight one can, because the whole arm turns.
import { Matrix4, Quaternion } from "three";
import { armFacing } from "./athlete.js";
import { v } from "./poses.js";

const UP = v(0, 1, 0), none = () => false;
const DEG = Math.PI / 180, { min, max, sin, cos, asin, atan2, abs } = Math;
const clamp = (x, a, b) => max(a, min(b, x)), ease = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
const flat = (d, y) => d.clone().addScaledVector(y, -d.dot(y));

export function forearm(limb, pose) {
  const along = limb.grip.clone().sub(limb.elbow).normalize(), upper = limb.shoulder.clone().sub(limb.elbow).normalize();
  const face = flat(armFacing(limb, false, pose).lower, along).normalize(), inner = face.clone().cross(along).multiplyScalar(-limb.s);
  // Hanging down, it's clear which way a straight arm faces. Held out or overhead it isn't: the whole arm can turn.
  const out = limb.grip.clone().sub(limb.shoulder).normalize().angleTo((pose.up || UP).clone().multiplyScalar(-.9).addScaledVector(pose.front || v(0, 0, 1), .35)) / DEG;
  return { along, face, inner, bent: ease((180 - along.angleTo(upper) / DEG - 8) / 40), sure: 1 - ease((out - 25) / 45) };
}
// The line a handle runs along when the forearm is turned this far.
export const handleFor = ({ along, face, inner }, twist) => along.clone().cross(face.clone().multiplyScalar(cos(twist * DEG)).addScaledVector(inner, sin(twist * DEG)));
function twistOf({ along, face, inner }, axis) {
  const palm = axis.clone().cross(along), t = atan2(palm.dot(inner), palm.dot(face)) / DEG;
  return t < -90 ? t + 360 : t;
}
// How far past the end of what's possible.
const room = ({ bent, sure }) => mix(mix(180, 45, sure), 4, bent);
// Clearly the wrong way round, not just a little past the end.
const wrong = (twist, f) => max(0, -room(f) - 24 - twist, twist - 204 - room(f));

// Between two sides that are both possible, the one that twists a bent arm less.
const strain = (twist, f) => f.bent * max(0, -10 - twist, twist - 190) ** 2 / 4;

// What the hands can turn by themselves. Bars, machines, floors and pull-up bars stay where they are; the hand follows them.
const SPLIT = new Set(["face", "cableAbs", "kneel", "cross", "overhead", "fly", "cablePress", "highCurl", "cableRow", "rotator", "deck",
  "machineRow", "machineDip", "machineCrunch", "machineShrug", "machineDead", "tricepsMachine", "kneelingRow"]);
export function turnsFreely(rig) {
  const { gear, has: h = none, motion: m } = rig;
  if (["pull", "hang", "dip", "pushup", "plank", "benchdip", "machineDip"].includes(m)) return false;
  if (["Dumbbell", "Kettlebell"].includes(gear)) return !(h("goblet") || h("shared") || h("plie") || h("planted") || m === "pullover");
  if (gear === "Cable" || gear === "Machine") return h("rope") || h("one") || SPLIT.has(m);
  return ["Bodyweight", "Band", "Medicine ball", "Exercise ball", "Other"].includes(gear);
}

// Moves where nothing is in the hands, so they're open: flat on the floor, resting on the head or chest, or just relaxed.
const OPEN = new Set(["abs", "back", "bridge", "deadbug", "leglift", "heel", "jacks", "superman", "knee", "walk", "split", "nordic", "pushup", "plank", "bwButtKick", "bwClock", "bwJackknife",
  "bwKickback", "bwPlank", "bwSide", "bwStand", "bwStepKnee", "burpee", "jumpLateral", "jumpScissors", "jumpTravel", "jumpVertical", "jumpBox", "jumpStep", "boxJump", "hopSprint", "bounce", "ball", "benchdip", "climbing"]);
const HOLDS = ["medicine", "plate", "handle", "ring", "towel", "chain"];
export function emptyHand(rig, limb) {
  const { gear, has: h = none, motion: m } = rig;
  if (h("boxing")) return false; // fists
  if (limb.flat || limb.idle || gear === "Medicine ball") return true;
  return ["Bodyweight", "Exercise ball", "Other"].includes(gear) && OPEN.has(m) && !HOLDS.some((x) => h(x));
}
// One dumbbell in both hands, standing on end: a palm on each side of the top weight.
const cups = ({ gear, has: h = none, motion: m }) => gear === "Dumbbell" && (h("goblet") || h("shared") || h("plie") || m === "pullover");
function cup(limb, pose) { const f = forearm(limb, pose); limb.palm = flat(v(-limb.s), f.along); limb.fingers = f.along.clone(); }
const toward = (from, to, k) => from.clone().multiplyScalar(1 - k).addScaledVector(to, k);
// The turn that points fingers and palm these ways, and back again.
const turnOf = (fingers, palm) => { const y = fingers.clone().normalize(), x = y.clone().cross(palm).normalize(); return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y))); };
const frameOf = ({ along, face }) => turnOf(along, face);

// Where a ball is: free, between both hands, or sitting in the palm of one (apparatus.js draws it in the same place).
const ballNear = (rig, pose, limb, f) => pose.ball?.clone() || (rig.gear !== "Medicine ball" ? null : rig.has?.("one") ? (limb.s > 0 ? limb.grip.clone().addScaledVector(f.along, .1) : null) : pose.bar?.clone());
// The palm lies on the ball and the fingers follow its surface.
function onBall(ball, grip, f) {
  const on = ball.clone().sub(grip).normalize();
  return turnOf(flat(f.along.clone().multiplyScalar(1 - .5 * abs(f.along.dot(on))).addScaledVector(f.face, .35), on), on);
}
// An open hand in the air: a straight wrist, with the palm toward whatever it's near (the head, the body or a ball).
function aim(limb, pose, rig, f) {
  const { up, hip } = pose, { grip } = limb, from = grip.clone().sub(hip), y = from.dot(up), head = hip.clone().addScaledVector(up, .747);
  let palm = f.face.clone().multiplyScalar(cos(104 * DEG)).addScaledVector(f.inner, sin(104 * DEG)); // relaxed: thumb forward, palm a little back
  const face = (point, much) => {
    const to = flat(point.clone().sub(grip), f.along), far = to.length();
    if (far < .005 || much <= 0) return;
    const t = atan2(to.dot(f.inner), to.dot(f.face)) / DEG, past = t < -90 ? t + 180 : -t, r = room(f);
    palm = toward(palm, to.divideScalar(far), much * ease(far / .05) * (1 - ease((past - r) / 50)));
  };
  face(hip.clone().addScaledVector(up, y), ease((.36 - flat(from, up).length()) / .12) * ease((y + .14) / .12) * ease((.74 - y) / .12));
  face(head, ease((.34 - grip.distanceTo(head)) / .1));
  palm.normalize();
  const turn = turnOf(f.along.clone().addScaledVector(palm, .16), palm), ball = ballNear(rig, pose, limb, f);
  return ball ? turn.slerp(onBall(ball, grip, f), ease((.6 - grip.distanceTo(ball)) / .3)) : turn;
}
// Worked out for the whole rep at once and evened out, so a hand never snaps from one job to the next.
const FRAMES = 120, airs = new WeakMap();
const spread = (rig, ms = 140) => { const step = (rig.duration || 2400) / FRAMES; return { reach: min(FRAMES / 3 | 0, Math.ceil(ms * 2.3 / step)), weigh: (n) => Math.exp(-(((n * step) / ms) ** 2) / 2) }; };
const even = (list, { reach, weigh }) => list.map((mid, i) => {
  const sum = [0, 0, 0, 0];
  for (let n = -reach; n <= reach; n++) { const q = list[(i + n + FRAMES) % FRAMES], k = weigh(n) * (q.dot(mid) < 0 ? -1 : 1); sum[0] += q.x * k; sum[1] += q.y * k; sum[2] += q.z * k; sum[3] += q.w * k; }
  return new Quaternion(...sum).normalize();
});
const holding = (ball, grip) => (ball ? ease((.26 - grip.distanceTo(ball)) / .08) : 0);
function inAir(rig, raw, female, j) {
  if (!airs.has(rig)) airs.set(rig, {});
  const mine = airs.get(rig), key = female ? "f" : "m";
  if (!mine[key]) {
    const arms = [[], []];
    for (let i = 0; i < FRAMES; i++) {
      const pose = raw(rig, i / FRAMES, female);
      pose.limbs.forEach((limb, k) => { const f = forearm(limb, pose), frame = frameOf(f); arms[k].push({ frame, grip: limb.grip, ball: ballNear(rig, pose, limb, f), turn: frame.clone().invert().multiply(aim(limb, pose, rig, f)) }); });
    }
    mine[key] = arms.map((list) => {
      const turns = even(list.map((x) => x.turn), spread(rig));
      if (!list.some((x) => holding(x.ball, x.grip))) return turns;
      // While it really holds the ball, the palm is exactly on it.
      return even(list.map(({ frame, grip, ball }, i) => {
        const turn = frame.clone().multiply(turns[i]), much = holding(ball, grip);
        if (much) turn.premultiply(new Quaternion().slerp(new Quaternion().setFromUnitVectors(v(0, 0, 1).applyQuaternion(turn), ball.clone().sub(grip).normalize()), much));
        return frame.clone().invert().multiply(turn);
      }), spread(rig, 30));
    });
  }
  return mine[key][j];
}
function openHand(limb, pose, rig, j, t, raw, female) {
  const f = forearm(limb, pose), { up, front } = pose, { grip } = limb, list = inAir(rig, raw, female, j), at = (((t % 1) + 1) % 1) * FRAMES, i = Math.floor(at);
  const turn = frameOf(f).multiply(list[i % FRAMES].clone().slerp(list[(i + 1) % FRAMES], at - i)), held = holding(ballNear(rig, pose, limb, f), grip);
  const down = limb.flat ? 1 : ease((.3 - grip.y) / .19) * (1 - held);
  if (limb.onto) { limb.fingers = limb.point.clone(); limb.palm = limb.onto.clone(); return; } // flat on a wall
  if (down > 0) { // flat on the floor or a bench
    const way = flat(limb.point || f.along, UP), ahead = way.clone().multiplyScalar(2 * ease(way.length() / .5)).add(flat(front, UP)).addScaledVector(flat(up, UP), .6).normalize();
    turn.slerp(turnOf(ahead.addScaledVector(v(-limb.s), .08), v(0, -1, 0)), down);
  }
  limb.fingers = v(0, 1, 0).applyQuaternion(turn); limb.palm = v(0, 0, 1).applyQuaternion(turn);
}

// Some names say which way the palms go, whatever the move itself says about the line of the handle: 1 up, -1 down.
function namedGrip({ name = "" }) {
  if (/palms?-down|pronated|reverse (barbell |cable |plate |dumbbell |ez.?bar )?(preacher )?curl/i.test(name)) return -1;
  if (/underhand|chin-?up|palms?-up|supinated|bicep|finger curl|reverse[- ]grip|reverse triceps/i.test(name)) return 1;
  return /\bcurls?\b/i.test(name) && !/reverse|hammer|leg|hamstring|wrist|zottman|ball/i.test(name) ? 1 : 0;
}

const plans = new WeakMap();
// Which side of the handle each palm belongs on, decided once for the whole rep so a hand never flips halfway.
function plan(rig, raw, female) {
  if (!plans.has(rig)) plans.set(rig, {});
  const mine = plans.get(rig), key = female ? "f" : "m";
  if (mine[key]) return mine[key];
  const cost = [[0, 0], [0, 0]], sums = [[0, 0, 0], [0, 0, 0]], named = namedGrip(rig);
  for (let i = 0; i < 24; i++) {
    const pose = raw(rig, i / 24, female);
    pose.limbs.forEach((limb, j) => { if (limb.fingers) return; const f = forearm(limb, pose), t = twistOf(f, limb.axis); cost[j][0] += wrong(t, f) ** 2 + strain(t, f); const other = t > 90 ? t - 180 : t + 180, k = .01 + f.bent; sums[j][0] += k * t; sums[j][1] += k * other; sums[j][2] += k; cost[j][1] += wrong(other, f) ** 2 + strain(other, f); if (named) cost[j][t > other === named > 0 ? 0 : 1] += 90000 * f.bent; });
  }
  return (mine[key] = cost.map(([same, other], j) => { const flip = other < same * .7; return { side: flip ? -1 : 1, usual: sums[j][flip ? 1 : 0] / (sums[j][2] || 1) }; }));
}

// Raised out to the side with the palms down, so the handles stay level along the body the whole way.
const LEVEL = new Set(["benchRear"]);
// How far the forearm is turned to hold a handle along this line.
function twistFor(limb, f, { side, usual }, free, rig) {
  if (limb.twist != null) return limb.twist;
  const axis = limb.axis.clone().multiplyScalar(side), across = flat(axis, f.along).length(), far = twistOf(f, axis);
  const near = far - usual > 180 ? far - 360 : far - usual < -180 ? far + 360 : far; // all the way round is the same hand
  const twist = clamp(near, -room(f), 180 + room(f));
  // A handle that points down the forearm says nothing about which way the palm goes. Thumbs up is the natural choice.
  const held = mix(90, twist, ease((across - .15) / .4));
  return free && !LEVEL.has(rig.motion) ? mix(held, 90, (limb.neutral || 0) * f.bent) : held; // a straight arm turns as one piece, so there the room decides
}
// What a hand carries can turn whenever it likes, so that's evened out over the rep too.
const turning = new WeakMap();
function carried(rig, raw, female, side) {
  if (!turning.has(rig)) turning.set(rig, {});
  const mine = turning.get(rig), key = female ? "f" : "m";
  if (!mine[key]) {
    const lists = [[], []];
    for (let i = 0; i < FRAMES; i++) { const pose = raw(rig, i / FRAMES, female); pose.limbs.forEach((limb, j) => lists[j].push(twistFor(limb, forearm(limb, pose), side[j], true, rig))); }
    const { reach, weigh } = spread(rig);
    mine[key] = lists.map((list) => list.map((_, i) => { let sum = 0, all = 0; for (let n = -reach; n <= reach; n++) { const k = weigh(n); sum += k * list[(i + n + FRAMES) % FRAMES]; all += k; } return sum / all; }));
  }
  return mine[key];
}

export function settle(rig, pose, raw, t, female) {
  if (pose.limbs.every((l) => l.fingers)) return pose;
  const side = plan(rig, raw, female), free = turnsFreely(rig), at = (((t % 1) + 1) % 1) * FRAMES, i = Math.floor(at);
  pose.limbs.forEach((limb, j) => {
    if (limb.fingers) return;
    if (emptyHand(rig, limb)) return openHand(limb, pose, rig, j, t, raw, female);
    if (cups(rig)) return cup(limb, pose);
    const f = forearm(limb, pose), lean = side[j].side * asin(clamp(limb.axis.dot(f.along), -1, 1)) / DEG;
    const list = free && limb.twist == null && carried(rig, raw, female, side)[j];
    const twist = list ? mix(list[i % FRAMES], list[(i + 1) % FRAMES], at - i) : twistFor(limb, f, side[j], free, rig);
    const tip = limb.twist != null || (free && limb.neutral && f.bent > .5) ? 0 : clamp(lean, free ? -18 : -24, free ? 18 : 24) * DEG;
    limb.hold = handleFor(f, twist).multiplyScalar(cos(tip)).addScaledVector(f.along, sin(tip));
    if (free || limb.twist != null) limb.axis = limb.hold.clone();
  });
  return pose;
}
