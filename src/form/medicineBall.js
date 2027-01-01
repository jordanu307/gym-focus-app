// Medicine ball throws (key fields are explained in sequences.js). While the ball is
// held, "ball" is null and it sits between the hands. At a release it becomes a point
// of its own, starting exactly between the hands, and flies until a catch, where the
// hands meet it again. Throws go against a rebounder (a tilted net in a frame) so the
// ball comes back, slams bounce off the floor, and backward throws roll back.
import { LIE } from "./poses.js";
const { PI } = Math;

// Both hands on the sides of a ball at (x, y, z), in the athlete's own frame.
const B = (x, y, z) => [["w", .12 - x, y, z], ["w", .12 + x, y, z]];
// Both hands on the ball at [up, front] from the middle of the shoulders, along the torso.
const T = (up, front) => [["b", up, front, .12], ["b", up, front, .12]];
const STANCE = [.16, .087, 0, 0], WIDE = [.24, .087, 0, 0];
const TOES = [.13, .096, -.6, 1.25];          // kneeling foot behind, on the ball, heel up
const FLAT = (x, z) => [x, .087, z, 0];
const E_CHEST = [.8, -.6, -.4], E_REACH = [.6, -.8, 0], E_UP = [.7, .2, -.3], E_BEHIND = [.6, .7, .6];

const stand = (hands, elbow, extra = {}) => ({ legs: [.03, .03], tilt: -.02, turn: 0, head: 0, feet: STANCE, knee: [.14, .6, 1], hands, elbow, grip: "n", ball: null, ...extra });
const net = (D, y = 1.2) => [["rebounder", D, y, .18]];

// Chest pass against a rebounder: ball at the waist, pull it to the chest, push it
// out by straightening the arms, catch the rebound at chest height.
function chestPass() {
  const D = 1.7;
  return {
    keys: [{ t: 0, ...stand(B(0, 1.05, .3), E_REACH) }, { t: .14, ...stand(B(0, 1.24, .28), E_CHEST) },
      { t: .26, ...stand(B(0, 1.3, .6), E_REACH, { tilt: -.08, ball: [0, 1.3, .6] }) },
      { t: .4, ...stand(B(0, 1.29, .52), E_REACH, { ball: [0, 1.32, D - .14] }) },
      { t: .56, ...stand(B(0, 1.28, .5), E_REACH, { ball: [0, 1.28, .5] }) },
      { t: .7, ...stand(B(0, 1.24, .28), E_CHEST) }, { t: .85, ...stand(B(0, 1.05, .3), E_REACH) }],
    props: net(D), angle: 60, pitch: 8, duration: 3600, speed: 4.5,
  };
}

// Kneeling chest push: tall kneeling with the ball tight to the chest, sit back a
// little, then drive the hips forward and push the ball as hard as possible, falling
// forward onto the hands. Back up to tall kneeling to catch the rebound. "pause" holds
// the landing longer before resetting.
function kneelingPush(r) {
  const D = 2.0, feet = [TOES, TOES], knee = [.1, -.25, 1];
  const kneel = (hip, tilt, hands, elbow, extra = {}) => ({ hip, tilt, turn: 0, head: .1, feet, knee, hands, elbow, grip: "n", ball: null, ...extra });
  const chest = kneel([.53, -.06], -.05, T(-.22, .27), E_CHEST);
  const load = kneel([.47, -.2], -.32, T(-.22, .27), E_CHEST);
  const push = kneel([.5, .1], -.55, B(0, .86, .74), E_REACH, { ball: [0, .86, .74] });
  const down = kneel([.465, .2], -1.2, [["w", .26, .05, .74], ["w", .26, .05, .74]], [.6, 0, -1]);
  const ready = kneel([.53, -.04], -.06, B(0, .92, .46), E_REACH);
  const hold = r.has("pause") ? .1 : 0;
  return {
    keys: [{ t: 0, ...chest }, { t: .1, ...load }, { t: .22, ...push }, { t: .34, ...down, ball: [0, 1.08, 1.48] },
      { t: .42 + hold / 2, ...down, ball: [0, .96, D - .14] }, { t: .6 + hold, ...ready, ball: [0, .94, 1.1] },
      { t: .74 + hold / 2, ...ready, ball: [0, .92, .46] }, { t: .88, ...chest }],
    props: net(D, 1.0), angle: 65, pitch: 8, duration: r.has("pause") ? 5600 : 4400, speed: 4.5,
  };
}

