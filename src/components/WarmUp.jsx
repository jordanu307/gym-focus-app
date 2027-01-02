// The warm-up before a workout: what it is, one move on the 3D figure, and the follow-along player.
import { useState } from "react";
import Art from "./Art.jsx";
import Sheet, { Screen } from "./Sheet.jsx";
import Form3D from "./Form3D.jsx";
import Thumb from "./Thumb.jsx";
import MovePlayer from "./MovePlayer.jsx";
import { IconNext } from "./icons.jsx";
import { WARMUPS, warmUpRig, warmUpSeconds, warmUpSteps } from "../data/warmups.js";
import { haptic } from "../lib/haptics.js";
import { usePhoneBar } from "../lib/phoneBar.js";

export const warmUpMinutes = (ids) => `${Math.max(1, Math.round(warmUpSeconds(ids) / 60))} min`;

export function WarmUpPlayer({ ids, onClose, onDone }) {
  return <MovePlayer steps={warmUpSteps(ids)} verb="Go" onClose={onClose} onDone={onDone}
    demo={(move, paused) => { const rig = warmUpRig(move.id, move.side); return <Form3D key={rig.id} rig={rig} bare paused={paused} fallback={<div className="stretch-placeholder" />} />; }} />;
}

// The first thing you see when a workout opens: the moves, one of them big, then do the warm-up or skip it. Either way it's gone afterwards.
export function WarmUpFirst({ ids, onStart, onSkip, onBack }) {
  const [id, show] = useState(ids[0]), rig = warmUpRig(id, "Left");
  usePhoneBar("--stage", ".warm-first");
  return <Screen title="" label="Warm-up" className="recovery warm-first" onBack={onBack} foot={<div className="warm-keys">
    <button className="btn panel" onClick={() => { haptic(); onSkip(); }}>Skip</button>
    <button className="btn accent" onClick={() => { haptic("success"); onStart(); }}>Start warm-up</button></div>}>
    <div className="warm-stage"><Form3D key={rig.id} rig={rig} bare fallback={<div className="stretch-placeholder" />} /></div>
    <div className="warm-sheet">
      <header><Art name="flame" color="orange" size={34} /><h2>Warm-up</h2><span>{warmUpMinutes(ids)}</span></header>
      <div className="warm-moves" role="group" aria-label="Moves">{ids.map((x) => <button key={x} aria-pressed={x === id} onClick={() => { haptic(); show(x); }}>
        <Thumb e={WARMUPS[x]} size={72} /><b>{WARMUPS[x].name}</b></button>)}</div>
    </div>
  </Screen>;
}

// On the plan page: the moves, each opening a preview.
export function WarmUpList({ ids }) {
  const [open, show] = useState(null);
  const move = open && WARMUPS[open], rig = open && warmUpRig(open, "Left");
  return <section className="warm-box">
    <header><Art name="flame" color="orange" size={34} /><h3>Warm-up</h3><span>{warmUpMinutes(ids)}</span></header>
    <ul>{ids.map((id) => <li key={id}><button onClick={() => { haptic(); show(id); }}><b>{WARMUPS[id].name}</b><span>{WARMUPS[id].seconds} sec{WARMUPS[id].both ? "" : " each side"}</span><IconNext size={18} /></button></li>)}</ul>
    {move && <Sheet title={move.name} onClose={() => show(null)}><Form3D key={rig.id} rig={rig} fallback={<div className="stretch-placeholder" />} /><p className="warm-cue">{move.cue}</p></Sheet>}
  </section>;
}
