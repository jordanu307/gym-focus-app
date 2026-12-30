// Grades a finished workout from 0 to 100 (shown as A+ to F).
//
// Points are earned set by set, so every category depends on how much you did. One perfect set can't
// score well anywhere. Each category is (how good your sets were) x (how full the workout was):
//   Sets      working sets, and whether you finished the ones you planned
//   Weight    how close each set was to your best on that exercise (weight and reps together)
//   Reps      sets with a useful number of reps
//   Time      minutes spent training, not minutes the app was open
//   Rest      average rest next to the suggested rest for each exercise (rest.js)
//   Progress  compared with the last time you did the exercise
// Cardio is graded on minutes, pace and progress. A mix of both is shared out by how much of each you did.
//
// "Full" is 15 working sets or 45 minutes. Each extra set adds a bit less than the one before, in line
// with the set-count research (Schoenfeld 2017; Pelland 2024). The exact numbers are Spotter's choices.
//
// Set times are when you TAPPED, which can be late. So:
//   - rest is averaged over a whole exercise: one late tap makes one rest longer and the next shorter,
//     and the average stays the same;
//   - sets ticked faster than they could be lifted are treated as logged together and share the time;
//   - if almost everything was ticked at once, rest is estimated from the length of the workout.
import { exerciseTarget, e1rm, isWork, isCardioSet, previousSets, convert, workoutMs, setClusters, setSeconds, typicalMs } from "./stats.js";
import { recommendedRest } from "./rest.js";

export const FULL_SETS = 15, FULL_MINUTES = 45;
export const WEIGHTS = {
  lift: { sets: 0.2, weight: 0.24, reps: 0.12, time: 0.11, rest: 0.15, progress: 0.18 },
  cardio: { time: 0.5, pace: 0.25, progress: 0.25 },
};
const LETTERS = [[95, "A+"], [90, "A"], [85, "A-"], [80, "B+"], [75, "B"], [70, "B-"], [65, "C+"], [60, "C"], [55, "C-"], [45, "D"], [0, "F"]];
export const letterFor = (score) => LETTERS.find(([min]) => score >= min)[1];
const fmtRest = sec => `${Math.floor(Math.round(sec) / 60)}:${String(Math.round(sec) % 60).padStart(2, "0")}`;
const clamp = (x) => Math.max(0, Math.min(1, x));
const mean = (xs) => xs.reduce((n, x) => n + x, 0) / xs.length;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// How full a workout was, 0 to 1. Rises fast at first, then levels off.
export const fullness = (amount, full) => Math.pow(clamp(amount / full), 0.72);

// How good a rest is, 0 to 1, against the suggested rest for that exercise. The full-marks range is
// wide on purpose, because taps are never exact.
export function restQuality(sec, rec) {
  if (!rec) return 1;
  const lo = Math.max(30, rec * 0.75), hi = Math.max(rec * 1.5, rec + 45);
  if (sec < 15) return 0.2;
  if (sec < lo) return 0.2 + (0.8 * (sec - 15)) / (lo - 15);
  if (sec <= hi) return 1;
  return Math.max(0.25, 1 - (0.75 * (sec - hi)) / 420);
}

// Average rest for each exercise, measured from its first tap to its last, so late taps in between
// cancel out. Long breaks when changing exercise are listed too (between: true).
export function restByExercise(w, find) {
  const clusters = setClusters(w), out = [];
  // Milliseconds from one group to another, without any stretch where the workout was left open.
  const span = (from, to) => clusters.slice(from + 1, to + 1).reduce((n, c) => n + (c.idle ? c.typical : c.gap), 0);
  const has = (c, exId) => c.sets.filter((x) => x.exId === exId);
  for (const exId of new Set(clusters.flatMap((c) => c.sets.map((x) => x.exId)))) {
    const rec = recommendedRest(find(exId));
    const at = clusters.flatMap((c, i) => (has(c, exId).length ? [i] : []));
    const later = at.slice(1).flatMap((i) => has(clusters[i], exId));
    if (!rec || !later.length) continue;
    const sec = span(at[0], at.at(-1)) / 1000 - later.reduce((n, x) => n + setSeconds(x.set), 0);
    out.push({ exId, rec, n: later.length, sec: Math.max(0, sec / later.length) });
  }
  clusters.forEach((c, i) => {
    const first = c.sets[0].exId;
    if (!i || c.idle || has(clusters[i - 1], first).length) return;
    const sec = c.gap / 1000 - c.sets.reduce((n, x) => n + setSeconds(x.set) + 90, -90);
    if (sec > 360) out.push({ exId: first, rec: 180, n: 1, sec, between: true });
  });
  return out;
}

