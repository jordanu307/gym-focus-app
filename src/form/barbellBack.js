// Barbell moves with the bar on the back or held overhead, seated barbell work and the
// weighted sissy squat (key fields are explained in sequences.js). The bar sits across
// the upper back just below the neck: hands wide, 4 cm above and 9 cm behind the line
// of the shoulder joints.
const { cos, sin } = Math;
const foot = (x, y, z, p = 0) => [x, y + .087 - .087 * cos(p) - .192 * sin(p), z - .192 + .192 * cos(p) - .087 * sin(p), p];
const FLAT = (x, z, y = .087) => [x, y, z, 0];
const SIDE = ["s", .03, -.6, .06], E_HANG = [.3, -1, .2];

const BACK = [["b", .04, -.09, .38], ["b", .04, -.09, .38]], E_BACK = [[.4, -1, -.4], [.4, -1, -.4]];
const OVER = (w = .3, h = .6, z = 0) => [["o", w, h, z], ["o", w, h, z]], E_OVER = [[1, -.2, -.2], [1, -.2, -.2]];
const KNEE = [.14, .6, 1];
const stand = (hands, elbow, extra = {}) => ({ legs: [.03, .03], tilt: -.02, turn: 0, lean: 0, head: 0, feet: [.16, .087, 0, 0], knee: KNEE, hands, elbow, grip: "x", ...extra });
const at = (t, k) => ({ t, ...k });

