// Original short cues for gentle movement. Source URLs are for maintainers.
const upper = "https://www.mayoclinic.org/healthy-lifestyle/adult-health/multimedia/shoulder-stretches/vid-20084699";
const lower = "https://www.nhs.uk/live-well/exercise/how-to-stretch-after-exercising/";
const desk = "https://www.newcastle-hospitals.nhs.uk/services/newcastle-occupational-health-service/information-for-staff/physiotherapy/self-help-leaflets/1-minute-body-check/";

export const stretches = {
  chest: {
    label: "Chest", targets: ["Chest"], name: "Chest opener", seconds: 20, both: true, source: upper,
    cue: "Sit tall. Draw your elbows back and gently squeeze your shoulder blades.",
  },
  shoulders: {
    label: "Shoulders", targets: ["Shoulders"], name: "Cross-body reach", seconds: 20, source: upper,
    cue: "Bring your arm across your chest. Support it above the elbow. Keep your shoulder down.",
  },
  biceps: {
    label: "Biceps", targets: ["Biceps"], name: "Standing biceps stretch", seconds: 15,
    source: "https://myhealth.alberta.ca/Health/aftercareinformation/pages/conditions.aspx?hwid=zp4494",
    cue: "Straighten your arm out to the side at hip height. Ease your wrist back, fingers down. Relax the shoulder.",
  },
  forearms: {
    label: "Forearms", targets: ["Forearms"], name: "Wrist release", seconds: 15,
    source: "https://www.mayoclinic.org/healthy-lifestyle/adult-health/multimedia/forearm-stretches/vid-20084698",
    cue: "Reach one arm forward with the palm down. Let the hand drop at the wrist. Use your other hand to ease it a little closer to you.",
  },
  sides: {
    label: "Sides", targets: ["Abs"], name: "Standing side bend", seconds: 2, repeats: 3,
    source: "https://www.nhs.uk/live-well/exercise/flexibility-exercises/",
    cue: "Slide the opposite hand down your thigh without twisting. Stand tall between holds.",
  },
  quads: {
    label: "Quads", targets: ["Quads"], name: "Supported quad stretch", seconds: 20, source: lower,
    cue: "Hold a wall for balance. Bring your heel toward your seat, knees together and chest tall.",
  },
  inner: {
    label: "Inner thigh", targets: ["Adductors"], name: "Seated butterfly", seconds: 15, both: true, source: lower,
    cue: "Sit upright with the soles of your feet touching. Hold your feet and let your knees open naturally. Keep your hands off your knees.",
  },
  upper: {
    label: "Upper back", targets: ["Upper back", "Traps", "Lats", "Neck"], name: "Seated rotation", seconds: 10, source: desk,
    cue: "Sit tall with both feet flat. Fold your arms across your chest. Turn your upper body gently toward the selected side while your hips stay still.",
  },
  lower: {
    label: "Low back", targets: ["Lower back"], name: "Knee to chest", seconds: 5, repeats: 3,
    source: "https://www.mayoclinic.org/healthy-lifestyle/adult-health/in-depth/back-pain/art-20546859",
    cue: "Lie on your back. Draw one knee toward your chest. Relax your shoulders and lower the foot between holds.",
  },
  triceps: {
    label: "Triceps", targets: ["Triceps"], name: "Overhead reach", seconds: 20, source: upper,
    cue: "Lift one arm and bend the elbow so your hand reaches behind your head. Lightly support the elbow with your opposite hand. Keep your ribs relaxed.",
  },
  glutes: {
    label: "Glutes", targets: ["Glutes", "Abductors"], name: "Figure four", seconds: 20, source: lower,
    cue: "Lie on your back. Cross your ankle above the other knee. Pull gently behind the supporting thigh.",
  },
  hamstrings: {
    label: "Hamstrings", targets: ["Hamstrings"], name: "Lying leg raise", seconds: 20, source: lower,
    cue: "Lie on your back. Lift one thigh, support it from behind and slowly straighten the knee.",
  },
  calves: {
    label: "Calves", targets: ["Calves"], name: "Wall calf stretch", seconds: 20, source: lower,
    cue: "Hands on the wall, step back. Keep the rear leg straight and heel down as you bend the front knee.",
  },
};

