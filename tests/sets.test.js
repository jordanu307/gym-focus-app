// Filling sets from the first one, kinds of sets, smarter rest, tips after a bad set, and dimming.
import test from "node:test";
import assert from "node:assert/strict";
import { carryOn, changeType } from "../src/lib/quicklog.js";
import { SET_TYPES, cleanType, lighter } from "../src/lib/settypes.js";
import { recommendedRest, restAfter } from "../src/lib/rest.js";
import { nudge } from "../src/lib/nudge.js";
import { dimAfter, dimValue, shouldDim } from "../src/lib/dim.js";
import { cleanWorkout } from "../src/lib/clean.js";
import { findPRs, exerciseTarget, workoutVolume } from "../src/lib/stats.js";
import { restByExercise, restQuality } from "../src/lib/grade.js";
import { findExercise } from "../src/data/exercises.js";

const find = (id) => findExercise(id);
const S = (key, weight = null, reps = null, more = {}) => ({ key, type: "normal", weight, reps, seconds: null, done: false, ...more });
const four = () => ["a", "b", "c", "d"].map((k) => S(k));
const show = (sets) => sets.map((s) => `${s.weight ?? "-"}x${s.reps ?? "-"}`).join(" ");

test("the first set fills the rest", () => {
  let s = four(); for (const n of [1, 10, 100]) s = carryOn(s, "a", { weight: n }, "lb"); s = carryOn(carryOn(s, "a", { reps: 1 }, "lb"), "a", { reps: 10 }, "lb");
  assert.equal(show(s), "100x10 100x10 100x10 100x10");
  s = carryOn(s, "c", { weight: 110 }, "lb"); assert.equal(show(s), "100x10 100x10 110x10 110x10", "a change moves the ones after it");
  s = carryOn(s, "a", { weight: 105 }, "lb"); assert.equal(show(s), "105x10 105x10 110x10 110x10", "and stops at a set you changed yourself");
  s = carryOn(carryOn(s, "a", { weight: null }, "lb"), "a", { weight: 90 }, "lb"); assert.equal(show(s), "90x10 90x10 110x10 110x10", "clearing the box and typing again still works");
  assert.equal(show(carryOn(s, "b", { reps: 5 }, "lb")), "90x10 90x5 110x10 110x10", "one rough set doesn't lower the goal for the rest");
});
test("ticked sets, warm-ups and drop sets", () => {
  const s = [S("w", 45, 10, { type: "warmup" }), S("a"), S("b", 80, 9, { done: true }), S("c"), S("d", null, null, { type: "drop" }), S("e", null, null, { type: "drop" })];
  const out = carryOn(carryOn(s, "a", { weight: 100 }, "lb"), "a", { reps: 8 }, "lb");
  assert.equal(show(out), "45x10 100x8 80x9 100x8 80x- 60x-", "each drop is lighter than the one before, and you count its reps yourself");
  assert.equal(show(carryOn(s, "w", { weight: 65 }, "lb")), "65x10 -x- 80x9 -x- -x- -x-", "a warm-up's weight stays in the warm-up");
  assert.equal(show(carryOn(out, "a", { weight: 120 }, "lb")), "45x10 120x8 80x9 120x8 95x- 75x-"); assert.deepEqual(carryOn(s, "nope", { weight: 5 }, "lb"), s);
});
test("picking a kind of set", () => {
  const s = [S("a", 100, 10, { done: true }), S("b", 100, 10), S("c", 100, 10)], drop = changeType(s, "c", "drop", "lb");
  assert.equal(drop[2].weight, 80); assert.equal(changeType(drop, "c", "normal", "lb")[2].weight, 100, "and back"); assert.equal(changeType(s, "c", "backoff", "lb")[2].weight, 85);
  assert.equal(changeType([S("a", 100, 10), S("b", 70, 10)], "b", "drop", "lb")[1].weight, 70, "a weight you typed stays"); assert.equal(changeType(s, "b", "failure", "lb")[1].weight, 100);
  assert.equal(lighter(12.5, "drop", "lb"), 10); assert.equal(lighter(2.5, "drop", "kg"), 2.5); assert.equal(lighter(null, "drop"), null); assert.equal(lighter(100, "normal"), 100);
  for (const t of SET_TYPES) assert.ok(t.name && t.how && cleanType(t.id) === t.id); assert.equal(cleanType("<b>"), "normal"); assert.equal(new Set(SET_TYPES.map((t) => t.label)).size, SET_TYPES.length);
});

