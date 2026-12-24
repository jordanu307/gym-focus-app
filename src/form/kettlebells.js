// Kettlebell families (see sequences.js for the key fields). In one-arm lifts the
// working arm is the second side (index 1); the free arm hangs or reaches out.
// Options: "one" one bell in the working hand, "pair" a bell in each hand,
// neither: one bell held in both hands.

const DOUBLE_SWING = { feet: [.34, .087, 0, 0], knee: [.9, .35, .5] };
const STANCE = [.2, .087, 0, 0];
const WIDE = [.31, .087, -.01, 0];
const SPLIT = [[.13, .087, -.5, .9], [.15, .087, .38, 0]];
const toes = (f, p = .5) => [f[0], f[1], f[2], p];

// Hands
const SIDE = ["s", .03, -.6, .06];            // free arm hanging at the side
const OUT = ["s", .42, -.32, .08];            // free arm out to the side for balance
const back = x => ["w", x, .6, -.04];         // backswing, between the thighs
const floor = x => ["w", x, .27, .07];        // bell on the floor between the feet
const front = x => ["w", x, .9, .2];          // after the hip drive, in front of the hips
const pull = x => ["b", -.22, .16, x + .05];  // rising close to the body, elbow high
const rack = x => ["b", .03, .16, x];         // racked: handle at the upper chest, bell on the forearm
const upright = ["b", .11, .25, .14];         // bottoms-up: forearm vertical, bell above the hand
const palmUp = x => ["b", -.03, .27, x];      // open palm in front of the chest
const over = ["s", .0, .64, .0];              // locked out straight above the shoulder
const ELBOW_HANG = [.3, -1, .2];
const ELBOW_PULL = [.6, .3, -.5];
const ELBOW_RACK = [.25, -1, .25];
const ELBOW_OVER = [1, -.2, -.2];

const one = (free, work) => [free, work];
const both = h => [h, h];

// Bodies
const backswing = (hands, feet = STANCE) => ({ hip: [.852, -.19], tilt: -1.05, head: .3, feet, hands, elbow: ELBOW_HANG, kb: 0, grip: "n" });
const dead = (hands, feet = STANCE) => ({ legs: [.48, null], reach: .965, tilt: -.8, head: .3, feet, hands, elbow: ELBOW_HANG, kb: 0, grip: "n" });
const stand = (hands, elbow, kb, feet = STANCE, tilt = -.02) => ({ legs: [.03, .03], tilt, head: 0, feet, hands, elbow, kb });
const dip = (hands, elbow, kb, feet = STANCE) => ({ legs: [.5, .54], tilt: -.03, head: 0, feet, hands, elbow, kb });
const drive = (hands, elbow, kb, feet = STANCE) => ({ legs: [.02, 0], tilt: .02, head: 0, feet: toes(feet), hands, elbow, kb });
const squat = (hands, elbow, kb, tilt = -.22) => ({ legs: [.6, 1.52], tilt, head: .1, feet: [.21, .087, -.01, 0], knee: [.3, .62, 1], hands, elbow, kb });
const quarter = (hands, elbow, kb) => ({ legs: [.36, .78], tilt: -.08, head: 0, feet: STANCE, hands, elbow, kb });
const split = (hands, elbow, kb) => ({ hip: [.76, -.05], tilt: -.04, head: 0, feet: SPLIT, knee: [.1, .4, 1], hands, elbow, kb });

// Hands for one bell, a pair, or one bell in both hands at each stage.
function handsFor(r) {
  const h = r.has;
  if (h("pair")) return { back: both(back(.11)), floor: both(floor(.12)), front: both(front(.11)), pull: both(pull(.1)), rack: both(rack(.11)), over: both(over) };
  if (h("one")) return { back: one(SIDE, back(.05)), floor: one(SIDE, floor(.05)), front: one(SIDE, front(.05)), pull: one(SIDE, pull(.07)), rack: one(SIDE, rack(.07)), over: one(OUT, over) };
  return { back: both(back(.03)), floor: both(floor(.03)), front: both(front(.03)), pull: both(pull(.04)), rack: both(rack(.05)), over: both(over) };
}

