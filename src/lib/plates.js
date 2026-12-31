// Which plates go on each side of the bar, biggest first.
export const PLATES = { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] };
export const BARS = { lb: [45, 35, 25, 15], kg: [20, 15, 10] };
export function platesFor(weight, unit, bar = BARS[unit][0]) {
  let side = (weight - bar) / 2;
  const plates = [];
  for (const p of PLATES[unit]) while (side >= p - 1e-9) { plates.push(p); side = Math.round((side - p) * 1000) / 1000; }
  return { plates, missing: Math.max(0, Math.round(side * 2 * 100) / 100), tooLight: weight < bar };
}
// Two or three easier sets that lead up to a working weight, rounded to what a bar can hold.
export function warmUpSets(weight, unit) {
  const step = unit === "kg" ? 2.5 : 5, bar = BARS[unit][0];
  const plan = weight >= bar * 3 ? [[0.4, 8], [0.6, 5], [0.8, 3]] : [[0.5, 8], [0.75, 4]];
  const sets = plan.map(([share, reps]) => ({ weight: Math.round((weight * share) / step) * step, reps }));
  return sets.filter((s, i) => s.weight > 0 && s.weight < weight && (!i || s.weight > sets[i - 1].weight));
}
