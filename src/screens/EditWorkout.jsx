// Fix a workout you already finished: name, day, length, notes, and every set. Nothing changes until you tap Save.
import { useState } from "react";
import { ask } from "../components/Ask.jsx";
import Sheet, { Screen } from "../components/Sheet.jsx";
import DecimalField from "../components/DecimalField.jsx";
import TimedFields from "../components/TimedFields.jsx";
import SetType, { TYPE_LABEL, TYPE_NAME } from "../components/SetType.jsx";
import ExercisePicker from "../components/ExercisePicker.jsx";
import Thumb from "../components/Thumb.jsx";
import { useStore, newExercise, newId, updateWorkout } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { finishEdit, startEdit } from "../lib/editworkout.js";
import { maxReps, maxWeight } from "../lib/limits.js";
import { timedOnly } from "../lib/stats.js";
import { weightStart, weightStep } from "../lib/quicklog.js";
import { haptic } from "../lib/haptics.js";
import OrderSheet, { useReorder } from "../components/Reorder.jsx";
import { moveTo } from "../lib/order.js";
import { IconClose, IconDotsV, IconGrip, IconPlus } from "../components/icons.jsx";

const pad = (n) => String(n).padStart(2, "0");
const forInput = (at) => { const d = new Date(at); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

export default function EditWorkout({ id, onBack }) {
  const { workouts, customExercises } = useStore(), w = workouts.find((x) => x.id === id);
  const [d, set] = useState(() => w && startEdit(w)), [first] = useState(() => JSON.stringify(d));
  const [picking, pick] = useState(false), [menu, openMenu] = useState(null), [typing, pickType] = useState(null), [err, say] = useState(""), [ordering, order] = useState(false);
  const move = (from, to) => { say(""); set((o) => ({ ...o, exercises: moveTo(o.exercises, from, to) })); }, drag = useReorder(d?.exercises.length || 0, move);
  if (!w || !d) return <Screen title="Edit workout" onBack={onBack}><p className="muted pad">This workout was deleted.</p></Screen>;
  const find = (exId) => findExercise(exId, customExercises), info = (x) => (x.timed || x.sets.some((s) => s.seconds > 0) ? { ...find(x.exId), kind: "time" } : find(x.exId));
  const put = (patch) => { say(""); set((o) => ({ ...o, ...patch })); };
  const change = (key, fn) => { say(""); set((o) => ({ ...o, exercises: o.exercises.map((x) => (x.key === key ? fn(x) : x)) })); };
  const changeSet = (key, setKey, patch) => change(key, (x) => ({ ...x, sets: x.sets.map((s) => (s.key === setKey ? { ...s, ...patch } : s)) }));
  const removeSet = (key, setKey) => change(key, (x) => ({ ...x, sets: x.sets.filter((s) => s.key !== setKey) }));
  const back = async () => { if (JSON.stringify(d) === first || await ask({ title: "Leave without saving?", body: "Your changes will be gone.", yes: "Leave", no: "Keep editing" })) onBack(); };
  const save = () => {
    const r = finishEdit(w, d, info);
    if (r.error) { haptic(); return say(r.error); }
    updateWorkout(w.id, r.workout); haptic("success"); onBack();
  };
  const at = d.exercises.find((x) => x.key === menu), typed = typing && d.exercises.find((x) => x.key === typing.key)?.sets.find((s) => s.key === typing.set);

  return <Screen title="Edit workout" className="edit-page" onBack={back} foot={<>{err && <p className="err-text" role="alert">{err}</p>}<button className="btn accent wide" onClick={save}>Save changes</button></>}>
    <div className="lines">
      <label className="line"><span>Name</span><input value={d.title} maxLength={80} onChange={(e) => put({ title: e.target.value })} /></label>
      <label className="line"><span>Started</span><input type="datetime-local" value={forInput(d.startedAt)} max={forInput(Date.now())} onChange={(e) => { const t = new Date(e.target.value).getTime(); if (t) put({ startedAt: t }); }} /></label>
      {!timedOnly(w) && <label className="line"><span>Minutes</span><DecimalField whole value={d.minutes} max={720} change={(minutes) => put({ minutes })} pad={{ name: "minutes", step: 5 }} /></label>}
      <label className="line tall"><span>Notes</span><textarea rows={2} value={d.notes} maxLength={1000} placeholder="How it went" onChange={(e) => put({ notes: e.target.value })} /></label>
    </div>

    <div className={"ex-list" + (drag.held === null ? "" : " folded")} ref={drag.list}>{d.exercises.map((x, i) => { const e = info(x), row = drag.row(i), many = d.exercises.length > 1; let n = 0; const extra = e.muscle === "cardio" || x.sets.some((s) => s.miles > 0) ? "miles" : e.kind === "time" && x.sets.some((s) => s.weight > 0) ? "weight" : null; return (
      <article ref={row.ref} className={"ex-card " + row.className} key={x.key}>
        <header {...(many ? drag.hold(i) : {})}><Thumb e={e} size={60} /><div className="ex-name"><h3>{fullName(e)}</h3><span>{e.target}</span></div>
          {many && <button {...drag.handle(i, fullName(e))}><IconGrip size={22} /></button>}
          <button className="round-btn sm ghost" onClick={() => { haptic(); openMenu(x.key); }} aria-label={`Options for ${fullName(e)}`}><IconDotsV size={20} /></button></header>
        <table className={"sets fix k-" + e.kind}>
          <thead><tr><th>Set</th>{e.kind === "weight" && <th>{w.unit}</th>}{e.kind !== "time" && <th>Reps</th>}{e.kind === "time" && <><th>Min</th><th>Sec</th>{extra && <th>{extra === "miles" ? "Miles" : w.unit}</th>}</>}<th aria-label="Remove" /></tr></thead>
          <tbody>{x.sets.map((s, i) => { if (s.type !== "warmup") n++; return <tr key={s.key}>
            <td><button className={"set-tag t-" + s.type} onClick={() => { haptic(); pickType({ key: x.key, set: s.key }); }} aria-label={`Set ${i + 1}, ${TYPE_NAME[s.type]}. Change type`}>{TYPE_LABEL[s.type] || n}</button></td>
            {e.kind === "weight" && <td><DecimalField value={s.weight} max={maxWeight(e, w.unit)} over={(m) => say(`The most for this lift is ${m} ${w.unit}.`)} change={(weight) => changeSet(x.key, s.key, { weight })} aria-label={`Set ${i + 1} weight`} pad={{ name: "weight", step: weightStep(w.unit), start: weightStart(w.unit) }} /></td>}
            {e.kind !== "time" && <td><DecimalField whole value={s.reps} max={maxReps(e)} over={(m) => say(`The most for one set is ${m} reps.`)} change={(reps) => changeSet(x.key, s.key, { reps })} aria-label={`Set ${i + 1} reps`} pad={{ name: "reps", step: 1, start: 8 }} /></td>}
            {e.kind === "time" && <TimedFields set={s} index={i + 1} extra={extra} unit={w.unit} change={(patch) => changeSet(x.key, s.key, patch)} />}
            <td><button className="drop-set" onClick={() => { haptic(); removeSet(x.key, s.key); }} aria-label={`Remove set ${i + 1}`}><IconClose size={20} /></button></td>
          </tr>; })}</tbody>
        </table>
        <button className="add-set" onClick={() => { haptic(); change(x.key, (o) => { const last = o.sets.at(-1); return { ...o, sets: [...o.sets, { key: newId(), type: "normal", weight: last?.weight ?? null, reps: last?.reps ?? null, seconds: last?.seconds ?? null, done: true }] }; }); }}><IconPlus size={18} /> Add set</button>
      </article>); })}</div>
    <button className="btn panel wide" onClick={() => { haptic(); pick(true); }}><IconPlus size={20} /> Add exercise</button>

    {picking && <ExercisePicker onClose={() => pick(false)} onPick={(ids) => { haptic("success"); put({ exercises: [...d.exercises, ...ids.map((exId) => { const x = newExercise(exId, 1); return { ...x, sets: x.sets.map((s) => ({ ...s, done: true })) }; })] }); pick(false); }} />}
    {typed && <SetType type={typed.type} onPick={(type) => changeSet(typing.key, typing.set, { type })} onRemove={() => removeSet(typing.key, typing.set)} onClose={() => pickType(null)} />}
    {ordering && <OrderSheet items={d.exercises.map((x) => ({ key: x.key, e: find(x.exId), name: fullName(find(x.exId)) }))} onMove={move} onClose={() => order(false)} />}
    {at && <Sheet title={fullName(find(at.exId))} onClose={() => openMenu(null)}><ul className="menu">
      {d.exercises.length > 1 && <li><button onClick={() => { openMenu(null); order(true); }}>Change order</button></li>}
      <li><button className="danger" onClick={() => { put({ exercises: d.exercises.filter((x) => x.key !== at.key) }); openMenu(null); }}>Remove exercise</button></li>
    </ul></Sheet>}
  </Screen>;
}
