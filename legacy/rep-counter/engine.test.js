// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SquatCounter } from "../src/engine/squat.js";
import { assessPose } from "../src/engine/tracker.js";
import { PoseClassifier } from "../src/engine/poseClassifier.js";
import { sidePose, frontPose, bottlePose, squatSet, run, setSeed, FRAME } from "../src/dev/sim.js";

const samples = JSON.parse(readFileSync(new URL("../src/engine/data/poseSamples.json", import.meta.url)));
const classifier = new PoseClassifier(samples);
const counter = () => { const c = new SquatCounter({}, { classifier }); c.arm(); return c; };
const toFrames = (set, poseFn = sidePose, opts = {}) => set.map((f) => ({ t: f.t, poses: [poseFn(f.knee, opts)] }));

test("Google's labeled samples: the ported classifier sorts held-out squats correctly", () => {
  const csv = readFileSync(new URL("../data/mlkit-fitness-pose-samples.csv", import.meta.url), "utf8").trim().split("\n");
  let ok = 0, n = 0;
  for (let i = 0; i < csv.length; i += 7) { // every 7th sample, classified against the rest
    const f = csv[i].split(",");
    if (!f[1].startsWith("squats")) continue;
    const v = f.slice(2, 101).map(Number);
    const pts = Array.from({ length: 33 }, (_, k) => [v[k * 3], v[k * 3 + 1], v[k * 3 + 2]]);
    const c = new PoseClassifier({ classes: samples.classes, samples: samples.samples.filter((_, j) => j !== i) });
    const votes = c.classify(pts);
    const best = Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0];
    n++; if (best === f[1]) ok++;
  }
  assert.ok(ok / n > 0.95, `${ok}/${n}`);
});

test("nothing counts before you're in position and still", () => {
  setSeed(1);
  const c = counter();
  // walk across the frame for 3 s with slightly bent knees, then stand still
  const walk = Array.from({ length: 90 }, (_, i) => ({ t: i * 33, poses: [sidePose(165 + (i % 10), { ax: 120 + i * 3 })] }));
  const r1 = run(c, walk);
  assert.equal(c.phase, "positioning");
  assert.equal(r1.reps, 0);
  const stand = Array.from({ length: 30 }, (_, i) => ({ t: 3000 + i * 33, poses: [sidePose(175, { ax: 390 })] }));
  const r2 = run(c, stand);
  assert.ok(r2.events.some((e) => e.type === "ready"), "should say Go once still");
  assert.equal(c.phase, "counting");
});

test("counts 10 parallel squats and marks them parallel", () => {
  setSeed(2);
  const c = counter();
  assert.equal(run(c, toFrames(squatSet({ reps: 10, bottom: 60 }))).reps, 10);
  assert.ok(c.reps.every((r) => r.parallel && r.depth >= 94));
});

test("counts above-parallel squats but scores their depth under 100", () => {
  setSeed(3);
  const c = counter();
  assert.equal(run(c, toFrames(squatSet({ reps: 8, bottom: 95 }))).reps, 8);
  assert.ok(c.reps.every((r) => !r.parallel && r.depth < 90 && r.depth > 50));
});

test("quarter-depth dips are rejected as too shallow", () => {
  setSeed(4);
  const c = counter();
  const { reps, events } = run(c, toFrames(squatSet({ reps: 6, onlyDownTo: 125 })));
  assert.equal(reps, 0);
  assert.ok(events.filter((e) => e.reason === "too-shallow").length >= 5);
});

test("small knee bends never start a rep", () => {
  setSeed(5);
  const c = counter();
  const { reps, events } = run(c, toFrames(squatSet({ reps: 6, onlyDownTo: 155 })));
  assert.equal(reps, 0);
  assert.equal(events.filter((e) => e.type === "rejected").length, 0);
});

test("hip hinge (leaning over with straight-ish legs) is not a squat", () => {
  setSeed(6);
  const c = counter();
  const set = squatSet({ reps: 5, onlyDownTo: 150 });
  const frames = set.map((f) => ({ t: f.t, poses: [sidePose(f.knee, { lean: (175 - f.knee) * 3 })] }));
  assert.equal(run(c, frames).reps, 0);
});

test("handles heavy jitter", () => {
  setSeed(7);
  assert.equal(run(counter(), toFrames(squatSet({ reps: 8, bottom: 70 }), sidePose, { jitter: 9 })).reps, 8);
});

test("fast reps (1.1 s) and slow phones (15 fps)", () => {
  setSeed(8);
  assert.equal(run(counter(), toFrames(squatSet({ reps: 10, bottom: 70, period: 1100 }))).reps, 10);
  assert.equal(run(counter(), toFrames(squatSet({ reps: 10, bottom: 70, fps: 15 }))).reps, 10);
});

test("a water bottle in frame is never treated as the lifter", () => {
  setSeed(9);
  const c = counter();
  const frames = squatSet({ reps: 6, bottom: 65 }).map((f, i) => ({
    t: f.t,
    poses: i % 2 ? [bottlePose(), sidePose(f.knee)] : [sidePose(f.knee), bottlePose()],
  }));
  assert.equal(run(c, frames).reps, 6);
  assert.equal(assessPose(bottlePose(), FRAME.width, FRAME.height).ok, false);
  assert.equal(assessPose(bottlePose({ size: 700, cy: 800 }), FRAME.width, FRAME.height).ok, false);
});

test("bottle alone counts nothing, then the lifter is picked up", () => {
  setSeed(10);
  const c = counter();
  const r1 = run(c, Array.from({ length: 150 }, (_, i) => ({ t: i * 33, poses: [bottlePose()] })));
  assert.equal(r1.reps, 0);
  assert.notEqual(r1.last.status, "locked");
  const later = squatSet({ reps: 4, bottom: 65 }).map((f) => ({ t: f.t + 6000, poses: [bottlePose(), sidePose(f.knee)] }));
  assert.equal(run(c, later).reps, 4);
});

test("losing you mid-rep cancels that rep but keeps counting", () => {
  setSeed(11);
  const c = counter();
  const frames = squatSet({ reps: 5, bottom: 65, period: 3000 }).map((f) => ({ t: f.t, poses: f.t > 8500 && f.t < 10300 ? [] : [sidePose(f.knee)] }));
  const { reps, events } = run(c, frames);
  assert.equal(reps, 4);
  assert.ok(events.some((e) => e.reason === "lost-tracking"));
});

test("counts squats filmed from the front", () => {
  setSeed(12);
  const c = counter();
  const { reps, last } = run(c, toFrames(squatSet({ reps: 6, bottom: 65 }), frontPose));
  assert.equal(last.view, "front");
  assert.equal(reps, 6);
});

test("scores slow controlled reps higher than dive-bombed ones", () => {
  setSeed(13);
  const slow = counter(); run(slow, toFrames(squatSet({ reps: 5, bottom: 60, period: 3200 })));
  const fast = counter(); run(fast, toFrames(squatSet({ reps: 5, bottom: 60, period: 1000 })));
  assert.ok(slow.summary().avgScore > fast.summary().avgScore);
});

test("records motion data for tuning and Google's own count for comparison", () => {
  setSeed(14);
  const c = counter();
  run(c, toFrames(squatSet({ reps: 5, bottom: 70 })));
  assert.ok(c.trace.length > 50);
  assert.equal(c.summary().classifierReps, 5);
});