// Two steps forward, pushing the ball out on the second; then step back to the start
// while the rebound comes back. "point": from a three-point stance with the ball on the
// floor in front, picked up on the first step. Otherwise from an athletic stance with
// the ball held near the legs ("run": sprinting off after the release).
function stepPush(r) {
  const D = 2.6, point = r.has("point");
  // Feet are given where they stand in the room; the body's spot moves under them.
  const key = (t, place, lz, rz, body) => {
    const lift = (z, other) => z < other - .2 ? .5 : 0;
    return { t, place: [0, place], feet: [[.14, .087, lz - place, lift(lz, rz)], [.16, .087, rz - place, lift(rz, lz)]], turn: 0, grip: "n", ball: null, ...body };
  };
  const crouch = (hands, elbow, extra = {}) => ({ legs: [.42, 1.0], tilt: -.75, head: .35, knee: [.2, .5, 1], hands, elbow, ...extra });
  const drive = (hands, elbow, extra = {}) => ({ legs: [.2, .3], tilt: -.32, head: .15, knee: [.15, .6, 1], hands, elbow, ...extra });
  const start = point
    ? crouch([["s", .05, -.55, .25], ["w", .22, .05, .62]], [E_REACH, [.4, -.4, -1]], { tilt: -1.1, legs: [.5, 1.25], ball: [0, .115, .74] })
    : crouch(B(0, .62, .4), E_REACH, { legs: [.32, .75], tilt: -.55 });
  const keys = [key(0, 0, .12, -.18, start), key(.1, 0, .12, -.18, start)];
  if (point) keys.push(key(.2, 0, .12, -.18, crouch(B(0, .115, .74), E_REACH, { tilt: -1.1, legs: [.5, 1.25], ball: [0, .115, .74] })));
  keys.push(
    key(.32, .3, .6, -.18, drive(T(-.22, .27), E_CHEST)),
    key(.44, .85, .6, 1.12, drive(B(0, 1.22, .66), E_REACH, { tilt: -.42, ball: [0, 1.22, .66] })),
    key(.56, 1.0, .6, 1.12, drive(B(0, 1.2, .5), E_REACH, { ball: [0, 1.3, D - .14 - 1.0] })),
    key(.7, .75, .6, .9, drive(B(0, 1.2, .5), E_REACH, { ball: [0, 1.2, .5] })),
    key(.82, .3, .12, .9, drive(T(-.22, .27), E_CHEST)),
  );
  if (point) keys.push(key(.92, 0, .12, -.18, crouch(B(0, .115, .74), E_REACH, { tilt: -1.1, legs: [.5, 1.25], ball: [0, .115, .74] })));
  else keys.push(key(.94, 0, .12, -.18, start));
  return { keys, props: net(D), angle: 70, pitch: 8, duration: 6000, speed: 4.5 };
}

// Overhead throw against a rebounder: ball taken behind the head, thrown forward with
// a hinge at the hips, the rebound caught in front. "deep" reaches further back with
// bent knees and a lean back first.
function overheadThrow(r) {
  const D = 2.0, deep = r.has("deep");
  // Guide the ball in front of the face, then over the crown in both directions.
  const back = deep ? stand(B(0, 1.837, -.565), E_BEHIND, { legs: [.28, .36], tilt: .26, head: .15 })
    : stand(B(0, 1.935, -.316), E_BEHIND, { tilt: .08, head: .12 });
  return {
    keys: [{ t: 0, ...stand(B(0, 1.24, .32), E_CHEST) },
      { t: .057, ...stand(B(0, 1.71, .45), E_REACH) },
      { t: .109, ...stand(B(0, 2.04, .04), E_UP) },
      { t: .18, ...back }, { t: .24, ...back },
      { t: .295, ...stand(B(0, 2.05, -.035), E_UP) },
      { t: .34, ...stand(B(0, 1.98, .36), E_UP, { tilt: -.22, ball: [0, 1.98, .36] }) },
      { t: .42, ...stand(B(0, 1.25, .58), E_REACH, { tilt: deep ? -.6 : -.42, legs: deep ? [.2, .5] : [.03, .2], ball: [0, 1.85, 1.0] }) },
      { t: .5, ...stand(B(0, 1.3, .55), E_REACH, { tilt: -.15, ball: [0, 1.55, D - .14] }) },
      { t: .66, ...stand(B(0, 1.42, .5), E_REACH, { ball: [0, 1.42, .5] }) }, { t: .8, ...stand(B(0, 1.24, .28), E_CHEST) }],
    props: net(D, 1.35), angle: 65, pitch: 8, duration: 4400, speed: 4.5,
  };
}

