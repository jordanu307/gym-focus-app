// Bands, the exercise ball, EZ-bar floor flyes and machines (key fields are explained in
// sequences.js). For exercise-ball moves the "ball" field is the middle of the big ball.
import { BARBELL_BACK } from "./barbellBack.js";
import { onSide } from "./dumbbells.js";
const { PI, cos, sin, sqrt, asin } = Math;
const FLAT = (x, z, y = .087) => [x, y, z, 0];
const foot = (x, y, z, p = 0) => [x, y + .087 - .087 * cos(p) - .192 * sin(p), z - .192 + .192 * cos(p) - .087 * sin(p), p];
const at = (t, k) => ({ t, ...k });
const both = h => [h, h];
const hold = (a, b, extra) => ({ keys: [at(0, a), at(.1, a), at(.45, b), at(.55, b), at(.9, a)], duration: 3800, ...extra });
const BACK = both(["b", .04, -.09, .38]), E_BACK = both([.4, -1, -.4]);

// "morning": a band from a low post behind, between the legs and up round the neck; bend
// at the hips and drive back up. "bridge": lying with a band across the hips, pushing
// them up. "monster": bands round the ankles and knees, short steps forward, then back.
// "legCurl": sitting on a bench, a band from in front hooked behind the ankles.
function bands(r) {
  const h = r.has;
  if (h("morning")) {
    const S = { feet: [.2, .087, 0, 0], knee: [.2, .6, 1], hands: both(["b", -.08, .2, .1]), elbow: both([.7, -1, -.1]), grip: "z", turn: 0 };
    return hold({ ...S, legs: [.04, .06], tilt: -.02, head: 0 }, { ...S, legs: undefined, hip: [.82, -.27], tilt: -1.4, head: .4 }, { props: [["neckBand", .15, -1.25]], angle: 75, pitch: 8 });
  }
  if (h("bridge")) {
    const S = { turn: 0, head: -.05, feet: FLAT(.17, .42), knee: [.15, 1, .2], hands: both(["w", .4, .05, -.05]), elbow: both([1, -.1, -.3]), grip: "n" };
    return hold({ ...S, hip: [.13, 0], tilt: PI / 2, }, { ...S, hip: [.37, -.05], tilt: PI / 2 + .43, head: -.35 }, { props: [["lapBand", .62, 0]], angle: 60, pitch: 12 });
  }
  if (h("monster")) {
    // Feet are room spots; the body's own spot moves along with them.
    const S = { tilt: -.3, turn: 0, head: .2, knee: [.35, .6, 1], hands: both(["b", -.2, .26, .1]), elbow: both([.6, -1, -.2]), grip: "z" };
    const k = (t, l, rt, lift = 0) => { const c = (l + rt) / 2; const f = (z, up) => [.24, up ? .17 : .087, z - c, up ? .15 : 0]; return at(t, { ...S, hip: [.78, -.16], place: [0, c], feet: [f(l, lift === -1), f(rt, lift === 1)] }); };
    const A = .3;
    return {
      keys: [k(0, 0, 0), k(.06, 0, A / 2, 1), k(.125, 0, A), k(.19, A, A, -1), k(.25, 2 * A, A), k(.31, 2 * A, 2 * A, 1), k(.375, 2 * A, 3 * A), k(.44, 2.5 * A, 3 * A, -1), k(.5, 3 * A, 3 * A),
        k(.56, 2.5 * A, 3 * A, -1), k(.625, 2 * A, 3 * A), k(.69, 2 * A, 2 * A, 1), k(.75, 2 * A, A), k(.81, A, A, -1), k(.875, 0, A), k(.94, 0, A / 2, 1)],
      props: [["legBands"]], angle: 45, pitch: 10, duration: 7200, speed: 2.2,
    };
  }
  const S = { hip: [.55, -.05], turn: 0, tilt: .16, head: -.1, knee: [.1, 1, .5], hands: both(["w", .24, .47, -.2]), elbow: both([.5, 0, -1]), grip: "n" };
  const out = { ...S, feet: foot(.1, .5, .8, -PI / 2 + .1) }, mid = { ...S, feet: foot(.1, .235, .66, -.8) }, back = { ...S, feet: foot(.1, .13, .27, .15) };
  return { keys: [at(0, out), at(.1, out), at(.27, mid), at(.44, back), at(.54, back), at(.73, mid), at(.9, out)], props: [["flat", -.6, .2, .45], ["ankleBand", .12, 1.75]], angle: 65, pitch: 10, duration: 3800 };
}

