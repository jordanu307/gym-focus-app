// Recovery: tap what's sore, or pick a quick routine, then follow along.
import { useMemo, useState } from "react";
import { useCheck } from "../components/CheckIn.jsx";
import { Screen } from "../components/Sheet.jsx";
import Art from "../components/Art.jsx";
import StretchDemo from "../components/StretchDemo.jsx";
import StretchDone from "../components/StretchDone.jsx";
import BodyMap from "../components/BodyMap.jsx";
import MovePlayer, { HowTo } from "../components/MovePlayer.jsx";
import { IconCheck, IconDown } from "../components/icons.jsx";
import { useStore, updateProfile, getState } from "../lib/store.js";
import { haptic } from "../lib/haptics.js";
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
  const { workouts, customExercises } = useStore();
  const { check: { sore }, update } = useCheck();
  const recent = useMemo(() => Object.keys(recentAreas(workouts, (id) => findExercise(id, customExercises), stretches)), [workouts, customExercises]);
  const on = (g) => g.areas.some((a) => sore.includes(a));
  const toggle = (g) => { haptic(); update({ sore: on(g) ? sore.filter((a) => !g.areas.includes(a)) : [...sore, ...g.areas] }); };
  return <>
    <div className="map-head"><h2 className="page-q">Where are you sore?</h2>
      <ul className="map-key" aria-label="What the colors mean"><li className="is-sore">Sore</li><li className="is-recent">Trained</li></ul></div>
    <BodyMap selected={sore} recent={recent} toggle={(area) => toggle(GROUPS.find((g) => g.areas.includes(area)))} />
    <div className="area-tiles" role="group" aria-label="Sore areas">
      {GROUPS.map((g) => <button key={g.id} aria-pressed={on(g)} onClick={() => toggle(g)}>{g.label}</button>)}
    </div>
  </>;
}

function Recovery() {
  const { workouts, customExercises } = useStore();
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
    <section className={"page recovery" + (groups.length ? " picking" : "")}>
      <header className="top"><h1 className="title">Recovery</h1>
        {sore.length > 0 && <button className="text-btn accent" onClick={() => { haptic(); update({ sore: [] }); }}>Clear</button>}
      </header>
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
  if (playing) return <MovePlayer steps={buildRoutine(list)} verb="Hold" onClose={() => play(false)} onDone={onClose}
    demo={(move, paused) => <StretchDemo id={move.id} side={move.side} once paused={paused} />}
    onFinish={() => { const day = new Date().toDateString(), days = getState().profile.stretchDays || []; if (!days.includes(day)) updateProfile({ stretchDays: [...days, day] }); }}
    end={{ title: "Nice stretching", picture: <StretchDone ids={list} />, facts: [["Time", fmtClock(routineSeconds(list) * 1000)], ["Stretches", list.length]] }} />;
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
