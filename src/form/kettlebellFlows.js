// More kettlebell families (key fields are explained in sequences.js): windmills and
// the bent press, Turkish get-ups, floor presses, moves that pass one bell around the
// body, single-leg work and plank rows. As in kettlebells.js, the working arm is the
// right one (index 1): "one" puts the bell in that hand, "pair" puts one in each hand,
// and with neither the bell sits between the hands (hold says which hand has it).
import { LIE } from "./poses.js";
const { PI, cos, sin } = Math;

// Hands and elbows
const SIDE = ["s", .03, -.6, .06];             // arm hanging at the side
const OVER = ["s", 0, .64, 0];                 // locked out straight above the shoulder
const RACK = ["b", .03, .16, .07];             // racked: handle at the upper chest
const E_HANG = [.3, -1, .2], E_OVER = [1, -.2, -.2], E_RACK = [.25, -1, .25];
// Hands together on one bell at [up, front, x] from the middle of the shoulders:
// x moves both hands sideways (positive to the right).
const together = (up, front, x = 0, gap = .05) => [["b", up, front, gap - x], ["b", up, front, gap + x]];
const togetherAt = (x, y, z, gap = .045) => [["w", gap - x, y, z], ["w", gap + x, y, z]];

// A foot placed by where its ankle should be, with the shoe pitched by p
// (negative: toes up, resting on the heel; positive: on the toes).
const foot = (x, y, z, p = 0) => [x, y + .087 - .087 * cos(p) - .192 * sin(p), z - .192 + .192 * cos(p) - .087 * sin(p), p];
const heel = (x, z, y = .1) => foot(x, y, z, -1.3);
const FLAT = (x, z) => [x, .087, z, 0];
const TOES = [.13, .096, -.6, 1.25];           // kneeling foot behind, on the ball, heel up

// Windmill: feet turned 45° away from the bell arm, the bell locked out overhead.
// The hips push out toward the bell while the torso folds down over the front foot,
// eyes on the bell, until the free hand touches the floor. "advanced" keeps the free
// hand behind the back, "pair" picks a second bell up off the floor in front of the
// front foot, "bent" (bent press) starts with the bell at the shoulder and presses it
// up as the body folds away under it.
function windmill(r) {
  const h = r.has, yaw = -PI / 4, feet = [.22, .087, 0, 0];
  const stand = (hands, elbow) => ({ legs: [.03, .03], tilt: -.02, turn: 0, lean: 0, head: 0, feet, knee: [.14, .6, 1], hands, elbow, kb: h("pair") ? [0, 1] : 1, yaw });
  const fold = (hands, elbow, f = 1) => ({
    // Hinge, side bend and twist together stack the shoulders over each other.
    hip: [.92 - .08 * f, -.14 * f, .16 * f], tilt: -.02 - .63 * f, turn: .95 * f, lean: .95 * f, head: .45 * f,
    feet, knee: [[.1, .3, 1], [.35, .5, 1]], hands, elbow, kb: h("pair") ? [0, 1] : 1, yaw,
  });
  let freeLow = ["w", .1, .09, .14], freeUp = SIDE, freeElbow = E_HANG;
  if (h("advanced")) freeLow = freeUp = ["b", -.42, -.13, .1], freeElbow = [.6, -.3, -1];
  if (h("pair")) {
    freeUp = ["w", .345, .913, .1];
    freeLow = ["w", .295, .233, .323];
  }
  const top = [freeUp, OVER], low = [freeLow, OVER], elbows = [freeElbow, E_OVER];
  if (h("bent")) {
    // The bell stays about where it is while the body bends away under it, so the arm
    // straightens; then the athlete stands up under the locked-out bell.
    const mid = [["w", .1, .5, .12], ["s", .03, .33, .02]];
    return {
      keys: [{ t: 0, ...stand([SIDE, RACK], [E_HANG, E_RACK]) }, { t: .08, ...stand([SIDE, RACK], [E_HANG, E_RACK]) },
        { t: .24, ...fold(mid, [E_HANG, [.8, -1, .1]], .5) }, { t: .42, ...fold(low, elbows) }, { t: .5, ...fold(low, elbows) },
        { t: .7, ...stand(top, elbows) }, { t: .78, ...stand(top, elbows) }, { t: .92, ...stand([SIDE, RACK], [E_HANG, E_RACK]) }],
      angle: 20, pitch: 10, duration: 6400,
    };
  }
  return {
    keys: [{ t: 0, ...stand(top, elbows) }, { t: .1, ...stand(top, elbows) }, { t: .45, ...fold(low, elbows) },
      { t: .55, ...fold(low, elbows) }],
    angle: 20, pitch: 10, duration: 5200,
  };
}

