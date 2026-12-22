// Pull-ups, rows, rings, suspension straps and rope work (key fields are explained in
// sequences.js). Heights follow the limb lengths: arm 0.66 m, torso 0.545 m, leg 0.87 m.
const { PI, cos, sin } = Math;
const foot = (x, y, z, p = 0) => [x, y + .087 - .087 * cos(p) - .192 * sin(p), z - .192 + .192 * cos(p) - .087 * sin(p), p];
const FLAT = (x, z, y = .087) => [x, y, z, 0];
const at = (t, k) => ({ t, ...k });
const both = h => [h, h];
const hold = (a, b, extra) => ({ keys: [at(0, a), at(.1, a), at(.44, b), at(.54, b), at(.9, a)], duration: 4000, ...extra });
const straps = (x, y, z, target = "hands", style = "handle") => ["straps", x, y, z, target, style];
// A straight body turning about the ankles: e is its angle above the floor. "back" lies
// face up with the feet in front, otherwise it leans forward onto the toes.
const plank = (A, e, back) => back
  ? { hip: [A[0] + .865 * sin(e), A[1] - .865 * cos(e)], tilt: PI / 2 - e, S: [A[0] + 1.41 * sin(e), A[1] - 1.41 * cos(e)] }
  : { hip: [A[0] + .865 * sin(e), A[1] + .865 * cos(e)], tilt: e - PI / 2, S: [A[0] + 1.41 * sin(e), A[1] + 1.41 * cos(e)] };

// Pull-ups on a bar at 2.3 m. "sternum": underhand, leaning far back until the bar
// touches the lower chest. "rocky": wide grip, once to the chest, once behind the neck.
// "sideways": wide grip, pulling toward one hand and then the other. "towelArm": one hand
// on the bar, the other lower on a towel. "tuckRow": knees tucked, body level, rowing up.
function pulls(r) {
  const h = r.has, BAR = 2.3, props = [["pullbar", 0, BAR, 1.3]];
  const E_LOW = both([.4, -.2, -1]), E_WIDE = both([1, -1, 0]);
  const base = { hip: [1.08, 0], tilt: 0, turn: 0, lean: 0, head: 0, feet: foot(.1, .24, 0, .4), knee: [.12, .4, 1], elbow: E_LOW, grip: "x", scap: [.04, 0] };
  if (h("sternum")) {
    const low = { ...base, grip: "u", hands: both(["w", .2, BAR, 0]), hip: [1.1, .1], tilt: .2, feet: foot(.1, .26, .2, .4) };
    const mid = { ...low, hip: [1.47, .22], tilt: .5, feet: foot(.1, .65, .45, .4), scap: [0, 0], elbow: both([.4, -1, -.2]) };
    const top = { ...low, hip: [1.87, .27], tilt: .88, head: .2, feet: foot(.1, 1.1, .64, .4), scap: [0, 0], elbow: both([.4, -1, -.6]) };
    return { keys: [at(0, low), at(.1, low), at(.27, mid), at(.44, top), at(.53, top), at(.72, mid), at(.9, low)], props, angle: 75, pitch: 5, duration: 4600 };
  }
  if (h("rocky")) {
    const wide = both(["w", .42, BAR, 0]);
    const low = { ...base, hands: wide, hip: [1.12, .02], tilt: .05, feet: foot(.1, .28, .02, .4) };
    const chest = { ...low, hip: [1.56, .06], tilt: .33, head: .1, scap: [-.02, 0], feet: foot(.1, .74, .12, .4), elbow: E_WIDE };
    const neck = { ...low, hip: [1.58, -.05], tilt: -.3, head: -.35, scap: [-.03, 0], feet: foot(.1, .76, -.09, .4), elbow: E_WIDE };
    return { keys: [at(0, low), at(.06, low), at(.21, chest), at(.27, chest), at(.44, low), at(.56, low), at(.71, neck), at(.77, neck), at(.94, low)], props, angle: 30, pitch: 8, duration: 7200 };
  }
  if (h("sideways")) {
    const low = { ...base, hands: both(["w", .42, BAR, 0]), hip: [1.12, .02], tilt: .06, feet: foot(.1, .28, .02, .4) };
    const side = s => ({ ...low, hip: [1.53, .03, .2 * s], lean: .1 * s, tilt: .22, head: .1, scap: [-.02, 0], elbow: E_WIDE,
      feet: [[.1 - .22 * s, ...foot(.1, .7, .08, .4).slice(1)], [.1 + .22 * s, ...foot(.1, .7, .08, .4).slice(1)]] });
    return { keys: [at(0, low), at(.06, low), at(.21, side(-1)), at(.27, side(-1)), at(.44, low), at(.56, low), at(.71, side(1)), at(.77, side(1)), at(.94, low)], props, angle: 0, pitch: 6, duration: 7200 };
  }
  if (h("towelArm")) {
    const low = { ...base, grip: ["z", "u"], hands: [["w", .13, 1.98, .02], ["w", .1, BAR, 0]], hip: [1.09, .06], tilt: .14, feet: foot(.1, .25, .1, .4), elbow: [[.9, -1, .5], [.4, -.4, .8]] };
    const top = { ...low, hip: [1.56, .05], tilt: .24, head: .1, scap: [-.02, 0], feet: foot(.1, .72, .14, .4), elbow: [[.8, -1, -.4], [.4, -1, .3]] };
    return hold(low, top, { props: [...props, ["towelLoop", -.13, BAR]], angle: 35, pitch: 6 });
  }
  const B = 1.95, k = y => ({ hip: [y - .07, .4], tilt: 1.44, turn: 0, head: -.1, feet: foot(.1, y + .36, .84, -PI / 2 + .1), knee: [.12, 1, -.1], hands: both(["w", .27, B, 0]), grip: "x" });
  return hold({ ...k(B - .63), elbow: both([1, 0, 0]) }, { ...k(B - .2), elbow: both([1, -.7, .1]) }, { props: [["pullbar", 0, B, 1.3]], angle: 70, pitch: 8 });
}

