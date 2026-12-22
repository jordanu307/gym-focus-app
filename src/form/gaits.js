// Walking, running, carries and sled work (key fields are explained in sequences.js).
// Most of these move in place, as on a treadmill: the planted foot slides back while marks
// on the floor ("track") slide with it.
const { PI, cos, sin, min, max } = Math;
const foot = (x, y, z, p = 0) => [x, y + .087 - .087 * cos(p) - .192 * sin(p), z - .192 + .192 * cos(p) - .087 * sin(p), p];
const at = (t, k) => ({ t, ...k });
const both = h => [h, h];
const mix = (a, b, u) => a.map((x, i) => typeof x === "number" ? x + (b[i] - x) * u : x);
const FAST = 9; // these cycles set their own pace

// A planted foot: heel up turns on the ball of the foot, toes up on the heel.
const plant = (x, z, p) => p >= 0 ? [x, .087, z, p] : foot(x, .087 + .08 * sin(-p), z, p);
// One foot over a cycle. phi 0 is touchdown; the foot is planted until phi = d, then swings.
// S stride length on the floor, lift height, kick heel toward the seat, z where the stride is centred.
function step(phi, { S, d, lift = .08, kick = 0, z = 0, x = .11, heel = .75, strike = .12 }) {
  phi = ((phi % 1) + 1) % 1;
  if (phi <= d) {
    const s = phi / d, p = s > .55 ? heel * ((s - .55) / .45) ** 1.4 : 0;
    return plant(x, z + S / 2 - S * s, p || (s < .12 ? -strike * (1 - s / .12) : 0));
  }
  const u = (phi - d) / (1 - d), e = u - sin(2 * PI * u) / (2 * PI) * .6;
  const early = sin(PI * min(1, u * 1.35)) ** 2, y = lift * sin(PI * u) + kick * early;
  const p = heel * (1 - u) + (kick ? 1.1 * early * min(1, kick * 3) : 0) - strike * u;
  // Starts from where the raised heel left the floor and ends where the next step lands.
  const end = plant(x, z + S / 2, -strike);
  return [x, .087 + y + (end[1] - .087) * u, z - S / 2 + S * e + (end[2] - z - S / 2) * u - (kick ? .1 * early : 0), p];
}
// Whole-body cycle: legs half a cycle apart, body and hands from functions of the phase.
function gait(o, frame, extra) {
  const N = o.N || 16, keys = [];
  for (let i = 0; i < N; i++) {
    const c = i / N, phi = o.back ? 1 - c : c;
    keys.push(at(c, { turn: 0, head: .1, knee: [.12, .4, 1], grip: "n", ...frame(c), feet: [step(phi + .5, o), step(phi, o)] }));
  }
  const dist = o.S / o.d;
  return { keys, speed: FAST, angle: 60, pitch: 8, ...extra, props: [["track", dist * (o.back ? -1 : 1)], ...(extra.props || [])] };
}
const bob = (c, d) => cos(4 * PI * (c - d / 2)); // highest at mid-stance of each leg
// Arm swing opposite the legs: right leg lands at c = 0, so the left hand is forward then.
const swing = (fore, aft, turnBy = .06) => c => {
  const w = cos(2 * PI * c), l = (1 + w) / 2, E = both([.3, -.5, -1]);
  return { hands: [mix(aft, fore, l), mix(aft, fore, 1 - l)], elbow: E, turn: turnBy * w };
};
const RUN = swing(["s", -.04, -.13, .33], ["s", .07, -.36, -.17], .1), WALK = swing(["s", .03, -.57, .24], ["s", .05, -.6, -.12]);

// Carries. "suitcase": long-handled weights at the sides. "frame": standing inside a
// loaded frame. "yoke": a loaded frame across the upper back. "wheel": a bar in the crooks
// of the elbows, walking round a post.
function carry(r) {
  const h = r.has, O = { S: .42, d: .6, lift: .07, x: .12, heel: .55 };
  const body = (tilt, hands, elbow) => c => ({ hip: [.885 + .012 * bob(c, O.d), -.01], tilt, head: 0, hands, elbow });
  const T = { duration: 1150, angle: 50 };
  if (h("suitcase")) return gait(O, body(-.05, both(["r", .33, .965, .02]), both([.3, -1, -.3])), { ...T, props: [["farmerBars"]] });
  if (h("frame")) return gait(O, body(-.05, both(["r", .36, .965, .02]), both([.3, -1, -.3])), { ...T, props: [["loadFrame"]] });
  if (h("yoke")) return gait({ ...O, S: .36 }, body(-.08, both(["b", .03, .05, .46]), both([.4, -1, -.1])), { ...T, duration: 1050, props: [["yoke"]] });
  return gait({ ...O, S: .36 }, body(.02, both(["b", -.05, .24, -.03]), both([.5, -1, .3])), { ...T, duration: 1200, props: [["conansWheel", -2.1]] });
}

