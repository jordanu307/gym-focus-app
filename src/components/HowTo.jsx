// Video access plus a few plain-language cues for the movement.
import { filmFor } from "../data/films.js";
import { Targets } from "./Targets.jsx";
import FormDemo from "./FormDemo.jsx";
import { EquipIcon } from "./Motion.jsx";
import Sheet from "./Sheet.jsx";
import { patternFor } from "../data/patterns.js";
import { fullName, muscleName } from "../data/exercises.js";

const CUES = {
  squat: ["Bar on your upper back, feet about shoulder width.", "Sit down between your heels, knees tracking over your toes.", "Drive up through the whole foot and keep your chest up."],
  frontsquat: ["Bar resting on the front of your shoulders, elbows high.", "Sit straight down, staying tall.", "Push up through mid-foot without letting the elbows drop."],
  goblet: ["Hold the weight at your chest.", "Sit down between your knees, back tall.", "Stand up by pushing the floor away."],
  deadlift: ["Bar over mid-foot, shins close to it.", "Brace, then push the floor away, keeping the bar against your legs.", "Stand tall at the top; lower it the same way."],
  rdl: ["Start standing, soft knees.", "Push your hips back and slide the bar down your thighs until you feel the hamstrings stretch.", "Drive the hips forward to stand back up."],
  goodmorning: ["Bar on your upper back, soft knees.", "Hinge at the hips with a flat back until you feel a hamstring stretch.", "Squeeze the glutes to come back up."],
  swing: ["Hinge and hike the bell back between your legs.", "Snap the hips forward so it floats to chest height.", "Let it fall back into the next hinge."],
  lunge: ["Step forward and lower until both knees are near 90 degrees.", "Keep the front heel down and your torso upright.", "Push back up through the front foot."],
  stepup: ["Whole foot on the box.", "Drive up through that leg without pushing off the back foot.", "Step down slowly."],
  legpress: ["Feet shoulder width in the middle of the platform.", "Lower until the knees are bent past 90 degrees, lower back on the pad.", "Press back up without locking the knees hard."],
  legext: ["Line your knees up with the machine's pivot.", "Straighten your legs and squeeze the quads at the top.", "Lower under control."],
  legcurl: ["Pad just above your heels.", "Curl your heels toward your glutes.", "Lower slowly to a full stretch."],
  floorbridge: ["Lie on your back with knees bent and feet planted.", "Lift your hips in line with your shoulders and knees.", "Lower slowly."],
  floorbar: ["Lie on the floor with a padded bar across your hips.", "Steady the bar and push through your feet.", "Raise your hips in line with shoulders and knees, then lower."],
  bridge: ["Upper back on the bench, feet flat.", "Drive the hips up until your body is level from knees to shoulders.", "Squeeze the glutes at the top, then lower."],
  calf: ["Balls of the feet on the edge, heels free.", "Rise as high as you can and pause.", "Lower to a deep stretch."],
  bench: ["Eyes under the bar, shoulder blades pinched, feet planted.", "Lower to mid-chest with elbows a little tucked.", "Press back up over your shoulders."],
  incline: ["Bench at about 30 degrees.", "Lower to your upper chest.", "Press up and slightly back."],
  dbbench: ["Dumbbells over your chest, shoulder blades pinched.", "Lower until the weights reach chest level.", "Press up and in."],
  fly: ["Slight bend in the elbows, kept the same all the way.", "Open your arms in a wide arc until you feel a chest stretch.", "Hug them back together over your chest."],
  pullover: ["Weight over your chest, arms nearly straight.", "Lower it back behind your head until you feel a stretch.", "Pull it back over your chest."],
  pushup: ["Hands just outside your shoulders, body in one straight line.", "Lower your chest toward the floor.", "Push back up without letting the hips sag."],
  dip: ["Start with arms straight.", "Lower only through a comfortable range.", "Press back up to straight arms."],
  ohp: ["Bar at your shoulders, glutes and abs tight.", "Press straight up, moving your head back out of the way.", "Finish with the bar over your mid-foot."],
  dbpress: ["Dumbbells at shoulder height.", "Press up until your arms are straight.", "Lower back to your shoulders."],
  raise: ["Slight bend in the elbows.", "Raise the weights to shoulder height, leading with the elbows.", "Lower slowly; don't swing."],
  uprow: ["Hands about shoulder width.", "Pull the bar up along your body, elbows leading.", "Stop around chest height, then lower."],
  shrug: ["Arms straight, weights at your sides.", "Lift your shoulders toward your ears.", "Pause, then lower all the way."],
  row: ["Hinge forward with a flat back.", "Pull the weight to your lower ribs, elbows back.", "Lower until your arms are straight."],
  dbrow: ["One hand and knee on the bench, back flat.", "Pull the weight to your hip.", "Lower to a full stretch."],
  cablerow: ["Sit tall, slight bend in the knees.", "Pull the handle to your stomach, shoulder blades together.", "Let your arms go straight without rounding."],
  facepull: ["Rope at face height.", "Pull toward your eyes with elbows high and wide.", "Return slowly."],
  pulldown: ["Thighs under the pad, hands a bit wider than shoulders.", "Pull the bar to your upper chest, elbows down.", "Let it rise until your arms are straight."],
  pullup: ["Hang with straight arms.", "Pull your chest toward the bar, elbows down.", "Lower all the way each rep."],
  curl: ["Elbows pinned at your sides.", "Curl the weight up without swinging.", "Lower slowly to straight arms."],
  barcurl: ["Hands shoulder width, elbows at your sides.", "Curl the bar up to your shoulders.", "Lower slowly."],
  cablecurl: ["Elbows at your sides.", "Curl the handle up.", "Lower slowly against the cable."],
  pushdown: ["Elbows tucked at your sides.", "Push down until your arms are straight.", "Let it rise until your forearms are about level."],
  overheadext: ["Weight overhead, elbows pointing up.", "Lower it behind your head.", "Straighten your arms back up."],
  skull: ["Arms angled slightly back over your face.", "Bend only at the elbows to lower the weight toward your forehead.", "Straighten your arms."],
  kickback: ["Hinge forward, upper arm along your side.", "Straighten your arm back.", "Lower without moving the upper arm."],
  crunch: ["Knees bent, lower back down.", "Curl your shoulders off the floor.", "Lower slowly."],
  situp: ["Feet anchored, knees bent.", "Sit all the way up.", "Lower under control."],
  plank: ["Forearms under shoulders.", "Body in a straight line, squeeze glutes and abs.", "Breathe and hold."],
  legraise: ["Hang with straight arms.", "Raise your legs to hip height without swinging.", "Lower slowly."],
  twist: ["Lean back a little, feet up or down.", "Rotate the weight side to side.", "Move from your trunk, not just your arms."],
  rollout: ["Kneel, hands on the wheel or bar.", "Roll forward as far as you can keep your back flat.", "Pull back with your abs."],
  carry: ["Heavy weights at your sides, stand tall.", "Walk with short, steady steps.", "Keep your shoulders level."],
  run: ["Stay relaxed and upright.", "Land under your hips.", "Keep a pace you can hold."],
  bike: ["Seat at hip height when standing.", "Smooth circles.", "Keep the pace steady."],
  rower: ["Legs, then body, then arms.", "Return arms, body, then legs.", "Keep the stroke smooth."],
  jump: ["Dip quickly into a quarter squat.", "Explode up, swinging the arms.", "Land softly with bent knees."],
  clean: ["Pull the bar from the floor like a deadlift.", "Extend hard, then drop under and catch it on your shoulders.", "Stand up tall."],
  snatch: ["Wide grip, pull from the floor.", "Extend hard and pull yourself under the bar.", "Catch overhead with straight arms."],
  chestpress: ["Seat set so the handles line up with mid-chest.", "Press forward until your arms are nearly straight.", "Let the handles come back until you feel a chest stretch."],
  lateral: ["Slight bend in the elbows, weights at your sides.", "Raise your arms out to the sides up to shoulder height.", "Lower slowly; don't shrug or swing."],
  pecdeck: ["Seat set so your elbows sit at chest height.", "Bring the pads or handles together in front of your chest.", "Open back slowly to a stretch."],
  cablefly: ["Handles at shoulder height, step forward, slight bend in the elbows.", "Sweep your hands together in front of your chest.", "Open back slowly, keeping the elbow bend the same."],
  dbfly: ["Lie flat with the dumbbells over your chest, elbows soft.", "Open your arms wide until you feel a chest stretch.", "Bring them back up in the same arc."],
  hipabd: ["Sit tall with the pads on the outside of your knees.", "Push your knees out as far as you can.", "Return slowly without letting the stack slam."],
  hipadd: ["Sit tall with the pads on the inside of your knees.", "Squeeze your legs together.", "Open back out slowly."],
  rotation: ["Stand side-on to the cable, arms straight in front.", "Turn your chest away from the machine, keeping the hips still.", "Return slowly against the pull."],
  jacks: ["Stand tall, arms at your sides.", "Jump your feet out while your arms go overhead.", "Jump back in, and keep a steady rhythm."],
  seatedcalf: ["Pad on your thighs just above the knees, balls of the feet on the step.", "Push your heels up as high as you can and pause.", "Lower to a deep stretch."],
  backext: ["Hips on the pad, ankles locked in.", "Lower your torso by hinging at the hips.", "Raise back up until your body is in a straight line; don't arch past it."],
  glutekick: ["On hands and knees, or facing the cable with the strap on your ankle.", "Push one leg back and up, squeezing the glute.", "Lower slowly without arching your lower back."],
  hold: ["Get set in position.", "Brace and breathe.", "Hold for time."],
};

