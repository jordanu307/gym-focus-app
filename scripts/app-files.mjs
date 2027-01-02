// Lists every file of the finished app with its fingerprint (SHA-256), in dist/app-files.json. The iPhone app compares this
// list with what it has and downloads only what changed. Runs between the two builds, so the website about Spotter isn't in it.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const dist = new URL("../dist/", import.meta.url).pathname;
const skip = /^(about\.html|privacy\.html|terms\.html|app-files\.json|three-license\.txt|site\/)/; // pages that open on the website
const files = {};
for (const f of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!f.isFile() || f.name.startsWith(".")) continue;
  const path = relative(dist, join(f.parentPath, f.name)).split(sep).join("/");
  if (skip.test(path)) continue;
  if (!/^[A-Za-z0-9._/-]+$/.test(path)) throw Error(`The iPhone app can't use the file name "${path}". Use plain letters, numbers, - and _.`);
  files[path] = createHash("sha256").update(readFileSync(join(dist, path))).digest("hex");
}
const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)));
const id = createHash("sha256").update(JSON.stringify(sorted)).digest("hex").slice(0, 16);
writeFileSync(join(dist, "app-files.json"), JSON.stringify({ id, built: Math.floor(Date.now() / 1000), files: sorted }));
console.log(`iPhone app: ${Object.keys(sorted).length} files, version ${id}`);
