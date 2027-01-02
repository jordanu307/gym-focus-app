// The building blocks of every workout Spotter writes: one kind of movement each, with the exercises that do it.
// Groups split by | go from best to fallback. Spotter uses the first group you have the equipment for and never mixes in a worse
// one just for variety. Within a group, week A, B and C take turns.
// rank: 0 is a big lift, 1 another lift for several muscles, 2 one muscle, 3 calves and abs. Workouts go in that order;
// push and pull days also keep each muscle's exercises together (focus.js).
// RECIPE goes up when this file gives clearly better workouts, so people with an older plan are offered the new one.
export const RECIPE = 3;
const m = (muscle, rank, text, side) => ({ muscle, rank, tiers: text.split("|").map((t) => t.trim().split(" ")), ...(side ? { side } : {}) });
export const MOVES = {
  bench: m("chest", 0, "bench-bb bench-db chest-press-m | fx-dumbbell_floor_press | push-up | fx-incline_push-up"),
  incline: m("chest", 0, "incline-bench-db incline-bench-bb fx-leverage_incline_chest_press | fx-push-ups_with_feet_elevated | fx-incline_push-up"),
  fly: m("chest", 2, "cable-fly pec-deck | fly-db | fx-push-up_wide"),
  fly2: m("chest", 2, "fx-low_cable_crossover fx-incline_cable_flye | fx-incline_dumbbell_flyes | fx-push-up_wide"),
  press2: m("chest", 1, "chest-press-m bench-db | push-up | fx-incline_push-up"),
  pulldown: m("back", 0, "lat-pulldown pull-up assisted-pull-up | row-db"),
  row: m("back", 0, "cable-row row-bb tbar-row | fx-bent_over_two-dumbbell_row row-db"),
  row2: m("back", 1, "row-db tbar-row fx-dumbbell_incline_row | fx-bent_over_two-dumbbell_row_with_palms_in"),
  face: m("back", 2, "face-pull"),
  lowback: m("back", 2, "back-ext | fx-hyperextensions_with_no_hyperextension_bench"),
  shrug: m("back", 2, "shrug-db"),
  ohp: m("shoulders", 0, "shoulder-press-db ohp-bb shoulder-press-m | fx-shoulder_press_-_with_bands"),
  side: m("shoulders", 2, "lateral-raise-db lateral-raise-cable | fx-lateral_raise_-_with_bands"),
  side2: m("shoulders", 2, "lateral-raise-cable | fx-seated_side_lateral_raise"),
  rear: m("shoulders", 2, "rear-delt-fly fx-reverse_machine_flyes | fx-reverse_flyes | fx-band_pull_apart"),
  arnold: m("shoulders", 1, "arnold-press"),
  curl: m("arms", 2, "curl-db curl-bb cable-curl", "biceps"),
  tri: m("arms", 2, "pushdown skull-crusher | fx-lying_dumbbell_tricep_extension fx-tricep_dumbbell_kickback | fx-push-ups_-_close_triceps_position | fx-bench_dips", "triceps"),
  curl2: m("arms", 2, "hammer-curl incline-curl preacher-curl", "biceps"),
  tri2: m("arms", 2, "overhead-ext | fx-seated_triceps_press | fx-bench_dips", "triceps"),
  curl3: m("arms", 2, "incline-curl fx-concentration_curls", "biceps"),
  squat: m("legs", 0, "squat-bb leg-press hack-squat | goblet-squat | fx-bodyweight_squat"),
  hinge: m("legs", 0, "rdl | fx-stiff-legged_dumbbell_deadlift"),
  lunge: m("legs", 1, "split-squat lunge-db | fx-dumbbell_step_ups | fx-bodyweight_walking_lunge"),
  hamstrings: m("legs", 2, "leg-curl fx-seated_leg_curl | fx-dumbbell_rear_lunge"),
  quads: m("legs", 2, "leg-ext | fx-freehand_jump_squat"),
  thrust: m("glutes", 0, "hip-thrust fx-barbell_glute_bridge | fx-pull_through | fx-single_leg_glute_bridge fx-butt_lift_bridge"),
  glute2: m("glutes", 2, "fx-one-legged_cable_kickback | fx-glute_kickback fx-step-up_with_knee_raise"),
  glute3: m("glutes", 1, "fx-pull_through | fx-step-up_with_knee_raise fx-butt_lift_bridge"),
  glute4: m("glutes", 2, "fx-single_leg_glute_bridge fx-butt_lift_bridge"),
  calf: m("calves", 3, "calf-raise fx-standing_calf_raises | fx-standing_dumbbell_calf_raise"),
  calf2: m("calves", 3, "fx-seated_calf_raise fx-calf_press_on_the_leg_press_machine | fx-dumbbell_seated_one-leg_calf_raise"),
  crunch: m("abs", 3, "cable-crunch | crunch"),
  raise: m("abs", 3, "hanging-leg-raise | fx-reverse_crunch"),
  hold: m("abs", 3, "plank fx-dead_bug"),
  twist: m("abs", 3, "russian-twist fx-side_bridge"),
};
for (const id in MOVES) MOVES[id].id = id;

