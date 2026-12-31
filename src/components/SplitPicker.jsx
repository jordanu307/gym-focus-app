// Choose how you share your muscles between days, change any day by tapping a body, and get a routine for each one.
import { useMemo, useState } from "react";
import { Screen } from "./Sheet.jsx";
import Thumb from "./Thumb.jsx";
import { BodyMuscles } from "./MusclePicker.jsx";
import { Choices } from "./DailyCoach.jsx";
import { Figure } from "./BodyMap.jsx";
import { frontRegions, backRegions } from "../data/muscleRegions.js";
import { regionGroup, groupColor, GROUPS } from "../data/groups.js";
import { SPLITS, bestSplit, findSplit, splitDays, weekDays } from "../data/splits.js";
import { stretches } from "../data/stretches.js";
import { findExercise } from "../data/exercises.js";
import { fillCoach, focusName } from "../lib/focus.js";
import { splitRoutines } from "../lib/split.js";
import { freshCheckIn } from "../lib/checkin.js";
import { saveSplit, useStore } from "../lib/store.js";
import { haptic } from "../lib/haptics.js";
import { IconCheck, IconClose, IconPlus } from "./icons.jsx";
import "./split.css";

// A tiny body, front and back, with a day's muscles in color.
export function MiniBody({ muscles }) {
  return <span className="mini-body" aria-hidden="true">{[frontRegions, backRegions].map((detail, i) =>
    <svg key={i} viewBox="78 0 204 400"><Figure compact rear={i === 1} detail={detail} state={(id) => { const g = regionGroup(id); return muscles.includes(g) ? groupColor(g) + " on" : ""; }} /></svg>)}</span>;
}

// best: the split Spotter would pick for this many days, marked so it's easy to choose.
export const SplitChoices = ({ value, change, own = true, best, days }) => <div className="split-list" role="radiogroup" aria-label="Split">
  {[{ id: "auto", name: "Pick for me", days: [] }, ...SPLITS, ...(own ? [{ id: "own", name: "Make my own", days: [] }] : [])].map((s) => <button key={s.id} role="radio" aria-label={s.name} aria-checked={value === s.id} onClick={() => { haptic(); change(s.id); }}>
    <span><b>{s.name}{s.id === best && <em className="next-tag">Best for {days} {days === 1 ? "day" : "days"}</em>}</b><i className="round-mark" aria-hidden="true">{value === s.id && <IconCheck size={16} />}</i></span>
    {s.days.length > 0 && <span className="split-days">{s.days.map((d) => <span key={d.name}><MiniBody muscles={d.muscles} /><small>{d.name.replace(/ (day|body)( [AB])?$/, "$2").replace(/ and /, ", ")}</small></span>)}</span>}
  </button>)}</div>;

const places = { home: "No equipment", db: "Dumbbells", gym: "Full gym" };

