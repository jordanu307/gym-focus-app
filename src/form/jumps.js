// Jumps, hops, bounds and box work (see sequences.js for the key fields). Bodies
// are written around the athlete's own spot; "place" carries them through the air
// and "yaw" turns them around for the way back.
const { PI } = Math;
const W = .15;

// Feet: both at [half stance, ankle height, forward, heel lift]; lift raises them off the floor.
const feet = (lift = 0, fwd = 0, p = 0, w = W) => [w, .087 + lift, fwd, p];
const ONE = (lift, fwdUp = .25, upLift = .45) => [[W, .087 + upLift, fwdUp, .5], [W, .087 + lift, 0, 0]]; // left knee raised
// Arms
// Arm swing for a jump goes back, down past the hips, forward and up; never straight
// from behind the hips to overhead (that line would pass through the shoulder).
const DOWN = ["s", .04, -.6, .06], BACK = ["s", .07, -.44, -.42], UP = ["s", .05, .58, .14], FWD = ["s", .03, -.22, .52];
const PAST = ["s", .04, -.6, .16], FWDUP = ["s", .04, .3, .52];
const CROSSED = ["b", -.06, .16, -.1], PALMS = ["b", -.02, .34, .06], BAR = ["b", .003, -.085, .395], HOLD = ["b", -.12, .22, .03];
const E = { down: [.3, -1, -.2], back: [.3, -.3, -1], up: [1, -.2, -.2], fwd: [.3, -1, 0], cross: [.5, -.7, .5], palms: [.7, -.7, .1], bar: [.5, -.6, -.5] };

function arms(r) {
  // Tuck jumps hold the hands in front at chest height throughout, for the knees to reach.
  if (r.has("tuck")) return { set: PALMS, el: E.palms, swing: false };
  if (r.has("crossed")) return { set: CROSSED, el: E.cross, swing: false };
  if (r.has("bar")) return { set: BAR, el: E.bar, swing: false };
  if (r.has("hold")) return { set: HOLD, el: E.palms, swing: false };
  return { set: null, swing: true };
}
const stand = (a, f = feet()) => ({ legs: [.04, .04], tilt: -.02, head: 0, feet: f, knee: [.14, .62, 1], hands: a.set || DOWN, elbow: a.el || E.down });
const dip = (a, f = feet(), d = 1) => ({ legs: [.42 * d + .06, .8 * d + .06], tilt: -.4 * d, head: .24 * d, feet: f, knee: [.14, .62, 1], hands: a.set || BACK, elbow: a.el || E.back });
const drive = (a, f = feet()) => ({ legs: [.22, .38], tilt: -.18, head: .1, feet: f, knee: [.14, .62, 1], hands: a.set || PAST, elbow: a.el || E.down });
const toesOff = (a, f = feet()) => ({ legs: [.0, -.02], tilt: .03, head: 0, feet: Array.isArray(f[0]) ? f : [f[0], f[1], f[2], .8], hands: a.set || FWDUP, elbow: a.el || [.4, -1, -.3] });
const land = (a, f = feet(), d = 1) => ({ legs: [.4 * d + .06, .75 * d + .06], tilt: -.3 * d, head: .2 * d, feet: f, knee: [.14, .62, 1], hands: a.set || FWD, elbow: a.el || E.fwd });
const peak = (a, h, shape = "straight") => {
  const hip = .95 + h;
  if (shape === "tuck") return { hip: [hip, 0], tilt: -.25, head: .1, feet: [.13, hip - .47, .28, .5], knee: [.1, .5, 1], hands: a.set || PALMS, elbow: a.el || E.palms };
  if (shape === "kick") return { hip: [hip, 0], tilt: .04, head: 0, feet: [.12, hip - .28, -.3, 1.2], knee: [.1, -.7, 1], hands: a.set || FWD, elbow: a.el || E.fwd };
  if (shape === "star") return { hip: [hip, 0], tilt: 0, head: 0, feet: [.42, hip - .79, 0, .7], hands: ["s", .56, .32, 0], elbow: [.2, -1, -.6] };
  if (shape === "knees") return { hip: [hip, 0], tilt: -.12, head: .05, feet: [.13, hip - .6, .2, .6], knee: [.1, .5, 1], hands: a.set || FWD, elbow: a.el || E.fwd };
  return { legs: [0, -.02], tilt: .02, head: 0, feet: feet(h, 0, .75), hands: a.set || UP, elbow: a.el || E.up };
};
const at = (t, body, place = [0, 0], yaw = 0) => ({ t, ...body, place, yaw });

