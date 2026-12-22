// Strongman and heavy-implement moves (key fields are explained in sequences.js). A
// carried object's middle rides in the "ball" field; its shape comes from the "load" prop.
const { PI, cos, sin, atan2 } = Math;
const foot = (x, y, z, p = 0) => [x, y + .087 - .087 * cos(p) - .192 * sin(p), z - .192 + .192 * cos(p) - .087 * sin(p), p];
const FLAT = (x, z, y = .087) => [x, y, z, 0];
const at = (t, k) => ({ t, ...k });
const both = h => [h, h];
const hold = (a, b, extra) => ({ keys: [at(0, a), at(.1, a), at(.44, b), at(.54, b), at(.9, a)], duration: 4000, ...extra });
const there = (seq, T) => seq.map((k, i) => at(T[i], k)); // keys with their times

// Lifting a big object from the floor to the lap, up to the chest and onto a platform,
// then back down the same way. R its radius, w where the hands hold it from the middle.
function load(r) {
  const h = r.has, kind = h("stone") ? "stone" : h("trainer") ? "trainer" : h("keg") ? "keg" : "bag";
  const R = { stone: .22, trainer: .17, keg: .175, bag: .165 }[kind], w = { stone: .15, trainer: .2, keg: .222, bag: .25 }[kind];
  const wide = kind === "stone" || kind === "trainer", z0 = wide ? .13 : .36, X = wide ? .34 : .2;
  const S = { turn: 0, place: [0, 0], feet: FLAT(X, 0), knee: wide ? [.7, .5, 1] : [.3, .5, 1], grip: "x" };
  // Hands cup the underside, a little to the front.
  const k = (hip, tilt, head, y, z, elbow, up = .55) => ({ ...S, hip, tilt, head, ball: [0, y, z], hands: both(["w", w, y - R * .78, z + R * up]), elbow: both(elbow) });
  const floor = k([wide ? .52 : .56, wide ? -.3 : -.27], -1.22, .5, R, z0, [.7, -.3, -.5], .3);
  const knees = k([.68, -.3], -1.08, .4, .5, wide ? .24 : .34, [.8, -.2, -.4], .4);
  const lap = k([.5, -.3], -.42, .1, .5 + .09 + R, .2, [1, -.3, .2]);
  const chest = k([.87, -.03], .12, -.05, 1.2, .115 + R, [1, -.5, .2]);
  const platform = !h("trainer"), P = kind === "stone" ? .98 : .9;
  // A step forward carries it from the chest to the platform: left foot, then right.
  const STEP = .27, walk = (p, l, rt) => ({ ...k([.88, -.02], .08, 0, 1.2, .115 + R, [1, -.5, .2]), place: [0, p], feet: [[X, .087 + l[1], l[0] - p, l[1] * 2], [X, .087 + rt[1], rt[0] - p, rt[1] * 2]] });
  const s1 = walk(.09, [.15, .06], [0, 0]), s2 = walk(.18, [STEP, 0], [.12, .06]), near = b => ({ ...b, place: [0, STEP] });
  const over = k([.89, .03], -.08, .1, P + R + .1, .34 + R, [1, -.6, .1]), set = k([.86, .0], -.22, .2, P + R, .46 + R, [1, -.6, 0]);
  const seq = platform ? [floor, floor, knees, lap, lap, chest, s1, s2, near(over), near(set), near(set), near(over), s2, s1, chest, lap, lap, knees, floor] : [floor, floor, knees, lap, lap, chest, chest, lap, lap, knees, floor];
  const T = platform ? [0, .04, .11, .19, .23, .32, .37, .42, .47, .52, .57, .62, .67, .72, .77, .85, .89, .94, .99] : [0, .06, .18, .3, .37, .5, .6, .72, .78, .88, .97];
  return { keys: there(seq, T), props: [["load", kind, R], ...(platform ? [["stand", .46 + R + .02 + STEP, P]] : [])], angle: 75, pitch: 10, duration: platform ? 11000 : 7000, speed: 2 };
}

// Standing up with weight at the sides, from handles near the floor. "frame": inside a
// loaded frame. Otherwise the handles of a long lever with a car on it.
function sidePull(r) {
  const frame = r.has("frame"), Y = frame ? .235 : .38, X = .36;
  const S = { turn: 0, feet: FLAT(.17, 0), knee: [.25, .5, 1], elbow: both([.4, -1, -.3]), grip: "n" };
  const low = { ...S, hip: frame ? [.47, -.33] : [.54, -.33], tilt: frame ? -.82 : -.68, head: .4, hands: both(["w", X, Y, .05]) };
  const up = { ...S, legs: [.04, .05], tilt: -.02, head: 0, hands: both(["r", X, .965, .02]) };
  return hold(low, up, { props: [[frame ? "loadFrame" : "carLift", Y]], angle: 50, pitch: 10, duration: 4200 });
}

