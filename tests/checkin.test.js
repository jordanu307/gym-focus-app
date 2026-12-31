import test from "node:test";
import assert from "node:assert/strict";
import { freshCheckIn } from "../src/lib/checkin.js";
test("a check-in lasts two days, then it's forgotten", () => {
  const now = 1e12, saved = { at: now - 30 * 3600e3, sore: ["chest"], pain: true, feel: "much" };
  assert.deepEqual(freshCheckIn(saved, now), { sore: ["chest"], pain: true, feel: "much" });
  assert.deepEqual(freshCheckIn({ ...saved, at: now - 49 * 3600e3 }, now), { sore: [], pain: false, feel: "" });
  assert.deepEqual(freshCheckIn(undefined, now), { sore: [], pain: false, feel: "" });
});
