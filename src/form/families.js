// Keyed movement families (see sequences.js for the key fields). Each family takes
// the rig, reads its options with r.has(...), and returns the keys for one rep plus
// the default camera angle, pitch and rep duration in milliseconds.

import { KETTLEBELL } from "./kettlebells.js";
import { KETTLEBELL_FLOWS } from "./kettlebellFlows.js";
import { MEDICINE_BALL } from "./medicineBall.js";
import { BODYWEIGHT } from "./bodyweight.js";
import { BODYWEIGHT_MORE } from "./bodyweightMore.js";
import { BARBELL_BACK } from "./barbellBack.js";
import { BARBELL_BENCH } from "./barbellBench.js";
import { BARBELL_FLOOR } from "./barbellFloor.js";
import { DUMBBELLS } from "./dumbbells.js";
import { CABLES } from "./cables.js";
import { STATIONS } from "./stations.js";
import { HANGING } from "./hanging.js";
import { GAITS } from "./gaits.js";
import { STRONGMAN } from "./strongman.js";
import { ACCESSORIES } from "./accessories.js";
import { BENCHES } from "./benches.js";
import { JUMPS } from "./jumps.js";

// Feet: [outward, ankle height, forward, heel lift]
const PULL = [.15, .087, 0, 0];
const CATCH = [.19, .087, -.01, 0];
const STAND = [.142, .087, .04, 0];
const AIR = [.17, .13, -.005, .25];
const toes = (f, p = .62) => Array.isArray(f[0]) ? f.map(x => [x[0], x[1], x[2], Math.max(x[3], p)]) : [f[0], f[1], f[2], p];
// Front split: back foot on the ball of the foot, front foot flat.
const SPLIT = [[.13, .087, -.56, .95], [.15, .087, .4, 0]];
const SPLIT_SHORT = [[.13, .087, -.3, .7], [.15, .087, .22, 0]];

// Hands
const RACK = ["b", .15, .12, .24];
const BACK = ["b", .003, -.085, .395];
// Arms hang nearly straight (97.5% of full reach), so they never snap to a lock.
const hang = g => ["r", g, .975, .025];
const floorBar = (g, y = .225) => ["w", g, y, .12];
const over = (g, z = -.01) => ["o", g, Math.sqrt(.652 ** 2 - (g - .206) ** 2 - z * z), z];
const chest = g => ["b", -.06, .2, g + .03];
const ELBOW_HANG = [.3, -1, -.2];
const ELBOW_HIGH = [1, .5, -.3];
const ELBOW_RACK = [.15, 0, 1];
// In front of the face on the way overhead, so the bar clears the chin.
const face = g => ["b", .3, .21, g];
const ELBOW_FACE = [.8, 0, .6];
const lowChest = g => ["b", -.2, .22, g];
const ELBOW_LOW = [.4, -.5, .7];
const ELBOW_OVER = [1, -.1, -.1];

// Bodies
const floorStart = (g, tilt = -.95) => ({ legs: [.38, null], reach: .985, tilt, head: .34, feet: PULL, hands: floorBar(g), elbow: ELBOW_HANG, grip: "x" });
const atKnee = (g, tilt = -.9) => ({ legs: [.08, null], reach: .985, tilt, head: .3, feet: PULL, hands: ["w", g, .52, .12], elbow: ELBOW_HANG });
const belowKnee = (g) => ({ legs: [.16, null], reach: .985, tilt: -.95, head: .3, feet: PULL, hands: ["w", g, .42, .12], elbow: ELBOW_HANG });
const power = (g) => ({ legs: [.33, null], reach: .985, tilt: -.32, head: .1, feet: PULL, hands: ["w", g, .72, .1], elbow: ELBOW_HANG });
const extend = (g) => ({ legs: [.02, -.04], tilt: .13, head: -.05, feet: toes(PULL), hands: hang(g), elbow: ELBOW_HANG });
const under = (g) => ({ hip: [.86, -.04], tilt: -.04, head: 0, feet: AIR, hands: chest(g), elbow: ELBOW_HIGH });
const squatCatch = (hands, elbow, tilt = -.3) => ({ legs: [.62, 1.58], tilt, head: .1, feet: CATCH, knee: [.3, .62, 1], hands, elbow });
const powerCatch = (hands, elbow, tilt = -.18) => ({ legs: [.36, .78], tilt, head: .05, feet: CATCH, knee: [.25, .62, 1], hands, elbow });
const splitCatch = (hands, elbow, feet = SPLIT) => ({ hip: [.74, -.06], tilt: -.04, head: 0, feet, knee: [.1, .4, 1], hands, elbow });
const standing = (hands, elbow, feet = CATCH, tilt = -.04) => ({ legs: [.03, .03], tilt, head: 0, feet, knee: [.14, .62, 1], hands, elbow });
const dip = (hands, elbow, feet = CATCH) => ({ legs: [.5, .54], tilt: -.03, head: 0, feet, knee: [.2, .62, 1], hands, elbow });
const drive = (hands, elbow, feet = CATCH) => ({ legs: [.02, .0], tilt: .02, head: 0, feet: toes(feet, .45), hands, elbow });

