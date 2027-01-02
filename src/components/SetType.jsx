// What kind of set it is: normal, drop, to failure and so on. The list and the plain words are in lib/settypes.js.
import { useState } from "react";
import Sheet from "./Sheet.jsx";
import { SET_TYPES } from "../lib/settypes.js";
import { haptic } from "../lib/haptics.js";
import { IconCheck, IconPlus } from "./icons.jsx";

export { TYPE_LABEL, TYPE_NAME } from "../lib/settypes.js";

// onSuperset and onRemove are only there where they make sense.
export default function SetType({ type: now, title = "Set type", onPick, onRemove, onSuperset, onClose }) {
  const [help, show] = useState(false);
  return <Sheet title={title} onClose={onClose}>
    <ul className="menu set-types">
      {SET_TYPES.map(({ id, label, name, how }) => (
        <li key={id}><button className={now === id ? "on" : ""} onClick={() => { haptic(); onPick(id); onClose(); }}>
          <span className="menu-label"><span className={"set-tag t-" + id} aria-hidden="true">{label || "1"}</span><span>{name}{help && <small>{how}</small>}</span></span>
          {now === id && <IconCheck size={18} />}
        </button></li>
      ))}
      {onSuperset && <li><button onClick={() => { onClose(); onSuperset(); }}><span className="menu-label"><span className="set-tag t-superset" aria-hidden="true"><IconPlus size={18} /></span><span>Superset{help && <small>Two exercises back to back. You rest after the last one.</small>}</span></span></button></li>}
    </ul>
    {!help && <button className="text-btn what-sets" onClick={() => { haptic(); show(true); }}>What do these mean?</button>}
    {onRemove && <button className="btn panel danger wide" onClick={() => { onRemove(); onClose(); }}>Remove set</button>}
  </Sheet>;
}