// Sleds. "push": leaning into tall handles; "sprint" is faster with longer steps.
// "harness": leaning forward, pulled from a belt. "crawl": the same on hands and feet.
// "backward": leaning back, pulling with straight arms; "armsUp" holds the handles overhead.
// "press": facing away, the hands press forward with every step.
function sled(r) {
  const h = r.has;
  if (h("push")) {
    const fast = h("sprint"), O = { S: fast ? .62 : .5, d: fast ? .5 : .62, lift: fast ? .14 : .08, z: -.42, heel: .95, strike: -.35, x: .11 };
    const H = both(["w", .24, 1.0, .8]);
    return gait(O, c => ({ hip: [.84 + .012 * bob(c, O.d), -.14], tilt: -.78, head: .45, hands: H, elbow: both([.8, -.8, 0]), grip: "z" }), { duration: fast ? 720 : 1150, angle: 65, props: [["sled", 1.35, "push"]] });
  }
  if (h("harness")) {
    const O = { S: .5, d: .62, lift: .09, z: -.28, heel: .9, strike: -.2 };
    return gait(O, c => ({ hip: [.86 + .012 * bob(c, O.d), -.04], tilt: -.5, head: .3, ...RUN(c) }), { duration: 1100, angle: 65, props: [["sled", -2.0, "waist"]] });
  }
  if (h("crawl")) {
    const O = { S: .36, d: .6, lift: .07, z: -.62, heel: .6, strike: -.7, x: .15 };
    const palm = phi => { const p = ((phi % 1) + 1) % 1, u = max(0, (p - .6) / .4); return ["w", .24, .05 + .07 * sin(PI * u), .56 + (p <= .6 ? .13 - .26 * p / .6 : -.13 + .26 * u)]; };
    // Opposite hand and foot move together.
    return gait(O, c => ({ hip: [.72, -.13], tilt: -1.6, head: .6, knee: [.3, -.2, 1], hands: [palm(c), palm(c + .5)], elbow: both([.5, 0, -1]), grip: "x" }), { duration: 1500, angle: 65, props: [["sled", -2.1, "waist"]] });
  }
  if (h("armsUp")) {
    const O = { S: .36, d: .62, lift: .06, x: .13, heel: .45, back: true };
    return gait(O, c => ({ hip: [.875 + .008 * bob(c, O.d), -.02], tilt: .06, head: 0, hands: both(["o", .16, .63, .02]), elbow: both([1, -.2, .2]) }), { duration: 1250, angle: 60, props: [["sled", 2.1, "hands"]] });
  }
  if (h("press")) {
    const O = { S: .42, d: .64, lift: .08, z: -.2, heel: .8, strike: -.05 };
    // Both hands press out and return once for each step.
    return gait(O, c => { const u = (1 - cos(4 * PI * c)) / 2; return { hip: [.86, -.03], tilt: -.42, head: .25, hands: both(mix(["b", -.12, .16, .27], ["b", -.05, .6, .22], u)), elbow: both([.8, -.8, -.1]), grip: "x" }; }, { duration: 2600, angle: 60, props: [["sled", -2.0, "hands"]] });
  }
  const O = { S: .34, d: .62, lift: .06, x: .13, z: .22, heel: .3, strike: .25, back: true };
  return gait(O, c => ({ hip: [.76 + .008 * bob(c, O.d), -.05], tilt: .2, head: -.1, hands: both(["w", .14, .92, .62]), elbow: both([.4, -1, -.2]) }), { duration: 950, angle: 65, props: [["sled", 2.1, "hands"]] });
}

