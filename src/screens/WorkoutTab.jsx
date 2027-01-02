// Start a workout. Today's comes first, then the other days of your plan, then your own routines, then everything else.
import { ask } from "../components/Ask.jsx";
import { useMemo, useState } from "react";
import { useStore, startWorkout, saveRoutine, deleteRoutine, newId } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { groupOf } from "../data/groups.js";
import { COLLECTIONS, goalText, toRoutine } from "../data/explore.js";
import { haptic } from "../lib/haptics.js";
import { restFor } from "../lib/rest.js";
import { nextUp, splitDays } from "../data/splits.js";
import { routineMinutes } from "../lib/split.js";
import { betterPlan, keepMyPlan, myStyle, takeBetterPlan } from "../lib/plan.js";
import { exerciseTarget } from "../lib/stats.js";
import Art from "../components/Art.jsx";
import DailyCoach from "../components/DailyCoach.jsx";
import { useCheck } from "../components/CheckIn.jsx";
import { planToday } from "../lib/focus.js";
import { stretches } from "../data/stretches.js";
import SplitPicker, { MiniBody } from "../components/SplitPicker.jsx";
import StylePicker from "../components/StylePicker.jsx";
import { useReorder } from "../components/Reorder.jsx";
import SwapSheet from "../components/SwapSheet.jsx";
import { styleOf } from "../lib/styles.js";
import { moveTo } from "../lib/order.js";
import ExercisePicker from "../components/ExercisePicker.jsx";
import { Screen, WithBar } from "../components/Sheet.jsx";
import Thumb from "../components/Thumb.jsx";
import { HowToSheet } from "../components/HowTo.jsx";
import { IconCheck, IconGrip, IconNext, IconPlus } from "../components/icons.jsx";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function WorkoutTab({ onOpenActive, onReplace }) {
  const { routines, active, customExercises, profile, workouts } = useStore();
  const find = (id) => findExercise(id, customExercises);
  const [page, go] = useState(null); // "timed", "ready" or "plan"
  const [editing, setEditing] = useState(null);
  const [looking, look] = useState(null); // the id of an open routine
  const days = splitDays(profile), upNext = days.length ? days[nextUp(days, workouts, find)].name : null;
  const plan = routines.filter((r) => r.fromSplit), mine = routines.filter((r) => !r.fromSplit), seen = routines.find((r) => r.id === looking);
  const better = useMemo(() => plan.length > 0 && !!betterPlan(), [profile, routines]); // eslint-disable-line react-hooks/exhaustive-deps

  const { check } = useCheck(), resting = useMemo(() => !!profile.coach && !planToday(workouts, profile, check, find, stretches, undefined, routines)?.exercises.length, [workouts, profile, check, routines]); // eslint-disable-line react-hooks/exhaustive-deps

  const begin = (made) => { const r = made?.fromSplit ? myStyle(made) : made; if (active) return onReplace(r); haptic("success"); startWorkout(r); onOpenActive(); };
  const open = (x) => () => { haptic(); go(x); };
  const line = (r) => <li key={r.id} className="plan-line">
    <button onClick={() => { haptic(); look(r.id); }} aria-label={`See ${r.name}`}>
      <MiniBody muscles={[...new Set(r.exercises.map((x) => groupOf(find(x.exId))))]} />
      <span><b>{r.name}</b><small>{plural(r.exercises.length, "exercise")}, {routineMinutes(r.exercises)} min</small></span></button>
    {active && active.routineId === r.id ? <em className="next-tag">Now</em> : r.fromSplit && r.name === upNext && !active && !resting ? <em className="next-tag">Today</em> : <button className="btn panel small" aria-label={`Start ${r.name}`} onClick={() => begin(r)}>Start</button>}
  </li>;

  return (
    <section className="page workout-tab">
      <header className="top"><h1 className="title">Workout</h1></header>

      {/* With a workout going, the strip at the bottom is the way back to it. */}
      <DailyCoach big onOpenActive={onOpenActive} />

      {(plan.length > 0 || profile.coach) && <>
        <header className="part-head"><h2 className="section-title">Your plan</h2>{plan.length > 0 && <button className="text-btn accent" onClick={open("plan")}>Choose plan</button>}</header>
        {better && <section className="plan-news"><Art name="star" color="yellow" size={40} /><b>Better workouts are ready</b>
          <div className="two-btns"><button className="btn panel" onClick={() => { haptic(); keepMyPlan(); }}>Keep mine</button><button className="btn panel" onClick={() => { haptic("success"); takeBetterPlan(); }}>Update</button></div></section>}
        {plan.length > 0 ? <ul className="plan-lines">{plan.map(line)}</ul>
          : <button className="row-btn" onClick={open("plan")}><Art name="calendar" color="violet" size={34} /><span>Choose a plan</span><IconNext size={20} /></button>}
        <button className="row-btn style-row" onClick={open("style")}><Art name="chart" color="green" size={34} /><span>Training style<small>{styleOf(profile).name}</small></span><IconNext size={20} /></button>
      </>}

      {mine.length > 0 && <><h2 className="section-title">Your routines</h2><ul className="plan-lines">{mine.map(line)}</ul></>}

      <h2 className="section-title">Something else</h2>
      <div className="other-ways">
        <button className="row-btn" onClick={open("ready")}><Art name="rack" color="blue" size={34} /><span>Ready-made workouts</span><IconNext size={20} /></button>
        <button className="row-btn" onClick={() => { haptic(); setEditing({ name: "", exercises: [] }); }}><Art name="ruler" color="green" size={34} /><span>Make your own routine</span><IconNext size={20} /></button>
        {!active && <><button className="row-btn" onClick={() => begin(null)}><Art name="dumbbell" color="violet" size={34} /><span>Empty workout</span><IconNext size={20} /></button>
          <button className="row-btn" onClick={open("timed")}><Art name="clock" color="orange" size={34} /><span>Timed workout</span><IconNext size={20} /></button></>}
      </div>

      {/* Any exercise can be timed. */}
      {page === "timed" && <ExercisePicker title="Timed workout" timed onClose={() => go(null)}
        onPick={(ids) => {
          go(null);
          begin({
            name: ids.length === 1 ? find(ids[0]).name : "Timed workout", timed: true,
            exercises: ids.map((exId) => ({ exId, timed: find(exId).kind !== "time", sets: Array.from({ length: find(exId).muscle === "cardio" ? 1 : 3 }, () => ({ type: "normal" })) })),
          });
        }} />}
      {page === "plan" && <SplitPicker onClose={() => go(null)} />}
      {page === "style" && <StylePicker onClose={() => go(null)} />}
      {page === "ready" && <WithBar><Ready find={find} onClose={() => go(null)} onStart={(r) => { go(null); begin(r); }} /></WithBar>}
      {seen && <WithBar><RoutinePage routine={seen} find={find} workouts={workouts} profile={profile} onClose={() => look(null)} onEdit={() => setEditing(seen)}
        onStart={() => { look(null); begin(seen); }} onDelete={async () => { if (await ask({ title: `Delete ${seen.name}?`, body: "Workouts you did with it stay.", yes: "Delete" })) { look(null); deleteRoutine(seen.id); } }} /></WithBar>}
      {editing && <RoutineEditor routine={editing} find={find} profile={profile} onClose={() => setEditing(null)} />}
    </section>
  );
}

