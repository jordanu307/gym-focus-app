// Cable moves (key fields are explained in sequences.js). Each places its own pulley
// towers: ["pulley", x, y, z, target, style] where target is the hand ("left", "right",
// "both"), "ankles" or "drape" (over the left shoulder to both hands), and style is the
// handle: "handle", "bar", "rope" or "strap".
const { PI, cos, sin } = Math;
const FLAT = (x, z, y = .087) => [x, y, z, 0];
const foot = (x, y, z, p = 0) => [x, y + .087 - .087 * cos(p) - .192 * sin(p), z - .192 + .192 * cos(p) - .087 * sin(p), p];
const at = (t, k) => ({ t, ...k });
const both = h => [h, h];
const stand = (hands, elbow, extra = {}) => ({ legs: [.06, .1], tilt: -.03, turn: 0, lean: 0, head: 0, feet: [.18, .087, 0, 0], knee: [.2, .6, 1], hands, elbow: both(elbow), grip: "x", ...extra });
const hold = (a, b, extra) => ({ keys: [at(0, a), at(.1, a), at(.42, b), at(.54, b), at(.9, a)], duration: 3800, ...extra });
const twin = (x, y, z, style = "handle") => [["pulley", -x, y, z, "left", style], ["pulley", x, y, z, "right", style]];

// Standing between two towers. "dead": squat to the low handles and stand. "cross": arms
// straight out, pulled down to the sides. "behindFly": each hand holds the opposite high
// handle, crossed in front, opening out to the sides.
function pairs(r) {
  const h = r.has;
  if (h("dead")) {
    const low = stand(both(["w", .38, .36, .06]), [.5, -1, -.2], { hip: [.5, -.3], legs: undefined, tilt: -.7, head: .4, feet: [.2, .087, 0, 0], knee: [.3, .5, 1], grip: "n" });
    const up = stand(both(["r", .33, .965, .03]), [.3, -1, -.3], { feet: [.2, .087, 0, 0], knee: [.3, .5, 1], grip: "n" });
    return hold(low, up, { props: twin(.85, .12, 0), angle: 30, pitch: 8 });
  }
  if (h("cross")) {
    const E = [.2, -.4, -1], k = a => stand(both(["s", .63 * sin(a), -.63 * cos(a), .03]), E, { grip: "n" });
    const T = k(PI / 2 + .05), half = k(.85), low = k(.12);
    return { keys: [at(0, T), at(.1, T), at(.27, half), at(.44, low), at(.55, low), at(.74, half), at(.9, T)], props: twin(1.25, 2.1, 0), angle: 10, pitch: 6, duration: 3800 };
  }
  const E = [.5, -.6, -.5], y = .06;
  const start = stand([["w", -.13, 1.5, .56], ["w", -.13, 1.42, .52]], E, { cross: true, grip: "z" });
  const half = stand(both(["s", .42, y, .46]), E, { cross: false, grip: "z" }), open = stand(both(["s", .62, y, .02]), E, { cross: false, grip: "z" });
  return {
    keys: [at(0, start), at(.1, start), at(.27, half), at(.44, open), at(.55, open), at(.74, half), at(.9, start)],
    props: [["pulley", -1.2, 1.95, .75, "right", "handle"], ["pulley", 1.2, 1.95, .75, "left", "handle"]], angle: 25, pitch: 10, duration: 3800,
  };
}

// Standing side-on to a tower on the left. "press": from the chest straight out and back;
// with "rotate" the arms then turn away from the tower. "lift": from low beside the tower
// to high on the other side; "chop": from high to low.
function sideOn(r) {
  const h = r.has;
  if (h("press")) {
    const S = { feet: [.2, .087, 0, 0], grip: "z" }, chest = stand(both(["b", -.18, .19, .035]), [1, -.6, 0], S), out = stand(both(["b", -.2, .59, .035]), [.8, -.8, 0], S);
    const props = [["pulley", -1.15, 1.22, .35, "both", "handle"]];
    if (!h("rotate")) return hold(chest, out, { props, angle: 25, pitch: 10 });
    const turned = { ...out, turn: .5, yaw: .4 };
    return { keys: [at(0, chest), at(.08, chest), at(.25, out), at(.45, turned), at(.55, turned), at(.75, out), at(.93, chest)], props, angle: 25, pitch: 14, duration: 5000 };
  }
  const E = [.7, -.8, 0], W = { cross: true, grip: "x" }, chop = h("chop");
  const high = s => stand(s < 0 ? [["w", .36, 1.82, .3], ["w", -.27, 1.84, .33]] : [["w", -.27, 1.84, .33], ["w", .36, 1.82, .3]], E, { ...W, turn: .28 * s, yaw: .5 * s, tilt: .02, head: -.15 });
  const low = s => stand(s < 0 ? [["w", .38, .6, .3], ["w", -.28, .62, .36]] : [["w", -.28, .62, .36], ["w", .38, .6, .3]], E, { ...W, legs: [.5, 1.05], tilt: -.38, head: .15, turn: .28 * s, yaw: .5 * s, knee: [.35, .6, 1] });
  const mid = stand(both(["w", .04, 1.22, .62]), E, { cross: false, legs: [.2, .4], tilt: -.12, turn: 0, yaw: 0 });
  // The foot on the starting side pivots up onto its toes as the hips turn away.
  const wide = f => ({ ...f, feet: FLAT(.27, 0) }), end = f => ({ ...f, feet: [[.27, .087, 0, .55], FLAT(.27, 0)] });
  const a = wide(chop ? high(-1) : low(-1)), b = end(chop ? low(1) : high(1)), m = wide(mid);
  return { keys: [at(0, a), at(.1, a), at(.26, m), at(.42, b), at(.52, b), at(.71, m), at(.9, a)], props: [["pulley", -1.15, chop ? 2.05 : .12, chop ? .8 : .3, "both", "handle"]], angle: 20, pitch: 10, duration: 4200 };
}

