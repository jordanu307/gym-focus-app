// The workout grade: a ring with the letter, a one-line summary, and (in full) each part with tips.
import { summaryFor } from "../lib/grade.js";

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

export default function Grade({ g, full = false }) {
  return (
    <div className="grade-card">
      <div className="grade">
        <GradeRing g={g} />
        <div className="grade-text">
          <b>{summaryFor(g.score)}</b>
          <p>{g.score} out of 100, from volume, rest, progress, completion and focus.</p>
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
      {g.tips.length > 0 && <ul className="tips">{g.tips.map((t) => <li key={t}>{t}</li>)}</ul>}
    </div>
  );
}
