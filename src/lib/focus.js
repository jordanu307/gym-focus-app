// "Train chest today" means chest. When you pick muscles, every exercise in the workout is for them.
// Soreness, yesterday's training or a bad night make the workout lighter; they never swap the muscle.
// Pain is the one exception: then there is no workout.
import { inOrder } from "./order.js";
import { BUILD } from "./goals.js";
import { dailyPlan, dayStart, exerciseTarget, gearFor, hurt, isWork, parseMetrics, recentAreas, requirements, trainingPhase } from "./stats.js";
import { restFor } from "./rest.js";
import { spotsIn, spotsOf } from "../data/spots.js";
import { nextUp, splitDays } from "../data/splits.js";
import { INTERMEDIATE, levelOf } from "../data/levels.js";
import { groupOf } from "../data/groups.js";
import { BY_MUSCLE, dayMoves, fillIn } from "../data/moves.js";

// Each muscle's movements as plain lists of exercises, best first (data/moves.js). Finding exercises uses the same lists.
export const SLOTS = Object.fromEntries(Object.entries(BY_MUSCLE).map(([id, list]) => [id, list.map((v) => v.tiers.flat())]));

// Bodyweight moves that still need something to hang from, dip on or hook under.
const NEEDS_STATION = new Set(["pull-up", "chin-up", "chest-dip", "triceps-dip", "hanging-leg-raise", "back-ext", "ab-wheel"]);
const NEEDS_BENCH = new Set(["fly-db", "fx-incline_dumbbell_flyes", "fx-dumbbell_bench_press_with_neutral_grip", "fx-dumbbell_incline_row", "incline-curl",
  "fx-lying_dumbbell_tricep_extension", "fx-dumbbell_seated_one-leg_calf_raise", "fx-decline_dumbbell_bench_press", "fx-alternate_incline_dumbbell_curl", "fx-decline_barbell_bench_press"]);
const PUSH_UPS = /push-up$|pushups|push-ups/;

export function canUse(e, coach) {
  const everything = coach.equipment === "gym" && !coach.gear, gear = gearFor(coach);
  if (NEEDS_STATION.has(e.id)) return everything;
  if (e.id !== "fx-incline_push-up" && PUSH_UPS.test(e.id) && !coach.pushups) return false;
  if (e.equipment === "Bodyweight" || everything) return true;
  const needs = requirements[e.id] ?? { Dumbbell: NEEDS_BENCH.has(e.id) ? ["db", "bench"] : ["db"], Barbell: ["bar"], Cable: ["cable"] }[e.equipment];
  return !!needs && needs.every((x) => gear.includes(x));
}

const has = (ids, list) => list.every((x) => ids.includes(x));
export function focusName(ids) {
  const labels = BUILD.filter((b) => ids.includes(b.id)).map((b) => b.label);
  const upper = ["chest", "back", "shoulders", "arms"], lower = ["legs", "glutes", "calves"];
  if (ids.length >= 6 || (has(ids, ["chest", "back", "legs"]))) return "Full body";
  if (has(ids, ["chest", "back"]) && ids.length > 2 && ids.every((x) => upper.includes(x))) return "Upper body";
  if (ids.length > 2 && ids.every((x) => lower.includes(x))) return "Lower body";
  if (labels.length === 1) return ({ Calves: "Calf", Abs: "Abs" }[labels[0]] ?? labels[0].replace(/s$/, "")) + " day";
  const rest = labels.slice(1).map((x) => x.toLowerCase());
  return labels[0] + (rest.length > 1 ? ", " + rest.slice(0, -1).join(", ") : "") + " and " + rest.at(-1);
}

