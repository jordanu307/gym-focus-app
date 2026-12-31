// The muscles people think in (the same eight as the Goals page, plus cardio), and which drawn regions belong to each.
import { BUILD } from "../lib/goals.js";
import { SPOTS } from "./spots.js";

const OF = { Chest: "chest", Lats: "back", "Upper back": "back", "Lower back": "back", Traps: "back", Shoulders: "shoulders", Neck: "shoulders",
  Biceps: "arms", Triceps: "arms", Forearms: "arms", Abs: "abs", Glutes: "glutes", Abductors: "glutes", Quads: "legs", Hamstrings: "legs", Adductors: "legs", Calves: "calves", Cardio: "cardio" };
export const groupOf = (e) => OF[e.target] || (e.muscle === "core" ? "abs" : e.muscle);
export const GROUPS = [...BUILD.map(({ id, label }) => ({ id, label })), { id: "cardio", label: "Cardio" }];
export const groupLabel = (id) => GROUPS.find((g) => g.id === id)?.label || "";
// Glutes, calves and abs borrow the color of the bigger group they sit in.
export const groupColor = (id) => "mc-" + ({ glutes: "legs", calves: "legs", abs: "core" }[id] || id);

const EXTRA = { cuff: "shoulders", radial: "arms", flexors: "arms", extensors: "arms", hipFlex: "legs", adductors: "legs", shin: "calves", neckFront: "shoulders", neckBack: "shoulders" };
export const regionGroup = (region) => EXTRA[region] || BUILD.find((b) => b.regions.includes(region))?.id;

// Close-ups: [x, y, width, height] on the drawn body, from the front, the back or both.
export const CLOSE = {
  chest: { front: [130, 54, 100, 66] }, back: { back: [128, 48, 104, 134] }, shoulders: { front: [108, 52, 72, 62], back: [108, 52, 72, 62] },
  arms: { front: [82, 82, 74, 122], back: [82, 82, 74, 122] }, abs: { front: [134, 98, 92, 86] }, glutes: { back: [132, 152, 96, 66] },
  legs: { front: [126, 166, 108, 118], back: [126, 196, 108, 88] }, calves: { back: [128, 282, 104, 92] },
};
// Some parts share one drawn region. These cut it in two at a height.
const CUTS = { midChest: [0, 96], lowerChest: [96, 400], upperAbs: [0, 141], lowerAbs: [141, 400], upperHams: [0, 243], lowerHams: [243, 400] };
export const partShapes = (muscle) => SPOTS[muscle].map((s) => ({ ...s, cut: CUTS[s.id] }));
