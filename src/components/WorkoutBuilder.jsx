import { useState } from "react";
import { gearFor, gearLabels } from "../lib/stats.js";
import { lengthLabel } from "../lib/split.js";
import { fullName } from "../data/exercises.js";
import { haptic } from "../lib/haptics.js";
import { HowToSheet } from "./HowTo.jsx";
import Thumb from "./Thumb.jsx";
import EquipGrid from "./EquipGrid.jsx";
import Sheet from "./Sheet.jsx";
import { IconGrip } from "./icons.jsx";
import { useReorder } from "./Reorder.jsx";
import { moveTo } from "../lib/order.js";

// The pictures for each piece of gear Spotter asks about.
const PICTURE = { db: "dumbbell", bar: "barbell", press: "machine" };
export function Equipment({ draft, set, label = "What do you have?" }) {
  const change = next => set({ ...draft, gear: next, equipment: next.length ? "gym" : "home" });
  return <>{label && <h3 className="gear-title">{label}</h3>}<EquipGrid label={label || "Equipment"} options={Object.entries(gearLabels).map(([key, name]) => [key, name, PICTURE[key] || key])} value={gearFor(draft)} change={change} /></>;
}

export function WorkoutBuilder({ plan, profile, check, update, find }) {
  const [demo, setDemo] = useState(null);
  const [swap, setSwap] = useState(null);
  const { exercises, canRefresh } = plan;
  const selected = exercises.find(x => x.exId === swap);
  const drag = useReorder(exercises.length, (from, to) => update({ order: moveTo(exercises.map(x => x.exId), from, to) }));
  const replace = id => {
    haptic();
    const ids = exercises.map(x => x === selected ? id : x.exId);
    update({ picks: ids, order: ids });
    setSwap(null);
  };
  return <>
    <div className="coach-time">
      <label>Time today
        <select value={check.minutes ?? profile.sessionMinutes ?? 45}
          onChange={e => update({ minutes: Number(e.target.value) })}>
          {[10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 120].map(n =>
            <option key={n} value={n}>{lengthLabel(n)}</option>)}
        </select>
      </label>
      <button className="text-btn" disabled={!canRefresh} onClick={() => {
        haptic();
        update({ picks: [], order: undefined, rotation: (check.rotation ?? 0) + 1 });
      }}>Shuffle</button>
    </div>
    <div className="coach-moves" ref={drag.list}>{exercises.map(({ exId, sets, target, alternatives, spot }, i) => <div {...drag.row(i)} {...drag.hold(i)} className={"coach-move " + drag.row(i).className} key={exId}>
      <div className="move-line">
        <button aria-label={"Show " + fullName(find(exId))} onClick={() => setDemo(find(exId))}><Thumb e={find(exId)} size={68} /></button>
        <div><strong>{fullName(find(exId))}</strong>
          <span>{sets.length} {sets.length === 1 ? "set" : "sets"}, {target.text}</span>
          {spot && <small className="spot-tag">{spot}</small>}
        </div>
        {!!alternatives.length && <button className="text-btn" aria-label={"Swap " + fullName(find(exId))}
          onClick={() => setSwap(exId)}>Swap</button>}
        {exercises.length > 1 && <button {...drag.handle(i, fullName(find(exId)))}><IconGrip size={22} /></button>}
      </div>
    </div>)}</div>
    {demo && <HowToSheet e={demo} onClose={() => setDemo(null)} />}
    {selected && <Sheet title="Swap exercise" onClose={() => setSwap(null)}>
      {selected.alternatives.map(id => <button key={id} className="row-btn" onClick={() => replace(id)}>
        <Thumb e={find(id)} size={60} /><span>{fullName(find(id))}</span>
      </button>)}
    </Sheet>}
  </>;
}
