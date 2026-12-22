// More bodyweight work (key fields are explained in sequences.js): hanging from a pull-up
// bar, crunches on a decline bench, and standing moves. Heights come from the limb
// lengths (arm 0.66 m, torso 0.545 m, leg 0.87 m): hanging from a 2.3 m bar puts the hips
// at about 1.06 m and the feet just off the floor.
const { PI, cos, sin } = Math;
const foot = (x, y, z, p = 0) => [x, y + .087 - .087 * cos(p) - .192 * sin(p), z - .192 + .192 * cos(p) - .087 * sin(p), p];
const FLAT = (x, z, y = .087) => [x, y, z, 0];
const SIDE = ["s", .03, -.6, .06], E_HANG = [.3, -1, .2];

// Hanging from a bar at 2.3 m. "gorilla": underhand, knees bent at 90°; pull up while
// the knees crunch up to the chest. "pike": thighs level and shins hanging, then the
// legs come up to the bar, straightening as they rise. "sprints": straight hang, knees
// driven up one at a time. "behindNeck": wide grip, leaning forward, pulling the bar down
// behind the neck.
function hang(r) {
  const h = r.has, BAR = 2.3, props = [["pullbar", 0, BAR, 1.3]];
  const grip = (x, z = 0) => [["w", x, BAR, z], ["w", x, BAR, z]];
  const straight = foot(.1, .22, .03, .4), E_PULL = [[.3, -1, .4], [.3, -1, .4]], E_TOP = [[.4, -.2, -1], [.4, -.2, -1]];
  const base = { hip: [1.06, 0], tilt: 0, turn: 0, head: 0, feet: straight, knee: [.12, .4, 1], hands: grip(.27), elbow: E_TOP, grip: "x", scap: [.05, 0] };
  if (h("gorilla")) {
    const bent = foot(.1, .62, -.41, 1.3), low = { ...base, grip: "u", feet: bent, knee: [.1, -1, .2] };
    const top = { ...low, hip: [1.485, 0], tilt: .15, scap: [-.02, 0], feet: foot(.1, 1.33, .45, .9), knee: [.1, .4, 1], elbow: E_PULL };
    return { keys: [{ t: 0, ...low }, { t: .1, ...low }, { t: .45, ...top }, { t: .55, ...top }], props, angle: 75, pitch: 5, duration: 4200 };
  }
  if (h("pike")) {
    const start = { ...base, tilt: .08, feet: foot(.1, .63, .44, .3), knee: [.1, .4, 1] };
    // Leaning back as the legs rise; at the top the shins are just under the bar. With the
    // legs up the kneecaps face back toward the head, so the knee bend turns with the hips.
    const top = { ...base, hip: [1.271, .427], tilt: .9, head: .2, feet: foot(.1, 2.05, .2, -1.0), knee: [.1, .3, -1] };
    return { keys: [{ t: 0, ...start }, { t: .1, ...start }, { t: .45, ...top }, { t: .55, ...top }], props, angle: 75, pitch: 5, duration: 4400 };
  }
  if (h("sprints")) {
    const up = foot(.1, .69, .44, .3), drive = s => ({ ...base, feet: s < 0 ? [up, straight] : [straight, up], knee: [.12, .4, 1] });
    return { keys: [{ t: 0, ...drive(-1) }, { t: .5, ...drive(1) }], props, angle: 60, pitch: 5, duration: 1600, speed: 3 };
  }
  // Behind-the-neck pull-up, wide overhand grip.
  // The feet hang under the hips and rise with them.
  const wide = grip(.4), low = { ...base, hip: [1.09, -.058], tilt: -.2, head: -.2, hands: wide, feet: foot(.1, .25, -.08, .4) };
  const top = { ...low, hip: [1.58, -.041], tilt: -.3, head: -.35, scap: [-.03, 0], feet: foot(.1, .76, -.08, .4), elbow: [[1, -1, 0], [1, -1, 0]] };
  return { keys: [{ t: 0, ...low }, { t: .1, ...low }, { t: .42, ...top }, { t: .52, ...top }], props, angle: 30, pitch: 10, duration: 4200 };
}