const at = Date.UTC(2026, 11, 1), W = (i, sets, exId = "bench-bb") => ({ id: "w" + i, title: "x", startedAt: at + i * 864e5, endedAt: at + i * 864e5 + 36e5, unit: "lb", exercises: [{ key: "k", exId, sets: sets.map((s, n) => ({ ...s, done: true, doneAt: at + i * 864e5 + n * 18e4 })) }] });
test("half reps and drop sets don't fool records or targets", () => {
  const old = W(0, [S("a", 135, 8)]); assert.equal(findPRs(W(1, [S("a", 225, 8, { type: "partial" })]), [old]).length, 0); assert.ok(findPRs(W(1, [S("a", 225, 8)]), [old]).length);
  assert.equal(workoutVolume(W(1, [S("a", 100, 10, { type: "partial" })])), 1000, "they still count as work");
  const adult = { unit: "lb", coach: { goal: "muscle", experience: "regular", metrics: { units: "us", age: "25" } } }, t = (sets) => exerciseTarget(find("bench-bb"), [W(1, sets)], adult, at + 2 * 864e5).text;
  assert.equal(t([S("a", 135, 9), S("b", 135, 9), S("c", 95, 20, { type: "restpause" }), S("d", 95, 20, { type: "slow" }), S("e", 95, 20, { type: "backoff" })]), t([S("a", 135, 9), S("b", 135, 9)]));
  const round = cleanWorkout(W(1, [S("a", 100, 10, { type: "restpause" }), S("b", 100, 10, { type: "junk" })]), "w1"); assert.deepEqual(round.exercises[0].sets.map((s) => s.type), ["restpause", "normal"]);
});

const P = { suggestRest: true, restByEx: {}, restSec: 90 }, done = (...a) => ({ ...S(...a), done: true });
const rest = (exId, sets, n = sets.length - 1, profile = P, others = []) => { const ex = { key: "k", exId, restSec: 75, sets: [...sets, ...[S("z")]] }; return restAfter({ exercises: [...others, ex], ex, set: ex.sets[n], profile, find }); };
test("rest grows when the sets get hard, and stays short when they aren't", () => {
  assert.equal(recommendedRest(find("incline-bench-db")), 150, "dumbbell presses are as tiring as barbell ones"); assert.equal(recommendedRest(find("bench-db")), 150); assert.equal(recommendedRest(find("shoulder-press-db")), 150); assert.equal(recommendedRest(find("pull-up")), 150);
  const usual = rest("incline-bench-db", [done("a", 50, 10)]); assert.equal(usual, 150);
  const third = rest("incline-bench-db", [done("a", 50, 10), done("b", 50, 10), done("c", 50, 10)]); assert.ok(third > usual);
  const hard = rest("incline-bench-db", [done("a", 50, 10), done("b", 50, 10), { ...done("c", 50, 10), type: "failure" }]); assert.ok(hard >= 180 && hard > third, String(hard));
  assert.ok(rest("incline-bench-db", [done("a", 50, 10), done("b", 50, 7)]) > usual, "reps fell"); assert.equal(rest("incline-bench-db", [done("a", 50, 10), done("b", 50, 5)]), 180, "once, not twice"); assert.ok(rest("bench-bb", [done("a", 225, 3)]) > rest("bench-bb", [done("a", 185, 10)]), "heavy");
  const long = [{ key: "o", exId: "row-bb", sets: Array.from({ length: 18 }, (_, i) => done("o" + i, 50, 10)) }]; assert.ok(rest("incline-bench-db", [done("a", 50, 10)], 0, P, long) > usual, "late in the workout"); assert.ok(rest("curl-db", [done("a", 20, 10)], 0, P, long) > 75);
  assert.equal(rest("incline-bench-db", [{ ...done("w", 20, 10), type: "warmup" }]), 60);
});
test("rest never runs away, and your own choice always wins", () => {
  for (const id of ["squat-bb", "bench-bb", "incline-bench-db", "lat-pulldown", "leg-ext", "curl-db", "crunch"]) {
    const base = recommendedRest(find(id)), worst = rest(id, [done("a", 200, 9), done("b", 200, 7), { ...done("c", 200, 3), type: "failure", rpe: 10 }], 2, P, [{ key: "o", exId: "row-bb", sets: Array.from({ length: 30 }, (_, i) => done("o" + i, 50, 10)) }]);
    assert.ok(worst >= base && worst <= Math.min(300, base * 1.5 + 8) && worst % 15 === 0, `${id} ${worst}`); assert.equal(restQuality(worst, base) > 0.97, true, `${id}: following the timer never costs points`);
  }
  assert.equal(rest("incline-bench-db", [{ ...done("a", 50, 10), type: "failure" }], 0, { ...P, restByEx: { "incline-bench-db": 75 } }), 75); assert.equal(rest("incline-bench-db", [{ ...done("a", 50, 10), type: "failure" }], 0, { ...P, suggestRest: false }), 75);
  assert.equal(rest("treadmill", [done("a")]), 0);
});
test("no rest before a drop set, and 15 seconds before rest-pause", () => {
  const ex = (type, more = {}) => ({ key: "k", exId: "curl-db", restSec: 75, sets: [done("a", 30, 10), S("b", 25, null, { type })], ...more }), go = (x, all = [x]) => restAfter({ exercises: all, ex: x, set: x.sets[0], profile: P, find });
  assert.equal(go(ex("drop")), 0); assert.equal(go(ex("restpause")), 15); const pair = [ex("normal", { superset: "A" }), { key: "m", exId: "bench-bb", superset: "A", sets: [done("q", 135, 8)] }]; assert.ok(go(pair[0], pair) >= 150, "a superset rests for its biggest lift");
  const w = { ...W(0, []), exercises: [{ key: "k", exId: "curl-db", sets: [done("a", 30, 10), { ...done("b", 25, 8), type: "drop" }, { ...done("c", 20, 8), type: "drop" }].map((s, i) => ({ ...s, doneAt: at + 6e5 + i * 4e4 })) }] }, [r] = restByExercise(w, find);
  assert.equal(restQuality(r.sec, r.rec), 1, "drop sets aren't marked down for short rests");
});

