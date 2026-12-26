// The workout grade: a ring with the letter, one plain sentence, a row for each category, and what to do next time.
import "./recap.css";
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

export function GradeRows({ g }) {
  return <ul className="score-rows">{g.parts.map((p, i) => (
    <li key={p.id} style={{ "--d": `${900 + i * 110}ms` }}>
      <span><b>{p.label}</b>{p.detail}</span><strong aria-label={`${p.score} out of 100`}>{p.score}</strong>
      <i aria-hidden="true"><i style={{ width: `${p.score}%` }} /></i>
    </li>
  ))}</ul>;
}

export function TipList({ tips }) {
  return tips.length > 0 && <ul className="tip-list">{tips.map((t) => <li key={t.part}><b>{t.title}</b><p>{t.text}</p></li>)}</ul>;
}

export function TargetList({ g, find }) {
  // Say a shared reason once instead of under every exercise.
  const same = g.next.length > 1 && g.next.every((n) => n.why === g.next[0].why);
  return <>
    {same && !g.tips.some((t) => t.part === "progress") && <p className="aim-why">{g.next[0].why}</p>}
    <ul className="aim-list">{g.next.map((n, i) => (
      <li key={i}><span>{fullName(find(n.exId))}</span><b>{n.text}</b>{!same && n.why && <p>{n.why}</p>}</li>
    ))}</ul>
  </>;
}

// brief: a friend's workout. Their advice is theirs, so only the grade and its categories show.
export default function Grade({ g, find, brief = false }) {
  return (
    <>
      <section className="card grade-card">
        <div className="grade">
          <GradeRing g={g} size={92} />
          <div className="grade-text"><b>{g.score}<small> out of 100</small></b>{!brief && <p>{g.summary}</p>}</div>
        </div>
        {!brief && g.parts.length > 0 && <GradeRows g={g} />}
      </section>
      {!brief && (g.tips.length > 0 || g.next.length > 0) && <section className="card next-card">
        <h2 className="card-title">Next time</h2>
        <TipList tips={g.tips} />
        {g.next.length > 0 && <TargetList g={g} find={find} />}
      </section>}
    </>
  );
}