// Slams. Two hands: ball overhead on the toes, then hinge and squat, slamming it into
// the floor in front; catch it on the bounce. "one": one hand, staggered stance with
// the ball on the side of the back leg, wound up overhead.
function slam(r) {
  if (r.has("one")) {
    const feet = [FLAT(.15, .2), [.17, .091, -.25, .55]];
    const body = (hands, elbow, extra = {}) => ({ legs: [.05, .08], tilt: -.04, turn: 0, head: 0, feet, knee: [.15, .6, 1], hands, elbow, grip: "n", ball: null, ...extra });
    const low = ["s", .06, -.48, .22], up = ["s", .02, .6, -.1], SWING = [.9, -.2, -.3];
    return {
      // Released at head height mid-swing; the hand follows through and meets the bounce.
      keys: [{ t: 0, ...body([["s", .05, -.55, .1], low], E_REACH) },
        { t: .103, ...body([["s", .22, -.39, .24], ["s", .205, .05, .422]], [E_REACH, SWING]) },
        { t: .2, ...body([["s", .3, -.2, .3], up], [[.6, -.8, 0], SWING], { tilt: .1, turn: .3, feet: [FLAT(.15, .2), [.17, .092, -.25, .9]] }) },
        { t: .248, ...body([["s", .27, -.3, .3], ["s", .105, .37, .43]], [E_REACH, SWING]) },
        { t: .28, ...body([["s", .25, -.4, .3], ["w", .14, 1.42, .46]], [E_REACH, SWING], { legs: [.15, .3], tilt: -.3, ball: [.14, 1.36, .55] }) },
        { t: .34, ...body([["s", .2, -.6, .2], ["w", .14, .7, .46]], [E_REACH, SWING], { legs: [.45, .95], tilt: -.85, turn: -.25, ball: [.12, .115, .72] }) },
        { t: .46, ...body([["s", .2, -.6, .2], ["w", .15, .68, .5]], [E_REACH, SWING], { legs: [.4, .85], tilt: -.75, turn: -.15, ball: [.15, .6, .57] }) },
        { t: .64, ...body([["s", .05, -.55, .1], low], E_REACH) }],
      angle: 50, pitch: 8, duration: 3600, speed: 5,
    };
  }
  const feet = [.2, .087, 0, 0];
  const body = (hands, elbow, extra = {}) => ({ legs: [.03, .03], tilt: -.02, turn: 0, head: 0, feet, knee: [.2, .6, 1], hands, elbow, grip: "n", ball: null, ...extra });
  const squat = { legs: [.45, .95], tilt: -.85, head: .3 };
  return {
    // Released at head height on the way down; the body follows into a squat and
    // catches the ball as it bounces back up.
    keys: [{ t: 0, ...body(B(0, 1.0, .32), E_REACH) },
      { t: .115, ...body(B(0, 1.74, .48), E_REACH) },
      { t: .2, ...body(B(0, 2.06, .05), E_UP, { feet: [.2, .09, 0, .45], tilt: .06 }) },
      { t: .242, ...body(B(0, 1.89, .435), E_UP) },
      { t: .29, ...body(B(0, 1.4, .44), E_REACH, { legs: [.15, .28], tilt: -.32, ball: [0, 1.4, .44] }) },
      { t: .35, ...body(B(0, .64, .5), E_REACH, { ...squat, ball: [0, .115, .66] }) },
      { t: .47, ...body(B(0, .66, .5), E_REACH, { ...squat, legs: [.4, .85], ball: [0, .66, .5] }) },
      { t: .66, ...body(B(0, 1.0, .32), E_REACH) }],
    angle: 50, pitch: 8, duration: 3400, speed: 5,
  };
}