const tip = (sets, { exId = "incline-bench-db", last = null, adult = true, rest = 150, gap = 190 } = {}) => {
  const mine = sets.map((s, i) => ({ ...s, done: true, doneAt: at + i * gap * 1000 })), ex = { key: "k", exId, sets: [...mine, S("z")] }; return nudge({ ex, e: find(exId), set: mine.at(-1), last, unit: "lb", rest, adult });
};
test("tips only when something went wrong", () => {
  for (const fine of [[done("a", 50, 10)], [done("a", 50, 10), done("b", 50, 9)], [done("a", 50, 10), done("b", 50, 8)], [done("a", 60, 8), done("b", 50, 5)], [done("a", 50, 12), done("b", 50, 9)], [done("a", 50, 12), done("b", 55, 12)], [done("a", 50, 10), { ...done("b", 40, 4), type: "drop" }]]) assert.equal(tip(fine), null, show(fine));
  const t = tip([done("a", 100, 10), done("b", 100, 6)], { exId: "bench-bb" }); assert.equal(t.kind, "lighter"); assert.equal(t.weight, 90); assert.match(t.yes, /90 lb/);
  assert.equal(tip([done("a", 100, 10), done("b", 100, 4)], { exId: "bench-bb" }).weight, 85); assert.equal(tip([done("a", 25, 10), done("b", 25, 6)]).weight, 22.5);
  assert.equal(tip([done("a", 100, 10), done("b", 100, 6)], { gap: 90 }).kind, "rest", "a rest you skipped is the reason, not the weight"); assert.equal(tip([done("a", 100, 10), done("b", 100, 6)], { gap: 2 }).kind, "lighter", "ticked late, so the rest is unknown"); assert.equal(tip([done("a", null, 12), done("b", null, 6)], { exId: "push-up" }).reps, 6);
  const jump = tip([done("a", 185, 4)], { exId: "bench-bb", last: { weight: 155, reps: 9 } }); assert.equal(jump.weight, 155); assert.equal(tip([done("a", 155, 4)], { exId: "bench-bb", last: { weight: 155, reps: 9 } }), null);
});
test("more weight is only suggested to adults, and never a big jump", () => {
  const easy = [done("a", 100, 16), done("b", 100, 17)]; assert.equal(tip(easy, { exId: "bench-bb" }).weight, 105); assert.equal(tip(easy, { exId: "bench-bb", adult: false }), null);
  assert.equal(tip(easy.map((s) => ({ ...s, weight: 10 })), { exId: "bench-bb" }), null, "10 to 12.5 is a 25% jump"); assert.equal(tip([done("a", 15, 16), done("b", 15, 16)], { exId: "lateral-raise-db" }), null, "high reps are normal on small lifts");
  const over = { key: "k", exId: "bench-bb", sets: [done("a", 100, 10), done("b", 100, 4)] }; assert.equal(nudge({ ex: over, e: find("bench-bb"), set: over.sets[1], unit: "lb", rest: 150, adult: true }), null, "nothing left to change");
});

test("dimming is always on and can't get stuck", () => {
  assert.equal(dimValue({}), 10); assert.equal(dimValue({ dimSec: 0 }), 10, "the old Never"); assert.equal(dimValue({ dimSec: 20 }), 15); assert.equal(dimValue({ dimSec: 60 }), 60);
  assert.equal(dimAfter({}), 10); assert.equal(dimAfter({}, { menu: true }), 30); assert.equal(dimAfter({ dimSec: 120 }, { menu: true }), 120); assert.equal(dimAfter({}, { reading: true }), 60);
  const now = 1e6, dim = (since, left) => shouldDim({ now, touched: now - since * 1000, after: 10, restEnds: left == null ? null : now + left * 1000 });
  assert.equal(dim(9), false); assert.equal(dim(10), true); assert.equal(dim(10, 60), true); assert.equal(dim(10, 5), false, "bright for the last seconds of a rest"); assert.equal(dim(500), true);
});
