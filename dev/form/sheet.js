// Contact sheets for checking 3D exercises: each row is one exercise,
// side view through the rep plus two other angles at the hardest point.
import { EXERCISES } from "../../src/data/exercises.js";
import { rigFor } from "../../src/form/catalog.js";
import { stage } from "../../src/form/stage.js";

const gl = document.getElementById("gl"), out = document.getElementById("out");
const render = stage(gl, { shadows: false });
const S = 230;
const views = [
  { label: "start", t: 0, yaw: 90, pitch: 4 },
  { label: "¼", t: .25, yaw: 90, pitch: 4 },
  { label: "mid", t: .5, yaw: 90, pitch: 4 },
  { label: "¾", t: .75, yaw: 90, pitch: 4 },
  { label: "front mid", t: .5, yaw: 0, pitch: 6 },
  { label: "3/4 mid", t: .5, yaw: 40, pitch: 22 },
  { label: "top mid", t: .5, yaw: 90, pitch: 70 },
];
window.sheet = (ids, female = false) => {
  const rows = ids.map(id => EXERCISES.find(e => e.id === id)).filter(Boolean);
  out.width = S * views.length; out.height = (S + 18) * rows.length;
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, out.width, out.height);
  const missing = [];
  rows.forEach((e, r) => {
    const lift = rigFor(e);
    const y = r * (S + 18);
    ctx.fillStyle = "#111"; ctx.font = "bold 13px system-ui";
    ctx.fillText(`${r + 1}. ${e.name} · ${e.equipment} · ${lift ? lift.motion + " " + ["one","incline","decline","close","wide","neutral","floor","smith","fast"].filter(lift.has).join(" ") : "NO RIG"}`, 6, y + 13);
    if (!lift) { missing.push(e.id); return; }
    views.forEach((v, i) => {
      render(lift, female, v.t, v.yaw, v.pitch, 1, S, S);
      ctx.drawImage(gl, i * S, y + 18, S, S);
      ctx.strokeStyle = "#ddd"; ctx.strokeRect(i * S + .5, y + 18.5, S - 1, S - 1);
      ctx.fillStyle = "#888"; ctx.font = "11px system-ui"; ctx.fillText(v.label, i * S + 5, y + 31);
    });
  });
  return { missing, data: out.toDataURL("image/jpeg", .82) };
};
window.ready = true;
// Filmstrip: one exercise, many moments, from the side (row 1) and a front three-quarter view (row 2).
window.strip = (id, times, female = false) => {
  const e = EXERCISES.find(x => x.id === id), lift = rigFor(e);
  const W = 170, H = 210, rows = [[90, 4], [28, 12]];
  out.width = W * times.length; out.height = H * rows.length + 18;
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, out.width, out.height);
  ctx.fillStyle = "#111"; ctx.font = "bold 13px system-ui";
  ctx.fillText(`${e.name} · ${e.equipment} · ${lift.motion}`, 6, 13);
  rows.forEach(([yaw, pitch], r) => times.forEach((t, i) => {
    render(lift, female, t, yaw, pitch, 1, W, H);
    ctx.drawImage(gl, i * W, 18 + r * H, W, H);
    ctx.strokeStyle = "#ddd"; ctx.strokeRect(i * W + .5, 18 + r * H + .5, W - 1, H - 1);
    ctx.fillStyle = "#888"; ctx.font = "11px system-ui"; ctx.fillText(t.toFixed(2), i * W + 4, 31 + r * H);
  }));
  return { data: out.toDataURL("image/jpeg", .8) };
};
// Several filmstrips stacked in one picture.
window.strips = (ids, times, female = false) => {
  const W = 140, H = 172, rows = [[90, 4], [28, 12]], block = H * 2 + 18;
  out.width = W * times.length; out.height = block * ids.length;
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, out.width, out.height);
  ids.forEach((id, n) => {
    const e = EXERCISES.find(x => x.id === id), lift = rigFor(e), y0 = n * block;
    ctx.fillStyle = "#111"; ctx.font = "bold 13px system-ui";
    ctx.fillText(`${e.name} · ${e.equipment} · ${lift.motion} ${["power","hang","low","blocks","pull","muscle","split","squat","push","behind","balance","heave","press","one","pair"].filter(lift.has).join(" ")}`, 6, y0 + 13);
    rows.forEach(([yaw, pitch], r) => times.forEach((t, i) => {
      render(lift, female, t, yaw, pitch, 1, W, H);
      ctx.drawImage(gl, i * W, y0 + 18 + r * H, W, H);
      ctx.strokeStyle = "#ddd"; ctx.strokeRect(i * W + .5, y0 + 18 + r * H + .5, W - 1, H - 1);
      ctx.fillStyle = "#999"; ctx.font = "10px system-ui"; ctx.fillText(t.toFixed(2), i * W + 3, y0 + 29 + r * H);
    }));
  });
  return { data: out.toDataURL("image/jpeg", .8) };
};
// Close-ups: chosen moments of one exercise, each from its own camera [t, yaw, pitch, zoom].
window.shots = (id, list, female = false, W = 300, H = 300) => {
  const e = EXERCISES.find(x => x.id === id), lift = rigFor(e);
  out.width = W * list.length; out.height = H + 18;
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, out.width, out.height);
  ctx.fillStyle = "#111"; ctx.font = "bold 13px system-ui";
  ctx.fillText(`${e.name} · ${e.equipment} · ${lift.motion}`, 6, 13);
  list.forEach(([t, yaw, pitch, zoom = 1], i) => {
    render(lift, female, t, yaw, pitch, zoom, W, H);
    ctx.drawImage(gl, i * W, 18, W, H);
    ctx.strokeStyle = "#ddd"; ctx.strokeRect(i * W + .5, 18.5, W - 1, H - 1);
    ctx.fillStyle = "#888"; ctx.font = "11px system-ui"; ctx.fillText(`${t} · ${yaw}° · ${pitch}°`, i * W + 4, 31);
  });
  return { data: out.toDataURL("image/jpeg", .85) };
};