// Clean to the rack and back down. "dead" starts and ends with the bell on the
// floor, "bottoms" catches it upside down, "palm" catches the ball in the open
// palm, "alternate" cleans one bell of a pair at a time.
function clean(r) {
  const h = r.has, H = handsFor(r);
  // The double clean needs room for two bells between the knees.
  const stance = h("pair") ? DOUBLE_SWING : {};
  const swing = () => ({ ...backswing(H.back), ...stance });
  const rise = (hands, elbow, kb) => ({ ...stand(hands, elbow, kb), ...stance });
  const ready = rise(0, 0, 0);
  const pairRack = ["b", .03, .206, .12];
  const start = h("dead") ? dead(H.floor) : swing();
  let top = { hands: h("pair") ? both(pairRack) : H.rack, elbow: ELBOW_RACK, kb: 1 };
  if (h("bottoms")) top = { hands: one(SIDE, upright), elbow: [.1, -1, .35], kb: 0 };
  if (h("palm")) top = { hands: h("one") ? one(SIDE, palmUp(.08)) : both(palmUp(.06)), elbow: [.15, -1, .4], kb: 0, palm: 1 };
  if (h("alternate")) {
    // Work side first, then the other side; the resting bell hangs in front of the hips.
    const hangL = ["w", .137, .899, .261];
    const k = (t, body, hands, kb, elbow = ELBOW_HANG) => ({ t, ...body, hands, kb, elbow });
    if (h("swap")) return {
      // One bell comes down as the other goes up, in one motion.
      keys: [
        { t: 0, ...swing() },
        k(.14, ready, [hangL, front(.11)], 0), k(.22, ready, [hangL, pull(.1)], [0, .3], [ELBOW_HANG, ELBOW_PULL]),
        k(.3, ready, [hangL, pairRack], [0, 1], [ELBOW_HANG, ELBOW_RACK]), k(.38, ready, [hangL, pairRack], [0, 1], [ELBOW_HANG, ELBOW_RACK]),
        k(.46, ready, [front(.11), pull(.1)], [0, .3], [ELBOW_HANG, ELBOW_PULL]),
        k(.54, ready, [pull(.1), front(.11)], [.3, 0], [ELBOW_PULL, ELBOW_HANG]),
        k(.62, ready, [pairRack, hangL], [1, 0], [ELBOW_RACK, ELBOW_HANG]), k(.72, ready, [pairRack, hangL], [1, 0], [ELBOW_RACK, ELBOW_HANG]),
        k(.82, ready, [front(.11), hangL], 0),
      ],
      angle: 30, pitch: 8, duration: 5600,
    };
    return {
      keys: [
        { t: 0, ...swing() },
        k(.14, ready, [hangL, front(.11)], 0), k(.22, ready, [hangL, pull(.1)], [0, .3], [ELBOW_HANG, ELBOW_PULL]),
        k(.3, ready, [hangL, pairRack], [0, 1], [ELBOW_HANG, ELBOW_RACK]), k(.4, ready, [hangL, pairRack], [0, 1], [ELBOW_HANG, ELBOW_RACK]),
        k(.5, ready, [hangL, front(.11)], 0), { t: .58, ...swing() },
        k(.68, ready, [front(.11), hangL], 0), k(.76, ready, [pull(.1), hangL], [.3, 0], [ELBOW_PULL, ELBOW_HANG]),
        k(.84, ready, [pairRack, hangL], [1, 0], [ELBOW_RACK, ELBOW_HANG]), k(.92, ready, [pairRack, hangL], [1, 0], [ELBOW_RACK, ELBOW_HANG]),
        k(.96, ready, [front(.11), hangL], 0),
      ],
      angle: 30, pitch: 8, duration: 6400,
    };
  }
  const keys = [
    { t: 0, ...start },
    ...(h("dead") ? [{ t: .1, ...start }] : []),
    { t: .2, ...rise(H.front, ELBOW_HANG, 0) },
    { t: .3, ...rise(H.pull, ELBOW_PULL, .3) },
    { t: .4, ...rise(top.hands, top.elbow, top.kb), palm: top.palm || 0 },
    { t: .58, ...rise(top.hands, top.elbow, top.kb), palm: top.palm || 0 },
    { t: .7, ...rise(H.front, ELBOW_HANG, 0), palm: 0 },
    { t: .86, ...(h("dead") ? dead(H.floor) : swing()) },
  ];
  return { keys, angle: 40, pitch: 8, duration: h("dead") ? 4400 : 4000 };
}