// Muscle-up on rings: pull to the armpits, roll the shoulders over the hands and press
// to straight arms. "swinging" starts it with a swing of the legs.
function muscleUp(r) {
  const R = 2.3, swing = r.has("swinging");
  const S = { turn: 0, head: 0, knee: [.1, .4, 1], hands: both(["w", .22, R, 0]), grip: "n", scap: [0, 0] };
  const k = (hipY, hipZ, tilt, legs, elbow, extra = {}) => ({ ...S, hip: [hipY, hipZ], tilt, feet: foot(.09, hipY - .85 * cos(legs), hipZ + .85 * sin(legs), .45 - legs), elbow: both(elbow), ...extra });
  const hang = k(1.1, 0, 0, 0, [.4, -.2, -1], { scap: [.03, 0] });
  // The shoulders pass behind the hands at ring height, then lean over them.
  const by = (y, z, tilt, legs, elbow, extra) => k(y - .545 * cos(tilt), z + .545 * sin(tilt), tilt, legs, elbow, extra);
  const high = by(2.17, -.2, .22, .18, [.35, -1, -.4], { head: .1 }), level = by(2.34, -.21, -.02, .22, [.3, -.5, -1], { head: .15 });
  const over = by(2.5, -.0, -.5, .05, [.25, .1, -1], { head: .2 });
  const top = k(2.36, -.01, -.03, .02, [.3, -.1, -1]);
  const half = k(1.4, .05, .15, .08, [.4, -1, 0]);
  const props = [straps(.22, 3.35, 0, "hands", "ring")];
  if (!swing) return { keys: [at(0, hang), at(.07, hang), at(.18, half), at(.27, high), at(.34, level), at(.42, over), at(.52, top), at(.6, top), at(.69, over), at(.76, level), at(.82, high), at(.89, half), at(.96, hang)], props, angle: 65, pitch: 4, duration: 6400 };
  const backSwing = k(1.12, .1, -.22, -.5, [.4, -.2, -1], { scap: [.03, 0] }), kick = k(1.16, .16, .42, 1.05, [.4, -.6, -.6], { head: .1 });
  return { keys: [at(0, hang), at(.12, backSwing), at(.25, kick), at(.32, by(2.17, -.2, .3, .7, [.35, -1, -.4])), at(.38, level), at(.44, over), at(.53, top), at(.6, top), at(.69, over), at(.76, level), at(.82, high), at(.89, half), at(.95, hang)], props, angle: 65, pitch: 4, duration: 5800, speed: 2.8 };
}