// Running. "trail": an easy run over uneven ground. "claw": sprinting with the heel
// whipped to the seat and the foot pawing down. "bounds": long leaps from side to side.
function run(r) {
  const h = r.has;
  if (h("trail")) {
    const O = { S: .6, d: .4, lift: .1, kick: .22, heel: .8 };
    return gait(O, c => ({ hip: [.9 - .02 * bob(c, O.d), 0], tilt: -.12, ...RUN(c) }), { duration: 820, angle: 60, props: [["trail", O.S / O.d]] });
  }
  if (h("claw")) {
    const O = { S: .7, d: .3, lift: .2, kick: .42, heel: .9, strike: -.1 };
    return gait(O, c => ({ hip: [.93 - .03 * bob(c, O.d), 0], tilt: -.14, ...swing(["s", -.05, .02, .33], ["s", .07, -.33, -.2], .12)(c) }), { duration: 760, angle: 75 });
  }
  const O = { S: .5, d: .26, lift: .3, kick: .1, heel: .9, strike: 0, N: 20 };
  // The body drifts toward the landing foot; the free knee drives high in the air.
  return gait(O, c => { const w = cos(2 * PI * (c - .13)); return { hip: [.98 - .1 * bob(c, O.d), 0], tilt: -.14, place: [.38 * w, 0], ...swing(["s", -.02, -.05, .4], ["s", .08, -.38, -.25], .12)(c) }; }, { duration: 1700, angle: 20 });
}

// Carioca: moving to the right, the left foot crosses in front with a high knee, then
// behind, the hips turning each time; the arms stay out for balance.
function carioca() {
  const keys = [], N = 24, V = 1.4; // floor travel per cycle
  // x of a planted foot slides left; each foot plants twice in a cycle.
  const path = (c, first, zs, raise) => {
    const q = (((c - first) % 1) + 1) % 1, half = q < .5 ? 0 : 1, u = (q % .5) / .5, stay = .56, X = .24;
    const z = zs[half], next = zs[1 - half];
    if (u <= stay) return [X - V * .5 * u, 0, z, 0];
    const w = (u - stay) / (1 - stay), e = w - sin(2 * PI * w) / (2 * PI), from = X - V * .5 * stay;
    return [from + (X - from) * e, raise[1 - half] * sin(PI * w), z + (next - z) * e + (raise[1 - half] > .15 ? .16 * sin(PI * w) : 0), .3 * sin(PI * w)];
  };
  for (let i = 0; i < N; i++) {
    const c = i / N, L = path(c, 0, [.17, -.17], [.34, .07]), R = path(c, .25, [0, 0], [.06, .06]), w = cos(2 * PI * (c - .06));
    keys.push(at(c, { hip: [.87, 0], tilt: -.08, turn: -.22 * w, yaw: 0, head: 0, feet: [[-L[0] + .05, .087 + L[1], L[2], L[3]], [R[0] + .1, .087 + R[1], R[2], R[3]]], knee: [.15, .5, 1],
      hands: [["s", .42, -.3, .2 + .12 * w], ["s", .42, -.3, .2 - .12 * w]], elbow: both([.4, -1, -.3]), grip: "x" }));
  }
  return { keys, props: [["track", V, "side"]], angle: 0, pitch: 10, duration: 1900, speed: FAST };
}

// Quick high-knee steps in a circle round a cone, always facing the way of travel.
function circle() {
  const keys = [], STEPS = 8, N = STEPS * 4, R = .72;
  for (let i = 0; i < N; i++) {
    const c = i / N, a = 2 * PI * c, s = (c * STEPS / 2) % 1;
    const leg = p => { const u = ((p % 1) + 1) % 1, up = u < .5 ? 0 : sin(PI * (u - .5) * 2); return [.12, .087 + .3 * up, .02 + .2 * up, .35 * up]; };
    keys.push(at(c, { hip: [.89, 0], tilt: -.14, head: .1, lean: .06, turn: 0, feet: [leg(s), leg(s + .5)], knee: [.12, .5, 1], ...RUN(s + .25), grip: "n", yaw: -a, place: [R * cos(a), R * sin(a)] }));
  }
  return { keys, props: [["cone", 0, 0]], angle: 30, pitch: 22, duration: 3800, speed: FAST };
}

