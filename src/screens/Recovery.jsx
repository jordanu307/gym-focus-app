// Recovery: tap what's sore, or pick a quick routine, then follow along.
import { useEffect, useMemo, useRef, useState } from "react";
import { useCheck } from "../components/CheckIn.jsx";
import { Screen } from "../components/Sheet.jsx";
import Art from "../components/Art.jsx";
import StretchDemo from "../components/StretchDemo.jsx";
import BodyMap from "../components/BodyMap.jsx";
import { IconBack, IconNext, IconCheck, IconPause, IconPlay, IconDown } from "../components/icons.jsx";
import { useStore, updateProfile, getState } from "../lib/store.js";
import { haptic, chime } from "../lib/haptics.js";
import { findExercise } from "../data/exercises.js";
import { GROUPS, RECOVERY_ROUTINES, stretches, groupsFor, defaultPicks, buildRoutine, routineSeconds, library } from "../data/stretches.js";
import { recentAreas, fmtClock } from "../lib/stats.js";

const ART = { upper: "dumbbell", lower: "bolt", desk: "clock", full: "stretch" };

export default function RecoveryTab() {
  const { day } = useCheck();
  return <Recovery key={day} />;
}

// Tap a group to mark every sore spot in it, or clear them all. Shared with the workout check-in.
export function SorePicker() {
  const { check: { sore }, update } = useCheck();
  const on = (g) => g.areas.some((a) => sore.includes(a));
  const toggle = (g) => { haptic(); update({ sore: on(g) ? sore.filter((a) => !g.areas.includes(a)) : [...sore, ...g.areas] }); };
  return <>
    <BodyMap selected={sore} toggle={(area) => toggle(GROUPS.find((g) => g.areas.includes(area)))} />
    <div className="area-tiles" role="group" aria-label="Sore areas">
      {GROUPS.map((g) => <button key={g.id} aria-pressed={on(g)} onClick={() => toggle(g)}>{g.label}</button>)}
    </div>
  </>;
}

function Recovery() {
  const { workouts, customExercises, active } = useStore();
  const { check: { sore }, update } = useCheck();
  const [routine, open] = useState(null);
  const recent = useMemo(() => recentAreas(workouts, (id) => findExercise(id, customExercises), stretches), [workouts, customExercises]);
  const targets = (group) => group.areas.map((a) => recent[a]?.target).filter(Boolean);
  const groups = groupsFor(sore);

  // "After Push day": the areas from your last three days of training, one stretch each.
  const last = workouts[0], trained = groupsFor(Object.keys(recent));
  const quick = [
    ...(last && trained.length ? [{ id: "last", name: `After ${last.title}`, color: "pink", art: "heart", ids: trained.map((g) => defaultPicks(g, targets(g))[0]).slice(0, 6) }] : []),
    ...RECOVERY_ROUTINES.map((r) => ({ ...r, art: ART[r.id] })),
  ];

  return (
    <section className={"page recovery" + (groups.length ? " picking" : "") + (active ? " has-session" : "")}>
      <header className="top"><h1 className="title">Recovery</h1>
        {sore.length > 0 && <button className="text-btn accent" onClick={() => { haptic(); update({ sore: [] }); }}>Clear</button>}
      </header>
      <h2 className="page-q">Where are you sore?</h2>
      <SorePicker />
      <h2 className="section-title">Quick stretches</h2>
      <div className="quick-rows">
        {quick.map((r) => <button key={r.id} className={"quick-row tint-" + r.color} onClick={() => { haptic(); open({ title: r.name, ids: r.ids, on: r.ids }); }}>
          <span><Art name={r.art} color={r.color} size={34} /></span><b>{r.name}</b><small>{clock(r.ids)}</small>
        </button>)}
      </div>
      {groups.length > 0 && <div className="rec-go"><button className="btn wide accent" onClick={() => {
        haptic();
        open({ title: "Your stretches", ids: groups.flatMap((g) => g.moves.map((m) => m.id)), on: groups.flatMap((g) => defaultPicks(g, targets(g))) });
      }}>Show my stretches</button></div>}
      {routine && <Routine {...routine} onClose={() => open(null)} />}
    </section>
  );
}

const clock = (ids) => `${Math.max(1, Math.round(routineSeconds(ids) / 60))} min`;
const holdText = (m) => (m.repeats ? `${m.repeats} times, ` : "") + `${m.seconds} sec` + (m.both ? "" : " each side");

