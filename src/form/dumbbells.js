// Dumbbell moves (key fields are explained in sequences.js): raises, presses and swings
// standing up, work on flat and incline benches, and calf raises.
import { BARBELL_BACK } from "./barbellBack.js";
import { BENCHES } from "./benches.js";
const { PI, cos, sin } = Math;
const FLAT = (x, z, y = .087) => [x, y, z, 0];
const at = (t, k) => ({ t, ...k });
const both = h => [h, h];
const HANG = ["s", .05, -.615, .05], E_HANG = [.4, -1, -.4];
const stand = (hands, elbow, extra = {}) => ({ legs: [.04, .05], tilt: -.02, turn: 0, lean: 0, head: 0, feet: [.16, .087, 0, 0], knee: [.14, .6, 1], hands, elbow: both(elbow), grip: "n", ...extra });

// Straight-arm raises. The half-way keys keep the arm long on its way up.
const DOWN = stand(both(HANG), E_HANG), E_ARM = [.7, -.7, -.3];
const FRONT = stand(both(["s", -.02, -.02, .625]), E_ARM, { grip: "x" }), FRONT_HALF = stand(both(["s", .02, -.45, .43]), E_ARM, { grip: "x" });
const SIDE = stand(both(["s", .62, -.02, .06]), [.2, -.6, -1]), SIDE_HALF = stand(both(["s", .45, -.43, .06]), [.3, -.7, -1]);
// Between front and side the handle turns with the arm, so it is given as a direction.
const DIAG = stand(both(["s", .43, -.02, .45]), [.4, -1, -.4], { grip: [.7, 0, -.7] });
const F_VEC = { ...FRONT, grip: [1, 0, 0] }, BACKWARD = { grip: [0, 0, -1] };

// "alternate": one rep to the front, the next to the sides. "across": up in front, out to
// the sides and down, then the same path the other way. "elbows": elbows lead the
// dumbbells up beside the chest. "oneBell": both hands hold one dumbbell by its head.
function raise(r) {
  const h = r.has;
  if (h("across")) return {
    keys: [at(0, DOWN), at(.09, FRONT_HALF), at(.17, F_VEC), at(.21, F_VEC), at(.28, DIAG), at(.35, { ...SIDE, ...BACKWARD }), at(.42, { ...SIDE_HALF, ...BACKWARD }), at(.5, { ...DOWN, ...BACKWARD }),
      at(.59, { ...SIDE_HALF, ...BACKWARD }), at(.67, { ...SIDE, ...BACKWARD }), at(.71, { ...SIDE, ...BACKWARD }), at(.78, DIAG), at(.85, F_VEC), at(.92, FRONT_HALF)],
    angle: 35, pitch: 8, duration: 7600,
  };
  if (h("elbows")) {
    const low = stand(both(["s", .03, -.6, .1]), [1, .2, -.2], { grip: "x" }), mid = { ...low, hands: both(["s", .07, -.36, .11]), elbow: both([1, .5, 0]) };
    const top = { ...low, hands: both(["s", .12, -.09, .12]), elbow: both([1, .75, 0]) };
    return { keys: [at(0, low), at(.1, low), at(.27, mid), at(.42, top), at(.52, top), at(.72, mid), at(.9, low)], angle: 25, pitch: 8, duration: 3600 };
  }
  if (h("oneBell")) {
    const E = [.8, -.6, 0], k = (y, z) => stand(both(["w", .035, 1.41 + y, z]), E, { feet: [.3, .087, 0, 0], legs: [.03, .04], knee: [.4, .6, 1], grip: "n" });
    const low = k(-.58, .2), a = k(-.4, .46), top = k(.12, .58);
    return { keys: [at(0, low), at(.1, low), at(.25, a), at(.43, top), at(.53, top), at(.74, a), at(.9, low)], angle: 55, pitch: 8, duration: 4000 };
  }
  return {
    keys: [at(0, DOWN), at(.11, FRONT_HALF), at(.21, FRONT), at(.27, FRONT), at(.38, FRONT_HALF), at(.5, DOWN), at(.61, SIDE_HALF), at(.71, SIDE), at(.77, SIDE), at(.88, SIDE_HALF)],
    angle: 35, pitch: 8, duration: 6400,
  };
}

