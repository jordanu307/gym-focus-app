// Stretches. Cues are Spotter's own short wording. Source links are for whoever maintains this file.
const mayoArms = "https://www.mayoclinic.org/healthy-lifestyle/adult-health/multimedia/shoulder-stretches/vid-20084699";
const mayoGuide = "https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/stretching/art-20546848";
const mayoBack = "https://www.mayoclinic.org/healthy-lifestyle/adult-health/in-depth/back-pain/art-20546859";
const mayoWrist = "https://www.mayoclinic.org/healthy-lifestyle/adult-health/multimedia/forearm-stretches/vid-20084698";
const nhs = "https://www.nhs.uk/live-well/exercise/how-to-stretch-after-exercising/";
const arms = "https://sportsrehab.ucsf.edu/sites/sportsrehab.ucsf.edu/files/Upper%20Extremity%20Stretching%20Protocol.pdf";
const mobility = "https://hr.umich.edu/sites/default/files/stretching-flexibility_0.pdf";
const neck = "https://www.cuh.nhs.uk/patient-information/spinal-range-of-movementstretching-exercises/";

// Sore spots. Saved check-ins, the workout planner and recent training all use these ids, so keep them stable.
export const stretches = {
  neck: { label: "Neck", targets: ["Neck", "Traps"] },
  chest: { label: "Chest", targets: ["Chest"] },
  shoulders: { label: "Shoulders", targets: ["Shoulders"] },
  biceps: { label: "Biceps", targets: ["Biceps"] },
  triceps: { label: "Triceps", targets: ["Triceps"] },
  forearms: { label: "Forearms", targets: ["Forearms"] },
  sides: { label: "Core", targets: ["Abs"] },
  upper: { label: "Upper back", targets: ["Upper back", "Lats"] },
  lower: { label: "Low back", targets: ["Lower back"] },
  glutes: { label: "Glutes", targets: ["Glutes", "Abductors"] },
  inner: { label: "Hips", targets: ["Adductors"] },
  quads: { label: "Quads", targets: ["Quads"] },
  hamstrings: { label: "Hamstrings", targets: ["Hamstrings"] },
  calves: { label: "Calves", targets: ["Calves"] },
};

const m = (id, name, focus, glow, seconds, cue, source, { both = false, repeats } = {}) => ({ id, name, focus, glow, seconds, cue, source, both, ...(repeats ? { repeats } : {}) });
const both = { both: true };

