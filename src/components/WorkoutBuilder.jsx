import { useState } from "react";
import { gearFor, gearLabels, trainingPhase } from "../lib/stats.js";
import { fullName } from "../data/exercises.js";
import { haptic } from "../lib/haptics.js";
import { HowToSheet } from "./HowTo.jsx";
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
  const [demo, setDemo] = useState(null);
  const [swap, setSwap] = useState(null);
  const { exercises, canRefresh } = plan;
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
      Includes warm-up, setup and rest.</p>
    {exercises.map(({ exId, sets, target, alternatives }) => <div className="coach-move" key={exId}>
      <div className="move-line">
        <button aria-label={"Show " + fullName(find(exId))} onClick={() => setDemo(find(exId))}><Thumb e={find(exId)} /></button>
        <div><strong>{fullName(find(exId))}</strong>
          <span>{sets.length} {sets.length === 1 ? "set" : "sets"} · {target.text}</span>
        </div>
        {!!alternatives.length && <button className="text-btn" aria-label={"Swap " + fullName(find(exId))}
          onClick={() => setSwap(exId)}>Swap</button>}
      </div>
      <details><summary>{find(exId).target} · Why this target?</summary>
        <p>{target.why}</p><p>{profile.coach.experience === "new" ? "One set while starting out." : "Set count follows your goal, time and recovery check."} Rest up to your selected timer between sets.</p>
      </details>
    </div>)}
    {demo && <HowToSheet e={demo} onClose={() => setDemo(null)} />}
    {selected && <Sheet title="Swap exercise" onClose={() => setSwap(null)}>
      <p className="small muted">Replacing {fullName(find(swap))}. Your time, equipment and recovery checks still apply.</p>
      {selected.alternatives.map(id => <button key={id} className="row-btn" onClick={() => replace(id)}>
        <Thumb e={find(id)} /><span>{fullName(find(id))} · {find(id).target}</span>
      </button>)}
    </Sheet>}
  </>;
}
