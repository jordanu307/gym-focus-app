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
    at(.12, toesOff(a, single ? ONE(0, .25, .45) : feet(h("overBench") ? .004 : 0)), [0, from], yaw),
    // Tuck the feet before the toes reach the near edge of the bench.
    ...(h("overBench") ? [at(.162, { ...peak(a, .38, "knees"), feet: feet(.61, -.05, .45) },
      [0, from + (to - from)*.19], yaw)] : []),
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
  const dist = h("bound") ? 1.1 : h("long") ? 1.0 : h("cone") ? .88 : .65;
  const height = h("long") || h("bound") ? .25 : .3;
  const right = [[W, .087 + .3, .1, .4], [W, .087, 0, 0]], left = [[W, .087, 0, 0], [W, .087 + .3, .1, .4]];
  // One-leg hops land on the same leg; bounds land on the leading leg.
  const f = side => h("oneLeg") ? right : h("bound") ? (side > 0 ? left : right) : feet();
  const go = (from, to, t0, side) => [
    at(t0, stand(a, f(side)), [from, 0]), at(t0 + .06, { ...dip(a, f(side), .7), lean: side * .18 }, [from, 0]),
    at(t0 + .095, { ...drive(a, f(side)), lean: side * .05 }, [from, 0]), at(t0 + .13, { ...toesOff(a, f(side)), lean: -side * .1 }, [from, 0]),
    at(t0 + .22, { ...peak(a, h("oneLeg") ? .42 : height, h("bound") ? "straight" : "knees"), lean: 0 }, [(from + to) / 2, 0]),
    at(t0 + .3, { ...land(a, f(-side), .7), lean: -side * .15 }, [to, 0]), at(t0 + .4, stand(a, f(-side)), [to, 0])];
  const keys = [...go(0, dist, 0, 1), ...go(dist, 0, .5, -1)];
  // A takeoff line marks the start of a standing long jump.
  return { keys, props: h("cone") ? [["cone", dist / 2, 0]] : h("long") ? [["line", -.25, 0]] : [], angle: 10, pitch: 12, duration: 5000 , speed: 3.5 };
}

// The outsole extends 9 mm beyond the toe pivot in sequences.js. Keep
// that extra length above the surface as the heel rolls off it.
const plantedFoot = (x, y, z, pitch = 0) => [x, .087 + y + .009 * Math.sin(pitch), z, pitch];

// Side Hop-Sprint: clear the cone both ways, then drive forward. A short
// return run closes the loop without playing the sprint backwards.
function hopSprint(r) {
  const a = arms(r), dist = .86;
  const keys = [at(0, stand(a)), at(.036, dip(a, feet(), .73))];
  const hop = (t, from, direction) => {
    const pose = (dt, body, fraction) => keys.push(at(t + dt, body, [from + direction * dist * fraction, 0]));
    pose(0, drive(a), 0);
    pose(.018, toesOff(a, plantedFoot(W, 0, 0, .8)), 0);
    pose(.052, peak(a, .34, "knees"), .5);
    pose(.086, land(a, feet(), .72), 1);
  };
  hop(.058, 0, 1);
  hop(.179, dist, -1);

  // World-space foot anchors and opposite arm drive. Each stride has
  // contact, toe-off and a flight phase with the heel recovering behind.
  const front = ["s", .025, .018, .48], rear = ["s", .065, -.506, -.21];
  const frontPole = [.19, -1, -.2], rearPole = [.14, -.4, -1];
  const shoe = (z, lift = 0, pitch = 0) => plantedFoot(.105, lift, z, pitch);
  const stride = .89, length = 3 * stride;
  const run = (t, yaw) => {
    const base = yaw ? length : 0, dir = yaw ? -1 : 1;
    const key = (dt, body) => keys.push(at(t + dt, body, [0, base], yaw));
    for (let i = 0; i < 3; i++) {
      const z = i * stride;
      const pair = (lead, trail) => i % 2 ? [trail, lead] : [lead, trail];
      const step = (dt, y, dz, stance, swing, drive) => key(i*.088 + dt, {
        hip: [y, z + dz], tilt: -.32 + .045*i, head: .15, knee: [.04,.35,1],
        feet: pair(stance,swing), grip: "n",
        hands: drive ? pair(front,rear) : pair(rear,front),
        elbow: drive ? pair(frontPole,rearPole) : pair(rearPole,frontPole),
      });
      const plant = z + .16;
      step(0, .86, 0, shoe(plant), i ? shoe(z-.576,.23,1.12) : shoe(-.14), false);
      step(.032, .886, .318, shoe(plant,0,.75), shoe(z+.112,.348,1.05), true);
      step(.058, .953, .589, shoe(z+.161,.094,1.14), shoe(z+.799,.216,.51), true);
    }
    key(.264, land(a,feet(0,length),.75));
    // A small turning hop unloads both feet during the direction change.
    const turn = (dt, body, angle) => keys.push(at(t+dt,body,[0,base+dir*length],yaw+angle));
    turn(.287, drive(a), 0);
    turn(.299, { ...stand(a,feet(.125)), hands: PAST }, 0);
    turn(.323, { ...stand(a,feet(.226)), hands: PAST }, PI/2);
    turn(.348, { ...stand(a,feet(.125)), hands: PAST }, PI);
    turn(.354, land(a, feet(), .48), PI);
  };
  run(.272,0);
  run(.635,PI);
  return { keys, props: [["cone",dist/2,0]], angle: 48, pitch: 12, duration: 7300, speed: 5.8 };
}