// A decline bench, 20° down from the high end (z 0.45, 0.72 m up) to the low end
// (z -0.85, 0.25 m up), with a knee roll and an ankle roller past the high end.
export const DECLINE = ["decline", .45, .72, -.85, .25];
export const SLOPE = Math.atan2(.47, 1.3);
// Lying with the head toward the low end: knees over the roll, ankles under the roller.
export const HOOKED = { hip: [.743, .159], tilt: PI / 2 + SLOPE, turn: 0, head: .15, feet: foot(.1, .53, .72, -.5), knee: [.1, 1, .3] };

// "crunch": hands by the head, the shoulders curl up off the pad. "oblique": from 40°
// up, crunch higher while turning so the right elbow comes toward the left knee.
// "reverse": head at the high end holding the frame, legs out level; the knees come
// to the chest as the hips lift off the pad.
function decline(r) {
  const h = r.has, props = [DECLINE];
  if (h("crunch")) {
    const ears = [["b", .13, .02, .13], ["b", .13, .02, .13]], E = [[.6, .2, 1], [.6, .2, 1]];
    const down = { ...HOOKED, hands: ears, elbow: E }, up = { ...down, tilt: PI / 2 + SLOPE - .5, head: .3 };
    return { keys: [{ t: 0, ...down }, { t: .1, ...down }, { t: .42, ...up }, { t: .52, ...up }], props, angle: 80, pitch: 12, duration: 3600 };
  }
  if (h("oblique")) {
    const hands = [["w", .12, .86, .35], ["b", .13, .02, .13]], E = [[.4, -1, .3], [.8, .2, .3]];
    const start = { ...HOOKED, tilt: .87, head: .15, hands, elbow: E }, up = { ...start, tilt: .5, turn: .55, head: .3 };
    return { keys: [{ t: 0, ...start }, { t: .1, ...start }, { t: .42, ...up }, { t: .52, ...up }], props, angle: 55, pitch: 15, duration: 3800 };
  }
  // Reverse crunch: turned the other way round (yaw π), so in the athlete's own frame the
  // bench rises toward -z.
  const lie = { hip: [.562, .341], tilt: PI / 2 - SLOPE, turn: 0, yaw: PI, head: .15, hands: [["w", .14, .8, -.5], ["w", .14, .8, -.5]], elbow: [[.6, 1, 0], [.6, 1, 0]],
    feet: foot(.1, .6, 1.18, -1.2), knee: [.1, .6, .3] };
  const tuck = { ...lie, hip: [.64, .3], feet: foot(.1, .85, .45, .3), knee: [0, .5, -1] };
  return { keys: [{ t: 0, ...lie }, { t: .1, ...lie }, { t: .42, ...tuck }, { t: .52, ...tuck }], props, angle: 80, pitch: 12, duration: 3800 };
}

