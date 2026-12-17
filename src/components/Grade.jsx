import { HowToSheet } from "./HowTo.jsx";
import { useState } from "react";
import { Targets } from "./Targets.jsx";
import { Screen } from "./Sheet.jsx";
// The workout grade: a ring with the letter, a one-line summary, and (in full) each part, what would
// raise it the most, and concrete targets for next time.
import { summaryFor } from "../lib/grade.js";
import { fullName } from "../data/exercises.js";

export function GradeRing({ g, size = 96 }) {
  const r = 42, c = 2 * Math.PI * r;
  return (
    <span className="grade-ring" style={{ width: size, height: size }} role="img" aria-label={`Grade ${g.letter}, ${g.score} out of 100`}>
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} className="track" strokeWidth="9" fill="none" />
        <circle cx="50" cy="50" r={r} className="arc" strokeWidth="9" fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - g.score / 100)} />
      </svg>
      <b style={{ fontSize: size * 0.33 }}>{g.letter}</b>
    </span>
  );
}

// brief: just the ring and summary (for a friend's workout, whose tips are theirs, not yours).
export default function Grade({ g, full = false, find, brief = false }) {
  const [more, show] = useState(false);
  const [next, setNext] = useState(false);
  const focus = g.parts.find(p => p.id === "focus");
  const prompts = {
    rest: "Match rest to the lift.",
    progress: "Check your last working sets.",
    effort: "Review your working weights.",
    completion: "Plan fewer sets or leave more time.",
    focus: "Keep breaks close to your timer.",
  };
  const tips = [...new Set(g.tips.map(t => prompts[t.part]).filter(Boolean))].slice(0, 2);
  return (
    <div className="grade-card">
      <div className="grade">
        <GradeRing g={g} size={78} />
        <div className="grade-text">
          <b>{g.score} / 100</b>
          <p>{g.workSets} working {g.workSets === 1 ? "set" : "sets"}{focus && " · Focus " + focus.score + "%"}</p>
        </div>
      </div>
      {!brief && <>
        {!!tips.length && <ul className="short-tips">{tips.map(t => <li key={t}>{t}</li>)}</ul>}
        <button className="read-grade" onClick={() => show(true)}>Read more <span>Grade &amp; next targets →</span></button>
      </>}
      {!brief && find && !!g.next?.length && <button className="next-page" onClick={() => setNext(true)}>For next time <span>→</span></button>}
      {next && <Screen title="For next time" className="feedback" onBack={() => setNext(false)}>
        <div className="next-intro"><GradeRing g={g} size={94} /><div><b>{g.next.length}</b> {g.next.length === 1 ? "target" : "targets"}<p>From your logged sets</p></div></div>
        <TargetList g={g} find={find} expanded />
      </Screen>}
      {more && <Screen className="feedback" title="Workout review" onBack={() => show(false)}>
        <div className="next-intro"><GradeRing g={g} size={116} /><div><b>{g.score}</b> / 100<p>{summaryFor(g.score)}</p></div></div>
      <p className="muted">Share of grade · score out of 100</p>
      {g.parts.length > 0 && (
        <ul className="grade-rows">
          {g.parts.map((p) => (
            <li key={p.id}>
              <span>{p.label} · {Math.round(p.weight*100)}%</span><b>{p.score}</b>
              <span className="bar"><i style={{ width: `${p.score}%` }} /></span>
              <small>{p.detail}</small>
            </li>
          ))}
        </ul>
      )}
      {!brief && g.tips.length > 0 && <>
        <h3 className="grade-sub">To raise your grade</h3>
        <ul className="tips">{g.tips.map((t) => <li key={t.text}><span>{t.text}</span><b className="gain">+{t.gain}</b></li>)}</ul>
      </>}
      {!brief && find && g.next?.length > 0 && <>
        <h3 className="grade-sub">Next time</h3>
        <ul className="next-list">
          {g.next.map((n) => <li key={n.exId}><span>{fullName(find(n.exId))}</span><b>{n.text}</b>{n.increase != null && <small className="target-reason">{n.why}</small>}</li>)}
        </ul>
      </>}
      </Screen>}
    </div>
  );
}


export function TargetList({ g, find, expanded = false }) {
  const [demo, setDemo] = useState(null);
  return <><ul className="target-list">{g.next.map((n,i) => {
    const e = find(n.exId);
    return <li key={i}>
      <span>{fullName(e)}</span><b>{n.text}</b>
      {n.why && <p>{n.why}</p>}
      {expanded && <>
        <Targets e={e} />
        {!e.custom && <button className="btn panel wide" onClick={() => setDemo(e)}>Check form</button>}
      </>}
    </li>;
  })}</ul>{demo && <HowToSheet e={demo} onClose={() => setDemo(null)} />}</>;
}