const BIG = ["chest", "back", "shoulders", "legs", "glutes"];
const ARM_HALVES = { triceps: "tricepsLong,tricepsSide", biceps: "bicepsLong,bicepsShort,brachialis" }; // as written in data/splits.js
// Too hard to start with, or only there to help until you can do a pull-up. You can still swap them in.
const TOO_HARD = new Set(["pull-up", "chin-up", "chest-dip", "hanging-leg-raise", "fx-freehand_jump_squat"]);
export const suits = (id, level) => (level < INTERMEDIATE ? !TOO_HARD.has(id) : id !== "assisted-pull-up");
// One from each list, then the next from each, and so on.
const rounds = (lists) => Array.from({ length: Math.max(...lists.map((x) => x.length)) }, (_, i) => lists.map((x) => x[i]).filter(Boolean)).flat();
const LATER = { glutes: 1, calves: 2, abs: 3 };
export function focusPlan(ids, workouts, profile, check, find, areas, now = Date.now()) {
  const coach = profile.coach, picked = BUILD.filter((b) => ids.includes(b.id)).sort((a, b) => (LATER[a.id] || 0) - (LATER[b.id] || 0)); // big lifts first, abs last
  const name = focusName(ids);
  if (check.pain) return hurt();
  const { age, weight, capacity } = parseMetrics(coach.metrics ?? {});
  const youth = age !== null && age < 18, level = levelOf(coach);
  const skipMachines = weight && capacity && weight > capacity;
  const saved = workouts.filter((w) => w.endedAt <= now && w.endedAt > w.startedAt);
  const yesterday = recentAreas(saved.filter((w) => w.endedAt >= dayStart(dayStart(now) - 1)), find, areas, now);
  // With a saved routine, only what's really in it counts: triceps from yesterday's push day don't make pull day lighter.
  const inIt = check.routine?.length ? routineAreas(check.routine, find, areas) : null;
  const uses = (b, list) => list.some((area) => AREAS[b.id].includes(area) && (!inIt || inIt.has(area)));
  const sore = picked.filter((b) => uses(b, check.sore)), fresh = picked.filter((b) => !sore.includes(b) && uses(b, Object.keys(yesterday)));
  const tired = check.feel === "much", phase = trainingPhase(coach), deload = phase === "deload";
  const light = tired || deload || sore.length > 0 || fresh.length > 0;
  const already = saved.some((w) => w.endedAt >= dayStart(now));
  const join = (list) => list.map((b) => b.label.toLowerCase()).join(" and ");
  const notes = [
    sore.length && `Lighter today: your ${join(sore)} ${sore.length > 1 || /s$/.test(sore[0].id) ? "are" : "is"} sore`,
    fresh.length && `Lighter: you ${already ? "already trained" : "trained"}${fresh.length > 2 ? "" : " " + join(fresh)} ${already ? "today" : "yesterday"}`,
    tired && "Lighter today: your last workout was too much", deload && "Deload week: lighter on purpose", youth && "Under 18: train with a coach watching",
  ].filter(Boolean);

  const allowed = (id) => {
    const e = find(id);
    if (!canUse(e, coach) || (skipMachines && ["Machine", "Cable"].includes(e.equipment))) return false;
    return !(e.equipment === "Barbell" && (level < INTERMEDIATE || !age || youth));
  };
  // The split's own push and pull days ask for half of the arm. That's not an exact part, it's just which arm exercises fit.
  const wanted = check.spots ?? profile.spots ?? [], half = ["triceps", "biceps"].find((x) => wanted.length && wanted.join() === ARM_HALVES[x]);
  // Exact parts (upper chest, biceps long head): today's pick, or the ones from the Goals page. Their moves take
  // turns with the usual ones and go first, while you're fresh.
  const parts = half ? [] : spotsIn(ids, wanted);
  const ofMuscle = (id) => {
    const base = BY_MUSCLE[id].filter((v) => !half || !v.side || v.side === half), mine = parts.filter((s) => s.muscle === id).map((s) => ({ id: "part " + s.id, muscle: id, tiers: [s.moves] }));
    return mine.length ? base.flatMap((v, i) => [...mine.filter((_, j) => i < 2 || j === i % mine.length), v]) : base;
  };
  const usable = Object.fromEntries(picked.map((b) => [b.id, [...new Set(ofMuscle(b.id).flatMap((v) => v.tiers.flat()))].filter(allowed)]));
  const minutes = check.minutes ?? profile.sessionMinutes ?? 45, turn = check.rotation ?? 0;
  const maintain = ["cut", "maintain"].includes(phase);
  // Three hard sets for almost everyone with the time for it, four for advanced lifters and while bulking, two when it's short, under
  // 18, or while you're only keeping what you have. In half an hour, two sets of four or five lifts beat three sets of two.
  const full = youth || maintain ? 2 : (phase === "bulk" && minutes >= 60) || (level > INTERMEDIATE && minutes >= 75) ? 4 : minutes >= 45 ? 3 : 2;
  // Lighter days drop a set, but never to one: a single set isn't a workout. Only 15 minutes or an easy week you chose do that.
  const less = (light ? 1 : 0) + (minutes <= 15 ? 1 : 0), fewest = minutes <= 15 || deload ? 1 : 2, sets = Math.max(fewest, full - less);
  // "Get stronger" puts one more set on your first two big lifts. "Stay consistent" keeps the workout short.
  const heavy = coach.goal === "strength" && level >= INTERMEDIATE && age >= 18 && !light && !maintain && minutes >= 30;
  const most = coach.goal === "habit" ? 4 : (level > INTERMEDIATE ? 7 : 6) + (youth && minutes >= 60 ? 2 : 0) - (light && full - less < fewest ? 1 : 0); // under 18: more exercises, not more sets
  // A longer workout gets more exercises. They go to muscles that still need the work: past about 11 sets in one workout a
  // muscle gains very little from another (Remmert and others, 2025), so the extra ones stop at 12.
  const extraTime = coach.goal === "habit" ? 0 : minutes >= 120 ? 4 : minutes >= 90 ? 2 : minutes >= 75 ? 1 : 0, enough = 12;

  // The day's movements in the order a coach would fill them, until the time is used up.
  const used = new Set(), chosen = [], known = new Set(saved.flatMap((w) => w.exercises.filter((x) => x.sets.some(isWork)).map((x) => x.exId)));
  let left = minutes * 60 - (minutes <= 10 ? 180 : minutes <= 20 ? 240 : 300); // warm-up
  const add = (id, muscle, move, mine) => {
    if (!id || used.has(id) || (!mine && chosen.length >= most + extraTime)) return;
    const e = find(id), extra = heavy && BIG.includes(muscle) && e.compound && e.kind === "weight" && chosen.filter((x) => x.count > sets).length < 2 ? 1 : 0;
    let count = mine ? Math.max(Math.min(fewest, mine.sets.length), mine.sets.length - less) : sets + extra, restSec = mine?.restSec ?? restFor(e, profile);
    if (!mine && chosen.length >= most && chosen.filter((x) => x.muscle === muscle).reduce((n, x) => n + x.count, count) > enough) return;
    const time = (n) => 60 + n * 60 + (n - 1) * Math.max(60, restSec);
    // No room for three sets of a smaller lift? Two still fit at the end.
    if (!mine && count > 2 && move?.rank > 1 && time(count) > left && time(2) <= left) count = 2;
    const cost = time(count);
    if (cost > left && chosen.length && (!mine || check.minutes)) return; // a routine is only cut short if you said you have less time today
    left -= cost; used.add(id); chosen.push({ id, muscle, restSec, count, twins: move?.same ?? [], rank: move?.rank ?? (["calves", "abs"].includes(muscle) ? 3 : e.compound ? 1 : 2) });
  };
  // Your saved routine for the day, exactly as it is, unless you swapped or shuffled something.
  const mine = check.routine || [], swaps = (check.picks ?? []).map((id) => [id, picked.find((b) => usable[b.id].includes(id))?.id ?? (mine.some((x) => x.exId === id) ? groupOf(find(id)) : null)]).filter(([, m]) => m);
  const want = picked.filter((b) => (profile.build || []).includes(b.id)).map((b) => b.id);
  if (swaps.length) swaps.forEach(([id, m]) => add(id, m));
  else if (mine.length && !turn) mine.forEach((x) => add(x.exId, groupOf(find(x.exId)), null, x));
  else {
    let moves = parts.length ? rounds(picked.map((b) => ofMuscle(b.id))) : fillIn(dayMoves(ids, half, turn), (v) => v.tiers.flat().some((id) => allowed(id) && suits(id, level)));
    // The muscles you want to build always get two exercises, right after the first two lifts.
    if (want.length < picked.length) {
      const first = moves.slice(0, 2), more = rounds(want.map((id) => ofMuscle(id).filter((v) => !first.includes(v) && v.tiers.flat().some(allowed)).slice(0, first.some((v) => v.muscle === id) ? 1 : 2)));
      moves = [...new Set([...first, ...more, ...moves])];
    }
    for (const v of moves) {
      // The best group of exercises you have the equipment for. Lifts you already do come first, so you can build on them.
      const best = v.tiers.map((tier) => tier.filter((id) => allowed(id) && suits(id, level))).find((tier) => tier.length);
      const same = best?.filter((id) => !used.has(id)).sort((x, y) => known.has(y) - known.has(x));
      if (same?.length) add(same[turn % same.length], v.muscle, { rank: v.rank, same });
    }
    // Big lifts first, while you're fresh. Then lifts for one muscle, and calves and abs at the end.
    const lead = (x) => (parts.length && parts.some((s) => s.moves.includes(x.id)) ? 0 : 1);
    chosen.sort((a, b) => lead(a) - lead(b) || a.rank - b.rank || want.includes(b.muscle) - want.includes(a.muscle));
    // Push and pull days finish one muscle before the next, so you aren't jumping back to chest after triceps. Muscles grow about the
    // same in any order, and get strongest at whatever comes first (Nunes and others, 2021), so the third week starts with shoulders.
    // Days with push and pull keep taking turns: one side rests while the other works.
    if (half) { const first = (x) => chosen0.findIndex((y) => y.muscle === x.muscle), chosen0 = [...chosen]; chosen.sort((a, b) => first(a) - first(b)); }
  }
  const missing = picked.filter((b) => !usable[b.id].length);
  if (!chosen.length) return { name, reasons: [`${picked.map((b) => b.label).join(" and ")} needs some equipment. Tap Edit to add what you have.`], notes: [], exercises: [] };
  const noMove = parts.filter((s) => !s.moves.some(allowed));
  if (noMove.length) notes.push(`${noMove.map((s) => s.label).join(" and ")} needs equipment you haven’t added`);
  if (missing.length) notes.push(`${missing.map((b) => b.label).join(" and ")} needs equipment you haven’t added`);
  return {
    name, reasons: notes, notes, canRefresh: picked.some((b) => ofMuscle(b.id).some((v) => v.tiers.flat().filter((id) => usable[b.id].includes(id)).length > 1)),
    estimate: Math.ceil(minutes - left / 60),
    exercises: chosen.map(({ id, muscle, restSec, count, twins }) => ({
      exId: id, restSec, spot: parts.find((s) => spotsOf(find(id)).includes(s.id))?.label, sets: Array.from({ length: count }, () => ({ type: "normal" })),
      target: exerciseTarget(find(id), saved, profile, now, light || phase === "cut"),
      alternatives: [...new Set([...twins, ...(usable[muscle] || [])])].filter((x) => !used.has(x)), twins,
    })),
  };
}

