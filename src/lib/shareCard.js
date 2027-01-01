// Draws a finished workout as a picture you can post: 1080 × 1350, made on the phone.
import { findExercise, fullName } from "../data/exercises.js";
import { bestSet, doneSets, findPRs, fmtClock, fmtDuration, fmtMiles, fmtNum, fmtWeight, setKind, timedOnly, timedSetText, timedTotals, workoutMs, workoutVolume } from "./stats.js";
import { gradeWorkout } from "./grade.js";
import { movePicture } from "./pictures.js";

const W = 1080, H = 1350, PAD = 72, VIOLET = "#6547ff", INK = "#1c1e2b";
const words = (s, kind, unit) => (kind === "time" || s.seconds > 0 ? timedSetText(s) : kind === "reps" ? `${s.reps} reps` : `${fmtWeight(s.weight || 0)} ${unit} × ${s.reps}`);
const picture = (src) => new Promise((done) => { if (!src) return done(null); const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });

// Breaks text into at most `most` lines, ending in … if it doesn't fit.
function lines(c, text, width, most) {
  const out = []; let line = "";
  for (const word of text.split(/\s+/)) { const next = line ? line + " " + word : word; if (c.measureText(next).width <= width || !line) line = next; else { out.push(line); line = word; } }
  out.push(line);
  const cut = out.slice(0, most); if (out.length > most) cut[most - 1] += "…";
  return cut.map((t) => { let s = t; while (c.measureText(s).width > width && s.length > 2) s = s.replace(/….*$|.$/u, "").trimEnd() + "…"; return s; });
}

export async function workoutPicture(w, { profile, workouts, customExercises }) {
  const find = (id) => findExercise(id, customExercises), unit = profile.unit, female = (profile.metrics ?? profile.coach?.metrics)?.gender === "female";
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font") || "sans-serif", font = (weight, size) => `${weight} ${size}px ${family}`;
  const shown = w.exercises.length > 5 ? w.exercises.slice(0, 4) : w.exercises;
  const [, ...thumbs] = await Promise.all([document.fonts?.load(font(800, 90), "Spotter").catch(() => {}), ...shown.map((x) => picture(movePicture(find(x.exId), female)))]);
  const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d"); c.textBaseline = "alphabetic";
  c.fillStyle = VIOLET; c.fillRect(0, 0, W, H);

  // Spotter's mark and the date
  c.lineWidth = 11; c.strokeStyle = "#fff"; c.beginPath(); c.arc(PAD + 30, 100, 29, 0, 7); c.stroke(); c.fillStyle = "#fff"; c.beginPath(); c.arc(PAD + 30, 100, 13, 0, 7); c.fill();
  c.font = font(700, 46); c.fillText("spotter", PAD + 80, 116);
  c.font = font(500, 34); c.textAlign = "right"; c.fillStyle = "#e2dcff"; c.fillText(new Date(w.startedAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }), W - PAD, 113); c.textAlign = "left";

  c.fillStyle = "#fff"; c.font = font(800, 88); let y = 262;
  for (const t of lines(c, w.title, W - 2 * PAD, 2)) { c.fillText(t, PAD, y); y += 94; }

  // The numbers
  const timed = timedTotals(w), volume = workoutVolume(w, unit), records = new Set(findPRs(w, workouts).map((p) => p.exId)).size;
  const stats = [["Time", timedOnly(w) ? fmtClock(timed.seconds * 1000) : fmtDuration(workoutMs(w))], timed.miles > 0 && ["Miles", fmtMiles(timed.miles)], volume > 0 && ["Volume", `${fmtNum(volume)} ${unit}`],
    records > 0 ? [records === 1 ? "Record" : "Records", String(records)] : ["Sets", String(doneSets(w))], ["Score", String(gradeWorkout(w, workouts, find).score)]].filter(Boolean).slice(0, 4);
  c.font = font(700, 50); let sizes = stats.map(([, v]) => c.measureText(v).width); const room = W - 2 * PAD, scale = Math.min(1, (room - 40 * (stats.length - 1)) / sizes.reduce((a, b) => a + Math.max(b, 110), 0));
  let x = PAD; const gap = Math.min(76, (room - sizes.reduce((a, b) => a + Math.max(b, 110) * scale, 0)) / Math.max(1, stats.length - 1));
  stats.forEach(([label, value], i) => { c.fillStyle = "#e2dcff"; c.font = font(500, 32); c.fillText(label, x, y - 8); c.fillStyle = "#fff"; c.font = font(700, Math.floor(50 * scale)); c.fillText(value, x, y + 50); x += Math.max(sizes[i], 110) * scale + gap; });
  y += 104;

  // What you did, best set of each
  const more = w.exercises.length - shown.length, row = Math.min(182, (H - y - 130 - (more ? 70 : 0) - 48) / shown.length), tall = row * shown.length + 48 + (more ? 62 : 0);
  c.fillStyle = "#fff"; c.beginPath(); c.roundRect(PAD - 24, y, W - 2 * PAD + 48, tall, 44); c.fill();
  shown.forEach((ex, i) => {
    const e = find(ex.exId), best = bestSet(ex.sets), top = y + 24 + i * row, side = row - 26, at = PAD + 4;
    c.save(); c.beginPath(); c.roundRect(at, top + 13, side, side, 26); c.clip(); c.fillStyle = "#eef0f7"; c.fillRect(at, top + 13, side, side); if (thumbs[i]) c.drawImage(thumbs[i], at, top + 13, side, side); c.restore();
    const set = best ? words(best, setKind(best, e), w.unit) : ""; c.font = font(700, 38); const wide = c.measureText(set).width;
    c.fillStyle = INK; c.textAlign = "right"; c.fillText(set, W - PAD - 4, top + row / 2 + 14); c.textAlign = "left";
    c.font = font(600, 36); const name = lines(c, fullName(e), W - 2 * PAD - side - wide - 70, 2);
    name.forEach((t, k) => c.fillText(t, at + side + 28, top + row / 2 + 13 + (k - (name.length - 1) / 2) * 42));
  });
  if (more) { c.fillStyle = "#666a80"; c.font = font(500, 34); c.textAlign = "center"; c.fillText(`${more} more exercises`, W / 2, y + tall - 32); c.textAlign = "left"; }

  if (profile.username || profile.name) { c.fillStyle = "#fff"; c.font = font(600, 38); c.fillText(profile.username ? "@" + profile.username : profile.name, PAD, H - 58); }
  return new Promise((done, no) => canvas.toBlob((b) => (b ? done(b) : no(new Error("no picture"))), "image/png"));
}
