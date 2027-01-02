import test from "node:test";
import assert from "node:assert/strict";
import { filmedSeconds, forVideo, LONGEST, MAX_FRAMES, paceFor, paceVideo, playbackFps, videoSeconds } from "../src/lib/timelapse.js";

test("a timelapse is never over 17 seconds, never a blink, and longer filming is never a shorter video", () => {
  const at = (minutes) => Math.round(videoSeconds(minutes * 60) * 10) / 10;
  assert.deepEqual([at(.25), at(1), at(10), at(60), at(120), at(300)], [4, 6.9, 11.8, 15.5, 17, 17]);
  let last = 0; for (let s = 0; s < 6 * 3600; s += 7) { const v = videoSeconds(s); assert.ok(v >= 3 && v <= LONGEST && v >= last, `${s}s: ${v}`); last = v; }
  // Everything is sped up, so it always looks like a timelapse.
  for (const s of [8, 15, 30, 60, 600, 7200]) assert.ok(s / videoSeconds(s) > 2, `${s}s plays at ${s / videoSeconds(s)}x`);
});

test("whatever you film, the photos fill the video smoothly", () => {
  // Like the camera: a photo at every pace, half of them dropped at the limit.
  for (const filmed of [20, 60, 110, 115, 300, 900, 2700, 3600, 7200, 10800]) {
    let frames = 0, step = 0; for (let t = 0; t < filmed; t += paceFor(step)) if (++frames >= MAX_FRAMES) { frames = Math.ceil(frames / 2); step++; }
    const t = { frames, step }, close = filmedSeconds(t), photos = forVideo(Array.from({ length: frames }, (_, i) => i), close), fps = playbackFps(photos.length, close);
    assert.ok(Math.abs(close - filmed) / filmed < .05, `${filmed}: ${close}`); assert.ok(fps >= 12 && fps <= 30.1, `${filmed}s: ${fps} pictures a second`);
    assert.ok(photos.length / fps <= LONGEST + .01); assert.ok(photos.every((x, i) => !i || x > photos[i - 1])); assert.equal(photos[0], 0);
  }
});

test("older videos stay between 3 and 17 seconds in the player", () => {
  const shown = (duration) => { const v = { duration }; paceVideo(v); return duration / v.playbackRate; };
  assert.deepEqual([shown(1.5), shown(3), shown(12), shown(17), shown(34)], [3, 3, 12, 17, 17]);
});
