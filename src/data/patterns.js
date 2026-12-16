// Movement patterns: every exercise is matched to one by its name, and each pattern has two poses
// (start and end of a rep) that the animated figure moves between. Side view, facing right.
// Angles are in degrees: 0 points up, 90 right, 180 down, 270 left.
//   t torso (hip to shoulder), th/sh thigh/shin of the near leg, th2/sh2 far leg,
//   ua/fa upper arm/forearm of the near arm, ua2/fa2 far arm.
// anchor says which point stays put: "feet" (near ankle), "hip", "hands" (near hand), "toes".
// props draw the surroundings (bench, seat, pullbar, box, pad, sled...). The weight itself is drawn
// from the exercise's equipment (barbell, dumbbell, kettlebell, cable, machine...) at the spot the
// pattern holds it: "bar"/"db"/"kb" mean the hands, "barback" the upper back, "barhip" the hips.
// machineAt: where a machine's lever meets the body ("hands" or "feet"). from: [x, y] cable pulley.
// view: "front" patterns are drawn facing you, for moves that happen out to the sides:
//   ua/fa: upper arm/forearm angle from straight down, outward positive (180 = up); squeeze pulls
//   the arms toward the middle (0 to 1); th/sh legs; spread: seated knee width; lift: shoulders up;
//   top: seen from above, lying on a bench, with open 0 (hands together) to 1 (arms wide).

const GROUND_Y = 134;
const stand = { t: 0, th: 180, sh: 180, ua: 180, fa: 180 };
const P = (a, b, extra = {}) => ({ a: { ...stand, ...a }, b: { ...stand, ...a, ...b }, ...extra });