// Which sore spots on the Recovery page belong to each muscle you can pick.
const AREAS = {
  chest: ["chest"], back: ["upper", "lower"], shoulders: ["shoulders"], arms: ["biceps", "triceps", "forearms"],
  abs: ["sides"], glutes: ["glutes"], legs: ["quads", "hamstrings", "inner"], calves: ["calves"],
};

// Nothing is filled in for people. When they skip a question, this fills the gap from what they've logged,
// or with the choice that works for anyone: no equipment, easy sets.
export function fillCoach(answers, workouts, profile, find) {
  const used = workouts.flatMap((w) => w.exercises.map((x) => find(x.exId))), gear = new Set(used.map((e) => e.equipment));
  const experience = answers.experience ?? (workouts.length >= 8 ? "regular" : "new");
  const equipment = answers.equipment ?? (["Barbell", "Machine", "Cable", "Smith Machine"].some((x) => gear.has(x)) ? "gym" : gear.has("Dumbbell") ? "db" : "home");
  return { ...answers, goal: answers.goal ?? profile.aim ?? "muscle", experience, equipment, pushups: answers.pushups ?? (levelOf({ experience }) >= INTERMEDIATE || used.some((e) => /push-up/i.test(e.name) ) ? 10 : 0) };
}

// "Pick for me": one sensible day, never a random mix. Beginners train the whole body; everyone else gets
// the split that has rested longest. Sore muscles and yesterday's muscles sit out, and the muscles you
// want to build (Goals page) win ties.
const SPLITS = [["chest", "shoulders", "arms"], ["back", "arms"], ["legs", "glutes", "calves"], ["chest", "back", "legs"]];
export function autoFocus(workouts, profile, check, find, areas, now = Date.now()) {
  const coach = profile.coach, start = dayStart(now), build = profile.build || [];
  const areaOf = (target) => Object.keys(areas).find((a) => areas[a].targets.includes(target));
  const rested = {}; // whole days since each muscle was trained, 7 at most
  for (const b of BUILD) {
    const days = workouts.filter((w) => w.endedAt <= now && w.exercises.some((x) => AREAS[b.id].includes(areaOf(find(x.exId).target)) && x.sets.some(isWork)))
      .map((w) => Math.round((start - dayStart(w.endedAt)) / 864e5));
    rested[b.id] = Math.min(7, ...days);
  }
  const free = BUILD.map((b) => b.id).filter((id) => rested[id] > 1 && !AREAS[id].some((a) => check.sore.includes(a)) && SLOTS[id].flat().some((x) => canUse(find(x), coach)));
  const learning = levelOf(coach) < INTERMEDIATE, splits = learning ? [["chest", "back", "legs", "abs"], ...SPLITS] : SPLITS;
  const value = (ids) => ids.reduce((n, id) => n + rested[id], 0) / ids.length + 2 * ids.filter((id) => build.includes(id)).length;
  const options = splits.map((ids, i) => ({ ids: ids.filter((id) => free.includes(id)), whole: ids.every((id) => free.includes(id)), i })).filter((x) => x.ids.length);
  if (learning && options[0]?.whole && options[0].i === 0) return options[0].ids;
  options.sort((a, b) => b.whole - a.whole || value(b.ids) - value(a.ids) || a.i - b.i);
  return options[0]?.ids ?? free.slice(0, 2);
}

