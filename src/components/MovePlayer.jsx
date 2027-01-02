// Follow along with stretches or a warm-up. Each step shows the move, counts down, then goes to the next one
// by itself. Pause, back and skip are always there.
import { useEffect, useMemo, useRef, useState } from "react";
import { Screen } from "./Sheet.jsx";
import Art from "./Art.jsx";
import { IconBack, IconNext, IconPause, IconPlay } from "./icons.jsx";
import { haptic, chime } from "../lib/haptics.js";
import { keepAwake } from "../lib/native.js";

export const HowTo = ({ cue }) => <details className="how-drop"><summary>How to do it</summary><p>{cue}</p></details>;

// steps: [{ id, name, seconds, side, both, cue }]. `ready` is the time to get into position, in seconds.
export default function MovePlayer({ steps, verb, ready = 3, demo, end: finish, onClose, onDone, onFinish }) {
  const list = useRef(steps).current, wait = ready * 1000;
  const [at, setAt] = useState({ step: 0, going: false, end: Date.now() + wait, left: wait });
  const { step, going, end, left } = at;
  const move = list[step], total = move ? (going ? move.seconds * 1000 : wait) : 0, paused = !end;
  const go = (n) => setAt({ step: Math.max(0, n), going: false, end: Date.now() + wait, left: wait });
  const next = useRef(); next.current = () => {
    if (!going) { haptic(); return setAt({ step, going: true, end: Date.now() + move.seconds * 1000, left: move.seconds * 1000 }); }
    chime(); haptic("success"); go(step + 1);
  };
  // On a slow phone the old countdown can tick once more after the page moved on. Ignore it, or it skips the move.
  const latest = useRef(end); latest.current = end;
  useEffect(() => {
    if (!end || !move) return;
    const id = setInterval(() => {
      if (latest.current !== end) return;
      const ms = end - Date.now();
      if (ms <= 0) next.current(); else setAt((a) => ({ ...a, left: ms }));
    }, 100);
    return () => clearInterval(id);
  }, [end, move]);
  // Keep the screen on while you follow along.
  useEffect(keepAwake, []);
  const finished = !move;
  useEffect(() => { if (finished) { onFinish?.(); if (!finish) onDone(); } }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps
  const picture = useMemo(() => move && demo(move, paused), [step, paused]); // eslint-disable-line react-hooks/exhaustive-deps

  if (finished && !finish) return null; // nothing to show at the end: straight on to what comes next
  if (finished) return (
    <Screen title="Done" label="All done" className={"recovery rec-end" + (finish.picture ? " play" : "")} onBack={onDone} foot={<button className="btn accent wide" onClick={() => { haptic(); onDone(); }}>{finish.button || "Done"}</button>}>
      {finish.picture || <Art name={finish.art} color={finish.color} size={132} />}
      <h2 className="page-q">{finish.title}</h2>
      <dl className="end-facts">{finish.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </Screen>
  );
  return (
    <Screen title={move.name} className="recovery rec-player" onBack={onClose} dismiss
      head={<div className="step-bar" role="progressbar" aria-label="Routine" aria-valuemin="0" aria-valuemax={list.length} aria-valuenow={step}><i style={{ width: ((step + (going ? 1 - left / total : 0)) / list.length) * 100 + "%" }} /></div>}
      foot={<div className="player-keys">
        <button aria-label="Previous" disabled={!step} onClick={() => { haptic(); go(step - 1); }}><IconBack size={28} /></button>
        <button className="main" aria-label={paused ? "Resume" : "Pause"} onClick={() => { haptic(); setAt({ ...at, end: paused ? Date.now() + left : 0 }); }}>{paused ? <IconPlay size={36} /> : <IconPause size={32} />}</button>
        <button aria-label="Skip" onClick={() => { haptic(); go(step + 1); }}><IconNext size={28} /></button>
      </div>}>
      <div key={step}>{picture}</div>
      <h2 className="page-q">{move.name}</h2>
      {!move.both && <p className="side">{move.side} side</p>}
      <p className={"count" + (going ? " on" : "")} role="timer"><small>{paused ? "Paused" : going ? verb : "Get ready"}</small><b>{Math.ceil(left / 1000)}</b></p>
      <HowTo key={move.id} cue={move.cue} />
    </Screen>
  );
}
