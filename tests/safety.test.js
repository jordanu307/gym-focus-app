import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { cleanWorkout, forOnline, safePicture } from "../src/lib/clean.js";
import { accountAge, birthdayOf } from "../src/lib/age.js";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const lift = { id: "w1", title: "Push day", startedAt: 1767200000000, endedAt: 1767203600000, unit: "kg", plannedSets: 2, notes: "hurt my shoulder", heart: { avg: 130 }, secret: "x",
  timelapse: { video: true, seconds: 15, chunks: 4, clipPath: "me/w1.mp4" },
  exercises: [{ key: "k", exId: "bench-bb", restSec: 150, notes: "elbows in", superset: "A", timed: true, sets: [{ key: "s", type: "warmup", weight: 60, reps: 8, seconds: null, done: true, doneAt: 1767200100000, rpe: 8, miles: 1.5, other: 1 }] }] };

test("what goes online is the numbers, never notes, heart rate or anything unlisted", () => {
  const row = forOnline(lift), all = JSON.stringify(row);
  for (const word of ["shoulder", "elbows", "heart", "secret", "clipPath", "chunks", "other"]) assert.ok(!all.includes(word), word);
  assert.deepEqual(row.timelapse, { video: true, seconds: 15 });
  assert.deepEqual(row.exercises[0].sets[0], { key: "s", type: "warmup", weight: 60, reps: 8, seconds: null, miles: 1.5, rpe: 8, done: true, doneAt: 1767200100000 });
  assert.equal(row.unit, "kg"); assert.equal(row.exercises[0].superset, "A"); assert.equal(row.exercises[0].timed, true);
});
test("a broken or nasty workout from someone else becomes a plain one", () => {
  for (const bad of [null, 5, "x", [], {}, { exercises: "no" }, { exercises: [null, 4, { sets: [null, "a", {}] }] }, { startedAt: "soon", title: { a: 1 } }]) {
    const w = cleanWorkout(bad, "id1");
    assert.equal(w.id, "id1"); assert.equal(typeof w.title, "string"); assert.ok(Number.isFinite(w.startedAt) && Array.isArray(w.exercises));
    for (const e of w.exercises) { assert.equal(typeof e.exId, "string"); for (const s of e.sets) assert.ok(["normal"].includes(s.type) && s.done === false); }
  }
  const w = cleanWorkout({ title: "x".repeat(9999), unit: "stone", visibility: "all", exercises: Array.from({ length: 999 }, () => ({ exId: "<img src=x>", sets: [{ weight: 1e99, reps: -4, type: "evil", done: "yes" }] })) }, "id2");
  assert.equal(w.title.length, 80); assert.equal(w.unit, "lb"); assert.equal(w.exercises.length, 100); assert.equal(w.exercises[0].exId, "unknown");
  assert.deepEqual(w.exercises[0].sets[0], { key: "s0", type: "normal", weight: 5000, reps: 0, seconds: null, done: false });
});
test("cleaning twice changes nothing", () => { const once = cleanWorkout(lift); assert.deepEqual(cleanWorkout(once), once); });
test("a profile picture can't be a link", () => {
  assert.ok(safePicture("data:image/jpeg;base64,/9j/4AAQ"));
  for (const bad of ["https://evil.example/a.png", "//evil.example/a.png", "javascript:alert(1)", "data:image/svg+xml;base64,PHN2Zz4=", "data:image/png;base64,AAAA\" onerror=\"x", null, 5, {}]) assert.equal(safePicture(bad), null);
});
test("accounts start at 13", () => {
  const now = new Date(2026, 11, 31, 12).getTime(), born = (year, month, day) => ({ birthday: birthdayOf({ year, month, day }) });
  assert.equal(accountAge({}, now), "ask"); assert.equal(accountAge(born(2013, 12, 31), now), "ok"); assert.equal(accountAge(born(2014, 1, 1), now), "young"); assert.equal(accountAge(born(2009, 5, 4), now), "ok");
  assert.equal(birthdayOf({ year: 2010, month: 2, day: 31 }), ""); assert.equal(birthdayOf({ year: 2010, month: 2 }), "");
});
test("nothing in the app points at a place it shouldn't", () => {
  const files = readdirSync(new URL("../src", import.meta.url), { recursive: true }).filter((f) => /\.(js|jsx|css)$/.test(f) && !/^data/.test(f)); // data has links to sources you can tap
  const allowed = /^https:\/\/(jordanu307\.github\.io|lznnwetlyyshqgngfgef\.supabase\.co|www\.youtube(-nocookie)?\.com|www\.w3\.org|github\.com|instagram\.com|www\.instagram\.com|www\.tiktok\.com|ymove\.app|doi\.org|pubmed\.ncbi\.nlm\.nih\.gov)/;
  for (const f of files) {
    const s = read("src/" + f);
    assert.ok(!/dangerouslySetInnerHTML|\.innerHTML\s*=|\beval\(|new Function\(|document\.write/.test(s), f);
    if (/\.jsx?$/.test(f)) for (const [url] of s.replace(/^\s*(\/\/|\*).*$/gm, "").matchAll(/https?:\/\/[^\s"'`)<]+/g)) assert.ok(allowed.test(url), `${f}: ${url}`);
  }
});
test("the publish steps are pinned, and only the last one may publish", () => {
  const y = read(".github/workflows/deploy.yml");
  for (const [, ref] of y.matchAll(/uses: \S+@(\S+)/g)) assert.match(ref, /^[0-9a-f]{40}$/);
  assert.ok(/npm ci --ignore-scripts/.test(y)); assert.ok(y.indexOf("pages: write") > y.indexOf("needs: build"));
  assert.ok(existsSync(new URL("../public/terms.html", import.meta.url)));
});
test("the finished app loads its styles in the order they're listed", { skip: !existsSync(new URL("../dist/index.html", import.meta.url)) && "run npm run build first" }, () => {
  const html = read("dist/index.html"), css = [...html.matchAll(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"/g)].map(([, f]) => read("dist/" + f)).join("");
  // One rule that only lives in each file. Newer files come later, so they win.
  const at = [".resume-card{", ".coach .coach-move summary{", ".screen.exercise-view", "text-align-last:right", ".coach-card,.home .coach-card{", ".oops{"].map((x) => [x, css.indexOf(x)]);
  for (const [x, i] of at) assert.ok(i >= 0, x + " is missing");
  const order = at.map(([, i]) => i); assert.deepEqual(order, [...order].sort((a, b) => a - b));
});