// Variations use the same area keys so soreness and recent sets count once.
// References for movement families, not embedded content.
const guide = "https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/stretching/art-20546848";
const arms = "https://sportsrehab.ucsf.edu/sites/sportsrehab.ucsf.edu/files/Upper%20Extremity%20Stretching%20Protocol.pdf";
const mobility = "https://hr.umich.edu/sites/default/files/stretching-flexibility_0.pdf";
const option = (id, name, cue, source, both = false, seconds = 15) => ({ id, name, cue, source, both, seconds });
const more = {
  chest: [
    option("goalpost", "Goalpost opener", "Stand tall with elbows bent and just below shoulder level. Ease your elbows back slightly without arching your back.", arms, true),
    option("clasp", "Clasped hands", "Link your hands loosely behind your hips. Ease them away from your back a little, keeping your ribs down.", mobility, true),
  ],
  shoulders: [
    option("hug", "Shoulder hug", "Wrap both arms around your shoulders. Let your elbows move forward as you gently widen your shoulder blades.", mobility, true),
    option("shelf", "Supported shoulder reach", "Rest both hands on a stable counter. Step back and hinge at your hips, letting your chest lower between relaxed arms.", arms, true),
  ],
  biceps: [
    option("palms", "Palms back", "Stand with your arms straight and palms facing back. Slowly reach both arms behind you, keeping your shoulders low.", arms, true),
    option("wide", "Open palm reach", "Extend both arms out below shoulder height. Turn your palms up and ease your hands slightly behind you.", mobility, true),
  ],
  forearms: [
    option("palm", "Palm-up wrist stretch", "Reach forward with your palm up. Support your fingers with the other hand and ease them down, keeping your elbow soft.", arms),
    option("prayer", "Prayer stretch", "Press your palms together in front of your chest. Lower your hands slowly, keeping the heels of your palms together.", mobility, true),
  ],
  sides: [
    option("crescent", "Overhead side reach", "Reach the selected arm overhead and lean gently away from that side. Keep both feet down and face forward.", mobility),
    option("chairsides", "Seated side bend", "Sit with both feet flat. Let the hand opposite the selected side slide toward the floor while both hips stay on the chair.", desk),
  ],
  quads: [
    option("sidequad", "Side-lying quad stretch", "Lie on the opposite side. Rest your head on your lower arm, bend the top knee and hold your ankle. Keep your thighs aligned.", lower),
    option("chairquad", "Seated thigh stretch", "Sit sideways near the edge of a sturdy chair. Keep one foot planted. Let the outer knee point down and slide that foot back gently.", mobility),
  ],
  inner: [
    option("shift", "Wide stance shift", "Stand with feet wide. Shift toward the opposite leg, bending that knee slightly. Keep the selected leg straight and both feet down.", mobility),
    option("widechair", "Wide seated stretch", "Sit near the front of a stable chair with feet wide and knees over your feet. Hinge slightly forward, resting your hands on your thighs.", mobility, true),
  ],
  upper: [
    option("tilt", "Seated neck tilt", "Sit tall with shoulders relaxed. To stretch the selected side, tip your ear toward the opposite shoulder. Keep facing forward.", "https://www.cuh.nhs.uk/patient-information/neck-exercises-and-advice/"),
    option("round", "Forward reach", "Clasp your hands at chest height. Reach forward as you spread your shoulder blades and gently round your upper back.", "https://www.mayoclinic.org/img-20076836", true, 20),
    option("chairreach", "Seated overhead reach", "Sit upright with feet flat. Reach both hands up and lengthen through your sides without arching your back.", mobility, true),
  ],
  lower: [
    option("double", "Both knees to chest", "Lie on your back. Bring one knee in, then the other. Hold behind your thighs and relax your head on the floor.", stretches.lower.source, true, 5),
    option("cat", "Cat stretch", "Start on hands and knees. Gently round your back and let your head follow. Return slowly to neutral.", stretches.lower.source, true, 5),
  ],
  triceps: [
    option("seatedtri", "Seated elbow stretch", "Sit tall. Bend the selected elbow overhead and relax that hand down your back. Support the elbow gently with your other hand.", upper),
    option("elbowwall", "Wall triceps stretch", "Rest your bent elbow on a wall with your hand behind your shoulder. Step back slightly and let your chest ease down.", arms),
  ],
  glutes: [
    option("chairfour", "Seated figure four", "Sit tall. Rest the selected ankle across your opposite thigh above the knee. Hinge forward slightly without pushing on your knee.", mobility),
    option("glutehug", "Seated knee hug", "Sit on the floor with one leg long. Bend the selected knee and gently draw it toward your opposite shoulder, keeping your back tall.", guide),
  ],
  hamstrings: [
    option("chairham", "Seated heel reach", "Sit near the edge of a chair. Extend one leg with the heel down and toes up. Lean forward from your hips with a long spine.", mobility),
    option("hinge", "Standing heel reach", "Step the selected heel forward with toes lifted. Bend the supporting leg slightly and send your hips back, keeping your back long.", lower),
  ],
  calves: [
    option("soleus", "Bent-knee wall stretch", "Place both hands on a wall. Step the selected foot back a short distance. Bend both knees gently with your back heel down.", "https://roh.nhs.uk/services-information/foot-and-ankle/calf-stretching"),
    option("towel", "Seated towel stretch", "Sit with the selected leg extended. Loop a towel around the ball of that foot and gently draw the toes toward you.", mobility),
  ],
};