// Exercise ball. "legCurl": shoulders on the floor, hips up, heels roll the ball in.
// "balance": belly on the ball, hands on the floor, legs lifted. "crunch": lower back
// over the ball. "pullIn": push-up position, shins on the ball, knees to the chest.
// "bridge": upper back on the ball, hips dropped and driven up. "extend": belly on the
// ball holding a plate, the back lifting the chest. "sideways": side on the ball holding
// a plate by the head, bending sideways.
function ball(r) {
  const h = r.has, R = .27;
  if (h("legCurl")) {
    // The shoulders stay put on the floor; the body is a straight line at the start.
    const S = (e, ankle, p, bz) => ({ hip: [.115 + .545 * sin(e), -.52 + .545 * cos(e)], tilt: PI / 2 + e, turn: 0, head: -e * .8, feet: foot(.09, ankle[0], ankle[1], p), knee: [.08, 1, .2], hands: both(["w", .42, .05, -.18]), elbow: both([1, -.1, -.2]), grip: "x", ball: [0, R, bz] });
    const out = S(.36, [.615, .785], -PI / 2 + .3, .74), mid = S(.44, [.63, .58], -1.1, .62), curl = S(.52, [.63, .37], -.72, .5);
    return { keys: [at(0, out), at(.1, out), at(.27, mid), at(.44, curl), at(.54, curl), at(.73, mid), at(.9, out)], angle: 70, pitch: 10, duration: 3800 };
  }
  if (h("balance")) {
    const S = { turn: 0, head: .4, knee: [.1, -1, .2], hands: both(["w", .2, .05, .62]), elbow: both([.7, .2, -1]), grip: "x", ball: [0, R, 0] };
    const rest = { ...S, hip: [.645, -.12], tilt: -1.66, feet: [.12, .1, -.93, .95] }, up = { ...S, hip: [.665, -.08], tilt: -1.72, feet: foot(.1, .72, -.93, PI - .5) };
    return { keys: [at(0, rest), at(.1, rest), at(.35, up), at(.75, up), at(.95, rest)], angle: 75, pitch: 10, duration: 5600 };
  }
  if (h("crunch")) {
    const S = { turn: 0, feet: FLAT(.2, .66), knee: [.15, 1, .4], elbow: both([.8, -.6, .3]), grip: "x", ball: [0, R, 0], hands: both(["b", -.1, .16, .05]) };
    return hold({ ...S, hip: [.575, .25], tilt: 1.62, head: .15 }, { ...S, hip: [.575, .25], tilt: 1.02, head: -.35 }, { angle: 65, pitch: 10 });
  }
  if (h("pullIn")) {
    const S = { turn: 0, knee: [.08, -1, .5], hands: both(["w", .22, .05, .5]), elbow: both([.4, 0, -1]), grip: "x" };
    const long = { ...S, hip: [.645, -.05], tilt: -1.5, head: .3, feet: foot(.09, .61, -.91, PI - .25), ball: [0, R, -.6] };
    // The hips lift first (turning about the shoulders) so the knees clear the ball.
    const over = (a, ankle, z) => ({ ...S, hip: [.68 + .545 * sin(a), .5 - .545 * cos(a)], tilt: -PI / 2 - a, head: .1, feet: foot(.09, .61, ankle, PI - .25), ball: [0, R, z] });
    const lift = over(.4, -.66, -.52), draw = over(.52, -.4, -.4), tuck = over(.42, -.15, -.25);
    return { keys: [at(0, long), at(.1, long), at(.24, lift), at(.35, draw), at(.46, tuck), at(.55, tuck), at(.66, draw), at(.77, lift), at(.91, long)], angle: 80, pitch: 8, duration: 4400 };
  }
  if (h("bridge")) {
    const S = { turn: 0, feet: FLAT(.2, .86), knee: [.15, 1, .3], hands: both(["h", .2, .06, .04]), elbow: both([1, -.4, -.4]), grip: "n", ball: [0, R, -.02] };
    return hold({ ...S, hip: [.36, .3], tilt: 1.0, head: -.3 }, { ...S, hip: [.62, .43], tilt: PI / 2 + .03, head: -.05 }, { angle: 75, pitch: 10 });
  }
  if (h("extend")) {
    const S = { hip: [.62, -.2], turn: 0, feet: [.18, .1, -1.12, .9], knee: [.1, -1, .3], hands: both(["b", .06, .16, .13]), elbow: both([1, -.6, -.3]), grip: "n", ball: [0, R, 0] };
    return hold({ ...S, tilt: -1.8, head: .1 }, { ...S, tilt: -1.12, head: .1 }, { angle: 70, pitch: 10 });
  }
  // The trunk pivots at the waist over the ball: the hips stay, the shoulders rise.
  const k = e => {
    const B = onSide(e, -1, [0, .6, .2], [[-.16, .1, .98], [.2, .1, .92]]), { add, up, front, across, lower, upper } = B;
    const head = add(add(add(lower, across, .206), up, .22), across, .12);
    const rest = add(add(add(lower, across, .1), up, -.3), front, .16);
    return { ...B.body, hands: [B.hand(rest, -1), B.hand(add(head, front, .03), 1)], elbow: [B.pole([-1, .1, .2], -1), B.pole([0, 1, .6], 1)], cross: true, grip: "n", ball: B.hand([0, R, 0], 1).slice(1) };
  };
  return { keys: [at(0, k(-.12)), at(.1, k(-.12)), at(.45, k(.5)), at(.55, k(.5)), at(.9, k(-.12))], angle: -60, pitch: 12, duration: 3800 };
}

