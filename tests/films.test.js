import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { filmFor, films } from "../src/data/films.js";
import { findExercise } from "../src/data/exercises.js";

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
