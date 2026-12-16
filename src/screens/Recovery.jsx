import { useCheck } from "../components/CheckIn.jsx";
import { useEffect, useMemo, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import StretchDemo from "../components/StretchDemo.jsx";
import BodyMap from "../components/BodyMap.jsx";
import { IconBody, IconClose, IconNext, IconCheck } from "../components/icons.jsx";
import { useStore } from "../lib/store.js";
import { haptic } from "../lib/haptics.js";
import { findExercise } from "../data/exercises.js";
import { stretches, buildRoutine } from "../data/stretches.js";
import { recentAreas, recoveryOrder, fmtClock } from "../lib/stats.js";
import "./recovery.css";

export function RecoveryButton() {
  const [open, setOpen] = useState(false);
  const { day } = useCheck();
  return <>
    <button className="chip recovery-launch" onClick={() => { haptic(); setOpen(true); }}><IconBody size={19} /> Recovery</button>
    {open && <Recovery key={day} onBack={() => setOpen(false)} />}
  </>;
}

function Recovery({ onBack }) {
  const { workouts, customExercises } = useStore();
  const [rear, setRear] = useState(false);
  const { check: { sore: selected }, update } = useCheck();
  const setSelected = sore => update({ sore });
  const [review, setReview] = useState(false);
  const [step, setStep] = useState(null);
  const history = useMemo(() =>
    recentAreas(workouts, id => findExercise(id, customExercises), stretches),
    [workouts, customExercises]);
  const trained = recoveryOrder(Object.keys(history), history);
  const ordered = recoveryOrder(selected, history);
  const toggle = id => {
    haptic();
    setSelected(selected.includes(id) ? selected.filter(x => x !== id) : [...selected, id]);
  };
  const routine = buildRoutine(ordered);
  const duration = fmtClock(routine.reduce((sum, move) => sum + move.seconds, 0) * 1000);
  if (step !== null) {
    if (step === routine.length) return (
      <Screen title="Recovery" onBack={() => setStep(null)} foot={<button className="btn accent wide" onClick={onBack}>Done</button>}>
        <div className="empty-hero"><IconCheck size={42} /><h2 className="display-md">End of routine</h2>
          <p className="muted">Take a moment to check how you feel.</p>
          <button className="btn panel" onClick={() => setStep(null)}>Review stretches</button>
        </div>
      </Screen>
    );
    return <Hold key={step} move={routine[step]} index={step} total={routine.length}
      onBack={() => setStep(null)} advance={() => { haptic(); setStep(step + 1); }} />;
  }

  if (review) return (
    <Screen key="review" title="Your stretches" className="recovery" onBack={() => setReview(false)}
      foot={<button className="btn accent wide" onClick={() => { haptic(); setStep(0); }}>Start routine · {duration}</button>}>
      <h2 className="display-md">{duration} of stretching</h2>
      <p className="muted small">Hold time only. Take as long as you need between sides.</p>
      {ordered.length > 1 && history[ordered[0]] && <p className="rec-history">Starting with {stretches[ordered[0]].label.toLowerCase()} based on your working sets over the last 72 hours.</p>}
      <p className="rec-safety">For mild muscle soreness only. Warm up with 5–10 minutes of easy movement first. Breathe normally, never bounce and stop if it hurts. Skip injured areas. For sharp pain or swelling, get medical advice.</p>
      {ordered.map(id => {
        const move = stretches[id];
        return <article className="rec-move" key={id}>
          <span className="label">{move.label} · {move.repeats ? move.repeats + " × " : ""}{move.seconds}s{!move.both && " per side"}</span>
          <h3>{move.name}</h3>
          {history[id] && <p className="rec-history">{history[id].exercise} · {history[id].count} recent {history[id].count === 1 ? "set" : "sets"} for this area</p>}
          <p>{move.cue}</p>
          <StretchDemo id={id} />
        </article>;
      })}
    </Screen>
  );

  return (
    <Screen key="map" title="Recovery" className="recovery" onBack={onBack}
      right={selected.length > 0 && <button className="text-btn" onClick={() => setSelected([])}>Clear</button>}
      foot={<>
        {selected.length > 0 && <div className="rec-picks">{selected.map(id =>
          <button key={id} onClick={() => toggle(id)} aria-label={"Remove " + stretches[id].label}>{stretches[id].label} <IconClose size={13} /></button>)}</div>}
        <button className="btn wide accent" disabled={!selected.length} onClick={() => { haptic(); setReview(true); }}>
          {selected.length ? `View stretches · ${duration}` : "Select a sore area"}<IconNext size={18} />
        </button>
      </>}>
      <h2 className="display-md">Where are you sore?</h2>
      <p className="small muted">Tap a muscle or its name. Picks also update today’s workout until reload or midnight.</p>
      <div className="rec-switch">{["Front", "Back"].map((label, i) =>
        <button key={label} aria-label={label + " view"} aria-pressed={rear === !!i} onClick={() => { haptic(); setRear(!!i); }}>{label}</button>)}</div>
      <BodyMap {...{ rear, selected, history, toggle }} />
      <div className="rec-legend"><span>Trained in last 72h</span><span>Selected</span></div>
      <h3 className="section-title">Recently trained</h3>
      <p className="muted small">{trained.length ? "Based on your completed sets, excluding warm-ups. Pick only what feels sore." : "No matching sets in the past 72 hours. You can still use the map."}</p>
      {trained.map(id => <button key={id} className="rec-row" aria-pressed={selected.includes(id)} onClick={() => toggle(id)}>
        <span><b>{stretches[id].label}</b><small>{history[id].exercise}</small></span>
        {history[id].count} {history[id].count === 1 ? "set" : "sets"} {selected.includes(id) ? <IconCheck size={18} /> : "+"}
      </button>)}
    </Screen>
  );
}

function Hold({ move, index, total, onBack, advance }) {
  const [left, setLeft] = useState(move.seconds * 1000);
  const [end, setEnd] = useState(null);
  useEffect(() => {
    if (!end) return;
    const timer = setInterval(() => {
      const ms = Math.max(0, end - Date.now());
      setLeft(ms);
      if (!ms) { clearInterval(timer); setEnd(null); haptic("success"); }
    }, 100);
    return () => clearInterval(timer);
  }, [end]);
  const startPause = () => {
    haptic();
    if (end) { setLeft(Math.max(0, end - Date.now())); setEnd(null); }
    else setEnd(Date.now() + left);
  };
  const next = index + 1 === total ? "Finish" : "Next hold";
  return (
    <Screen title={`Hold ${index + 1} of ${total}`} className="recovery" onBack={onBack}
      foot={<>
        <button className="btn wide accent" onClick={left ? startPause : advance}>{!left ? next : end ? "Pause" : left < move.seconds * 1000 ? "Resume" : "Start hold"}</button>
        <button className="text-btn rec-skip" onClick={left ? advance : () => setLeft(move.seconds * 1000)}>{left ? "Skip hold" : "Repeat hold"}</button>
      </>}>
      <div className="rec-hold">
        <span className="label">{move.label} · {move.side}{move.repeats && ` · Round ${move.round}`}</span>
        <h2 className="display-md">{move.name}</h2>
        <StretchDemo id={move.id} side={move.side} holding={!!end} />
        <div className="rec-clock" style={{ "--progress": (left / (move.seconds * 1000)) + "turn" }} role="timer">
          <b>{left ? Math.ceil(left / 1000) + "s" : "Rest"}</b>
        </div>
        <p>{move.cue}</p>
        <p className="muted small">Keep breathing. Stop if you feel pain.</p>
      </div>
    </Screen>
  );
}