// Match the setup shown in the film when a generic movement cue would be misleading.
const filmCues = {
  86: ["Rest your back on the incline bench.", "Bring the handles together over your chest.", "Open slowly with a soft bend in your elbows."],
  107: ["Hinge slightly at the hips.", "Sweep the handle toward your thighs with soft elbows.", "Let it rise slowly."],
  230: ["Rest your upper arms on the pad.", "Curl the cable handle without lifting your elbows.", "Lower slowly."],
  244: CUES.pullup,
  246: CUES.bridge,
  ym3: CUES.lateral,
  ym6: CUES.goblet,
  ym7: CUES.swing,
  ym10: CUES.goblet,
  ym13: ["Stand sideways to a high pulley.", "Guide the handle across your body toward the opposite hip.", "Return slowly and repeat on both sides."],
  ym22: CUES.legext,
  d548443: ["Stand with both feet planted.", "Bend your hips and knees, reaching forward for balance.", "Push through both feet to stand."],
  d825280: CUES.plank,
  d877400: CUES.pullup,
  d590723: CUES.pushup,
  d639889: CUES.crunch,
  96: ["Brace your free hand on a stable support.", "Row toward your hip without rotating.", "Lower the dumbbell slowly."],
  100: ["Keep your chest against the pad.", "Draw your elbows back.", "Return the handles under control."],
  110: ["Take a wide stance with hands inside your knees.", "Brace and keep the bar close.", "Stand tall, then lower under control."],
  115: ["Set the handles near shoulder height.", "Press up with your back against the pad.", "Lower the handles slowly."],
  124: ["Face the pad with your chest supported.", "Open your arms with elbows slightly bent.", "Return slowly."],
  126: ["Step forward between the high cables.", "Sweep both handles down and together.", "Keep a soft bend in your elbows on the return."],
  139: ["Face away from the cable and lean forward.", "Extend your elbows with your upper arms steady.", "Bend your elbows slowly to return."],
  140: CUES.overheadext,
  155: ["Rest your back foot on a stable bench.", "Lower with your front heel planted.", "Push through your front foot to stand."],
  157: ["Set your shoulders under the pads.", "Bend your knees while keeping your back supported.", "Press through both feet without snapping your knees straight."],
  162: ["Keep your back against the incline pad.", "Press the handles up and forward.", "Return slowly."],
  173: ["Rest your upper arm on the pad.", "Curl without lifting your elbow.", "Lower the dumbbell slowly."],
  178: ["Sit and hinge forward over your thighs.", "Raise the weights out to your sides.", "Lower without swinging."],
  183: ["Stand side-on to the low cable.", "Raise the handle out to your side.", "Lower slowly without leaning."],
  204: ["Rest the bar on the front of your shoulders.", "Keep your elbows high as you squat.", "Drive up through both feet."],
  209: ["Step forward with the weights at your sides.", "Lower with your front foot planted.", "Stand and step through with the other leg."],
  210: ["Balance the bar across your upper back.", "Step forward and lower under control.", "Stand and step through with the other leg."],
  ym20: CUES.pushdown,
  ym23: ["Plant both feet on the platform.", "Lower only as far as your hips stay against the pad.", "Press smoothly without snapping your knees straight."],
  ym4: ["Keep your palms facing each other.", "Curl without swinging your upper arms.", "Lower slowly."],
  242: ["Hold the bar in front of your thighs.", "Lift your shoulders straight up.", "Pause and lower slowly."],
  243: ["Set the assistance before stepping onto the machine.", "Pull your elbows down toward your sides.", "Lower slowly with the support."],
};