// Did the taps spread out like a real workout, or was most of it ticked in one go?
export function tapsUsable(w) {
  const clusters = setClusters(w), sets = clusters.reduce((n, c) => n + c.sets.length, 0);
  return sets > 1 && clusters.length >= Math.max(2, sets / 3);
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
      if (e.muscle === "cardio" || best >= 240) {
        const now = Math.round(best / 60), more = now < 10 ? 10 : now + Math.max(1, Math.round(now / 10));
        out.push({ exId: ex.exId, text: `${more} minutes`, why: now < 10 ? "Build up to ten minutes first." : "A little longer than your longest." });
        continue;
      }
      out.push({ exId: ex.exId, text: `${best + 5} seconds`, why: "Five seconds longer than your best." });
    }
  }
  return out;
}

// What kind of workout this was, from what was logged.
export function workoutType(w, find) {
  const n = { weight: 0, reps: 0, hold: 0, cardio: 0 };
  let heavy = 0;
  for (const ex of w.exercises) for (const s of ex.sets.filter(isWork)) {
    const e = find(ex.exId);
    if (isCardioSet(s, e)) n.cardio++;
    else if (e.kind === "weight" && s.weight) { n.weight++; if (s.reps <= 5) heavy++; }
    else if (s.reps) n.reps++;
    else n.hold++;
  }
  const lifts = n.weight + n.reps + n.hold;
  if (!lifts) return n.cardio ? "Cardio" : "Workout";
  if (n.cardio) return "Mixed";
  if (n.weight >= lifts / 2) return heavy > n.weight / 2 ? "Heavy strength" : "Strength";
  return n.reps >= n.hold ? "Bodyweight" : "Core and holds";
}

// Useful reps: five or more build strength and size. Fewer count fully when the weight is heavy.
function repCredit(s, near) {
  if (s.reps) return s.reps >= 5 ? (s.reps > 40 ? 0.7 : 1) : near >= 0.85 ? 1 : 0.4 + s.reps * 0.1;
  return clamp((s.seconds || 0) / 20);
}