// Turkish get-up, bell locked out in the right hand the whole time. Lying on the back
// with the right knee bent, roll up onto the left elbow, then the left hand. "lunge"
// lifts the hips, sweeps the left leg back to kneel, rises to a half kneel and stands
// up from the lunge. "squatUp" pulls the feet in under the hips and stands up from a
// squat. Then everything in reverse, back to lying down.
function getUp(r) {
  const kb = 1, base = { turn: 0, kb, grip: "x" };
  const bell = OVER;
  const lie = { ...base, hip: [LIE, 0], tilt: PI / 2, lean: 0, head: -.09, feet: [heel(.14, .83, .104), FLAT(.17, .42)],
    knee: [[.1, .6, .4], [.15, .9, .5]], hands: [["w", .66, .08, -.12], bell], elbow: [[.2, 1, .2], E_OVER] };
  const elbowUp = { ...lie, hip: [.138, 0], tilt: 1.0, lean: .3, head: .2, hands: [["w", .42, .085, -.08], bell], elbow: [[.3, -.7, -.7], E_OVER] };
  const handUp = { ...lie, hip: [.151, 0], tilt: .5, lean: .38, head: .1, hands: [["w", .52, .05, -.5], bell], elbow: [[.3, -.3, -1], E_OVER] };
  const keys = [{ t: 0, ...lie }, { t: .04, ...lie }, { t: .12, ...elbowUp }, { t: .2, ...handUp }];
  const out = [];
  if (r.has("squatUp")) {
    // Feet pulled in under the hips, still posting on the hand, then a deep squat.
    const squatFeet = [FLAT(.2, .32), FLAT(.2, .34)], squatKnee = [.35, .6, 1];
    const posted = { ...base, hip: [.33, -.05], tilt: .1, lean: .62, head: .1, feet: squatFeet, knee: squatKnee, hands: [["w", .5, .05, -.32], bell], elbow: [[.3, -.3, -1], E_OVER] };
    const squat = { ...base, legs: [.62, 1.5], tilt: -.2, lean: 0, head: .1, feet: squatFeet, knee: squatKnee, hands: [["s", .35, -.3, .2], bell], elbow: [[.6, -1, .2], E_OVER] };
    const stand = { ...base, legs: [.03, .03], tilt: -.02, lean: 0, head: .05, feet: [FLAT(.17, .33), FLAT(.17, .33)], knee: [.14, .6, 1], hands: [["s", .25, -.45, .1], bell], elbow: [[.6, -1, .2], E_OVER] };
    // The straight left leg bends and the foot slides in on its heel before it plants flat.
    const slide = { ...handUp, feet: [foot(.17, .14, .56, -.65), FLAT(.17, .4)], knee: [[.1, .9, .4], [.15, .9, .5]] };
    out.push({ t: .25, ...slide }, { t: .3, ...posted }, { t: .38, ...squat }, { t: .47, ...stand }, { t: .53, ...stand }, { t: .62, ...squat },
      { t: .7, ...posted }, { t: .75, ...slide });
  } else {
    // High bridge on the left hand and right foot, then the left knee goes down behind.
    const bridge = { ...handUp, hip: [.42, .1], tilt: .62, lean: .58, head: .05, feet: [heel(.14, .83, .104), FLAT(.17, .42)], hands: [["w", .46, .05, -.24], bell] };
    const kneelFeet = [TOES, FLAT(.17, .38)], kneelKnee = [[.1, -.25, 1], [.15, .6, 1]];
    const posted = { ...base, hip: [.538, -.08], tilt: -.42, lean: .86, head: .05, feet: kneelFeet, knee: kneelKnee, hands: [["w", .46, .05, .06], bell], elbow: [[.3, -.3, -1], E_OVER] };
    const tall = { ...posted, hip: [.525, -.07], tilt: -.04, lean: 0, hands: [SIDE, bell], elbow: [E_HANG, E_OVER] };
    const stand = { ...base, legs: [.03, .03], tilt: -.02, lean: 0, head: .05, feet: [FLAT(.15, -.02), FLAT(.17, .3)], knee: [.14, .6, 1], hands: [SIDE, bell], elbow: [E_HANG, E_OVER] };
    out.push({ t: .26, ...bridge }, { t: .33, ...posted }, { t: .4, ...tall }, { t: .48, ...stand }, { t: .54, ...stand }, { t: .62, ...tall },
      { t: .68, ...posted }, { t: .74, ...bridge });
  }
  keys.push(...out, { t: .8, ...handUp }, { t: .87, ...elbowUp }, { t: .94, ...lie });
  return { keys, angle: 55, pitch: 12, duration: 15000 };
}

