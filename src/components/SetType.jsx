// Normal, warm-up, drop or failure: the sheet behind a set's number.
import Sheet from "./Sheet.jsx";
import { haptic } from "../lib/haptics.js";
import { IconCheck } from "./icons.jsx";

export const TYPE_LABEL = { warmup: "W", drop: "D", failure: "F" };
export const TYPE_NAME = { normal: "Normal set", warmup: "Warm-up set", drop: "Drop set", failure: "Failure set" };

export default function SetType({ type: now, onPick, onRemove, onClose }) {
  return <Sheet title="Set type" onClose={onClose}>
    <ul className="menu">
      {Object.entries(TYPE_NAME).map(([type, label]) => (
        <li key={type}><button className={now === type ? "on" : ""} onClick={() => { haptic(); onPick(type); onClose(); }}>
          <span className="menu-label"><span className={"set-tag t-" + type}>{TYPE_LABEL[type] || "1"}</span>{label}</span>
          {now === type && <IconCheck size={18} />}
        </button></li>
      ))}
      <li><button className="danger" onClick={() => { onRemove(); onClose(); }}>Remove set</button></li>
    </ul>
  </Sheet>;
}