// "cuban": upper arms level, the forearms turn from hanging to pointing up, then press.
// "seesaw": one arm presses as the other comes down, leaning away from the high arm.
function press(r) {
  if (r.has("cuban")) {
    const turnTo = a => stand(both(["s", .33, .335 * sin(a) - .02, .335 * cos(a)]), [1, -sin(a), -cos(a)], { grip: "x" });
    const up = stand(both(["s", .06, .635, .02]), [1, -.4, 0], { grip: "x" });
    const low = turnTo(-1.5), k45 = turnTo(-.75), level = turnTo(0), k135 = turnTo(.75), high = turnTo(1.5);
    return {
      keys: [at(0, low), at(.08, low), at(.16, k45), at(.23, level), at(.3, k135), at(.36, high), at(.48, up), at(.54, up), at(.66, high), at(.73, k135), at(.8, level), at(.87, k45), at(.94, low)],
      angle: 25, pitch: 8, duration: 5600,
    };
  }
  // Palms start facing the body and turn to face forward as the arm goes up.
  const low = ["s", .07, .03, .14], mid = ["s", .17, .34, .07], up = ["s", .0, .64, 0], E_LOW = [.35, -1, .5], E_MID = [1, -.5, .1], E_UP = [1, -.2, 0];
  const pose = (l, rt, lean) => { const P = [[low, E_LOW, "u"], [mid, E_MID, "n"], [up, E_UP, "x"]]; return { ...stand(0, 0), hands: [P[l][0], P[rt][0]], elbow: [P[l][1], P[rt][1]], grip: [P[l][2], P[rt][2]], lean }; };
  const R = pose(0, 2, .12), M = pose(1, 1, 0), L = pose(2, 0, -.12);
  return { keys: [at(0, R), at(.1, R), at(.3, M), at(.5, L), at(.6, L), at(.8, M)], angle: 15, pitch: 6, duration: 4600 };
}

// Bending sideways at the waist with one dumbbell, the other hand on the hip.
function sideBend() {
  const E = [[1, 0, -.6], [.2, -1, -.3]], k = lean => stand([["h", .2, .13, .02], ["r", .3, .965, .02]], [0, 0, 0], { elbow: E, lean });
  return { keys: [at(0, k(0)), at(.2, k(-.26)), at(.3, k(-.26)), at(.7, k(.26)), at(.8, k(.26))], angle: 0, pitch: 6, duration: 4400 };
}