// Face up under a waist-high bar or straps, heels on the floor, body straight. "standing"
// is the steeper row with the feet nearly under the straps.
function rows(r) {
  const h = r.has, toes = e => e - PI / 2;
  const S = { turn: 0, head: -.05, knee: [.08, .6, 1] };
  if (h("standing")) {
    const A = [.109, .62], k = (e, extra) => { const b = plank(A, e, true); return { ...S, hip: b.hip, tilt: b.tilt, feet: foot(.1, A[0], A[1], toes(e) * .8), ...extra(b.S) }; };
    const T = [2.35, .75];
    const low = k(.82, s => { const d = Math.hypot(T[0] - s[0], T[1] - s[1]); return { hands: both(["w", .2, s[0] + .63 * (T[0] - s[0]) / d, s[1] + .63 * (T[1] - s[1]) / d]), elbow: both([.3, -1, -.3]), grip: "x" }; });
    const top = k(1.12, () => ({ hands: both(["b", -.2, .13, .25]), elbow: both([.3, -.8, -1]), grip: "n" }));
    return hold(low, top, { props: [straps(.12, T[0], T[1])], angle: 75, pitch: 8 });
  }
  const A = [.105, 1.22], BAR = 1.02, straight = h("withStraps");
  const k = e => { const b = plank(A, e, true); return { ...S, hip: b.hip, tilt: b.tilt, feet: foot(.1, A[0], A[1], toes(e) * .9) }; };
  const low = { ...k(.19), hands: both(["w", .3, BAR, .03]), elbow: both([1, -.6, .1]), grip: straight ? "n" : "x" };
  const top = { ...k(straight ? .53 : .55), hands: both(["w", .3, BAR, .03]), elbow: both(straight ? [.5, -1, .3] : [1, -.8, .2]), grip: low.grip };
  return hold(low, top, { props: straight ? [straps(.3, 2.3, .03)] : [["rail", .03, BAR, 1.3]], angle: 70, pitch: 10 });
}

// Suspension straps. "fallout": leaning in, straight arms reach out ahead of the head.
// "pushUp": hands in the handles. "tuck": feet in the handles, knees drawn to the chest.
// Otherwise a split squat with the rear foot in a handle.
function suspended(r) {
  const h = r.has, STRAIGHT = both([.4, 0, -1]);
  if (h("fallout")) {
    const A = [.205, -.8], k = (e, hand, elbow) => { const b = plank(A, e); return { hip: b.hip, tilt: b.tilt, turn: 0, head: .15, feet: foot(.12, A[0], A[1], PI / 2 - e), knee: [.1, .3, 1], hands: both(["w", .2, ...hand]), elbow: both(elbow), grip: "x" }; };
    const start = k(.95, [.85, .32], [.5, -.3, -1]), half = k(.73, [.82, .7], [.6, -.6, -.4]), out = k(.5, [.93, 1.03], [.8, -.6, 0]);
    return { keys: [at(0, start), at(.08, start), at(.27, half), at(.45, out), at(.54, out), at(.73, half), at(.92, start)], props: [straps(.2, 2.4, .45)], angle: 75, pitch: 8, duration: 4600 };
  }
  if (h("pushUp")) {
    const A = [.21, -.95], H = .17, k = (e, elbow) => { const b = plank(A, e); return { hip: b.hip, tilt: b.tilt, turn: 0, head: .3, feet: foot(.12, A[0], A[1], 1.12), knee: [.1, -1, .3], hands: both(["w", .32, H, .36]), elbow: both(elbow), grip: "x" }; };
    return hold(k(.41, [.6, .3, -1]), k(.125, [.8, .3, -1]), { props: [straps(.32, 2.3, .95)], angle: 60, pitch: 8 });
  }
  if (h("tuck")) {
    const S = { turn: 0, head: .3, knee: [.08, -1, .5], hands: both(["w", .22, .05, .47]), elbow: STRAIGHT, grip: "x" }, F = PI - .35;
    const long = { ...S, hip: [.55, -.06], tilt: -1.37, feet: foot(.1, .38, -.9, F) };
    const mid = { ...S, hip: [.72, -.05], tilt: -1.62, feet: foot(.1, .36, -.52, F) };
    const tuck = { ...S, hip: [.83, -.02], tilt: -1.85, head: .1, feet: foot(.1, .42, -.16, F) };
    return { keys: [at(0, long), at(.1, long), at(.27, mid), at(.44, tuck), at(.54, tuck), at(.73, mid), at(.9, long)], props: [straps(.1, 2.3, -.52, "feet")], angle: 80, pitch: 8, duration: 4000 };
  }
  const rear = foot(.1, .5, -.75, 2.2), front = FLAT(.12, .3), HIPS = both(["h", .2, .13, .02]);
  const top = { hip: [.9, -.05], tilt: -.05, turn: 0, head: 0, feet: [rear, front], knee: [[.1, -.6, .8], [.12, .5, 1]], hands: HIPS, elbow: both([1, 0, -.6]), grip: "n" };
  const low = { ...top, hip: [.54, -.14], tilt: -.22, head: .1, feet: [foot(.1, .44, -.82, 2.2), front] };
  return hold(top, low, { props: [["straps", .1, 2.3, -.78, "leftFoot", "handle"]], angle: 80, pitch: 8 });
}

