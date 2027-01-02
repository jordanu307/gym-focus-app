// Bench-supported families (see sequences.js for the key fields). The bench is
// drawn from the first key's body: a pad along the torso on the chest side
// (face down) or back side (lying back), with posts between the legs.
// Setups: "facedown" (the default) face down on a 30° incline, "shallow" on a 15° incline, "flat"
// face down along a flat bench, "tall" on a tall flat bench with the chest over
// the end, "lean" lying back on a 45° incline, "head" standing bent over with
// the forehead resting on an incline bench.
// "one" works one arm; the other hangs.
const { sin, cos, PI } = Math;
const ARM = .62; // slightly bent working arm, shoulder to hand

function setup(r) {
  const h = r.has;
  if (h("shallow")) return { body: { hip: [.62, 0], tilt: -1.31, head: .5, feet: [.17, .087, -.72, .5], knee: [.1, -.2, 1] }, props: [["pad", -.12, .62, 1]] };
  // Face down on a flat bench high enough for hanging dumbbells to clear the floor.
  if (h("flat")) return { body: { hip: [.74, 0], tilt: -PI / 2, head: .55, feet: [.1, .58, -1.13, 1.49], knee: [.1, -1, 0] }, props: [["flat", -1.05, .34, .63]] };
  if (h("tall")) return { body: { hip: [.9, -.3], tilt: -PI / 2, head: .55, feet: [.1, .76, -1.43, 1.49], knee: [.1, -1, 0] }, props: [["flat", -1.35, .06, .79]] };
  if (h("lean")) return { body: { hip: [.55, 0], tilt: .75, head: -.3, feet: [.19, .087, .52, 0], knee: [.15, .62, 1] }, props: [["pad", -.1, .62, -1], ["seat", .45, .08]] };
  // Bent over with the forehead on the top end of an incline bench placed in front.
  if (h("head")) return { body: { legs: [.12, .9], tilt: -1.45, head: .1, feet: [.16, .087, 0, 0] }, props: [["incline", .79, .52, .8, .75]] };
  return { body: { hip: [.714, 0], tilt: -1.05, head: .35, feet: [.16, .087, -.6, .42], knee: [.1, -.3, 1] }, props: [["pad", -.12, .62, 1]] };
}
// Hands relative to their own shoulder (world axes): hanging, or swung through an
// angle in the plane given by the action.
const hangAt = (x = .02) => ["s", x, -.64, .02];
const swing = (a, plane) => plane === "side" ? ["s", .642 * sin(a), -.642 * cos(a), 0]
  : plane === "front" ? ["s", .02, -ARM * cos(a), ARM * sin(a)]
  : ["s", .02, -ARM * cos(a), -ARM * sin(a)];
// Curl with the upper arm hanging still: the hand turns about a fixed elbow.
const curlAt = a => ["s", .02, -.314 - .346 * cos(a), .346 * sin(a)];

function work(r, action, x) {
  const h = r.has, { body, props } = setup(r);
  const pair = (rest, active) => h("one") ? [rest, active] : [active, active];
  const rest = hangAt();
  let keys;
  if (action === "row") {
    // Row from hanging arms to the hands beside the lower ribs, elbows up.
    // A barbell stops under the pad; dumbbells finish beside the ribs.
    const top = r.gear === "Barbell" ? ["b", -.1, .31, x] : ["b", -.24, .06, x + .03];
    const low = hangAt(x - .2);
    keys = [{ t: 0, hands: pair(rest, low), elbow: [.4, -1, -.2] }, { t: .1, hands: pair(rest, low) },
      { t: .45, hands: pair(rest, top), elbow: [.4, 1, -.5] }, { t: .55, hands: pair(rest, top) }];
  } else if (action === "curl") {
    keys = [0, .7, 1.4, 2.15, 2.15, 1.4, .7].map((a, i) => ({ t: [0, .14, .28, .42, .52, .68, .84][i], hands: pair(rest, curlAt(a + .1)), elbow: [.1, 0, -1], grip: "u" }));
  } else if (action === "rear" || action === "front") {
    const plane = action === "rear" ? "side" : "front";
    // Lying back, a front raise starts along the thighs and ends just above the shoulders.
    const top = action === "rear" ? 1.45 : h("lean") ? 2.45 : 1.55;
    const from = h("lean") ? .95 : .05;
    keys = [{ t: 0, hands: pair(rest, swing(from, plane)), elbow: action === "rear" ? [.3, 1, -.2] : [.6, 0, -1] }, { t: .08, hands: pair(rest, swing(from, plane)) },
      { t: .25, hands: pair(rest, swing(from + (top - from) * .5, plane)) }, { t: .42, hands: pair(rest, swing(top, plane)) },
      { t: .52, hands: pair(rest, swing(top, plane)) }, { t: .75, hands: pair(rest, swing(from + (top - from) * .5, plane)) }];
  } else if (action === "shrug") {
    keys = [{ t: 0, hands: both(hangAt(.03)), scap: [0, 0], grip: "n" }, { t: .12, scap: [0, 0] },
      { t: .45, hands: both(["s", .03, -.62, -.0]), scap: [.0, -.055] }, { t: .58, scap: [0, -.055] }];
  } else if (action === "protract") {
    // Arms straight up over the shoulders; the shoulder blades lift the weight.
    const up = ["s", x - .206, .64, 0];
    const raised = ["s", x - .206, .64 + .045, .03];
    keys = [{ t: 0, hands: both(up), scap: [0, 0], elbow: [1, -.3, 0] }, { t: .12, scap: [0, 0] },
      { t: .45, hands: both(raised), scap: [0, .06] }, { t: .58, scap: [0, .06] }];
  }
  const grip = action === "curl" ? "u" : r.gear === "Dumbbell" && action !== "front" ? "n" : "x";
  return { keys: keys.map((k, i) => ({ ...body, ...(i ? {} : { grip }), ...k })), props, angle: 60, pitch: 10, duration: 3600 };
}
const both = h => [h, h];

export const BENCHES = {
  benchRow: r => work(r, "row", r.gear === "Barbell" ? .28 : .22),
  benchCurl: r => work(r, "curl", .2),
  benchRear: r => work(r, "rear", .22),
  benchFront: r => work(r, "front", r.gear === "Barbell" ? .24 : .22),
  benchShrug: r => work(r, "shrug", .22),
  benchProtract: r => work(r, "protract", r.gear === "Dumbbell" ? .2 : .26),
};