// Circus dumbbell: cleaned to one shoulder with both hands, then dipped and pressed with
// one arm. The other hand helps only below the shoulder.
function circusBell() {
  const S = { turn: 0, feet: FLAT(.25, 0), knee: [.35, .5, 1], grip: ["n", "n"] };
  const pair = (y, z, x = 0) => [["w", -x + .05, y, z], ["w", x + .05, y, z]], E = [[.6, -1, -.2], [.6, -1, -.2]];
  const floor = { ...S, hip: [.5, -.32], tilt: -1.0, head: .45, hands: pair(.15, .12), elbow: E };
  const hips = { ...S, hip: [.84, -.12], tilt: -.35, head: .2, hands: pair(.78, .26), elbow: E };
  const pull = { ...S, hip: [.9, 0], tilt: 0, head: 0, hands: pair(1.18, .32, .08), elbow: [[1, -.3, 0], [1, -.3, 0]], cross: [true, false] };
  const AWAY = ["s", .42, -.2, .12];
  const rack = { ...S, hip: [.87, -.02], tilt: .04, head: 0, hands: [["w", -.17, 1.55, .3], ["w", .29, 1.6, .07]], elbow: [[.4, -1, .4], [.6, -1, .5]], cross: [true, false] };
  const free = { ...rack, hands: [AWAY, ["w", .29, 1.6, .07]], elbow: [[.3, -1, -.3], [.6, -1, .5]], cross: false };
  const dip = { ...free, hip: [.77, -.05], hands: [AWAY, ["w", .29, 1.5, .07]] };
  const top = { ...free, hip: [.89, 0], tilt: 0, lean: .05, hands: [AWAY, ["o", .24, .63, 0]], elbow: [[.3, -1, -.3], [1, -.2, 0]] };
  return { keys: there([floor, floor, hips, pull, rack, free, dip, top, top, free, rack, pull, hips, floor], [0, .06, .16, .23, .31, .38, .43, .51, .59, .68, .75, .82, .89, .97]), props: [["bigBell"]], angle: 25, pitch: 8, duration: 8000, speed: 2.4 };
}

// Crucifix hold: arms straight out to the sides holding hammers, for time.
function crucifix() {
  const E = [.2, -.4, -1], S = { legs: [.03, .03], tilt: .02, turn: 0, head: 0, feet: FLAT(.18, 0), knee: [.2, .6, 1], elbow: both(E), grip: "n" };
  const k = (t, a) => at(t, { ...S, hands: both(["s", .63 * sin(a) + .02, -.63 * cos(a), .05]) });
  // Held level with a slight sag as the arms tire.
  return { keys: [k(0, .18), k(.05, .18), k(.13, .85), k(.22, 1.57), k(.45, 1.55), k(.6, 1.5), k(.68, 1.57), k(.8, 1.52), k(.9, .85), k(.98, .18)], props: [["hammers"]], angle: 10, pitch: 6, duration: 8000 };
}

// Log lift: the log rolls from the floor to the lap and up to the chest, then is pressed.
function logLift() {
  const S = { turn: 0, feet: FLAT(.2, 0), knee: [.3, .5, 1], grip: "n" }, X = .27;
  const k = (hip, tilt, head, y, z, elbow, extra = {}) => ({ ...S, hip, tilt, head, hands: both(["w", X, y, z]), elbow: both(elbow), ...extra });
  const floor = k([.52, -.31], -1.05, .5, .17, .33, [.6, -1, -.2]), knees = k([.72, -.27], -.95, .4, .55, .34, [.6, -.8, -.4]);
  const lap = k([.56, -.28], -.3, .05, .81, .2, [.8, -.3, -1]), rack = k([.86, -.03], .16, -.2, 1.31, .2, [.6, -1, .5]);
  const dip = k([.76, -.06], .1, -.15, 1.2, .2, [.6, -1, .5]), face = k([.89, 0], .1, -.25, 1.63, .27, [.7, -1, .4]), top = k([.9, 0], -.02, .05, 2.04, .03, [1, -.2, 0]);
  return { keys: there([floor, floor, knees, lap, lap, rack, dip, face, top, top, face, rack, lap, knees, floor], [0, .05, .13, .21, .26, .35, .41, .46, .53, .6, .67, .75, .84, .91, .98]), props: [["log"]], angle: 40, pitch: 8, duration: 9000, speed: 2.2 };
}

