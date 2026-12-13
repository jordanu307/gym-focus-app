// Grades a finished workout from 0 to 100 (shown as A+ to F), using what research says matters:
//   Volume:    more hard sets build more muscle, with diminishing returns (Schoenfeld 2017; Pelland 2024).
//              Sets for a secondary muscle count as half a set (the "fractional sets" method).
//   Rest:      resting under about 60 to 90 s costs reps and some growth; past 90 s it stops mattering
//              (Singer et al. 2024). Very long gaps usually mean the phone came out, so they cost focus.
//   Progress:  beating last time (more weight or reps) is how strength and size keep coming.
//   Completion and focus: finishing the planned sets, and not stalling between them.
// Needs set timestamps (doneAt) for rest and focus; without them those parts are left out.
import { e1rm, isWork, previousSets, convert, workoutMs } from "./stats.js";

const WEIGHTS = { volume: 0.3, rest: 0.25, progress: 0.25, completion: 0.1, focus: 0.1 };
const LETTERS = [[93, "A+"], [88, "A"], [83, "A-"], [78, "B+"], [73, "B"], [68, "B-"], [63, "C+"], [58, "C"], [53, "C-"], [45, "D"], [0, "F"]];
export const letterFor = (score) => LETTERS.find(([min]) => score >= min)[1];

// Time a set itself takes, so rest = gap between ticks minus the set.
const setSeconds = (s) => (s.seconds || 0) + (s.reps || 0) * 3 + 10;

// How good a rest is, 0 to 1. Big compound lifts want longer rest than isolation moves.
export function restQuality(sec, compound) {
  const [lo, hi] = compound ? [90, 240] : [60, 150];
  if (sec < 30) return 0.35;
  if (sec < lo) return 0.35 + (0.65 * (sec - 30)) / (lo - 30);
  if (sec <= hi) return 1;
  if (sec <= 360) return 1 - (0.35 * (sec - hi)) / (360 - hi);
  if (sec <= 600) return 0.65 - (0.35 * (sec - 360)) / 240;
  return 0.3;
}

// Rest between sets of the same exercise, in seconds: [{ exId, sec, compound }]
export function restGaps(w, find) {
  const out = [];
  for (const ex of w.exercises) {
    const done = ex.sets.filter((s) => s.done && s.doneAt).sort((a, b) => a.doneAt - b.doneAt);
    for (let i = 1; i < done.length; i++) {
      const sec = Math.max(0, (done[i].doneAt - done[i - 1].doneAt) / 1000 - setSeconds(done[i]));
      out.push({ exId: ex.exId, sec, compound: !!find(ex.exId).compound });
    }
  }
  return out;
}

// Breaks over 5 minutes between any two sets, in order.
export function longBreaks(w) {
  const all = w.exercises.flatMap((ex) => ex.sets.filter((s) => s.done && s.doneAt)).sort((a, b) => a.doneAt - b.doneAt);
  let n = 0;
  for (let i = 1; i < all.length; i++) if ((all[i].doneAt - all[i - 1].doneAt) / 1000 - setSeconds(all[i]) > 300) n++;
  return n;
}

// Sets per muscle group: direct (primary) sets count 1, secondary groups 0.5.
export function muscleSets(w, find) {
  const out = {};
  for (const ex of w.exercises) {
    const e = find(ex.exId);
    const n = ex.sets.filter(isWork).length;
    if (!n) continue;
    out[e.muscle] = (out[e.muscle] || 0) + n;
    for (const m of e.secondary || []) out[m] = (out[m] || 0) + n * 0.5;
  }
  return out;
}

const fmtRest = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;