// Jump in place: countermovement, flight with a shape, landing.
function vertical(r) {
  const a = arms(r), h = r.has;
  const shape = h("tuck") ? "tuck" : h("kick") ? "kick" : h("star") ? "star" : "straight";
  const height = h("bar") ? .22 : shape === "straight" ? .32 : .4;
  const keys = [at(0, stand(a)), at(.1, stand(a)), at(.3, dip(a, feet(), h("deep") ? 1.4 : 1)), at(.36, drive(a)), at(.42, toesOff(a)),
    at(.5, peak(a, height, shape)), at(.6, toesOff(a)), at(.7, land(a))];
  return { keys, angle: 40, pitch: 8, duration: 3400 , speed: 3.5 };
}

// Split (scissors) jump: lunge, jump, switch legs in the air, land in the other lunge.
function scissors() {
  const lunge = (front) => {
    const f = front > 0 ? [[.13, .087, -.52, .85], [.15, .087, .42, 0]] : [[.15, .087, .42, 0], [.13, .087, -.52, .85]];
    const k = front > 0 ? [[.1, -1, .3], [.12, .5, 1]] : [[.12, .5, 1], [.1, -1, .3]];
    return { hip: [.6, -.05], tilt: -.05, head: 0, feet: f, knee: k, hands: DOWN, elbow: E.down };
  };
  const air = { hip: [1.18, 0], tilt: 0, head: 0, feet: [[.13, .38, -.05, .7], [.15, .38, .05, .7]], knee: [.12, .4, 1], hands: UP, elbow: E.up };
  const deep = f => ({ ...lunge(f), hip: [.52, -.05] });
  return {
    keys: [at(0, lunge(1)), at(.1, deep(1)), at(.25, air), at(.4, lunge(-1)), at(.5, deep(-1)), at(.65, air), at(.8, lunge(1))],
    angle: 75, pitch: 8, duration: 3600, speed: 3.5,
  };
}

// Travel and turn: jump forward a distance (optionally over a prop), turn around, jump back.
function travel(r) {
  const h = r.has, a = arms(r);
  const dist = h("long") ? 1.2 : h("overBench") ? 1.0 : .8;
  const height = h("overBench") || h("hurdle") ? .55 : .3;
  const shape = h("overBench") || h("hurdle") ? "knees" : "straight";
  const single = h("oneLeg");
  const f0 = single ? ONE(0) : feet();
  const leg = (lift = 0) => single ? ONE(lift) : feet(lift);
  const fly = (from, to, yaw) => [
    at(0, stand(a, f0), [0, from], yaw), at(.06, dip(a, leg(), single ? .6 : 1), [0, from], yaw), at(.09, drive(a, leg()), [0, from], yaw),
    at(.12, toesOff(a, single ? ONE(0, .25, .45) : feet()), [0, from], yaw),
    at(.2, { ...peak(a, height, shape), ...(single ? { feet: [[.13, .95 + height - .6, .25, .5], [W, .087 + height, -.05, .75]] } : {}) }, [0, (from + to) / 2], yaw),
    at(.28, land(a, leg(), single ? .6 : 1), [0, to], yaw), at(.36, stand(a, f0), [0, to], yaw)];
  const first = fly(0, dist, 0), back = fly(dist, 0, PI);
  const keys = [...first, ...back.map(k => ({ ...k, t: k.t + .46 }))];
  keys.push(at(.43, stand(a, f0), [0, dist], PI), at(.89, stand(a, f0), [0, 0], 2 * PI));
  keys.sort((x, y) => x.t - y.t);
  // The prop sits half way, so it's cleared both ways.
  const props = h("cone") ? [["cone", 0, dist / 2]] : h("hurdle") ? [["hurdle", 0, dist / 2, .45]] : h("overBench") ? [["benchX", dist / 2, .45]] : [];
  return { keys, props, angle: 70, pitch: 10, duration: 5600 , speed: 3.5 };
}