// Skating: a low glide on one leg while the other pushes out to the side and swings back in.
function skate() {
  const keys = [], N = 16, UP = .085;
  for (let i = 0; i < N; i++) {
    const c = i / N, w = cos(2 * PI * c); // 1: gliding on the right foot, left leg pushed out
    const leg = (g, s) => { const o = max(0, -g); return [.1 + .36 * o ** 1.2, .087 + UP + .1 * o ** 2, .03 - .3 * o ** 1.2, .35 * o ** 2]; };
    keys.push(at(c, { hip: [.8, -.12, .1 * w], tilt: -.6, turn: .12 * w, head: .35, lean: -.05 * w, feet: [leg(-w), leg(w)], knee: [.2, .5, 1],
      hands: [mix(["s", .22, -.5, -.3], ["s", -.12, -.42, .38], (1 - w) / 2), mix(["s", .22, -.5, -.3], ["s", -.12, -.42, .38], (1 + w) / 2)], elbow: both([.5, -.8, -.6]), grip: "n" }));
  }
  return { keys, props: [["skates"], ["track", 2.4]], angle: 25, pitch: 10, duration: 2200, speed: FAST };
}

// Riding a bicycle: the pedals go round, hands on the bar.
function cycle() {
  const keys = [], N = 16, C = [.31, .04], R = .17;
  const pedal = a => { const y = C[0] + R * cos(a), z = C[1] + R * sin(a), p = .18 - .16 * sin(a) * 0 + .12 * cos(a - 2.4); return [.12, y + .087 + .015, z - .17, p]; };
  for (let i = 0; i < N; i++) {
    const a = 2 * PI * i / N;
    keys.push(at(i / N, { hip: [1.03, -.24], tilt: -.68, turn: 0, head: .45, feet: [pedal(a + PI), pedal(a)], knee: [.08, .5, 1], hands: both(["w", .22, 1.02, .55]), elbow: both([.4, -1, -.2]), grip: "x" }));
  }
  return { keys, props: [["bicycle", C[0], C[1], R], ["track", 2.8]], angle: 70, pitch: 8, duration: 1000, speed: FAST };
}

// Sprint drills. "arms": kneeling, long straight arm swings that close to a running arm
// action and speed up. "wall": leaning on a wall, one knee up, the legs switching fast.
// "start": from a staggered crouch with one hand on the line, two driving steps, walk back.
function drills(r) {
  const h = r.has;
  if (h("arms")) {
    const K = { hip: [.52, -.1], tilt: -.04, head: 0, feet: [[.13, .087, .33, 0], foot(.13, .21, -.5, 1.05)], knee: [[.12, .5, 1], [.1, -1, .3]], grip: "n" };
    const pose = (t, w, bent) => { const F = mix(["s", .02, -.42, .42], ["s", -.04, -.1, .33], bent), B = mix(["s", .06, -.55, -.26], ["s", .07, -.35, -.2], bent), l = (1 + w) / 2; return at(t, { ...K, hands: [mix(B, F, l), mix(B, F, 1 - l)], elbow: both([.3, -.6, -1]), turn: .08 * w }); };
    const T = [0, .16, .32, .45, .56, .64, .71, .77, .83, .9], n = T.length;
    return { keys: T.map((t, i) => pose(t, i % 2 ? -1 : 1, min(1, max(0, (i < 8 ? i - 1 : n - i) / 3)))), props: [["mat", -.18, 1.1]], angle: 65, pitch: 8, duration: 5200, speed: 4 };
  }
  if (h("wall")) {
    // Body in one line at 50 degrees from the back foot to the head.
    const e = .87, A = [.206, -.72], hip = [A[0] + .86 * sin(e), A[1] + .86 * cos(e)];
    const down = foot(.1, A[0], A[1], .85), up = foot(.1, .56, .06, .55), S = [hip[0] + .545 * sin(e), hip[1] + .545 * cos(e)];
    const k = (t, right) => at(t, { hip, tilt: e - PI / 2, turn: 0, head: .2, feet: right ? [down, up] : [up, down], knee: [.1, .5, 1], hands: both(["w", .2, S[0] + .04, S[1] + .56]), elbow: both([.5, -1, 0]), grip: "z", yaw: PI });
    return { keys: [k(0, true), k(.2, true), k(.28, false), k(.48, false), k(.56, true), k(.64, true), k(.71, false), k(.79, false), k(.87, true)], props: [["wall", -S[1] - .625]], angle: 70, pitch: 8, duration: 5200, speed: 5 };
  }
  // Feet are room spots; the body's own spot moves with it.
  const k = (t, z, l, rt, b, extra = {}) => at(t, { turn: 0, head: .1, knee: [.12, .4, 1], grip: "x", ...b, place: [0, z], feet: [[.1, .087 + (l[1] || 0), l[0] - z, l[2] || 0], [.1, .087 + (rt[1] || 0), rt[0] - z, rt[2] || 0]], ...extra });
  const ST = { hip: [.9, .02], tilt: -.05, hands: both(["s", .05, -.6, .05]), elbow: both([.3, -1, -.2]) };
  const LOW = { hip: [.62, -.02], tilt: -1.28, head: .25, hands: [["s", .06, -.3, -.42], ["w", .1, .06, .62]], elbow: [[.3, .3, -1], [.5, 0, -1]] };
  const drive = (s, tilt) => ({ hip: [.86, .02], tilt, head: .3, hands: s > 0 ? [["s", .06, -.32, -.22], ["s", -.02, -.1, .4]] : [["s", -.02, -.1, .4], ["s", .06, -.32, -.22]], elbow: both([.3, -.6, -1]), turn: -.1 * s });
  const L = [.12], R = [-.22, 0, .35];
  return {
    keys: [k(0, 0, L, R, ST), k(.08, 0, L, R, ST), k(.22, 0, [.12, 0, .1], [-.22, 0, .6], LOW), k(.34, 0, [.12, 0, .1], [-.22, 0, .6], LOW),
      k(.4, .32, [.12, 0, .8], [.32, .2, .4], drive(-1, -.85)), k(.45, .62, [.3, .22, 1.0], [.78], drive(-1, -.72)), k(.51, .98, [1.12, .24, .4], [.78, 0, .85], drive(1, -.6)), k(.56, 1.25, [1.42], [1.0, .15, .9], drive(1, -.45)),
      k(.62, 1.42, [1.42], [1.42, .02], ST), k(.67, 1.42, [1.42], [1.42], ST),
      k(.73, 1.15, [1.42], [1.0, .06, .2], ST), k(.79, .85, [1.0, .06], [.9], ST), k(.85, .5, [.45, .02], [.9, 0, .1], ST), k(.92, .2, [.42], [.05, .07], ST), k(.96, .05, [.25, .06], [-.22, 0, .1], ST)],
    props: [["startLine", .56]], angle: 70, pitch: 8, duration: 7600, speed: 4,
  };
}

