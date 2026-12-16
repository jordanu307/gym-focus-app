// Grades a finished workout from 0 to 100 (shown as A+ to F). A higher grade means a harder,
// better-run session: more sets close to your limit, good rest, beating last time, finishing what
// you planned, and no long phone breaks. What each part rests on:
//   Effort:    sets taken close to failure build more muscle (Robinson et al. 2024); more hard sets help,
//              with diminishing returns (Pelland et al. 2024). A set counts fully when it's within
//              about 8% of your best estimated 1-rep max on that exercise.
//   Rest:      compared with the suggested rest for each exercise (see rest.js: ACSM 2009; Singer 2024).
//   Progress:  progressive overload; ACSM suggests adding 2 to 10% load once you beat your target reps.
//   Completion and focus: finishing planned sets, and no breaks over 5 minutes.
// Without set timestamps (doneAt), rest and focus are left out rather than guessed.
import { exerciseTarget, e1rm, isWork, previousSets, convert, workoutMs } from "./stats.js";
import { recommendedRest } from "./rest.js";

export const WEIGHTS = { effort: 0.3, rest: 0.2, progress: 0.25, completion: 0.1, focus: 0.15 };
const LETTERS = [[93, "A+"], [88, "A"], [83, "A-"], [78, "B+"], [73, "B"], [68, "B-"], [63, "C+"], [58, "C"], [53, "C-"], [45, "D"], [0, "F"]];
export const letterFor = (score) => LETTERS.find(([min]) => score >= min)[1];
const fmtRest = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;
const setSeconds = (s) => (s.seconds || 0) + (s.reps || 0) * 3 + 10;

// How good a rest is, 0 to 1, against the suggested rest for that exercise.
export function restQuality(sec, rec) {
  if (!rec) return 1;
  const lo = Math.max(40, rec * 0.65), hi = Math.max(rec * 2, rec + 90);
  if (sec < 20) return 0.3;
  if (sec < lo) return 0.3 + (0.7 * (sec - 20)) / (lo - 20);
  if (sec <= hi) return 1;
  if (sec <= 420) return 1 - (0.4 * (sec - hi)) / Math.max(1, 420 - hi);
  return 0.35;
}

export function restGaps(w, find) {
  const out = [];
  for (const ex of w.exercises) {
    const done = ex.sets.filter((s) => s.done && s.doneAt).sort((a, b) => a.doneAt - b.doneAt);
    const rec = recommendedRest(find(ex.exId));
    for (let i = 1; i < done.length; i++) {
      out.push({ exId: ex.exId, sec: Math.max(0, (done[i].doneAt - done[i - 1].doneAt) / 1000 - setSeconds(done[i])), rec });
    }
  }
  return out;
}

export function longBreaks(w) {
  const all = w.exercises.flatMap((ex) => ex.sets.filter((s) => s.done && s.doneAt)).sort((a, b) => a.doneAt - b.doneAt);
  let n = 0;
  for (let i = 1; i < all.length; i++) if ((all[i].doneAt - all[i - 1].doneAt) / 1000 - setSeconds(all[i]) > 300) n++;
  return n;
}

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

// How hard one set was, 0 to 1, compared with the best you've ever done on that exercise.
const setValue = (s, kind, from, to) => (kind === "weight" ? e1rm(convert(s.weight || 0, from, to), s.reps || 0) : kind === "reps" ? s.reps || 0 : s.seconds || 0);
function bestEver(workouts, exId, kind, unit) {
  let best = 0;
  for (const w of workouts) for (const ex of w.exercises) if (ex.exId === exId)
    for (const s of ex.sets) if (isWork(s)) best = Math.max(best, setValue(s, kind, w.unit, unit));
  return best;
}
export function setEffort(value, best, kind) {
  if (!best || !value) return 0;
  const r = value / best;
  return kind === "weight" ? Math.max(0, Math.min(1, (r - 0.7) / 0.22)) : Math.max(0, Math.min(1, (r - 0.5) / 0.4));
}

// Plate jumps for the next weight: bigger for lower-body barbell lifts.
const step = (e, unit) => (unit === "kg" ? (e.muscle === "legs" || e.muscle === "back" ? 5 : 2.5) : (e.muscle === "legs" || (e.muscle === "back" && e.equipment === "Barbell") ? 10 : 5));
const roundTo = (x, inc) => Math.round(x / inc) * inc;