function Routine({ title, ids, on, onClose }) {
  const [picked, pick] = useState(on);
  const [shown, show] = useState(on[0]);
  const [playing, play] = useState(false);
  const list = ids.filter((id) => picked.includes(id));
  const groups = [...new Set(ids.map((id) => library[id].group))].map((id) => GROUPS.find((g) => g.id === id));
  if (playing) return <StretchPlayer ids={list} onClose={() => play(false)} onDone={onClose} />;
  return (
    <Screen title={title} className="recovery routine-page" onBack={onClose}
      foot={<div className="foot-row"><span><b>{fmtClock(routineSeconds(list) * 1000)}</b><small>{list.length} {list.length === 1 ? "stretch" : "stretches"}</small></span>
        <button className="btn accent" disabled={!list.length} onClick={() => { haptic(); play(true); }}>Start</button></div>}>
      {groups.map((g) => <section key={g.id}>
        <h2 className="list-title">{g.label}</h2>
        {ids.filter((id) => library[id].group === g.id).map((id) => {
          const m = library[id], checked = picked.includes(id), isOpen = shown === id;
          return <article key={id} className={"move" + (isOpen ? " open" : "")}>
            <div className="move-head">
              <button className="move-check" role="checkbox" aria-checked={checked} aria-label={"Include " + m.name}
                onClick={() => { haptic(); pick(checked ? picked.filter((x) => x !== id) : [...picked, id]); }}><i>{checked && <IconCheck size={18} />}</i></button>
              <button className="move-name" aria-expanded={isOpen} onClick={() => { haptic(); show(isOpen ? null : id); }}>
                <span><b>{m.name}</b><small>{holdText(m)}</small></span><IconDown size={22} /></button>
            </div>
            {isOpen && <div className="move-body"><StretchDemo id={id} /><HowTo cue={m.cue} /></div>}
          </article>;
        })}
      </section>)}
    </Screen>
  );
}

const HowTo = ({ cue }) => <details className="how-drop"><summary>How to do it</summary><p>{cue}</p></details>;

const READY = 5000; // time to get into the stretch, while the figure shows you

function StretchPlayer({ ids, onClose, onDone }) {
  const steps = useMemo(() => buildRoutine(ids), [ids]);
  const [at, setAt] = useState({ step: 0, holding: false, end: Date.now() + READY, left: READY });
  const { step, holding, end, left } = at;
  const move = steps[step], total = move ? (holding ? move.seconds * 1000 : READY) : 0;
  const go = (n) => setAt({ step: Math.max(0, n), holding: false, end: Date.now() + READY, left: READY });
  const next = useRef(); next.current = () => {
    if (!holding) { haptic(); return setAt({ step, holding: true, end: Date.now() + move.seconds * 1000, left: move.seconds * 1000 }); }
    chime(); haptic("success"); go(step + 1);
  };
  useEffect(() => {
    if (!end || !move) return;
    const id = setInterval(() => {
      const ms = end - Date.now();
      if (ms <= 0) next.current(); else setAt((a) => ({ ...a, left: ms }));
    }, 100);
    return () => clearInterval(id);
  }, [end, move]);
  // Keep the screen on while you hold still.
  useEffect(() => {
    let lock;
    navigator.wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => {});
    return () => { lock?.release().catch(() => {}); };
  }, []);
  const finished = !move;
  useEffect(() => { if (finished) { const day = new Date().toDateString(), days = getState().profile.stretchDays || []; if (!days.includes(day)) updateProfile({ stretchDays: [...days, day] }); } }, [finished]);

  if (finished) return (
    <Screen title="Done" label="Stretching done" className="recovery rec-end" onBack={onDone} foot={<button className="btn accent wide" onClick={() => { haptic(); onDone(); }}>Done</button>}>
      <Art name="stretch" color="violet" size={132} />
      <h2 className="page-q">Nice stretching</h2>
      <dl className="end-facts"><div><dt>Time</dt><dd>{fmtClock(routineSeconds(ids) * 1000)}</dd></div><div><dt>Stretches</dt><dd>{ids.length}</dd></div></dl>
    </Screen>
  );
  const paused = !end;
  return (
    <Screen title={move.name} className="recovery rec-player" onBack={onClose} dismiss
      head={<div className="step-bar" role="progressbar" aria-label="Routine" aria-valuemin="0" aria-valuemax={steps.length} aria-valuenow={step}><i style={{ width: ((step + (holding ? 1 - left / total : 0)) / steps.length) * 100 + "%" }} /></div>}
      foot={<div className="player-keys">
        <button aria-label="Previous" disabled={!step} onClick={() => { haptic(); go(step - 1); }}><IconBack size={28} /></button>
        <button className="main" aria-label={paused ? "Resume" : "Pause"} onClick={() => { haptic(); setAt({ ...at, end: paused ? Date.now() + left : 0 }); }}>{paused ? <IconPlay size={36} /> : <IconPause size={32} />}</button>
        <button aria-label="Skip" onClick={() => { haptic(); go(step + 1); }}><IconNext size={28} /></button>
      </div>}>
      <StretchDemo key={step} id={move.id} side={move.side} once paused={paused} />
      <h2 className="page-q">{move.name}</h2>
      {!move.both && <p className="side">{move.side} side</p>}
      <p className={"count" + (holding ? " on" : "")} role="timer"><small>{paused ? "Paused" : holding ? "Hold" : "Get ready"}</small><b>{Math.ceil(left / 1000)}</b></p>
      <HowTo key={move.id} cue={move.cue} />
    </Screen>
  );
}
