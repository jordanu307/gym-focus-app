// Simulated people for tests and for the ?demo mode (no camera needed).
// Builds fake MediaPipe poses of a person squatting, seen from the side, so the
// rep counter can be tested without a camera. All 33 landmarks are filled in.

const W = 720, H = 1280; // portrait phone frame, in pixels
export const FRAME = { width: W, height: H };

let seed = 11;
export function setSeed(s) { seed = s; }
export function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
const noise = (a) => (rnd() * 2 - 1) * a;

const rad = (d) => (d * Math.PI) / 180;

// kneeDeg = interior knee angle (180 = straight). Returns 33 landmarks in normalized coords.
export function sidePose(kneeDeg, { ax = 360, ay = 1100, shin = 300, thigh = 310, torso = 380, jitter = 3, vis = 0.92, scale = 1, lean = null } = {}) {
  shin *= scale; thigh *= scale; torso *= scale;
  const flex = 180 - kneeDeg;                       // knee flexion
  const tibia = rad(flex * 0.25);                   // shin leans forward as you sink (thigh flat at ~60° knee)
  const knee = { x: ax + Math.sin(tibia) * shin, y: ay - Math.cos(tibia) * shin };
  const femur = tibia - rad(flex);                  // thigh direction (from knee up to hip)
  const hip = { x: knee.x + Math.sin(femur) * thigh, y: knee.y - Math.cos(femur) * thigh };
  const torsoLean = rad(lean ?? flex * 0.5);       // torso leans forward to balance
  const sh = { x: hip.x + Math.sin(torsoLean) * torso, y: hip.y - Math.cos(torsoLean) * torso };
  const head = { x: sh.x + Math.sin(torsoLean) * 90, y: sh.y - Math.cos(torsoLean) * 90 };
  const elbow = { x: sh.x + 40, y: sh.y + 120 }, wrist = { x: sh.x + 90, y: sh.y + 60 };

  const P = (p, v = vis) => ({ x: (p.x + noise(jitter)) / W, y: (p.y + noise(jitter)) / H, z: 0, visibility: v });
  const pose = Array.from({ length: 33 }, () => P(head, 0.9));
  pose[11] = P(sh); pose[12] = P({ x: sh.x - 8, y: sh.y + 2 }, 0.55);
  pose[13] = P(elbow); pose[14] = P(elbow, 0.5);
  pose[15] = P(wrist); pose[16] = P(wrist, 0.5);
  pose[23] = P(hip); pose[24] = P({ x: hip.x - 6, y: hip.y + 2 }, 0.55);
  pose[25] = P(knee); pose[26] = P({ x: knee.x - 6, y: knee.y }, 0.55);
  pose[27] = P({ x: ax, y: ay }); pose[28] = P({ x: ax - 6, y: ay }, 0.55);
  for (let i = 29; i < 33; i++) pose[i] = P({ x: ax + (i % 2 ? 40 : -10), y: ay + 15 }, 0.8);
  return pose;
}

// A tight cluster of landmarks where a water bottle stands: the kind of thing
// MediaPipe sometimes reports as a "person".
export function bottlePose({ cx = 600, cy = 1000, size = 120 } = {}) {
  return Array.from({ length: 33 }, (_, i) => ({
    x: (cx + noise(size / 4)) / W,
    y: (cy - size / 2 + (i / 33) * size) / H,
    z: 0,
    visibility: 0.7,
  }));
}

// Knee angle over time for one set: stand, then `reps` squats, then stand.
export function squatSet({ reps = 5, bottom = 85, top = 175, period = 2500, standMs = 1500, onlyDownTo = null, fps = 30 } = {}) {
  const frames = [];
  const step = 1000 / fps;
  let t = 0;
  const low = onlyDownTo ?? bottom;
  for (; t < standMs; t += step) frames.push({ t, knee: top });
  const s = t;
  for (; t < s + reps * period; t += step) {
    const ph = ((t - s) % period) / period;
    frames.push({ t, knee: top - (top - low) * (0.5 - 0.5 * Math.cos(2 * Math.PI * ph)) });
  }
  const e = t;
  for (; t < e + standMs; t += step) frames.push({ t, knee: top });
  return frames;
}

// Feed a list of { t, poses } frames into a counter and collect events.
export function run(counter, frames) {
  const events = [];
  let last;
  for (const f of frames) {
    last = counter.update({ t: f.t, poses: f.poses, ...FRAME });
    if (last.event) events.push(last.event);
  }
  return { events, last, reps: counter.reps.length };
}

// Same squat seen from the front: heights match the side view, but left and right
// legs sit side by side and the knees bend toward the camera (so the 2D knee angle barely changes).
export function frontPose(kneeDeg, opts = {}) {
  const side = sidePose(kneeDeg, { ...opts, jitter: 0 });
  const j = opts.jitter ?? 3;
  const cx = 360 / W;
  const at = (i, dx, v = 0.9) => ({ x: cx + dx / W + noise(j) / W, y: side[i].y + noise(j) / H, z: 0, visibility: v });
  const pose = side.map((p) => ({ ...p, x: cx + noise(j) / W }));
  pose[11] = at(11, -110); pose[12] = at(11, 110);
  pose[23] = at(23, -75); pose[24] = at(23, 75);
  pose[25] = at(25, -85); pose[26] = at(25, 85);
  pose[27] = at(27, -80); pose[28] = at(27, 80);
  return pose;
}
