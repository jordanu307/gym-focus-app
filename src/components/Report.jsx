// Tell the person who runs Spotter that something is wrong, and block someone in the same step.
import { useState } from "react";
import Sheet from "./Sheet.jsx";
import { blockPerson, reportPerson, REASONS } from "../lib/social.js";
import { haptic } from "../lib/haptics.js";
import { IconCheck } from "./icons.jsx";

// person: { id, name }. response: the comment, if it's about one.
export default function ReportSheet({ person, response, onClose, onBlocked }) {
  const [reason, pick] = useState(null), [details, type] = useState(""), [block, setBlock] = useState(false), [busy, lock] = useState(false), [note, say] = useState(""), [sent, done] = useState(false);
  const send = async () => {
    haptic(); lock(true); say("");
    const problem = await reportPerson({ person: person.id, response, reason, details }) || (block ? await blockPerson(person.id) : null);
    lock(false);
    if (problem) return say(problem);
    done(true);
  };
  const close = () => { onClose(); if (sent && block) onBlocked?.(); };
  if (sent) return <Sheet title="Report sent" onClose={close} foot={<button className="btn accent wide" onClick={close}>Done</button>}>
    <p className="sheet-line">{block ? `Thanks for telling us. ${person.name} is blocked and won’t know.` : `Thanks for telling us. ${person.name} won’t know.`}</p>
    <p className="sheet-line">If you’re in danger, call 911 or tell an adult you trust.</p></Sheet>;
  return <Sheet title={response ? "Report this comment" : `Report ${person.name}`} onClose={onClose}
    foot={<button className="btn accent wide" disabled={!reason || busy} onClick={send}>{busy ? "Sending…" : "Send report"}</button>}>
    <ul className="menu">{Object.entries(REASONS).map(([id, label]) => <li key={id}><button aria-pressed={reason === id} className={reason === id ? "on" : ""} onClick={() => { haptic(); pick(id); }}>{label}{reason === id && <IconCheck size={20} />}</button></li>)}</ul>
    <textarea className="report-more" rows={3} maxLength={500} value={details} onChange={(e) => type(e.target.value)} placeholder="Anything else? (optional)" aria-label="Anything else" />
    <button className="set-row" role="switch" aria-checked={block} onClick={() => { haptic(); setBlock(!block); }}><span>Block them too</span><span className={"switch" + (block ? " on" : "")} aria-hidden="true"><i /></span></button>
    {note && <p className="small err-text" role="alert">{note}</p>}
  </Sheet>;
}
