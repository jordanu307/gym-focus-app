// Barbell bench work (key fields are explained in sequences.js): presses and the
// pullover lying on a flat bench, the decline close-grip press to skull crusher and the
// press sit-up on a decline bench, rows face down or standing on a bench, and the
// anti-gravity press face down on an incline.
import { DECLINE, HOOKED, SLOPE } from "./bodyweightMore.js";
const { PI, cos, sin } = Math;
const FLAT = (x, z, y = .087) => [x, y, z, 0];
const at = (t, k) => ({ t, ...k });

// Lying on a flat bench (as in the bench press): hips 0.535 m up, shoulders 0.4 m toward
// the head end, feet flat on the floor.
const LIE = { hip: [.535, .142], tilt: PI / 2, turn: 0, head: .1, feet: [FLAT(.22, .62), FLAT(.22, .62)], knee: [.2, .6, 1], grip: "x" };
const BENCH = ["flat", -1.0, .42, .45];
const both = h => [h, h];

// "jm": close grip; from straight above the upper chest the bar comes down as in a
// lying triceps extension, then the upper arms roll toward the legs and it presses back
// up. "neck": medium-wide grip, the bar lowered to just above the neck. "pullover":
// straight arms from the bar on the thighs over the face to level behind the head.
function lying(r) {
  const h = r.has;
  if (h("jm")) {
    const top = both(["s", -.05, .64, .02]), ext = both(["s", -.05, .32, -.22]), low = both(["s", -.05, .24, .04]);
    const E = [[.2, .3, 1], [.2, .3, 1]];
    return {
      keys: [at(0, { ...LIE, hands: top, elbow: E }), at(.18, { ...LIE, hands: ext, elbow: E }), at(.32, { ...LIE, hands: low, elbow: E }),
        at(.4, { ...LIE, hands: low, elbow: E }), at(.68, { ...LIE, hands: top, elbow: E })],
      props: [BENCH], angle: 70, pitch: 15, duration: 3800,
    };
  }
  if (h("neck")) {
    const top = both(["s", .17, .62, -.12]), low = both(["w", .38, .69, -.53]), E = [[1, -.8, 0], [1, -.8, 0]];
    return {
      keys: [at(0, { ...LIE, hands: top, elbow: E }), at(.1, { ...LIE, hands: top, elbow: E }), at(.45, { ...LIE, hands: low, elbow: E }),
        at(.52, { ...LIE, hands: low, elbow: E }), at(.88, { ...LIE, hands: top, elbow: E })],
      props: [BENCH], angle: 40, pitch: 20, duration: 3400,
    };
  }
  // Pullover: the arms sweep in a half circle about the shoulders, bending out a touch.
  const arc = f => both(["s", -.016, .62 * sin(f), .62 * cos(f)]), E = [[1, 0, 0], [1, 0, 0]];
  const k = (t, f) => at(t, { ...LIE, hands: arc(f), elbow: E });
  return { keys: [k(0, .12), k(.08, .12), k(.2, .9), k(.32, 1.6), k(.44, 2.4), k(.52, 3.02), k(.6, 3.02), k(.72, 2.4), k(.82, 1.6), k(.92, .9)],
    props: [BENCH], angle: 75, pitch: 15, duration: 4800 };
}