export const PATTERNS = {
  squat: P({ t: 6, ua: 205, fa: 20 }, { t: 40, th: 98, sh: 212 }, { anchor: "feet", props: ["barback"] }),
  frontsquat: P({ t: 2, ua: 120, fa: 0 }, { t: 22, th: 98, sh: 214 }, { anchor: "feet", props: ["bar"] }),
  goblet: P({ t: 3, ua: 160, fa: 20 }, { t: 25, th: 100, sh: 212 }, { anchor: "feet", props: ["db"] }),
  deadlift: P({ t: 4 }, { t: 64, th: 106, sh: 198 }, { anchor: "feet", props: ["bar"] }),
  rdl: P({ t: 4 }, { t: 68, th: 134, sh: 183 }, { anchor: "feet", props: ["bar"] }),
  goodmorning: P({ t: 4, ua: 205, fa: 20 }, { t: 80, th: 172, sh: 188 }, { anchor: "feet", props: ["barback"] }),
  swing: P({ t: 62, th: 160, sh: 196, ua: 190, fa: 190 }, { t: 2, th: 180, sh: 180, ua: 92, fa: 92 }, { anchor: "feet", props: ["kb"] }),
  lunge: P({ th2: 180, sh2: 180, ua: 182, fa: 182 }, { th: 102, sh: 182, th2: 205, sh2: 262 }, { anchor: "feet", props: ["db"] }),
  stepup: P({ th: 110, sh: 196, th2: 180, sh2: 180 }, { th: 175, sh: 180, th2: 168, sh2: 205 }, { anchor: "feet", footY: -26, props: ["box", "db"] }),
  legpress: P({ t: -55, th: 32, sh: 120, ua: 150, fa: 150 }, { th: 62, sh: 62 }, { anchor: "hip", props: ["seatback", "sled"], machineAt: "feet" }),
  legext: P({ t: -6, th: 92, sh: 182, ua: 160, fa: 140 }, { sh: 96 }, { anchor: "hip", props: ["seat", "backpad", "pad"], machineAt: "feet" }),
  legcurl: P({ t: -88, th: 92, sh: 92, ua: 200, fa: 230 }, { sh: 10 }, { anchor: "hip", props: ["bench", "pad"], machineAt: "feet" }),
  bridge: P({ t: -62, th: 60, sh: 200, ua: 200, fa: 200 }, { t: -86, th: 88, sh: 182 }, { anchor: "feet", props: ["barhip", "benchlow"] }),
  calf: P({ ua: 180, fa: 180 }, { ft: 38 }, { anchor: "toes", props: ["step", "db"], machineAt: "shoulders" }),
  bench: P({ t: -90, th: 100, sh: 180, ua: 2, fa: 2 }, { ua: 122, fa: 0 }, { anchor: "hip", props: ["bench", "bar"] }),
  incline: P({ t: -50, th: 100, sh: 180, ua: 20, fa: 20 }, { ua: 140, fa: 15 }, { anchor: "hip", props: ["incline", "bar"] }),
  dbbench: P({ t: -90, th: 100, sh: 180, ua: 2, fa: 2 }, { ua: 122, fa: 0 }, { anchor: "hip", props: ["bench", "db"] }),
  fly: P({ t: -90, th: 100, sh: 180, ua: 10, fa: 10 }, { ua: 95, fa: 70 }, { anchor: "hip", props: ["bench", "db"] }),
  pullover: P({ t: -90, th: 100, sh: 180, ua: 0, fa: 0 }, { ua: -70, fa: -70 }, { anchor: "hip", props: ["bench", "db"] }),
  pushup: P({ t: -80, th: 100, sh: 100, ua: 180, fa: 180 }, { t: -86, ua: 115, fa: 205 }, { anchor: "toes", props: [] }),
  dip: P({ t: 6, th: 190, sh: 235, ua: 180, fa: 180 }, { t: 22, ua: 235, fa: 172 }, { anchor: "hands", props: ["dipbar"] }),
  ohp: P({ ua: 168, fa: 8 }, { ua: 2, fa: 2 }, { anchor: "feet", props: ["bar"] }),
  dbpress: P({ t: -4, th: 92, sh: 182, ua: 168, fa: 8 }, { ua: 2, fa: 2 }, { anchor: "hip", props: ["seat", "db"] }),
  raise: P({ ua: 182, fa: 182 }, { ua: 92, fa: 92 }, { anchor: "feet", props: ["db"] }),
  uprow: P({ ua: 180, fa: 180 }, { ua: 120, fa: 300 }, { anchor: "feet", props: ["bar"] }),
  shrug: P({}, { lift: 5 }, { anchor: "feet", props: ["db"] }),
  row: P({ t: 68, th: 166, sh: 194, ua: 180, fa: 180 }, { ua: 232, fa: 178 }, { anchor: "feet", props: ["bar"] }),
  dbrow: P({ t: 75, th: 166, sh: 194, ua: 180, fa: 180, ua2: 145, fa2: 180 }, { ua: 235, fa: 178 }, { anchor: "feet", props: ["db"] }),
  cablerow: P({ t: 0, th: 90, sh: 115, ua: 90, fa: 90 }, { t: -8, ua: 205, fa: 95 }, { anchor: "hip", props: ["seatlow", "cable"], from: [196, 104] }),
  facepull: P({ ua: 85, fa: 85 }, { ua: 260, fa: 40 }, { anchor: "feet", props: ["cable"], from: [196, 40] }),
  pulldown: P({ t: -8, th: 92, sh: 182, ua: 10, fa: 2 }, { ua: 158, fa: 20 }, { anchor: "hip", props: ["seat", "cable"], from: [104, 4] }),
  pullup: P({ th: 172, sh: 205, ua: 2, fa: 0 }, { ua: 158, fa: 12 }, { anchor: "hands", props: ["pullbar"] }),
  curl: P({ ua: 180, fa: 180 }, { fa: 25 }, { anchor: "feet", props: ["db"] }),
  barcurl: P({ ua: 180, fa: 180 }, { fa: 25 }, { anchor: "feet", props: ["bar"] }),
  cablecurl: P({ ua: 180, fa: 180 }, { fa: 25 }, { anchor: "feet", props: ["cable"], from: [150, 132] }),
  pushdown: P({ t: 10, ua: 176, fa: 50 }, { fa: 178 }, { anchor: "feet", props: ["cable"], from: [150, 6] }),
  overheadext: P({ t: 4, ua: 8, fa: 200 }, { fa: 8 }, { anchor: "feet", props: ["db"] }),
  skull: P({ t: -90, th: 100, sh: 180, ua: 340, fa: 250 }, { fa: 340 }, { anchor: "hip", props: ["bench", "bar"] }),
  kickback: P({ t: 72, th: 166, sh: 194, ua: 225, fa: 180 }, { fa: 240 }, { anchor: "feet", props: ["db"] }),
  crunch: P({ t: -90, th: 50, sh: 150, ua: 330, fa: 120 }, { t: -55 }, { anchor: "hip", at: [100, 127], props: [] }),
  situp: P({ t: -90, th: 50, sh: 150, ua: 330, fa: 120 }, { t: -10 }, { anchor: "hip", at: [100, 127], props: [] }),
  plank: P({ t: -82, th: 98, sh: 98, ua: 180, fa: 270 }, { t: -80 }, { anchor: "toes", props: [] }),
  legraise: P({ ua: 2, fa: 0, th: 180, sh: 180 }, { th: 92, sh: 92 }, { anchor: "hands", props: ["pullbar"] }),
  twist: P({ t: -28, th: 50, sh: 120, ua: 110, fa: 80 }, { ua: 70, fa: 60 }, { anchor: "hip", at: [100, 127], props: ["db"] }),
  rollout: P({ t: 30, th: 180, sh: 270, ua: 150, fa: 150 }, { t: 80, ua: 85, fa: 85 }, { anchor: "knees", props: ["wheel"] }),
  carry: P({ th: 165, sh: 190, th2: 195, sh2: 210 }, { th: 195, sh: 210, th2: 165, sh2: 190 }, { anchor: "hip", props: ["db"], hipY: 70 }),
  run: P({ t: 10, th: 150, sh: 215, th2: 205, sh2: 250, ua: 210, fa: 120, ua2: 150, fa2: 80 },
    { th: 205, sh: 250, th2: 150, sh2: 215, ua: 150, fa: 80, ua2: 210, fa2: 120 }, { anchor: "hip", props: ["tread"], hipY: 66 }),
  bike: P({ t: 30, th: 70, sh: 175, th2: 120, sh2: 215, ua: 110, fa: 110 }, { th: 120, sh: 215, th2: 70, sh2: 175 }, { anchor: "hip", props: ["bike"] }),
  rower: P({ t: 25, th: 35, sh: 140, ua: 115, fa: 100 }, { t: -20, th: 88, sh: 92, ua: 200, fa: 100 }, { anchor: "feet", at: [160, 118], props: ["rail"] }),
  jump: P({ t: 30, th: 100, sh: 212, ua: 210, fa: 200 }, { t: 0, th: 180, sh: 180, ua: 20, fa: 15, jump: 20 }, { anchor: "feet", props: [] }),
  clean: P({ t: 70, th: 158, sh: 200 }, { t: 2, ua: 125, fa: 0 }, { anchor: "feet", props: ["bar"] }),
  snatch: P({ t: 70, th: 158, sh: 200 }, { t: 2, ua: 2, fa: 2 }, { anchor: "feet", props: ["bar"] }),
  hold: P({ ua: 180, fa: 180 }, { ua: 176, fa: 176 }, { anchor: "feet", props: [] }),
  chestpress: P({ t: -8, th: 92, sh: 182, ua: 205, fa: 88 }, { ua: 96, fa: 92 }, { anchor: "hip", props: ["seat", "backpad", "bar"] }),
  seatedcalf: P({ t: -2, th: 92, sh: 182, ua: 150, fa: 120 }, { ft: 50 }, { anchor: "toes", at: [140, GROUND_Y - 3], props: ["seat", "kneepad"], machineAt: "knees" }),
  backext: P({ t: 150, th: 250, sh: 245, ua: 175, fa: 170 }, { t: 95, ua: 105, fa: 100 }, { anchor: "hip", at: [92, 82], props: ["hyperpad"] }),
  glutekick: P({ t: 90, th: 182, sh: 268, th2: 182, sh2: 268, ua: 180, fa: 180 }, { th: 285, sh: 300 }, { anchor: "hands", at: [150, GROUND_Y - 3], props: [] }),
  // Facing you
  lateral: { view: "front", a: { ua: 8, fa: 10 }, b: { ua: 86, fa: 92 }, anchor: "feet", props: ["db"] },
  shrug: { view: "front", a: { ua: 3, fa: 3 }, b: { ua: 3, fa: 3, lift: 8 }, anchor: "feet", props: ["db"] },
  uprow: { view: "front", a: { ua: 10, fa: -18 }, b: { ua: 96, fa: -72 }, anchor: "feet", props: ["bar"] },
  pecdeck: { view: "front", a: { ua: 88, fa: 178, squeeze: 0 }, b: { ua: 88, fa: 178, squeeze: 1 }, anchor: "hip", seated: true, props: ["backpad", "armpads"], machineAt: "none" },
  cablefly: { view: "front", a: { ua: 118, fa: 122 }, b: { ua: 40, fa: 30, squeeze: 0.85 }, anchor: "feet", props: ["cable2"], fromY: 26 },
  dbfly: { view: "front", top: true, a: { open: 0 }, b: { open: 1 }, anchor: "hip", props: ["benchtop", "db"] },
  pulldown: { view: "front", a: { ua: 158, fa: 166 }, b: { ua: 38, fa: 176 }, anchor: "hip", seated: true, props: ["widebar", "cabletop", "kneepad"] },
  pullup: { view: "front", a: { ua: 166, fa: 172 }, b: { ua: 42, fa: 176 }, anchor: "hands", props: ["pullbar"] },
  hipabd: { view: "front", a: { spread: 3 }, b: { spread: 22 }, anchor: "hip", seated: true, props: ["backpad", "kneepads"], machineAt: "none" },
  hipadd: { view: "front", a: { spread: 22 }, b: { spread: 3 }, anchor: "hip", seated: true, props: ["backpad", "kneepads"], machineAt: "none" },
  rotation: { view: "front", a: { ua: 4, fa: 14 }, b: { ua: 4, fa: 96 }, anchor: "feet", props: ["db"] },
  jacks: { view: "front", a: { ua: 6, fa: 6, th: 2, sh: 2 }, b: { ua: 168, fa: 174, th: 20, sh: 20 }, anchor: "feet", props: [] },
};

