import test from "node:test";
import assert from "node:assert/strict";
import { playbackFps, paceVideo } from "../src/lib/timelapse.js";

test("short clips get time to play, long clips keep the original limit", () => {
  assert.equal(40 / playbackFps(40), 8);
  assert.equal(37 / playbackFps(37), 8);
  assert.equal(450 / playbackFps(450), 15);
  const old = { duration: 2 };
  paceVideo(old);
  assert.equal(old.duration / old.playbackRate, 7.5);
});
