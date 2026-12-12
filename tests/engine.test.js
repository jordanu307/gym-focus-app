// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { SquatCounter } from "../src/engine/squat.js";
import { assessPose } from "../src/engine/tracker.js";
import { sidePose, frontPose, bottlePose, squatSet, run, setSeed, FRAME } from "../src/dev/sim.js";

const toFrames = (set, poseFn = sidePose, opts = {}) =>
  set.map((f) => ({ t: f.t, poses: [poseFn(f.knee, opts)] }));

test("counts 10 parallel squats and marks them parallel", () => {
  setSeed(1);
  const c = new SquatCounter();
  const { reps } = run(c, toFrames(squatSet({ reps: 10, bottom: 60 })));
  assert.equal(reps, 10);
  assert.ok(c.reps.every((r) => r.parallel), "all reps should hit parallel");
  assert.ok(c.reps.every((r) => r.depth >= 100));
});

test("counts above-parallel squats but scores their depth under 100", () => {
  setSeed(2);
  const c = new SquatCounter();
  const { reps } = run(c, toFrames(squatSet({ reps: 8, bottom: 95 })));
  assert.equal(reps, 8);
  assert.ok(c.reps.every((r) => !r.parallel && r.depth < 100 && r.depth > 40));
});

test("quarter-depth dips are rejected as too shallow", () => {
  setSeed(3);
  const c = new SquatCounter();
  const { reps, events } = run(c, toFrames(squatSet({ reps: 6, onlyDownTo: 125 })));
  assert.equal(reps, 0);
  assert.ok(events.filter((e) => e.reason === "too-shallow").length >= 5);
});

test("tiny knee bends never start a rep", () => {
  setSeed(4);
  const c = new SquatCounter();
  const { reps, events } = run(c, toFrames(squatSet({ reps: 6, onlyDownTo: 155 })));
  assert.equal(reps, 0);
  assert.equal(events.filter((e) => e.type === "rejected").length, 0);
});

test("handles heavy jitter", () => {
  setSeed(5);
  const c = new SquatCounter();
  assert.equal(run(c, toFrames(squatSet({ reps: 8, bottom: 70 }), sidePose, { jitter: 9 })).reps, 8);
});

test("fast reps (1.1 s) and slow phones (15 fps)", () => {
  setSeed(6);
  assert.equal(run(new SquatCounter(), toFrames(squatSet({ reps: 10, bottom: 70, period: 1100 }))).reps, 10);
  assert.equal(run(new SquatCounter(), toFrames(squatSet({ reps: 10, bottom: 70, fps: 15 }))).reps, 10);
});

test("a water bottle in frame is never treated as the lifter", () => {
  setSeed(7);
  const c = new SquatCounter();
  const frames = squatSet({ reps: 6, bottom: 65 }).map((f, i) => ({
    t: f.t,
    // bottle listed first on odd frames, so order can't save us
    poses: i % 2 ? [bottlePose(), sidePose(f.knee)] : [sidePose(f.knee), bottlePose()],
  }));
  assert.equal(run(c, frames).reps, 6);
  assert.equal(assessPose(bottlePose(), FRAME.width, FRAME.height).ok, false);
});

test("bottle alone (lifter out of frame) counts nothing, then lifter is picked up", () => {
  setSeed(8);
  const c = new SquatCounter();
  const empty = Array.from({ length: 150 }, (_, i) => ({ t: i * 33, poses: [bottlePose()] }));
  const r1 = run(c, empty);
  assert.equal(r1.reps, 0);
  assert.notEqual(r1.last.status, "locked");
  const later = squatSet({ reps: 4, bottom: 65 }).map((f) => ({ t: f.t + 6000, poses: [bottlePose(), sidePose(f.knee)] }));
  assert.equal(run(c, later).reps, 4);
});

test("a big bottle close to the camera is rejected too", () => {
  setSeed(9);
  assert.equal(assessPose(bottlePose({ size: 700, cy: 800 }), FRAME.width, FRAME.height).ok, false);
});

test("losing the lifter mid-rep cancels that rep but keeps the count going", () => {
  setSeed(10);
  const c = new SquatCounter();
  const set = squatSet({ reps: 5, bottom: 65, period: 3000 });
  // hide the lifter for 2 s around the bottom of rep 3
  const frames = set.map((f) => ({ t: f.t, poses: f.t > 8500 && f.t < 10300 ? [] : [sidePose(f.knee)] }));
  const { reps, events } = run(c, frames);
  assert.equal(reps, 4);
  assert.ok(events.some((e) => e.reason === "lost-tracking"));
});

test("counts squats filmed from the front", () => {
  setSeed(11);
  const c = new SquatCounter();
  const { reps, last } = run(c, toFrames(squatSet({ reps: 6, bottom: 65 }), frontPose));
  assert.equal(last.view, "front");
  assert.equal(reps, 6);
});

test("bending down without squatting (knees nearly straight) is not a rep", () => {
  setSeed(12);
  const c = new SquatCounter();
  assert.equal(run(c, toFrames(squatSet({ reps: 4, onlyDownTo: 165 }))).reps, 0);
});

test("scores slow controlled reps higher than dive-bombed ones", () => {
  setSeed(13);
  const slow = new SquatCounter();
  run(slow, toFrames(squatSet({ reps: 5, bottom: 60, period: 3200 })));
  const fast = new SquatCounter();
  run(fast, toFrames(squatSet({ reps: 5, bottom: 60, period: 1000 })));
  assert.ok(slow.summary().avgScore > fast.summary().avgScore);
});