// One-arm floor press, lying on the back. "extended": the right knee is bent and drops
// across the body, rolling the right shoulder up off the floor, and the bell presses up
// and in over the middle of the chest. "legOver": the right leg lies straight across
// the left, the free arm lies out to the side, and the elbow lowers to touch the floor.
function floorPress(r) {
  const h = r.has;
  const lie = { hip: [h("legOver") ? LIE : LIE + .016, 0], tilt: PI / 2, head: -.04, kb: 1, grip: "x" };
  // At the bottom the upper arm lies about 45° from the body, the forearm upright.
  let feet, knee, free, turn = 0, top = OVER, bottom = ["w", .43, .4, -.3];
  if (h("legOver")) {
    // The right ankle rests on the left shin, past it.
    feet = [heel(.1, .84), heel(-.2, .8, .19)];
    knee = [[.1, .6, .2], [.1, .6, .2]];
    free = ["w", .84, .08, -.45];
  } else {
    feet = [heel(.13, .84), FLAT(-.08, .4)];
    knee = [[.1, .6, .2], [-1.4, .6, .2]];
    free = ["w", .64, .08, -.2];
    turn = -.2;
    top = ["s", -.12, .6, 0];
    bottom = ["w", .41, .377, -.29];
  }
  const at = (t, hand, elbow) => ({ t, ...lie, turn, feet, knee, hands: [free, hand], elbow: [[.2, 1, .2], elbow] });
  return {
    keys: [at(0, top, E_OVER), at(.08, top, E_OVER), at(.45, bottom, [.5, -1, .1]), at(.55, bottom, [.5, -1, .1]), at(.9, top, E_OVER)],
    angle: 60, pitch: 22, duration: 3800,
  };
}