// "ironCross": arms out to the sides standing, brought together in front while squatting.
// "clean": from beside the feet, a jump and shrug, caught on the shoulders in a squat.
// "caster": both dumbbells swung from beside one hip to the other. "overheadSwing": one
// dumbbell in both hands, from between the legs to overhead.
function whole(r) {
  const h = r.has;
  if (h("ironCross")) {
    const E = [.4, -1, -.3], T = stand(both(["s", .62, 0, .04]), E, { feet: [.2, .087, 0, 0], grip: "z" });
    const half = { ...T, legs: [.34, .8], tilt: -.22, hands: both(["s", .44, 0, .44]) };
    const low = { ...T, legs: [.6, 1.42], tilt: -.4, head: .15, hands: both(["s", -.08, .02, .62]) };
    return { keys: [at(0, T), at(.1, T), at(.28, half), at(.45, low), at(.55, low), at(.73, half), at(.9, T)], angle: 35, pitch: 10, duration: 4200 };
  }
  if (h("clean")) {
    const feet = [.18, .087, 0, 0], knee = [.25, .5, 1];
    const floor = { ...stand(both(["w", .33, .13, .06]), [.4, -1, -.3]), hip: [.44, -.33], legs: undefined, tilt: -.85, head: .45, feet, knee };
    const past = { ...floor, hip: [.74, -.22], tilt: -.7, head: .35, hands: both(["w", .32, .5, .06]) };
    const tall = { ...stand(both(["s", .09, -.6, .03]), [.6, -1, -.6]), legs: [.0, .02], tilt: .04, feet: [.18, .087, 0, .6], knee, scap: [.05, 0] };
    const pull = { ...tall, tilt: 0, hands: both(["s", .13, -.27, .13]), elbow: both([1, .1, -.5]) };
    const rack = both(["s", .03, .07, .13]), E_RACK = both([.35, -1, .9]);
    const caught = { ...stand(rack, 0), elbow: E_RACK, legs: [.45, 1.05], tilt: -.22, feet, knee, scap: [0, 0] };
    const up = { ...caught, legs: [.05, .06], tilt: -.02 };
    const hang = { ...stand(both(HANG), E_HANG), legs: [.08, .14], feet, knee, scap: [0, 0] };
    return {
      keys: [at(0, floor), at(.08, floor), at(.2, past), at(.3, tall), at(.36, pull), at(.44, caught), at(.48, caught), at(.6, up), at(.68, up), at(.8, hang), at(.92, { ...past, scap: [0, 0] })],
      angle: 50, pitch: 8, duration: 4800, speed: 3,
    };
  }
  if (h("caster")) {
    const base = stand(0, [.5, -1, -.2], { feet: [.34, .087, 0, 0], knee: [.4, .55, 1], legs: [.1, .16], tilt: -.08, grip: "x" });
    // Straight arms: the near hand just behind the hip, the far hand in front of it.
    const side = s => ({ ...base, turn: .22 * s, yaw: .5 * s, hands: s > 0 ? [["w", -.15, .84, .32], ["w", .49, .86, .06]] : [["w", .49, .86, .06], ["w", -.15, .84, .32]], cross: [s > 0, s < 0] });
    const mid = { ...base, legs: [.2, .34], tilt: -.14, hands: both(["w", .15, .79, .34]), cross: false };
    return { keys: [at(0, side(1)), at(.08, side(1)), at(.29, mid), at(.5, side(-1)), at(.58, side(-1)), at(.79, mid)], angle: 15, pitch: 10, duration: 3200, speed: 3 };
  }
  const W = [.26, .087, 0, 0], E = [.7, -.7, 0], pair = (y, z) => both(["w", .03, y, z]);
  const hinge = { ...stand(pair(.62, -.06), [.5, -1, 0]), legs: undefined, hip: [.8, -.24], tilt: -.95, head: .3, feet: W, knee: [.3, .6, 1] };
  const over = f => both(["o", .03, .63 * sin(f), .63 * cos(f)]);
  const s = (f, legs, heel, extra = {}) => ({ ...stand(over(f), E), legs, tilt: -.02, feet: [.26, .087, 0, heel], knee: [.3, .6, 1], ...extra });
  return {
    keys: [at(0, hinge), at(.06, hinge), at(.2, s(-.9, [.12, .3], 0)), at(.3, s(.1, [.02, .02], .45)), at(.38, s(.85, [0, .02], .6)), at(.46, s(1.45, [.12, .2], 0)), at(.54, s(1.45, [.12, .2], 0)),
      at(.66, s(.75, [.05, .08], 0)), at(.76, s(0, [.05, .1], 0)), at(.86, s(-.9, [.12, .32], 0))],
    angle: 65, pitch: 8, duration: 3800, speed: 3.4,
  };
}

// Stepping onto a box and back down, dumbbells hanging at the sides.
function stepUps() {
  const seq = BARBELL_BACK.bbBack({ has: o => o === "stepUp" });
  return { ...seq, keys: seq.keys.map(k => ({ ...k, hands: both(["r", .3, .965, .03]), elbow: both([.2, -1, -.4]), grip: "n" })) };
}

// Lying on the back on a flat bench. "worlds": palms up, the arms sweep in a flat half
// circle from beside the thighs to behind the head. "tate": elbows out, the dumbbells
// come down to the upper chest and back up. "hangCurl": on a tall bench, upper arms
// hanging straight down, only the forearms move.
function lying(r) {
  const h = r.has;
  const LIE = { hip: [.535, .142], tilt: PI / 2, turn: 0, head: .1, feet: FLAT(.22, .62), knee: [.2, .6, 1] };
  if (h("worlds")) {
    const k = (t, a) => at(t, { ...LIE, hands: both(["s", .61 * sin(a) + .02, .03, .61 * cos(a)]), elbow: both([.3 * cos(a), -1, -.3 * sin(a)]), grip: [-cos(a), 0, sin(a)] });
    return { keys: [k(0, .3), k(.08, .3), k(.18, .85), k(.27, 1.45), k(.36, 2.1), k(.46, 2.75), k(.54, 2.75), k(.64, 2.1), k(.73, 1.45), k(.82, .85), k(.92, .3)],
      props: [["flat", -1.0, .42, .45]], angle: 40, pitch: 35, duration: 5600 };
  }
  if (h("tate")) {
    const top = { ...LIE, hands: both(["s", -.08, .625, -.02]), elbow: both([1, .1, 0]), grip: [1, 0, 0] };
    const mid = { ...top, hands: both(["s", .05, .42, 0]), elbow: both([1, .2, 0]), grip: [.75, .66, 0] };
    const low = { ...top, hands: both(["s", -.07, .19, .02]), elbow: both([1, .6, 0]), grip: [.25, 1, 0] };
    return { keys: [at(0, top), at(.1, top), at(.3, mid), at(.5, low), at(.56, low), at(.72, mid), at(.88, top)], props: [["flat", -1.0, .42, .45]], angle: 25, pitch: 25, duration: 4200 };
  }
  const high = { ...LIE, hip: [.78, .142], feet: FLAT(.2, .5) };
  const k = (t, a) => at(t, { ...high, hands: both(["s", .06, -.312 - .34 * cos(a), .34 * sin(a)]), elbow: both([.1, 0, -1]), grip: a < .5 ? "n" : "x" });
  return { keys: [k(0, .12), k(.1, .12), k(.24, .85), k(.35, 1.5), k(.46, 2.1), k(.54, 2.1), k(.66, 1.5), k(.78, .85), k(.9, .12)], props: [["flat", -1.0, .36, .695]], angle: 80, pitch: 10, duration: 4000 };
}

