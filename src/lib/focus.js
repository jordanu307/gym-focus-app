// "Train chest today" means chest. When you pick muscles, every exercise in the workout is for them.
// Soreness, yesterday's training or a bad night make the workout lighter; they never swap the muscle.
// Pain is the one exception: then there is no workout.
import { BUILD } from "./goals.js";
import { dailyPlan, dayStart, exerciseTarget, gearFor, isWork, parseMetrics, recentAreas, requirements, trainingPhase } from "./stats.js";
import { restFor } from "./rest.js";
import { spotsIn, spotsOf } from "../data/spots.js";
import { nextUp, splitDays } from "../data/splits.js";
import { INTERMEDIATE, levelOf } from "../data/levels.js";
import { groupOf } from "../data/groups.js";

// Each muscle has slots, one kind of movement each, best choice first. The first exercise you have the
// equipment for fills the slot, so a chest day is a flat press, an incline press and a fly, not three presses.
export const SLOTS = {
  chest: [
    ["bench-bb", "bench-db", "chest-press-m", "push-up", "fx-incline_push-up"],
    ["incline-bench-db", "incline-bench-bb", "fx-incline_push-up"],
    ["cable-fly", "pec-deck", "fly-db", "fx-push-up_wide"],
    ["chest-press-m", "chest-dip", "fx-dumbbell_bench_press_with_neutral_grip", "fx-push-ups_with_feet_elevated"],
    ["fx-incline_dumbbell_flyes", "push-up", "fx-pushups_close_and_wide_hand_positions"],
  ],
  back: [
    ["lat-pulldown", "pull-up", "row-db"],
    ["cable-row", "row-bb", "tbar-row", "fx-bent_over_two-dumbbell_row"],
    ["row-db", "assisted-pull-up", "fx-dumbbell_incline_row", "fx-hyperextensions_with_no_hyperextension_bench"],
    ["face-pull", "shrug-db", "fx-middle_back_shrug"],
    ["back-ext", "chin-up", "fx-bent_over_two-dumbbell_row_with_palms_in"],
  ],
  shoulders: [
    ["shoulder-press-db", "ohp-bb", "shoulder-press-m", "fx-shoulder_press_-_with_bands"],
    ["lateral-raise-db", "lateral-raise-cable", "fx-lateral_raise_-_with_bands"],
    ["rear-delt-fly", "fx-reverse_flyes", "fx-band_pull_apart"],
    ["fx-front_dumbbell_raise", "arnold-press"],
    ["arnold-press", "upright-row"],
  ],
  arms: [
    ["curl-db", "curl-bb", "cable-curl"],
    ["pushdown", "fx-lying_dumbbell_tricep_extension", "skull-crusher", "fx-push-ups_-_close_triceps_position", "fx-bench_dips"],
    ["hammer-curl", "incline-curl", "preacher-curl"],
    ["overhead-ext", "fx-seated_triceps_press", "fx-body_tricep_press", "fx-bench_dips"],
    ["incline-curl", "fx-concentration_curls", "cable-curl"],
  ],
  abs: [
    ["plank"], ["crunch", "cable-crunch"], ["fx-reverse_crunch", "hanging-leg-raise"],
    ["fx-dead_bug", "russian-twist"], ["fx-side_bridge", "fx-alternate_heel_touchers"],
  ],
  glutes: [
    ["hip-thrust", "fx-butt_lift_bridge"], ["fx-single_leg_glute_bridge", "kb-swing"], ["fx-glute_kickback"],
    ["fx-step-up_with_knee_raise"], ["fx-flutter_kicks"],
  ],
  legs: [
    ["squat-bb", "leg-press", "goblet-squat", "fx-bodyweight_squat"],
    ["rdl", "fx-stiff-legged_dumbbell_deadlift", "leg-curl", "fx-bodyweight_walking_lunge"],
    ["split-squat", "lunge-db", "fx-bodyweight_walking_lunge"],
    ["leg-ext", "fx-dumbbell_step_ups"],
    ["leg-curl", "fx-dumbbell_rear_lunge"],
  ],
  calves: [["calf-raise", "fx-standing_dumbbell_calf_raise"], ["fx-dumbbell_seated_one-leg_calf_raise"], ["fx-calf_raise_on_a_dumbbell"]],
};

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
const LATER = { glutes: 1, calves: 2, abs: 3 };
export function focusPlan(ids, workouts, profile, check, find, areas, now = Date.now()) {
  const coach = profile.coach, picked = BUILD.filter((b) => ids.includes(b.id)).sort((a, b) => (LATER[a.id] || 0) - (LATER[b.id] || 0)); // big lifts first, abs last
  const name = focusName(ids);
  if (check.pain) return { name: "Rest day", reasons: ["Skip training with pain or an injury. Ask a doctor or physical therapist."], notes: [], exercises: [] };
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
  const join = (list) => list.map((b) => b.label.toLowerCase()).join(" and ");
  const notes = [
    sore.length && `Lighter today: your ${join(sore)} ${sore.length > 1 || /s$/.test(sore[0].id) ? "are" : "is"} sore`,
    fresh.length && `Lighter today: you trained ${join(fresh)} yesterday`,
    tired && "Lighter today: your last workout was too much", deload && "Deload week: lighter on purpose", youth && "Under 18: train with a coach watching",
  ].filter(Boolean);

  const allowed = (id) => {
    const e = find(id);
    if (!canUse(e, coach) || (skipMachines && ["Machine", "Cable"].includes(e.equipment))) return false;
    return !(e.equipment === "Barbell" && (level < INTERMEDIATE || !age || youth));
  };
  // Exact parts (upper chest, biceps long head): today's pick, or the ones from the Goals page. Their moves take
  // turns with the usual ones and go first, while you're fresh.
  const parts = spotsIn(ids, check.spots ?? profile.spots), partsOf = (b) => parts.filter((s) => s.muscle === b.id);
  const slots = Object.fromEntries(picked.map((b) => {
    const mine = partsOf(b), base = SLOTS[b.id];
    return [b.id, mine.length ? base.flatMap((slot, i) => [...mine.map((s) => s.moves).filter((_, j) => i < 2 || j === i % mine.length), slot]) : base];
  }));
  const usable = Object.fromEntries(picked.map((b) => [b.id, [...new Set(slots[b.id].flat())].filter(allowed)]));
  const minutes = check.minutes ?? profile.sessionMinutes ?? 45, turn = check.rotation ?? 0;
  const maintain = ["cut", "maintain"].includes(phase);
  // Sets grow with your level and your time: 2 while you learn (3 if you have two hours), 3 for most people, 4 for advanced lifters with time for it.
  const full = youth || maintain || (level === 0 && minutes < 120) ? 2 : (phase === "bulk" || level > INTERMEDIATE) && minutes >= 60 ? 4 : minutes >= (level === 1 ? 45 : 30) ? 3 : 2;
  const less = (light ? 1 : 0) + (minutes <= 15 ? 1 : 0), sets = Math.max(1, full - less);
  // "Get stronger" puts one more set on your first two big lifts. "Stay consistent" keeps the workout short.
  const heavy = coach.goal === "strength" && level >= INTERMEDIATE && age >= 18 && !light && !maintain && minutes >= 30;
  const most = coach.goal === "habit" ? 4 : (level === 0 ? 5 : level > INTERMEDIATE ? 7 : 6) + (youth && minutes >= 60 ? 2 : 0); // under 18: more exercises, not more sets
  // A longer workout gets more exercises. They go to muscles that still need the work: past about 11 sets in one workout a
  // muscle gains very little from another (Remmert and others, 2025), so the extra ones stop at 12.
  const extraTime = coach.goal === "habit" ? 0 : minutes >= 120 ? 4 : minutes >= 90 ? 2 : minutes >= 75 ? 1 : 0, enough = 12;

  // Take the first slot of every muscle, then the second, and so on, until the time is used up. The muscles you want to
  // build (from sign-up or the Goals page) are picked first and get one more exercise than the rest.
  const used = new Set(), chosen = [], known = new Set(saved.flatMap((w) => w.exercises.filter((x) => x.sets.some(isWork)).map((x) => x.exId)));
  let left = minutes * 60 - 300; // warm-up
  const add = (id, muscle, round = 0, mine) => {
    if (!id || used.has(id) || (!mine && chosen.length >= most + extraTime)) return;
    const extra = heavy && BIG.includes(muscle) && find(id).compound && find(id).kind === "weight" && chosen.filter((x) => x.count > sets).length < 2 ? 1 : 0;
    const count = mine ? Math.max(1, mine.sets.length - less) : sets + extra, restSec = mine?.restSec ?? restFor(find(id), profile);
    if (!mine && chosen.length >= most && chosen.filter((x) => x.muscle === muscle).reduce((n, x) => n + x.count, count) > enough) return;
    const cost = 60 + count * 60 + (count - 1) * Math.max(60, restSec);
    if (cost > left && chosen.length && (!mine || check.minutes)) return; // a routine is only cut short if you said you have less time today
    left -= cost; used.add(id); chosen.push({ id, muscle, restSec, round, count });
  };
  // Your saved routine for the day, exactly as it is, unless you swapped or shuffled something.
  const mine = check.routine || [], swaps = (check.picks ?? []).map((id) => [id, picked.find((b) => usable[b.id].includes(id))?.id ?? (mine.some((x) => x.exId === id) ? groupOf(find(id)) : null)]).filter(([, m]) => m);
  if (swaps.length) swaps.forEach(([id, m]) => add(id, m));
  else if (mine.length && !turn) mine.forEach((x) => add(x.exId, groupOf(find(x.exId)), 0, x));
  else {
    const want = picked.filter((b) => (profile.build || []).includes(b.id)), rest = picked.filter((b) => !want.includes(b));
    const next = Object.fromEntries(picked.map((b) => [b.id, 0]));
    const turns = want.length && rest.length ? [want, rest, want, ...Array.from({ length: 14 }, () => picked)] : Array.from({ length: 15 }, () => picked);
    turns.forEach((group, round) => group.forEach((b) => {
      // Lifts you already do come first, so you can build on them.
      const options = (slots[b.id][next[b.id]++] || []).filter((id) => usable[b.id].includes(id) && !used.has(id)).sort((x, y) => known.has(y) - known.has(x));
      if (options.length) add(options[turn % options.length], b.id, want.length && rest.length ? Math.max(0, round - 1) : round);
    }));
    // Whatever was picked first, you still do the big lifts first.
    const place = (x) => picked.findIndex((b) => b.id === x.muscle);
    chosen.sort((a, b) => a.round - b.round || place(a) - place(b));
  }
  const missing = picked.filter((b) => !usable[b.id].length);
  if (!chosen.length) return { name, reasons: [`${picked.map((b) => b.label).join(" and ")} needs some equipment. Tap Edit to add what you have.`], notes: [], exercises: [] };
  const noMove = parts.filter((s) => !s.moves.some(allowed));
  if (noMove.length) notes.push(`${noMove.map((s) => s.label).join(" and ")} needs equipment you haven’t added`);
  if (missing.length) notes.push(`${missing.map((b) => b.label).join(" and ")} needs equipment you haven’t added`);
  return {
    name, reasons: notes, notes, canRefresh: picked.some((b) => slots[b.id].some((s) => s.filter((id) => usable[b.id].includes(id)).length > 1)),
    estimate: Math.ceil(minutes - left / 60),
    exercises: chosen.map(({ id, muscle, restSec, count }) => ({
      exId: id, restSec, spot: parts.find((s) => spotsOf(find(id)).includes(s.id))?.label, sets: Array.from({ length: count }, () => ({ type: "normal" })),
      target: exerciseTarget(find(id), saved, profile, now, light || phase === "cut"),
      alternatives: (usable[muscle] || []).filter((x) => !used.has(x)),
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
  if (check.focus?.length) return focusPlan(check.focus, workouts, profile, check, find, areas, now);
  const rest = dailyPlan(workouts, profile, check, find, areas, now);
  // With a split, today is the next day of it, or the day you tapped (even on a rest day).
  const days = splitDays(profile), tapped = days.find((x) => x.name === check.splitDay);
  if (!tapped && /^Rest/.test(rest.name)) return rest;
  if (days.length) {
    // Something on the next day is sore? A day that leaves it alone goes first, if you have one.
    const next = nextUp(days, workouts, find, now), order = days.map((_, i) => days[(next + i) % days.length]);
    const saved = (x) => routines.find((r) => r.fromSplit && r.name === x.name);
    const works = (x) => (saved(x)?.exercises.length ? [...routineAreas(saved(x).exercises, find, areas)] : x.muscles.flatMap((m) => AREAS[m] || []));
    const day = tapped || order.find((x) => !works(x).some((a) => check.sore.includes(a))) || order[0], routine = saved(day);
    return { ...focusPlan(day.muscles, workouts, profile, { ...check, routine: routine?.exercises, spots: check.spots ?? day.spots ?? profile.spots }, find, areas, now), name: day.name, ...(routine ? { id: routine.id } : {}) };
  }
  const ids = autoFocus(workouts, profile, check, find, areas, now);
  return ids.length ? focusPlan(ids, workouts, profile, check, find, areas, now) : rest;
}