// One rep of a clean, snatch or pull. "power" catches above parallel, "split" in a
// split stance, "hang"/"belowKnee" start from the thighs or below the knees, "blocks"
// starts on blocks at knee height, "pull" stops at full extension, "muscle"
// presses the bar out without dropping under it.
function lift(r, snatch) {
  const h = r.has, g = snatch ? .47 : .28;
  const top = snatch ? over(g, -.03) : RACK, el = snatch ? ELBOW_OVER : ELBOW_RACK;
  const catchKey = h("split") ? splitCatch(top, el, snatch ? SPLIT : SPLIT_SHORT)
    : h("power") || h("muscle") ? powerCatch(top, el, snatch ? -.12 : -.18)
    : squatCatch(top, el, snatch ? -.45 : -.3);
  const start = h("hang") ? { ...standing(hang(g), ELBOW_HANG, PULL, -.12) }
    : h("belowKnee") ? belowKnee(g)
    : h("blocks") ? { ...atKnee(g, -.85), hands: ["w", g, .5, .12] }
    : floorStart(g, snatch ? -1.02 : -.95);
  const keys = [{ t: 0, ...start }];
  const fromHang = h("hang");
  if (fromHang) keys.push({ t: .08, ...start }, { t: .17, ...power(g), hands: ["w", g, .6, .11] });
  else if (h("belowKnee")) keys.push({ t: .08, ...start }, { t: .17, ...power(g) });
  else if (h("blocks")) keys.push({ t: .08, ...start }, { t: .17, ...power(g) });
  else keys.push({ t: .12, ...atKnee(g, snatch ? -.95 : -.9) }, { t: .2, ...power(g) });
  keys.push({ t: .26, ...extend(g) });
  if (h("pull")) {
    keys.push({ t: .36, ...extend(g) }, { t: .48, ...power(g) });
    if (fromHang) keys.push({ t: .62, ...standing(hang(g), ELBOW_HANG, PULL, -.12) });
    keys.push({ t: .78, ...start }, { t: 1, ...start });
    return { keys, angle: 62, pitch: 8, duration: 3600, props: h("blocks") ? [["blocks", g]] : [] };
  }
  if (h("muscle")) {
    // Pull high, then turn the bar over and press out while standing tall.
    keys.push({ t: .37, ...standing(chest(g), ELBOW_HIGH, PULL, .02) }, { t: .48, ...standing(face(g), [1, .15, .15], PULL, 0) },
      { t: .58, ...standing(top, el, PULL, -.04) });
  } else {
    // Turnover: the elbows go out to the sides and around the bar on the way into the catch.
    const turn = snatch
      ? { ...under(g), hip: [.66, -.1], tilt: -.25, feet: CATCH, hands: ["b", .26, .17, g], elbow: [1, .05, -.15] }
      : { ...under(g), hip: [.7, -.1], tilt: -.2, feet: CATCH, hands: ["b", .1, .2, g + .02], elbow: [.7, 0, .7] };
    if (h("split")) Object.assign(turn, { hip: [.8, -.07], feet: [[.13, .1, -.32, .6], [.15, .1, .22, .1]] });
    keys.push({ t: .37, ...under(g) }, { t: .44, ...turn }, { t: .54, ...catchKey }, { t: .58, ...catchKey });
  }
  keys.push({ t: .69, ...standing(top, el) }, { t: .72, ...standing(top, el) });
  // With a wide snatch grip the elbows stay out to the sides on the way down.
  if (snatch) keys.push({ t: .78, ...standing(face(g), [1, .15, .15]) });
  keys.push({ t: snatch ? .83 : .79, ...standing(lowChest(g), snatch ? [1, .2, -.05] : ELBOW_LOW) });
  keys.push({ t: .87, ...standing(hang(g), ELBOW_HANG, PULL, -.08) });
  if (!fromHang) keys.push({ t: .93, ...(h("belowKnee") ? belowKnee(g) : atKnee(g)) });
  keys.push({ t: 1, ...start });
  return { keys, angle: 62, pitch: 8, duration: snatch ? 6400 : 6000, props: h("blocks") ? [["blocks", g]] : [] };
}