// Standing. "legLift": hands on a rail, one leg curls up behind. "boxing": jab, cross,
// hook and uppercut from a guard. "towel": arms overhead holding a towel a partner pulls
// from behind; the forearms lower behind the head and press back up. "neck": hands on
// the forehead, then on the back of the head, pressing without moving. "neckSide": one
// hand on the side of the head, then the other. "triceps": leaning on a chest-high bar,
// the elbows bend to bring the head toward the bar. "handstand": upside down with the
// heels on a wall, lowering the head toward the floor and pressing back up.
function standing(r) {
  const h = r.has;
  const stand = (hands, elbow, extra = {}) => ({ legs: [.03, .03], tilt: -.02, turn: 0, lean: 0, head: 0, feet: [.15, .087, 0, 0], knee: [.14, .6, 1], hands, elbow, grip: "n", ...extra });
  if (h("legLift")) {
    const rail = [["w", .22, .95, .42], ["w", .22, .95, .42]], E = [[.4, -1, 0], [.4, -1, 0]];
    const base = stand(rail, E, { tilt: -.08 }), curl = { ...base, feet: [FLAT(.15, 0), foot(.1, .6, -.35, .9)], knee: [[.14, .6, 1], [.1, -.6, 1]] };
    return { keys: [{ t: 0, ...base }, { t: .1, ...base }, { t: .42, ...curl }, { t: .52, ...curl }], props: [["rail", .42, .95]], angle: 80, pitch: 8, duration: 3200 };
  }
  if (h("boxing")) {
    // Orthodox stance, left foot forward: the whole body is bladed (turned) to the right,
    // feet included; the chest only rotates further to throw.
    const feet = [FLAT(.13, .22), [.15, .087, -.2, .3]], guard = ["b", .12, .22, .1], G = { hands: [guard, guard], elbow: [[.6, -1, .3], [.6, -1, .3]] };
    const box = (extra) => ({ legs: [.2, .3], tilt: -.08, turn: 0, yaw: -.35, lean: 0, head: .05, feet, knee: [.2, .6, 1], grip: "x", ...G, ...extra });
    const jab = box({ turn: -.15, hands: [["s", .02, .05, .62], guard], elbow: [[.6, -.6, 0], [.6, -1, .3]] });
    const cross = box({ turn: .45, feet: [FLAT(.13, .22), [.15, .087, -.2, .8]], hands: [guard, ["s", -.05, .05, .62]], elbow: [[.6, -1, .3], [.6, -.6, 0]] });
    const hook = box({ turn: .35, hands: [["b", .15, .32, -.05], guard], elbow: [[1, .3, -.2], [.6, -1, .3]] });
    const upper = box({ legs: [.3, .45], turn: .15, hands: [guard, ["b", .02, .33, .02]], elbow: [[.6, -1, .3], [.3, -1, .1]] });
    const slip = box({ lean: .15, head: .1 });
    return {
      keys: [{ t: 0, ...box() }, { t: .07, ...jab }, { t: .15, ...box() }, { t: .23, ...cross }, { t: .33, ...box() }, { t: .42, ...hook },
        { t: .52, ...box() }, { t: .6, ...upper }, { t: .7, ...box() }, { t: .8, ...slip }, { t: .9, ...box() }],
      angle: 35, pitch: 6, duration: 4800, speed: 3.5,
    };
  }
  if (h("towel")) {
    const up = ["o", .04, .62, .02], behind = ["o", .04, .18, -.17], E = [[.2, .2, 1], [.2, .2, 1]], E_DOWN = [[.1, 1, .4], [.1, 1, .4]];
    return {
      keys: [{ t: 0, ...stand([up, up], E) }, { t: .1, ...stand([up, up], E) }, { t: .45, ...stand([behind, behind], E_DOWN) }, { t: .55, ...stand([behind, behind], E_DOWN) }],
      angle: 70, pitch: 8, duration: 3800,
    };
  }
  if (h("neck")) {
    const forehead = ["b", .21, .15, .04], back = ["b", .22, -.13, .05];
    const F = stand([forehead, forehead], [[.6, -.2, 1], [.6, -.2, 1]]), B = stand([back, back], [[1, .2, 0], [1, .2, 0]]);
    // Between the holds the hands come out round the sides of the head, not through it.
    const out = ["b", .24, .02, .26], O = stand([out, out], [[1, -.2, .2], [1, -.2, .2]]);
    return { keys: [{ t: 0, ...F }, { t: .36, ...F }, { t: .44, ...O }, { t: .52, ...B }, { t: .86, ...B }, { t: .94, ...O }], angle: 50, pitch: 6, duration: 6400 };
  }
  if (h("neckSide")) {
    const press = ["b", .2, .02, .14], E = [1, -.5, 0];
    const L = stand([press, SIDE], [E, E_HANG]), R = stand([SIDE, press], [E_HANG, E]);
    return { keys: [{ t: 0, ...L }, { t: .38, ...L }, { t: .5, ...R }, { t: .88, ...R }], angle: 0, pitch: 6, duration: 6000 };
  }
  if (h("triceps")) {
    // The body stays straight, pivoting on the balls of the feet.
    const feet = foot(.08, .17, -.75, .5), bar = [["w", .2, 1.25, .8], ["w", .2, 1.25, .8]];
    const lean = { hip: [.833, -.194], tilt: -.698, turn: 0, head: .2, feet, knee: [.1, .6, 1], hands: bar, elbow: [[.3, -1, 0], [.3, -1, 0]], grip: "x" };
    const low = { ...lean, hip: [.726, -.088], tilt: -.873, head: .3, elbow: [[.2, -1, .2], [.2, -1, .2]] };
    return { keys: [{ t: 0, ...lean }, { t: .1, ...lean }, { t: .45, ...low }, { t: .55, ...low }], props: [["rail", .8, 1.25]], angle: 80, pitch: 8, duration: 3600 };
  }
  // Handstand push-up: upside down (tilt near π), the back toward a wall with the heels on
  // it; hands on the floor under the shoulders. Turned round (yaw π) so the athlete faces
  // the front of the room and the wall stands behind.
  const air = (y) => foot(.1, y, .25, -PI / 2);
  const top = { hip: [1.242, .085], tilt: PI - .1, turn: 0, yaw: PI, head: 0, feet: air(2.08), knee: [.1, 0, -1], hands: [["w", .25, .05, 0], ["w", .25, .05, 0]],
    elbow: [[.4, 0, .6], [.4, 0, .6]], grip: "x" };
  const low = { ...top, hip: [.902, .085], feet: air(1.74), elbow: [[.6, 0, .6], [.6, 0, .6]] };
  return { keys: [{ t: 0, ...top }, { t: .1, ...top }, { t: .45, ...low }, { t: .52, ...low }], props: [["wall", -.36, 2.4, 1.3]], angle: 80, pitch: 8, duration: 4400 };
}

