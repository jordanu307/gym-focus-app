// What the number pad's keys do to the text in a box. No React here, so it's testable.
import { stepBy } from "./quicklog.js";

// The first key after you tap a box replaces what's in it, like typing over a selection.
export function nextText(text, key, replace, decimal) {
  if (key === "back") return text.slice(0, -1);
  if (key === ".") { if (!decimal) return null; return replace || !text ? "0." : text.includes(".") ? text : text + "."; }
  return replace || text === "0" ? key : text + key;
}
// + and −. An empty box counts from the grey number in it (last time), or starts somewhere sensible.
export function stepText({ text, hint, step = 1, start, max = Infinity }, dir) {
  const at = text !== "" && text != null && Number.isFinite(+text) ? +text : hint === "" || hint == null ? null : +hint;
  return String(Math.min(max, stepBy(at, step, dir, start ?? step)));
}