// Snatch: one swing from between the legs to locked out overhead. "split" lands
// in a split, "dead" starts from the floor.
function snatch(r) {
  const h = r.has, H = handsFor(r);
  const start = h("dead") ? dead(H.floor) : backswing(H.back);
  const rise = h("pair") ? both(["b", .06, .2, .16]) : one(SIDE, ["b", .06, .2, .16]);
  const out = h("pair") ? both(["w", .1, 1.15, .45]) : one(SIDE, ["w", .05, 1.15, .45]);
  const catchKey = h("split") ? split(H.over, ELBOW_OVER, 1) : stand(H.over, ELBOW_OVER, 1);
  const keys = [
    { t: 0, ...start }, { t: .16, ...stand(H.front, ELBOW_HANG, 0) },
    { t: .26, ...stand(rise, ELBOW_PULL, .4) }, { t: .37, ...catchKey }, { t: .45, ...catchKey },
    { t: .6, ...stand(H.over, ELBOW_OVER, 1) }, { t: .66, ...stand(H.over, ELBOW_OVER, 1) },
    { t: .78, ...stand(out, [.3, -.4, -.6], 0) }, { t: .9, ...start },
  ];
  if (h("pair")) keys.forEach(key => Object.assign(key, DOUBLE_SWING));
  return { keys, angle: 40, pitch: 8, duration: 4600 };
}

// From the rack overhead. "jerk" re-dips to catch, "split" catches in a split,
// "push" drives and presses out, "press" is strict, "para" presses with the elbow
// out to the side, "clean" cleans first and drops back between the legs after.
function jerk(r) {
  const h = r.has, H = handsFor(r);
  const via = h("pair") ? both(["b", .25, .2, .23]) : one(SIDE, ["b", .25, .2, .23]);
  let start = { hands: H.rack, elbow: ELBOW_RACK };
  if (h("para")) start = { hands: one(SIDE, ["b", .05, .1, .33]), elbow: [1, -1, 0] };
  const keys = [];
  let t0 = 0;
  if (h("clean")) {
    keys.push({ t: 0, ...backswing(H.back) }, { t: .12, ...stand(H.front, ELBOW_HANG, 0) }, { t: .2, ...stand(H.pull, ELBOW_PULL, .3) });
    t0 = .28;
  }
  const at = x => t0 + x * (1 - t0) * (h("clean") ? .78 : 1);
  keys.push({ t: at(0), ...stand(start.hands, start.elbow, 1) }, { t: at(.08), ...stand(start.hands, start.elbow, 1) });
  if (h("press") || h("para")) {
    keys.push({ t: at(.3), ...stand(via, [.9, -.2, .3], 1) }, { t: at(.45), ...stand(H.over, ELBOW_OVER, 1) }, { t: at(.55), ...stand(H.over, ELBOW_OVER, 1) },
      { t: at(.72), ...stand(via, [.9, -.2, .3], 1) });
  } else {
    keys.push({ t: at(.2), ...dip(start.hands, start.elbow, 1) }, { t: at(.3), ...drive(via, [.9, -.2, .3], 1) });
    const catchKey = h("split") ? split(H.over, ELBOW_OVER, 1) : h("push") ? stand(H.over, ELBOW_OVER, 1) : quarter(H.over, ELBOW_OVER, 1);
    keys.push({ t: at(.42), ...catchKey }, { t: at(.48), ...catchKey }, { t: at(.6), ...stand(H.over, ELBOW_OVER, 1) },
      { t: at(.66), ...stand(H.over, ELBOW_OVER, 1) }, { t: at(.8), ...stand(via, [.9, -.2, .3], 1) });
  }
  if (h("clean")) keys.push({ t: .9, ...stand(H.front, ELBOW_HANG, 0) }, { t: 1, ...backswing(H.back) });
  else keys.push({ t: .92, ...stand(start.hands, start.elbow, 1) });
  return { keys, angle: 38, pitch: 8, duration: h("clean") ? 6400 : 4200 };
}

