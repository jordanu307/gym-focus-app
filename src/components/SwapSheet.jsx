// Something else for the same muscle, right in the middle of a workout.
import Sheet from "./Sheet.jsx";
import Thumb from "./Thumb.jsx";
import { fullName } from "../data/exercises.js";
import { swapsFor } from "../lib/swap.js";
import { useStore } from "../lib/store.js";
import { useMemo } from "react";

// ex: the exercise in the workout. taken: ids that are already in it.
export default function SwapSheet({ ex, find, taken, onPick, onMore, onClose }) {
  const { profile, workouts } = useStore(), was = find(ex.exId), done = ex.sets.filter((s) => s.done).length;
  const list = useMemo(() => swapsFor(ex.exId, { find, profile, taken, known: [...new Set(workouts.flatMap((w) => w.exercises.map((x) => x.exId)))] }), [ex.exId]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Sheet title={`Swap ${was.name}`} onClose={onClose} foot={<button className="btn panel wide" onClick={onMore}>See all exercises</button>}>
    {done > 0 && <p className="sheet-line">The {done === 1 ? "set" : `${done} sets`} you did will stay.</p>}
    <ul className="menu swap-list">{list.map((id) => { const e = find(id); return <li key={id}><button onClick={() => onPick(id)}>
      <span className="menu-label"><Thumb e={e} size={60} /><span><b>{fullName(e).replace(/ \([^)]*\)$/, "")}</b><small>{e.equipment}</small></span></span></button></li>; })}</ul>
  </Sheet>;
}
