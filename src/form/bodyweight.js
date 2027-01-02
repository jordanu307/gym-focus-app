// Bodyweight floor work (key fields are explained in sequences.js): planks and push-up
// variations, the clock push-up, glute kickbacks, the jackknife sit-up and moves lying
// or propped on one side. Heights come from the limb lengths: an arm is 0.66 m and a
// leg 0.87 m, so a straight-arm plank holds the shoulders 0.7 m up and a forearm plank
// 0.36 m. A side plank is the body leaned over sideways and turned to lie along the room.
import { LIE } from "./poses.js";
const { PI, cos, sin } = Math;

// A foot placed by where its ankle should be, the shoe pitched by p (positive: up on
// the toes; about 2.9: lying on its top, as when kneeling).
const foot = (x, y, z, p = 0) => [x, y + .087 - .087 * cos(p) - .192 * sin(p), z - .192 + .192 * cos(p) - .087 * sin(p), p];
const heel = (x, z, y = .1) => foot(x, y, z, -1.3);
const STRAIGHT = [.4, 0, -1];                  // elbow pole for a straight supporting arm
const ON_TOES = foot(.12, .23, -.87, 1.12);

// Straight-arm plank, hands under the shoulders; forearm plank, elbows under them.
const HIGH = { hip: [.52, -.06], tilt: -1.23, turn: 0, lean: 0, head: .35, feet: ON_TOES, knee: [.1, -1, .3],
  hands: [["w", .22, .05, .45], ["w", .22, .05, .45]], elbow: [STRAIGHT, STRAIGHT] };
const LOW = { ...HIGH, hip: [.3, -.01], tilt: -1.5, elbow: [[.8, .2, -.6], [.8, .2, -.6]] };
const FOREARM = { hip: [.298, -.291], tilt: -1.457, turn: 0, lean: 0, head: .3, feet: foot(.12, .219, -1.151, 1.2), knee: [.1, -1, .3],
  hands: [["w", .17, .06, .6], ["w", .17, .06, .6]], elbow: [[0, -.3, -1], [0, -.3, -1]] };

// A straight-arm plank rolled about its own length onto one hand (side -1: the left hand,
// 1: the right), by roll radians: 0 is the plank, π/2 the side plank with the free arm
// pointing at the ceiling. The support shoulder stays over its hand, the body stays
// straight, and the free arm turns up with the chest. Points are worked out in the room
// and written in the turned body's own frame.
function rolled(roll, side) {
  const e = .34 + .19 * roll / (PI / 2);                     // the body rises from 19° to 30°
  const V = (x, y, z) => ({ x, y, z }), add = (a, b, k = 1) => V(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k);
  const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  const up = V(0, sin(e), cos(e)), down = V(0, -cos(e), sin(e));
  const front = add(V(down.x * cos(roll), down.y * cos(roll), down.z * cos(roll)), V(1, 0, 0), -side * sin(roll));
  const across = cross(up, front);
  const hand = V(.22 * side, .05, .45), S = V(hand.x, .705, hand.z);
  const center = add(S, across, -.206 * side), hip = add(center, up, -.545);
  const yaw = Math.atan2(front.x, front.z), tilt = -Math.asin(-front.y), lean = Math.atan2(across.y, up.y);
  const body = p => V(p.x * cos(yaw) - p.z * sin(yaw), p.y, p.x * sin(yaw) + p.z * cos(yaw));
  const pitch = 1.12 * (1 - roll / (PI / 2));
  const feet = [-1, 1].map(s => {
    const a = add(add(hip, across, .096 * s), up, -.86), b = body(V(a.x, Math.max(a.y, .109*cos(pitch) + .204*sin(pitch)), a.z));
    return foot(b.x * s, b.y, b.z, pitch);
  });
  // The free arm sweeps from straight down (along the chest) to straight up at the ceiling.
  const dir = add(V(front.x * cos(roll), front.y * cos(roll), front.z * cos(roll)), V(0, 1, 0), sin(roll)), n = Math.hypot(dir.x, dir.y, dir.z);
  const free = add(add(center, across, -.206 * side), V(dir.x / n, dir.y / n, dir.z / n), .64);
  const h = body(hand), f = body(free), H = body(hip);
  const support = ["w", h.x * side, h.y, h.z], lifted = ["w", -f.x * side, f.y, f.z];
  return {
    hip: [H.y, H.z, H.x], tilt, turn: 0, lean, yaw, footRoll: lean, head: .35 * (1 - roll / (PI / 2)),
    feet, knee: [.1, .6, 1], hands: side < 0 ? [support, lifted] : [lifted, support],
    elbow: side < 0 ? [STRAIGHT, [1, -.2, -.2]] : [[1, -.2, -.2], STRAIGHT],
  };
}