// Judo flip: a rope from a low pulley on the left is pulled over the left shoulder while
// the body turns away and crunches forward.
function judo() {
  const E = [.8, -.8, 0], W = { feet: [.32, .087, 0, 0], knee: [.35, .6, 1], grip: "z" };
  const start = stand(both(["b", -.42, .4, .035]), E, { ...W, yaw: -.75, legs: [.25, .5], tilt: -.3 });
  const over = stand(both(["b", .03, .3, .035]), [1, -.4, 0], { ...W, yaw: .3, legs: [.12, .2], tilt: -.05 });
  const end = stand(both(["b", -.2, .24, .035]), [1, -.6, 0], { ...W, yaw: 1.15, legs: [.3, .6], tilt: -.75, head: -.3, feet: [[.32, .087, 0, .5], FLAT(.32, 0)] });
  return { keys: [at(0, start), at(.08, start), at(.27, over), at(.44, end), at(.54, end), at(.73, over), at(.92, start)], props: [["pulley", -1.2, .12, 0, "drape", "rope"]], angle: 25, pitch: 10, duration: 4400 };
}

// Hips back and through, facing away from a low pulley, the rope between the legs.
function pullThrough() {
  const W = { feet: [.27, .087, 0, 0], knee: [.3, .6, 1], grip: "z" };
  const hinge = stand(both(["w", .045, .56, -.12]), [.6, -1, 0], { ...W, legs: undefined, hip: [.79, -.25], tilt: -1.1, head: .4 });
  const up = stand(both(["w", .045, .775, .17]), [.8, -1, 0], { ...W, legs: [.03, .03], tilt: .02 });
  return hold(hinge, up, { props: [["pulley", 0, .15, -1.25, "both", "rope"]], angle: 65, pitch: 8 });
}

// One arm. "row": split stance, pulled from a low pulley in front to the side of the
// waist, the palm turning up. "bend": the handle held beside the shoulder from a high
// pulley on that side, the trunk crunching sideways toward the hip.
function oneArm(r) {
  const HIP = ["h", .2, .13, .02];
  if (r.has("bend")) {
    const k = lean => stand([HIP, ["b", .05, .1, .36]], 0, { elbow: [[1, 0, -.6], [.15, -1, .1]], lean, grip: "z" });
    return hold(k(.08), k(-.34), { props: [["pulley", 1.15, 2.1, .1, "right", "handle"]], angle: 0, pitch: 6 });
  }
  const S = { legs: undefined, hip: [.8, -.08], tilt: -.3, head: .15, feet: [FLAT(.14, .32), [.14, .087, -.42, .45]], knee: [.15, .6, 1] };
  const start = stand([HIP, ["w", .17, .98, .74]], 0, { ...S, turn: -.2, elbow: [[1, 0, -.6], [.3, -1, 0]], grip: ["n", "x"] });
  const end = stand([HIP, ["b", -.36, .04, .27]], 0, { ...S, tilt: -.2, turn: .15, elbow: [[1, 0, -.6], [.25, -.3, -1]], grip: ["n", "u"] });
  return hold(start, end, { props: [["pulley", .17, .3, 1.75, "right", "handle"]], angle: 60, pitch: 8 });
}

