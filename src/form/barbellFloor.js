// Barbell work on the floor, wrist and grip work, the car-driver plate turn and landmine
// moves (key fields are explained in sequences.js). A bar on the floor has its middle
// 0.225 m up, the radius of its plates.
const { cos, sin } = Math;
const foot = (x, y, z, p = 0) => [x, y + .087 - .087 * cos(p) - .192 * sin(p), z - .192 + .192 * cos(p) - .087 * sin(p), p];
const FLAT = (x, z, y = .087) => [x, y, z, 0];
const BAR = .225;
const at = (t, k) => ({ t, ...k });
const both = h => [h, h];
const STRAIGHT = [.4, 0, -1];
const stand = (hands, elbow, extra = {}) => ({ legs: [.03, .03], tilt: -.02, turn: 0, lean: 0, head: 0, feet: [.16, .087, 0, 0], knee: [.14, .6, 1], hands, elbow, grip: "x", ...extra });

// "pike": push-up position with the hands on a bar, arms straight down; the hips lift
// and the bar rolls back toward the feet, then out again. "fromBench": kneeling on a
// bench, the bar rolls forward out past the head and back, arms straight.
function rollout(r) {
  if (r.has("fromBench")) {
    const TOP = .45, feet = foot(.13, TOP + .085, -.52, 2.9);
    const knee = [.1, -.25, 1], E = [[1, .1, 0], [1, .1, 0]];
    const kneel = { hip: [TOP + .45, -.1], tilt: -1.64, turn: 0, head: .5, feet, knee, hands: both(["w", .15, BAR, .46]), elbow: E, grip: "x" };
    const out = { ...kneel, hip: [TOP + .21, .3], tilt: -1.75, head: .6, hands: both(["w", .15, BAR, 1.38]) };
    return { keys: [at(0, kneel), at(.1, kneel), at(.45, out), at(.55, out), at(.9, kneel)], props: [["flat", -.7, .12, TOP]], angle: 80, pitch: 10, duration: 4400 };
  }
  // On the toes, hands on a bar just under the shoulders.
  const plank = { hip: [.62, -.11], tilt: -1.1, turn: 0, head: .3, feet: [.12, .106, -1.056, 1.12], knee: [.1, -1, .3], hands: both(["w", .22, BAR, .39]), elbow: [STRAIGHT, STRAIGHT], grip: "x" };
  const pike = { ...plank, hip: [1.03, -.67], tilt: -1.9, head: .1, feet: [.12, .087, -1.056, .9], hands: both(["w", .22, BAR, -.13]) };
  // Halfway the hips are on an arc around the feet, which keeps the legs straight.
  const half = { ...plank, hip: [.875, -.335], tilt: -1.58, head: .2, feet: [.12, .095, -1.056, 1.0], hands: both(["w", .22, BAR, .19]) };
  return { keys: [at(0, plank), at(.1, plank), at(.27, half), at(.45, pike), at(.55, pike), at(.73, half), at(.9, plank)], angle: 80, pitch: 10, duration: 4400 };
}

