// The parts of each muscle you can aim for. Muscle heads always work together, so a part means "this exercise works
// it more", never "only this". Why each one is here:
// - Incline presses work the upper chest more: https://pubmed.ncbi.nlm.nih.gov/33049982/
// - Overhead extensions stretch the long head of the triceps: https://pubmed.ncbi.nlm.nih.gov/35819335/
// - Leg extensions reach the middle quad, which squats barely grow. Seated calf raises work the soleus.
// `key` parts are worth suggesting to anyone who missed them. The rest only show up if you pick them.
// `moves` are the best choices first, from gym to no equipment.
const p = (id, label, regions, moves, key = false) => ({ id, label, regions: regions.split(" "), moves: moves.split(" "), key });
export const SPOTS = {
  chest: [
    p("upperChest", "Upper chest", "upperPec", "incline-bench-db incline-bench-bb fx-leverage_incline_chest_press fx-incline_dumbbell_flyes fx-incline_cable_flye fx-push-ups_with_feet_elevated", true),
    p("midChest", "Middle chest", "pec", "bench-db bench-bb chest-press-m pec-deck cable-fly fly-db push-up fx-push-up_wide", true),
    p("lowerChest", "Lower chest", "pec", "fx-cable_crossover fx-decline_dumbbell_bench_press fx-leverage_decline_chest_press fx-decline_barbell_bench_press chest-dip fx-incline_push-up", true),
  ],
  back: [
    p("lats", "Lats", "lats", "lat-pulldown pull-up row-db fx-straight-arm_pulldown chin-up assisted-pull-up", true),
    p("upperBack", "Upper back", "midBack", "cable-row row-bb tbar-row fx-dumbbell_incline_row fx-bent_over_two-dumbbell_row face-pull", true),
    p("traps", "Traps", "trapTop trapLow", "shrug-db fx-barbell_shrug fx-cable_shrugs fx-leverage_shrug"),
    p("lowerBack", "Lower back", "spine", "back-ext fx-hyperextensions_with_no_hyperextension_bench"),
  ],
  shoulders: [
    p("frontDelt", "Front delts", "anterior", "shoulder-press-db shoulder-press-m ohp-bb fx-front_dumbbell_raise arnold-press fx-shoulder_press_-_with_bands", true),
    p("sideDelt", "Side delts", "lateral", "lateral-raise-db lateral-raise-cable fx-seated_side_lateral_raise upright-row fx-lateral_raise_-_with_bands", true),
    p("rearDelt", "Rear delts", "rear", "rear-delt-fly fx-reverse_machine_flyes fx-reverse_flyes fx-cable_rear_delt_fly fx-band_pull_apart", true),
  ],
  arms: [
    p("bicepsLong", "Biceps long head", "biLong", "incline-curl fx-drag_curl fx-alternate_incline_dumbbell_curl fx-close-grip_standing_barbell_curl", true),
    p("bicepsShort", "Biceps short head", "biShort", "preacher-curl fx-concentration_curls fx-spider_curl fx-cable_preacher_curl fx-wide-grip_standing_barbell_curl", true),
    p("brachialis", "Brachialis", "brachialis", "hammer-curl fx-cable_hammer_curls_-_rope_attachment fx-cross_body_hammer_curl fx-standing_dumbbell_reverse_curl", true),
    p("tricepsLong", "Triceps long head", "triLong", "overhead-ext fx-seated_triceps_press fx-standing_dumbbell_triceps_extension fx-cable_rope_overhead_triceps_extension fx-body_tricep_press", true),
    p("tricepsSide", "Triceps lateral head", "triOuter", "pushdown fx-tricep_dumbbell_kickback close-grip-bench fx-push-ups_-_close_triceps_position fx-bench_dips", true),
    p("forearms", "Forearms", "flexors extensors", "fx-seated_dumbbell_palms-up_wrist_curl fx-seated_dumbbell_palms-down_wrist_curl fx-cable_wrist_curl fx-standing_dumbbell_reverse_curl"),
  ],
  abs: [
    p("upperAbs", "Upper abs", "abs", "cable-crunch crunch fx-ab_crunch_machine fx-crunch_-_legs_on_exercise_ball", true),
    p("lowerAbs", "Lower abs", "abs", "hanging-leg-raise fx-reverse_crunch fx-flat_bench_lying_leg_raise fx-bent-knee_hip_raise", true),
    p("obliques", "Obliques", "oblique", "russian-twist fx-side_bridge fx-cable_russian_twists fx-cross-body_crunch fx-oblique_crunches", true),
  ],
  glutes: [
    p("mainGlutes", "Main glutes", "gluteMax", "hip-thrust fx-barbell_glute_bridge fx-butt_lift_bridge fx-single_leg_glute_bridge fx-glute_kickback", true),
    p("sideGlutes", "Side glutes", "gluteSide", "fx-thigh_abductor fx-monster_walk fx-lateral_bound"),
  ],
  legs: [
    p("outerQuads", "Outer and inner quads", "quadOuter quadInner", "leg-press squat-bb hack-squat goblet-squat split-squat fx-bodyweight_squat", true),
    p("midQuads", "Middle quads", "quadMid", "leg-ext fx-single-leg_leg_extension fx-weighted_sissy_squat", true),
    p("upperHams", "Upper hamstrings", "hamOuter hamInner", "rdl fx-stiff-legged_dumbbell_deadlift fx-stiff-legged_barbell_deadlift", true),
    p("lowerHams", "Lower hamstrings", "hamOuter hamInner", "leg-curl fx-seated_leg_curl fx-lying_leg_curls fx-natural_glute_ham_raise", true),
    p("innerLegs", "Adductors", "adductors", "fx-thigh_adductor fx-plie_dumbbell_squat fx-band_hip_adductions"),
  ],
  calves: [
    p("upperCalves", "Upper calves", "gastroc", "calf-raise fx-standing_calf_raises fx-standing_dumbbell_calf_raise fx-calf_raise_on_a_dumbbell", true),
    p("lowerCalves", "Lower calves", "soleus", "fx-seated_calf_raise fx-dumbbell_seated_one-leg_calf_raise fx-barbell_seated_calf_raise", true),
  ],
};
for (const muscle in SPOTS) for (const s of SPOTS[muscle]) s.muscle = muscle;
export const ALL_SPOTS = Object.values(SPOTS).flat();
export const findSpot = (id) => ALL_SPOTS.find((s) => s.id === id);
export const spotsIn = (muscles, ids = []) => ALL_SPOTS.filter((s) => muscles.includes(s.muscle) && ids.includes(s.id));