// Lying curls. "highPulley": on a bench with the pulley above and behind the head, upper
// arms pointing up, the bar curled toward the forehead. Otherwise flat on the floor, feet
// against a low pulley, upper arms on the floor.
function lyingCurl(r) {
  const E = [.15, 0, 0];
  if (r.has("highPulley")) {
    const LIE = { hip: [.535, .142], tilt: PI / 2, turn: 0, head: .1, feet: FLAT(.22, .62), knee: [.2, .6, 1], grip: "u" };
    const k = (t, a) => at(t, { ...LIE, hands: both(["s", -.06, .312 + .335 * cos(a), -.335 * sin(a)]), elbow: both([E[0], 0, 1]) });
    return { keys: [k(0, .1), k(.1, .1), k(.27, .95), k(.44, 1.8), k(.54, 1.8), k(.73, .95), k(.9, .1)], props: [["flat", -.62, .42, .45], ["pulley", 0, 2.1, -1.45, "both", "bar"]], angle: 75, pitch: 10, duration: 3800 };
  }
  const LIE = { hip: [.13, 0], tilt: PI / 2, turn: 0, head: .1, feet: foot(.1, .13, .86, -PI / 2), knee: [.05, 1, .1], grip: "u" };
  const k = (t, a) => at(t, { ...LIE, hands: both(["s", 0, .335 * sin(a), .312 + .335 * cos(a)]), elbow: both([.1, -1, 0]) });
  return { keys: [k(0, .38), k(.1, .38), k(.27, 1.15), k(.44, 2.0), k(.54, 2.0), k(.73, 1.15), k(.9, .38)], props: [["pulley", 0, .3, 1.35, "both", "bar"]], angle: 70, pitch: 15, duration: 3800 };
}

// On the floor or a ball. "bosu": lower back over a half ball, straight arms between the
// knees, crunching up and then leaning to each side. "reverse": low pulley on the ankles,
// knees drawn in and the hips curled off the floor. Otherwise a Russian twist: a bridge
// with the upper back on a ball, straight arms turning away from the tower.
function floor(r) {
  const h = r.has;
  if (h("bosu")) {
    const S = { hip: [.25, .17], turn: 0, lean: 0, feet: FLAT(.34, .62), knee: [.5, 1, .2], elbow: both([.8, -.8, 0]), grip: "z" };
    const down = { ...S, tilt: 1.45, head: .1, hands: both(["b", -.3, .52, .06]) }, up = { ...S, tilt: .62, head: -.2, hands: both(["b", -.12, .6, .06]) };
    const side = s => ({ ...up, lean: .24 * s });
    return {
      keys: [at(0, down), at(.07, down), at(.24, up), at(.32, up), at(.44, side(1)), at(.54, up), at(.66, side(-1)), at(.76, up), at(.8, up)],
      props: [["bosu", 0], ...twin(.75, .12, -1.0)], angle: 50, pitch: 14, duration: 6400,
    };
  }
  if (h("reverse")) {
    const S = { turn: 0, head: -.1, knee: [.1, 1, .1], hands: both(["b", .2, .04, .15]), elbow: both([1, .1, .2]), grip: "n" };
    const start = { ...S, hip: [.13, 0], tilt: PI / 2, feet: foot(.1, .57, .43, -PI / 2) }, tuck = { ...S, hip: [.285, -.025], tilt: PI / 2 + .3, feet: foot(.1, .78, .13, -1.3) };
    return hold(start, tuck, { props: [["pulley", 0, .4, 1.75, "ankles", "strap"]], angle: 65, pitch: 12 });
  }
  const S = { hip: [.62, .42], tilt: PI / 2 + .04, turn: 0, head: -.05, feet: FLAT(.24, .88), knee: [.2, 1, .2], hands: both(["b", -.02, .61, .04]), elbow: both([.8, -.6, 0]), grip: "z" };
  return hold(S, { ...S, turn: .75 }, { props: [["gymball", 0, .27, -.02, .27], ["pulley", -1.2, 1.25, -.12, "both", "handle"]], angle: 25, pitch: 15 });
}

// Seated. "row": sitting on a raised platform so the row can start lower, reaching down
// and forward to the handle and pulling to the stomach. Otherwise a wide pulldown to
// behind the neck.
function seated(r) {
  if (r.has("row")) {
    const S = { hip: [.55, -.02], turn: 0, feet: foot(.13, .3, .74, -.75), knee: [.15, 1, .3], grip: "z" };
    const reach = { ...S, tilt: -.55, head: .25, hands: both(["w", .06, .52, .72]), elbow: both([.4, -1, 0]) }, pull = { ...S, tilt: .06, head: 0, hands: both(["b", -.35, .2, .06]), elbow: both([.5, -.5, -1]) };
    return hold(reach, pull, { props: [["block", 0, 0, .44, .36, .4], ["footplate", .86, .2], ["pulley", 0, .24, 1.6, "both", "vee"]], angle: 65, pitch: 10 });
  }
  const S = { hip: [.556, -.03], tilt: -.22, turn: 0, head: -.35, feet: FLAT(.139, .478), knee: [.13, .6, 1], grip: "x" };
  const up = { ...S, hands: both(["w", .455, 1.62, .03]), elbow: both([1, -.6, -.4]) }, down = { ...S, hands: both(["w", .455, 1.125, -.015]), elbow: both([.6, -1, -.4]) };
  return hold(up, down, { props: [["latmachine"]], angle: 130, pitch: 10 });
}

export const CABLES = {
  cbPairs: pairs, cbSideOn: sideOn, cbJudo: judo, cbPullThrough: pullThrough, cbOneArm: oneArm, cbLyingCurl: lyingCurl, cbFloor: floor, cbSeated: seated,
};