export function gradeWorkout(w, history, find, profile) {
  const others = history.filter((h) => h.id !== w.id && h.startedAt < w.startedAt);
  const type = workoutType(w, find);
  const lifts = [], cardio = [];
  for (const ex of w.exercises) for (const s of ex.sets.filter(isWork)) (isCardioSet(s, find(ex.exId)) ? cardio : lifts).push({ s, ex, e: find(ex.exId) });
  const work = lifts.length + cardio.length;
  const cardioMin = cardio.reduce((n, x) => n + (x.s.seconds || 0), 0) / 60;
  // Three minutes of cardio counts like one set, so a mixed workout adds up to one total.
  const cardioUnits = cardioMin / (FULL_MINUTES / FULL_SETS);
  const units = lifts.length + cardioUnits;
  const full = fullness(units, FULL_SETS);
  // Time in the workout, but never more than twice what the logged sets would normally take.
  const minutes = Math.min(workoutMs(w), 2 * typicalMs(w)) / 60e3;
  const timeScore = fullness(minutes, FULL_MINUTES);

  const parts = [], tips = [];
  // quality = how good the sets were, before counting how many there were.
  const add = (side, id, label, quality, detail, dose = full) => parts.push({ side, id, label, quality: clamp(quality), dose, detail });

  // Progress: best set next to the best set last time, per exercise.
  const progressOf = (list, valueOf) => {
    const out = [];
    for (const exId of new Set(list.map((x) => x.ex.exId))) {
      const prev = previousSets(others, exId, w.startedAt);
      if (!prev) continue;
      const kind = find(exId).kind;
      const now = Math.max(0, ...list.filter((x) => x.ex.exId === exId).map((x) => valueOf(x.s, kind, w.unit)));
      const then = Math.max(0, ...prev.sets.filter((s) => s.type !== "warmup").map((s) => valueOf(s, kind, prev.unit)));
      if (then && now) out.push(now / then);
    }
    return out;
  };
  // Holding steady earns 55% of progress points. A 5% improvement earns
  // full credit. Interpolate so a tiny gain cannot unlock all the points.
  const progressScore = ratios => mean(ratios.map(r => r >= 1
    ? clamp(0.55 + (r - 1) * 9) : Math.max(0.1, 0.55 - (1 - r) * 2)));
  const progressText = (ratios) => { const up = ratios.filter((r) => r >= 1.005).length; return `Beat last time on ${up} of ${ratios.length}`; };

  const comparisons = [];
  let hard = 0;
  const rests = restByExercise(w, find);
  let restAvg = null;
  if (lifts.length) {
    const planned = Math.max(work, w.plannedSets || 0);
    const done = work / planned;
    add("lift", "sets", "Sets", 0.4 + 0.6 * done, planned > work ? `${work} of ${planned} planned sets` : plural(work, "working set"));

    // Closeness to your best. With nothing to compare to yet, a set earns most of the credit, not all.
    let weighted = 0, near = 0, easy = {}, reps = 0, totalReps = 0, newLifts = 0;
    for (const x of lifts) {
      const before = bestEver(others, x.ex.exId, x.e.kind, w.unit);
      const best = Math.max(before, bestEver([w], x.ex.exId, x.e.kind, w.unit));
      const value = setValue(x.s, x.e.kind, w.unit, w.unit);
      const f = setEffort(value, best, x.e.kind);
      hard += f;
      near = best ? value / best : 0;
      if (!before) newLifts++;
      weighted += before ? f : f * 0.78;
      if (f < 0.5) easy[x.ex.exId] = (easy[x.ex.exId] || 0) + 1;
      reps += repCredit(x.s, near); totalReps += x.s.reps || 0;
    }
    const loaded = lifts.some((x) => x.e.kind === "weight" && x.s.weight);
    const nEasy = Object.values(easy).reduce((n, x) => n + x, 0);
    add("lift", "weight", loaded ? "Weight" : "Effort", weighted / lifts.length,
      newLifts === lifts.length ? "First session" : `${lifts.length - nEasy} of ${plural(lifts.length, "set")} near your best`);
    if (nEasy) {
      const ex = Object.entries(easy).sort((a, b) => b[1] - a[1])[0][0];
      tips.push({ part: "weight", title: "Check lighter sets", text: `${find(ex).name} · Mark warm-ups separately.` });
    }
    add("lift", "reps", totalReps ? "Reps" : "Hold time", reps / lifts.length, totalReps ? `${plural(totalReps, "rep")} in total` : `${fmtRest(lifts.reduce((n, x) => n + (x.s.seconds || 0), 0))} held`);
    if (reps / lifts.length < 0.85) tips.push({ part: "reps", title: totalReps ? "Get five or more reps" : "Hold a bit longer", text: totalReps ? "Some sets were very short. Use a weight you can lift at least five times." : "Aim for at least 20 seconds on each hold." });
    add("lift", "time", "Time", timeScore / (full || 1), `${plural(Math.max(1, Math.round(minutes)), "minute")} of training`);

    // Rest
    const pairs = lifts.length - new Set(lifts.map((x) => x.ex.exId)).size;
    if (pairs >= 1) {
      let q, note = "";
      if (tapsUsable(w) && rests.length) {
        const avg = (list, fn) => list.reduce((a, r) => a + fn(r) * r.n, 0) / list.reduce((a, r) => a + r.n, 0);
        const own = rests.filter((r) => !r.between);
        restAvg = avg(own.length ? own : rests, (r) => r.sec);
        q = avg(rests, (r) => restQuality(r.sec, r.rec));
      } else {
        restAvg = Math.max(0, workoutMs(w) / 1000 - lifts.reduce((n, x) => n + setSeconds(x.s), 0) - cardioMin * 60) / Math.max(1, lifts.length);
        q = restQuality(restAvg, mean(lifts.map((x) => recommendedRest(x.e))));
        note = "About ";
      }
      add("lift", "rest", "Rest", q, `${note}${fmtRest(restAvg)} between sets`);
      const worst = !note && rests.map((r) => ({ ...r, q: restQuality(r.sec, r.rec) })).filter((r) => r.q < 0.8).sort((a, b) => a.q - b.q)[0];
      if (worst) tips.push({ part: "rest", title: worst.sec < worst.rec ? "Rest a little longer" : "Keep rests shorter", text: worst.between ? `${Math.round(worst.sec / 60)} min before ${find(worst.exId).name}.` : `${find(worst.exId).name} · ${fmtRest(worst.sec)} rest. Try ${fmtRest(worst.rec)}.` });
      else if (note && q < 0.8) tips.push({ part: "rest", title: restAvg < 60 ? "Rest a little longer" : "Keep rests shorter", text: "Log each set as you finish it." });
    }
    const p = progressOf(lifts, (s, kind, unit) => setValue(s, kind, unit, w.unit));
    if (p.length) {
      comparisons.push(...p);
      add("lift", "progress", "Progress", progressScore(p), progressText(p));
      if (!p.every((r) => r >= 1.005)) tips.push({ part: "progress", title: "Match your best set", text: "Add a rep if your form stays steady." });
    }
    if (done < 0.95) tips.push({ part: "sets", title: "Finish your planned sets", text: `You did ${work} of ${planned}. If you're short on time, plan fewer.` });
  }
  if (cardio.length) {
    add("cardio", "time", lifts.length ? "Cardio" : "Time", 1, `${plural(Math.max(1, Math.round(cardioMin)), "minute")} of cardio`, fullness(lifts.length ? units : cardioMin, lifts.length ? FULL_SETS : FULL_MINUTES));
    const paceOf = (s) => (s.miles > 0 && s.seconds > 0 ? s.miles / s.seconds : 0);
    const bestPace = exId => Math.max(0, ...others.flatMap(h => h.exercises
      .filter(ex => ex.exId === exId).flatMap(ex => ex.sets.filter(isWork).map(paceOf))));
    const mine = cardio.filter((x) => paceOf(x.s));
    const miles = mine.reduce((n, x) => n + x.s.miles, 0), sec = mine.reduce((n, x) => n + x.s.seconds, 0);
    const dose = fullness(lifts.length ? units : cardioMin, lifts.length ? FULL_SETS : FULL_MINUTES);
    if (miles) {
      // Compare each discipline with itself. A bike record shouldn't lower a run.
      const best = new Map([...new Set(mine.map(x => x.ex.exId))].map(id => [id, bestPace(id)]));
      const quality = mine.reduce((total, { s, ex }) => {
        const before = best.get(ex.exId);
        return total + s.seconds * (before ? clamp(2 * paceOf(s) / before - 1) : 0.85);
      }, 0) / sec;
      add("cardio", "pace", "Pace", quality, `${fmtRest(sec / miles)} per mile`, dose);
    }
    // Compare like units. Never count adding a distance field as a huge gain.
    const p = progressOf(mine.length ? mine : cardio, mine.length ? paceOf : s => s.seconds || 0);
    if (p.length) {
      comparisons.push(...p);
      add("cardio", "progress", "Progress", progressScore(p), progressText(p), dose);
    }
    if (!miles && !lifts.length) tips.push({ part: "pace", title: "Add your distance", text: "Fill in the miles next time and your pace will count too." });
  }

  // Share the 100 points between lifting and cardio by how much of each you did, then between categories.
  const share = units ? { lift: lifts.length / units, cardio: cardioUnits / units } : { lift: 1, cardio: 0 };
  for (const side of ["lift", "cardio"]) {
    const mine = parts.filter((p) => p.side === side), sum = mine.reduce((n, p) => n + WEIGHTS[side][p.id], 0);
    for (const p of mine) p.weight = (WEIGHTS[side][p.id] / sum) * share[side];
  }
  // Mixed workouts can have two of the same category; show them as one row.
  const merged = [];
  for (const p of parts) {
    const same = p.id === "progress" && merged.find((m) => m.id === p.id);
    if (!same) { merged.push(p); continue; }
    const t = same.weight + p.weight;
    same.quality = (same.quality * same.weight + p.quality * p.weight) / (t || 1);
    same.weight = t;
    same.detail = progressText(comparisons);
  }
  const value = (p) => clamp(p.quality * p.dose);
  const total = (fn) => merged.reduce((n, p) => n + p.weight * fn(p), 0);
  // Reserve the top of the scale for demonstrated progress. A first
  // session can establish a baseline, but missing history isn't a PR.
  // Don't let rounding turn a near-perfect session into a perfect one.
  const baseline = comparisons.length === 0;
  const timeOnly = !lifts.length && !merged.some(p => p.id === "pace");
  const points = 100 * total(value);
  const ceiling = baseline || timeOnly ? 90 : points < 100 - 1e-8 ? 99 : 100;
  const score = Math.min(ceiling, Math.round(points));
  const gain = Object.fromEntries(merged.map((p) => [p.id, 100 * p.weight * p.dose * (1 - clamp(p.quality))]));

  // The biggest fix for a short workout is doing more, so that comes first when it's worth the most.
  if (full < 0.95 && work) {
    const only = cardio.length && !lifts.length;
    const remaining = Math.max(0, (w.plannedSets || 0) - work);
    tips.push({ part: "more", title: only ? "Cardio time" : "Working sets",
      text: only ? `${plural(Math.max(1, Math.round(cardioMin)), "minute")} logged. Plan a time you can repeat.`
        : remaining ? `${work} of ${w.plannedSets} planned. Save time for the last ${plural(remaining, "set")}.`
        : `${plural(lifts.length, "set")} logged. Warm-ups don’t count toward your score.` });
    gain.more = 100 * total((p) => clamp(p.quality)) - 100 * total(value);
  }
  // Avoid repeating volume and progress advice.
  const wantTip = (t) => !(profile?.coach && t.part === "progress") && !(t.part === "sets" && gain.more > 5);
  const next = profile?.coach ? [...new Set(w.exercises.filter((x) => x.sets.some(isWork)).map((x) => x.exId))]
    .map((id) => exerciseTarget(find(id), [w, ...history.filter((x) => x.id !== w.id && x.endedAt <= w.startedAt)], profile, w.endedAt))
    : nextTargets(w, find).slice(0, 4);
  return {
    score, letter: letterFor(score), type, workSets: work, minutes, hardSets: Math.round(hard * 10) / 10, restAvg,
    parts: merged.map((p) => ({ id: p.side === "cardio" && p.id === "time" && lifts.length ? "cardio" : p.id, label: p.label, detail: p.detail, weight: p.weight, score: Math.round(100 * value(p)) })),
    tips: tips.filter(wantTip).map((t) => ({ ...t, gain: Math.round(gain[t.part] || (t.part === "pace" ? 2 : 0)) })).filter((t) => t.gain > 0).sort((a, b) => b.gain - a.gain).slice(0, 2),
    next, muscles: muscleSets(w, find), summary: ceiling === 90 && points > 90
      ? (timeOnly ? "Time alone scores up to 90." : "Up to 90 until you have a past session to compare.")
      : summaryFor(score, work, cardio.length && !lifts.length ? cardioMin : minutes, type),
  };
}