// Side to side: hop or bound sideways over a spot and back. "single" uses one leg;
// "bound" lands on the outside leg; "cone" puts a cone in between.
function lateral(r) {
  const h = r.has, a = arms(r);
  const dist = h("bound") ? 1.1 : h("long") ? 1.0 : .65;
  const height = h("long") || h("bound") ? .25 : .3;
  const right = [[W, .087 + .3, .1, .4], [W, .087, 0, 0]], left = [[W, .087, 0, 0], [W, .087 + .3, .1, .4]];
  // One-leg hops land on the same leg; bounds land on the leading leg.
  const f = side => h("oneLeg") ? right : h("bound") ? (side > 0 ? left : right) : feet();
  const go = (from, to, t0, side) => [
    at(t0, stand(a, f(side)), [from, 0]), at(t0 + .06, { ...dip(a, f(side), .7), lean: side * .18 }, [from, 0]),
    at(t0 + .095, { ...drive(a, f(side)), lean: side * .05 }, [from, 0]), at(t0 + .13, { ...toesOff(a, f(side)), lean: -side * .1 }, [from, 0]),
    at(t0 + .22, { ...peak(a, height, h("oneLeg") || h("bound") ? "straight" : "knees"), lean: 0 }, [(from + to) / 2, 0]),
    at(t0 + .3, { ...land(a, f(-side), .7), lean: -side * .15 }, [to, 0]), at(t0 + .4, stand(a, f(-side)), [to, 0])];
  const keys = [...go(0, dist, 0, 1), ...go(dist, 0, .5, -1)];
  // A takeoff line marks the start of a standing long jump.
  return { keys, props: h("cone") ? [["cone", dist / 2, 0]] : h("long") ? [["line", -.25, 0]] : [], angle: 10, pitch: 12, duration: 5000 , speed: 3.5 };
}