// Squats holding the bells: "racked" (front squat with a pair), "thruster" (front
// squat, then drive the bells overhead), "over" (one bell locked out overhead).
function squats(r) {
  const h = r.has, H = handsFor(r);
  if (h("thruster")) {
    const via = both(["b", .25, .2, .23]);
    return {
      keys: [{ t: 0, ...stand(H.rack, ELBOW_RACK, 1) }, { t: .06, ...stand(H.rack, ELBOW_RACK, 1) }, { t: .3, ...squat(H.rack, ELBOW_RACK, 1) },
        { t: .36, ...squat(H.rack, ELBOW_RACK, 1) }, { t: .5, ...drive(via, [.9, -.2, .3], 1) }, { t: .6, ...stand(H.over, ELBOW_OVER, 1) },
        { t: .68, ...stand(H.over, ELBOW_OVER, 1) }, { t: .82, ...stand(via, [.9, -.2, .3], 1) }, { t: .94, ...stand(H.rack, ELBOW_RACK, 1) }],
      angle: 36, pitch: 8, duration: 4600,
    };
  }
  const hold = h("over") ? { hands: H.over, elbow: ELBOW_OVER } : { hands: H.rack, elbow: ELBOW_RACK };
  return {
    keys: [{ t: 0, ...stand(hold.hands, hold.elbow, 1) }, { t: .1, ...stand(hold.hands, hold.elbow, 1) },
      { t: .45, ...squat(hold.hands, hold.elbow, 1, h("over") ? -.12 : -.22) }, { t: .55, ...squat(hold.hands, hold.elbow, 1, h("over") ? -.12 : -.22) }],
    angle: 36, pitch: 8, duration: 4000,
  };
}

// Sumo high pull: wide stance, one bell in both hands from the floor to the chin.
function highPull() {
  const low = both(["w", .04, .28, .06]);
  const body = (hands, legs, tilt, elbow) => ({ legs: legs, tilt, head: .2, feet: WIDE, knee: [.6, .5, 1], hands, elbow, kb: 0 });
  return {
    keys: [{ t: 0, ...body(low, [.42, null], -.62, ELBOW_HANG), reach: .93 }, { t: .08, ...body(low, [.42, null], -.62, ELBOW_HANG), reach: .93 },
      { t: .3, ...body(both(["w", .04, .842, .251]), [.05, .05], -.04, ELBOW_HANG) },
      { t: .42, ...body(both(["b", .055, .305, .05]), [.05, .05], -.02, [1, .6, -.3]) }, { t: .5, ...body(both(["b", .055, .305, .05]), [.05, .05], -.02, [1, .6, -.3]) },
      { t: .64, ...body(both(["w", .04, .842, .251]), [.05, .05], -.04, ELBOW_HANG) }],
    angle: 30, pitch: 8, duration: 3600,
  };
}

export const KETTLEBELL = {
  kbClean: clean,
  kbSnatch: snatch,
  kbJerk: jerk,
  kbSquat: squats,
  kbHighPull: highPull,
};