// One plain sentence under the grade.
export function summaryFor(score, sets, minutes, type) {
  if (sets != null && score < 45) {
    if (!sets) return "No working sets logged, so there's nothing to grade yet.";
    const mins = plural(Math.max(1, Math.round(minutes)), "minute");
    return type === "Cardio" ? `${mins} of cardio` : `${plural(sets, "set")} in ${mins}`;
  }
  return score >= 95 ? "Excellent progress." : score >= 85 ? "Strong session." : score >= 70 ? "Solid session." : "Lighter session.";
}

// One bar per set for the recap picture: how close each set came to your best on that exercise
// (0 to 1), in the order you did them, and whether it beat everything before it.
export function setBars(w, history, find) {
  const others = history.filter((h) => h.id !== w.id && h.startedAt < w.startedAt), out = [];
  w.exercises.forEach((ex, group) => {
    const e = find(ex.exId), sets = ex.sets.filter(isWork);
    if (!sets.length) return;
    const timed = sets.every((s) => !s.reps);
    const value = (s) => (timed ? s.seconds || 0 : setValue(s, e.kind, w.unit, w.unit));
    const before = timed ? Math.max(0, ...others.flatMap((h) => h.exercises.filter((x) => x.exId === ex.exId).flatMap((x) => x.sets.filter(isWork).map((s) => s.seconds || 0)))) : bestEver(others, ex.exId, e.kind, w.unit);
    const best = Math.max(before, ...sets.map(value)) || 1;
    let top = before;
    for (const s of sets) {
      const v = value(s), record = before > 0 && v > top * 1.0001;
      top = Math.max(top, v);
      out.push({ group, muscle: e.muscle, h: clamp((v / best - 0.5) / 0.5), record });
    }
  });
  return out;
}
