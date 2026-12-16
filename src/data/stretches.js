// Original short cues for gentle movement. Links open only when requested.
const upper = "https://www.mayoclinic.org/healthy-lifestyle/adult-health/multimedia/shoulder-stretches/vid-20084699";
const lower = "https://www.nhs.uk/live-well/exercise/how-to-stretch-after-exercising/";
const desk = "https://www.newcastle-hospitals.nhs.uk/services/newcastle-occupational-health-service/information-for-staff/physiotherapy/self-help-leaflets/1-minute-body-check/";

export const stretches = {
  chest: {
    label: "Chest", targets: ["Chest"], name: "Chest opener", seconds: 20, both: true, source: upper,
    cue: "Sit tall and relax your shoulders. Bring your shoulder blades slightly closer together until you feel a gentle pull across your chest.",
  },
  shoulders: {
    label: "Shoulders", targets: ["Shoulders"], name: "Cross-body reach", seconds: 20, source: upper,
    cue: "Bring one arm across your chest. Support it just above the elbow with your other hand. Keep your torso facing forward and your shoulder relaxed.",
  },
  biceps: {
    label: "Biceps", targets: ["Biceps"], name: "Low arm reach", seconds: 15,
    source: "https://myhealth.alberta.ca/Health/aftercareinformation/pages/conditions.aspx?hwid=zp4494",
    cue: "Stand tall. Reach one arm out slightly to the side, hand near hip height. Gently tip the fingers toward the floor, keeping the shoulder down.",
  },
  forearms: {
    label: "Forearms", targets: ["Forearms"], name: "Wrist release", seconds: 15,
    source: "https://www.mayoclinic.org/healthy-lifestyle/adult-health/multimedia/forearm-stretches/vid-20084698",
    cue: "Reach one arm forward with the palm down. Let the hand drop at the wrist. Use your other hand to ease it a little closer to you.",
  },
  sides: {
    label: "Sides", targets: ["Abs"], name: "Standing side bend", seconds: 2, repeats: 3,
    source: "https://www.nhs.uk/live-well/exercise/flexibility-exercises/",
    cue: "Stand with feet hip-width apart. To stretch the selected side, slide your opposite hand down the outside of that thigh. Keep facing forward. Return upright between holds.",
  },
  quads: {
    label: "Quads", targets: ["Quads"], name: "Supported quad stretch", seconds: 20, source: lower,
    cue: "Steady yourself against a wall. Bend one knee and take hold of that foot. Ease the heel toward your seat, with knees close and your torso upright.",
  },
  inner: {
    label: "Inner thigh", targets: ["Adductors"], name: "Seated butterfly", seconds: 15, both: true, source: lower,
    cue: "Sit upright with the soles of your feet touching. Hold your feet and let your knees open naturally. Keep your hands off your knees.",
  },
  upper: {
    label: "Upper back", targets: ["Upper back", "Traps", "Lats"], name: "Seated rotation", seconds: 10, source: desk,
    cue: "Sit tall with both feet flat. Fold your arms across your chest. Turn your upper body gently toward the selected side while your hips stay still.",
  },
  lower: {
    label: "Low back", targets: ["Lower back"], name: "Knee to chest", seconds: 5, repeats: 3,
    source: "https://www.mayoclinic.org/healthy-lifestyle/adult-health/in-depth/back-pain/art-20546859",
    cue: "Lie on your back with knees bent and feet down. Bring one knee toward your chest with both hands. Keep your shoulders relaxed. Lower your foot between holds.",
  },
  triceps: {
    label: "Triceps", targets: ["Triceps"], name: "Overhead reach", seconds: 20, source: upper,
    cue: "Lift one arm and bend the elbow so your hand reaches behind your head. Lightly support the elbow with your opposite hand. Keep your ribs relaxed.",
  },
  glutes: {
    label: "Glutes", targets: ["Glutes", "Abductors"], name: "Figure four", seconds: 20, source: lower,
    cue: "Lie on your back with knees bent. Rest the selected ankle across the other thigh, above the knee. Hold behind the supporting thigh and draw it gently toward you.",
  },
  hamstrings: {
    label: "Hamstrings", targets: ["Hamstrings"], name: "Lying leg raise", seconds: 20, source: lower,
    cue: "Lie on your back with one foot planted. Lift the other leg and hold behind its thigh. Slowly straighten that knee as far as feels comfortable.",
  },
  calves: {
    label: "Calves", targets: ["Calves"], name: "Wall calf stretch", seconds: 20, source: lower,
    cue: "Face a wall and rest your hands on it. Step the selected foot back, toes forward. Keep that heel grounded and knee straight as you bend the front knee.",
  },
};

export function buildRoutine(selected) {
  return selected.flatMap(id => {
    const move = stretches[id];
    return Array.from({ length: move.repeats || 1 }, (_, i) =>
      (move.both ? ["Both sides"] : ["Left", "Right"]).map(side => ({
        ...move, id, side, round: i + 1,
      }))).flat();
  });
}
