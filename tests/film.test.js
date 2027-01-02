import test from "node:test";
import assert from "node:assert/strict";
import { clampZoom, cropBox, findWideLens, litStop, snapZoom, splitZoom, zoomStops } from "../src/lib/lens.js";
import { onNow, setLabel, stepBy, suggestSet, weightStep } from "../src/lib/quicklog.js";

test("0.5× is only offered on the back camera, and only when the phone has that lens", () => {
  assert.deepEqual(zoomStops("environment", true), [0.5, 1, 2, 3]);
  assert.deepEqual(zoomStops("environment", false), [1, 2, 3]);
  assert.deepEqual(zoomStops("user", true), [1, 2]);
  assert.equal(clampZoom(0.2, true), 0.5);
  assert.equal(clampZoom(0.2, false), 1);
  assert.equal(clampZoom(9, true), 3);
});

test("zooming picks the lens and crops the rest", () => {
  assert.deepEqual(splitZoom(0.5), { base: 0.5, crop: 1 });
  assert.deepEqual(splitZoom(0.8), { base: 0.5, crop: 1.6 });
  assert.deepEqual(splitZoom(1), { base: 1, crop: 1 });
  assert.deepEqual(splitZoom(2), { base: 1, crop: 2 });
});

test("photos keep their shape: the crop is centered and never stretched", () => {
  assert.deepEqual(cropBox(1080, 1920, 1), { x: 0, y: 0, w: 1080, h: 1920 });
  assert.deepEqual(cropBox(1080, 1920, 2), { x: 270, y: 480, w: 540, h: 960 });
  // Turning the phone sideways mid-workout crops to the first photo's shape.
  const b = cropBox(1920, 1080, 1, 608, 1080);
  assert.ok(Math.abs(b.w / b.h - 608 / 1080) < 1e-9 && b.h === 1080 && b.x > 0);
});

test("a pinch lands on round numbers and lights the right button", () => {
  const stops = [0.5, 1, 2, 3];
  assert.equal(snapZoom(1.05, stops), 1);
  assert.equal(snapZoom(1.62, stops), 1.6);
  assert.equal(snapZoom(0.53, stops), 0.5);
  assert.equal(litStop(1.6, stops), 1);
  assert.equal(litStop(0.7, stops), 0.5);
  assert.equal(litStop(3, stops), 3);
});

test("finds the back ultra-wide lens, never the front one", () => {
  const cam = (label, kind = "videoinput") => ({ kind, label, deviceId: label });
  assert.equal(findWideLens([cam("Front Camera"), cam("Back Camera"), cam("Back Ultra Wide Camera")]).label, "Back Ultra Wide Camera");
  assert.equal(findWideLens([cam("Front Ultra Wide Camera"), cam("Back Camera")]), null);
  assert.equal(findWideLens([cam("camera2 0, facing back"), cam("Ultra Wide Mic", "audioinput")]), null);
});

const s = (o = {}) => ({ type: "normal", weight: null, reps: null, seconds: null, done: false, ...o });
test("the current exercise is the one you touched, then the next with sets left", () => {
  const a = { key: "a", sets: [s({ done: true })] }, b = { key: "b", sets: [s()] }, c = { key: "c", sets: [s()] };
  assert.equal(onNow([a, b, c], "c").key, "c");
  assert.equal(onNow([a, b, c], "a").key, "b");
  assert.equal(onNow([b, a], "a").key, "b");
  assert.equal(onNow([a, b, c], null).key, "b");
  assert.equal(onNow([a], "a"), null);
  assert.equal(onNow([], null), null);
});

test("suggested numbers start from last time and follow what you change today", () => {
  const last = { weight: 165, reps: 8 };
  assert.deepEqual(suggestSet(s(), null, last, null), { weight: 165, reps: 8, seconds: null, miles: null });
  // 5 lb heavier on set 1 carries on.
  assert.equal(suggestSet(s(), { weight: 170, reps: 8 }, last, last).weight, 170);
  // Climbing sets keep climbing.
  assert.equal(suggestSet(s(), { weight: 140, reps: 8 }, { weight: 155, reps: 6 }, { weight: 135, reps: 8 }).weight, 160);
  assert.equal(suggestSet(s(), { weight: 140, reps: 8 }, { weight: 155, reps: 6 }, { weight: 135, reps: 8 }).reps, 6);
  // No history: repeat the set you just did. Numbers you typed always win.
  assert.deepEqual(suggestSet(s(), { weight: 50, reps: 12, seconds: null }, null, null), { weight: 50, reps: 12, seconds: null, miles: null });
  assert.equal(suggestSet(s({ weight: 95 }), { weight: 50 }, last, last).weight, 95);
  assert.equal(suggestSet(s(), null, null, null).weight, null);
});

test("sets are counted like the sets table: warm-ups aren't numbered", () => {
  const w = s({ type: "warmup" }), sets = [w, s(), s({ type: "drop" })];
  assert.equal(setLabel(sets, 0), "Warm-up");
  assert.equal(setLabel(sets, 1), "Set 1 of 2");
  assert.equal(setLabel(sets, 2), "Set 2 of 2");
  assert.equal(setLabel([w, s({ type: "warmup" }), s()], 1), "Warm-up 2 of 2");
});

test("plus and minus move to the next clean step", () => {
  assert.equal(stepBy(165, 5, 1), 170);
  assert.equal(stepBy(137, 5, 1), 140);
  assert.equal(stepBy(137, 5, -1), 135);
  assert.equal(stepBy(0, 5, -1), 0);
  assert.equal(stepBy(62.5, 2.5, -1), 60);
  assert.equal(stepBy(null, 1, 1, 8), 8);
  assert.equal(weightStep("kg"), 2.5);
  assert.equal(weightStep("lb"), 2.5);
});
