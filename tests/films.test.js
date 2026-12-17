import { library } from "../src/data/stretches.js";
import { movements } from "../src/lib/stats.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { filmFor, films, stretchFilms } from "../src/data/films.js";
import { referenceFor } from "../src/data/references.js";
import { CURATED, EXERCISES, findExercise } from "../src/data/exercises.js";

test("every local demo has a source, matching equipment and unique exercises", () => {
  const dir = new URL("../public/forms/", import.meta.url);
  const credits = readFileSync(new URL("credits.txt", dir), "utf8");
  const seen = new Set();
  assert.equal(readdirSync(dir).filter(f => f.endsWith(".mp4")).length, films.length);
  for (const [id, equipment, keys] of films) {
    assert.ok(credits.includes(`\n${id}.mp4  `));
    assert.ok(readFileSync(new URL(id + ".jpg", dir)).length > 0);
    assert.equal(readFileSync(new URL(id + ".mp4", dir)).toString("ascii", 4, 8), "ftyp");
    for (const key of keys) {
      const e = findExercise(key);
      assert.equal(e.equipment, equipment, key);
      assert.equal(filmFor(e).id, id);
      assert.ok(!seen.has(key), key);
      seen.add(key);
    }
  }
});

test("similar names, custom lifts and different equipment cannot inherit a film", () => {
  const bench = findExercise("bench-bb");
  assert.notEqual(filmFor(bench).id, filmFor(findExercise("bench-db")).id);
  for (const change of [{ id: "other" }, { custom: true }, { equipment: "Machine" }])
    assert.equal(filmFor({ ...bench, ...change }), undefined);
});

test("daily suggestions keep their filmed demonstrations", () => {
  const options = movements.flatMap(row => row.slice(2));
  const missing = options.filter(id => !filmFor(findExercise(id)));
  // Reviewed footage for this one switches to a different exercise.
  assert.deepEqual(missing.filter(id => id !== "fx-butt_lift_bridge"), []);
});

test("each stretch video has a matching guide, still and source", () => {
  const dir = new URL("../public/forms/stretch/", import.meta.url);
  const credits = readFileSync(new URL("../credits.txt", dir), "utf8");
  assert.equal(readdirSync(dir).filter(f => f.endsWith(".mp4")).length, Object.keys(stretchFilms).length);
  for (const [key, id] of Object.entries(stretchFilms)) {
    assert.ok(library[key]);
    assert.ok(credits.includes(`\n${id}.mp4  ${key}\n`));
    assert.ok(readFileSync(new URL(id + ".jpg", dir)).length > 0);
    assert.equal(readFileSync(new URL(id + ".mp4", dir)).toString("ascii", 4, 8), "ftyp");
  }
});


test("all curated exercises and daily choices have an in-app film or a direct reference", () => {
  const choices = movements.flatMap(row => row.slice(2).map(id => findExercise(id)));
  for (const e of [...CURATED, ...choices]) assert.ok(filmFor(e) || referenceFor(e), e.id);
  for (const e of EXERCISES) {
    const link = referenceFor(e);
    if (!link) continue;
    assert.equal(filmFor(e), undefined);
    assert.match(link.url, /^https:\/\/www\.youtube\.com\/watch\?v=[a-zA-Z0-9_-]{11}$/);
    assert.ok(link.channel);
    assert.equal(referenceFor({...e, custom:true}), undefined);
    assert.equal(referenceFor({...e, equipment:"different"}), undefined);
  }
});