// On a decline bench, head at the low end and legs hooked. "skull": close grip from
// straight up, down to the lower chest and back, then the forearms alone lower the bar
// to the forehead and press it back. "pressSitUp": the bar on the chest; curl up into a
// sit-up while pressing it overhead.
function decline(r) {
  if (r.has("skull")) {
    const top = both(["s", -.05, .64, 0]), chest = both(["b", -.2, .16, .16]), head = both(["b", .2, .15, .16]);
    const E_IN = [[.4, -1, .1], [.4, -1, .1]], E_UP = [[.1, 1, .5], [.1, 1, .5]];
    const k = (t, hands, elbow) => at(t, { ...HOOKED, hands, elbow, grip: "x" });
    return { keys: [k(0, top, E_IN), k(.2, chest, E_IN), k(.38, top, E_IN), k(.42, top, E_UP), k(.62, head, E_UP), k(.8, top, E_UP), k(.86, top, E_IN)],
      props: [DECLINE], angle: 75, pitch: 15, duration: 5200 };
  }
  const chest = both(["b", -.15, .16, .3]), mid = both(["b", .1, .34, .3]), over = both(["o", .3, .6, .02]);
  const E_DOWN = [[.6, -1, 0], [.6, -1, 0]], E_UP = [[1, -.2, -.2], [1, -.2, -.2]];
  const lie = { ...HOOKED, hands: chest, elbow: E_DOWN, grip: "x" }, half = { ...lie, tilt: 1.15, head: .3, hands: mid };
  const up = { ...lie, tilt: .35, head: .1, hands: over, elbow: E_UP };
  return { keys: [at(0, lie), at(.1, lie), at(.28, half), at(.45, up), at(.53, up), at(.72, half), at(.9, lie)], props: [DECLINE], angle: 75, pitch: 15, duration: 4400 };
}

// Rows. "cambered": face down on a high flat bench rowing a bar whose middle drops below
// the pad, so the hands come up beside the chest. "standing": standing on a bench and
// bent over, rowing a straight bar from hanging to the torso.
function rows(r) {
  if (r.has("cambered")) {
    const body = { hip: [.74, 0], tilt: -PI / 2, turn: 0, head: .55, feet: [.1, .58, -1.13, 1.49], knee: [.1, -1, 0], grip: "x" };
    const low = both(["s", .07, -.64, .02]), top = both(["b", -.2, .06, .3]);
    return { keys: [at(0, { ...body, hands: low, elbow: [[.4, -1, -.2], [.4, -1, -.2]] }), at(.1, { ...body, hands: low }),
      at(.45, { ...body, hands: top, elbow: [[.4, 1, -.5], [.4, 1, -.5]] }), at(.55, { ...body, hands: top })],
      props: [["flat", -1.05, .34, .63]], angle: 60, pitch: 10, duration: 3600 };
  }
  // Standing on a bench 0.45 m high; the plates hang past its end.
  const TOP = .45, feet = [.16, TOP + .087, -.25, 0];
  const bent = { hip: [1.27, -.38], tilt: -1.3, turn: 0, head: .4, feet, knee: [.2, .6, 1], grip: "x" };
  const low = both(["s", .08, -.64, .03]), top = both(["b", -.28, .1, .29]);
  return { keys: [at(0, { ...bent, hands: low, elbow: [[.4, -1, -.2], [.4, -1, -.2]] }), at(.1, { ...bent, hands: low }),
    at(.45, { ...bent, hands: top, elbow: [[.4, 1, -.5], [.4, 1, -.5]] }), at(.55, { ...bent, hands: top })],
    props: [["flat", -.75, .25, TOP]], angle: 75, pitch: 10, duration: 3600 };
}

// Anti-gravity press: face down on a 30° incline, the bar curled in near the chest, then
// pressed out in front of the head with the arms level, and back.
function antiGravity() {
  const body = { hip: [.714, 0], tilt: -1.05, turn: 0, head: .35, feet: [.16, .087, -.6, .42], knee: [.1, -.3, 1], grip: "x" };
  const near = both(["s", .05, -.3, .18]), out = both(["s", .05, -.04, .62]), E = [[.4, -1, -.3], [.4, -1, -.3]];
  return { keys: [at(0, { ...body, hands: near, elbow: E }), at(.1, { ...body, hands: near, elbow: E }), at(.45, { ...body, hands: out, elbow: E }),
    at(.55, { ...body, hands: out, elbow: E }), at(.9, { ...body, hands: near, elbow: E })],
    props: [["pad", -.12, .62, 1]], angle: 70, pitch: 10, duration: 3600 };
}

export const BARBELL_BENCH = {
  bbLying: lying,
  bbDecline: decline,
  bbRows: rows,
  bbAntiGravity: antiGravity,
};
