// Strength score: something you build up, from 0 to 100. 100 means very strong for your weight, sex and age in
// every muscle, shown again and again. More sets on one day never raise it. For each muscle, over 90 days:
//   1. your best set of each day becomes an estimated one-rep max (Epley, see stats.js);
//   2. that is compared with what a very strong lifter of your weight, sex and age would lift on that exercise;
//   3. your two best days are averaged, so one lucky set or a typo can't decide it;
//   4. it has to be proven: one day unlocks 40% of the score, ten different days unlock all of it.
// The overall score is the average of all six muscle groups. One you haven't trained counts as 0, so a single
// huge leg day can't get anywhere near 100.
// Bigger people lift more, but not in proportion, so the comparison uses bodyweight to the power 2/3
// (the usual allometric rule for strength). Over 40 the target follows the powerlifting age table (1.13 at 50,
// 1.34 at 60, 1.645 at 70). Under 19 it is eased, rounded from average competition results by age. The "strong lifter" numbers below are Spotter's own rounded
// estimates, meant to compare your muscles with each other. They are not a medical or competition standard.
import { MUSCLES, fullName } from "../data/exercises.js";
import { muscleFocus } from "../data/muscleFocus.js";
import { convert, e1rm, isWork, metricsOf, parseMetrics } from "./stats.js";

const WINDOW = 90 * 864e5, REF = 75; // kg
export const PROVEN = 10; // training days that unlock a muscle's full score
const proof = (days) => 0.4 + 0.6 * Math.sqrt(Math.min(PROVEN - 1, days - 1) / (PROVEN - 1));
const TEEN = { 14: 0.75, 15: 0.8, 16: 0.85, 17: 0.9, 18: 0.95 }, OLDER = [[40, 1], [50, 1.13], [60, 1.34], [70, 1.645], [80, 2.05]];
export function ageFactor(age) {
  if (!age) return 1;
  if (age < 19) return TEEN[Math.max(14, age)];
  if (age <= 40) return 1;
  const i = Math.min(OLDER.length - 2, OLDER.findLastIndex(([a]) => a <= age)), [[a, x], [b, y]] = OLDER.slice(i, i + 2);
  return 1 / (x + (y - x) * Math.min(1, (age - a) / (b - a)));
}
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

export const LEVELS = [[90, "Elite"], [70, "Strong"], [45, "Solid"], [20, "Building"], [0, "Starting out"]];
export const levelFor = (score) => LEVELS.find(([min]) => score >= min)[1];
// Quick progress at first, slower near the top. 1 is a strong lifter; 100 points is 10% beyond that.
const curve = (r) => Math.min(100, 100 * (r / 1.1) ** 0.75);
const match = (table, name) => table.find(([re]) => re.test(name))?.[1];

// One set's score, or null when Spotter has nothing sensible to compare it with.
export function setScore(s, e, unit, body) {
  const name = fullName(e).toLowerCase();
  if (e.kind === "weight" && s.weight > 0 && s.reps > 0) {
    if (!body.kg || /assisted/.test(name) || s.reps > 20) return null;
    const ratio = match(LIFTS, name) ?? FALLBACK[e.equipment];
    if (!ratio) return null;
    const female = body.female ? (e.muscle === "legs" ? 0.75 : 0.62) : 1;
    const strong = ratio * female * ageFactor(body.age) * REF ** (1 / 3) * body.kg ** (2 / 3);
    return curve(e1rm(convert(s.weight, unit, "kg"), s.reps) / strong);
  }
  const goal = e.kind === "reps" ? match(REPS, name) : e.muscle !== "cardio" && e.kind === "time" ? match(HOLDS, name) : null;
  const value = e.kind === "reps" ? s.reps : s.seconds;
  return goal && value > 0 ? curve(value / (goal * ageFactor(body.age) * (body.female ? 0.75 : 1))) : null;
}

export function bodyOf(profile) {
  const m = metricsOf(profile), { weight, age } = parseMetrics(m);
  return { kg: weight ? convert(weight, m.units === "us" ? "lb" : "kg", "kg") : null, female: m.gender === "female", age };
}

function byMuscle(workouts, find, body, now) {
  const out = {};
  for (const w of workouts) {
    if (w.startedAt > now || w.startedAt < now - WINDOW) continue;
    const day = new Date(w.startedAt).toDateString();
    for (const ex of w.exercises) {
      const e = find(ex.exId);
      if (e.muscle === "cardio") continue;
      for (const s of ex.sets.filter(isWork)) {
        const score = setScore(s, e, w.unit, body);
        if (score == null) continue;
        const m = (out[e.muscle] ??= { days: {}, regions: {}, top: -1 });
        m.days[day] = Math.max(m.days[day] || 0, score);
        if (score > m.top) Object.assign(m, { top: score, exId: ex.exId, set: s, unit: w.unit, at: w.startedAt });
        for (const r of muscleFocus(e).primary) m.regions[r] = Math.max(m.regions[r] || 0, score);
      }
    }
  }
  for (const m of Object.values(out)) {
    const [first, second = first] = Object.values(m.days).sort((a, b) => b - a);
    m.count = Object.keys(m.days).length;
    m.score = Math.round((first + second) / 2 * proof(m.count));
  }
  return out;
}

export function strengthScores(workouts, find, profile, now = Date.now()) {
  const body = bodyOf(profile), groups = MUSCLES.filter((m) => m.id !== "cardio");
  const best = byMuscle(workouts, find, body, now), old = byMuscle(workouts, find, body, now - 30 * 864e5);
  const muscles = groups.filter((m) => best[m.id]).map(({ id, name }) => {
    const { score, count, exId, set, unit, at } = best[id];
    return { id, name, score, days: Math.min(count, PROVEN), exId, set, unit, at, level: levelFor(score), change: old[id] ? score - old[id].score : null };
  }).sort((a, b) => b.score - a.score);
  // The body picture: each part's best lift, held back by the same proof as its muscle.
  const regions = {};
  for (const m of muscles) for (const [r, x] of Object.entries(best[m.id].regions)) regions[r] = Math.max(regions[r] || 0, Math.round(x * proof(m.days)));
  const overall = muscles.length ? Math.round(muscles.reduce((n, m) => n + m.score, 0) / groups.length) : null;
  return { needsWeight: !body.kg, muscles, regions, overall, level: overall == null ? null : levelFor(overall),
    missing: groups.filter((m) => !best[m.id]).map((m) => m.name) };
}

// How a workout (or a month) was shared between muscles, in whole percents that add up to 100.
export function muscleSplit(groups) {
  const list = groups.filter((g) => g.id !== "cardio" && g.sets > 0), total = list.reduce((n, g) => n + g.sets, 0);
  const out = list.map((g) => { const exact = (100 * g.sets) / total; return { ...g, pct: Math.floor(exact), rest: exact % 1 }; });
  let left = 100 - out.reduce((n, g) => n + g.pct, 0);
  for (const g of [...out].sort((a, b) => b.rest - a.rest)) if (left-- > 0) g.pct++;
  return out.map(({ rest, ...g }) => g).sort((a, b) => b.pct - a.pct);
}