// Push-up position with each hand on its own EZ bar, lying front to back: the bars roll
// apart to the sides and back together, arms nearly straight.
function floorFlyes() {
  const A = [.21, -.9], k = (t, x) => {
    const reach = .635, S = .112 + sqrt(reach * reach - (x - .206) ** 2), e = asin((S - A[0]) / 1.41);
    return at(t, { hip: [A[0] + .865 * sin(e), A[1] + .865 * cos(e)], tilt: -(PI / 2 - e), turn: 0, head: .3, feet: foot(.12, A[0], A[1], 1.12), knee: [.1, -1, .3], hands: both(["w", x, .112, .42]), elbow: both([.6, .3, -1]), grip: "n" });
  };
  return { keys: [k(0, .2), k(.1, .2), k(.28, .4), k(.45, .56), k(.53, .56), k(.72, .4), k(.9, .2)], angle: 25, pitch: 14, duration: 4200 };
}

// Machines. "gluteHam": shins locked level, the body swings up from the knees.
// "reverseHyper": belly on a high pad, the legs swing back up with a pendulum.
// "lieSquat": lying on a sliding carriage, feet against a plate. "tRow": chest on an
// incline pad, rowing a lever loaded with plates.
function machines(r) {
  const h = r.has;
  if (h("gluteHam")) {
    const K = [.95, 0], k = (t, a) => at(t, { hip: [K[0] + .438 * sin(a), K[1] + .438 * cos(a)], tilt: -(PI / 2 - a), turn: 0, head: .15, feet: foot(.1, K[0], K[1] - .43, PI / 2), knee: [.05, -1, .4],
      hands: both(["b", -.1, .17, .05]), elbow: both([.8, -.6, .3]), grip: "x" });
    return { keys: [k(0, .02), k(.08, .02), k(.28, .72), k(.47, 1.42), k(.55, 1.42), k(.75, .72), k(.94, .02)], props: [["ghd", K[0], K[1]]], angle: 80, pitch: 8, duration: 4800 };
  }
  if (h("reverseHyper")) {
    const H = [1.06, -.06], k = (t, a) => at(t, { hip: H, tilt: -PI / 2, turn: 0, head: .4, feet: foot(.1, H[0] - .855 * cos(a), H[1] - .855 * sin(a), a), knee: [.05, 0, 1], hands: both(["w", .23, .78, .62]), elbow: both([.8, 0, .4]), grip: "n" });
    return { keys: [k(0, -.35), k(.05, -.35), k(.17, .1), k(.27, .55), k(.36, 1.0), k(.46, 1.45), k(.54, 1.45), k(.66, 1.0), k(.76, .55), k(.86, .1), k(.96, -.35)], props: [["reverseHyper", H[0], H[1]]], angle: 80, pitch: 8, duration: 4200 };
  }
  if (h("lieSquat")) {
    const S = { tilt: PI / 2 - .12, turn: 0, head: -.05, feet: foot(.2, .62, .95, -PI / 2), knee: [.3, 1, .1], elbow: both([1, -.5, .3]), grip: "n" };
    const k = z => ({ ...S, hip: [.58, z], hands: both(["h", .3, .0, -.12]) });
    return hold(k(.52), k(.13), { props: [["lieSled", .95, .62]], angle: 65, pitch: 14 });
  }
  if (h("tRow")) {
    const S = { hip: [.714, 0], tilt: -1.05, turn: 0, head: .35, feet: [.24, .087, -.58, .42], knee: [.25, -.3, 1], grip: "n" };
    return hold({ ...S, hands: both(["s", .04, -.62, .06]), elbow: both([.3, -1, -.3]) }, { ...S, hands: both(["b", -.2, .13, .25]), elbow: both([.4, .6, -1]) }, { props: [["pad", -.12, .62, 1], ["tLever", -.95]], angle: 65, pitch: 10 });
  }
  if (h("lungeJump")) {
    const S = { hands: BACK, elbow: E_BACK, grip: "x", turn: 0, tilt: -.05, head: 0 };
    const split = s => { const f = FLAT(.12, .36), b = foot(.12, .23, -.52, .95); return s < 0 ? [f, b] : [b, f]; };
    const K = s => s < 0 ? [[.12, .6, 1], [.1, -.2, 1]] : [[.1, -.2, 1], [.12, .6, 1]];
    const k = (t, y, s) => at(t, { ...S, hip: [y, -.04], feet: split(s), knee: K(s) });
    // Off the floor the legs pass each other close under the hips.
    const air = (t, y, s) => at(t, { ...S, hip: [y, -.04], feet: s < 0 ? [[.12, .29, .12, .35], [.12, .27, -.2, .6]] : [[.12, .27, -.2, .6], [.12, .29, .12, .35]], knee: K(s) });
    const cycle = (t0, s) => [k(t0, .72, s), k(t0 + .1, .5, s), k(t0 + .2, .76, s), air(t0 + .27, 1.04, s), air(t0 + .33, 1.06, -s), k(t0 + .42, .78, -s)];
    return { keys: [...cycle(0, -1), ...cycle(.5, 1)], angle: 75, pitch: 8, duration: 4000, speed: 3.4 };
  }
  // Smith split squat, rear foot on a bench; the bar stays on its vertical rails.
  const seq = BARBELL_BACK.bbBack({ has: () => false });
  return { ...seq, keys: seq.keys.map(k => k.hip[0] > .8 ? { ...k, hip: [.9, -.15] } : { ...k, hip: [.55, -.197], tilt: -.1 }) };
}

export const STATIONS = { stBands: bands, stBall: ball, stFloorFlyes: floorFlyes, stMachine: machines };