// Climbing a rope in place: the rope runs down past the climber ("ball" holds how far),
// as on a treadmill. The arms and legs pull it down together; the hands reach up in
// turn; the feet let go, the knees come up and the feet grip again.
function ropeClimb() {
  const Z = .2, L = .5;
  const k = (t, l, rt, ankle, run, extra = {}) => at(t, { hip: [1.2, 0], tilt: .04, turn: 0, head: .15, feet: foot(.06, ankle, Z - .03, .3), knee: [.35, .3, 1], hands: [["w", 0, l, Z], ["w", 0, rt, Z]], elbow: both([.7, -1, .1]), grip: "z", cross: true, ball: [0, run, Z], ...extra });
  const HI = 2.33, LO = 2.17;
  return {
    keys: [k(0, LO, HI, .86, 0), k(.06, LO, HI, .86, 0), k(.38, LO - L, HI - L, .86 - L, L), k(.43, LO - L, HI - L, .86 - L, L),
      k(.5, LO - .2, HI - L, .86 - L, L, { hands: [["w", .1, LO - .2, Z + .06], ["w", 0, HI - L, Z]] }), k(.58, LO, HI - L, .86 - L, L),
      k(.65, LO, HI - .2, .86 - L, L, { hands: [["w", 0, LO, Z], ["w", .1, HI - .2, Z + .06]] }), k(.73, LO, HI, .86 - L, L),
      k(.86, LO, HI, .62, L, { feet: foot(.11, .62, Z - .08, .3) }), k(.97, LO, HI, .86, L)],
    props: [["climbRope", Z]], angle: 50, pitch: 4, duration: 5200, speed: 2.4,
  };
}

// London bridges: standing on a box, body straight, hand under hand down a hanging rope
// until lying level, then back up.
function londonBridge() {
  const BOX = .42, A = [BOX + .09, .3], TOP = [3.0, .5];
  // How far down the rope each pose is: body angle and the spots of the upper and lower hand.
  const pose = (e, l, rt) => {
    const b = plank(A, e, true), s = b.S, d = Math.hypot(TOP[0] - s[0], TOP[1] - s[1]), u = [(TOP[0] - s[0]) / d, (TOP[1] - s[1]) / d];
    const H = a => ["w", .02, s[0] + a * u[0] + .14 * cos(e), s[1] + a * u[1] + .14 * sin(e)];
    return { hip: b.hip, tilt: b.tilt, turn: 0, head: -.05, feet: foot(.1, A[0] + .015 * (1.5 - e), A[1], (e - PI / 2) * .75), knee: [.08, .5, 1], hands: [H(l), H(rt)], elbow: both([1, -1, 0]), grip: "z" };
  };
  const E = [1.42, 1.1, .8, .5, .2], N = .28, F = .46, seq = E.map((e, i) => pose(e, i % 2 ? N : F, i % 2 ? F : N));
  return { keys: [at(0, seq[0]), at(.05, seq[0]), at(.15, seq[1]), at(.25, seq[2]), at(.35, seq[3]), at(.46, seq[4]), at(.54, seq[4]), at(.65, seq[3]), at(.75, seq[2]), at(.85, seq[1]), at(.95, seq[0])],
    props: [["box", .5, BOX, .6, .62], ["handRope", ...TOP]], angle: 75, pitch: 6, duration: 8000 };
}

export const HANGING = { hgPulls: pulls, hgMuscleUp: muscleUp, hgRows: rows, hgSuspended: suspended, hgRope: ropeClimb, hgBridge: londonBridge };