// Lying on the left side, right side up. e is how steeply the torso rises toward the
// head, d the way the head points along the room (1 or -1), hip and the ankles are room
// points; the returned helper turns room points into key fields.
export function onSide(e, d, hip, ankles) {
  const up = [0, sin(e), d * cos(e)], front = [d, 0, 0], across = [0, cos(e), -d * sin(e)], yaw = d * PI / 2;
  const add = (a, b, k) => a.map((x, i) => x + b[i] * k);
  const turn = p => [p[0] * cos(yaw) - p[2] * sin(yaw), p[1], p[0] * sin(yaw) + p[2] * cos(yaw)];
  const center = add(hip, up, .545), lower = add(center, across, -.206), upper = add(center, across, .206);
  const hand = (p, s) => { const q = turn(p); return ["w", q[0] * s, q[1], q[2]]; };
  const pole = (p, s) => { const q = turn(p); return [q[0] * s, q[1], q[2]]; };
  const H = turn(hip), feet = ankles.map((p, i) => { const q = turn(p); return [q[0] * (i ? 1 : -1), q[1], q[2], 0]; });
  return { up, front, across, lower, upper, add, hand, pole, body: { hip: [H[1], H[2], H[0]], tilt: 0, turn: 0, lean: PI / 2 - e, yaw, head: 0, feet, knee: [.05, .1, 1] } };
}
// "outward": the upper arm rests along the side, the forearm turns up from level in front
// to pointing at the ceiling. "raise": on an incline bench, a straight arm goes from
// level in front of the body to pointing at the ceiling.
function sideLying(r) {
  const outward = r.has("outward");
  const B = outward ? onSide(.13, 1, [0, .655, 0], [[.03, .55, -.85], [.03, .69, -.85]])
    : onSide(.75, -1, [0, .74, .1], [[.04, .12, .64], [-.2, .12, .58]]);
  const { add, up, front, lower, upper } = B;
  const elbow = add(upper, up, -.314);
  const rest = outward ? add(add(lower, up, .26), front, .16) : add(add(lower, up, -.36), front, .33);
  const restPole = outward ? [1, 0, .2] : [.4, -.3, 1];
  const k = (t, a) => {
    const from = outward ? elbow : upper, L = outward ? .345 : .63;
    const p = add(add(from, front, L * cos(a)), [0, 1, 0], L * sin(a));
    return at(t, { ...B.body, footRoll: outward ? B.body.lean : 0, hands: [B.hand(rest, -1), B.hand(p, 1)], elbow: [B.pole(restPole, -1), outward ? B.pole(up.map(x => -x), 1) : B.pole([0, -.3, 1], 1)],
      cross: true, grip: ["x", B.pole(outward ? up : [0, 0, 1], 1)] });
  };
  const top = 1.5, low = outward ? -.15 : .05, half = (low + top) / 2;
  const c = add(add(hipTop(B), up, .12), B.across, -.31);
  return {
    keys: [k(0, low), k(.1, low), k(.27, half), k(.45, top), k(.55, top), k(.73, half), k(.9, low)],
    props: outward ? [["flat", -.95, .92, .45]] : [["incline", c[1], c[2], .67, .8]], angle: outward ? 60 : -50, pitch: 15, duration: 3800,
  };
}
const hipTop = B => B.add(B.upper, B.across, -.206); // middle of the shoulders