export default function SplitPicker({ onClose }) {
  const { profile, workouts, customExercises } = useStore();
  // Answered the questions but never got routines? Start on the week Spotter would make, one tap from done.
  const unmade = !profile.split && !!profile.coach;
  const [id, pick] = useState(profile.split ? profile.split.auto ? "auto" : findSplit(profile.split.id) ? profile.split.id : "own" : unmade ? "auto" : null);
  const weekOf = (x) => weekDays(findSplit(x === "auto" ? bestSplit(profile) : x), profile);
  const [days, setDays] = useState(() => unmade ? weekOf("auto") : splitDays(profile)), [page, go] = useState(unmade ? 2 : 1), [editing, edit] = useState(null);
  const [place, setPlace] = useState(profile.coach?.equipment);
  const find = (x) => findExercise(x, customExercises);
  const coach = useMemo(() => profile.coach || fillCoach({ equipment: place }, workouts, profile, find), [profile, place, workouts]); // eslint-disable-line react-hooks/exhaustive-deps
  const routines = useMemo(() => page === 2 ? splitRoutines(days, workouts, { ...profile, coach }, freshCheckIn(), find, stretches) : [], [page, days, coach, workouts]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => {
    haptic();
    const same = splitDays(profile).length && (id === "auto" ? profile.split.auto : profile.split.id === id && !profile.split.auto) && (id === "own" || JSON.stringify(weekOf(id).map((x) => x.name)) === JSON.stringify(splitDays(profile).map((x) => x.name)));
    const start = same ? splitDays(profile) : id === "own" ? [{ name: "Day 1", muscles: [] }, { name: "Day 2", muscles: [] }, { name: "Day 3", muscles: [] }] : weekOf(id);
    setDays(start); edit(id === "own" && !same ? 0 : null); go(2);
  };
  const change = (i, patch) => setDays(days.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  // Changing a day's muscles renames it too, unless you typed your own name or the new one would be a long list.
  const named = (day, muscles, i) => { const name = muscles.length ? focusName(muscles) : `Day ${i + 1}`; return name.split(/,| and /).length > 3 ? day.name : name; };
  const flip = (i, group) => { const day = days[i]; if (group === "cardio") return; const muscles = day.muscles.includes(group) ? day.muscles.filter((x) => x !== group) : [...day.muscles, group];
    change(i, { muscles, spots: undefined, ...(day.typed ? {} : { name: named(day, muscles, i) }) }); };
  const ready = routines.filter((r) => r.exercises.length);
  const save = () => { haptic("success");
    const plain = id !== "own" && JSON.stringify(days.map((x) => x.muscles)) === JSON.stringify(weekOf(id).map((x) => x.muscles));
    saveSplit({ id: !plain ? "own" : id === "auto" ? bestSplit(profile) : id, ...(plain && id === "auto" ? { auto: true } : {}), days: days.filter((x) => x.muscles.length).map(({ typed, ...x }) => x) }, ready); onClose(); };

  if (page === 1) return <Screen title="Your split" className="split-page" onBack={onClose} foot={<button className="btn accent wide" disabled={!id} onClick={next}>Continue</button>}>
    <SplitChoices value={id} change={pick} best={bestSplit(profile)} days={profile.weekGoal} />
  </Screen>;
  return <Screen title={id === "auto" ? "Your week" : findSplit(id)?.name || "My own split"} className="split-page" onBack={() => go(1)}
    foot={<button className="btn accent wide" disabled={!ready.length || (!profile.coach && !place)} onClick={save}>{ready.length === 1 ? "Make 1 routine" : `Make ${ready.length} routines`}</button>}>
    {!profile.coach && <Choices label="Where do you train?" options={places} value={place} change={setPlace} />}
    {days.map((day, i) => <section className="split-day" key={i}>
      <header><MiniBody muscles={day.muscles} />
        <input value={day.name} maxLength={30} aria-label={`Name of day ${i + 1}`} onChange={(e) => change(i, { name: e.target.value, typed: true })} />
        {days.length > 1 && <button className="round-btn sm" aria-label={`Remove ${day.name}`} onClick={() => { haptic(); edit(null); setDays(days.filter((_, n) => n !== i)); }}><IconClose size={18} /></button>}</header>
      {editing === i ? <>
        <BodyMuscles value={day.muscles} onTap={(g) => flip(i, g)} />
        <div className="group-chips" role="group" aria-label={`Muscles for ${day.name}`}>{GROUPS.filter((g) => g.id !== "cardio").map((g) => <button key={g.id} className={groupColor(g.id)} aria-pressed={day.muscles.includes(g.id)} onClick={() => { haptic(); flip(i, g.id); }}><i aria-hidden="true" />{g.label}</button>)}</div>
        <button className="btn panel wide" onClick={() => { haptic(); edit(null); }}>Done</button>
      </> : <>
        {routines[i]?.exercises.length > 0 ? <ul>{routines[i].exercises.map((x) => <li key={x.exId}><Thumb e={find(x.exId)} size={60} /><small>{find(x.exId).name}</small></li>)}</ul>
          : day.muscles.length > 0 && <p>These muscles need equipment you haven’t added.</p>}
        <button className="text-btn" onClick={() => { haptic(); edit(i); }}>{day.muscles.length ? "Change muscles" : "Pick muscles"}</button>
      </>}
    </section>)}
    {days.length < 7 && <button className="btn panel wide" onClick={() => { haptic(); setDays([...days, { name: `Day ${days.length + 1}`, muscles: [] }]); edit(days.length); }}><IconPlus size={20} /> Add a day</button>}
  </Screen>;
}
