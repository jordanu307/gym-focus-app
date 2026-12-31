// Boxes with a picture of each piece of equipment, for people who don't know the names yet. Check as many as you like.
import { gearPicture } from "../lib/pictures.js";
import { haptic } from "../lib/haptics.js";
import { IconCheck } from "./icons.jsx";
import "./muscle-picker.css";

// options: [[id, name, picture]]
export default function EquipGrid({ options, value, change, label = "Equipment" }) {
  const flip = (id) => { haptic(); change(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]); };
  return <div className="equip-grid" role="group" aria-label={label}>{options.map(([id, name, picture]) => { const on = value.includes(id); return (
    <button key={id} role="checkbox" aria-checked={on} onClick={() => flip(id)}><img src={gearPicture(picture)} alt="" width="112" height="112" loading="lazy" />{name}<span className="box-mark" aria-hidden="true">{on && <IconCheck size={16} />}</span></button>); })}</div>;
}