// What people pick on the Recovery page: ten broad areas. The first stretch of each is the default.
// `glow` names the muscles that light up on the figure.
export const GROUPS = [
  { id: "neck", label: "Neck", areas: ["neck"], moves: [
    m("neckside", "Ear to shoulder", "Side of the neck", "Neck", 20, "Drop your ear toward your shoulder. Rest your hand on your head and let its weight do the work. Keep the other shoulder down.", neck),
    m("neckdown", "Chin to chest", "Back of the neck", "Neck", 15, "Clasp your hands behind your head. Let your chin sink toward your chest. Don’t pull.", neck, both),
  ] },
  { id: "shoulders", label: "Shoulders", areas: ["shoulders"], moves: [
    m("shoulders", "Cross-body pull", "Back of the shoulder", "Shoulders", 20, "Bring one arm across your chest. Hook it with the other arm and pull it closer. Keep the shoulder low.", mayoArms),
    m("shelf", "Counter reach", "Shoulders and lats", "Shoulders Lats", 20, "Put both hands on a counter. Step back, bend at your hips and let your chest sink between your arms.", arms, both),
  ] },
  { id: "chest", label: "Chest", areas: ["chest"], moves: [
    m("doorway", "Doorway stretch", "Chest", "Chest", 25, "Rest both forearms on the door frame, elbows at shoulder height. Step one foot through and lean your chest forward.", "https://healthlibrary.osfhealthcare.org/3,90642", both),
    m("wallchest", "One-arm wall stretch", "Chest, one side", "Chest", 25, "Put your forearm on the wall with your elbow at shoulder height. Turn your whole body away from the wall.", "https://www.acefitness.org/resources/everyone/blog/5657/5-chest-stretch-variations/"),
    m("clasp", "Hands behind back", "Chest and front shoulders", "Chest Front shoulders", 20, "Clasp your hands behind you and straighten your arms. Lift them away from your back and open your chest.", mobility, both),
  ] },
  { id: "arms", label: "Arms", areas: ["biceps", "triceps", "forearms"], moves: [
    m("wallbiceps", "Wall biceps stretch", "Biceps", "Biceps", 20, "Put your palm on the wall behind you with your arm straight. Turn your body away until you feel it in the front of your arm.", "https://www.healthline.com/health/bicep-stretch"),
    m("triceps", "Overhead triceps stretch", "Triceps", "Triceps", 20, "Reach one arm up and bend it so your hand drops behind your neck. Use your other hand to ease the elbow back.", mayoArms),
    m("palm", "Palm-up wrist stretch", "Inside of the forearm", "Forearms", 15, "Hold one arm straight out, palm up. Use your other hand to pull the fingers down and back.", arms),
    m("forearms", "Palm-down wrist stretch", "Top of the forearm", "Forearms", 15, "Hold one arm straight out, palm down. Use your other hand to press the hand down and toward you.", mayoWrist),
  ] },
  { id: "back", label: "Back", areas: ["upper", "lower"], moves: [
    m("child", "Child’s pose", "Whole back and lats", "Lats Lower back", 30, "Kneel with your knees wide. Sit back on your heels and walk your hands forward. Let your head rest.", "https://health.clevelandclinic.org/childs-pose", both),
    m("cat", "Cat stretch", "Whole back", "Lower back Upper back", 5, "Start on your hands and knees. Push the floor away and round your back like a cat. Lower slowly.", mayoBack, { both: true, repeats: 4 }),
    m("twist", "Seated twist", "Middle of the back", "Upper back Obliques", 15, "Sit tall. Put one hand on the opposite knee and the other behind you. Turn your chest to look over your shoulder.", mobility),
    m("round", "Upper back reach", "Between the shoulder blades", "Upper back", 20, "Clasp your hands in front of you. Push them away, round your upper back and drop your chin.", mobility, both),
    m("lower", "Knee to chest", "Low back", "Lower back Glutes", 15, "Lie on your back. Hug one knee to your chest and keep the other leg long.", mayoBack),
  ] },
  { id: "core", label: "Core", areas: ["sides"], moves: [
    m("crescent", "Standing side reach", "Side of the waist", "Obliques Lats", 20, "Reach one arm overhead and lean to the other side. Keep both feet down and don’t twist.", mobility),
    m("cobra", "Cobra", "Front of the stomach", "Abs", 15, "Lie on your stomach with your hands under your shoulders. Press your chest up and keep your hips on the floor.", "https://patient.info/video/child-pose-into-cobra-hold", both),
  ] },
  { id: "hips", label: "Hips and glutes", areas: ["glutes", "inner"], moves: [
    m("glutes", "Figure four", "Glutes", "Glutes", 25, "Lie on your back. Cross one ankle over the other knee. Pull the bottom thigh toward you.", nhs),
    m("hipflexor", "Kneeling hip stretch", "Front of the hip", "Hip flexors Quads", 25, "Kneel on one knee with the other foot in front. Stay tall, squeeze your glutes and move your hips forward.", "https://www.hss.edu/health-library/move-better/hip-flexor-stretch"),
    m("chairfour", "Seated figure four", "Glutes", "Glutes", 20, "Sit and rest one ankle on the other knee. Keep your back long and lean forward.", mobility),
    m("inner", "Butterfly", "Inner thighs", "Inner thighs", 25, "Sit with the soles of your feet together. Hold your feet, let your knees drop and lean forward.", nhs, both),
    m("shift", "Side lunge", "Inner thigh", "Inner thighs", 20, "Stand wide. Bend one knee and sit into that side. Keep the other leg straight with its foot flat.", mobility),
  ] },
  { id: "quads", label: "Quads", areas: ["quads"], moves: [
    m("quads", "Standing quad stretch", "Front of the thigh", "Quads", 20, "Hold a wall. Pull one heel to your seat, with your knees together and your chest tall.", nhs),
    m("sidequad", "Lying quad stretch", "Front of the thigh", "Quads", 20, "Lie on your side. Pull your top heel toward your seat and keep your thighs lined up.", nhs),
  ] },
  { id: "hamstrings", label: "Hamstrings", areas: ["hamstrings"], moves: [
    m("hinge", "Heel dig", "Back of the thigh", "Hamstrings", 20, "Put one heel in front with your toes up. Bend the other knee and push your hips back. Keep your back flat.", nhs),
    m("fold", "Seated toe reach", "Backs of both legs", "Hamstrings Calves", 25, "Sit with both legs straight. Reach for your toes and lead with your chest, not your head.", "https://www.nike.com/a/beginner-yoga-poses", both),
    m("hamstrings", "Lying leg raise", "Back of the thigh", "Hamstrings", 20, "Lie on your back. Hold behind one thigh and slowly straighten that leg to the ceiling.", nhs),
  ] },
  { id: "calves", label: "Calves", areas: ["calves"], moves: [
    m("calves", "Wall calf stretch", "Upper calf", "Calves", 25, "Lean on a wall with one leg back. Keep that knee straight and press the heel down.", nhs),
    m("soleus", "Bent-knee calf stretch", "Lower calf", "Calves", 20, "Same as the wall stretch, but bend the back knee and keep the heel down.", "https://roh.nhs.uk/services-information/foot-and-ankle/calf-stretching"),
    m("towel", "Seated towel pull", "Calf and ankle", "Calves", 20, "Sit with your leg straight. Loop a towel around your foot and pull your toes toward you.", mobility),
  ] },
];