// Throws backward over the head; the ball lands behind and rolls back between the feet.
// "scoop": from a half squat with the ball by the feet, jumping as the arms swing up.
// Otherwise the ball starts between the legs; squat, then drive to full extension.
function backwardThrow(r) {
  const scoop = r.has("scoop");
  const body = (hands, elbow, extra = {}) => ({ legs: [.03, .03], tilt: -.02, turn: 0, head: 0, feet: WIDE, knee: [.3, .6, 1], hands, elbow, grip: "n", ball: null, ...extra });
  const pick = body(B(0, .13, .2), E_REACH, { legs: [.5, null], reach: .96, tilt: -.85, head: .3 });
  const loaded = scoop ? body(B(0, .3, .24), E_REACH, { legs: [.5, null], reach: .97, tilt: -.7, head: .3 })
    : body(B(0, .45, .22), E_REACH, { legs: [.6, 1.3], tilt: -.6, head: .3 });
  const start = scoop ? loaded : body(B(0, .94, .34), E_REACH);
  const airFeet = scoop ? { feet: [.24, .28, -.02, .8] } : { feet: [.24, .09, 0, .5] };
  const release = body(B(0, scoop ? 2.23 : 2.13, -.06), E_UP, { tilt: .18, head: .3, ...airFeet, ...(scoop ? { hip: [1.12, 0], legs: undefined } : {}), ball: [0, scoop ? 2.23 : 2.13, -.06] });
  return {
    keys: [{ t: 0, ...start }, { t: .12, ...loaded },
      { t: .18, ...body(B(0, 1.24, .613), E_REACH, { legs: [.22,.45], tilt: -.16 }) },
      { t: .222, ...body(B(0, 1.83, .45), E_UP) },
      { t: .26, ...release },
      { t: .36, ...body(["s", .1, .45, -.15], E_UP, { tilt: .1, ball: [0, 2.7, -.9] }) },
      { t: .5, ...body(SIDES, E_HANG, { ball: [0, .115, -2.0] }) }, { t: .62, ...body(SIDES, E_HANG, { ball: [0, .115, -1.4] }) },
      { t: .8, ...pick, ball: [0, .115, -.2] }, { t: .88, ...pick, ball: [0, .13, .2] }],
    angle: 75, pitch: 10, duration: scoop ? 5000 : 4800, speed: 4.5,
  };
}
const SIDES = [["s", .03, -.6, .06], ["s", .03, -.6, .06]], E_HANG = [.3, -1, .2];

// Lying on the back, knees bent. "chest": the ball pushed straight up off the chest
// and caught on the way down. "over": arms stretched behind the head, thrown forward
// while sitting up, the rebound caught sitting, then back down ("one": one hand).
function supine(r) {
  const h = r.has, lie = { hip: [LIE, 0], tilt: PI / 2, turn: 0, head: -.09, feet: [FLAT(.16, .42), FLAT(.16, .42)], knee: [[.12, .9, .4], [.12, .9, .4]], grip: "n", ball: null };
  if (h("chest")) {
    return {
      keys: [{ t: 0, ...lie, hands: B(0, .427, -.36), elbow: [.7, -.4, .3] }, { t: .1, ...lie, hands: B(0, .427, -.36), elbow: [.7, -.4, .3] },
        { t: .22, ...lie, hands: B(0, .8, -.5), elbow: [.7, -.4, .3], ball: [0, .8, -.5] },
        { t: .45, ...lie, hands: B(0, .76, -.5), elbow: [.7, -.4, .3], ball: [0, 1.9, -.5] },
        { t: .68, ...lie, hands: B(0, .78, -.5), elbow: [.7, -.4, .3], ball: [0, .78, -.5] },
        { t: .85, ...lie, hands: B(0, .427, -.36), elbow: [.7, -.4, .3] }],
      angle: 70, pitch: 20, duration: 3600, speed: 4.5,
    };
  }
  const D = 2.4, one = h("one");
  const H = (x, y, z) => one ? [["w", .3, .1, -.4], ["w", .1 + x, y, z]] : B(x, y, z);
  const behind = { ...lie, hands: H(0, .16, -1.18), elbow: [[.5, .2, -.4], [.5, .2, -.4]] };
  const rising = { ...lie, tilt: 1.05, head: .2, hands: H(0, 1.0, -.7), elbow: [[.5, .6, -.4], [.5, .6, -.4]] };
  const out = (x, y, z) => one ? [x + .1, y + .06, z + .08] : [x, y, z];
  const release = { ...lie, tilt: .45, head: .05, hands: H(0, 1.05, .28), elbow: [E_UP, E_UP], ball: out(0, 1.05, .28) };
  const sit = { ...lie, tilt: .4, head: 0, hands: H(0, .86, .45), elbow: [E_REACH, E_REACH] };
  return {
    keys: [{ t: 0, ...behind }, { t: .08, ...behind }, { t: .24, ...rising }, { t: .34, ...release },
      { t: .48, ...sit, ball: [0, 1.05, D - .14] }, { t: .66, ...sit, ball: out(0, .86, .45) }, { t: .82, ...rising }],
    props: net(D, 1.0), angle: 60, pitch: 15, duration: 4800, speed: 4.5,
  };
}