PATTERNS.floorbridge = { ...PATTERNS.bridge, props: [] };
PATTERNS.floorbar = { ...PATTERNS.bridge, props: ["barhip"] };
const RULES = [
  [/^butt lift .bridge.$/, "floorbridge"], [/^glute bridge$/, "floorbar"],
  [/\b(treadmill|run|running|jog|jogging|sprint|sprints|elliptical)\b|stair ?climber|stairmaster/, "run"],
  [/\b(bike|cycling|bicycling|spin|airdyne)\b/, "bike"], [/rowing machine|\brower\b|\berg\b|rowing, stationary/, "rower"],
  [/leg raise|knee raise|knee\/hip raise|toes to bar|leg lift/, "legraise"], [/glute.?ham/, "legcurl"],
  [/external rotation|internal rotation/, "rotation"],
  [/shrug/, "shrug"], [/seated calf/, "seatedcalf"], [/calf|calves/, "calf"],
  [/(decline|incline|lying).*(triceps|tricep) (extension|press)|skull/, "skull"],
  [/lateral raise|side lateral|side raise|deltoid raise|lateral delt|rear delt (fly|flye|raise)|reverse fly|reverse flye|bent.?over.*raise|y raise/, "lateral"],
  [/pec deck|butterfly|machine fly/, "pecdeck"], [/crossover/, "cablefly"],
  [/abduct/, "hipabd"], [/adduct/, "hipadd"], [/jumping jack|star jump/, "jacks"],
  [/hyperextension|back extension|reverse hyper/, "backext"], [/glute kickback|donkey kick|hip extension/, "glutekick"],
  [/seated calf/, "seatedcalf"], [/chest press|machine press|hammer.*press/, "chestpress"],
  [/front squat|zercher/, "frontsquat"], [/goblet/, "goblet"], [/hack squat|leg press/, "legpress"],
  [/split squat|lunge/, "lunge"], [/step.?up/, "stepup"], [/jump|box jump|plyo|burpee|skip|hop|bound/, "jump"],
  [/squat/, "squat"], [/romanian|stiff.?leg|rdl/, "rdl"], [/good morning/, "goodmorning"],
  [/swing/, "swing"], [/snatch|jerk/, "snatch"], [/clean/, "clean"], [/deadlift|rack pull/, "deadlift"],
  [/hip thrust|glute bridge|bridge|hip raise/, "bridge"], [/leg extension/, "legext"], [/leg curl|hamstring curl/, "legcurl"],
  [/calf|calves/, "calf"], [/skull|lying triceps|lying tricep|french press/, "skull"], [/kickback/, "kickback"],
  [/pushdown|push.?down|pressdown/, "pushdown"], [/overhead (triceps|tricep) |triceps extension|tricep extension|overhead extension/, "overheadext"],
  [/hammer curl|bicep curl|biceps curl|preacher|concentration|curl/, "curl"],
  [/pullover/, "pullover"], [/fly|flye|pec deck|crossover/, "fly"], [/incline.*press|incline bench/, "incline"],
  [/bench press|floor press|chest press|board press|close.?grip bench/, "bench"], [/push.?up|pushup/, "pushup"], [/dip/, "dip"],
  [/arnold|shoulder press|military|overhead press|push press|seated press/, "ohp"],
  [/lateral raise|front raise|deltoid raise|side raise|y raise|raise/, "raise"], [/upright row/, "uprow"], [/shrug/, "shrug"],
  [/face pull|pull apart/, "facepull"], [/pulldown|pull.?down/, "pulldown"],
  [/pull.?up|chin.?up|muscle up/, "pullup"], [/seated (cable )?row|cable row|low.?pulley row/, "cablerow"],
  [/one.?arm.*row|single.?arm.*row|renegade/, "dbrow"], [/row/, "row"],
  [/leg raise|knee raise|toes to bar/, "legraise"], [/sit.?up|v.?up|jackknife/, "situp"], [/crunch|ab crunch/, "crunch"],
  [/plank|hollow|hold|wall sit|l.?sit/, "plank"], [/twist|woodchop|rotation|russian|windmill/, "twist"],
  [/rollout|ab roller|ab wheel/, "rollout"], [/carry|farmer|walk|yoke|sled/, "carry"],
  [/rope|battling/, "jump"],
];