// Which parts an exercise works most, from what it trains and how it's done.
export function spotsOf(e) {
  const name = e.name.toLowerCase(), has = (re) => re.test(name);
  switch (e.target) {
    case "Chest":
      if (has(/feet (elevated|on)|decline push|low crossover/)) return ["upperChest"];
      if (has(/incline push|decline|dip/)) return ["lowerChest"];
      if (has(/incline/)) return ["upperChest"];
      return has(/crossover|cross over/) ? ["midChest", "lowerChest"] : ["midChest"];
    case "Lats": return ["lats"];
    case "Upper back": return has(/face pull/) ? ["upperBack", "rearDelt"] : ["upperBack"];
    case "Traps": return ["traps"];
    case "Lower back": return ["lowerBack"];
    case "Shoulders":
      if (has(/external rotation|internal rotation/) && !has(/fly/)) return [];
      if (has(/rear|reverse fly|back fly|pull apart|low pulley row to neck/)) return ["rearDelt"];
      if (has(/lateral|upright|crucifix|iron cross|power partials/)) return has(/front/) ? ["frontDelt", "sideDelt"] : ["sideDelt"];
      return ["frontDelt"];
    case "Biceps":
      if (has(/hammer|reverse|zottman/)) return ["brachialis", ...(has(/reverse|zottman/) ? ["forearms"] : [])];
      if (has(/preacher|concentration|spider|wide|inner|high|prone|over incline/)) return ["bicepsShort"];
      if (has(/incline|drag|close.grip/)) return ["bicepsLong"];
      return ["bicepsLong", "bicepsShort"];
    case "Triceps":
      if (has(/overhead|behind the head|seated triceps press|standing (one-arm )?(triceps|towel)|one-arm triceps|body tricep press/)) return ["tricepsLong"];
      return has(/skull|lying|french|decline/) ? ["tricepsLong", "tricepsSide"] : ["tricepsSide"];
    case "Forearms": return ["forearms"];
    case "Abs":
      if (has(/twist|side|oblique|windmill|heel touch|rotation|wood|chop|bike|bicycle|pallof|cross-body/)) return ["obliques"];
      if (has(/leg|reverse|hip raise|knee|scissor|flutter|bottoms|tuck|pike|jackknife/)) return has(/crunch, legs/) ? ["upperAbs"] : ["lowerAbs"];
      return has(/plank|roll|dead bug|wheel|v-up|hollow/) ? ["upperAbs", "lowerAbs"] : ["upperAbs"];
    case "Glutes": return ["mainGlutes"];
    case "Abductors": return ["sideGlutes"];
    case "Adductors": return has(/lateral bound/) ? ["sideGlutes", "innerLegs"] : ["innerLegs"];
    case "Quads": return has(/leg extension|sissy/) ? ["midQuads"] : has(/plie|sumo|wide.stance/) ? ["outerQuads", "innerLegs"] : ["outerQuads"];
    case "Hamstrings": return has(/leg curl|hamstring curl|glute.?ham|hamstring slides/) ? ["lowerHams"] : ["upperHams"];
    case "Calves": return has(/seated/) ? ["lowerCalves"] : has(/reverse/) ? [] : ["upperCalves"];
    default: return [];
  }
}
