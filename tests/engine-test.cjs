// Tests the rep-counting logic with simulated squats. No camera needed.
// Run from the repo folder:  node tests/engine-test.cjs
const fs = require("fs");
const path = require("path");

// Pull the RepEngine code out of index.html so the test always checks the real code.
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const engineSrc = html.split("// ENGINE START")[1].split("// ENGINE END")[0];
const { RepEngine, jointAngle } = new Function(engineSrc + "\nreturn { RepEngine, jointAngle };")();

// Repeatable random noise so results are the same every run
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const noise = (amp) => (rnd() * 2 - 1) * amp;

// Simulates: stand, 2 calibration squats, then a set of `reps` squats.
function simulate({ reps, bottom = 85, top = 170, period = 3000, noiseAmp = 3, onlyDownTo = null, fps = 30 }) {
  const settings = { depth: 0.75, lockout: 0.85, smoothing: 0.6, minVis: 0.5, minRepMs: 500 };
  const engine = new RepEngine(settings);
  const step = 1000 / fps;
  let t = 0, smoothed = null;
  const feed = (angle) => {
    smoothed = smoothed == null ? angle : smoothed + (1 - settings.smoothing) * (angle - smoothed);
    engine.update(smoothed, t);
    t += step;
  };
  const squat = (phase, low) => top - (top - low) * (0.5 - 0.5 * Math.cos(2 * Math.PI * phase));

  while (t < 1500) feed(top + noise(noiseAmp));                       // stand still
  const calStart = t;
  while (t - calStart < 8000) feed(squat(((t - calStart) % 4000) / 4000, bottom) + noise(noiseAmp)); // 2 slow reps
  for (let i = 0; i < 30; i++) feed(top + noise(noiseAmp));
  const setStart = t;
  const low = onlyDownTo ?? bottom;
  while (t - setStart < reps * period) feed(squat(((t - setStart) % period) / period, low) + noise(noiseAmp));
  for (let i = 0; i < 30; i++) feed(top + noise(noiseAmp));
  return engine;
}

const cases = [
  { name: "10 normal reps", opts: { reps: 10 }, want: 10 },
  { name: "10 fast reps (1.2 s each)", opts: { reps: 10, period: 1200 }, want: 10 },
  { name: "8 reps with heavy jitter (±8°)", opts: { reps: 8, noiseAmp: 8 }, want: 8 },
  { name: "5 deep reps (bottom at 60°)", opts: { reps: 5, bottom: 60 }, want: 5 },
  { name: "6 half reps that should NOT count", opts: { reps: 6, onlyDownTo: 130 }, want: 0 },
  { name: "10 reps on a slow phone (15 fps)", opts: { reps: 10, fps: 15 }, want: 10 },
];

let failed = 0;
for (const c of cases) {
  const e = simulate(c.opts);
  const ok = e.calibrated && e.reps === c.want;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${c.name}: counted ${e.reps}, wanted ${c.want}`);
}

// Angle math sanity checks
const w = 1280, h = 720;
const straight = jointAngle({ x: 0.5, y: 0.2 }, { x: 0.5, y: 0.5 }, { x: 0.5, y: 0.8 }, w, h);
const rightAngle = jointAngle({ x: 0.3, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0.5, y: 0.8 }, w, h);
const anglesOk = Math.abs(straight - 180) < 0.01 && Math.abs(rightAngle - 90) < 0.01;
if (!anglesOk) failed++;
console.log(`${anglesOk ? "PASS" : "FAIL"}  angle math: straight leg ${straight.toFixed(1)}°, right angle ${rightAngle.toFixed(1)}°`);

// Standing still for a minute should never trigger calibration
const idle = new RepEngine({ depth: 0.75, lockout: 0.85, smoothing: 0.6, minVis: 0.5, minRepMs: 500 });
let s = null;
for (let t = 0; t < 60000; t += 33) { const a = 170 + noise(5); s = s == null ? a : s + 0.4 * (a - s); idle.update(s, t); }
if (idle.calibrated) failed++;
console.log(`${idle.calibrated ? "FAIL" : "PASS"}  standing still for 60 s doesn't calibrate`);

console.log(failed ? `\n${failed} test(s) failed` : "\nAll tests passed");
process.exit(failed ? 1 : 0);
