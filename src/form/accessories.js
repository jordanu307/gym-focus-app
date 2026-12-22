// The last of the imported list (key fields are explained in sequences.js): Smith machine
// moves, neck work, chains, plyometric push-ups, standing sled pulls and odds and ends.
import { DECLINE, HOOKED } from "./bodyweightMore.js";
const { PI, cos, sin, asin } = Math;
const foot = (x, y, z, p = 0) => [x, y + .087 - .087 * cos(p) - .192 * sin(p), z - .192 + .192 * cos(p) - .087 * sin(p), p];
const FLAT = (x, z, y = .087) => [x, y, z, 0];
const at = (t, k) => ({ t, ...k });
const both = h => [h, h];
const hold = (a, b, extra) => ({ keys: [at(0, a), at(.1, a), at(.44, b), at(.54, b), at(.9, a)], duration: 3800, ...extra });
const there = (seq, T) => seq.map((k, i) => at(T[i], k));
const HIP = ["h", .2, .13, .02], E_HIP = [1, 0, -.6];
const BACK = both(["b", .04, -.09, .38]), E_BACK = both([.4, -1, -.4]);
const barZ = (hipZ, tilt) => hipZ + .585 * sin(-tilt) - .09 * cos(tilt); // bar on the upper back
const LIE = { hip: [.535, .142], tilt: PI / 2, turn: 0, head: .1, feet: FLAT(.22, .62), knee: [.2, .6, 1] };
const BENCH = ["flat", -1.0, .42, .45];

// Smith machine: the bar only moves up and down. With "barSpot" its place is the "ball"
// field, for moves where the hands aren't both on it.
function smith(r) {
  const h = r.has;
  if (h("clean")) {
    const Z = .17, S = { turn: 0, feet: FLAT(.17, 0), knee: [.2, .5, 1], grip: "x", scap: [0, 0] }, g = (y, x = .29) => both(["w", x, y, Z]);
    const hang = { ...S, hip: [.8, -.29], tilt: -.98, head: .35, hands: g(.6), elbow: both([.6, -1, -.2]) };
    const thighs = { ...hang, hip: [.88, -.14], tilt: -.5, head: .15, hands: g(.8) };
    const tall = { ...S, legs: [0, .02], tilt: 0, head: 0, feet: [.17, .087, 0, .55], hands: g(1.04), elbow: both([1, -.4, -.4]), scap: [.05, 0] };
    const pull = { ...tall, legs: undefined, hip: [.93, -.02], hands: g(1.16, .27), elbow: both([1, .5, -.2]) };
    const caught = { ...S, hip: [.72, -.09], tilt: -.18, head: 0, hands: g(1.285, .27), elbow: both([.5, -.5, 1]) };
    const up = { ...caught, hip: [.9, .0], tilt: -.02, hands: g(1.475, .27) };
    const down = { ...S, hip: [.9, -.03], tilt: -.05, head: 0, hands: g(.9), elbow: both([.6, -1, -.3]) };
    return { keys: there([hang, hang, thighs, tall, pull, caught, caught, up, up, { ...pull, scap: [0, 0], feet: FLAT(.17, 0) }, down], [0, .1, .18, .25, .31, .39, .44, .56, .66, .76, .86]), angle: 40, pitch: 8, duration: 4800, speed: 3 };
  }
  if (h("feetUp") || h("footPress")) {
    // On the back with the soles under the bar.
    const press = h("footPress"), Y = press ? .13 : .555;
    const S = { turn: 0, head: 0, knee: [.12, .3, -1], grip: "n", elbow: both([1, -.2, -.2]) };
    const k = (e, len, hands) => { const hip = [Y + .545 * sin(e), -.545 + .545 * cos(e)], a = hip[0] + len; return { ...S, hip, tilt: PI / 2 + e, head: -e * .7, feet: foot(.11, a, .02, -PI + .02), hands: both(hands), ball: [0, a + .115, -.04] }; };
    if (press) return hold(k(.2, .4, ["w", .42, .05, -.15]), k(.04, .8, ["w", .42, .05, -.15]), { angle: 65, pitch: 10 });
    return hold(k(0, .8, ["w", .19, .47, -.3]), k(.32, .8, ["w", .19, .47, -.3]), { props: [["flat", -.95, .16, .45]], angle: 65, pitch: 10 });
  }
  if (h("oneHand")) {
    const S = { legs: [.03, .04], tilt: -.02, turn: 0, head: 0, feet: FLAT(.17, 0), knee: [.14, .6, 1], grip: ["n", "x"] };
    const k = (y, e) => ({ ...S, hands: [HIP, ["w", .34, y, .2]], elbow: [E_HIP, e], ball: [0, y, .2] });
    return { keys: [at(0, k(.82, [1, -.2, -.3])), at(.1, k(.82, [1, -.2, -.3])), at(.27, k(1.04, [1, .4, -.2])), at(.44, k(1.28, [1, .8, 0])), at(.53, k(1.28, [1, .8, 0])), at(.72, k(1.04, [1, .4, -.2])), at(.9, k(.82, [1, -.2, -.3]))], angle: 20, pitch: 8, duration: 3600 };
  }
  if (h("pistol")) {
    const S = { turn: 0, hands: BACK, elbow: E_BACK, grip: "x", knee: [.12, .5, 1] }, B = -.11, z = tilt => B - (barZ(0, tilt));
    const k = (y, tilt, free, heel) => ({ ...S, hip: [y, z(tilt)], tilt, head: -tilt * .4, feet: [foot(.1, ...free, -.35), [.07, .087, .06, heel]] });
    return hold(k(.91, -.04, [.42, .52]), k(.42, -.5, [.4, .5], 0), { angle: 65, pitch: 8, duration: 4400 });
  }
  // Reverse calf raises: heels on a block, toes past its edge, the toes lifting.
  const Bk = .1, S = { legs: [.03, .05], tilt: -.02, turn: 0, head: 0, knee: [.14, .6, 1], hands: BACK, elbow: E_BACK, grip: "x" };
  return hold({ ...S, feet: foot(.14, .09 + Bk, 0, .2) }, { ...S, feet: foot(.14, .1 + Bk, 0, -.42) }, { props: [["block", 0, -.09, Bk, .5, .24]], angle: 70, pitch: 6, duration: 2800 });
}