// Planks. "bodyUp": from forearms up onto straight arms, hands staying put. "buttUp":
// on the forearms, the hips rise into a high pike and lower. "wipers": wide hands,
// the body drops toward one hand and then the other. "sidePlank": a push-up, then turn
// up into a side plank, alternating sides. "oneArm": push-up on one hand, feet wide,
// the other hand behind the back. "spider": low on bent arms, one knee at a time swings
// out to its elbow.
function plank(r) {
  const h = r.has, k = (t, body) => ({ t, yaw: 0, footRoll: 0, ...body });
  if (h("bodyUp")) {
    // With the toes and hands planted, the legs just reach when the arms straighten here.
    const up = { ...FOREARM, hip: [.437, -.316], tilt: -1.305, elbow: [STRAIGHT, STRAIGHT] };
    return { keys: [k(0, FOREARM), k(.1, FOREARM), k(.45, up), k(.55, up), k(.9, FOREARM)], angle: 70, pitch: 10, duration: 3800 };
  }
  if (h("buttUp")) {
    // The forearms stay down; the shoulders roll back over the elbows as the hips rise.
    // Halfway, the hips have risen enough that the shoulders stay over the elbows.
    const pike = { ...FOREARM, hip: [.64, -.4], tilt: -2.29, head: .1 }, half = { ...FOREARM, hip: [.47, -.33], tilt: -1.75, head: .2 };
    return { keys: [k(0, FOREARM), k(.1, FOREARM), k(.27, half), k(.45, pike), k(.55, pike), k(.73, half), k(.9, FOREARM)], angle: 75, pitch: 8, duration: 4000 };
  }
  if (h("wipers")) {
    const wide = { ...HIGH, hands: [["w", .38, .05, .45], ["w", .38, .05, .45]] };
    const to = s => ({ ...wide, hip: [.44, -.04, .17 * s], turn: -.3 * s, elbow: s < 0 ? [[.8, .2, -.6], STRAIGHT] : [STRAIGHT, [.8, .2, -.6]] });
    return { keys: [k(0, wide), k(.2, to(-1)), k(.28, to(-1)), k(.5, wide), k(.7, to(1)), k(.78, to(1))], angle: 20, pitch: 20, duration: 4400 };
  }
  if (h("sidePlank")) {
    return {
      // One push-up, then roll up onto the left hand and back; push-up; the right hand.
      keys: [k(0, HIGH), k(.08, LOW), k(.16, HIGH), k(.21, rolled(PI / 6, -1)), k(.26, rolled(PI / 3, -1)), k(.31, rolled(PI / 2, -1)),
        k(.37, rolled(PI / 2, -1)), k(.42, rolled(PI / 3, -1)), k(.47, rolled(PI / 6, -1)), k(.52, HIGH), k(.6, LOW), k(.68, HIGH),
        k(.73, rolled(PI / 6, 1)), k(.78, rolled(PI / 3, 1)), k(.83, rolled(PI / 2, 1)), k(.89, rolled(PI / 2, 1)), k(.94, rolled(PI / 3, 1)),
        k(.97, rolled(PI / 6, 1))],
      angle: 25, pitch: 15, duration: 7600,
    };
  }
  if (h("oneArm")) {
    const free = ["b", -.42, -.13, .1], E_FREE = [.6, -.3, -1];
    // Wide feet angle the legs out, so the hips sit a little further back.
    const top = { ...HIGH, hip: [.52, -.1, .06], feet: foot(.26, .23, -.87, 1.12), hands: [free, ["w", .24, .05, .45]], elbow: [E_FREE, STRAIGHT] };
    const bottom = { ...top, hip: [.34, -.1, .08], tilt: -1.45, turn: -.2, elbow: [E_FREE, [.8, .2, -.6]] };
    return { keys: [k(0, top), k(.1, top), k(.45, bottom), k(.52, bottom), k(.9, top)], angle: 25, pitch: 15, duration: 4400 };
  }
  // Spider: low on bent arms; one leg turns out and the knee comes up to its elbow.
  const low = { ...FOREARM, hip: [.37, -.3], tilt: -1.45, hands: [["w", .3, .05, .55], ["w", .3, .05, .55]], elbow: [[.8, .2, -.6], [.8, .2, -.6]],
    feet: foot(.1, .22, -1.16, 1.2), knee: [.46, -.4, .3] };
  const out = foot(.55, .32, -.4, 1.35), still = foot(.1, .22, -1.16, 1.2), KNEE_OUT = [1, .2, .3], KNEE_DOWN = [.46, -.4, .3];
  const knee = s => ({ ...low, feet: s < 0 ? [out, still] : [still, out], knee: s < 0 ? [KNEE_OUT, KNEE_DOWN] : [KNEE_DOWN, KNEE_OUT] });
  return { keys: [k(0, low), k(.2, knee(-1)), k(.28, knee(-1)), k(.5, low), k(.7, knee(1)), k(.78, knee(1))], angle: 20, pitch: 25, duration: 4400 };
}

// Clock push-up: push up hard enough to leave the floor, turn 30° in the air, land and
// repeat, twelve times all the way round.
function clock() {
  const keys = [], hop = PI / 6, n = 12;
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * hop;
    keys.push({ t, ...HIGH, yaw: a }, { t: t + .3 / n, ...LOW, yaw: a },
      { t: t + .6 / n, ...HIGH, hip: [.62, -.04], tilt: -1.15, yaw: a + hop / 2, hands: [["w", .22, .2, .45], ["w", .22, .2, .45]] });
  }
  return { keys, angle: 30, pitch: 35, duration: 16800, speed: 3 };
}