// Jerks and presses from the front rack. "power" catches in a quarter squat, "split"
// in a split, "squat" in a full overhead squat, "push" presses out without dropping,
// "behind" starts with the bar on the upper back, "balance" starts in a short split.
function jerk(r) {
  const h = r.has, g = h("behind") ? .3 : .28;
  const start = h("behind") ? BACK : RACK, el = h("behind") ? [.5, -.6, -.4] : ELBOW_RACK;
  const top = over(g, h("behind") ? -.04 : -.01);
  const feet = h("balance") ? SPLIT_SHORT : CATCH;
  const catchKey = h("split") || h("balance") ? splitCatch(top, ELBOW_OVER)
    : h("squat") ? squatCatch(top, ELBOW_OVER, -.12)
    : h("power") ? powerCatch(top, ELBOW_OVER, -.05)
    : standing(top, ELBOW_OVER);
  const keys = [
    { t: 0, ...standing(start, el, feet, -.02) },
    { t: .06, ...standing(start, el, feet, -.02) },
    { t: .18, ...dip(start, el, feet) },
    { t: .28, ...drive(h("behind") ? ["b", .28, -.14, g] : face(g), h("behind") ? [.8, -.2, -.3] : ELBOW_FACE, feet) },
  ];
  if (h("push")) keys.push({ t: .4, ...standing(top, ELBOW_OVER) });
  else keys.push({ t: .42, ...catchKey }, { t: .48, ...catchKey });
  keys.push({ t: .62, ...standing(top, ELBOW_OVER) }, { t: .68, ...standing(top, ELBOW_OVER) },
    { t: .77, ...standing(h("behind") ? ["b", .28, -.14, g] : face(g), h("behind") ? [.8, -.2, -.3] : ELBOW_FACE, feet, -.02) },
    { t: .88, ...standing(start, el, feet, -.02) }, { t: 1, ...standing(start, el, feet, -.02) });
  return { keys, angle: h("split") || h("balance") ? 72 : 52, pitch: 8, duration: 4200 };
}

// Clean, then jerk or press. "press" presses strictly, otherwise a split jerk.
function cleanJerk(r) {
  const g = .28, top = over(g);
  const start = floorStart(g);
  const turn = { ...under(g), hip: [.7, -.1], tilt: -.2, feet: CATCH, hands: ["b", .1, .2, g + .02], elbow: [.7, 0, .7] };
  const keys = [
    { t: 0, ...start }, { t: .055, ...atKnee(g) }, { t: .095, ...power(g) }, { t: .13, ...extend(g) },
    { t: .19, ...under(g) }, { t: .235, ...turn }, { t: .3, ...squatCatch(RACK, ELBOW_RACK) },
    { t: .39, ...standing(RACK, ELBOW_RACK) },
  ];
  if (r.has("press")) keys.push({ t: .5, ...standing(face(g), ELBOW_FACE) }, { t: .58, ...standing(top, ELBOW_OVER) }, { t: .62, ...standing(top, ELBOW_OVER) });
  else keys.push({ t: .44, ...dip(RACK, ELBOW_RACK) }, { t: .5, ...drive(face(g), ELBOW_FACE) },
    { t: .57, ...splitCatch(top, ELBOW_OVER) }, { t: .59, ...splitCatch(top, ELBOW_OVER) }, { t: .66, ...standing(top, ELBOW_OVER) });
  keys.push({ t: .71, ...standing(face(g), ELBOW_FACE) }, { t: .76, ...standing(RACK, ELBOW_RACK) }, { t: .81, ...standing(lowChest(g), ELBOW_LOW) },
    { t: .87, ...standing(hang(g), ELBOW_HANG, PULL, -.08) }, { t: .935, ...atKnee(g) }, { t: 1, ...start });
  return { keys, angle: 66, pitch: 8, duration: 8800 };
}