// Neck work on a bench end. "faceDown": a plate held behind the head. "harness": seated,
// leaning forward, a weight hanging from the head. Otherwise face up, plate on the forehead.
function neck(r) {
  const h = r.has;
  if (h("harness")) {
    const S = { hip: [.55, -.06], tilt: -1.2, turn: 0, feet: FLAT(.33, .36), knee: [.4, .6, 1], hands: both(["w", .3, .6, .28]), elbow: both([1, .2, -.2]), grip: "x" };
    return hold({ ...S, head: -.55 }, { ...S, head: .4 }, { props: [["flat", -.75, .1, .45], ["headWeight"]], angle: 70, pitch: 8, duration: 3600 });
  }
  const down = h("faceDown"), Y = .555, Z = .545;
  // Where the plate sits as the head tips by a (positive: chin toward the chest).
  const k = head => {
    const a = -head, U = down ? [0, 1] : [0, -1], F = down ? [-1, 0] : [1, 0]; // [y, z]
    const hU = [U[0] * cos(a) + F[0] * sin(a), U[1] * cos(a) + F[1] * sin(a)], hF = [F[0] * cos(a) - U[0] * sin(a), F[1] * cos(a) - U[1] * sin(a)];
    const s = down ? -.135 : .135, z0 = down ? Z : -Z, c = [Y + U[0] * .012 + hU[0] * .24 + hF[0] * s, z0 + U[1] * .012 + hU[1] * .24 + hF[1] * s];
    return { hip: [Y, 0], tilt: down ? -PI / 2 : PI / 2, turn: 0, head, hands: both(["w", .135, ...c]), elbow: both([1, down ? .2 : .1, down ? -.6 : .6]), grip: "n",
      feet: down ? foot(.1, .54, -.86, 2.85) : FLAT(.22, .5), knee: down ? [.05, -1, 0] : [.2, .6, 1] };
  };
  return down ? hold(k(-.6), k(.4), { props: [["flat", -1.0, .47, .45], ["headPlate", -1]], angle: 70, pitch: 10, duration: 3600 })
    : hold(k(.55), k(-.55), { props: [["flat", -.47, .16, .45], ["headPlate", 1]], angle: 70, pitch: 10, duration: 3600 });
}

