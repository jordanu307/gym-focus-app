// The workout score: one number from 0 to 100, the parts it's made of, and what to do next time.
import "./recap.css";
import Thumb from "./Thumb.jsx";
import { IconUp } from "./icons.jsx";
import { fullName } from "../data/exercises.js";

// Green, violet, orange, pink: the same steps everywhere a score is shown.
export const tone = (score) => (score >= 80 ? "great" : score >= 60 ? "good" : score >= 40 ? "ok" : "low");

export function ScoreRing({ score, size = 96 }) {
  const r = 42, c = 2 * Math.PI * r;
  return (
    <span className={"grade-ring tone-" + tone(score)} style={{ width: size, height: size }} role="img" aria-label={`Score ${score} out of 100`}>
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} className="track" strokeWidth="11" fill="none" />
        <circle cx="50" cy="50" r={r} className="arc" strokeWidth="11" fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <b style={{ fontSize: size * 0.36 }}>{score}</b>
    </span>
  );
}

export function GradeRows({ g }) {
  return <ul className="score-rows">{g.parts.map((p, i) => (
    <li key={p.id} className={"tone-" + tone(p.score)} style={{ "--d": `${900 + i * 110}ms` }}>
      <span>{p.label}</span><i aria-hidden="true"><i style={{ width: `${p.score}%` }} /></i><strong aria-label={`${p.score} out of 100`}>{p.score}</strong>
    </li>
  ))}</ul>;
}

export function TipList({ tips }) {
  return tips.length > 0 && <ul className="tip-list">{tips.map((t) => <li key={t.part}><IconUp size={26} /><b>{t.title}</b></li>)}</ul>;
}

const MOVES = { weight: "Weight up", reps: "Reps up", time: "Longer", same: "Same again", lighter: "Lighter" };

// What to aim for next time: one box per lift, with the number big.
export function TargetList({ g, find }) {
  return g.next.length + g.missed.length > 0 && <ul className="aim-list">
    {g.next.map((n, i) => <li key={i}><Thumb e={find(n.exId)} size={60} /><span>{fullName(find(n.exId))}</span><b>{n.text}</b><em className={"move " + n.move}>{MOVES[n.move]}</em></li>)}
    {g.missed.map((m) => <li key={m.spot} className="add"><Thumb e={find(m.exId)} size={60} /><span>{m.swap ? "Swap in" : "Add"} for {m.label.toLowerCase()}</span><b>{fullName(find(m.exId))}</b></li>)}
  </ul>;
}
