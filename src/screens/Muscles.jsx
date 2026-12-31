// Your muscles, ranked by how strong they are for your size (Strength) or by how your training was
// shared out (Training). See lib/strength.js for how the score works.
import { useMemo, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import MuscleMap from "../components/MuscleMap.jsx";
import Split from "../components/Split.jsx";
import Art from "../components/Art.jsx";
import Thumb from "../components/Thumb.jsx";
import EditProfile from "../components/EditProfile.jsx";
import { MuscleBalance } from "../components/Charts.jsx";
import { ScoreRing } from "../components/Grade.jsx";
import { IconDown } from "../components/icons.jsx";
import { useStore } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { rangeStart, setKind } from "../lib/stats.js";
import { PROVEN, strengthScores } from "../lib/strength.js";
import { trainedMuscles } from "../lib/muscles.js";
import { haptic } from "../lib/haptics.js";
import { setText } from "./WorkoutDetail.jsx";

export default function Muscles({ onBack, nav }) {
  const { workouts, customExercises, profile } = useStore();
  const find = (id) => findExercise(id, customExercises);
  const [view, show] = useState("Strength");
  return (
    <Screen title="Muscles" className="muscles-page" onBack={onBack}>
      <div className="icon-tabs" role="tablist">{["Strength", "Training"].map((v) =>
        <button key={v} role="tab" aria-selected={view === v} className={view === v ? "on" : ""} onClick={() => { haptic(); show(v); }}>{v}</button>)}</div>
      {view === "Strength" ? <Strength {...{ workouts, find, profile, nav }} /> : <Training {...{ workouts, find }} />}
    </Screen>
  );
}

function Strength({ workouts, find, profile, nav }) {
  const s = useMemo(() => strengthScores(workouts, find, profile), [workouts, profile]); // eslint-disable-line react-hooks/exhaustive-deps
  const [open, setOpen] = useState(null);
  const [editing, edit] = useState(false);
  const ask = s.needsWeight && <button className="tile ask-weight" onClick={() => edit(true)}><Art name="scale" color="teal" size={42} /><span><b>Add your weight</b><small>Strength is scored for your size</small></span></button>;
  return <>
    {editing && <EditProfile onClose={() => edit(false)} at="private" />}
    {s.muscles.length > 0 && <div className="strength-top"><ScoreRing score={s.overall} size={112} /><div><h2>{s.level}</h2><p>{s.overall < 100 ? `${100 - s.overall} points to 100` : "You made it to 100"}</p></div></div>}
    {ask}
    {!s.muscles.length && !s.needsWeight && <p className="muted pad">Log a workout to see your strength.</p>}
    {s.muscles.length > 0 && <>
      <MuscleMap regions={s.regions} max={100} label={"Strongest: " + s.muscles.map((m) => m.name).join(", ")} />
      <ol className="ranked">
        {s.muscles.map((m) => { const e = find(m.exId), isOpen = open === m.id; return (
          <li key={m.id}>
            <button aria-expanded={isOpen} onClick={() => { haptic(); setOpen(isOpen ? null : m.id); }}>
              <span className="ranked-name"><b>{m.name}</b><small>{m.level}</small></span>
              <i aria-hidden="true"><i className={"bg-" + m.id} style={{ width: m.score + "%" }} /></i>
              <strong>{m.score}</strong><IconDown size={20} />
            </button>
            {isOpen && m.days < PROVEN && <div className="proof"><span>Days trained</span><i aria-hidden="true"><i style={{ width: 100 * m.days / PROVEN + "%" }} /></i><b>{m.days} of {PROVEN}</b></div>}
            {isOpen && <button className="best-lift" onClick={() => nav.exercise(m.exId)}><Thumb e={e} size={44} /><span>Best lift<b>{fullName(e)}</b></span><strong>{setText(m.set, setKind(m.set, e), m.unit)}</strong></button>}
          </li>); })}
      </ol>
      {s.missing.length > 0 && <p className="muted missing">{s.missing.join(", ")}: 0 until you train {s.missing.length > 1 ? "them" : "it"}</p>}
    </>}
  </>;
}

const RANGES = [["week", "Week", "Last 7 days"], ["month", "Month", "Last month"], ["half", "6 mo", "Last 6 months"], ["year", "Year", "Last year"]];

function Training({ workouts, find }) {
  const [range, setRange] = useState("month");
  const [view, show] = useState("Body");
  const { groups, regions } = useMemo(() => {
    const now = Date.now(), from = rangeStart(range, now);
    return trainedMuscles(workouts.filter((w) => w.startedAt >= from && w.startedAt <= now), find);
  }, [workouts, range]); // eslint-disable-line react-hooks/exhaustive-deps
  const lifted = groups.filter((g) => g.id !== "cardio");
  return <>
    <div className="range-pick" role="group" aria-label="Time range">{RANGES.map(([id, label, description]) =>
      <button key={id} aria-label={description} aria-pressed={range === id} onClick={() => { haptic(); setRange(id); }}>{label}</button>)}</div>
    {lifted.length ? <>
      <div className="band-head"><h2>Muscle split</h2><div className="mini-seg" role="group" aria-label="Muscle view">{["Body", "Chart"].map((v) =>
        <button key={v} aria-pressed={view === v} onClick={() => show(v)}>{v}</button>)}</div></div>
      <div className="muscle-view" key={range}>{view === "Body" ? <MuscleMap regions={regions} label={"Trained: " + lifted.map((g) => g.name).join(", ")} /> : <MuscleBalance groups={groups} />}</div>
      <Split groups={lifted} />
    </> : <p className="muted pad">Nothing logged in this time.</p>}
  </>;
}