// Box work: jump up onto a box and step or jump off. "quick" leaps off the far side
// and turns around, "side" jumps onto a box beside you and off the other side,
// "sitting" starts sitting on a bench holding a dumbbell, "depth" drops off one box
// and jumps onto another.
function box(r) {
  const h = r.has, a = arms(r);
  const top = h("side") ? .35 : .5;
  if (h("side")) {
    const keys = [];
    const hop = (from, to, up, t0) => keys.push(
      at(t0, stand(a, feet(up ? 0 : top)), [from, 0]), at(t0 + .06, dip(a, feet(up ? 0 : top), .8), [from, 0]),
      at(t0 + .095, drive(a, feet(up ? 0 : top)), [from, 0]),
      at(t0 + .13, toesOff(a, feet((up ? 0 : top)+.007)), [from, 0]),
      at(t0 + .166, { ...peak(a, .24, "knees"), feet: feet(top+.068, .01, .19) }, [up ? from : (from+to)/2, 0]),
      at(t0 + .188, peak(a, top + .14, "knees"), [(from + to) / 2, 0]),
      at(t0 + .21, { ...peak(a, .24, "knees"), feet: feet(top+.068, .01, .19) }, [to, 0]),
      at(t0 + .23, land(a, feet(up ? top : 0), .7), [to, 0]));
    hop(-.13, .5, true, 0); hop(.5, 1.13, false, .25); hop(1.13, .5, true, .5); hop(.5, -.13, false, .75);
    return { keys, props: [["block", .5, 0, top, .5, .6]], angle: 10, pitch: 14, duration: 6400 , speed: 3.5 };
  }
  if (h("depth")) {
    // Stand on the first box, drop off, land, rebound onto the second box, turn around.
    const keys = [];
    const run = (t0, from, to, yaw) => keys.push(
      at(t0, stand(a, feet(.45)), [0, from], yaw), at(t0 + .05, { ...stand(a, feet(.45)), tilt: -.1 }, [0, from], yaw),
      at(t0 + .094, { ...stand(a, feet(.51, 0, .18)), hands: FWD, elbow: E.fwd }, [0, from + (to - from) * .285], yaw),
      at(t0 + .12, { ...stand(a, feet(.2, 0, .5)), hands: UP, elbow: E.up }, [0, from + (to - from) * .3], yaw),
      at(t0 + .18, land(a, feet(), 1.1), [0, (from + to) / 2], yaw), at(t0 + .24, toesOff(a, feet(.007)), [0, (from + to) / 2], yaw),
      at(t0 + .274, peak(a, .397, "knees"), [0, from + (to - from) * .525], yaw),
      at(t0 + .3, peak(a, .56, "knees"), [0, from + (to - from) * .78], yaw), at(t0 + .36, land(a, feet(.45), .7), [0, to], yaw),
      at(t0 + .42, stand(a, feet(.45)), [0, to], yaw), at(t0 + .48, stand(a, feet(.45)), [0, to], yaw + PI));
    run(0, 0, 1.3, 0); run(.5, 1.3, 0, PI);
    return { keys, props: [["block", 0, 0, .45, .55, .5], ["block", 0, 1.3, .45, .55, .5]], angle: 70, pitch: 10, duration: 7200 , speed: 3.5 };
  }
  if (h("quick")) {
    const keys = [];
    const leap = (t0, from, yaw, dir) => keys.push(
      at(t0, stand(a), [0, from], yaw), at(t0 + .05, dip(a, feet(), .7), [0, from], yaw), at(t0 + .075, drive(a), [0, from], yaw), at(t0 + .1, toesOff(a, feet(.007)), [0, from], yaw),
      at(t0 + .134, { ...peak(a, .33, "knees"), feet: feet(top+.086,-.04,.39) }, [0, from + dir * .108], yaw),
      at(t0 + .16, peak(a, top + .155, "knees"), [0, from + dir * .3], yaw), at(t0 + .21, land(a, feet(top), .7), [0, from + dir * .55], yaw),
      at(t0 + .26, toesOff(a, feet(top+.007)), [0, from + dir * .55], yaw), at(t0 + .32, peak(a, top + .18), [0, from + dir * .85], yaw),
      at(t0 + .343, { ...peak(a, .35), feet: feet(top+.04,0,.26) }, [0, from + dir * 1.036], yaw),
      at(t0 + .38, land(a), [0, from + dir * 1.15], yaw), at(t0 + .44, stand(a), [0, from + dir * 1.15], yaw),
      at(t0 + .48, stand(a), [0, from + dir * 1.15], yaw + PI));
    leap(0, -.05, 0, 1); leap(.5, 1.1, PI, -1);
    return { keys, props: [["block", 0, .5, top, .6, .45]], angle: 70, pitch: 10, duration: 7000 , speed: 3.5 };
  }
  return frontBox(r);
}

