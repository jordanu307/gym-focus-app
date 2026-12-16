import { useState } from "react";
import { gearFor, gearLabels, trainingPhase } from "../lib/stats.js";
import { fullName } from "../data/exercises.js";
import { haptic } from "../lib/haptics.js";
import Thumb from "./Thumb.jsx";
import Sheet from "./Sheet.jsx";

export function Equipment({ draft, set }) {
  const gear = gearFor(draft);
  const toggle = key => {
    haptic();
    const next = gear.includes(key) ? gear.filter(x => x !== key) : [...gear, key];
    set({ ...draft, gear: next, equipment: next.length ? "gym" : "home" });
  };
  return <details className="gear">
    <summary>Choose individual equipment · {gear.length}</summary>
    <p className="muted small">Bodyweight moves are always available. Select only equipment you can use. A bench for incline presses needs an adjustable back.</p>
    <div className="coach-options">{Object.entries(gearLabels).map(([key, label]) =>
      <button key={key} aria-pressed={gear.includes(key)} onClick={() => toggle(key)}>{label}</button>)}</div>
  </details>;
}

export function WorkoutBuilder({ plan, profile, check, update, find }) {
  const [swap, setSwap] = useState(null);
  const { exercises, estimate, canRefresh } = plan;
  const phase = trainingPhase(profile.coach);
  const selected = exercises.find(x => x.exId === swap);
  const replace = id => {
    haptic();
    update({ picks: exercises.map(x => x === selected ? id : x.exId) });
    setSwap(null);
  };
  return <>
    <div className="coach-time">
      <label>Time today
        <select value={check.minutes ?? profile.sessionMinutes ?? 45}
          onChange={e => update({ minutes: Number(e.target.value) })}>
          {[10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90].map(n =>
            <option key={n} value={n}>{n} min</option>)}
        </select>
      </label>
      <button className="text-btn" disabled={!canRefresh} onClick={() => {
        haptic();
        update({ picks: [], rotation: (check.rotation ?? 0) + 1 });
      }}>Refresh workout</button>
    </div>
    <p className="small muted" aria-live="polite">{phase === "cut" ? "Cut · " : phase === "bulk" ? "Bulk · " : ""}
      ≈ {estimate} min with warm-up and rests</p>
    {exercises.map(({ exId, sets, target, alternatives }) => <div className="coach-move" key={exId}>
      <div className="move-line">
        <Thumb e={find(exId)} />
        <div><strong>{fullName(find(exId))}</strong>
          <span>{sets.length} {sets.length === 1 ? "set" : "sets"} · {target.text}</span>
        </div>
        {!!alternatives.length && <button className="text-btn" aria-label={"Swap " + fullName(find(exId))}
          onClick={() => setSwap(exId)}>Swap</button>}
      </div>
      {target.increase && <p className="ready">{target.why}</p>}
    </div>)}
    <details>
      <summary>How to progress</summary>
      {exercises.map(({ exId, target }) => <p className="small" key={exId}>
        <b>{find(exId).name}</b> · {target.why}
      </p>)}
    </details>
    {selected && <Sheet title="Swap exercise" onClose={() => setSwap(null)}>
      <p className="small muted">Replacing {fullName(find(swap))}. Your time, equipment and recovery checks still apply.</p>
      {selected.alternatives.map(id => <button key={id} className="row-btn" onClick={() => replace(id)}>
        <Thumb e={find(id)} /><span>{fullName(find(id))} · {find(id).target}</span>
      </button>)}
    </Sheet>}
  </>;
}