// Lying on a bench with a handle in each hand and chains hanging from them to the floor.
// "extend": only the forearms move. Otherwise a press.
function chains(r) {
  if (r.has("extend")) {
    const k = (t, a) => at(t, { ...LIE, hands: both(["s", -.04, .312 + .34 * cos(a), -.34 * sin(a) - .02]), elbow: both([.1, .2, 1]), grip: "x" });
    return { keys: [k(0, 1.85), k(.1, 1.85), k(.27, .95), k(.44, .08), k(.54, .08), k(.73, .95), k(.9, 1.85)], props: [BENCH, ["handChains"]], angle: 60, pitch: 14, duration: 3800 };
  }
  const S = { ...LIE, elbow: both([1, -1, .2]), grip: "x" };
  return hold({ ...S, hands: both(["s", .02, .635, .02]) }, { ...S, hands: both(["s", .24, .15, .06]) }, { props: [BENCH, ["handChains"]], angle: 35, pitch: 16 });
}

// Explosive push-ups. "drop": from two boxes to the floor between them and back up onto
// the boxes. Otherwise the feet are on a box and the hands spring up onto low steps.
function plyo(r) {
  const drop = r.has("drop"), B = drop ? .22 : .12, A = drop ? [.21, -.9] : [.5, -.86], X = .43;
  const k = (Sy, x, y, elbow = [.5, .2, -1]) => { const e = asin((Sy - A[0]) / 1.41); return { hip: [A[0] + .865 * sin(e), A[1] + .865 * cos(e)], tilt: e - PI / 2, turn: 0, head: .3, feet: foot(.12, A[0], A[1], drop ? 1.12 : 1.25), knee: [.1, -1, .3], hands: both(["w", x, y, .4]), elbow: both(elbow), grip: "x" }; };
  const F = .05, onBox = k(B + .62, X, B + F), sag = k(B + .5, X, B + F, [.8, .2, -.7]), off = k(B + .6, .34, B + .13), touch = k(.58, .23, F), low = k(.3, .23, F, [.8, .2, -.7]), push = k(.69, .23, F), fly = k(B + .66, .35, B + .14);
  const T = [0, .1, .2, .27, .34, .46, .56, .62, .7, .8, .92];
  return { keys: there([onBox, onBox, sag, off, touch, low, push, fly, sag, onBox, onBox], T), props: [["block", X + .02, .4, B, .3, .36], ["block", -X - .02, .4, B, .3, .36], ...(drop ? [] : [["block", 0, -1.0, .3, .5, .4]])], angle: 35, pitch: 12, duration: 4200, speed: 3.4 };
}

// Standing sled pulls, the sled sliding with each rep. "triceps": facing away, forearms
// extending overhead. "row" and "fly": facing it; small steps back take up the slack.
function sledPull(r) {
  const h = r.has;
  if (h("triceps")) {
    const S = { hip: [.86, -.02], tilt: -.2, turn: 0, head: .1, feet: [FLAT(.13, .26), [.13, .087, -.36, .4]], knee: [.14, .5, 1], grip: "z" };
    const bent = { ...S, hands: both(["o", .05, .16, -.17]), elbow: both([.15, .8, 1]), ball: [0, 0, 0] }, up = { ...S, hands: both(["o", .05, .6, .16]), elbow: both([.3, .1, 1]), ball: [0, 0, .32] };
    return hold(bent, up, { props: [["sled", -2.2, "hands", "moves"]], angle: 70, pitch: 8 });
  }
  const fly = h("fly"), M = fly ? .3 : .42, z = -.05;
  const S = { hip: [.82, -.12], tilt: -.12, turn: 0, head: 0, knee: [.2, .5, 1], grip: fly ? "z" : "n" };
  const L = (up, d = 0) => [.17, .087 + up, z + d, up * 2];
  const reach = both(fly ? ["w", .1, 1.0, .53] : ["w", .16, 1.05, .52]), E = fly ? [.6, -1, 0] : [.3, -1, -.2];
  const start = { ...S, hands: reach, elbow: both(E), feet: L(0), ball: [0, 0, 0] };
  const mid = fly ? { ...start, hands: both(["s", .44, -.12, .42]), ball: [0, 0, -M * .5] } : null;
  const end = { ...start, tilt: .02, hands: fly ? both(["s", .6, .05, .08]) : both(["b", -.32, .06, .24]), elbow: both(fly ? [.5, -.8, -.4] : [.3, -.4, -1]), ball: [0, 0, -M] };
  // Stepping back two short steps while the arms reach out again.
  const a = { ...start, hands: both(fly ? ["s", .46, -.1, .4] : ["b", -.26, .34, .2]), ball: [0, 0, -M * .72], feet: [L(.05, 0), L(0, .06)] }, b = { ...start, ball: [0, 0, -M * .3], feet: [L(0, -.04), L(.05, 0)] };
  return { keys: fly ? there([start, start, mid, end, end, a, b, start], [0, .1, .26, .42, .52, .66, .8, .93]) : there([start, start, end, end, a, b, start], [0, .1, .4, .5, .65, .8, .93]), props: [["sled", 2.3, "hands", "moves"]], angle: 50, pitch: 8, duration: 4400 };
}