const cache = new Map();
export function patternFor(e) {
  if (e.pattern && PATTERNS[e.pattern]) return e.pattern;
  if (cache.has(e.id)) return cache.get(e.id);
  const n = e.name.toLowerCase();
  let p = RULES.find(([re]) => re.test(n))?.[1];
  if (!p) {
    p = e.muscle === "cardio" ? "run" : e.muscle === "legs" ? "squat" : e.muscle === "back" ? "row"
      : e.muscle === "core" ? "crunch" : e.muscle === "arms" ? "curl" : e.muscle === "shoulders" ? "ohp" : "bench";
  }
  // Equipment changes how a few patterns look.
  if (p === "bench" && e.equipment === "Dumbbell") p = "dbbench";
  if (p === "row" && e.equipment === "Cable") p = "cablerow";
  if (p === "curl" && e.equipment === "Cable") p = "cablecurl";
  if (p === "curl" && (e.equipment === "Barbell" || e.equipment === "EZ bar")) p = "barcurl";
  if (p === "ohp" && e.equipment === "Dumbbell") p = "dbpress";
  if (p === "ohp" && e.equipment === "Machine") p = "dbpress";
  if (p === "fly") p = e.equipment === "Cable" ? "cablefly" : e.equipment === "Machine" ? "pecdeck" : e.equipment === "Dumbbell" ? "dbfly" : "fly";
  if (p === "bench" && e.equipment === "Machine") p = "chestpress";
  if (p === "chestpress" && e.equipment !== "Machine" && /bench|floor/.test(n)) p = "bench";
  cache.set(e.id, p);
  return p;
}

// Which body parts light up in the muscle color.
export const HIGHLIGHT = {
  chest: ["torso", "arms"], back: ["torso", "arms"], shoulders: ["arms"], arms: ["arms"],
  legs: ["legs"], core: ["torso"], cardio: ["legs", "arms"],
};
