// "Are you sure?" in Spotter's own style, instead of the browser's pop-up.
// Use it like this: if (!await ask({ title: "Discard this workout?", yes: "Discard" })) return;
import { useEffect, useState } from "react";
import Sheet from "./Sheet.jsx";
import { haptic } from "../lib/haptics.js";

let show = null;
export const ask = (question) => new Promise((answer) => { show ? show({ ...question, answer }) : answer(false); });

export default function AskHost() {
  const [q, set] = useState(null);
  useEffect(() => { show = set; return () => { show = null; }; }, []);
  if (!q) return null;
  const done = (yes) => { haptic(); set(null); q.answer(yes); };
  return <Sheet title={q.title} onClose={() => done(false)} foot={<div className="ask">
    <button className={`btn ${q.good ? "accent" : "danger"} wide`} onClick={() => done(true)}>{q.yes}</button>
    <button className="btn panel wide" onClick={() => done(false)}>{q.no || "Cancel"}</button>
  </div>}>{q.body && <p className="sheet-line">{q.body}</p>}</Sheet>;
}
