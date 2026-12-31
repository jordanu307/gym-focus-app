// Every badge, with the ones you've earned in color.
import { useMemo, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import Sheet from "../components/Sheet.jsx";
import { Badge } from "../components/Art.jsx";
import { badges } from "../lib/badges.js";
import { useStore } from "../lib/store.js";
import { findExercise } from "../data/exercises.js";
import { haptic } from "../lib/haptics.js";

export function useBadges() {
  const { workouts, profile, customExercises } = useStore();
  return useMemo(() => badges(workouts, profile, (id) => findExercise(id, customExercises)), [workouts, profile, customExercises]);
}

export function BadgeTile({ b, onClick }) {
  return <button className={"badge-tile" + (b.earned ? "" : " locked")} onClick={onClick} aria-label={`${b.name}, ${b.earned ? `level ${b.level} of ${b.of}` : "not earned yet"}`}>
    <Badge {...b} /><b>{b.name}</b><span className="pips" aria-hidden="true">{Array.from({ length: b.of }, (_, i) => <i key={i} className={i < b.level ? "on" : ""} />)}</span>
  </button>;
}

export function BadgeSheet({ b, onClose }) {
  return <Sheet title={b.name} onClose={onClose}>
    <div className="badge-sheet"><Badge {...b} size={140} />
      <p>{b.next ? (b.earned ? "Next: " : "") + (b.earned ? b.text.charAt(0).toLowerCase() + b.text.slice(1) : b.text) : "All levels done"}</p>
      {b.next && <div className="quest-bar" role="progressbar" aria-valuemin="0" aria-valuemax={b.next} aria-valuenow={b.count}><i style={{ width: (100 * b.count) / b.next + "%" }} /></div>}
      {b.next && <strong>{b.count} / {b.next}</strong>}
    </div>
  </Sheet>;
}

export default function Badges({ onBack }) {
  const list = useBadges(), [open, show] = useState(null);
  return <Screen title="Badges" className="badges-page" onBack={onBack}>
    <div className="badge-grid">{list.map((b) => <BadgeTile key={b.id} b={b} onClick={() => { haptic(); show(b); }} />)}</div>
    {open && <BadgeSheet b={open} onClose={() => show(null)} />}
  </Screen>;
}
