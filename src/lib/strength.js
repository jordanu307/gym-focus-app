// Strength score: how strong each muscle is for your size, 0 to 100. More sets never raise it; lifting
// better does. For each muscle it takes your best lift of the last 90 days:
//   1. your best set becomes an estimated one-rep max (Epley, see stats.js);
//   2. that is compared with what a strong lifter of your weight and sex would lift on that exercise;
//   3. the comparison becomes a score that rises quickly at first and slows down near the top.
// Bigger people lift more, but not in proportion, so the comparison uses bodyweight to the power 2/3
// (the usual allometric rule for strength). The "strong lifter" numbers below are Spotter's own rounded
// estimates, meant to compare your muscles with each other. They are not a medical or competition standard.
import { MUSCLES, fullName } from "../data/exercises.js";
import { muscleFocus } from "../data/muscleFocus.js";
import { convert, e1rm, isWork, metricsOf, parseMetrics } from "./stats.js";

const WINDOW = 90 * 864e5, REF = 75; // kg
// Estimated one-rep max of a strong 75 kg man, in bodyweights. Dumbbells are per hand. First match wins.
const LIFTS = [
  [/close.grip bench/, 1.1], [/incline.*(bench|press).*dumbbell|dumbbell.*incline.*press/, 0.44], [/incline.*(bench|press)/, 1.1], [/decline.*bench.*dumbbell/, 0.5],
  [/(bench|floor) press.*dumbbell/, 0.5], [/bench press/, 1.35], [/chest press/, 1.2], [/pec deck|butterfly/, 0.9], [/fly.*(dumbbell)|flyes/, 0.24], [/(chest fly|crossover).*cable|cable.*crossover/, 0.3],
  [/romanian|stiff.leg.*(barbell)/, 1.5], [/stiff.leg.*dumbbell/, 0.55], [/deadlift/, 2.1], [/hip thrust|glute bridge.*barbell/, 2.2],
  [/front squat/, 1.4], [/goblet/, 0.6], [/hack squat/, 2], [/leg press/, 3.2], [/split squat|lunge|step.up/, 0.32], [/squat.*dumbbell/, 0.4], [/squat/, 1.75],
  [/leg extension/, 1], [/leg curl/, 0.8], [/calf.*dumbbell/, 0.5], [/calf/, 1.8], [/swing/, 0.5],
  [/lateral raise|side lateral|front.*raise|rear delt|reverse fl/, 0.15], [/arnold/, 0.31], [/(shoulder|overhead|military) press.*(dumbbell|kettlebell)/, 0.35], [/(shoulder|overhead|military) press/, 0.85], [/upright row/, 0.7],
  [/pulldown/, 1.05], [/face pull/, 0.45], [/shrug.*dumbbell/, 0.55], [/shrug/, 1.7], [/row.*(dumbbell|kettlebell)/, 0.5], [/row/, 1.1],
  [/hammer/, 0.27], [/incline.*curl|concentration/, 0.2], [/curl.*dumbbell/, 0.24], [/wrist curl/, 0.4], [/curl/, 0.6],
  [/pushdown/, 0.6], [/skull|overhead triceps|triceps.*(cable|barbell)/, 0.5], [/triceps.*dumbbell/, 0.2],
];
// Bodyweight moves: reps (or seconds) in one set from a strong lifter.
const REPS = [[/push.?up/, 45], [/pull.?up/, 15], [/chin.?up/, 16], [/dip/, 22], [/leg raise|pike/, 18], [/ab wheel|rollout/, 18], [/back extension|hyperext/, 30], [/twist/, 50], [/crunch|sit.?up/, 45], [/squat|lunge/, 50], [/bridge/, 40]];
const HOLDS = [[/plank/, 150], [/side bridge/, 90]];
const FALLBACK = { Barbell: 0.8, Dumbbell: 0.25, Cable: 0.5, Machine: 0.9, "Smith Machine": 0.9, Kettlebell: 0.3, "EZ bar": 0.5 };

