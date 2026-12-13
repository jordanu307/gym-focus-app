// Decides which detected "person" is the lifter, and throws out detections
// that can't be a real body (like a water bottle the model mistook for a person).
import { LEG, LM, bbox, dist, iou, vis } from "./landmarks.js";

export const PLAUSIBILITY = {
  minJointVis: 0.5,        // hip, knee, ankle and shoulder must all be this visible on one side
  minBodyFrac: 0.28,       // shoulder-to-ankle segments must add up to this share of the frame height
  thighShin: [0.55, 1.8],  // thigh length / shin length
  torsoThigh: [0.6, 2.6],  // torso length / thigh length
};

// Checks one detected pose. Returns { ok, reason, side, bodyLen, box }.
// relaxed: used once we're already locked onto someone. Body proportions are skipped then,
// because legs look shorter on camera when they bend toward it (front-view squats).
export function assessPose(pose, w, h, rules = PLAUSIBILITY, relaxed = false) {
  if (!pose || pose.length < 29) return { ok: false, reason: "no-pose" };

  // Pick the side whose shoulder, hip, knee and ankle are all most visible.
  const sides = ["left", "right"].map((side) => {
    const j = LEG[side];
    const score = Math.min(vis(pose[j.shoulder]), vis(pose[j.hip]), vis(pose[j.knee]), vis(pose[j.ankle]));
    return { side, score };
  }).sort((a, b) => b.score - a.score);
  const { side, score } = sides[0];
  if (score < rules.minJointVis) return { ok: false, reason: "joints-hidden", side, score };

  const j = LEG[side];
  const sh = pose[j.shoulder], hip = pose[j.hip], knee = pose[j.knee], ank = pose[j.ankle];
  const torso = dist(sh, hip, w, h);
  const thigh = dist(hip, knee, w, h);
  const shin = dist(knee, ank, w, h);
  if (!torso || !thigh || !shin) return { ok: false, reason: "degenerate", side, score };

  const bodyLen = torso + thigh + shin;
  const minBody = rules.minBodyFrac * h * (relaxed ? 0.6 : 1);
  if (bodyLen < minBody) return { ok: false, reason: "too-small", side, score, bodyLen };

  if (!relaxed) {
    const ts = thigh / shin, tt = torso / thigh;
    if (ts < rules.thighShin[0] || ts > rules.thighShin[1]) return { ok: false, reason: "odd-proportions", side, score };
    if (tt < rules.torsoThigh[0] || tt > rules.torsoThigh[1]) return { ok: false, reason: "odd-proportions", side, score };
  }

  // Up is up: shoulder above hip, hip above ankle, knee not below ankle (y grows downward).
  if (!(sh.y < hip.y && hip.y < ank.y && knee.y < ank.y + 0.02)) {
    return { ok: false, reason: "not-upright", side, score };
  }

  return { ok: true, side, score, bodyLen, box: bbox(pose) };
}

// Locks onto one lifter and keeps following them, ignoring other detections.
export class LifterTracker {
  constructor({ lockFrames = 8, relockAfterMs = 2500, minIou = 0.2 } = {}) {
    this.lockFrames = lockFrames;
    this.relockAfterMs = relockAfterMs;
    this.minIou = minIou;
    this.reset();
  }

  reset() {
    this.box = null;        // smoothed box of the locked lifter
    this.locked = false;
    this.streak = 0;        // frames in a row a good candidate was seen while locking
    this.lastSeen = -Infinity;
  }

  // poses: array of landmark arrays. Returns { status, pose, assessment, rejected }.
  // status: "locked" | "locking" | "lost" | "searching"
  update(poses, t, w, h) {
    const assessed = (poses || []).map((pose) => ({ pose, a: assessPose(pose, w, h, PLAUSIBILITY, this.locked) }));
    const good = assessed.filter((c) => c.a.ok);
    const rejected = assessed.filter((c) => !c.a.ok).map((c) => c.a.reason);

    if (this.locked && t - this.lastSeen > this.relockAfterMs) this.reset();

    if (!this.locked) {
      if (!good.length) {
        this.streak = 0;
        return { status: "searching", rejected };
      }
      // Lock onto the biggest real body, and only after it holds steady for a few frames.
      const best = good.sort((a, b) => b.a.bodyLen - a.a.bodyLen)[0];
      if (this.box && iou(this.box, best.a.box) < this.minIou) this.streak = 0;
      this.box = best.a.box;
      this.streak++;
      if (this.streak >= this.lockFrames) {
        this.locked = true;
        this.lastSeen = t;
        return { status: "locked", pose: best.pose, assessment: best.a, rejected };
      }
      return { status: "locking", pose: best.pose, assessment: best.a, rejected };
    }

    // Locked: only accept the candidate that overlaps where the lifter was.
    let best = null, bestIou = 0;
    for (const c of good) {
      const o = iou(this.box, c.a.box);
      if (o > bestIou) { bestIou = o; best = c; }
    }
    if (!best || bestIou < this.minIou) return { status: "lost", rejected };

    const k = 0.4; // smooth the box so it can follow the lifter as they squat
    const b = best.a.box;
    const nb = {};
    for (const key of ["x0", "y0", "x1", "y1"]) nb[key] = this.box[key] + k * (b[key] - this.box[key]);
    nb.w = nb.x1 - nb.x0; nb.h = nb.y1 - nb.y0; nb.cx = (nb.x0 + nb.x1) / 2; nb.cy = (nb.y0 + nb.y1) / 2;
    this.box = nb;
    this.lastSeen = t;
    return { status: "locked", pose: best.pose, assessment: best.a, rejected };
  }
}

// Front view if the shoulders look wide compared with the torso.
export function viewOf(pose, w, h) {
  const shW = Math.abs(pose[LM.L_SHOULDER].x - pose[LM.R_SHOULDER].x) * w;
  const torso = (dist(pose[LM.L_SHOULDER], pose[LM.L_HIP], w, h) + dist(pose[LM.R_SHOULDER], pose[LM.R_HIP], w, h)) / 2;
  return torso && shW / torso > 0.45 ? "front" : "side";
}