// One of your routines: every exercise with its sets, then Start.
function RoutinePage({ routine, find, workouts, profile, onClose, onEdit, onStart, onDelete }) {
  const [how, show] = useState(null);
  return <Screen title={routine.name} className="shelf" onBack={onClose} right={<button className="text-btn" onClick={() => { haptic(); onEdit(); }}>Edit</button>}
    foot={<button className="btn accent wide" onClick={onStart}>Start workout</button>}>
    <p className="plan-size">{plural(routine.exercises.length, "exercise")}, {routineMinutes(routine.exercises)} min</p>
    <ul className="move-rows named">{routine.exercises.map((x, i) => { const e = find(x.exId); return <li key={x.exId + i}><button aria-label={"How to do " + fullName(e)} onClick={() => { haptic(); show(e); }}><Thumb e={e} size={68} /></button>
      <span><b>{fullName(e)}</b><small>{plural(x.sets.length, "set")}, {x.timed ? "timed" : exerciseTarget(e, workouts, profile).text}</small></span></li>; })}</ul>
    <button className="btn panel danger wide delete-routine" onClick={onDelete}>Delete routine</button>
    {how && <HowToSheet e={how} onClose={() => show(null)} />}
  </Screen>;
}

// Workouts that come with Spotter: by place, then one place.
function Ready({ find, onClose, onStart }) {
  const [shelf, open] = useState(null);
  if (shelf) return <Shelf shelf={shelf} find={find} onClose={() => open(null)} onStart={onStart} />;
  return <Screen title="Ready-made workouts" className="shelf" onBack={onClose}><div className="shelves">
    {COLLECTIONS.map((c) => <button key={c.id} className={"shelf-tile tint-" + c.color} onClick={() => { haptic(); open(c); }}><Art name={c.art} color={c.color} size={52} /><b>{c.name}</b></button>)}
  </div></Screen>;
}

