// Squat rep counter, v3.
//
// How a set works:
//   1. arm()        You tap Start set at the phone. The counter forgets who it was tracking.
//   2. positioning  You walk to your spot. It locks onto you, waits until you stand still for
//                   half a second, and learns your size and standing height right there.
//   3. counting     It says "Go" and counts.
//
// Two independent checks decide each rep:
//   - Thigh angle from vertical (0° standing, 90° = thigh level = parallel). Same signal as
//     LearnOpenCV's AI fitness trainer (states: ≤32° normal, 35-65° transition, 75-95° pass).
//     From the side it's measured directly. From the front it's worked out from how far the hip
//     sinks toward knee height, so it works from either angle.
//   - Google's ML Kit pose classifier (k-NN over ~200 labeled real "squat down" photos) votes on
//     whether you look like the bottom of a squat. See poseClassifier.js.
// A rep counts when the thigh angle goes past 45° and back, AND either the classifier agreed
// you were in a squat (5+ of 10 votes) or you went clearly deep (75°+).
//
// Depth reference: a parallel squat is the hip crease level with the top of the knee.
import { LEG, angle, clamp, dist, median } from "./landmarks.js";
import { LifterTracker, viewOf } from "./tracker.js";
import { EmaSmoothing, toPoints } from "./poseClassifier.js";

export const SQUAT_RULES = {
  startAngle: 40,      // thigh angle that starts a rep
  topAngle: 28,        // back under this = standing again
  minAngle: 45,        // a rep must reach at least this (about a half squat)
  parallelAngle: 85,   // thigh about level with the floor
  strongAngle: 75,     // this deep counts even if the pose classifier isn't sure
  knnMinPeak: 5,       // classifier "squat down" votes (out of 10) needed otherwise
  minDrop: 0.12,       // hips must also drop at least this many leg lengths
  minRepMs: 500,
  maxRepMs: 12000,
  maxLostMs: 1500,     // losing you longer than this cancels the rep in progress
  minTrackedFrac: 0.6,
  stillFrames: 15,     // frames of standing still needed before "Go" (≈0.5 s)
  stillTol: 0.015,     // how still: hips move less than this share of the frame height
  uprightAngle: 25,    // thigh this close to vertical counts as standing
  smoothing: 0.5,
  goodDescentMs: 600,
  traceEveryMs: 100,   // motion data saved for tuning, 10 times a second
};

export class SquatCounter {
  constructor(rules = {}, { classifier = null } = {}) {
    this.rules = { ...SQUAT_RULES, ...rules };
    this.classifier = classifier;
    this.tracker = new LifterTracker();
    this.ema = new EmaSmoothing();
    this.phase = "idle";
    this.#resetBody();
    this.#resetReps();
  }

  // Tap Start set: start looking for you at your lifting spot.
  arm() {
    this.tracker.reset();
    this.ema.reset();
    this.#resetBody();
    this.#resetReps();
    this.phase = "positioning";
  }

  // Set over (or cancelled): keep tracking for the preview, stop counting.
  disarm() {
    this.phase = "idle";
    this.cur = null;
  }