// Absolute foot coordinates keep the stance foot planted while the hips
// transfer from one leg to the other. A foot clears the edge before it drops.
function frontBox(r) {
  const seated = r.has("sitting"), rebound = r.has("rebound");
  const top = seated ? .36 : .41, z = .65;
  const foot = (y, atZ, pitch = 0) => plantedFoot(.145, y, atZ, pitch);
  const floor = foot(0, 0), raised = foot(top, z);
  const key = (t, y, atZ, tilt, feet, hands, elbow, shift = 0) => at(t, {
    hip: [y, atZ, shift], tilt, head: -.52 * tilt, feet, knee: [.135, .5, 1],
    hands: seated ? ["b", -.065, .307, .069] : hands,
    elbow: seated ? [.6, -1, -.18] : elbow,
  });
  const sit = t => key(t, .562, -.42, -.15, floor, DOWN, E.down);
  const ready = t => key(t, .948, 0, -.025, floor, DOWN, E.down);
  const dip = t => key(t, .73, -.139, -.46, floor, BACK, E.back);
  const keys = [
    ...(seated ? [sit(0), sit(.06), key(.13, .594, -.288, -.71, floor, DOWN, E.down)] :
      [ready(0), ready(.045), dip(.13)]),
    key(.17, .858, -.052, -.29, floor, PAST, E.down),
    key(.21, 1.039, .075, -.135, foot(0, 0, .61), FWDUP, E.up),
    key(.245, 1.202, .204, -.14, foot(.275, .106, .63), FWDUP, E.up),
    key(.285, 1.335, .33, -.19, foot(top+.15, .259, .25), FWDUP, E.up),
    key(.318, 1.346, .437, -.25, foot(top+.237, .492, .07), FWD, E.fwd),
    key(.37, top+.818, .572, -.32, raised, FWD, E.fwd),
    key(.406, top+.735, .528, -.41, raised, FWD, E.fwd),
    key(.48, top+.948, z, -.025, raised, DOWN, E.down),
  ];
  if (rebound) {
    // Jump down, absorb the landing, and spring straight back onto the box.
    keys.push(
      key(.535, top+.816, .546, -.32, raised, BACK, E.back),
      key(.59, top+.975, .605, -.065, foot(top, z, .34), PAST, E.down),
      key(.65, top+1.049, .382, -.095, foot(top+.208, .415, .22), FWD, E.fwd),
      key(.71, 1.227, .171, -.09, foot(top+.044, .145, .32), FWD, E.fwd),
      key(.79, .87, -.045, -.185, floor, PAST, E.down),
      dip(.845), ready(.972)
    );
  } else {
    // Step back and down. The second leg stays loaded until the first lands.
    const step = (t,y,atZ,f1,f2,shift) => key(t,y,atZ,-.25,[f1,f2],PAST,E.down,shift);
    keys.push(
      step(.53, top+.91, .587, raised, raised, -.056),
      step(.58, top+.875, .519, raised, foot(top+.092,.363,.26), -.082),
      step(.638, top+.785, .38, raised, foot(top+.06,.133,.19), -.075),
      step(.715, .915, .189, raised, floor, -.01),
      step(.754, .88, .093, raised, floor, .05),
      step(.818, .917, .031, foot(top+.103,.344,.136), floor, .077),
      step(.856, .944, .006, foot(top+.051,.128,.174), floor, .065),
      step(.908, .907, -.026, floor, floor, .017)
    );
    if (seated) keys.push(key(.958,.686,-.25,-.49,floor,DOWN,E.down),sit(1));
    else keys.push(ready(.97));
  }
  const props = [["block", 0, z, top, .64, .5]];
  if (seated) props.push(["seat", .436, -.484]);
  return { keys, props, angle: 68, pitch: 11, duration: rebound ? 3820 : 4920, speed: 4.6 };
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
    const air = { hip: [h("shuffle") ? 1.1 : 1.32, 0], tilt: 0, head: 0, feet: [[.13, h("shuffle") ? .574 : .5, .22, .5], [.12, h("shuffle") ? .583 : .55, -.05, .7]], knee: [.1, .5, 1], hands: h("shuffle") ? FWD : UP, elbow: h("shuffle") ? E.fwd : E.up };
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
    ? [at(0, pos(upR)), at(.08, { ...pos(upR), legs: [.45, .6] }),
      at(.17, air([[W,.49,.026,.22],[W,.501,.36,.28]])),
      at(.25, air([[W,.55,.26,.24],[W,.55,.164,.3]])),
      at(.33, air([[W,.501,.36,.28],[W,.49,.026,.22]])), at(.42, pos(upL)),
      at(.5, { ...pos(upL), legs: [.45, .6] }),
      at(.59, air([[W,.501,.36,.28],[W,.49,.026,.22]])),
      at(.67, air([[W,.55,.164,.3],[W,.55,.26,.24]])),
      at(.75, air([[W,.49,.026,.22],[W,.501,.36,.28]])), at(.84, pos(upR))]
    : [at(0, pos(upR)), at(.22, { ...pos(upR), legs: [.45, .6] }), at(.5, air([[W, .35, -.05, .7], [W, .5, .3, .6]])), at(.8, pos(upR))];
  return { keys, props: [["block", 0, .5, top, .55, .4]], angle: 70, pitch: 10, duration: h("sprint") ? 3400 : 3000 , speed: 3.5 };
}