// Floor and decline work. "plateUp": sit-up pressing a plate overhead. "bandUp": decline
// sit-up against bands held at the shoulders. "slides": on the back, heels sliding in one
// at a time. "partner": face down, a partner's hand resisting a leg curl.
function floor(r) {
  const h = r.has;
  if (h("plateUp")) {
    const S = { turn: 0, feet: FLAT(.14, .4), knee: [.12, 1, .4], grip: "n" }, X = .17;
    const k = (hip, tilt, head, hands, elbow) => ({ ...S, hip, tilt, head, hands: both(hands), elbow: both(elbow) });
    const flat = k([.13, 0], PI / 2 - .02, -.1, ["b", -.1, .2, X], [1, -.5, -.3]), mid = k([.13, 0], .85, -.3, ["b", .08, .33, X], [1, -.8, 0]), up = k([.14, .02], .04, 0, ["o", X, .59, .06], [1, -.3, .2]);
    return { keys: there([flat, flat, mid, up, up, mid, flat], [0, .1, .28, .46, .55, .75, .93]), props: [["footRoll", .42]], angle: 65, pitch: 10, duration: 4400 };
  }
  if (h("bandUp")) {
    const S = { ...HOOKED, hands: both(["b", .0, .15, .2]), elbow: both([.6, -1, .3]), grip: "x" };
    return hold(S, { ...S, tilt: .12, head: -.1 }, { props: [DECLINE, ["shoulderBands", .22, .24, -.95]], angle: 70, pitch: 10, duration: 4200 });
  }
  if (h("slides")) {
    const leg = u => foot(.1, .104 + .06 * u * (1 - u) + .012 * u, .845 - .47 * u, -1.35 + .95 * u), S = { hip: [.13, 0], tilt: PI / 2, turn: 0, head: -.05, knee: [.08, 1, .1], hands: both(["w", .4, .05, -.1]), elbow: both([1, -.1, -.3]), grip: "x" };
    const k = (t, l, rt) => at(t, { ...S, feet: [leg(l), leg(rt)] });
    return { keys: [k(0, 0, 0), k(.05, 0, 0), k(.13, 0, .5), k(.22, 0, 1), k(.28, 0, 1), k(.37, 0, .5), k(.46, 0, 0), k(.55, 0, 0), k(.63, .5, 0), k(.72, 1, 0), k(.78, 1, 0), k(.87, .5, 0), k(.96, 0, 0)], props: [["heelTowels"]], angle: 60, pitch: 14, duration: 6400 };
  }
  const K = [.1, -.435], leg = b => foot(.1, K[0] + .43 * sin(b), K[1] - .43 * cos(b), 2.85 + .35 * b / 1.7);
  const k = (t, b) => at(t, { hip: [.13, 0], tilt: -PI / 2, turn: 0, head: .15, feet: [leg(0), leg(b)], knee: [.02, -1, .1], hands: both(["w", .1, .06, .72]), elbow: both([1, 0, .2]), grip: "x" });
  return { keys: [k(0, 0), k(.1, 0), k(.22, .55), k(.33, 1.1), k(.45, 1.65), k(.54, 1.65), k(.67, 1.1), k(.8, .55), k(.92, 0)], props: [["partnerHand"]], angle: 65, pitch: 14, duration: 4400 };
}