export function gradeWorkout(w, history, find) {
  const parts = [];
  const tips = [];
  const work = w.exercises.reduce((n, ex) => n + ex.sets.filter(isWork).length, 0);

  // Volume
  const vol = 1 - Math.exp(-work / 7);
  parts.push({ id: "volume", label: "Volume", score: vol, detail: `${work} working ${work === 1 ? "set" : "sets"}` });
  if (work < 10) tips.push({ w: (1 - vol) * WEIGHTS.volume, text: `${work} working ${work === 1 ? "set" : "sets"}. A full session is usually 12 to 20; add a set or two to your main lifts.` });

  // Rest
  const gaps = restGaps(w, find);
  if (gaps.length >= 2) {
    const q = gaps.reduce((n, g) => n + restQuality(g.sec, g.compound), 0) / gaps.length;
    const avg = gaps.reduce((n, g) => n + g.sec, 0) / gaps.length;
    parts.push({ id: "rest", label: "Rest", score: q, detail: `${fmtRest(avg)} average between sets` });
    const byEx = {};
    for (const g of gaps) (byEx[g.exId] ??= []).push(g);
    const short = Object.entries(byEx).map(([exId, gs]) => ({ exId, avg: gs.reduce((n, g) => n + g.sec, 0) / gs.length, compound: gs[0].compound }))
      .filter((x) => x.avg < (x.compound ? 90 : 60)).sort((a, b) => a.avg - b.avg)[0];
    if (short) tips.push({ w: (1 - q) * WEIGHTS.rest + 0.02, text: `Rest was short on ${find(short.exId).name} (${fmtRest(short.avg)} on average). Take at least ${short.compound ? "1:30" : "1:00"} so the next set doesn't lose reps.` });
  }

  // Progress against the last time you did each exercise
  const cmp = [];
  for (const ex of w.exercises) {
    const prev = previousSets(history.filter((h) => h.id !== w.id), ex.exId, w.startedAt);
    const now = ex.sets.filter(isWork);
    if (!prev || !now.length) continue;
    const kind = find(ex.exId).kind;
    const best = (sets, unit) => Math.max(0, ...sets.filter((s) => s.type !== "warmup").map((s) =>
      kind === "weight" ? e1rm(convert(s.weight || 0, unit, w.unit), s.reps) : kind === "reps" ? s.reps || 0 : s.seconds || 0));
    const a = best(now, w.unit), b = best(prev.sets, prev.unit);
    if (!b) continue;
    cmp.push({ exId: ex.exId, ratio: a / b });
  }
  if (cmp.length) {
    const s = cmp.reduce((n, c) => n + (c.ratio >= 1.005 ? 1 : c.ratio >= 0.995 ? 0.85 : c.ratio >= 0.95 ? 0.6 : 0.4), 0) / cmp.length;
    const up = cmp.filter((c) => c.ratio >= 1.005).length;
    parts.push({ id: "progress", label: "Progress", score: s, detail: `Beat last time on ${up} of ${cmp.length}` });
    const down = cmp.filter((c) => c.ratio < 0.95).sort((a, b) => a.ratio - b.ratio)[0];
    if (down) tips.push({ w: (1 - s) * WEIGHTS.progress, text: `${find(down.exId).name} was below last time. Match last time's weight and aim for one more rep.` });
    else if (up === cmp.length && cmp.length > 1) tips.push({ w: 0.001, text: `You beat last time on every exercise you'd done before.` });
  }

  // Completion
  const planned = Math.max(work, w.plannedSets || 0);
  if (planned) {
    const c = work / planned;
    parts.push({ id: "completion", label: "Completion", score: c, detail: `${work} of ${planned} planned sets` });
    if (c < 0.9) tips.push({ w: (1 - c) * WEIGHTS.completion, text: `${planned - work} planned ${planned - work === 1 ? "set was" : "sets were"} skipped.` });
  }

  // Focus: long stalls and how much work fit into the time
  if (gaps.length >= 2) {
    const breaks = longBreaks(w);
    const perHour = work / Math.max(0.25, workoutMs(w) / 3600e3);
    const f = Math.max(0, Math.min(1, 1 - breaks * 0.15 - (perHour < 12 ? (12 - perHour) * 0.04 : 0)));
    parts.push({ id: "focus", label: "Focus", score: f, detail: breaks ? `${breaks} ${breaks === 1 ? "break" : "breaks"} over 5 minutes` : `${Math.round(perHour)} sets an hour, no long breaks` });
    if (breaks) tips.push({ w: (1 - f) * WEIGHTS.focus + 0.03, text: `${breaks} ${breaks === 1 ? "break" : "breaks"} longer than 5 minutes. Put the phone down between sets; Spotter dims the screen for you.` });
  }

  const total = parts.reduce((n, p) => n + WEIGHTS[p.id], 0);
  const score = Math.round((100 * parts.reduce((n, p) => n + p.score * WEIGHTS[p.id], 0)) / total);
  const restAvg = gaps.length ? gaps.reduce((n, g) => n + g.sec, 0) / gaps.length : null;
  return {
    score, letter: letterFor(score), workSets: work, restAvg,
    parts: parts.map((p) => ({ ...p, score: Math.round(p.score * 100) })),
    tips: tips.sort((a, b) => b.w - a.w).slice(0, 3).map((t) => t.text),
    muscles: muscleSets(w, find),
  };
}

export const summaryFor = (score) =>
  score >= 88 ? "Excellent session." : score >= 78 ? "Strong session." : score >= 63 ? "Solid work, with room to tighten up." : score >= 45 ? "You showed up. Here's what to fix next time." : "A light day. Every session counts.";