// Kneeling jump squat: kneeling with the bar on the back, sit back, explode onto the
// feet into a squat, stand, then kneel back down.
function kneelJump(r) {
  const a = arms(r);
  // Kneeling: shins and the tops of the feet on the floor.
  // Knees on the floor just ahead of the hips, shins and feet flat behind.
  const kneel = (hipY, hipZ, tilt) => ({ hip: [hipY, hipZ], tilt, head: .1, feet: [.14, .364, -.435, -1.35], knee: [.1, -.25, 1], hands: a.set, elbow: a.el });
  return {
    keys: [at(0, kneel(.53, .06, -.08)), at(.1, kneel(.53, .06, -.08)), at(.24, kneel(.414, -.3, -.45)),
      at(.36, { hip: [.72, -.15], tilt: -.35, head: .1, feet: [.14, .22, -.15, .4], knee: [.14, .62, 1], hands: a.set, elbow: a.el }),
      at(.46, { legs: [.55, 1.4], tilt: -.4, head: .2, feet: feet(), hands: a.set, elbow: a.el }), at(.62, stand(a)), at(.7, stand(a)),
      at(.8, { legs: [.55, 1.4], tilt: -.4, head: .2, feet: feet(), hands: a.set, elbow: a.el }),
      // Feet lift as they turn over to lie flat behind the knees.
      at(.86, { hip: [.62, -.05], tilt: -.25, head: .15, feet: [.14, .274, -.29, -.7], knee: [.1, -.4, 1], hands: a.set, elbow: a.el }),
      at(.93, kneel(.515, .02, -.15))],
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
      at(.34, { ...plank, hip: [.336, -.12], tilt: -1.4 }), at(.44, plank), at(.51, { ...plank, hip: [.62, -.2], feet: [.12, .2, -.6, .9] }),
      at(.58, squat), at(.66, toesOff({}, feet(.005))), at(.74, peak({}, .3)), at(.82, land({})), at(.9, stand({}))],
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

export const JUMPS = { jumpVertical: vertical, jumpScissors: scissors, jumpTravel: travel, jumpLateral: lateral, hopSprint, jumpBox: box, jumpStep: step, jumpKneel: kneelJump, burpee, skipInPlace: skip };
