// Finding exercises: by words, muscles, exact parts and equipment. Also the picks that go first ("Recommended").
import { findSpot, spotsOf } from "../data/spots.js";
import { groupOf } from "../data/groups.js";
import { canUse, SLOTS } from "./focus.js";
import { isWork } from "./stats.js";

// groups: ["arms"], parts: ["bicepsLong"], equip: ["Dumbbell"]. Empty means everything. Picking a part narrows only
// its own muscle, so "back, and only the long head of the biceps" works.
export function matches(e, { groups = [], parts = [], equip = [] }) {
  if (equip.length && !equip.includes(e.equipment)) return false;
  if (!groups.length) return true;
  const group = groupOf(e);
  if (!groups.includes(group)) return false;
  const mine = parts.filter((id) => findSpot(id)?.muscle === group);
  return !mine.length || spotsOf(e).some((id) => mine.includes(id));
}

// The best few for what you're looking at. The order comes from the same lists that build workouts. Then it follows
// you: equipment you said you have, moves that fit your experience, and lifts you already do.
export function recommend(all, { groups = [], parts = [], equip = [] }, { coach, workouts = [], most = 4 } = {}) {
  if (!groups.length) return [];
  const byId = new Map(all.map((e) => [e.id, e])), done = new Map();
  for (const w of workouts) for (const x of w.exercises) if (x.sets.some(isWork)) done.set(x.exId, (done.get(x.exId) || 0) + 1);
  const lists = groups.flatMap((g) => {
    const mine = parts.map(findSpot).filter((s) => s?.muscle === g);
    return mine.length ? mine.map((s) => s.moves) : SLOTS[g] || [["treadmill"], ["bike"], ["rower"], ["jump-rope"]];
  });
  const fits = (id) => { const e = byId.get(id); return e && matches(e, { groups, parts, equip }) && (equip.length || !coach || canUse(e, coach)); };
  const out = [];
  for (let i = 0; out.length < most && i < 12; i++) for (const list of lists) {
    const options = list.filter((id) => fits(id) && !out.includes(id)).sort((a, b) => (done.get(b) || 0) - (done.get(a) || 0));
    if (options.length && out.length < most) out.push(options[0]);
  }
  return out.map((id) => ({ e: byId.get(id), times: done.get(id) || 0, part: parts.map(findSpot).find((s) => s && spotsOf(byId.get(id)).includes(s.id))?.label }));
}