export const LEVELS = [[75, "Elite"], [60, "Strong"], [45, "Solid"], [25, "Building"], [0, "Starting out"]];
export const levelFor = (score) => LEVELS.find(([min]) => score >= min)[1];
const curve = (r) => Math.round(100 * (1 - Math.exp(-1.1 * r)));
const match = (table, name) => table.find(([re]) => re.test(name))?.[1];

// One set's score, or null when Spotter has nothing sensible to compare it with.
export function setScore(s, e, unit, body) {
  const name = fullName(e).toLowerCase();
  if (e.kind === "weight" && s.weight > 0 && s.reps > 0) {
    if (!body.kg || /assisted/.test(name) || s.reps > 20) return null;
    const ratio = match(LIFTS, name) ?? FALLBACK[e.equipment];
    if (!ratio) return null;
    const female = body.female ? (e.muscle === "legs" ? 0.75 : 0.62) : 1;
    const strong = ratio * female * REF ** (1 / 3) * body.kg ** (2 / 3);
    return curve(e1rm(convert(s.weight, unit, "kg"), s.reps) / strong);
  }
  const goal = e.kind === "reps" ? match(REPS, name) : e.muscle !== "cardio" && e.kind === "time" ? match(HOLDS, name) : null;
  const value = e.kind === "reps" ? s.reps : s.seconds;
  return goal && value > 0 ? curve(value / (goal * (body.female ? 0.75 : 1))) : null;
}

export function bodyOf(profile) {
  const m = metricsOf(profile), { weight } = parseMetrics(m);
  return { kg: weight ? convert(weight, m.units === "us" ? "lb" : "kg", "kg") : null, female: m.gender === "female" };
}

function bestByMuscle(workouts, find, body, now) {
  const best = {}, regions = {};
  for (const w of workouts) {
    if (w.startedAt > now || w.startedAt < now - WINDOW) continue;
    for (const ex of w.exercises) {
      const e = find(ex.exId);
      if (e.muscle === "cardio") continue;
      for (const s of ex.sets.filter(isWork)) {
        const score = setScore(s, e, w.unit, body);
        if (score == null) continue;
        if (score > (best[e.muscle]?.score ?? -1)) best[e.muscle] = { score, exId: ex.exId, set: s, unit: w.unit, at: w.startedAt };
        for (const r of muscleFocus(e).primary) regions[r] = Math.max(regions[r] || 0, score);
      }
    }
  }
  return { best, regions };
}

export function strengthScores(workouts, find, profile, now = Date.now()) {
  const body = bodyOf(profile);
  const { best, regions } = bestByMuscle(workouts, find, body, now), { best: old } = bestByMuscle(workouts, find, body, now - 30 * 864e5);
  const muscles = MUSCLES.filter((m) => best[m.id]).map((m) => ({
    id: m.id, name: m.name, ...best[m.id], level: levelFor(best[m.id].score),
    change: old[m.id] ? best[m.id].score - old[m.id].score : null,
  })).sort((a, b) => b.score - a.score);
  const overall = muscles.length ? Math.round(muscles.reduce((n, m) => n + m.score, 0) / muscles.length) : null;
  return { needsWeight: !body.kg, muscles, regions, overall, level: overall == null ? null : levelFor(overall),
    missing: MUSCLES.filter((m) => m.id !== "cardio" && !best[m.id]).map((m) => m.name) };
}

// How a workout (or a month) was shared between muscles, in whole percents that add up to 100.
export function muscleSplit(groups) {
  const list = groups.filter((g) => g.id !== "cardio" && g.sets > 0), total = list.reduce((n, g) => n + g.sets, 0);
  const out = list.map((g) => { const exact = (100 * g.sets) / total; return { ...g, pct: Math.floor(exact), rest: exact % 1 }; });
  let left = 100 - out.reduce((n, g) => n + g.pct, 0);
  for (const g of [...out].sort((a, b) => b.rest - a.rest)) if (left-- > 0) g.pct++;
  return out.map(({ rest, ...g }) => g).sort((a, b) => b.pct - a.pct);
}
