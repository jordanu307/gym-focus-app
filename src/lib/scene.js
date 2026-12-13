// A drawn gym scene with a lifter in silhouette, for ?demo only: the fake camera and the sample
// timelapses use it, so the demo looks like real filming without shipping anyone's photos.
// lift: "squat" | "press" | "deadlift"; t: 0 (top of the rep) to 1 (bottom); variant shifts the light.
const rad = (d) => (d * Math.PI) / 180;

function pose(lift, t, ax, ay) {
  const shin = 92, thigh = 96, torso = 118;
  let a1 = 0, a2 = 0, a3 = 4;
  if (lift === "squat") { a1 = 32 * t; a2 = 95 * t; a3 = 8 + 38 * t; }
  if (lift === "deadlift") { a1 = 18 * t; a2 = 60 * t; a3 = 5 + 62 * t; }
  const knee = [ax + shin * Math.sin(rad(a1)), ay - shin * Math.cos(rad(a1))];
  const hip = [knee[0] - thigh * Math.sin(rad(a2)), knee[1] - thigh * Math.cos(rad(a2))];
  const sh = [hip[0] + torso * Math.sin(rad(a3)), hip[1] - torso * Math.cos(rad(a3))];
  const head = [sh[0] + 30 * Math.sin(rad(a3)) + 9, sh[1] - 30 * Math.cos(rad(a3)) - 4];
  let bar, elbow;
  if (lift === "squat") { bar = [sh[0] - 8, sh[1] + 6]; elbow = [bar[0] - 26, bar[1] + 34]; }
  else if (lift === "deadlift") { bar = [sh[0] + 2, sh[1] + 118]; elbow = [sh[0] + 1, sh[1] + 60]; }
  else {
    const p = 1 - t; // press: bar overhead at the top of the rep
    bar = [sh[0] + 14 - 10 * p, sh[1] + 6 - 124 * p];
    elbow = [sh[0] + 24 - 12 * p, sh[1] + 36 - 96 * p];
  }
  return { knee, hip, sh, head, bar, elbow };
}

export function drawGymScene(g, w, h, lift, t, variant = 0) {
  // Wall and warm overhead light
  const wall = g.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, "#4a3e33");
  wall.addColorStop(0.55, "#2b241e");
  wall.addColorStop(1, "#191512");
  g.fillStyle = wall;
  g.fillRect(0, 0, w, h);
  const lx = w * (0.25 + 0.5 * ((variant * 0.37) % 1));
  const light = g.createRadialGradient(lx, -30, 10, lx, -30, 460);
  light.addColorStop(0, "rgba(255, 214, 150, .42)");
  light.addColorStop(1, "rgba(255, 214, 150, 0)");
  g.fillStyle = light;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(0,0,0,.18)";
  g.lineWidth = 2;
  for (let x = 30; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 500); g.stroke(); }

  // Plates on a wall peg, right side
  g.fillStyle = "#15110f";
  [[w - 40, 300, 34], [w - 40, 300, 26]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
  g.fillStyle = "#2a221c"; g.beginPath(); g.arc(w - 40, 300, 6, 0, 7); g.fill();

  // Floor
  const floor = g.createLinearGradient(0, 500, 0, h);
  floor.addColorStop(0, "#1e1a16");
  floor.addColorStop(1, "#0d0b0a");
  g.fillStyle = floor;
  g.fillRect(0, 500, w, h - 500);
  g.strokeStyle = "rgba(255,255,255,.035)";
  for (let i = -4; i <= 8; i++) { g.beginPath(); g.moveTo(w / 2 + i * 30, 500); g.lineTo(w / 2 + i * 110, h); g.stroke(); }

  // Rack
  const post = (x, y0, y1, wd, c) => { g.fillStyle = c; g.fillRect(x, y0, wd, y1 - y0); };
  post(84, 150, 505, 7, "#171310"); post(270, 150, 505, 7, "#171310");
  post(48, 118, 560, 13, "#100d0b"); post(300, 118, 560, 13, "#100d0b");
  g.fillStyle = "#100d0b"; g.fillRect(48, 112, 265, 12);
  g.fillStyle = "rgba(255,214,150,.16)"; g.fillRect(48, 118, 2, 440); g.fillRect(300, 118, 2, 440);
  g.fillStyle = "#100d0b"; g.fillRect(48, 410, 52, 7); g.fillRect(262, 410, 51, 7);

  // Lifter, side view, facing right
  const ax = 172, ay = 540;
  const p = pose(lift, t, ax, ay);
  const limb = (pts, wd, col) => {
    g.strokeStyle = col; g.lineWidth = wd; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(...pts[0]); pts.slice(1).forEach((q) => g.lineTo(...q)); g.stroke();
  };
  const body = (col, dx, dy) => {
    const o = (q) => [q[0] + dx, q[1] + dy];
    limb([o([ax - 22, ay + 8]), o([ax + 30, ay + 8])], 12, col);
    limb([o([ax, ay]), o(p.knee), o(p.hip)], 25, col);
    limb([o(p.hip), o(p.sh)], 38, col);
    limb([o(p.sh), o(p.elbow), o(p.bar)], 15, col);
    g.fillStyle = col; g.beginPath(); g.arc(...o(p.head), 19, 0, 7); g.fill();
  };
  body("rgba(255, 214, 150, .22)", -2, -2);
  body("#0b0908", 0, 0);

  // Near plate on the bar
  const [bx, by] = p.bar;
  g.fillStyle = "#2d1916"; g.beginPath(); g.arc(bx, by, 50, 0, 7); g.fill();
  g.strokeStyle = "#5e3229"; g.lineWidth = 3; g.beginPath(); g.arc(bx, by, 48, 0, 7); g.stroke();
  g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 2; g.beginPath(); g.arc(bx, by, 32, 0, 7); g.stroke();
  g.fillStyle = "#7a7067"; g.beginPath(); g.arc(bx, by, 8, 0, 7); g.fill();

  // Vignette
  const v = g.createRadialGradient(w / 2, h * 0.45, h * 0.25, w / 2, h * 0.5, h * 0.75);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,.55)");
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
}