// Power stairs: a heavy weight with a handle, lifted between the legs from the floor
// onto a step, then set back down.
function stairs() {
  const S = { turn: 0, feet: FLAT(.33, 0), knee: [.6, .5, 1], elbow: both([.6, -1, -.1]), grip: "x" }, H = .47, STEP = .3;
  const k = (hip, tilt, head, y, z) => ({ ...S, hip, tilt, head, ball: [0, y, z], hands: both(["w", .07, y + H, z]) });
  const low = k([.6, -.26], -.72, .3, .0, .2), up = k([.87, -.1], -.18, .1, STEP + .07, .22), swing = k([.85, -.14], -.32, .15, STEP + .06, .5), set = k([.76, -.2], -.6, .25, STEP, .56);
  return { keys: there([low, low, up, swing, set, set, swing, up, low], [0, .08, .27, .37, .46, .56, .65, .75, .94]), props: [["load", "tower", .16], ["block", 0, .67, STEP, 1.1, .5], ["block", 0, 1.17, STEP * 2, 1.1, .5]], angle: 55, pitch: 10, duration: 5600 };
}

// Tire flip. The tire turns over its far edge; "ball" carries its angle and the spot of
// that edge. The floor slides back at a steady pace so each flip joins the next.
function tireFlip() {
  const D = 1.1, FAR = 1.5; // tire width across, far edge at the start
  const k = (t, z, l, rt, b, angle) => { const w = D * t, F = (f) => [f[3] ?? .2, .087 + (f[1] || 0), f[0] - z, f[2] || 0]; return at(t, { turn: 0, knee: [.3, .4, 1], grip: "x", ...b, place: [0, z - w], feet: [F(l), F(rt)], ball: [angle, 0, FAR - z] }); };
  // The lifted edge, and a point on the tire's underside d from the far edge, relative to the body's spot z.
  const edge = (a, z, d = D) => ["w", .22, d * sin(a) + .02, FAR - d * cos(a) - z - .015];
  const E = both([.6, -.8, -.4]), PUSH = both([.8, -1, 0]);
  const low = z => ({ hip: [.5, -.36], tilt: -1.12, head: .5, hands: both(edge(.03, z)), elbow: E });
  const walk = (z, legsY = .9) => ({ hip: [legsY, 0], tilt: -.08, head: .1, hands: both(["s", .06, -.52, .16]), elbow: both([.3, -1, -.3]) });
  return {
    keys: [k(0, 0, [0], [0], low(0), 0), k(.06, 0, [0], [0], low(0), 0),
      k(.17, .06, [0], [0], { hip: [.74, -.24], tilt: -.85, head: .4, hands: both(edge(.42, .06)), elbow: E }, .42),
      k(.25, .22, [0, 0, .3], [.36, .02], { hip: [.82, -.1], tilt: -.5, head: .25, hands: both(edge(.78, .22)), elbow: both([1, -.4, -.6]) }, .78),
      k(.32, .42, [.16, .06, .3], [.42], { hip: [.82, -.05], tilt: -.42, head: .2, hands: both(edge(1.05, .42, .98)), elbow: PUSH }, 1.05),
      k(.39, .66, [.74, .02], [.42, 0, .5], { hip: [.85, -.02], tilt: -.45, head: .2, hands: both(edge(1.38, .66, 1.12)), elbow: PUSH }, 1.38),
      k(.45, .82, [.74, 0, .2], [.7, .06, .4], { hip: [.86, 0], tilt: -.4, head: .2, hands: both(edge(1.7, .82, 1.15)), elbow: PUSH }, 1.72),
      k(.52, .9, [.84, .03, .2], [.95], { hip: [.88, 0], tilt: -.2, head: .2, hands: both(["s", .05, -.25, .42]), elbow: PUSH }, 2.45),
      k(.58, .94, [.95], [.95], walk(0), PI), k(.68, .98, [.97, .02], [.97], walk(0), PI), k(.78, 1.04, [1.1, 0], [1.0, .05], walk(0), PI), k(.86, 1.1, [1.1], [1.1], { hip: [.8, -.12], tilt: -.5, head: .3, hands: both(["s", .05, -.55, .25]), elbow: E }, PI),
      k(.985, 1.1, [1.1], [1.1], low(1.1), PI)],
    props: [["tire", D], ["track", D]], angle: 65, pitch: 12, duration: 9000, speed: 9,
  };
}