// Box skip: a one-leg skip up onto a box and off the other side, then turn and come back.
function boxSkip() {
  const B = .35, X = [-.75, 0, .75], keys = [];
  // One foot planted under the body, the other knee driven up. s: 1 the right foot is down.
  const one = (y, heel, hip, s, knee = .42) => { const d = [.1, .087 + y, -.02, heel], u = foot(.1, max(.17, hip - .5 + knee - .42), .24, .4); return { hip: [hip, 0], tilt: -.1, head: .05, turn: -.1 * s, feet: s > 0 ? [u, d] : [d, u], knee: [.12, .5, 1],
    hands: s > 0 ? [["s", .06, -.36, -.18], ["s", -.02, -.08, .34]] : [["s", -.02, -.08, .34], ["s", .06, -.36, -.18]], elbow: both([.3, -.6, -1]), grip: "n" }; };
  const two = { hip: [.93, 0], tilt: -.02, head: 0, turn: 0, feet: [.1, .087, 0, 0], knee: [.12, .5, 1], hands: both(["s", .05, -.6, .05]), elbow: both([.3, -1, -.2]), grip: "n" };
  const pass = (t0, d, yaw) => {
    const k = (t, body, z) => keys.push(at(t0 + t, { ...body, place: [0, z * d], yaw }));
    k(0, two, X[0]); k(.04, two, X[0]); k(.08, { ...two, hip: [.85, -.05], tilt: -.25 }, X[0]); k(.12, one(0, .7, 1.0, 1), X[0] + .1); k(.18, one(.35, .5, 1.36, 1), X[0] + .45);
    k(.23, one(B, 0, B + .84, -1, .3), X[1]); k(.28, one(B, .7, B + 1.0, -1), X[1] + .06); k(.34, one(B + .2, .5, B + 1.2, -1), X[1] + .35);
    k(.4, one(0, 0, .82, 1, .2), X[2] - .05); k(.45, two, X[2]);
  };
  pass(0, 1, 0); pass(.5, -1, PI);
  return { keys, props: [["block", 0, 0, B, .55, .5]], angle: 70, pitch: 10, duration: 7600, speed: 3.6 };
}

export const GAITS = { gtCarry: carry, gtSled: sled, gtRun: run, gtCarioca: carioca, gtCircle: circle, gtSkate: skate, gtCycle: cycle, gtDrill: drills, gtBoxSkip: boxSkip };
