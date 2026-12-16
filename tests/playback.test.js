import test from "node:test";
import assert from "node:assert/strict";
import { playbackFps, paceVideo } from "../src/lib/timelapse.js";

test("timelapses adapt to a twelve second target with a floor for sparse captures", () => {
  assert.equal(40 / playbackFps(40), 12);
  assert.equal(37 / playbackFps(37), 12);
  assert.equal(450 / playbackFps(450), 12);
  const old = { duration: 2 };
  paceVideo(old);
  assert.equal(old.duration / old.playbackRate, 8);
});