// Every muscle's movements, most important first. Used when you put a day together yourself.
export const BY_MUSCLE = {
  legs: "squat hinge lunge hamstrings quads", chest: "bench incline press2 fly fly2", back: "pulldown row row2 face lowback shrug", shoulders: "ohp side rear arnold side2",
  glutes: "thrust glute2 glute3 glute4", arms: "curl tri curl2 tri2 curl3", calves: "calf calf2", abs: "crunch raise hold twist",
};
for (const id in BY_MUSCLE) BY_MUSCLE[id] = BY_MUSCLE[id].split(" ").map((x) => MOVES[x]);

// The days people really train, in the order a coach would fill them: if there's only time for three, the first three are the right
// ones. Each has an A, B and C that fit together over a week, so every big muscle is trained at least twice and gets close to ten sets
// (American College of Sports Medicine, 2026).
const DAYS = {
  "abs arms back chest glutes legs shoulders": ["squat bench row hamstrings side tri curl crunch fly", "hinge ohp pulldown lunge curl tri2 incline raise", "squat incline row2 thrust side curl2 tri hold"],
  "arms back chest shoulders": ["bench row ohp pulldown side tri curl fly rear", "incline pulldown press2 row2 side curl tri2 rear", "bench row ohp pulldown curl2 tri rear fly"],
  "abs calves glutes legs": ["squat hinge lunge hamstrings calf crunch quads thrust calf2", "squat thrust quads hamstrings calf2 raise lunge glute2", "hinge squat lunge quads calf hold hamstrings"],
  "arms chest shoulders triceps": ["bench ohp incline side tri fly tri2", "incline press2 ohp side tri2 fly tri", "ohp bench incline tri side fly tri2"],
  "arms back biceps": ["pulldown row curl row2 curl2 face lowback curl3", "row pulldown curl2 row2 face curl3 lowback", "pulldown row2 curl row face curl2"],
  "calves glutes legs": ["squat hinge lunge hamstrings calf quads thrust calf2", "squat thrust hamstrings quads calf2 lunge calf glute2", "hinge squat lunge calf thrust quads"],
  "back chest": ["bench row incline pulldown fly row2 press2 face", "incline pulldown press2 row2 fly face"],
  "arms shoulders": ["ohp curl tri side curl2 tri2 rear", "ohp tri2 curl2 side tri curl rear"],
  "glutes legs": ["squat hinge thrust lunge hamstrings quads glute2", "squat thrust lunge hamstrings quads glute2"],
  "arms chest shoulders": ["bench ohp incline curl tri side curl2 tri2", "incline ohp press2 tri2 curl2 side fly"],
};
// What a day falls back on when you don't have the equipment for a movement: the next one for the same muscle that hasn't come up yet.
// At home that turns rows into floor back extensions, and deadlifts into lunges, instead of four kinds of push-up. Nothing at home
// trains the shoulders on their own, so on a day with chest in it another push-up does.
export const fillIn = (moves, can) => moves.reduce((list, v) => {
  const other = (muscle) => BY_MUSCLE[muscle].find((x) => can(x) && !list.includes(x) && x.side === v.side);
  const next = can(v) ? v : other(v.muscle) ?? (v.id === "ohp" && !BY_MUSCLE.shoulders.some(can) && moves.some((x) => x.muscle === "chest") ? other("chest") : null);
  return next && !list.includes(next) ? [...list, next] : list;
}, []);

// muscles you picked, side: "triceps" or "biceps" when the day only wants half of the arm, turn: which week.
export function dayMoves(muscles, side, turn = 0) {
  const day = DAYS[[...muscles, ...(side ? [side] : [])].sort().join(" ")], mine = muscles.map((x) => BY_MUSCLE[x].filter((v) => !side || !v.side || v.side === side)), list = day ? day[turn % day.length].split(" ").map((x) => MOVES[x]) : [];
  // Then, or for any other mix, every muscle takes a turn. Arms take two, because biceps and triceps are two muscles.
  const order = Object.keys(BY_MUSCLE).filter((x) => muscles.includes(x)).map((x) => [...mine[muscles.indexOf(x)]]);
  while (order.some((x) => x.length)) for (const x of order) list.push(...x.splice(0, x[0]?.side && !side && muscles.length > 1 ? 2 : 1));
  return [...new Set(list)];
}