// Snatch balance: from the bar on the back, drop under into an overhead squat.
// "heave" dips and pops the bar first.
function balance(r) {
  const g = .47, top = over(g, -.03);
  const back = ["b", .003, -.085, g], el = [.6, -.5, -.5];
  const keys = [{ t: 0, ...standing(back, el, PULL) }, { t: .1, ...standing(back, el, PULL) }];
  if (r.has("heave")) keys.push({ t: .22, ...dip(back, el, PULL) }, { t: .3, ...drive(["b", .14, -.14, g], el, PULL) }, { t: .42, ...powerCatch(top, ELBOW_OVER, -.12) });
  else keys.push({ t: .2, ...dip(back, el, PULL) }, { t: .3, ...powerCatch(["b", .3, -.15, g], [1, 0, -.3], -.2) },
    { t: .42, ...squatCatch(top, ELBOW_OVER, -.45) }, { t: .48, ...squatCatch(top, ELBOW_OVER, -.45) });
  keys.push({ t: .64, ...standing(top, ELBOW_OVER) }, { t: .7, ...standing(top, ELBOW_OVER) },
    { t: .8, ...standing(["b", .3, -.15, g], [1, 0, -.3], PULL) }, { t: .9, ...standing(back, el, PULL) }, { t: 1, ...standing(back, el, PULL) });
  return { keys, angle: 58, pitch: 8, duration: 4400 };
}

// Rack delivery: from the "scarecrow" (upper arms level, forearms hanging), turn the
// elbows around the bar into the front rack, then back.
function delivery() {
  // Scarecrow: upper arms out at shoulder height, forearms hanging, bar against the lower chest.
  const scare = ["b", -.2, .15, .29], el = [1, .45, -.12];
  return {
    keys: [{ t: 0, ...standing(scare, el, PULL) }, { t: .12, ...standing(scare, el, PULL) },
      { t: .24, ...standing(["b", .02, .2, .3], [.9, .3, .5], PULL) }, { t: .32, ...standing(["b", .1, .17, .27], [.5, .05, .9], PULL) },
      { t: .42, ...dip(RACK, ELBOW_RACK, PULL) }, { t: .56, ...standing(RACK, ELBOW_RACK, PULL) },
      { t: .64, ...standing(["b", .1, .17, .27], [.5, .05, .9], PULL) }, { t: .73, ...standing(["b", .02, .2, .3], [.9, .3, .5], PULL) },
      { t: .86, ...standing(scare, el, PULL) }, { t: 1, ...standing(scare, el, PULL) }],
    angle: 40, pitch: 8, duration: 4200,
  };
}

// Jerk dip squat: rack position, dip straight down and drive back up.
function dipSquat() {
  return {
    keys: [{ t: 0, ...standing(RACK, ELBOW_RACK, PULL) }, { t: .15, ...standing(RACK, ELBOW_RACK, PULL) },
      { t: .5, ...{ ...dip(RACK, ELBOW_RACK, PULL), legs: [.62, .7] } }, { t: .72, ...standing(RACK, ELBOW_RACK, PULL) }],
    angle: 70, pitch: 8, duration: 2600,
  };
}

export const FAMILIES = {
  clean: r => lift(r, false),
  snatch: r => lift(r, true),
  jerk,
  cleanJerk,
  snatchBalance: balance,
  delivery,
  dipSquat,
  ...KETTLEBELL,
  ...KETTLEBELL_FLOWS,
  ...MEDICINE_BALL,
  ...BODYWEIGHT,
  ...BODYWEIGHT_MORE,
  ...BARBELL_BACK,
  ...BARBELL_BENCH,
  ...BARBELL_FLOOR,
  ...DUMBBELLS,
  ...CABLES,
  ...STATIONS,
  ...ACCESSORIES,
  ...STRONGMAN,
  ...GAITS,
  ...HANGING,
  ...BENCHES,
  ...JUMPS,
};