// Box work: jump up onto a box and step or jump off. "quick" leaps off the far side
// and turns around, "side" jumps onto a box beside you and off the other side,
// "seated" starts sitting on a bench holding a dumbbell, "depth" drops off one box
// and jumps onto another.
function box(r) {
  const h = r.has, a = arms(r);
  const top = h("side") ? .35 : h("sitting") ? .4 : .5;
  if (h("side")) {
    const keys = [];
    const hop = (from, to, up, t0) => keys.push(
      at(t0, stand(a, feet(up ? 0 : top)), [from, 0]), at(t0 + .06, dip(a, feet(up ? 0 : top), .8), [from, 0]),
      at(t0 + .095, drive(a, feet(up ? 0 : top)), [from, 0]), at(t0 + .13, toesOff(a, feet(up ? 0 : top)), [from, 0]), at(t0 + .19, peak(a, top + .25, "knees"), [(from + to) / 2, 0]),
      at(t0 + .23, land(a, feet(up ? top : 0), .7), [to, 0]));
    hop(0, .5, true, 0); hop(.5, 1, false, .25); hop(1, .5, true, .5); hop(.5, 0, false, .75);
    return { keys, props: [["block", .5, 0, top, .5, .6]], angle: 10, pitch: 14, duration: 6400 , speed: 3.5 };
  }
  if (h("depth")) {
    // Stand on the first box, drop off, land, rebound onto the second box, turn around.
    // "leap" makes the second box higher than the first.
    const keys = [], low = h("leap") ? .35 : .45, tall = h("leap") ? .6 : .45;
    const run = (t0, from, to, yaw) => { const A = from ? tall : low, B = to ? tall : low; keys.push(
      at(t0, stand(a, feet(A)), [0, from], yaw), at(t0 + .05, { ...stand(a, feet(A)), tilt: -.1 }, [0, from], yaw),
      at(t0 + .12, { ...stand(a, feet(A - .25, 0, .5)), hands: UP, elbow: E.up }, [0, from + (to - from) * .3], yaw),
      at(t0 + .18, land(a, feet(), 1.1), [0, (from + to) / 2], yaw), at(t0 + .24, toesOff(a), [0, (from + to) / 2], yaw),
      at(t0 + .3, peak(a, B + .25, "knees"), [0, from + (to - from) * .78], yaw), at(t0 + .36, land(a, feet(B), .7), [0, to], yaw),
      at(t0 + .42, stand(a, feet(B)), [0, to], yaw), at(t0 + .48, stand(a, feet(B)), [0, to], yaw + PI)); };
    run(0, 0, 1.3, 0); run(.5, 1.3, 0, PI);
    return { keys, props: [["block", 0, 0, low, .55, .5], ["block", 0, 1.3, tall, .55, .5]], angle: 70, pitch: 10, duration: 7200 , speed: 3.5 };
  }
  if (h("quick")) {
    const keys = [];
    const leap = (t0, from, yaw, dir) => keys.push(
      at(t0, stand(a), [0, from], yaw), at(t0 + .05, dip(a, feet(), .7), [0, from], yaw), at(t0 + .075, drive(a), [0, from], yaw), at(t0 + .1, toesOff(a), [0, from], yaw),
      at(t0 + .16, peak(a, top + .25, "knees"), [0, from + dir * .3], yaw), at(t0 + .21, land(a, feet(top), .7), [0, from + dir * .55], yaw),
      at(t0 + .26, toesOff(a, feet(top)), [0, from + dir * .55], yaw), at(t0 + .32, peak(a, top + .35), [0, from + dir * .85], yaw),
      at(t0 + .38, land(a), [0, from + dir * 1.15], yaw), at(t0 + .44, stand(a), [0, from + dir * 1.15], yaw),
      at(t0 + .48, stand(a), [0, from + dir * 1.15], yaw + PI));
    leap(0, -.05, 0, 1); leap(.5, 1.1, PI, -1);
    return { keys, props: [["block", 0, .5, top, .6, .45]], angle: 70, pitch: 10, duration: 7000 , speed: 3.5 };
  }
  // Jump onto a box in front, then step back down one foot at a time.
  const dz = h("sitting") ? .78 : .6;
  const start = h("sitting") ? { hip: [.55, 0], tilt: -.2, head: 0, feet: feet(0, .42), knee: [.14, .62, 1], hands: a.set || DOWN, elbow: a.el || E.down } : stand(a);
  const lean = h("sitting") ? { hip: [.58, .08], tilt: -.75, head: .3, feet: feet(0, .42), hands: a.set || BACK, elbow: a.el || E.back } : dip(a);
  const keys = [
    at(0, start), at(.1, start), at(.22, lean), at(.26, h("sitting") ? { ...lean, hands: a.set || PAST, elbow: a.el || E.down } : drive(a)),
    at(.3, toesOff(a, h("sitting") ? feet(0, .42) : feet())),
    at(.38, peak(a, top + .22, "knees"), [0, dz * .55]), at(.46, land(a, feet(top), .7), [0, dz]), at(.56, stand(a, feet(top)), [0, dz]),
    // Step down: one foot to the floor, then the other.
    at(.66, { ...stand(a, [[W, .087 + top, 0, 0], [W, .087 + .12, -.3, .3]]), tilt: -.15 }, [0, dz]),
    at(.74, { ...stand(a, [[W, .087 + top, dz, 0], [W, .087, 0, 0]]), legs: [.15, .3] }, [0, 0]),
    at(.82, stand(a, h("sitting") ? feet(0, .42) : feet()), [0, 0]),
  ];
  if (h("sitting")) keys.push(at(.92, start));
  return { keys, props: [["block", 0, dz, top, .6, .45], ...(h("sitting") ? [["seat", .45, -.06]] : [])], angle: 70, pitch: 10, duration: 5400 , speed: 3.5 };
}

