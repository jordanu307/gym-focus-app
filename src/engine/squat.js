// Squat rep counter, v2.
//
// What changed from v1 (knee angle only, 2-rep calibration):
// - Locks onto the lifter and rejects detections that can't be a real body (bottles, gym gear).
// - Main signal is how far the hips drop, measured in leg lengths. That works from the side
//   AND from the front, and doesn't care how tall you are or how far the phone is.
// - Knee angle is a second check from the side, so bending over to grab something isn't a rep.
// - Learns your standing height automatically. No calibration reps.
// - Every rep is checked (deep enough, not too fast, tracked the whole time) and scored.
//
// Reference points (see AGENTS.md for sources):
// - Parallel squat: hip crease level with the top of the knee. Deep squat: hip crease below it.
//   So depth is judged by where the hip sits compared with the knee, not by one magic angle.
// - Knee flexion: quarter squat ~40-50°. This code uses the INTERIOR knee angle
//   (180° = straight leg), so a quarter squat is about 130-140°.
import { LEG, angle, clamp, dist, median } from "./landmarks.js";
import { LifterTracker, viewOf } from "./tracker.js";

export const SQUAT_RULES = {
  startDrop: 0.08,       // hips this far down (in leg lengths) starts a rep
  topDrop: 0.06,         // back within this of standing height = back at the top
  minDrop: 0.18,         // a counted rep must drop the hips at least this far
  quarterKnee: 140,      // side view: knee must bend to at least this (≈ quarter squat)
  parallelGap: 0.03,     // hip within this (leg lengths) of knee height = parallel
  lockoutKnee: 150,      // side view: knee this straight = standing back up
  uprightKnee: 160,      // knee this straight while learning standing height
  minRepMs: 500,
  maxRepMs: 12000,
  maxLostMs: 1500,       // losing the lifter longer than this cancels the rep in progress
  minTrackedFrac: 0.6,   // share of a rep's frames where the lifter was tracked
  readyFrames: 12,       // upright frames needed before counting starts
  smoothing: 0.5,        // 0..1, weight of the newest frame
  goodDescentMs: 600,    // controlled lowering
};

export class SquatCounter {
  constructor(rules = {}) {
    this.rules = { ...SQUAT_RULES, ...rules };
    this.tracker = new LifterTracker();
    this.resetAll();
  }

  resetAll() {
    this.tracker.reset();
    this.legLens = [];
    this.legLen = null;
    this.standingH = null;
    this.standingGap = null;
    this.uprightCount = 0;
    this.side = null;
    this.s = { H: null, knee: null, gap: null }; // smoothed signals
    this.resetSet();
  }

  resetSet() {
    this.reps = [];
    this.rejected = [];
    this.phase = "top";
    this.cur = null;
    this.lostSince = null;
  }

  get ready() {
    return this.standingH != null && this.legLen != null;
  }

  // frame: { t (ms), poses: [landmarks[]], width, height }
  update({ t, poses, width: w, height: h }) {
    const r = this.rules;
    const tr = this.tracker.update(poses, t, w, h);
    const out = { t, status: tr.status, reps: this.reps.length, phase: this.phase, event: null, rejectedDetections: tr.rejected };

    if (tr.status !== "locked") {
      this.#onNoLifter(t, out);
      out.message = MESSAGES[tr.status] || MESSAGES.searching;
      if (tr.status === "locking") out.pose = tr.pose;
      return out;
    }
    this.lostSince = null;
    out.pose = tr.pose;

    const pose = tr.pose;
    const view = viewOf(pose, w, h);
    out.view = view;

    // Pick a leg, and keep it unless the other one is clearly better seen.
    const score = (s) => Math.min(...["hip", "knee", "ankle"].map((k) => pose[LEG[s][k]].visibility ?? 0));
    const best = score("left") >= score("right") ? "left" : "right";
    if (!this.side || score(this.side) < 0.5 || score(best) > score(this.side) + 0.2) this.side = best;
    const j = LEG[this.side];
    out.side = this.side;

    const hip = pose[j.hip], knee = pose[j.knee], ank = pose[j.ankle], sh = pose[j.shoulder];
    const kneeAngle = angle(hip, knee, ank, w, h);
    const leg = dist(hip, knee, w, h) + dist(knee, ank, w, h);

    // From the front, both hips and both ankles are visible: average them.
    let hipY = hip.y * h, ankY = ank.y * h, kneeY = knee.y * h;
    if (view === "front") {
      hipY = ((pose[LEG.left.hip].y + pose[LEG.right.hip].y) / 2) * h;
      ankY = ((pose[LEG.left.ankle].y + pose[LEG.right.ankle].y) / 2) * h;
      kneeY = ((pose[LEG.left.knee].y + pose[LEG.right.knee].y) / 2) * h;
    }

    // Learn leg length and standing height while upright.
    const upright = view === "front" ? true : kneeAngle >= r.uprightKnee;
    if (upright && this.phase === "top") {
      this.legLens.push(leg);
      if (this.legLens.length > 90) this.legLens.shift();
      this.legLen = median(this.legLens);
    }
    if (!this.legLen) {
      out.message = MESSAGES.standTall;
      return out;
    }

    const H = (ankY - hipY) / this.legLen;          // hip height above the ankle, in leg lengths
    const gap = (kneeY - hipY) / this.legLen;       // hip height above the knee (0 = parallel)
    const a = r.smoothing;
    const ema = (k, v) => (this.s[k] = this.s[k] == null ? v : this.s[k] + a * (v - this.s[k]));
    const sH = ema("H", H), sKnee = ema("knee", kneeAngle), sGap = ema("gap", gap);

    if (upright && this.phase === "top") {
      this.uprightCount++;
      if (this.standingH == null) {
        if (this.uprightCount >= r.readyFrames) {
          this.standingH = sH;
          this.standingGap = sGap;
          out.event = { type: "ready" };
        }
      } else {
        // Stood taller: raise the baseline. Otherwise drift slowly so small camera bumps don't break it.
        this.standingH = sH > this.standingH ? sH : this.standingH + 0.02 * (sH - this.standingH);
        this.standingGap = sGap > this.standingGap ? sGap : this.standingGap + 0.02 * (sGap - this.standingGap);
      }
    }
    if (this.standingH == null) {
      out.message = MESSAGES.standTall;
      return out;
    }

    const drop = this.standingH - sH;
    // Depth: 0 = standing, 100 = hip level with the knee (parallel), over 100 = below parallel.
    const depthNow = (this.standingGap - sGap) / this.standingGap;
    Object.assign(out, { drop, knee: sKnee, gap: sGap, depthNow, standingH: this.standingH, legLen: this.legLen });

    // Rep state machine
    if (this.phase === "top") {
      if (drop > r.startDrop) {
        this.phase = "down";
        this.cur = { start: t, bottomT: t, maxDrop: drop, minKnee: sKnee, minGap: sGap, frames: 1, tracked: 1, view };
      }
    } else {
      const c = this.cur;
      c.frames++; c.tracked++;
      if (drop > c.maxDrop) { c.maxDrop = drop; c.bottomT = t; }
      if (sKnee < c.minKnee) c.minKnee = sKnee;
      if (sGap < c.minGap) c.minGap = sGap;
      if (view === "front") c.view = "front";

      const backUp = drop < r.topDrop && (view === "front" || sKnee >= r.lockoutKnee);
      if (backUp) out.event = this.#finishRep(t);
    }

    out.phase = this.phase;
    out.reps = this.reps.length;
    out.message = this.phase === "down" ? MESSAGES.down : MESSAGES.ready;
    return out;
  }