// Next time, per exercise: add weight once every set hits the reps you were aiming for, otherwise
// add a rep (double progression, in line with ACSM's "add load once you beat your target reps").
export function nextTargets(w, find) {
  const out = [];
  for (const ex of w.exercises) {
    const e = find(ex.exId);
    const sets = ex.sets.filter(isWork);
    if (!sets.length) continue;
    if (e.kind === "weight") {
      const top = sets.reduce((b, s) => (e1rm(s.weight || 0, s.reps || 0) > e1rm(b.weight || 0, b.reps || 0) ? s : b), sets[0]);
      const held = sets.every((s) => (s.reps || 0) >= (sets[0].reps || 0) - 1);
      if (!top.weight) continue;
      if (held && (top.reps || 0) >= 6) {
        const inc = step(e, w.unit);
        out.push({ exId: ex.exId, text: `${roundTo(top.weight + inc, w.unit === "kg" ? 1.25 : 2.5)} ${w.unit} × ${Math.max(5, (top.reps || 0) - 2)}`, why: `You held your reps at ${top.weight} ${w.unit}, so add weight.` });
      } else {
        out.push({ exId: ex.exId, text: `${top.weight} ${w.unit} × ${(top.reps || 0) + 1}`, why: "Same weight, one more rep on your top set." });
      }
    } else if (e.kind === "reps") {
      const best = Math.max(...sets.map((s) => s.reps || 0));
      out.push({ exId: ex.exId, text: `${best + 1} reps`, why: "One more rep than your best set." });
    } else {
      const best = Math.max(...sets.map((s) => s.seconds || 0));
      out.push({ exId: ex.exId, text: `${best + 5} seconds`, why: "Five seconds longer than your best." });
    }
  }
  return out;
}