// One foot up on a box: "push" pushes off and lands on the same foot, "sprint"
// switches feet in the air each rep, "stride" (box beside you) drives the free knee
// up, "cross" jumps over the box to land with the other foot on it.
function step(r) {
  const h = r.has, top = .35;
  if (h("stride") || h("cross")) {
    // Box to the right; right foot on it, left on the floor.
    const onRight = [[W, .087, 0, 0], [W, .087 + top, 0, 0]], onLeft = [[W, .087 + top, 0, 0], [W, .087, 0, 0]];
    const pos = (x, f) => ({ legs: [.2, .3], tilt: -.08, head: 0, feet: f, knee: [.14, .62, 1], hands: DOWN, elbow: E.down });
    // A shuffle stays low and quick; a crossover drives up high.
    const air = { hip: [h("shuffle") ? 1.1 : 1.32, 0], tilt: 0, head: 0, feet: [[.13, h("shuffle") ? .38 : .5, .22, .5], [.12, h("shuffle") ? .42 : .55, -.05, .7]], knee: [.1, .5, 1], hands: h("shuffle") ? FWD : UP, elbow: h("shuffle") ? E.fwd : E.up };
    const keys = h("cross")
      ? [at(0, pos(0, onRight), [-.05, 0]), at(.1, { ...pos(0, onRight), legs: [.4, .6] }, [-.05, 0]), at(.25, air, [.2, 0]),
        at(.4, pos(0, onLeft), [.45, 0]), at(.5, { ...pos(0, onLeft), legs: [.4, .6] }, [.45, 0]), at(.65, air, [.2, 0]), at(.8, pos(0, onRight), [-.05, 0])]
      : [at(0, pos(0, onRight), [-.05, 0]), at(.22, { ...pos(0, onRight), legs: [.4, .6] }, [-.05, 0]),
        at(.5, { ...air, feet: [[.13, .62, .3, .5], [W, .5, .0, .7]] }, [-.05, 0]), at(.8, pos(0, onRight), [-.05, 0])];
    return { keys, props: [["block", .2, 0, top, .4, .5]], angle: 10, pitch: 12, duration: h("cross") ? 4200 : 3000 , speed: 3.5 };
  }
  // Box in front: one foot up on it, heel near the edge.
  const upR = [[W, .087, -.05, 0], [W, .087 + top, .38, 0]], upL = [[W, .087 + top, .38, 0], [W, .087, -.05, 0]];
  const pos = f => ({ legs: [.25, .35], tilt: -.1, head: 0, feet: f, knee: [.14, .62, 1], hands: DOWN, elbow: E.down });
  const air = (f) => ({ hip: [1.3, .2], tilt: 0, head: 0, feet: f, knee: [.1, .5, 1], hands: UP, elbow: E.up });
  const keys = h("sprint")
    ? [at(0, pos(upR)), at(.12, { ...pos(upR), legs: [.45, .6] }), at(.25, air([[W, .45, .25, .6], [W, .45, .1, .6]])), at(.38, pos(upL)),
      at(.5, { ...pos(upL), legs: [.45, .6] }), at(.63, air([[W, .45, .1, .6], [W, .45, .25, .6]])), at(.76, pos(upR))]
    : [at(0, pos(upR)), at(.22, { ...pos(upR), legs: [.45, .6] }), at(.5, air([[W, .35, -.05, .7], [W, .5, .3, .6]])), at(.8, pos(upR))];
  return { keys, props: [["block", 0, .5, top, .55, .4]], angle: 70, pitch: 10, duration: h("sprint") ? 3400 : 3000 , speed: 3.5 };
}