// Glute kickback from the hands and knees: one leg lifts until the thigh is in line with
// the back, knee still bent at 90°, sole to the ceiling; then the other leg.
function kickback() {
  const kneel = foot(.12, .085, -.62, 2.9), KNEE_DOWN = [0, -1, .3];
  const quad = { hip: [.5, -.2], tilt: -1.175, turn: 0, head: .4, feet: [kneel, kneel], knee: [KNEE_DOWN, KNEE_DOWN],
    hands: [["w", .2, .05, .3], ["w", .2, .05, .3]], elbow: [STRAIGHT, STRAIGHT] };
  const up = foot(.1, .93, -.64, 3.1), KNEE_BACK = [0, -.3, -1];
  const kick = s => ({ ...quad, feet: s < 0 ? [up, kneel] : [kneel, up], knee: s < 0 ? [KNEE_BACK, KNEE_DOWN] : [KNEE_DOWN, KNEE_BACK] });
  return { keys: [{ t: 0, ...quad }, { t: .25, ...kick(1) }, { t: .33, ...kick(1) }, { t: .5, ...quad }, { t: .75, ...kick(-1) }, { t: .83, ...kick(-1) }],
    angle: 80, pitch: 10, duration: 4400 };
}

// Jackknife sit-up: lying flat, arms stretched back past the head; legs and arms lift
// to meet over the hips, legs about 40° off the floor, arms parallel to them.
function jackknife() {
  const lie = { hip: [LIE, 0], tilt: PI / 2, turn: 0, head: -.04, feet: [heel(.12, .84), heel(.12, .84)], knee: [.1, .6, .2],
    // Arms swing in a plane from the floor overhead to the legs; bending out keeps the elbow steady.
    hands: [["w", .2, .08, -1.15], ["w", .2, .08, -1.15]], elbow: [[1, .1, 0], [1, .1, 0]] };
  const v = { ...lie, tilt: .75, head: .2, feet: [foot(.1, .66, .64, -.4), foot(.1, .66, .64, -.4)], hands: [["w", .18, .9, .15], ["w", .18, .9, .15]] };
  // Halfway, the long arms point at the ceiling.
  const mid = { ...lie, tilt: 1.17, head: .08, feet: [foot(.11, .36, .8, -.85), foot(.11, .36, .8, -.85)], hands: [["w", .19, .93, -.64], ["w", .19, .93, -.64]] };
  return { keys: [{ t: 0, ...lie }, { t: .1, ...lie }, { t: .26, ...mid }, { t: .42, ...v }, { t: .52, ...v }, { t: .7, ...mid }, { t: .88, ...lie }], angle: 80, pitch: 10, duration: 4000 };
}

// On one side. "bridge": side plank on the left forearm, held, the hips easing a little
// up and down. "jack": lying on the left side, the upper body and both legs lift
// sideways together and lower.
function onSide(r) {
  if (r.has("bridge")) {
    const base = (hy, L) => ({ hip: [hy, 0, 0], tilt: 0, turn: 0, lean: L, yaw: PI / 2, footRoll: L, head: 0,
      feet: [[-.79, .096, 0, 0], [.845, .281, 0, 0]], knee: [.1, .6, 1],
      hands: [["w", .58, .06, .33], ["w", .055, hy + .195, .05]], elbow: [[0, -.3, -1], [.6, .3, -.6]] });
    // The forearm and feet stay planted: as the hips sag or lift, the lean changes so
    // the shoulder stays at the same height over the elbow.
    return { keys: [{ t: 0, ...base(.42, 1.295) }, { t: .25, ...base(.38, 1.22) }, { t: .5, ...base(.42, 1.295) }, { t: .75, ...base(.45, 1.35) }],
      angle: 90, pitch: 10, duration: 6000 };
  }
  const lie = { hip: [.198, 0, 0], tilt: 0, turn: 0, lean: 1.39, footRoll: 1.39, head: .1,
    feet: [[-.84, .095, 0, 0], [.84, .26, 0, 0]], knee: [.1, .6, 1],
    // The bottom arm lies forward along the floor; the top hand is behind the head.
    hands: [["w", .42, .07, .5], ["b", .18, -.1, -.15]], elbow: [[.2, 1, .3], [.6, .6, -.3]] };
  const up = { ...lie, lean: .84, footRoll: .84, head: .25, feet: [[-.72, .42, 0, 0], [.72, .58, 0, 0]] };
  return { keys: [{ t: 0, ...lie }, { t: .1, ...lie }, { t: .42, ...up }, { t: .52, ...up }, { t: .88, ...lie }], angle: 0, pitch: 12, duration: 4000 };
}

export const BODYWEIGHT = {
  bwPlank: plank,
  bwClock: clock,
  bwKickback: kickback,
  bwJackknife: jackknife,
  bwSide: onSide,
};
