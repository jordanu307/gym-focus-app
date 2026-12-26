import { useEffect, useState } from "react";
import { useStore, getState, startWorkout, saveRoutine, deleteRoutine, newId } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { fmtClock } from "../lib/stats.js";
import { haptic } from "../lib/haptics.js";
import { restFor } from "../lib/rest.js";
import ExercisePicker from "../components/ExercisePicker.jsx";
import Sheet, { Screen } from "../components/Sheet.jsx";
import Thumb from "../components/Thumb.jsx";
import { IconTimer, IconCamera, IconClipboard, IconDots, IconPlus } from "../components/icons.jsx";

export default function WorkoutTab({ onOpenActive, onReplace }) {
  const { routines, active, customExercises, profile } = useStore();
  const find = (id) => findExercise(id, customExercises);
  const [editing, setEditing] = useState(null);
  const [timed, setTimed] = useState(false);
  const [menu, setMenu] = useState(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!active) return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [active]);

  const begin = (r) => { if (active) return onReplace(r); haptic("success"); startWorkout(r); onOpenActive(); };

  return (
    <section className="page">
      <header className="top">
        <h1 className="title">Workout</h1>
      </header>

      {active ? (
        <button className="resume-card" onClick={() => { haptic(); onOpenActive(); }}>
          <span className="rec-dot" aria-hidden="true" />
          <span><b>{active.title}</b><span className="muted small">In progress, {fmtClock(now - active.startedAt)}</span></span>
          <span className="mini-resume">Resume</span>
        </button>
      ) : (
        <>
          <button className="btn wide accent start-session" onClick={() => begin(null)}><IconPlus size={24} /> Start empty workout</button>
          <button className="btn wide panel timed-start" onClick={() => { haptic(); setTimed(true); }}>
            <IconTimer size={21} /> Start timed workout
          </button>
        </>
      )}

      {timed && <ExercisePicker title="Timed workout" timedOnly multi={false} onClose={() => setTimed(false)}
        onPick={([exId]) => {
          const exercise = findExercise(exId, getState().customExercises);
          setTimed(false);
          begin({ name: exercise.name, exercises: [{ exId, sets: [{ type: "normal" }] }] });
        }} />}

      <div className="film-tip">
        <IconCamera size={20} />
        <p>Record a timelapse in any workout.</p>
      </div>

      <div className="routine-heading">
        <h2>Routines</h2>
        <button className="chip" onClick={() => { haptic(); setEditing({ name: "", exercises: [] }); }}><IconClipboard size={18} /> New routine</button>
      </div>
      {!routines.length && <p className="muted small pad">Save a routine to repeat it in one tap.</p>}


      <div className="routines">
        {routines.map((r) => {
          const names = r.exercises.map((x) => fullName(find(x.exId)));
          const sets = r.exercises.reduce((n, x) => n + x.sets.length, 0);
          return (
            <article key={r.id} className="routine">
              <header>
                <h3>{r.name}</h3>
                <button className="round-btn sm ghost" onClick={() => setMenu(r)} aria-label={`Options for ${r.name}`}><IconDots size={20} /></button>
              </header>
              <div className="routine-mid">
                <span className="thumb-stack" aria-hidden="true">
                  {r.exercises.slice(0, 4).map((x, i) => <Thumb key={i} e={find(x.exId)} size={34} />)}
                </span>
                <span className="muted small">{r.exercises.length} exercises, {sets} sets</span>
              </div>
              <p className="routine-names">{names.slice(0, 3).join(", ")}{names.length > 3 ? ` and ${names.length - 3} more` : ""}</p>
              <button className="btn panel wide" onClick={() => begin(r)}>{active ? "Switch routine" : "Start routine"}</button>
            </article>
          );
        })}
      </div>

      {menu && (
        <Sheet title={menu.name} onClose={() => setMenu(null)}>
          <ul className="menu">
            <li><button onClick={() => { setEditing(menu); setMenu(null); }}>Edit routine</button></li>
            <li><button className="danger" onClick={() => { if (confirm(`Delete ${menu.name}?`)) deleteRoutine(menu.id); setMenu(null); }}>Delete routine</button></li>
          </ul>
        </Sheet>
      )}

      {editing && <RoutineEditor routine={editing} find={find} profile={profile} onClose={() => setEditing(null)} />}
    </section>
  );
}

function RoutineEditor({ routine, find, profile, onClose }) {
  const [name, setName] = useState(routine.name);
  const [list, setList] = useState(routine.exercises.map((x) => ({ ...x, key: newId() })));
  const [picking, setPicking] = useState(false);

  const setCount = (key, n) => setList((l) => l.map((x) => {
    if (x.key !== key) return x;
    const sets = [...x.sets];
    while (sets.length < n) sets.push({ type: "normal" });
    sets.length = Math.max(1, n);
    return { ...x, sets };
  }));
  const ok = name.trim() && list.length;
  const save = () => { saveRoutine({ id: routine.id, name: name.trim(), exercises: list.map(({ key, ...x }) => x) }); onClose(); };

  return (
    <Screen title={routine.id ? "Edit routine" : "New routine"} onBack={onClose}
      right={<button className="text-btn accent" disabled={!ok} onClick={save}>Save</button>}>
      <input className="big-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Routine name" aria-label="Routine name" />
      {!list.length && <p className="muted small pad">Add the exercises you do in this routine. You can change sets and weights when you start it.</p>}
      <ul className="routine-edit">
        {list.map((x) => (
          <li key={x.key}>
            <Thumb e={find(x.exId)} size={44} />
            <span className="re-name">{fullName(find(x.exId))}</span>
            <span className="stepper">
              <button onClick={() => setCount(x.key, x.sets.length - 1)} aria-label="One less set">−</button>
              <b>{x.sets.length}</b>
              <button onClick={() => setCount(x.key, x.sets.length + 1)} aria-label="One more set">+</button>
            </span>
            <button className="text-btn danger" onClick={() => setList((l) => l.filter((y) => y.key !== x.key))} aria-label={`Remove ${fullName(find(x.exId))}`}>Remove</button>
          </li>
        ))}
      </ul>
      <button className="btn accent wide" onClick={() => setPicking(true)}><IconPlus size={20} /> Add exercise</button>
      {picking && <ExercisePicker onClose={() => setPicking(false)} onPick={(ids) => {
        setList((l) => [...l, ...ids.map((exId) => ({ key: newId(), exId, restSec: restFor(find(exId), profile), sets: [{ type: "normal" }, { type: "normal" }, { type: "normal" }] }))]);
        setPicking(false);
      }} />}
    </Screen>
  );
}
