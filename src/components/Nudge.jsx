// The small tip that drops down after a set that went wrong (rules in lib/nudge.js). It leaves by itself.
import { useEffect } from "react";
import { createPortal } from "react-dom";
import Art from "./Art.jsx";
import { IconClose } from "./icons.jsx";

export default function Nudge({ tip, film, onUse, onClose }) {
  useEffect(() => { const id = setTimeout(onClose, 15000); return () => clearTimeout(id); }, [tip]); // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(<div className={"nudge" + (film ? " on-film" : "")} role="status">
    <Art name={tip.kind === "rest" ? "clock" : "dumbbell"} color={tip.kind === "heavier" ? "green" : "orange"} size={40} />
    <div><b>{tip.title}</b><p>{tip.body}</p></div>
    <button className="round-btn sm ghost" onClick={onClose} aria-label="Close tip"><IconClose size={18} /></button>
    <button className="btn accent small" onClick={onUse}>{tip.yes}</button>
  </div>, document.body);
}
