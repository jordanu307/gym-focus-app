// Pose classifier: decides how much a pose looks like "squat down", "squat up", etc. by comparing it
// with labeled example poses. Ported from Google's ML Kit pose classification sample (Apache 2.0):
// https://github.com/googlesamples/mlkit/tree/master/android/vision-quickstart/app/src/main/java/com/google/mlkit/vision/demo/java/posedetector/classification
// Same settings as Google's: k-NN with top 30 by max distance, then top 10 by mean distance,
// z weighted 0.2, and mirrored poses checked too so left/right facing doesn't matter.
import { LM } from "./landmarks.js";

const TORSO_MULTIPLIER = 2.5;
const W = [1, 1, 0.2]; // axis weights for x, y, z

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const avg = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

// Pose embedding: 23 joint-to-joint vectors (Google's list), after centering on the hips and
// scaling by body size, so it doesn't matter where you stand or how big you are on screen.
export function embed(points) {
  // points: 33 × [x, y, z] in pixels
  const hip = avg(points[LM.L_HIP], points[LM.R_HIP]);
  const sh = avg(points[LM.L_SHOULDER], points[LM.R_SHOULDER]);
  const n = points.map((p) => sub(p, hip));
  const torso = Math.hypot(sh[0] - hip[0], sh[1] - hip[1]);
  let size = torso * TORSO_MULTIPLIER;
  for (const p of n) size = Math.max(size, Math.hypot(p[0], p[1]));
  const s = size ? 100 / size : 1;
  const q = n.map((p) => [p[0] * s, p[1] * s, p[2] * s]);
  const L = (i) => q[i];
  const mid = (a, b) => avg(q[a], q[b]);
  return [
    sub(mid(LM.L_HIP, LM.R_HIP), mid(LM.L_SHOULDER, LM.R_SHOULDER)),
    sub(L(LM.L_SHOULDER), L(LM.L_ELBOW)), sub(L(LM.R_SHOULDER), L(LM.R_ELBOW)),
    sub(L(LM.L_ELBOW), L(LM.L_WRIST)), sub(L(LM.R_ELBOW), L(LM.R_WRIST)),
    sub(L(LM.L_HIP), L(LM.L_KNEE)), sub(L(LM.R_HIP), L(LM.R_KNEE)),
    sub(L(LM.L_KNEE), L(LM.L_ANKLE)), sub(L(LM.R_KNEE), L(LM.R_ANKLE)),
    sub(L(LM.L_SHOULDER), L(LM.L_WRIST)), sub(L(LM.R_SHOULDER), L(LM.R_WRIST)),
    sub(L(LM.L_HIP), L(LM.L_ANKLE)), sub(L(LM.R_HIP), L(LM.R_ANKLE)),
    sub(L(LM.L_HIP), L(LM.L_WRIST)), sub(L(LM.R_HIP), L(LM.R_WRIST)),
    sub(L(LM.L_SHOULDER), L(LM.L_ANKLE)), sub(L(LM.R_SHOULDER), L(LM.R_ANKLE)),
    sub(L(LM.L_HIP), L(LM.L_WRIST)), sub(L(LM.R_HIP), L(LM.R_WRIST)),
    sub(L(LM.L_ELBOW), L(LM.R_ELBOW)), sub(L(LM.L_KNEE), L(LM.R_KNEE)),
    sub(L(LM.L_WRIST), L(LM.R_WRIST)), sub(L(LM.L_ANKLE), L(LM.R_ANKLE)),
  ].flat();
}

// MediaPipe landmarks (normalized) → pixel points. z uses the same scale as x.
export function toPoints(pose, w, h) {
  return pose.map((p) => [p.x * w, p.y * h, (p.z || 0) * w]);
}

export class PoseClassifier {
  // data: { classes: [...names], samples: [[classIndex, ...69 numbers], ...] }
  constructor(data, { maxTopK = 30, meanTopK = 10 } = {}) {
    this.classes = data.classes;
    this.samples = data.samples.map((r) => ({ cls: r[0], e: Float32Array.from(r.slice(1)) }));
    this.maxTopK = maxTopK;
    this.meanTopK = meanTopK;
  }

  // Returns { [className]: votes out of meanTopK }.
  classify(points) {
    const e = embed(points);
    const f = embed(points.map(([x, y, z]) => [-x, y, z])); // mirrored
    const len = e.length;
    // Stage 1: keep the 30 samples with the smallest worst-joint difference (drops near-misses).
    const byMax = [];
    for (const s of this.samples) {
      let mo = 0, mf = 0;
      for (let i = 0; i < len; i++) {
        const wgt = W[i % 3];
        mo = Math.max(mo, Math.abs(e[i] - s.e[i]) * wgt);
        mf = Math.max(mf, Math.abs(f[i] - s.e[i]) * wgt);
      }
      byMax.push([s, Math.min(mo, mf)]);
    }
    byMax.sort((a, b) => a[1] - b[1]);
    // Stage 2: of those, the 10 closest on average vote.
    const byMean = byMax.slice(0, this.maxTopK).map(([s]) => {
      let so = 0, sf = 0;
      for (let i = 0; i < len; i++) {
        const wgt = W[i % 3];
        so += Math.abs(e[i] - s.e[i]) * wgt;
        sf += Math.abs(f[i] - s.e[i]) * wgt;
      }
      return [s, Math.min(so, sf) / (len * 2)];
    });
    byMean.sort((a, b) => a[1] - b[1]);
    const votes = Object.fromEntries(this.classes.map((c) => [c, 0]));
    for (const [s] of byMean.slice(0, this.meanTopK)) votes[this.classes[s.cls]]++;
    return votes;
  }
}

// Google's smoothing: weighted average of the last 10 results, newest weighted most (alpha 0.2).
export class EmaSmoothing {
  constructor(windowSize = 10, alpha = 0.2, resetMs = 300) {
    Object.assign(this, { windowSize, alpha, resetMs, win: [], last: -Infinity });
  }
  reset() { this.win = []; }
  push(result, t) {
    if (t - this.last > this.resetMs) this.win = [];
    this.last = t;
    this.win.unshift(result);
    if (this.win.length > this.windowSize) this.win.pop();
    const out = {};
    for (const c of Object.keys(result)) {
      let f = 1, top = 0, bot = 0;
      for (const r of this.win) { top += f * (r[c] || 0); bot += f; f *= 1 - this.alpha; }
      out[c] = top / bot;
    }
    return out;
  }
}