export function cuesFor(e) {
  const film = filmFor(e);
  if (film) return filmCues[film.id] || CUES[patternFor(e)] || [];
  // An inferred pattern can put someone on the floor for a standing exercise.
  // Only show cues we can match to the setup.
  if (e.custom) return [];
  const specific = {
    "fx-butt_lift_bridge": CUES.floorbridge,
    "tbar-row": filmCues[100],
    "chin-up": ["Use an underhand grip.", "Pull your elbows down toward your ribs.", "Lower under control."],
    "preacher-curl": ["Set your upper arms on the pad.", "Curl the handles without lifting your elbows.", "Return slowly."],
    "cable-crunch": ["Kneel facing the high pulley.", "Keep your hips still as you curl your ribs toward your pelvis.", "Return slowly."],
    "jump-rope": ["Keep your elbows near your sides.", "Turn the rope with your wrists.", "Use small, quiet hops."],
    stairs: ["Start at a comfortable speed.", "Stay upright and take steady steps."],
    "arnold-press": ["Start with palms facing you at shoulder height.", "Rotate your palms forward as you press.", "Reverse the movement slowly."],
    "russian-twist": ["Sit with your knees bent.", "Rotate your torso gently from side to side."],
  };
  return specific[e.id] || (e.id.startsWith("fx-") ? [] : CUES[patternFor(e)] || []);
}

export function HowToSheet({ e, onClose, start3D, playRequested = false }) {
  return (
    <Sheet title={fullName(e)} onClose={onClose}>
      <FormDemo e={e} start3D={start3D} playRequested={playRequested} />
      <p className="ex-tags">
        <span className="tag"><i className={"dot bg-" + e.muscle} />{e.target || muscleName(e.muscle)}</span>
        {e.equipment && <span className="tag"><EquipIcon equipment={e.equipment} />{e.equipment}</span>}
        <span className="tag">{e.compound ? "Compound" : "Isolation"}</span>
      </p>
      <Targets e={e} />
      <ol className="cues">{cuesFor(e).map((c) => <li key={c}>{c}</li>)}</ol>
    </Sheet>
  );
}