// Full twist, back to back with a partner: turn hips and shoulders to one side and
// hand the ball back, turn back, then turn the other way to take it back.
function fullTwist() {
  // The hips turn 0.7 rad and the chest a further 0.6 (75° in all); the hand-off spot beside
  // the athlete is written in the turned body's own frame.
  const reachBack = side => {
    // A positive turn faces the athlete toward +x, the side of the hand-off.
    const yaw = .7 * side, x = .43 * side, z = .16;
    return { yaw, turn: .6 * side, at: [x * Math.cos(yaw) - z * Math.sin(yaw), 1.1, x * Math.sin(yaw) + z * Math.cos(yaw)] };
  };
  const L = reachBack(-1), Rt = reachBack(1);
  const body = (hands, extra = {}) => ({ legs: [.1, .15], tilt: -.04, turn: 0, yaw: 0, head: 0, feet: [.2, .087, 0, 0], knee: [.2, .6, 1], hands, elbow: E_REACH, grip: "n", ball: null, ...extra });
  // Away from the hand-offs the hands stay in front of the chest as it turns.
  const front = T(-.33, .36), held = (yaw, turn) => body(front, { yaw, turn }), empty = (yaw, turn) => body(T(-.36, .26), { yaw, turn });
  const twisted = (P, free) => {
    // Face the palms across the ball in the direction of the handoff.
    const [x, y, z] = P.at, angle = Math.atan2(x, z);
    const palms = [-1, 1].map(s => ["w", x*s + .12*Math.cos(angle), y, z - s*.12*Math.sin(angle)]);
    return body(palms, { yaw: P.yaw, turn: P.turn, ...(free ? { ball: P.at } : {}) });
  };
  return {
    // Handed off on the left; the partner brings it round behind to the right.
    keys: [{ t: 0, ...held(0, 0) }, { t: .1, ...held(L.yaw / 2, L.turn / 2) }, { t: .2, ...twisted(L, false) }, { t: .26, ...twisted(L, true) },
      { t: .29, ...empty(L.yaw, L.turn), ball: [-.515, 1.1, .57] },
      { t: .33, ...empty(L.yaw / 2, L.turn / 2), ball: [-.64, 1.1, -.36] }, { t: .4, ...empty(0, 0), ball: [0, 1.1, -.7] },
      { t: .46, ...empty(Rt.yaw / 2, Rt.turn / 2), ball: [.64, 1.1, -.36] },
      { t: .495, ...empty(Rt.yaw, Rt.turn), ball: [.515, 1.1, .57] },
      { t: .52, ...twisted(Rt, true) }, { t: .58, ...twisted(Rt, false) },
      { t: .68, ...held(Rt.yaw / 2, Rt.turn / 2) }, { t: .78, ...held(0, 0) }],
    angle: 30, pitch: 10, duration: 5200,
  };
}

// Return push from an athletic stance: shuffle to one side to meet the rebound, catch
// it at the chest and push it straight back; then shuffle across to the other side.
function returnPush() {
  const D = 2.0, hit = [0, 1.25, D - .14];
  const athletic = (x, hands, elbow, extra = {}) => ({ legs: [.42, .82], tilt: -.38, turn: 0, head: .2, feet: [.26, .087, 0, 0], knee: [.35, .55, 1],
    hands, elbow, grip: "n", ball: null, place: [x, 0], ...extra });
  const shuffle = x => ({ ...athletic(x, B(0, 1.0, .42), E_REACH), feet: [.17, .087, 0, 0], legs: [.36, .72] });
  // Ball positions are in the athlete's own frame; the rebounder stays put in the room.
  const rel = (x, p) => [p[0] - x, p[1], p[2]];
  const side = x => [
    { ...athletic(x, B(0, 1.2, .48), E_REACH), ball: rel(x, [x, 1.2, .48]) },
    { ...athletic(x, T(-.26, .28), E_CHEST) },
    { ...athletic(x, B(0, 1.22, .66), E_REACH), ball: rel(x, [x, 1.22, .66]) },
  ];
  const [cR, holdR, pushR] = side(.45), [cL, holdL, pushL] = side(-.45);
  return {
    keys: [{ t: 0, ...shuffle(0), ball: rel(0, hit) }, { t: .14, ...cR }, { t: .2, ...holdR }, { t: .27, ...pushR },
      { t: .38, ...shuffle(.1), ball: rel(.1, hit) }, { t: .52, ...shuffle(-.2), ball: rel(-.2, [-.22, 1.22, 1.0]) },
      { t: .64, ...cL }, { t: .7, ...holdL }, { t: .77, ...pushL }, { t: .88, ...shuffle(-.1), ball: rel(-.1, [-.1, 1.23, 1.4]) }],
    props: net(D, 1.2), angle: 20, pitch: 10, duration: 5600, speed: 4.5,
  };
}

export const MEDICINE_BALL = {
  mbChestPass: chestPass,
  mbKneelPush: kneelingPush,
  mbStepPush: stepPush,
  mbOverhead: overheadThrow,
  mbSlam: slam,
  mbBackward: backwardThrow,
  mbSupine: supine,
  mbTwist: fullTwist,
  mbReturn: returnPush,
};