// One bell travelling around the body. "halo": held upside down by the horns, it
// circles the head one way, then the other; "haloPress" pauses behind the head and
// presses overhead. "figure": bent over in a wide stance, the bell passes between the
// legs to the other hand reaching from behind, which brings it round the outside of
// its leg. "between": passed from hand to hand under the hips, side to side.
// "pirate": both hands swing it from one side to head height on the other.
// "passLunge": a forward lunge, passing the bell under the front thigh to the other hand.
function around(r) {
  const h = r.has;
  if (h("halo")) {
    const stand = (hands, elbow, cross = false, head = 0, scap = [0, 0]) => ({ legs: [.03, .03], tilt: -.02, head, feet: [.15, .087, 0, 0], hands, elbow, kb: 0, grip: "n", hold: .5, cross, scap });
    // Forearms upright in front of the chest, so the bell sits upside down above the hands.
    // Eight points round the head, so the bell travels a circle instead of cutting
    // corners; elbows rise and point forward while the hands pass behind the head.
    // The arm on the far side from the bell crosses in front of the face, its elbow
    // pointing forward and rising as the hands go behind; the near arm stays outside.
    // The shoulders shrug and the chin drops while the bell passes behind, as lifters do.
    const LOW = [.15, -1, .3], FACE = [0, -.2, 1], HIGH = [.2, .3, 1], UP = [.4, 1, .5], SHRUG = [.05, .02];
    const NEAR_FRONT = [.6, -.6, .4], NEAR_SIDE = [.6, -.3, .5], NEAR_BACK = [.6, .5, .5];
    const front = stand(together(-.01, .19), [LOW, LOW]);
    const frontR = stand(together(.06, .17, .17), [LOW, NEAR_FRONT], [true, false]);
    const right = stand(together(.12, .08, .23), [FACE, NEAR_SIDE], [true, false], 0, SHRUG);
    const backR = stand(together(-.03, -.25, .16), [HIGH, NEAR_BACK], [true, false], -.45, SHRUG);
    const behind = stand(together(-.04, -.27), [UP, UP], false, -.45, SHRUG);
    const backL = stand(together(-.03, -.25, -.16), [NEAR_BACK, HIGH], [false, true], -.45, SHRUG);
    const left = stand(together(.12, .08, -.23), [NEAR_SIDE, FACE], [false, true], 0, SHRUG);
    const frontL = stand(together(.06, .17, -.17), [NEAR_FRONT, LOW], [false, true]);
    const up = stand(together(.62, -.04, 0, .06), [[.5, .2, .6], [.5, .2, .6]]);
    const round = [front, frontR, right, backR, behind, backL, left, frontL];
    const at = (t0, t1, list) => list.map((k, i) => ({ t: t0 + (t1 - t0) * i / list.length, ...k }));
    const keys = h("haloPress")
      // One way round with a press behind the head, then back the other way.
      ? [...at(0, .26, round.slice(0, 5)), { t: .3, ...up }, { t: .35, ...up }, ...at(.4, .62, [behind, backL, left, frontL]),
        ...at(.62, 1, [front, frontL, left, backL, behind, backR, right, frontR])]
      : [...at(0, .5, round), ...at(.5, 1, [front, frontL, left, backL, behind, backR, right, frontR])];
    return { keys, angle: 30, pitch: 8, duration: h("haloPress") ? 8000 : 7000 };
  }
  if (h("pirate")) {
    const body = (x, y, z, turn, hold = false) => ({ legs: [.18, .3], tilt: -.08, turn, head: 0, feet: [.33, .087, 0, 0], knee: [.5, .6, 1],
      hands: togetherAt(x, y, z), elbow: [[.4, -1, .1], [.4, -1, .1]], kb: 0, grip: "x", hold: .5 });
    const mid = body(0, .66, .24, 0), right = body(.55, 1.5, .36, .55), left = body(-.55, 1.5, .36, -.55);
    return {
      keys: [{ t: 0, ...mid }, { t: .2, ...right }, { t: .28, ...right }, { t: .5, ...mid }, { t: .7, ...left }, { t: .78, ...left }],
      angle: 0, pitch: 8, duration: 4400, speed: 2.4,
    };
  }
  if (h("passLunge")) {
    // Lunge forward on the left leg, the right hand passes the bell under the left thigh
    // to the left hand, stand; then the same on the other leg.
    const STAND = [FLAT(.15, 0), FLAT(.15, 0)];
    const lungeFeet = front => front ? [FLAT(.13, .5), [.14, .092, -.48, .9]] : [[.14, .092, -.48, .9], FLAT(.13, .5)];
    const lungeKnee = front => front ? [[.12, .5, 1], [.1, -1, .3]] : [[.1, -1, .3], [.12, .5, 1]];
    const stand = (hold) => ({ legs: [.03, .03], tilt: -.02, head: 0, feet: STAND, knee: [.14, .6, 1], hands: ["s", .162, -.6, .09], elbow: [E_HANG, E_HANG], kb: 0, grip: "n", hold });
    const lunge = (leftFront, hand, hold) => ({ hip: [.5, -.02], tilt: -.641, head: .25, feet: lungeFeet(leftFront), knee: lungeKnee(leftFront),
      hands: hand, elbow: [[.3, -1, .4], [.3, -1, .4]], kb: 0, grip: "n", hold });
    // The hands meet under the front thigh, on the line of the front leg.
    const meet = s => s < 0 ? [["w", .17, .26, .2], ["w", -.09, .26, .2]] : [["w", -.09, .26, .2], ["w", .17, .26, .2]];
    // Lower beside the front knee before moving the weight across.
    const outside = ["w", .358, .374, .285], inside = ["w", .317, .34, .327];
    const beside = (left, hold) => lunge(left, left ? [outside, inside] : [inside, outside], hold);
    return {
      keys: [{ t: 0, ...stand(1) }, { t: .055, ...stand(1) }, { t: .175, ...beside(true, 1) },
        { t: .223, ...lunge(true, meet(-1), 1) }, { t: .27, ...lunge(true, meet(-1), 0) },
        { t: .33, ...beside(true, 0) }, { t: .45, ...stand(0) }, { t: .52, ...stand(0) },
        { t: .635, ...beside(false, 0) }, { t: .683, ...lunge(false, meet(1), 0) },
        { t: .73, ...lunge(false, meet(1), 1) }, { t: .79, ...beside(false, 1) }, { t: .91, ...stand(1) }],
      angle: 50, pitch: 8, duration: 7000,
    };
  }
  // Bent over in a wide stance for "figure" and "between".
  const feet = [.32, .087, 0, 0];
  const bend = (hands, hold, elbow = [[.4, -1, .1], [.4, -1, .1]]) => ({ legs: [.42, 1.15], tilt: -.92, head: .4, feet, knee: [.5, .5, 1], hands, elbow, kb: 0, grip: "n", hold });
  if (h("figure")) {
    // Bell in the right hand in front of the right knee; it passes back between the
    // legs to the left hand, which reaches round the outside of the left leg from behind.
    const FRONT = ["w", .3, .5, .38], IDLE = ["w", .12, .55, .3], TOWARD = ["w", .06, .45, .15];
    const WRAP = ["w", .46, .48, -.06], MEET = ["w", .02, .4, -.12];
    const H = [.4, -1, .1], R = [.6, -.2, -.6];
    return {
      keys: [
        { t: 0, ...bend([IDLE, FRONT], 1) }, { t: .1, ...bend([WRAP, TOWARD], 1, [R, H]) },
        { t: .2, ...bend([MEET, MEET], 1, [R, R]) }, { t: .26, ...bend([MEET, MEET], 0, [R, R]) },
        { t: .38, ...bend([WRAP, IDLE], 0, [R, H]) }, { t: .48, ...bend([FRONT, IDLE], 0) },
        { t: .6, ...bend([TOWARD, WRAP], 0, [H, R]) }, { t: .7, ...bend([MEET, MEET], 0, [R, R]) },
        { t: .76, ...bend([MEET, MEET], 1, [R, R]) }, { t: .88, ...bend([IDLE, WRAP], 1, [H, R]) },
      ],
      angle: 35, pitch: 10, duration: 7200,
    };
  }
  // "between": side to side in a W, the hands meeting under the hips.
  const sideR = [["w", .02, .5, .14], ["w", .195, .539, .385]], sideL = [["w", .195, .539, .385], ["w", .02, .5, .14]];
  const meet = [["w", .035, .4, .02], ["w", .035, .4, .02]];
  return {
    keys: [{ t: 0, ...bend(sideR, 1) }, { t: .2, ...bend(meet, 1) }, { t: .28, ...bend(meet, 0) }, { t: .5, ...bend(sideL, 0) },
      { t: .7, ...bend(meet, 0) }, { t: .78, ...bend(meet, 1) }],
    angle: 20, pitch: 10, duration: 5200,
  };
}

