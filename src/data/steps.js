// The written steps for exercises that need their own words. Everything else uses the steps for its movement (HowTo.jsx).
// Match exercise ids one by one. Never guess from a name or a muscle.
export const ownSteps = [
  [["fx-leverage_incline_chest_press"], ["Keep your back against the incline pad.","Press the handles up and forward.","Return slowly."]],
  [["cable-fly","fx-cable_crossover"], ["Step forward between the high cables.","Sweep both handles down and together.","Keep a soft bend in your elbows on the return."]],
  [["fx-sumo_deadlift"], ["Take a wide stance with hands inside your knees.","Brace and keep the bar close.","Stand tall, then lower under control."]],
  [["row-db"], ["Brace your free hand on a stable support.","Row toward your hip without rotating.","Lower the dumbbell slowly."]],
  [["fx-leverage_iso_row","tbar-row"], ["Keep your chest against the pad.","Draw your elbows back.","Return the handles under control."]],
  [["assisted-pull-up"], ["Set the assistance before stepping onto the machine.","Pull your elbows down toward your sides.","Lower slowly with the support."]],
  [["fx-barbell_shrug"], ["Hold the bar in front of your thighs.","Lift your shoulders straight up.","Pause and lower slowly."]],
  [["shoulder-press-m"], ["Set the handles near shoulder height.","Press up with your back against the pad.","Lower the handles slowly."]],
  [["lateral-raise-cable","fx-standing_low-pulley_deltoid_raise"], ["Stand side-on to the low cable.","Raise the handle out to your side.","Lower slowly without leaning."]],
  [["rear-delt-fly","fx-seated_bent-over_rear_delt_raise"], ["Sit and hinge forward over your thighs.","Raise the weights out to your sides.","Lower without swinging."]],
  [["fx-reverse_machine_flyes"], ["Face the pad with your chest supported.","Open your arms with elbows slightly bent.","Return slowly."]],
  [["fx-one_arm_dumbbell_preacher_curl"], ["Rest your upper arm on the pad.","Curl without lifting your elbow.","Lower the dumbbell slowly."]],
  [["overhead-ext","fx-cable_rope_overhead_triceps_extension","fx-triceps_overhead_extension_with_rope"], ["Face away from the cable and lean forward.","Extend your elbows with your upper arms steady.","Bend your elbows slowly to return."]],
  [["front-squat"], ["Rest the bar on the front of your shoulders.","Keep your elbows high as you squat.","Drive up through both feet."]],
  [["hack-squat"], ["Set your shoulders under the pads.","Bend your knees while keeping your back supported.","Press through both feet without snapping your knees straight."]],
  [["leg-press"], ["Plant both feet on the platform.","Lower only as far as your hips stay against the pad.","Press smoothly without snapping your knees straight."]],
  [["split-squat"], ["Rest your back foot on a stable bench.","Lower with your front heel planted.","Push through your front foot to stand."]],
  [["lunge-db"], ["Step forward with the weights at your sides.","Lower with your front foot planted.","Stand and step through with the other leg."]],
  [["fx-barbell_walking_lunge"], ["Balance the bar across your upper back.","Step forward and lower under control.","Stand and step through with the other leg."]],
  [["fx-incline_cable_flye"], ["Rest your back on the incline bench.","Bring the handles together over your chest.","Open slowly with a soft bend in your elbows."]],
  [["fx-cable_preacher_curl"], ["Rest your upper arms on the pad.","Curl the cable handle without lifting your elbows.","Lower slowly."]],
  [["fx-straight-arm_pulldown"], ["Hinge slightly at the hips.","Sweep the handle toward your thighs with soft elbows.","Let it rise slowly."]],
  [["hammer-curl","fx-hammer_curls"], ["Keep your palms facing each other.","Curl without swinging your upper arms.","Lower slowly."]],
  [["fx-standing_cable_wood_chop"], ["Stand sideways to a high pulley.","Guide the handle across your body toward the opposite hip.","Return slowly and repeat on both sides."]],
  [["fx-bodyweight_squat"], ["Stand with both feet planted.","Bend your hips and knees, reaching forward for balance.","Push through both feet to stand."]],
];
// These use another movement's steps.
export const sameSteps = {
  "pushdown": [
    "fx-triceps_pushdown_-_rope_attachment"
  ],
  "overheadext": [
    "fx-seated_triceps_press"
  ],
  "bridge": [
    "hip-thrust"
  ],
  "pullup": [
    "fx-weighted_pull_ups",
    "pull-up"
  ],
  "lateral": [
    "lateral-raise-db",
    "fx-side_lateral_raise"
  ],
  "goblet": [
    "goblet-squat",
    "fx-goblet_squat"
  ],
  "swing": [
    "kb-swing"
  ],
  "legext": [
    "leg-ext",
    "fx-leg_extensions"
  ],
  "plank": [
    "plank"
  ],
  "pushup": [
    "push-up",
    "fx-pushups"
  ],
  "crunch": [
    "crunch",
    "fx-crunches"
  ]
};
// From the big library, and checked: the steps for their movement are right for them.
export const usualSteps = ["fx-barbell_bench_press_-_medium_grip","fx-barbell_incline_bench_press_-_medium_grip","fx-incline_dumbbell_press","fx-dumbbell_flyes","fx-bent_over_two-dumbbell_row","fx-wide-grip_lat_pulldown","fx-seated_cable_rows","fx-front_cable_raise","fx-barbell_curl","fx-dumbbell_alternate_bicep_curl","fx-cable_hammer_curls_-_rope_attachment","fx-ez-bar_skullcrusher","fx-lying_triceps_press","fx-lying_dumbbell_tricep_extension","fx-tricep_dumbbell_kickback","fx-dips_-_triceps_version","fx-smith_machine_squat","fx-barbell_lunge","fx-dumbbell_lunges","fx-lying_leg_curls","fx-seated_leg_curl","fx-standing_leg_curl","fx-standing_calf_raises","fx-seated_calf_raise","fx-thigh_abductor","fx-thigh_adductor"];
