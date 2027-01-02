// Lunges. A planted foot stays where it is on the floor and the hips travel over it, the way a person really lunges:
// both knees end near a right angle, the front shin upright, the back knee just off the floor under the hip, and the
// back foot up on its toes. Each side takes a turn.
import { lengths } from "./poses.js";

const { PI, sin, cos, sqrt, min, max } = Math;
const ease = (x) => { const t = max(0, min(1, x)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
const AHEAD = .37, BEHIND = .42, TOES = 1;      // front ankle ahead of the hips, back ankle behind them, and how far the heel lifts
const STAND = .945, LOW = .552, LEG = lengths.thigh + lengths.shin; // hip height standing and at the bottom, the longest a leg gets
// A foot turned up on its toes by p: the ball stays where it is, so the ankle goes up and a little forward.
const up = (p) => ({ y: .087 * cos(p) + .196 * sin(p), z: .192 - .192 * cos(p) + .087 * sin(p) });
const flat = (z, lift = 0, p = 0) => ({ y: .087 * cos(p) + (p < 0 ? -.076 : .196) * sin(p) + lift, z, p });
const toes = (z, p) => { const u = up(p); return { y: u.y, z: z + u.z, p }; };
const STEP = AHEAD + BEHIND + up(TOES).z;       // heel to heel, from one lunge to the next
// How high the hips can be with this foot on the ground.
const reach = (foot, z) => foot.y + sqrt(max(0, (LEG - .006) ** 2 - (foot.z - z) ** 2 - .0012));

// A foot in the air never goes further than the leg is long.
const held = (foot, y, z) => { const far = sqrt(max(0, (LEG - .012) ** 2 - (foot.y - y) ** 2 - .0012)); return { ...foot, z: max(z - far, min(z + far, foot.z)) }; };

// Returns where the hips are, how far the torso leans, and both feet: [right, left].
export function lunge(kind, c) {
  if (kind === "fixed" || kind === "rear") {     // split squats: the feet stay put
    const d = ease(min(1, (c < .5 ? c : 1 - c) * 2.15 - .05)), lead = kind === "rear" ? .4 : AHEAD;
    const front = flat(lead), back = kind === "rear" ? { y: .503, z: -.4, p: 2.9 } : { y: up(TOES).y, z: -BEHIND, p: TOES };
    const top = min(reach(front, 0), reach(back, 0), STAND) - .012;
    return { y: mix(top, LOW, d), z: 0, lean: mix(.07, kind === "rear" ? .2 : .11, d), feet: [back, front] };
  }
  const half = (c * 2) % 1, left = (c * 2) % 2 < 1, pair = (lead, other) => (left ? [other, lead] : [lead, other]);
  if (kind === "walk") {
    // From one lunge to the next. Seen from the hips, so the walker stays in the picture and the floor goes by.
    const steps = (((c % 1) + 1) % 1) * 2 + .42, u = steps % 1, go = ease((u - .03) / .94), z = -AHEAD + STEP * go, swing = ease((u - .07) / .76);
    const stance = toes(0, TOES * ease((u - .5) / .5)), from = toes(-STEP, TOES);
    const p = swing < .5 ? mix(TOES, .35, swing * 2) : mix(.35, 0, ease(swing * 2 - 1)) - .3 * sin(PI * swing) * (swing - .5) * 2;
    const step = { z: mix(from.z, STEP, swing), y: mix(from.y, .087, ease(swing * 1.15)) + .15 * sin(PI * swing), p };
    let y = LOW + (STAND - .012 - LOW) * ease(u / .4) * ease((1 - u) / .56);
    y = min(y, reach(stance, z), swing > .98 ? reach(step, z) : 9);
    const rel = (f) => ({ ...f, z: f.z - z }), feet = [rel(stance), rel(held(step, y, z))];
    // The foot that stepped through is the one you stand on next time.
    return { y, z: 0, lean: .07 + .05 * (1 - ease(u / .4) * ease((1 - u) / .56)), feet: Math.floor(steps) % 2 ? feet : [feet[1], feet[0]] };
  }
  // Step out, sink, push back. r goes 0 to 1 and back again.
  const r = half < .5 ? max(0, min(1, (half - .05) / .37)) : max(0, min(1, (.95 - half) / .4));
  const out = ease(r / .72), sink = ease((r - .16) / .84), heel = TOES * ease((r - .15) / .75), lift = sin(PI * out);
  if (kind === "back") {
    const z = -AHEAD * ease((r - .05) / .9), front = flat(0), p = TOES * ease(r / .5), back = { y: up(p).y + .07 * lift, z: -(AHEAD + BEHIND) * out, p };
    const y = min(mix(STAND, LOW, sink), reach(front, z), out > .99 ? reach(back, z) : 9);
    return { y, z, lean: mix(.05, .16, sink), feet: pair(front, held(back, y, z)) };
  }
  const back = toes(0, heel), z = (up(TOES).z + BEHIND) * ease(r / .94), front = flat(STEP * out, .1 * lift, -.22 * sin(PI * out));
  const y = min(mix(STAND, LOW, sink), reach(back, z), out > .99 ? reach(front, z) : 9);
  return { y, z, lean: mix(.05, .1, sink), feet: pair(held(front, y, z), back) };
}