// Single leg. One-legged deadlift (default): the bell in the right hand, standing on
// the right leg; hinge until the torso is level with the floor while the left leg
// reaches straight back. "pistol": the bell held in front by the horns, the left leg
// held straight out in front, squatting all the way down on the right leg.
function oneLeg(r) {
  if (r.has("pistol")) {
    const top = { hip: [.9, -.03, .07], tilt: -.04, head: 0, feet: [foot(.04, .38, .42, -.4), FLAT(.08, 0)], knee: [[.1, .4, 1], [.15, .6, 1]],
      hands: together(-.12, .38), elbow: [[.4, -1, .2], [.4, -1, .2]], kb: 0, palm: -1, grip: "n", hold: .5 };
    const low = { ...top, hip: [.36, -.16, .07], tilt: -.45, head: .2, feet: [foot(.04, .34, .64, -.6), FLAT(.08, 0)], knee: [[.1, .4, 1], [.2, .5, 1]],
      hands: together(-.06, .48) };
    return {
      keys: [{ t: 0, ...top }, { t: .1, ...top }, { t: .45, ...low }, { t: .55, ...low }],
      angle: 70, pitch: 10, duration: 4800,
    };
  }
  const top = { hip: [.92, -.02, .07], tilt: -.04, head: 0, feet: [foot(.1, .16, -.14, .3), FLAT(.08, 0)], knee: [[.1, .2, 1], [.15, .6, 1]],
    // The hips sit over the standing (right) leg, so the bell hangs just outside that thigh.
    hands: [["r", .17, .975, .03], ["r", .31, .975, .07]], elbow: [E_HANG, E_HANG], kb: 0, grip: "n" };
  const low = { ...top, hip: [.85, -.14, .07], tilt: -1.42, head: .35, feet: [foot(.1, .76, -.95, 1.3), FLAT(.08, 0)], knee: [[.1, -1, .1], [.15, .5, 1]],
    hands: [["r", .2, .975, .03], ["r", .3, .975, .03]] };
  return {
    keys: [{ t: 0, ...top }, { t: .1, ...top }, { t: .45, ...low }, { t: .55, ...low }],
    angle: 75, pitch: 10, duration: 4600,
  };
}

