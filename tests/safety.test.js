import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { cleanBackup, cleanWorkout, forOnline, mergeBackups, safePicture } from "../src/lib/clean.js";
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
  assert.deepEqual(w.exercises[0].sets[0], { key: "s0", type: "normal", weight: 1400, reps: 0, seconds: null, done: false });
});
test("cleaning twice changes nothing", () => { const once = cleanWorkout(lift); assert.deepEqual(cleanWorkout(once), once); });
test("a profile picture can't be a link", () => {
  assert.ok(safePicture("data:image/jpeg;base64,/9j/4AAQ"));
  for (const bad of ["https://evil.example/a.png", "//evil.example/a.png", "javascript:alert(1)", "data:image/svg+xml;base64,PHN2Zz4=", "data:image/png;base64,AAAA\" onerror=\"x", null, 5, {}]) assert.equal(safePicture(bad), null);
});
const phone = (over = {}, profile = {}) => ({ workouts: [lift], active: { x: 1 }, customExercises: [{ id: "custom-abc12", name: "Cable thing", muscle: "back", target: "Lats", equipment: "Cable", kind: "weight", custom: true }],
  routines: [{ id: "r1", name: "My day", exercises: [{ exId: "bench-bb", restSec: 120, superset: "A", sets: [{ type: "warmup" }, { type: "normal" }] }] }], ...over,
  profile: { name: "Jo", photo: "data:x", birthday: "2009-01-01", metrics: { weight: "150" }, checkIn: { sore: ["quads"] }, stretchDays: ["x"], weekGoal: 4, build: ["arms"], restByEx: { "bench-bb": 200 }, split: { id: "upper", auto: true, days: [{ name: "Upper A", muscles: ["chest"], turn: 0 }] }, coach: { goal: "muscle", experience: "regular", metrics: { weight: "150", age: "17" } }, ...profile } });
test("the backup has routines and settings, and nothing about your body or your day", () => {
  const b = cleanBackup(phone()), all = JSON.stringify(b);
  for (const word of ["2009", "150", "quads", "stretchDays", "photo", "metrics", "shoulder", "active", "workouts", "\"Jo\""]) assert.ok(!all.includes(word), word);
  assert.deepEqual(b.routines, phone().routines); assert.equal(b.profile.split.days[0].name, "Upper A"); assert.deepEqual(b.profile.coach, { goal: "muscle", experience: "regular" }); assert.equal(b.customExercises[0].name, "Cable thing");
  assert.deepEqual(cleanBackup(b), b, "cleaning twice changes nothing");
});
test("a broken or nasty backup becomes a safe one", () => {
  for (const bad of [null, 5, [], { routines: 4, profile: "x", customExercises: [null, { id: "../x" }] }, { routines: [{ exercises: [{ exId: "<img>" }] }] }]) assert.deepEqual(cleanBackup(bad), { routines: [], customExercises: [], profile: {} });
  const deep = JSON.parse('{"profile":{"__proto__":{"x":1},"restByEx":{"__proto__":{"evil":1},"a":1},"weekGoal":4,"evil":1}}'); assert.deepEqual(cleanBackup(deep).profile, { weekGoal: 4, restByEx: { a: 1 } }); assert.equal({}.evil, undefined);
});
test("two phones put together lose nothing you made", () => {
  const spotter = (id, name, exId) => ({ id, name, fromSplit: exId, exercises: [{ exId, restSec: 90, sets: [{ type: "normal" }] }] });
  const a = cleanBackup(phone({ routines: [spotter("n1", "Upper A", "row-bb"), ...phone().routines] })), b = cleanBackup(phone({ routines: [spotter("o1", "Upper A", "bench-db"), { ...spotter("o2", "Leg day", "squat-bb"), fromSplit: "changed" }, { ...phone().routines[0], id: "r9", name: "Old favorite" }, { ...phone().routines[0], id: "r8" }] }, { weekGoal: 2, theme: "dark", restByEx: { "squat-bb": 180 } }));
  const m = mergeBackups(a, b); assert.deepEqual(m.routines.map((r) => r.id), ["n1", "r1", "o2", "r9"]); assert.equal(m.profile.weekGoal, 4); assert.equal(m.profile.theme, "dark"); assert.deepEqual(m.profile.restByEx, { "squat-bb": 180, "bench-bb": 200 });
  // A new phone with nothing on it gets everything.
  const empty = cleanBackup({ routines: [], customExercises: [], profile: { unit: "lb", weekGoal: 3 } }), back = mergeBackups(empty, b); assert.deepEqual(back.routines, b.routines); assert.equal(back.profile.weekGoal, 2); assert.equal(back.customExercises.length, 1);
});
test("accounts start at 13", () => {
  const now = new Date(2026, 11, 31, 12).getTime(), born = (year, month, day) => ({ birthday: birthdayOf({ year, month, day }) });
  assert.equal(accountAge({}, now), "ask"); assert.equal(accountAge(born(2013, 12, 31), now), "ok"); assert.equal(accountAge(born(2014, 1, 1), now), "young"); assert.equal(accountAge(born(2009, 5, 4), now), "ok");
  assert.equal(birthdayOf({ year: 2010, month: 2, day: 31 }), ""); assert.equal(birthdayOf({ year: 2010, month: 2 }), "");
});
test("nothing in the app points at a place it shouldn't", () => {
  const files = readdirSync(new URL("../src", import.meta.url), { recursive: true }).filter((f) => /\.(js|jsx|css)$/.test(f) && !/^data/.test(f)); // data has links to sources you can tap
  const allowed = /^https:\/\/(jordanu307\.github\.io|lznnwetlyyshqgngfgef\.supabase\.co|www\.w3\.org|github\.com|instagram\.com|www\.instagram\.com|www\.tiktok\.com|ymove\.app|doi\.org|pubmed\.ncbi\.nlm\.nih\.gov|pmc\.ncbi\.nlm\.nih\.gov|acsm\.org|sportrxiv\.org)/;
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
  const at = [".rest-bar.ending{", ".coach .coach-move summary{", ".screen.exercise-view", "text-align-last:right", ".coach-card,.home .coach-card{", ".oops{"].map((x) => [x, css.indexOf(x)]);
  for (const [x, i] of at) assert.ok(i >= 0, x + " is missing");
  const order = at.map(([, i]) => i); assert.deepEqual(order, [...order].sort((a, b) => a - b));
});
test("rest days are backed up as plain dates, and two phones keep both lists", () => {
  const b = (restDays) => cleanBackup({ profile: { restDays } });
  assert.deepEqual(b(["2027-01-02", "2027-01-02", "<b>", 4, "2026-12-30", "2027-02-31"]).profile.restDays, ["2026-12-30", "2027-01-02"]);
  assert.deepEqual(b("no").profile, {}); assert.deepEqual(b([]).profile.restDays, [], "taking the last one away is saved too");
  assert.deepEqual(mergeBackups(b(["2027-01-01"]), b(["2026-12-30"])).profile.restDays, ["2026-12-30", "2027-01-01"]);
});
