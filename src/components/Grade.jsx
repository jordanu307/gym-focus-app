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
  return (
    <div className="grade-card">
      <div className="grade">
        <GradeRing g={g} />
        <div className="grade-text">
          <b>{summaryFor(g.score)}</b>
          <p>{g.score} out of 100.{brief ? "" : " Harder sets, good rest and beating last time raise it."}</p>
        </div>
      </div>
      {full && (
        <ul className="grade-rows">
          {g.parts.map((p) => (
            <li key={p.id}>
              <span>{p.label}</span><b>{p.score}</b>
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
    </div>
  );
}