// Plank on the floor. "renegade" (with "pair"): hands on the handles of two bells,
// feet wide; row one bell up to the ribs, set it down, then the other. "planted": one
// hand on the floor and one on a bell that stays put; lower, push up explosively and
// land on the other side of the bell, switching hands.
function plank(r) {
  if (r.has("renegade")) {
    const H = .233, z = .45, feet = foot(.27, .23, -.8, 1.12);
    const body = (hands, elbow, x = 0, lean = 0) => ({ hip: [.637, -.03, x], tilt: -1.087, lean, head: .35, feet, knee: [.1, -1, .3], hands, elbow, kb: 0, grip: "n" });
    const down = ["w", .2, H, z], row = ["b", -.3, .06, .22], E_DOWN = [.4, 0, -1], E_ROW = [.3, .2, -1];
    return {
      keys: [{ t: 0, ...body([down, down], [E_DOWN, E_DOWN]) }, { t: .1, ...body([down, down], [E_DOWN, E_DOWN]) },
        { t: .25, ...body([down, row], [E_DOWN, E_ROW], -.04, .06) }, { t: .32, ...body([down, row], [E_DOWN, E_ROW], -.04, .06) },
        { t: .45, ...body([down, down], [E_DOWN, E_DOWN]) }, { t: .55, ...body([down, down], [E_DOWN, E_DOWN]) },
        { t: .7, ...body([row, down], [E_ROW, E_DOWN], .04, -.06) }, { t: .77, ...body([row, down], [E_ROW, E_DOWN], .04, -.06) },
        { t: .9, ...body([down, down], [E_DOWN, E_DOWN]) }],
      props: [], angle: 55, pitch: 18, duration: 5200,
    };
  }
  // Plyo push-up beside a planted bell at the middle (x 0, z .45 in the room).
  const z = .45, onBell = .233, feet = foot(.15, .23, -.8, 1.12);
  const E_DOWN = [.5, 0, -1];
  // One hand is raised on the bell, so the plank sits lower (20° off the floor) and rolls
  // a little toward the floor hand; lowering pivots the straight body about the toes.
  const top = (x, belled, place) => ({ hip: [.53, .01], tilt: -1.22, turn: belled ? .25 : -.25, head: .35, feet, knee: [.1, -1, .3], place: [place, 0],
    hands: belled ? [["w", .2, .05, z], ["w", .16, onBell, z]] : [["w", .16, onBell, z], ["w", .2, .05, z]], elbow: [E_DOWN, E_DOWN], kb: 0, grip: "n" });
  const low = (belled, place) => ({ ...top(0, belled, place), hip: [.44, .05], tilt: -1.36 });
  const air = { ...top(0, true, 0), hip: [.66, -.05], tilt: -1.05, turn: 0, hands: [["w", .2, .34, z], ["w", .2, .34, z]] };
  return {
    keys: [{ t: 0, ...top(0, true, -.16) }, { t: .12, ...low(true, -.16) }, { t: .22, ...air }, { t: .3, ...top(0, false, .16) },
      { t: .38, ...top(0, false, .16) }, { t: .5, ...low(false, .16) }, { t: .6, ...air, place: [0, 0] }, { t: .68, ...top(0, true, -.16) },
      { t: .78, ...top(0, true, -.16) }],
    props: [["kettlebell", 0, z]], angle: 50, pitch: 18, duration: 5200, speed: 2.6,
  };
}

export const KETTLEBELL_FLOWS = {
  kbWindmill: windmill,
  kbGetUp: getUp,
  kbFloorPress: floorPress,
  kbAround: around,
  kbOneLeg: oneLeg,
  kbPlank: plank,
};