export const groupOf = (area) => GROUPS.find((g) => g.areas.includes(area));
export const library = Object.fromEntries(GROUPS.flatMap((g) => g.moves.map((move) => [move.id, { ...move, group: g.id }])));
// Groups with any sore spot in them, in page order.
export const groupsFor = (sore) => GROUPS.filter((g) => g.areas.some((a) => sore.includes(a)));

// Two stretches for each area to start with. For arms and back they cover the muscles you trained.
const BY_TARGET = { Biceps: "wallbiceps", Triceps: "triceps", Forearms: "palm", Lats: "child", "Upper back": "round", "Lower back": "lower", Adductors: "inner", Abductors: "glutes" };
export function defaultPicks(group, targets = []) {
  const first = targets.map((t) => BY_TARGET[t]).filter((id) => group.moves.some((x) => x.id === id));
  return [...new Set([...first, ...group.moves.map((x) => x.id)])].slice(0, 2);
}

// One step per hold, alternating sides, in the order the stretches are listed.
export function buildRoutine(ids) {
  return ids.filter((id) => library[id]).flatMap((id) => {
    const move = library[id];
    return Array.from({ length: move.repeats || 1 }, (_, i) => (move.both ? ["Both sides"] : ["Left", "Right"]).map((side) => ({ ...move, side, round: i + 1 }))).flat();
  });
}
export const routineSeconds = (ids) => buildRoutine(ids).reduce((n, x) => n + x.seconds, 0);

export const RECOVERY_ROUTINES = [
  { id: "upper", name: "After upper body", color: "blue", ids: ["doorway", "shoulders", "triceps", "child"] },
  { id: "lower", name: "After leg day", color: "orange", ids: ["quads", "hinge", "glutes", "calves"] },
  { id: "desk", name: "Desk break", color: "green", ids: ["neckside", "twist", "doorway", "palm"] },
  { id: "full", name: "Full body", color: "violet", ids: ["neckside", "doorway", "child", "hipflexor", "hamstrings", "calves"] },
];