const routineAreas = (exercises, find, areas) => new Set(exercises.map((x) => Object.keys(areas).find((a) => areas[a].targets.includes(find(x.exId).target))));

// The workout on the Home card: your picks if you made any today, otherwise Spotter chooses the muscles.
export function planToday(workouts, profile, check, find, areas, now = Date.now(), routines = []) {
  const plan = pickToday(workouts, profile, check, find, areas, now, routines);
  return { ...plan, exercises: inOrder(plan.exercises, check.order) };
}
function pickToday(workouts, profile, check, find, areas, now, routines) {
  if (check.focus?.length) return focusPlan(check.focus, workouts, profile, check, find, areas, now);
  if (check.pain) return hurt();
  // With a split, today is the next day of it, or the day you tapped. There's always a workout here: people decide for
  // themselves when to take a day off.
  const days = splitDays(profile), tapped = days.find((x) => x.name === check.splitDay);
  if (days.length) {
    // Something on the next day is sore? A day that leaves it alone goes first, if you have one.
    const next = nextUp(days, workouts, find, now), order = days.map((_, i) => days[(next + i) % days.length]);
    const saved = (x) => routines.find((r) => r.fromSplit && r.name === x.name);
    const works = (x) => (saved(x)?.exercises.length ? [...routineAreas(saved(x).exercises, find, areas)] : x.muscles.flatMap((m) => AREAS[m] || []));
    const day = tapped || order.find((x) => !works(x).some((a) => check.sore.includes(a))) || order[0], routine = saved(day);
    return { ...focusPlan(day.muscles, workouts, profile, { ...check, routine: routine?.exercises, spots: check.spots ?? day.spots ?? profile.spots }, find, areas, now), name: day.name, ...(routine ? { id: routine.id } : {}) };
  }
  const ids = autoFocus(workouts, profile, check, find, areas, now);
  if (ids.length) return focusPlan(ids, workouts, profile, check, find, areas, now);
  // Everything is sore or was just trained: what's left, or else a lighter workout for the whole body.
  const left = dailyPlan(workouts, profile, check, find, areas, now);
  return left.exercises.length > 1 ? left : focusPlan(SPLITS.at(-1), workouts, profile, check, find, areas, now);
}