// The first few exercises of a routine, as pictures.
const Strip = ({ list, find }) => <span className="move-strip" aria-hidden="true">{list.slice(0, 5).map((x) => <Thumb key={x.exId} e={find(x.exId)} size={60} />)}</span>;

// One place: its workouts, then one workout with every exercise.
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
  const [picking, setPicking] = useState(false), [swapping, swap] = useState(null), [choosing, choose] = useState(null);
  const drag = useReorder(list.length, (from, to) => setList((l) => moveTo(l, from, to)));

  const setCount = (key, n) => setList((l) => l.map((x) => {
    if (x.key !== key) return x;
    const sets = [...x.sets];
    while (sets.length < n) sets.push({ type: "normal" });
    sets.length = Math.max(1, n);
    return { ...x, sets };
  }));
  // The new exercise keeps the place and the sets of the old one.
  const swapFor = (key, exId) => { haptic("success"); swap(null); choose(null); setList((l) => l.map((x) => (x.key === key ? { key, exId, restSec: restFor(find(exId), profile), sets: x.sets, ...(x.timed && find(exId).kind !== "time" ? { timed: true } : {}) } : x))); };
  const at = list.find((x) => x.key === swapping);
  const ok = name.trim() && list.length;
  const save = () => { saveRoutine({ ...(routine.fromSplit ? { fromSplit: routine.fromSplit } : {}), id: routine.id, name: name.trim(), exercises: list.map(({ key, ...x }) => x) }); onClose(); };

  return (
    <Screen title={routine.id ? "Edit routine" : "New routine"} onBack={onClose}
      right={<button className="text-btn accent" disabled={!ok} onClick={save}>Save</button>}>
      <input className="big-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Routine name" aria-label="Routine name" />
      <ul className="routine-edit" ref={drag.list}>
        {list.map((x, i) => { const name = fullName(find(x.exId)); return (
          <li key={x.key} {...drag.row(i)} {...drag.hold(i)}>
            <Thumb e={find(x.exId)} size={64} />
            <b>{name}</b>
            {list.length > 1 && <button {...drag.handle(i, name)}><IconGrip size={24} /></button>}
            <div className="re-keys">
              <span className="stepper">
                <button disabled={x.sets.length < 2} onClick={() => setCount(x.key, x.sets.length - 1)} aria-label="One less set">−</button>
                <b>{plural(x.sets.length, "set")}</b>
                <button onClick={() => setCount(x.key, x.sets.length + 1)} aria-label="One more set">+</button>
              </span>
              <button className="text-btn" onClick={() => { haptic(); swap(x.key); }} aria-label={`Swap ${name}`}>Swap</button>
              <button className="text-btn danger" onClick={() => { haptic(); setList((l) => l.filter((y) => y.key !== x.key)); }} aria-label={`Remove ${name}`}>Remove</button>
            </div>
          </li>); })}
      </ul>
      <button className="btn accent wide" onClick={() => { haptic(); setPicking(true); }}><IconPlus size={20} /> Add exercise</button>
      {at && <SwapSheet ex={at} find={find} taken={list.map((x) => x.exId)} onPick={(id) => swapFor(at.key, id)} onMore={() => { haptic(); choose(at); swap(null); }} onClose={() => swap(null)} />}
      {choosing && <ExercisePicker single title="Swap for" muscle={groupOf(find(choosing.exId))} onClose={() => choose(null)} onPick={(ids) => swapFor(choosing.key, ids[0])} />}
      {picking && <ExercisePicker onClose={() => setPicking(false)} onPick={(ids) => {
        setList((l) => [...l, ...ids.map((exId) => ({ key: newId(), exId, restSec: restFor(find(exId), profile), sets: [{ type: "normal" }, { type: "normal" }, { type: "normal" }] }))]);
        setPicking(false);
      }} />}
    </Screen>
  );
}