// Lifts off the floor. "jefferson": straddling a bar that runs front to back between the
// feet, right hand in front and left behind, squat to about level thighs and stand up. "sideDead": one
// hand on the middle of a bar lying beside the right foot, lifted like a suitcase.
// "hack": the bar held behind the legs at arm's length, squatting to level thighs.
function floorLift(r) {
  const h = r.has;
  if (h("jefferson")) {
    // Wide stance, chest up, knees out: the hips drop between the feet so the rear arm
    // passes behind them. The hands keep their places on the bar.
    const feet = [.38, .087, 0, 0], F = .2, B = -.36;
    const low = { hip: [.56, -.13], tilt: -.16, turn: -.35, head: .05, feet, knee: [1, .35, .75], hands: [["w", 0, .46, B], ["w", 0, .46, F]], elbow: [[1, -.2, -1], [.6, -1, .3]], grip: "n" };
    const up = { ...low, hip: [.84, -.02], tilt: -.04, hands: [["w", 0, .76, B], ["w", 0, .76, F]] };
    return { keys: [at(0, low), at(.1, low), at(.45, up), at(.55, up), at(.9, low)], angle: 50, pitch: 10, duration: 4000 };
  }
  if (h("sideDead")) {
    const side = ["s", .04, -.6, .08];
    const low = { legs: [.5, 1.3], tilt: -.45, turn: 0, lean: -.12, head: .2, feet: [.17, .087, 0, 0], knee: [.3, .5, 1], hands: [side, ["w", .37, BAR, .05]], elbow: [[.3, -1, .2], [.6, -1, 0]], grip: "n" };
    const up = { ...low, legs: [.05, .06], tilt: -.03, lean: .06, head: 0, hands: [side, ["w", .33, .72, .02]] };
    return { keys: [at(0, low), at(.1, low), at(.45, up), at(.55, up), at(.9, low)], angle: 30, pitch: 10, duration: 4000 };
  }
  const behind = both(["r", .25, .975, -.13]), E = [[.3, -1, -.2], [.3, -1, -.2]];
  const top = stand(behind, E, { grip: "x" }), low = { ...top, legs: [.62, 1.5], tilt: -.28, head: .2, knee: [.25, .6, 1], hands: both(["r", .25, .97, -.17]) };
  return { keys: [at(0, top), at(.1, top), at(.45, low), at(.55, low), at(.9, top)], angle: 70, pitch: 10, duration: 3800 };
}

// Wrist and grip work. "fingers": palms up at arm's length; the bar rolls down to the
// fingertips and is curled back. "rotate": palms down, arms out in front, the wrists
// rolling the bar one hand at a time. "behindCurl": the bar behind the hips, wrists
// curling it up. "overBench": kneeling with the forearms on a bench and the wrists over
// its edge; "palmsUp" curls up with the palms up, otherwise palms down.
function wrist(r) {
  const h = r.has;
  if (h("fingers")) {
    const hang = y => both(["r", .25, y, .1]), E = [[.3, -1, .2], [.3, -1, .2]];
    const top = stand(hang(.93), E, { grip: "u" }), low = stand(hang(.975), E, { grip: "u" });
    return { keys: [at(0, top), at(.1, top), at(.45, low), at(.55, low), at(.9, top)], angle: 40, pitch: 8, duration: 3000 };
  }
  if (h("rotate")) {
    const out = (dl, dr) => [["s", -.03, -.05 + dl, .6], ["s", -.03, -.05 + dr, .6]], E = [[.6, -1, 0], [.6, -1, 0]];
    return { keys: [at(0, stand(out(.03, -.03), E)), at(.5, stand(out(-.03, .03), E))], angle: 50, pitch: 8, duration: 1600 };
  }
  if (h("behindCurl")) {
    const hang = (y, z) => both(["r", .25, y, z]), E = [[.3, -1, -.2], [.3, -1, -.2]];
    const low = stand(hang(.975, -.12), E, { grip: "x" }), up = stand(hang(.94, -.18), E, { grip: "x" });
    return { keys: [at(0, low), at(.1, low), at(.45, up), at(.55, up), at(.9, low)], angle: 120, pitch: 8, duration: 3000 };
  }
  // Kneeling at a bench set across the athlete; the forearms lie on it, wrists over the edge.
  const feet = foot(.13, .085, -.42, 2.9), TOP = .45, Z = .45;
  const body = { hip: [.44, -.21], tilt: -.95, turn: 0, head: .4, feet, knee: [.1, -.25, 1], elbow: [[.2, -1, -.3], [.2, -1, -.3]], grip: h("palmsUp") ? "u" : "x" };
  const hand = y => both(["w", .2, y, .68]);
  const low = { ...body, hands: hand(TOP - .03) }, up = { ...body, hands: hand(TOP + .09) };
  return { keys: [at(0, low), at(.1, low), at(.45, up), at(.55, up), at(.9, low)], props: [["benchX", Z, TOP]], angle: 70, pitch: 15, duration: 3000 };
}