// Bar on the back. "sideBend": bending at the waist to one side, then the other.
// "sideSplit": wide stance, sinking toward the right foot. "stepUp": onto a box with the
// right foot, then the left, and back down. "pressBehind": from the back up overhead.
// "rockCalf": up on the toes, then back on the heels lifting the toes. "elevLunge":
// from a low platform, stepping back until the back knee touches the floor, each leg.
// "kneel": kneeling, sitting back to the calves. "plateMover": a wide squat with one foot
// on a plate, then a side step and the plate pushed across for the next rep. "goodMorning":
// from bent over under a bar resting in chains, the hips drive up to standing.
// "oneLegSquat": rear foot on a bench, down until the front thigh is level.
function back(r) {
  const h = r.has;
  const base = stand(BACK, E_BACK);
  if (h("sideBend")) {
    const bend = s => ({ ...base, lean: -.3 * s });
    return { keys: [at(0, base), at(.2, bend(1)), at(.3, bend(1)), at(.5, base), at(.7, bend(-1)), at(.8, bend(-1))], angle: 0, pitch: 8, duration: 4400 };
  }
  if (h("sideSplit")) {
    const wide = { ...base, legs: undefined, hip: [.9, 0], feet: [.45, .087, 0, 0], knee: [.5, .5, 1] };
    const low = { ...wide, hip: [.66, -.05, .22], tilt: -.25, head: .15, knee: [[.3, .5, 1], [.7, .4, 1]] };
    return { keys: [at(0, wide), at(.1, wide), at(.45, low), at(.55, low), at(.9, wide)], angle: 10, pitch: 8, duration: 3800 };
  }
  if (h("stepUp")) {
    // Feet are given where they stand in the room; the body's spot moves under them.
    const BOX = .4, top = BOX + .087, onBox = .42, floor = -.12;
    const k = (t, place, l, rt, hip) => ({ t, ...base, legs: undefined, hip, place: [0, place], feet: [l(place), rt(place)] });
    const fl = (p, heel = 0) => [.12, .087, floor - p, heel], bx = (p, x = .12) => [x, top, onBox - p, 0];
    return {
      keys: [k(0, 0, fl, fl, [.93, -.08]), k(.15, .12, p => fl(p, .4), bx, [.92, 0]), k(.32, onBox, bx, bx, [1.33, 0]), k(.42, onBox, bx, bx, [1.33, 0]),
        k(.58, .12, p => fl(p, .4), bx, [.92, 0]), k(.75, 0, fl, fl, [.93, -.08])],
      props: [["box", .45, BOX]], angle: 75, pitch: 8, duration: 5200,
    };
  }
  if (h("pressBehind")) {
    // The bar travels up and down round the back of the head, not through it.
    const up = stand(OVER(.38, .62, -.02), E_OVER), clear = stand(OVER(.38, .3, -.2), E_OVER);
    return { keys: [at(0, base), at(.1, base), at(.26, clear), at(.42, up), at(.52, up), at(.7, clear), at(.88, base)], angle: 30, pitch: 8, duration: 3600 };
  }
  if (h("rockCalf")) {
    const soft = { ...base, legs: [.06, .08] };
    // Rocking back, the foot turns about the heel, so the ankle rises a little on the way.
    const toes = { ...soft, feet: [.16, .087, 0, .55] }, heels = { ...soft, feet: foot(.16, .1, 0, -.3) }, half = { ...soft, feet: foot(.16, .096, 0, -.15) };
    return { keys: [at(0, soft), at(.2, toes), at(.3, toes), at(.48, soft), at(.56, half), at(.65, heels), at(.75, heels), at(.83, half), at(.9, soft)], angle: 75, pitch: 6, duration: 4400 };
  }
  if (h("elevLunge")) {
    const P = .15, onTop = FLAT(.13, 0, .087 + P);
    const up = { ...base, legs: undefined, hip: [1.08, -.02], feet: [onTop, onTop] };
    const split = s => {
      const rear = foot(.13, .21, -.72, 1.0), front = FLAT(.13, .05, .087 + P);
      return { feet: s < 0 ? [rear, front] : [front, rear], knee: s < 0 ? [[.1, -1, .3], [.12, .5, 1]] : [[.12, .5, 1], [.1, -1, .3]] };
    };
    const step = s => ({ ...up, hip: [.85, -.15], tilt: -.08, ...split(s) }), low = s => ({ ...up, hip: [.5, -.25], tilt: -.12, ...split(s) });
    return {
      keys: [at(0, up), at(.1, step(-1)), at(.24, low(-1)), at(.3, low(-1)), at(.42, step(-1)), at(.5, up), at(.6, step(1)), at(.74, low(1)),
        at(.8, low(1)), at(.92, step(1))],
      props: [["block", 0, 0, P, .9, .7]], angle: 80, pitch: 8, duration: 6400,
    };
  }
  if (h("kneel")) {
    // Shins flat on the floor, knees just ahead of the hips; sitting back keeps the
    // knee planted while the hips fold down onto the calves.
    const feet = foot(.13, .085, -.42, 2.9);
    const tall = { ...base, legs: undefined, hip: [.5, .01], tilt: -.04, feet, knee: [.1, -.25, 1] };
    const sit = { ...tall, hip: [.29, -.36], tilt: -.45, head: .15 };
    // On the way the hips swing on an arc round the planted knee (20° and 40° back).
    const arc = (a, tilt) => ({ ...tall, hip: [.06 + .438 * cos(a), .01 - .438 * sin(a)], tilt, head: .1 });
    const a1 = arc(.35, -.15), a2 = arc(.7, -.3);
    return { keys: [at(0, tall), at(.1, tall), at(.22, a1), at(.34, a2), at(.45, sit), at(.55, sit), at(.66, a2), at(.78, a1), at(.9, tall)], angle: 80, pitch: 8, duration: 3600 };
  }
  if (h("plateMover")) {
    // Rep one: right foot on the plate; squat; side-step right past it; the left foot
    // pushes the plate back across; left foot on it for a wide stance. Rep two mirrors
    // this back to the start. The plate's spot rides in the "ball" field.
    const PL = .045, ON = .087 + PL, W = .32;
    const k = (t, place, l, rt, hip, plate, extra = {}) => ({ t, ...base, legs: undefined, hip, place: [place, 0], tilt: -.04,
      feet: [[-(l - place), l === plate ? ON : .087, 0, 0], [rt - place, rt === plate ? ON : .087, 0, 0]], knee: [.4, .55, 1], ball: [plate - place, .023, 0], ...extra });
    const squat = { tilt: -.42, head: .2 };
    return {
      keys: [k(0, 0, -W, W, [.86, -.02], W), k(.12, 0, -W, W, [.5, -.2], W, squat), k(.24, 0, -W, W, [.86, -.02], W),
        k(.31, .62, .5, .74, [.93, -.02], W), k(.38, .62, .1, .74, [.88, -.02], .1), k(.44, .42, .1, .74, [.86, -.02], .1),
        k(.5, .42, .1, .74, [.86, -.02], .1), k(.62, .42, .1, .74, [.5, -.2], .1, squat), k(.74, .42, .1, .74, [.86, -.02], .1),
        k(.81, -.2, -.32, -.08, [.93, -.02], .1), k(.88, -.2, -.32, .3, [.88, -.02], .3), k(.94, 0, -.32, .3, [.86, -.02], .3)],
      angle: 0, pitch: 12, duration: 8400,
    };
  }
  if (h("goodMorning")) {
    const bent = { ...base, legs: undefined, hip: [.86, -.18], tilt: -1.3, head: .45, knee: [.2, .6, 1], feet: [.18, .087, 0, 0] };
    const up = { ...bent, hip: [.93, -.03], tilt: -.04, head: 0 };
    return { keys: [at(0, bent), at(.1, bent), at(.45, up), at(.55, up), at(.9, bent)], props: [["chains", .43, .56, 2.1, 1.0]], angle: 80, pitch: 8, duration: 4000 };
  }
  // One-leg (Bulgarian) squat: rear foot laid on a bench behind, front thigh to level.
  const rear = foot(.12, .53, -.82, 2.4), front = FLAT(.13, .3);
  const top = { ...base, legs: undefined, hip: [.9, -.15], feet: [rear, front], knee: [[.1, -.6, .8], [.12, .5, 1]] };
  const low = { ...top, hip: [.55, -.2], tilt: -.25, head: .1 };
  return { keys: [at(0, top), at(.1, top), at(.45, low), at(.55, low), at(.9, top)], props: [["flat", -1.15, -.6, .45]], angle: 80, pitch: 8, duration: 4000 };
}