export function gradeWorkout(w, history, find, profile) {
  const parts = [];
  const tips = [];
  const others = history.filter((h) => h.id !== w.id);
  const all = [...others, w];
  const work = w.exercises.reduce((n, ex) => n + ex.sets.filter(isWork).length, 0);

  // Effort: hard sets, each worth up to 1 depending on how close it was to your best.
  let hard = 0, easy = 0;
  const easyEx = {};
  for (const ex of w.exercises) {
    const e = find(ex.exId);
    const best = bestEver(all, ex.exId, e.kind, w.unit);
    for (const s of ex.sets.filter(isWork)) {
      const f = setEffort(setValue(s, e.kind, w.unit, w.unit), best, e.kind);
      hard += f;
      if (f < 0.5) { easy++; easyEx[ex.exId] = (easyEx[ex.exId] || 0) + 1; }
    }
  }
  const effort = 1 - Math.exp(-hard / 7.5);
  parts.push({ id: "effort", label: "Effort", score: effort, detail: `${hard.toFixed(1)} hard sets out of ${work}` });
  if (easy >= 2) {
    const ex = Object.entries(easyEx).sort((a, b) => b[1] - a[1])[0][0];
    tips.push({ part: "effort", text: `${easy} ${easy === 1 ? "set was" : "sets were"} well under your best, most on ${find(ex).name}. Take working sets to about 1 or 2 reps short of failure.` });
  } else if (work < 12) {
    tips.push({ part: "effort", text: `Only ${work} working ${work === 1 ? "set" : "sets"}. Add a set or two to your main lifts; around 15 hard sets makes a full session.` });
  }

  // Rest, against each exercise's suggested rest.
  const gaps = restGaps(w, find);
  if (gaps.length >= 2) {
    const q = gaps.reduce((n, g) => n + restQuality(g.sec, g.rec), 0) / gaps.length;
    const avg = gaps.reduce((n, g) => n + g.sec, 0) / gaps.length;
    parts.push({ id: "rest", label: "Rest", score: q, detail: `${fmtRest(avg)} average between sets` });
    const byEx = {};
    for (const g of gaps) (byEx[g.exId] ??= []).push(g);
    const worst = Object.entries(byEx).map(([exId, gs]) => ({ exId, avg: gs.reduce((n, g) => n + g.sec, 0) / gs.length, rec: gs[0].rec, q: gs.reduce((n, g) => n + restQuality(g.sec, g.rec), 0) / gs.length }))
      .filter((x) => x.q < 0.85).sort((a, b) => a.q - b.q)[0];
    if (worst) tips.push({ part: "rest", text: `${find(worst.exId).name}: you rested ${fmtRest(worst.avg)}; aim for about ${fmtRest(worst.rec)}. ${worst.avg < worst.rec ? "Short rest costs reps on the next set." : "Long gaps let you cool down."}` });
  }

  // Progress against the last time you did each exercise.
  const cmp = [];
  for (const ex of w.exercises) {
    const prev = previousSets(others, ex.exId, w.startedAt);
    const now = ex.sets.filter(isWork);
    if (!prev || !now.length) continue;
    const kind = find(ex.exId).kind;
    const a = Math.max(0, ...now.map((s) => setValue(s, kind, w.unit, w.unit)));
    const b = Math.max(0, ...prev.sets.filter((s) => s.type !== "warmup").map((s) => setValue(s, kind, prev.unit, w.unit)));
    if (b) cmp.push({ exId: ex.exId, ratio: a / b });
  }
  if (cmp.length) {
    const s = cmp.reduce((n, c) => n + (c.ratio >= 1.005 ? 1 : c.ratio >= 0.995 ? 0.8 : c.ratio >= 0.95 ? 0.6 : 0.35), 0) / cmp.length;
    const up = cmp.filter((c) => c.ratio >= 1.005).length;
    parts.push({ id: "progress", label: "Progress", score: s, detail: `Beat last time on ${up} of ${cmp.length}` });
    if (up < cmp.length) tips.push({ part: "progress", text: `Beat last time on more lifts: one more rep or a little more weight counts. Your targets are below.` });
  }

  // Completion
  const planned = Math.max(work, w.plannedSets || 0);
  if (planned) {
    const c = work / planned;
    parts.push({ id: "completion", label: "Completion", score: c, detail: `${work} of ${planned} planned sets` });
    if (c < 0.9) tips.push({ part: "completion", text: `${planned - work} planned ${planned - work === 1 ? "set was" : "sets were"} skipped. Finish them, or plan fewer.` });
  }

  // Focus: long stalls and how much work fit in the time.
  if (gaps.length >= 2) {
    const breaks = longBreaks(w);
    const perHour = work / Math.max(0.25, workoutMs(w) / 3600e3);
    const f = Math.max(0, Math.min(1, 1 - breaks * 0.18 - (perHour < 10 ? (10 - perHour) * 0.05 : 0)));
    parts.push({ id: "focus", label: "Focus", score: f, detail: breaks ? `${breaks} ${breaks === 1 ? "break" : "breaks"} over 5 minutes` : `${Math.round(perHour)} sets an hour, no long breaks` });
    if (breaks) tips.push({ part: "focus", text: `${breaks} ${breaks === 1 ? "break" : "breaks"} over 5 minutes. Leave the phone face down; Spotter dims the screen and wakes you for the next set.` });
  }

  const total = parts.reduce((n, p) => n + WEIGHTS[p.id], 0);
  const score = Math.round((100 * parts.reduce((n, p) => n + p.score * WEIGHTS[p.id], 0)) / total);
  // Points each part could still add, so tips can say what's worth the most.
  const gain = Object.fromEntries(parts.map((p) => [p.id, Math.round((100 * (1 - p.score) * WEIGHTS[p.id]) / total)]));
  const restAvg = gaps.length ? gaps.reduce((n, g) => n + g.sec, 0) / gaps.length : null;
  return {
    score, letter: letterFor(score), workSets: work, hardSets: Math.round(hard * 10) / 10, restAvg,
    parts: parts.map((p) => ({ ...p, score: Math.round(p.score * 100), gain: gain[p.id] })),
    tips: tips.filter(t => !profile?.coach || !["progress", "effort"].includes(t.part)).map((t) => ({ ...t, gain: gain[t.part] || 0 })).filter((t) => t.gain > 0).sort((a, b) => b.gain - a.gain).slice(0, 3),
    next: profile?.coach ? [...new Set(w.exercises.filter(x => x.sets.some(isWork)).map(x => x.exId))]
      .map(id => exerciseTarget(find(id), [w, ...history.filter(x => x.id !== w.id && x.endedAt <= w.startedAt)], profile, w.endedAt))
      : nextTargets(w, find).slice(0, 4),
    muscles: muscleSets(w, find),
  };
}

export const summaryFor = (score) =>
  score >= 88 ? "Excellent session." : score >= 78 ? "Strong session." : score >= 63 ? "Solid work, with room to push harder." : score >= 45 ? "You showed up. Here's what to fix next time." : "A light day. Every session counts.";