// Kneeling jump squat: kneeling with the bar on the back, sit back, explode onto the
// feet into a squat, stand, then kneel back down.
function kneelJump(r) {
  const a = arms(r);
  // Kneeling: shins and the tops of the feet on the floor.
  // Knees on the floor just ahead of the hips, shins and feet flat behind.
  const kneel = (hipY, hipZ, tilt) => ({ hip: [hipY, hipZ], tilt, head: .1, feet: [.14, .345, -.435, -1.35], knee: [.1, -.25, 1], hands: a.set, elbow: a.el });
  return {
    keys: [at(0, kneel(.53, .06, -.08)), at(.1, kneel(.53, .06, -.08)), at(.24, kneel(.34, -.3, -.45)),
      at(.36, { hip: [.72, -.15], tilt: -.35, head: .1, feet: [.14, .22, -.15, .4], knee: [.14, .62, 1], hands: a.set, elbow: a.el }),
      at(.46, { legs: [.55, 1.4], tilt: -.4, head: .2, feet: feet(), hands: a.set, elbow: a.el }), at(.62, stand(a)), at(.7, stand(a)),
      at(.8, { legs: [.55, 1.4], tilt: -.4, head: .2, feet: feet(), hands: a.set, elbow: a.el }),
      // Feet lift as they turn over to lie flat behind the knees.
      at(.86, { hip: [.62, -.05], tilt: -.25, head: .15, feet: [.14, .274, -.29, -.7], knee: [.1, -.4, 1], hands: a.set, elbow: a.el }),
      at(.93, kneel(.48, .02, -.15))],
    angle: 70, pitch: 8, duration: 5200, speed: 3.5,
  };
}

// Burpee: squat, hands down, kick back to a plank, push-up, feet back in, jump.
function burpee() {
  // Plank: shoulders over the hands, ankles on the line of the body (on the toes).
  const hands = ["w", .23, .05, .45], plank = { hip: [.52, -.06], tilt: -1.23, head: .35, feet: [.12, .107, -1.056, 1.12], knee: [.1, -1, .3], hands, elbow: [.4, 0, -1] };
  const squat = { legs: [.6, null], reach: .97, tilt: -1.0, head: .35, feet: feet(), knee: [.14, .62, 1], hands: ["w", .21, .05, .42], elbow: [.4, -.2, -1] };
  return {
    keys: [at(0, stand({})), at(.1, squat), at(.17, { ...plank, hip: [.62, -.2], feet: [.12, .2, -.6, .9] }), at(.24, plank),
      at(.34, { ...plank, hip: [.3, -.12], tilt: -1.4 }), at(.44, plank), at(.51, { ...plank, hip: [.62, -.2], feet: [.12, .2, -.6, .9] }),
      at(.58, squat), at(.66, toesOff({})), at(.74, peak({}, .3)), at(.82, land({})), at(.9, stand({}))],
    angle: 70, pitch: 10, duration: 6000, speed: 3.5,
  };
}

// Skipping in place: step-hop with a high knee, alternating.
function skip() {
  const knee = side => ({ hip: [1.02, 0], tilt: 0, head: 0, feet: side > 0 ? [[W, .087 + .06, 0, .6], [W, .5, .32, .4]] : [[W, .5, .32, .4], [W, .087 + .06, 0, .6]],
    knee: [.1, .5, 1], hands: side > 0 ? [["s", .03, -.35, .42], ["s", .04, -.5, -.3]] : [["s", .04, -.5, -.3], ["s", .03, -.35, .42]], elbow: [.3, -1, 0] });
  const down = { legs: [.15, .2], tilt: -.04, head: 0, feet: feet(0, 0, .3), hands: DOWN, elbow: E.down };
  return { keys: [at(0, down), at(.25, knee(1)), at(.5, down), at(.75, knee(-1))], angle: 70, pitch: 8, duration: 1800 , speed: 3.5 };
}

export const JUMPS = { jumpVertical: vertical, jumpScissors: scissors, jumpTravel: travel, jumpLateral: lateral, jumpBox: box, jumpStep: step, jumpKneel: kneelJump, burpee, skipInPlace: skip };