// Step-up with knee raise onto a 0.45 m box: step up with one foot, stand on it while the
// other knee drives up, step back down; then lead with the other foot. Feet are given
// where they stand in the room, the body's spot moving under them.
function stepKnee() {
  const BOX = .45, top = BOX + .087, onBox = .42, floor = -.1;
  const k = (t, place, lf, rf, hip, knee) => ({ t, place: [0, place], hip, tilt: -.04, turn: 0, head: 0, hands: [SIDE, SIDE], elbow: [E_HANG, E_HANG],
    feet: [lf(place), rf(place)], knee: knee || [.14, .6, 1] });
  const floorFoot = (p, heel = 0) => [.12, .087, floor - p, heel], boxFoot = p => [.12, top, onBox - p, 0];
  const raised = () => foot(.12, .96, .46, .3);
  const side = (t0, lead) => {
    const L = lead < 0, f = (a, b) => L ? [a, b] : [b, a];
    const [lf1, rf1] = f(boxFoot, p => floorFoot(p, .4)), [lf2, rf2] = f(boxFoot, () => raised());
    return [
      k(t0, 0, floorFoot, floorFoot, [.93, -.1]),
      k(t0 + .12, .1, lf1, rf1, [.9, 0]),
      k(t0 + .25, onBox, lf2, rf2, [1.39, 0], L ? [[.14, .6, 1], [.12, .4, 1]] : [[.12, .4, 1], [.14, .6, 1]]),
      k(t0 + .32, onBox, lf2, rf2, [1.39, 0], L ? [[.14, .6, 1], [.12, .4, 1]] : [[.12, .4, 1], [.14, .6, 1]]),
      k(t0 + .42, .1, lf1, rf1, [.9, 0]),
    ];
  };
  return { keys: [...side(0, -1), ...side(.5, 1)], props: [["box", .45, BOX]], angle: 75, pitch: 8, duration: 6400 };
}

// Single-leg butt kick: standing on the right leg with the left knee up; dip, jump off
// the right leg, kick its heel to the buttock in the air, land on it again.
function buttKick() {
  const lifted = foot(.1, .52, .44, .3), K = [[.12, .4, 1], [.14, .6, 1]];
  const k = (t, hip, right, extra = {}) => ({ t, hip, tilt: -.05, turn: 0, head: 0, feet: [lifted, right], knee: K, hands: [["s", .05, -.35, .3], ["s", .05, -.35, .3]], elbow: [[.4, -1, .4], [.4, -1, .4]], ...extra });
  return {
    keys: [k(0, [.95, 0], FLAT(.1, 0)), k(.15, [.95, 0], FLAT(.1, 0)), k(.3, [.8, -.05], FLAT(.1, 0), { tilt: -.25 }),
      k(.42, [1.02, 0], foot(.1, .2, .02, .9), { hands: [["s", .1, .1, .35], ["s", .1, .1, .35]] }),
      k(.52, [1.22, 0], foot(.1, 1.02, -.28, .6), { knee: [[.12, .4, 1], [.1, -1, .2]] }),
      k(.64, [1.02, 0], foot(.1, .2, .02, .9)), k(.74, [.84, -.04], FLAT(.1, 0), { tilt: -.2 })],
    angle: 75, pitch: 8, duration: 3000, speed: 3.5,
  };
}

export const BODYWEIGHT_MORE = {
  bwHang: hang,
  bwDecline: decline,
  bwStand: standing,
  bwStepKnee: stepKnee,
  bwButtKick: buttKick,
};