// Face down on a flat bench, upper arm straight out to the side: the forearm turns from
// hanging to level, toward the head. The other arm is folded under the forehead.
function pronation() {
  const S = [.206, .74, .545], body = { hip: [.74, 0], tilt: -PI / 2, head: .3, feet: [.1, .58, -1.13, 1.49], knee: [.1, -1, 0] };
  const k = (t, a) => at(t, { ...body, hands: [["w", .02, .68, .74], ["w", S[0] + .318, S[1] - .34 * cos(a), S[2] + .34 * sin(a)]], elbow: [[1, 0, .3], [1, cos(a), -sin(a)]], grip: "x", cross: [true, false] });
  return { keys: [k(0, .05), k(.1, .05), k(.27, .75), k(.45, 1.45), k(.55, 1.45), k(.73, .75), k(.9, .05)], props: [["flat", -1.05, .9, .63]], angle: 50, pitch: 20, duration: 3800 };
}

// Reverse flyes face down on an incline: palms facing each other all the way, or
// ("turnOut") starting palms down and turning a quarter turn on the way up.
function reverseFly(r) {
  const seq = BENCHES.benchRear({ ...r, gear: "Dumbbell", has: o => o === (r.has("turnOut") ? "shallowish" : "facedown") });
  return { ...seq, keys: seq.keys.map((k, i) => ({ ...k, grip: r.has("turnOut") && (i < 2) ? "x" : "n" })) };
}

// One-arm curl standing behind an incline bench, the upper arm lying down its pad.
function benchCurl() {
  // The athlete stands a little to the left so the working arm is over the pad.
  const TOP = [1.17, .2], SLOPE = .85, S = [.206, 1.33, .115];
  const body = { legs: [.22, .28], tilt: -.12, turn: 0, head: -.1, feet: [.3, .087, -.12, 0], knee: [.35, .6, 1], place: [-.12, 0] };
  const elbow = [S[0], S[1] - .314 * sin(SLOPE), S[2] + .314 * cos(SLOPE)];
  const k = (t, a) => at(t, { ...body, hands: [["w", .05, TOP[0] + .03, TOP[1] + .02], ["w", .19, elbow[1] - .34 * sin(SLOPE - a), elbow[2] + .34 * cos(SLOPE - a)]], elbow: [[1, -.3, -.2], [.1, -sin(SLOPE) , -.2]], grip: "x" });
  return { keys: [k(0, .12), k(.1, .12), k(.27, 1.0), k(.44, 1.95), k(.54, 1.95), k(.73, 1.0), k(.9, .12)], props: [["incline", TOP[0], TOP[1], SLOPE, .85]], angle: 70, pitch: 12, duration: 3800 };
}

// Calf raises. "rolling": both feet on the handle of a dumbbell on the floor, holding a
// post. Otherwise seated, one foot on a block with a dumbbell on that thigh.
function calves(r) {
  if (r.has("rolling")) {
    const T = .125, F = p => [.1, .087 + T, 0, p];
    const k = p => stand([["s", .06, -.6, .05], ["w", .24, 1.2, .42]], [.4, -1, -.2], { legs: [.0, .02], feet: F(p), grip: ["n", "z"] });
    return { keys: [at(0, k(-.32)), at(.1, k(-.32)), at(.42, k(.6)), at(.54, k(.6)), at(.9, k(-.32))], props: [["rollbar", .192, .105], ["post", .27, .45, 1.6]], angle: 70, pitch: 10, duration: 3400 };
  }
  const BALL = .187, sit = p => ({ hip: [.55, -.03], tilt: 0, turn: 0, head: -.1, feet: [FLAT(.2, .4), [.15, BALL, .4, p]], knee: [.2, .6, 1], hands: [["w", .2, .62, .22], ["w", .16, .7 + .1 * Math.max(0, p), .3]], elbow: both([.5, -1, -.3]), grip: "x" });
  return { keys: [at(0, sit(-.25)), at(.1, sit(-.25)), at(.42, sit(.6)), at(.52, sit(.6)), at(.88, sit(-.25))], props: [["flat", -.45, .2, .45], ["block", .15, .55, .1, .24, .2]], angle: 60, pitch: 10, duration: 3400 };
}

export const DUMBBELLS = {
  dbRaise: raise, dbPress: press, dbSideBend: sideBend, dbWhole: whole, dbStepUp: stepUps, dbLying: lying,
  dbSideLying: sideLying, dbPronation: pronation, dbReverseFly: reverseFly, dbBenchCurl: benchCurl, dbCalves: calves,
};
