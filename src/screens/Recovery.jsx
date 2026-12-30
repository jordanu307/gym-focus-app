import { useCheck } from "../components/CheckIn.jsx";
import { useEffect, useMemo, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import StretchDemo from "../components/StretchDemo.jsx";
import BodyMap from "../components/BodyMap.jsx";
import { IconClose, IconNext, IconCheck } from "../components/icons.jsx";
import { useStore } from "../lib/store.js";
import { haptic } from "../lib/haptics.js";
import { findExercise } from "../data/exercises.js";
import { stretches, optionsFor, buildRoutine, recommendedMove } from "../data/stretches.js";
import { recentAreas, recoveryOrder, fmtClock } from "../lib/stats.js";
import "./recovery.css";

export default function RecoveryTab() {
  const { day } = useCheck();
  return <Recovery key={day} />;
}

function Recovery() {
  const [choices, choose] = useState({});
  const [previews, preview] = useState({});
  const active = useStore(s => !!s.active);
  const { workouts, customExercises } = useStore();
  const [rear, setRear] = useState(false);
  const { check: { sore: selected }, update } = useCheck();
  const setSelected = sore => update({ sore });
  const [review, setReview] = useState(false);
  const [area, setArea] = useState(null);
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
  const picks = Object.fromEntries(ordered.map(id => [id, choices[id] ?? [recommendedMove(id, history[id]?.target)]]));
  const current = ordered.includes(area) ? area : ordered[0];
  const routine = buildRoutine(ordered, picks);
  const reset = () => { setReview(false); setStep(null); };
  const duration = fmtClock(routine.reduce((sum, move) => sum + move.seconds, 0) * 1000);
  if (step !== null) {
    if (step === routine.length) return (
      <Screen title="Recovery" onBack={() => setStep(null)} foot={<button className="btn accent wide" onClick={reset}>Done</button>}>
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
      foot={<button className="btn accent wide" disabled={!routine.length} onClick={() => { haptic(); setStep(0); }}>Start routine · {duration}</button>}>
      {ordered.length > 1 && <div className="area-picker" role="group" aria-label="Selected areas">
        {ordered.map(id => <button key={id} aria-pressed={id === current} onClick={() => setArea(id)}>
          {stretches[id].label} · {picks[id].length}
        </button>)}
      </div>}
      <p className="rec-safety">Warm up first. Skip injuries. Stop if it hurts.</p>
      {current && <AreaChoices key={current} id={current} picked={picks[current]}
        history={history[current]} previewId={previews[current]}
        preview={id => preview(prev => ({ ...prev, [current]: id }))}
        choose={next => choose(prev => ({ ...prev, [current]: next }))} />}
    </Screen>
  );

  return (
    <section className={"page recovery rec-tab" + (active ? " has-session" : "")}>
      <header className="top"><h1 className="title">Recovery</h1>
        {selected.length > 0 && <button className="text-btn" onClick={() => { setSelected([]); choose({}); preview({}); }}>Clear</button>}
      </header>
      <div className="rec-actions">
        {selected.length > 0 && <div className="rec-picks">{selected.map(id =>
          <button key={id} onClick={() => toggle(id)} aria-label={"Remove " + stretches[id].label}>{stretches[id].label} <IconClose size={13} /></button>)}</div>}
        <button className="btn wide accent" disabled={!selected.length} onClick={() => { haptic(); setArea(ordered[0]); setReview(true); }}>
          {selected.length ? (routine.length ? `View stretches · ${duration}` : "Choose stretches") : "Select a sore area"}<IconNext size={18} />
        </button>
      </div>
      <div className="screen-body">
      <h2 className="display-md">Where are you sore?</h2>
      <div className="rec-switch">{["Front", "Back"].map((label, i) =>
        <button key={label} aria-label={label + " view"} aria-pressed={rear === !!i} onClick={() => { haptic(); setRear(!!i); }}>{label}</button>)}</div>
      <BodyMap {...{ rear, selected, history, toggle }} />
      <div className="rec-legend"><span>Trained in last 72h</span><span>Selected</span></div>
      {trained.length > 0 && <h3 className="section-title">Recent training</h3>}
      {trained.map(id => <button key={id} className="rec-row" aria-pressed={selected.includes(id)} onClick={() => toggle(id)}>
        <span><b>{stretches[id].label}</b><small>{history[id].exercise}</small></span>
        {history[id].count} {history[id].count === 1 ? "set" : "sets"} {selected.includes(id) ? <IconCheck size={18} /> : "+"}
      </button>)}
      </div>
    </section>
  );
}

function AreaChoices({ id, picked, history, previewId, preview, choose }) {
  const options = optionsFor(id);
  const move = options.find(item => item.id === (previewId || picked[0])) || options[0];
  return <article className="rec-move">
    <h3>{move.focus}</h3>
    {history && <p className="rec-history">{history.exercise} · {history.count} {history.count === 1 ? "set" : "sets"}</p>}
    <StretchDemo key={move.id} id={move.id} />
    <p className="rec-cue">{move.cue}</p>
    {options.map(item => {
      const checked = picked.includes(item.id);
      const show = () => preview(item.id);
      const set = next => { haptic(); show(); choose(next); };
      return <div className="rec-option" key={item.id}>
        <button aria-label={"Preview " + item.name} aria-pressed={item === move} onClick={show}>
          <b>{item.name}</b><small>{item.repeats ? item.repeats + " × " : ""}{item.seconds}s{!item.both && " per side"}</small>
        </button>
        <button role="checkbox" aria-label={item.name} aria-checked={checked}
          onClick={() => set(checked ? picked.filter(x => x !== item.id) : [...picked, item.id])}>
          <span>{checked && <IconCheck size={16}/>}</span>
        </button>
      </div>;
    })}
    {!picked.includes(move.id) && <button className="text-btn rec-only" onClick={() => {
      haptic(); choose([move.id]);
    }}>Use only this stretch</button>}
  </article>;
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
        <span className="label">{move.focus} · {move.side}{move.repeats && ` · Round ${move.round}`}</span>
        <h2 className="display-md">{move.name}</h2>
        <StretchDemo id={move.id} side={move.side} holding={left < move.seconds * 1000 || !!end} />
        <div className="rec-clock" style={{ "--progress": (left / (move.seconds * 1000)) + "turn" }} role="timer">
          <b>{left ? Math.ceil(left / 1000) + "s" : "Rest"}</b>
        </div>
        <p>{move.cue}</p>
        <p className="muted small">Keep breathing. Stop if you feel pain.</p>
      </div>
    </Screen>
  );
}
