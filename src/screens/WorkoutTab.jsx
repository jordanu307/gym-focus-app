// Start a workout: empty, timed, one of your routines, or a ready-made one from Explore.
import { ask } from "../components/Ask.jsx";
import { useEffect, useState } from "react";
import { useStore, startWorkout, saveRoutine, deleteRoutine, newId } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { COLLECTIONS, goalText, toRoutine } from "../data/explore.js";
import { fmtClock, leftOpen } from "../lib/stats.js";
import { haptic } from "../lib/haptics.js";
import { restFor } from "../lib/rest.js";
import { nextUp, splitDays, splitName } from "../data/splits.js";
import { routineMinutes } from "../lib/split.js";
import Art from "../components/Art.jsx";
import SplitPicker, { MiniBody } from "../components/SplitPicker.jsx";
import ExercisePicker from "../components/ExercisePicker.jsx";
import Sheet, { Screen } from "../components/Sheet.jsx";
import Thumb from "../components/Thumb.jsx";
import { HowToSheet } from "../components/HowTo.jsx";
import { IconCheck, IconDots, IconNext, IconPlus } from "../components/icons.jsx";

export default function WorkoutTab({ onOpenActive, onReplace }) {
  const { routines, active, customExercises, profile, workouts } = useStore();
  const find = (id) => findExercise(id, customExercises);
  const [view, setView] = useState("mine");
  const [editing, setEditing] = useState(null);
  const [timed, setTimed] = useState(false);
  const [menu, setMenu] = useState(null);
  const [shelf, openShelf] = useState(null);
  const [splitting, chooseSplit] = useState(false);
  const days = splitDays(profile), upNext = days.length ? days[nextUp(days, workouts, find)].name : null;
  const week = profile.coach && !days.length; // they answered the questions but have no routines yet
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!active) return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [active]);

  const begin = (r) => { if (active) return onReplace(r); haptic("success"); startWorkout(r); onOpenActive(); };

  return (
    <section className="page workout-tab">
      <header className="top"><h1 className="title">Workout</h1></header>

      {active ? (
        <button className="resume-card" onClick={() => { haptic(); onOpenActive(); }}>
          <span className="rec-dot" aria-hidden="true" />
          <span><b>{active.title}</b><small>{leftOpen(active, now) ? "Not finished" : fmtClock(now - active.startedAt)}</small></span>
          <span className="mini-resume">Resume</span>
        </button>
      ) : (
        <div className="tiles start-btns">
          <button className="tile" onClick={() => begin(null)}><Art name="dumbbell" color="violet" size={40} />Empty workout</button>
          <button className="tile" onClick={() => { haptic(); setTimed(true); }}><Art name="clock" color="orange" size={40} />Timed workout</button>
        </div>
      )}

      {/* Any exercise can be timed. */}
      {timed && <ExercisePicker title="Timed workout" timed onClose={() => setTimed(false)}
        onPick={(ids) => {
          setTimed(false);
          begin({
            name: ids.length === 1 ? find(ids[0]).name : "Timed workout", timed: true,
            exercises: ids.map((exId) => ({ exId, timed: find(exId).kind !== "time", sets: Array.from({ length: find(exId).muscle === "cardio" ? 1 : 3 }, () => ({ type: "normal" })) })),
          });
        }} />}

      <div className="icon-tabs" role="tablist">
        {[["mine", "My routines"], ["explore", "Explore"]].map(([id, label]) =>
          <button key={id} role="tab" aria-selected={view === id} className={view === id ? "on" : ""} onClick={() => { haptic(); setView(id); }}>{label}</button>)}
      </div>

      {view === "explore" ? <div className="shelves">
        {COLLECTIONS.map((c) => <button key={c.id} className={"shelf-tile tint-" + c.color} onClick={() => { haptic(); openShelf(c); }}>
          <Art name={c.art} color={c.color} size={52} /><b>{c.name}</b></button>)}
      </div> : <>
        <button className="split-card" onClick={() => { haptic(); chooseSplit(true); }}>
          {days.length ? <MiniBody muscles={[...new Set(days.flatMap((d) => d.muscles))]} /> : <Art name="calendar" color="violet" size={44} />}
          <span><b>{days.length ? splitName(profile) : week ? "Make my week" : "Choose your split"}</b><small>{days.length ? `${days.length} ${days.length === 1 ? "day" : "days"}` : week ? `A routine for each of your ${profile.weekGoal} days` : "Get a routine for each day"}</small></span><IconNext size={22} /></button>
        <div className="routines">
          {routines.map((r) => (
            <article key={r.id} className="routine">
              <header>
                <div><h3>{r.name}{r.fromSplit && r.name === upNext && <em className="next-tag">Up next</em>}</h3>
                  <small>{r.exercises.length} {r.exercises.length === 1 ? "exercise" : "exercises"}, {routineMinutes(r.exercises)} min</small></div>
                <button className={"btn small " + (r.fromSplit && r.name === upNext ? "accent" : "panel")} aria-label={`${active ? "Switch to" : "Start"} ${r.name}`} onClick={() => begin(r)}>{active ? "Switch" : "Start"}</button>
                <button className="round-btn" onClick={() => setMenu(r)} aria-label={`Options for ${r.name}`}><IconDots size={24} /></button>
              </header>
              <Strip list={r.exercises} find={find} />
              <p>{r.exercises.map((x) => find(x.exId).name).join(", ")}</p>
            </article>
          ))}
        </div>
        {!routines.length && <p className="muted routines-empty">Build your own, or pick one from Explore.</p>}
        <button className="btn panel wide new-routine" onClick={() => { haptic(); setEditing({ name: "", exercises: [] }); }}><IconPlus size={22} /> New routine</button>
      </>}

      {menu && (
        <Sheet title={menu.name} onClose={() => setMenu(null)}>
          <ul className="menu">
            <li><button onClick={() => { setEditing(menu); setMenu(null); }}>Edit routine</button></li>
            <li><button className="danger" onClick={async () => { const { id, name } = menu; setMenu(null); if (await ask({ title: `Delete ${name}?`, body: "Workouts you did with it stay.", yes: "Delete" })) deleteRoutine(id); }}>Delete routine</button></li>
          </ul>
        </Sheet>
      )}

      {splitting && <SplitPicker onClose={() => chooseSplit(false)} />}
      {shelf && <Shelf shelf={shelf} find={find} onClose={() => openShelf(null)} onStart={(r) => { openShelf(null); begin(r); }} />}
      {editing && <RoutineEditor routine={editing} find={find} profile={profile} onClose={() => setEditing(null)} />}
    </section>
  );
}

