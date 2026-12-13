// Turns data/mlkit-fitness-pose-samples.csv into src/engine/data/poseSamples.json
// Run: npm run build:samples
import { readFileSync, writeFileSync } from "node:fs";
import { embed } from "../src/engine/poseClassifier.js";

const rows = readFileSync(new URL("../data/mlkit-fitness-pose-samples.csv", import.meta.url), "utf8").trim().split(/\r?\n/);
const classes = [];
const samples = [];
for (const line of rows) {
  const f = line.split(",");
  if (f.length < 2 + 33 * 3) continue;
  const cls = f[1].trim();
  if (!classes.includes(cls)) classes.push(cls);
  const v = f.slice(2, 2 + 99).map(Number);
  const pts = Array.from({ length: 33 }, (_, i) => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]]);
  samples.push([classes.indexOf(cls), ...embed(pts).map((x) => Math.round(x * 100) / 100)]);
}
writeFileSync(new URL("../src/engine/data/poseSamples.json", import.meta.url), JSON.stringify({ source: "Google ML Kit fitness_pose_samples.csv (Apache 2.0)", classes, samples }));
console.log(`${samples.length} samples, classes: ${classes.join(", ")}`);