  #onNoLifter(t, out) {
    if (this.lostSince == null) this.lostSince = t;
    if (this.cur) {
      this.cur.frames++;
      if (t - this.lostSince > this.rules.maxLostMs) {
        this.rejected.push({ t, reason: "lost-tracking" });
        out.event = { type: "rejected", reason: "lost-tracking" };
        this.phase = "top";
        this.cur = null;
      }
    }
  }

  #finishRep(t) {
    const r = this.rules, c = this.cur;
    this.phase = "top";
    this.cur = null;
    const dur = t - c.start;
    let reason = null;
    if (dur < r.minRepMs) reason = "too-fast";
    else if (dur > r.maxRepMs) reason = "too-slow";
    else if (c.maxDrop < r.minDrop) reason = "too-shallow";
    else if (c.view === "side" && c.minKnee > r.quarterKnee) reason = "too-shallow";
    else if (c.tracked / c.frames < r.minTrackedFrac) reason = "lost-tracking";
    if (reason) {
      this.rejected.push({ t, reason });
      return { type: "rejected", reason };
    }

    const parallel = c.minGap <= r.parallelGap;
    // Depth as a percentage of parallel: 100 = hip level with the knee, up to 130 for deep squats.
    let depth = Math.round(100 * clamp((this.standingGap - c.minGap) / this.standingGap, 0, 1.3));
    if (parallel) depth = Math.max(depth, 100);

    const descentMs = c.bottomT - c.start;
    const ascentMs = t - c.bottomT;
    const rep = {
      n: this.reps.length + 1,
      start: c.start, end: t, descentMs, ascentMs,
      minKnee: Math.round(c.minKnee), maxDrop: +c.maxDrop.toFixed(3),
      parallel, depth, view: c.view,
    };
    rep.score = scoreRep(rep, this.reps, r);
    this.reps.push(rep);
    return { type: "rep", rep };
  }

  summary() {
    const reps = this.reps;
    if (!reps.length) return { reps: 0, rejected: this.rejected.length };
    const avg = (k) => Math.round(reps.reduce((s, x) => s + x[k], 0) / reps.length);
    return {
      reps: reps.length,
      rejected: this.rejected.length,
      parallelReps: reps.filter((x) => x.parallel).length,
      avgDepth: avg("depth"),
      avgScore: avg("score"),
      avgDescentMs: avg("descentMs"),
      avgAscentMs: avg("ascentMs"),
    };
  }
}

// 0-100. 60% depth, 20% control on the way down, 20% consistency with earlier reps.
export function scoreRep(rep, prev, r = SQUAT_RULES) {
  const depth = rep.parallel ? 100 : Math.min(100, rep.depth) * 0.9;
  const control = clamp((rep.descentMs - 200) / (r.goodDescentMs - 200), 0, 1) * 100;
  let consistency = 100;
  if (prev.length) {
    const typical = median(prev.map((p) => p.depth));
    consistency = clamp(100 - Math.abs(rep.depth - typical) * 2, 0, 100);
  }
  return Math.round(0.6 * depth + 0.2 * control + 0.2 * consistency);
}

export const MESSAGES = {
  searching: "Step into frame: whole body, side-on",
  locking: "Hold still…",
  lost: "Lost you. Step back into frame",
  standTall: "Stand tall for a second",
  ready: "Ready",
  down: "Down…",
};

export const REJECT_LABELS = {
  "too-fast": "Too fast to count",
  "too-slow": "Too slow, didn't count",
  "too-shallow": "Not deep enough",
  "lost-tracking": "Lost tracking mid-rep",
};