// The first few exercises of a routine, as pictures.
const Strip = ({ list, find }) => <span className="move-strip" aria-hidden="true">{list.slice(0, 5).map((x) => <Thumb key={x.exId} e={find(x.exId)} size={60} />)}</span>;

// One Explore collection: its routines, then one routine with every exercise.
function Shelf({ shelf, find, onClose, onStart }) {
  const [routine, open] = useState(null), [how, show] = useState(null);
  const saved = useStore((s) => s.routines);
  if (!routine) return (
    <Screen title={shelf.name} className="shelf" onBack={onClose}>
      <div className="shelf-list">{shelf.routines.map((r) => <button key={r.id} className="explore-row" onClick={() => { haptic(); open(r); }}>
        <span><b>{r.name}</b><small>{r.minutes} min</small></span><Strip list={r.exercises} find={find} /></button>)}</div>
    </Screen>
  );
  const mine = toRoutine(routine), has = saved.some((r) => r.name === mine.name);
  return (
    <Screen title={routine.name} className="shelf" onBack={() => open(null)} foot={<div className="foot-row">
      <button className="btn panel" disabled={has} onClick={() => { haptic("success"); saveRoutine(mine); }}>{has ? <><IconCheck size={20} /> Saved</> : "Save"}</button>
      <button className="btn accent" onClick={() => onStart(mine)}>Start</button></div>}>
      <dl className="facts-row"><div><dt>Time</dt><dd>{routine.minutes} min</dd></div><div><dt>Level</dt><dd>{routine.level}</dd></div><div><dt>Exercises</dt><dd>{routine.exercises.length}</dd></div></dl>
      <ul className="move-rows">{routine.exercises.map((x) => <li key={x.exId}><button aria-label={"How to do " + fullName(find(x.exId))} onClick={() => { haptic(); show(find(x.exId)); }}><Thumb e={find(x.exId)} size={68} /></button><b>{fullName(find(x.exId))}</b><span>{goalText(x)}</span></li>)}</ul>
      {how && <HowToSheet e={how} onClose={() => show(null)} />}
    </Screen>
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
  const save = () => { saveRoutine({ ...(routine.fromSplit ? { fromSplit: routine.fromSplit } : {}), id: routine.id, name: name.trim(), exercises: list.map(({ key, ...x }) => x) }); onClose(); };

  return (
    <Screen title={routine.id ? "Edit routine" : "New routine"} onBack={onClose}
      right={<button className="text-btn accent" disabled={!ok} onClick={save}>Save</button>}>
      <input className="big-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Routine name" aria-label="Routine name" />
      <ul className="routine-edit">
        {list.map((x) => (
          <li key={x.key}>
            <Thumb e={find(x.exId)} size={60} />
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