// Standing odds and ends. "wobble": balancing on a board over a roller. "donkey": bent over
// under a weighted pad, rising onto the toes. "tallBox": stepping up onto a high box on one
// leg, a band for balance. "belt": deep squat on two benches, weight hanging from a belt.
// Otherwise a wrist roller winding up a weight.
function standing(r) {
  const h = r.has;
  if (h("wobble")) {
    const T = .155, k = (t, a) => { const y = s => .087 + T + s * .2 * sin(a); return at(t, { hip: [1.03, -.04, -.12 * a], tilt: -.1, turn: 0, lean: .7 * a, head: 0, footRoll: a, feet: [[.2, y(-1), 0, 0], [.2, y(1), 0, 0]], knee: [.25, .6, 1], hands: [["s", .5, -.12 + a, .12], ["s", .5, -.12 - a, .12]], elbow: both([.2, -1, -.5]), grip: "x", ball: [a, 0, 0] }); };
    return { keys: [k(0, .13), k(.22, -.07), k(.42, .04), k(.6, -.14), k(.8, .08)], props: [["balanceBoard", T]], angle: 10, pitch: 10, duration: 5200 };
  }
  if (h("donkey")) {
    const B = .12, S = { legs: [.03, .02], tilt: -1.42, turn: 0, head: .45, knee: [.14, .5, 1], hands: both(["w", .22, .82, .66]), elbow: both([1, -.6, .2]), grip: "n" };
    return hold({ ...S, feet: [.14, .087 + B, 0, -.28] }, { ...S, feet: [.14, .087 + B, 0, .6] }, { props: [["donkey", B]], angle: 70, pitch: 8, duration: 3000 });
  }
  if (h("tallBox")) {
    const B = .5, Z = .42, S = { turn: 0, knee: [.13, .5, 1], elbow: both([.6, -1, .1]), grip: "z" };
    // Feet are given in the room; the body's spot moves forward over the box.
    const k = (place, hip, tilt, l, hands) => ({ ...S, hip, tilt, head: -tilt * .3, place: [0, place], feet: [[.17, .087 + l[0], l[1] - place, l[2] || 0], [.12, .087 + B, Z - place, 0]], hands: both(["w", .03, hands, Z + .36 - place]) });
    const low = k(.05, [.9, -.04], -.2, [0, -.05, .1], 1.42), push = k(.2, [.99, .02], -.4, [.02, -.05, .6], 1.6), up = k(Z, [B + .92, -.02], -.02, [B - .12, Z - .1, .5], 1.92);
    return { keys: there([low, low, push, up, up, push, low], [0, .08, .2, .44, .54, .8, .95]), props: [["block", .16, Z, B, .3, .5], ["hangBand", 2.75, Z + .36]], angle: 65, pitch: 8, duration: 4800 };
  }
  if (h("belt")) {
    const B = .42, X = .34, S = { turn: 0, feet: FLAT(X, 0, .087 + B), knee: [.6, .5, 1], hands: both(["s", -.04, -.02, .6]), elbow: both([.5, -1, 0]), grip: "x" };
    return hold({ ...S, hip: [B + .87, -.02], tilt: -.05, head: 0 }, { ...S, hip: [B + .42, -.24], tilt: -.42, head: .2 }, { props: [["block", X + .02, 0, B, .3, 1.0], ["block", -X - .02, 0, B, .3, 1.0], ["dipBelt", .46]], angle: 35, pitch: 10, duration: 4200 });
  }
  const N = 10, keys = [], S = { legs: [.03, .04], tilt: .04, turn: 0, head: 0, feet: FLAT(.17, 0), knee: [.14, .6, 1], elbow: both([.7, -1, 0]), grip: "x" };
  // The hands turn the bar one after the other, winding the weight up and then letting it down.
  for (let i = 0; i < N; i++) { const s = i % 2 ? 1 : -1, up = Math.min(i, N - i) / (N / 2); keys.push(at(i / N, { ...S, hands: [["s", -.08, -.03 + .022 * s, .615], ["s", -.08, -.03 - .022 * s, .615]], ball: [0, .32 + .72 * up, 0] })); }
  return { keys, props: [["wristRoller"]], angle: 45, pitch: 8, duration: 8000 };
}

export const ACCESSORIES = { acSmith: smith, acNeck: neck, acChains: chains, acPlyo: plyo, acSledPull: sledPull, acFloor: floor, acStanding: standing };