// Car drivers: a plate held out in front at the 3 and 9 o'clock positions, turned like a
// steering wheel to one side and then the other.
function carDrivers() {
  const C = [0, 1.32, .58], R = .17;
  const wheel = a => [["w", R * cos(a), C[1] - R * sin(a), C[2]], ["w", R * cos(a), C[1] + R * sin(a), C[2]]];
  const E = [[.6, -1, 0], [.6, -1, 0]], k = (t, a) => at(t, stand(wheel(a), E, { grip: "n" }));
  return { keys: [k(0, 0), k(.2, .9), k(.3, .9), k(.5, 0), k(.7, -.9), k(.8, -.9)], angle: 40, pitch: 8, duration: 4000 };
}

// Landmine, pivot on the floor 2.2 m ahead. "rot180": the end held out at shoulder height
// with straight arms, swung down past one hip and then the other with the hips turning.
// "jammer": handles on the end at the shoulders; squat, then drive up and press out.
// "oneArmJam": one hand at the shoulder, pressed out as the legs drive.
function landmine(r) {
  const h = r.has;
  if (h("rot180")) {
    const wide = { legs: [.12, .2], tilt: -.08, turn: 0, yaw: 0, head: 0, feet: [.3, .087, 0, 0], knee: [.4, .55, 1], grip: "x", elbow: [[.4, -1, 0], [.4, -1, 0]] };
    const mid = { ...wide, hands: both(["w", .05, 1.35, .55]) };
    const low = s => ({ ...wide, turn: .3 * s, yaw: .42 * s, legs: [.18, .3], hands: [["w", .05 - .5 * s, .82, .3], ["w", .05 + .5 * s, .82, .3]] });
    return { keys: [at(0, mid), at(.2, low(1)), at(.28, low(1)), at(.5, mid), at(.7, low(-1)), at(.78, low(-1))], angle: 20, pitch: 15, duration: 4600 };
  }
  if (h("jammer")) {
    const shoulders = both(["w", .14, 1.1, .2]), out = both(["w", .14, 1.8, .77]), E_IN = [[.5, -1, .2], [.5, -1, .2]], E_OUT = [[.8, -.4, 0], [.8, -.4, 0]];
    const squat = { legs: [.5, 1.1], tilt: -.32, turn: 0, head: .2, feet: [.26, .087, 0, 0], knee: [.35, .55, 1], hands: shoulders, elbow: E_IN, grip: "n" };
    const drive = { ...squat, legs: [.02, 0], tilt: -.12, head: .05, feet: [.26, .087, 0, .5], hands: out, elbow: E_OUT };
    const ready = { ...squat, legs: [.15, .25], tilt: -.15, hands: both(["w", .14, 1.3, .24]) };
    return { keys: [at(0, ready), at(.12, squat), at(.2, squat), at(.34, drive), at(.42, drive), at(.62, ready)], angle: 60, pitch: 12, duration: 3800, speed: 3 };
  }
  const shoulder = ["w", .1, 1.32, .2], out = ["w", .1, 1.86, .8], SIDE = ["s", .03, -.6, .06];
  const set = { legs: [.25, .45], tilt: -.15, turn: .2, head: .1, feet: [.3, .087, 0, 0], knee: [.4, .55, 1], hands: [SIDE, shoulder], elbow: [[.3, -1, .2], [.5, -1, .2]], grip: "n" };
  const press = { ...set, legs: [.02, 0], tilt: -.08, turn: -.1, feet: [.3, .087, 0, .4], hands: [SIDE, out], elbow: [[.3, -1, .2], [.8, -.4, 0]] };
  return { keys: [at(0, set), at(.1, set), at(.32, press), at(.42, press), at(.7, set)], angle: 60, pitch: 12, duration: 3400, speed: 3 };
}

export const BARBELL_FLOOR = {
  bbRollout: rollout,
  bbFloorLift: floorLift,
  bbWrist: wrist,
  bbCarDrivers: carDrivers,
  bbLandmine: landmine,
};