// Sledgehammer: from the tire, up past the right shoulder and down again. "ball" holds
// the hammer's head; the right hand slides along the handle toward it on the way up.
function hammer() {
  const S = { turn: 0, feet: [FLAT(.2, .14), FLAT(.24, -.14)], knee: [.25, .5, 1], grip: "z" }, L = .82;
  // l the left hand at the end of the handle, d the handle's direction, s where the right hand holds.
  const k = (body, l, d, s, elbow, extra = {}) => { const n = Math.hypot(...d), u = d.map(x => x / n), p = a => l.map((x, i) => x + u[i] * a), q = p(s), e = p(L); return { ...S, ...body, hands: [["w", -l[0], l[1], l[2]], ["w", ...q]], ball: e, elbow, cross: true, ...extra }; };
  const E = [[.7, -1, 0], [.7, -1, 0]];
  const hit = k({ hip: [.76, -.12], tilt: -.72, head: .3 }, [0, .68, .42], [0, -.32, .62], .13, E);
  const lift = k({ hip: [.87, -.04], tilt: -.2, head: .1, turn: -.15 }, [-.02, .85, .38], [.35, .35, .3], .45, E);
  const side = k({ hip: [.89, 0], tilt: 0, turn: -.3 }, [.1, 1.05, .34], [.4, .8, -.1], .48, [[.7, -1, .2], [1, -.6, -.3]]);
  const high = k({ hip: [.9, 0], tilt: .06, turn: -.1 }, [.04, 1.75, .24], [.12, .6, -.6], .16, [[1, -.4, .3], [1, -.4, .3]]);
  const over = k({ hip: [.9, .02], tilt: -.08, turn: 0 }, [0, 1.8, .4], [0, .85, .3], .12, [[1, -.5, .3], [1, -.5, .3]]);
  const down = k({ hip: [.85, -.04], tilt: -.35, head: .15 }, [0, 1.3, .6], [0, .1, .8], .12, E);
  return { keys: there([hit, hit, lift, side, high, over, down], [0, .1, .32, .48, .64, .74, .84]), props: [["floorTire", 1.12, .27], ["sledgehammer"]], angle: 50, pitch: 10, duration: 2800, speed: 4.5 };
}

// Battling ropes: one arm whips up as the other whips down, waves running to the anchor.
function ropes() {
  const S = { legs: [.32, .62], tilt: -.38, turn: 0, head: .2, feet: FLAT(.24, 0), knee: [.35, .5, 1], elbow: both([.5, -1, -.4]), grip: "n" };
  const up = ["s", .02, -.12, .46], low = ["s", .05, -.56, .22], mid = ["s", .03, -.36, .42];
  const k = (t, a, b, turn) => at(t, { ...S, hands: [a, b], turn });
  return { keys: [k(0, up, low, -.06), k(.25, mid, mid, 0), k(.5, low, up, .06), k(.75, mid, mid, 0)], props: [["battleRopes", 2.6]], angle: 40, pitch: 14, duration: 620, speed: 5 };
}

// Heavy bag thrust: one hand on a hanging bag, a hard push from the hips; the bag swings
// out and is caught. "ball" holds the bag's swing.
function bag() {
  const S = { feet: [FLAT(.16, .28), [.18, .087, -.3, .35]], knee: [.2, .5, 1], grip: "z", head: 0 };
  const hang = a => ["w", .06, 1.28 + .08 * a, .5 + 1.1 * sin(a) - .035];
  const GUARD = ["b", -.12, .2, .12], E = [[.6, -1, .2], [.6, -1, -.2]];
  const k = (t, b, a, touch = true) => at(t, { ...S, ...b, hands: [GUARD, touch ? hang(a) : ["s", -.1, -.12, .5]], elbow: E, ball: [a, 0, 0] });
  const ready = { hip: [.83, -.08], tilt: -.05, turn: -.22 }, coil = { hip: [.8, -.12], tilt: -.05, turn: -.26 }, push = { hip: [.86, .06], tilt: -.18, turn: .22 };
  return { keys: [k(0, ready, 0), k(.1, ready, 0), k(.2, coil, -.03), k(.31, push, .24), k(.44, { ...push, tilt: -.14, turn: .15 }, .5, false), k(.6, ready, .3, false), k(.72, ready, .06), k(.8, coil, -.05), k(.9, ready, 0)], props: [["heavyBag", .5, 2.5, .17]], angle: 60, pitch: 8, duration: 3400, speed: 3 };
}

export const STRONGMAN = { smLoad: load, smSidePull: sidePull, smCircusBell: circusBell, smCrucifix: crucifix, smLog: logLift, smStairs: stairs, smTire: tireFlip, smHammer: hammer, smRopes: ropes, smBag: bag };