// Specific cues for the illustrated position. Do not claim to isolate a muscle.
const focus = {
  chest: "Chest", goalpost: "Chest", clasp: "Chest & front shoulders",
  shoulders: "Back of shoulder", hug: "Rear shoulders & upper back", shelf: "Lats & shoulders",
  biceps: "Biceps", palms: "Front of upper arms", wide: "Biceps & chest",
  forearms: "Outer forearm", palm: "Inner forearm", prayer: "Inner forearms",
  sides: "Side waist", crescent: "Side waist & lats", chairsides: "Side waist",
  quads: "Front thigh", sidequad: "Front thigh", chairquad: "Front hip & thigh",
  inner: "Inner thighs", shift: "Inner thigh", widechair: "Inner thighs",
  upper: "Mid-back rotation", tilt: "Side of neck & upper traps", round: "Between shoulder blades", chairreach: "Lats",
  lower: "Lower back", double: "Lower back", cat: "Back mobility",
  triceps: "Triceps", seatedtri: "Triceps", elbowwall: "Triceps & lats",
  glutes: "Deep glutes", chairfour: "Deep glutes", glutehug: "Outer hip",
  hamstrings: "Back of thigh", chairham: "Back of thigh", hinge: "Back of thigh",
  calves: "Upper calf", soleus: "Lower calf", towel: "Calf & ankle",
};

// Use a specific target within broad map regions. Never add an unselected area.
export function recommendedMove(area, target) {
  if (area === "upper") {
    if (target === "Lats") return "chairreach";
    if (target === "Traps" || target === "Neck") return "tilt";
    return "round";
  }
  if (area === "glutes" && target === "Abductors") return "glutehug";
  if (area === "sides") return "crescent";
  return area;
}

export function optionsFor(area) {
  const { label, targets } = stretches[area];
  return [{ ...stretches[area], id: area }, ...more[area].map(move => ({ ...move, label, targets }))]
    .map(move => ({ ...move, focus: focus[move.id] }));
}

export const library = Object.fromEntries(Object.keys(stretches).flatMap(optionsFor).map(move => [move.id, move]));

export function buildRoutine(selected, choices = {}) {
  return selected.flatMap(area => optionsFor(area)
    .filter(move => (choices[area] || [area]).includes(move.id))
    .flatMap(move => Array.from({ length: move.repeats || 1 }, (_, i) =>
      (move.both ? ["Both sides"] : ["Left", "Right"]).map(side => ({
        ...move, side, round: i + 1,
      }))).flat()));
}
