// The warm-up before a workout: what it is, one move on the 3D figure, and the follow-along player.
import { useState } from "react";
import Art from "./Art.jsx";
import Sheet from "./Sheet.jsx";
import Form3D from "./Form3D.jsx";
import MovePlayer from "./MovePlayer.jsx";
import { IconNext } from "./icons.jsx";
import { WARMUPS, warmUpRig, warmUpSeconds, warmUpSteps } from "../data/warmups.js";
import { fmtClock } from "../lib/stats.js";
import { haptic } from "../lib/haptics.js";

export const warmUpMinutes = (ids) => `${Math.max(1, Math.round(warmUpSeconds(ids) / 60))} min`;

export function WarmUpPlayer({ ids, onClose, onDone }) {
  return <MovePlayer steps={warmUpSteps(ids)} verb="Go" ready={4} onClose={onClose} onDone={onDone}
    demo={(move, paused) => { const rig = warmUpRig(move.id, move.side); return <Form3D key={rig.id} rig={rig} bare paused={paused} fallback={<div className="stretch-placeholder" />} />; }}
    end={{ title: "You’re warm", art: "flame", color: "orange", button: "Start lifting", facts: [["Time", fmtClock(warmUpSeconds(ids) * 1000)], ["Moves", ids.length]] }} />;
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
