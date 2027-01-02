// The little pictures of our own 3D model: one for every exercise, and one for every kind of equipment.
// They're made ahead of time by scripts/make_pictures.py, so lists open right away and need no 3D.
import { hasRig } from "../form/registry.js";

const base = import.meta.env?.BASE_URL ?? "./";
export const movePicture = (e, female = false) => (e.picture || hasRig(e) ? `${base}moves/${female ? "f" : "m"}/${encodeURIComponent(e.picture || e.id)}.webp` : null);
export const gearPicture = (name) => `${base}gear/${name}.webp`;
// "Smith Machine" → "smith-machine"
export const gearKey = (equipment) => equipment.toLowerCase().replace(/\s+/g, "-");