  #resetBody() {
    this.still = [];
    this.legLen = null;
    this.standingH = null;
    this.standingGap = null;
    this.side = null;
    this.s = {};
  }

  #resetReps() {
    this.reps = [];
    this.rejected = [];
    this.cur = null;
    this.lostSince = null;
    this.trace = [];
    this.lastTrace = -Infinity;
    this.knn = { entered: false, reps: 0 };
  }

  update({ t, poses, width: w, height: h }) {
    const r = this.rules;
    const tr = this.tracker.update(poses, t, w, h);
    const out = { t, phase: this.phase, status: tr.status, reps: this.reps.length, event: null, rejectedDetections: tr.rejected };

    if (tr.status !== "locked") {
      if (tr.status === "locking") out.pose = tr.pose;
      this.#onNoLifter(t, out);
      out.message = this.#message(tr.status);
      return out;
    }
    this.lostSince = null;
    const pose = tr.pose;
    out.pose = pose;
    if (this.phase === "idle") { out.message = MESSAGES.seen; return out; }

    // ---- measurements ----
    const view = viewOf(pose, w, h);
    const score = (s) => Math.min(...["hip", "knee", "ankle"].map((k) => pose[LEG[s][k]].visibility ?? 0));
    const best = score("left") >= score("right") ? "left" : "right";
    if (!this.side || score(this.side) < 0.5 || score(best) > score(this.side) + 0.2) this.side = best;
    const j = LEG[this.side];
    const hip = pose[j.hip], knee = pose[j.knee], ank = pose[j.ankle];
    const both = (k) => ((pose[LEG.left[k]].y + pose[LEG.right[k]].y) / 2) * h;
    const hipY = view === "front" ? both("hip") : hip.y * h;
    const kneeY = view === "front" ? both("knee") : knee.y * h;
    const ankY = view === "front" ? both("ankle") : ank.y * h;
    const leg = dist(hip, knee, w, h) + dist(knee, ank, w, h);
    // Thigh angle from vertical, straight from the hip→knee line (good from the side).
    const thigh2D = (Math.atan2(Math.abs((knee.x - hip.x) * w), Math.max(1e-6, (knee.y - hip.y) * h)) * 180) / Math.PI;
    Object.assign(out, { view, side: this.side });

    // Knee-angle and classifier votes, smoothed.
    const kneeAngle = angle(hip, knee, ank, w, h);
    let knnDown = null;
    if (this.classifier) {
      const votes = this.ema.push(this.classifier.classify(toPoints(pose, w, h)), t);
      knnDown = votes.squats_down ?? 0;
      out.knnDown = knnDown;
    }

    // ---- positioning: wait until you stand still, then learn your size here ----
    if (this.phase === "positioning") {
      this.still.push({ hx: hip.x, hy: hip.y, leg, H: (ankY - hipY), gap: (kneeY - hipY), thigh2D });
      if (this.still.length > r.stillFrames) this.still.shift();
      const spread = (k) => Math.max(...this.still.map((s) => s[k])) - Math.min(...this.still.map((s) => s[k]));
      const steady = this.still.length >= r.stillFrames && spread("hy") < r.stillTol && spread("hx") < r.stillTol * 1.5;
      const upright = median(this.still.map((s) => s.thigh2D)) < r.uprightAngle || view === "front";
      if (steady && upright) {
        this.legLen = median(this.still.map((s) => s.leg));
        this.standingH = median(this.still.map((s) => s.H)) / this.legLen;
        this.standingGap = median(this.still.map((s) => s.gap)) / this.legLen;
        this.phase = "counting";
        out.phase = "counting";
        out.event = { type: "ready" };
        out.message = MESSAGES.go;
      } else {
        out.message = steady ? MESSAGES.standTall : MESSAGES.holdStill;
      }
      return out;
    }

    // ---- counting ----
    const H = (ankY - hipY) / this.legLen;
    const gap = (kneeY - hipY) / this.legLen;
    const a = r.smoothing;
    const ema = (k, v) => (this.s[k] = this.s[k] == null ? v : this.s[k] + a * (v - this.s[k]));
    const sH = ema("H", H), sGap = ema("gap", gap), sThigh2D = ema("thigh", thigh2D), sKnee = ema("knee", kneeAngle);

    // Thigh angle worked out from hip height vs knee height: works from the front too.
    const gapAngle = (Math.acos(clamp(sGap / this.standingGap, -1, 1)) * 180) / Math.PI;
    const theta = Math.max(sThigh2D, gapAngle);
    const drop = this.standingH - sH;

    // Standing at the top: let the baseline follow small camera bumps.
    if (!this.cur && theta < r.uprightAngle) {
      this.standingH += 0.03 * (sH - this.standingH);
      this.standingGap += 0.03 * (sGap - this.standingGap);
    }

    Object.assign(out, { theta, depthNow: theta / 90, drop, knee: sKnee });

    // Google's own rep counter (enter at 6 votes, exit under 4), kept for comparison.
    if (knnDown != null) {
      if (!this.knn.entered) this.knn.entered = knnDown > 6;
      else if (knnDown < 4) { this.knn.reps++; this.knn.entered = false; }
    }

    if (t - this.lastTrace >= r.traceEveryMs) {
      this.lastTrace = t;
      this.trace.push([Math.round(t), +theta.toFixed(1), +drop.toFixed(3), knnDown == null ? null : +knnDown.toFixed(1)]);
    }

    if (!this.cur) {
      if (theta > r.startAngle) {
        this.cur = { start: t, bottomT: t, maxTheta: theta, maxDrop: drop, minKnee: sKnee, knnPeak: knnDown ?? 0, frames: 1, tracked: 1, view };
      }
    } else {
      const c = this.cur;
      c.frames++; c.tracked++;
      if (theta > c.maxTheta) { c.maxTheta = theta; c.bottomT = t; }
      if (drop > c.maxDrop) c.maxDrop = drop;
      if (sKnee < c.minKnee) c.minKnee = sKnee;
      if (knnDown != null && knnDown > c.knnPeak) c.knnPeak = knnDown;
      if (view === "front") c.view = "front";
      if (theta < r.topAngle) out.event = this.#finishRep(t);
    }
    out.reps = this.reps.length;
    out.message = this.cur ? MESSAGES.down : MESSAGES.counting;
    return out;
  }

  #message(status) {
    if (this.phase === "idle") return status === "searching" ? MESSAGES.notSeen : MESSAGES.seen;
    if (this.phase === "positioning") return status === "searching" ? MESSAGES.walkIn : MESSAGES.holdStill;
    return MESSAGES.lost;
  }

  #onNoLifter(t, out) {
    if (this.lostSince == null) this.lostSince = t;
    if (this.phase === "positioning") this.still = [];
    if (this.cur) {
      this.cur.frames++;
      if (t - this.lostSince > this.rules.maxLostMs) {
        this.rejected.push({ t, reason: "lost-tracking" });
        out.event = { type: "rejected", reason: "lost-tracking" };
        this.cur = null;
      }
    }
  }

  #finishRep(t) {
    const r = this.rules, c = this.cur;
    this.cur = null;
    const dur = t - c.start;
    const classifierOk = !this.classifier || c.knnPeak >= r.knnMinPeak || c.maxTheta >= r.strongAngle;
    let reason = null;
    if (dur < r.minRepMs) reason = "too-fast";
    else if (dur > r.maxRepMs) reason = "too-slow";
    else if (c.maxTheta < r.minAngle || c.maxDrop < r.minDrop) reason = "too-shallow";
    else if (c.tracked / c.frames < r.minTrackedFrac) reason = "lost-tracking";
    else if (!classifierOk) reason = "not-a-squat";
    if (reason) {
      this.rejected.push({ t, reason });
      return { type: "rejected", reason };
    }
    const depth = Math.round((100 * c.maxTheta) / 90); // 100 = thigh level (parallel)
    const rep = {
      n: this.reps.length + 1,
      start: c.start, end: t,
      descentMs: c.bottomT - c.start, ascentMs: t - c.bottomT,
      maxThigh: Math.round(c.maxTheta), minKnee: Math.round(c.minKnee), maxDrop: +c.maxDrop.toFixed(3),
      knnPeak: +c.knnPeak.toFixed(1),
      parallel: c.maxTheta >= r.parallelAngle,
      depth, view: c.view,
    };
    rep.score = scoreRep(rep, this.reps, r);
    this.reps.push(rep);
    return { type: "rep", rep };
  }

  summary() {
    const reps = this.reps;
    const base = { reps: reps.length, rejected: this.rejected.length, classifierReps: this.knn.reps };
    if (!reps.length) return base;
    const avg = (k) => Math.round(reps.reduce((s, x) => s + x[k], 0) / reps.length);
    return {
      ...base,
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
  notSeen: "Tap Start set, then walk to your spot",
  seen: "I can see you. Tap Start set when you're ready",
  walkIn: "Walk to your spot so your whole body is in frame",
  holdStill: "Stand still for a second…",
  standTall: "Stand up straight for a second…",
  go: "Go",
  counting: "Counting",
  down: "Down…",
  lost: "Can't see you. Step back into frame",
};

export const REJECT_LABELS = {
  "too-fast": "Too fast to count",
  "too-slow": "Too slow, didn't count",
  "too-shallow": "Not deep enough to count",
  "lost-tracking": "Lost you mid-rep",
  "not-a-squat": "Didn't look like a squat",
};