// Presses. "bradford" (seated): from the front of the shoulders up over the head and
// down behind it, back over and down in front. "bradfordStand": the same standing,
// hands at shoulder width, elbows never quite locked. "seatedPress": seated against a
// back pad, from overhead down to the shoulders and up.
function press(r) {
  const h = r.has;
  const sit = { hip: [.55, -.03], tilt: 0, turn: 0, lean: 0, head: 0, feet: [FLAT(.2, .42), FLAT(.2, .42)], knee: [.2, .6, 1], grip: "x" };
  if (h("bradfordStand")) {
    const front = [["b", .03, .14, .27], ["b", .03, .14, .27]], behind = [["b", .06, -.1, .29], ["b", .06, -.1, .29]], over = OVER(.28, .55, -.02);
    const F = stand(front, [[.5, -1, .4], [.5, -1, .4]]), O = stand(over, E_OVER), B = stand(behind, E_BACK), C = stand(OVER(.28, .3, -.2), E_OVER);
    return { keys: [at(0, F), at(.2, O), at(.31, C), at(.42, B), at(.52, C), at(.62, O), at(.82, F)], angle: 30, pitch: 8, duration: 4800 };
  }
  if (h("bradford")) {
    const front = [["b", .03, .14, .36], ["b", .03, .14, .36]], behind = BACK, over = OVER(.36, .58, -.02);
    const F = { ...sit, hands: front, elbow: [[.6, -1, .3], [.6, -1, .3]] }, O = { ...sit, hands: over, elbow: E_OVER }, B = { ...sit, hands: behind, elbow: E_BACK };
    // Over and behind, the bar goes round the back of the head.
    const C = { ...sit, hands: OVER(.36, .3, -.2), elbow: E_OVER };
    return { keys: [at(0, F), at(.2, O), at(.31, C), at(.42, B), at(.52, C), at(.62, O), at(.82, F)], props: [["seat", .45, -.03]], angle: 30, pitch: 8, duration: 4800 };
  }
  const up = { ...sit, tilt: .06, hands: OVER(.32, .6, .06), elbow: E_OVER }, down = { ...sit, tilt: .06, hands: [["b", .02, .13, .32], ["b", .02, .13, .32]], elbow: [[.6, -1, .3], [.6, -1, .3]] };
  return { keys: [at(0, up), at(.1, up), at(.45, down), at(.52, down), at(.88, up)], props: [["seat", .45, -.03], ["incline", 1.28, -.28, 1.45, .62]], angle: 40, pitch: 8, duration: 3600 };
}

// Seated on the end of a flat bench. "twist": bar on the back, the waist turning side
// to side. "calfRaise": the bar across the thighs just above the knees, balls of the feet on a
// block, heels rising and sinking.
function seated(r) {
  const sit = { hip: [.55, -.03], tilt: 0, turn: 0, lean: 0, head: 0, feet: [FLAT(.2, .42), FLAT(.2, .42)], knee: [.2, .6, 1], grip: "x" };
  const bench = ["flat", -.45, .2, .45];
  if (r.has("twist")) {
    const S = { ...sit, hands: BACK, elbow: E_BACK }, T = s => ({ ...S, turn: .5 * s });
    return { keys: [at(0, S), at(.2, T(1)), at(.3, T(1)), at(.5, S), at(.7, T(-1)), at(.8, T(-1))], props: [bench], angle: 30, pitch: 15, duration: 4400 };
  }
  const BALL = .1 + .087, bar = [["w", .32, .66, .32], ["w", .32, .66, .32]], E = [[.4, -1, 0], [.4, -1, 0]];
  const low = { ...sit, feet: [.15, BALL, .4, -.25], hands: bar, elbow: E }, high = { ...low, feet: [.15, BALL, .4, .6] };
  return { keys: [at(0, low), at(.1, low), at(.42, high), at(.52, high), at(.88, low)], props: [bench, ["block", 0, .55, .1, .55, .2]], angle: 75, pitch: 8, duration: 3600 };
}

// Weighted sissy squat: on the toes, one hand on a rack upright, the other holding a
// plate on the chest; the knees travel forward and down while the hips stay open, so the
// thighs and torso lean back in one line.
function sissy() {
  const toes = foot(.12, .22, 0, 1.0);
  const top = { hip: [.97, 0], tilt: 0, turn: 0, head: 0, feet: toes, knee: [.14, .6, 1], hands: [["w", .42, 1.1, .05], ["b", -.13, .155, .02]],
    elbow: [[.4, -1, 0], [.6, -1, -.3]], grip: "n" };
  const low = { ...top, hip: [.76, .1], tilt: .61, head: -.2 };
  return { keys: [at(0, top), at(.1, top), at(.45, low), at(.55, low), at(.9, top)], props: [["post", -.45, .05, 2.1]], angle: 75, pitch: 8, duration: 4000 };
}

export const BARBELL_BACK = {
  bbBack: back,
  bbPress: press,
  bbSeated: seated,
  bbSissy: sissy,
};
