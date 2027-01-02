import { hasRig } from "../form/registry.js";
import { useMemo, useState } from "react";
import Sheet, { Screen } from "./Sheet.jsx";
import Thumb from "./Thumb.jsx";
import { EXERCISES, MUSCLES, fullName, muscleName } from "../data/exercises.js";
import { addCustomExercise, useStore } from "../lib/store.js";
import { haptic } from "../lib/haptics.js";
import { IconCheck, IconNext, IconSearch, IconPlus, IconPlay, IconInfo, IconClose } from "./icons.jsx";
import { HowToSheet } from "./HowTo.jsx";
import { SPOTS, findSpot, spotsOf } from "../data/spots.js";
import { groupLabel } from "../data/groups.js";
import { matches, recommend } from "../lib/filter.js";
import { gearKey } from "../lib/pictures.js";
import EquipGrid from "./EquipGrid.jsx";
import { MuscleSheet } from "./MusclePicker.jsx";

const EQUIPMENT = ["Barbell", "Dumbbell", "Machine", "Cable", "Smith Machine", "Bodyweight", "Kettlebell", "EZ bar", "Band", "Medicine ball", "Exercise ball", "Other"];
const KINDS = [
  { id: "weight", label: "Weight and reps" },
  { id: "reps", label: "Reps only" },
  { id: "time", label: "Time" },
];

// Search, filter by equipment and muscle, grouped by muscle group. Used to pick exercises and to browse them.
function ExerciseBrowser({ picked = [], onRow, mode, timed = false, muscle }) {
  const { customExercises: custom, workouts, profile } = useStore();
  const [q, setQ] = useState("");
  const [{ groups: muscles, parts }, setMuscles] = useState({ groups: muscle ? [muscle] : [], parts: [] }); // like arms, and only the long head
  const [equip, setEquip] = useState([]);
  const [filter, setFilter] = useState(null);    // "muscle" | "equipment"
  const [how, setHow] = useState(null);          // exercise to preview

  const all = useMemo(() => [...custom, ...EXERCISES], [custom]);
  const recentIds = useMemo(() => {
    const seen = [];
    for (const w of [...workouts].sort((a, b) => b.startedAt - a.startedAt))
      for (const ex of w.exercises) if (!seen.includes(ex.exId)) seen.push(ex.exId);
    return seen.slice(0, 8);
  }, [workouts]);

  const one = muscles.length === 1 && SPOTS[muscles[0]] ? SPOTS[muscles[0]] : [];
  const flipPart = (id) => { haptic(); setMuscles({ groups: muscles, parts: parts.includes(id) ? parts.filter((x) => x !== id) : [...parts, id] }); };
  const filters = { groups: muscles, parts, equip };
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const match = (e) => {
    if (!matches(e, filters)) return false;
    const name = fullName(e).toLowerCase();
    return words.every((w) => name.includes(w) || (e.target || "").toLowerCase().includes(w));
  };
  const list = all.filter(match);
  const best = !words.length ? recommend(all, filters, { coach: profile.coach, workouts }) : [];
  const recent = !words.length ? recentIds.map((id) => all.find((e) => e.id === id)).filter((e) => e && match(e)) : [];
  // Searching: best matches first (name starts with the search, then your own, then A to Z).
  const searched = words.length ? [...list].sort((a, b) =>
    (fullName(b).toLowerCase().startsWith(words[0]) - fullName(a).toLowerCase().startsWith(words[0])) || (!!b.custom - !!a.custom) || fullName(a).localeCompare(fullName(b))) : null;
  const groups = !words.length ? (timed ? [...MUSCLES].sort((a, b) => (b.id === "cardio") - (a.id === "cardio")) : MUSCLES).map((m) => ({ ...m, items: list.filter((e) => e.muscle === m.id).sort((a, b) => (parts.length ? spotsOf(a).length - spotsOf(b).length : 0) || fullName(a).localeCompare(fullName(b))) })).filter((g) => g.items.length) : [];
  const muscleLabel = !muscles.length ? "All muscles" : parts.length === 1 && muscles.length === 1 ? findSpot(parts[0]).label : muscles.length === 1 ? groupLabel(muscles[0]) : muscles.length + " muscles";
  const equipLabel = !equip.length ? "All equipment" : equip.length === 1 ? equip[0] : equip.length + " types";

  const row = (e, tag) => {
    const on = picked.includes(e.id);
    const demo = hasRig(e); // your own exercises have no demo, only tips
    return (
      <li key={e.id} className={"ex-li" + (on ? " on" : "")}>
        <button className="thumb-btn" onClick={() => { haptic(); setHow(e); }}
          aria-label={"How to do " + fullName(e)}>
          <Thumb e={e} size={76} />
          <span className="video-badge">{demo ? <IconPlay size={14} /> : <IconInfo size={14} />}</span>
        </button>
        <button className={"ex-row" + (on ? " on" : "")} onClick={() => { haptic(); onRow(e); }} aria-pressed={mode === "pick" ? on : undefined}>
          <span className="ex-row-text">
            <b>{fullName(e)}</b>
            <span>{typeof tag === "string" ? tag : e.target || muscleName(e.muscle)}{e.custom ? ", yours" : ""}</span>
          </span>
          {mode === "pick"
            ? <span className={"pick-mark" + (on ? " on" : "")}>{on && <IconCheck size={16} />}</span>
            : <IconNext size={20} className="chev" />}
        </button>
      </li>
    );
  };

  return (
    <div className="browser">
      <div className="search">
        <IconSearch size={20} />
        <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exercises" aria-label="Search exercises" />
        {q && <button aria-label="Clear search" onClick={() => setQ("")}><IconClose size={19}/></button>}
      </div>
      <div className="filter-row">
        <button className={"filter-btn" + (muscles.length ? " on" : "")} onClick={() => setFilter("muscle")}>{muscleLabel}</button>
        <button className={"filter-btn" + (equip.length ? " on" : "")} onClick={() => setFilter("equipment")}>{equipLabel}</button>
      </div>
      {one.length > 1 && <div className="part-row" role="group" aria-label="Exact part">
        {one.map((s) => <button key={s.id} aria-pressed={parts.includes(s.id)} onClick={() => flipPart(s.id)}>{s.label}</button>)}
      </div>}
      <span className="sr-only" role="status">{list.length} exercises</span>
      {(q || equip.length > 0 || muscles.length > 0) && <button className="text-btn clear-filters" onClick={() => { setQ(""); setEquip([]); setMuscles({ groups: [], parts: [] }); }}>Clear filters</button>}
      {best.length > 0 && <>
        <h2 className="group-head">Recommended for you</h2>
        <ul className="ex-rows best-rows">{best.map((x) => row(x.e, x.part || (x.times ? "You do this one" : undefined)))}</ul>
      </>}
      {recent.length > 0 && <>
        <h2 className="group-head">Recent</h2>
        <ul className="ex-rows">{recent.map((e) => row(e))}</ul>
      </>}
      {searched && <ul className="ex-rows">{searched.map((e) => row(e))}</ul>}
      {groups.map((g) => (
        <section key={g.id}>
          <h2 className="group-head">{g.name}</h2>
          <ul className="ex-rows">{g.items.map((e) => row(e))}</ul>
        </section>
      ))}
      {!list.length && <p className="muted small pad">No matches</p>}

      {how && <HowToSheet e={how} onClose={() => setHow(null)} />}
      {filter === "muscle" && <MuscleSheet groups={muscles} parts={parts} change={setMuscles} count={list.length} onClose={() => setFilter(null)} />}
      {filter === "equipment" && <Sheet title="Equipment" tall onClose={() => setFilter(null)}
        foot={<div className="foot-row last-big"><button className="btn panel" disabled={!equip.length} onClick={() => { haptic(); setEquip([]); }}>Clear</button>
          <button className="btn accent" onClick={() => setFilter(null)}>{list.length === 1 ? "Show 1 exercise" : `Show ${list.length} exercises`}</button></div>}>
        <EquipGrid options={EQUIPMENT.map((x) => [x, x, gearKey(x)])} value={equip} change={setEquip} />
      </Sheet>}
    </div>
  );
}

// Pick one or more exercises, or make your own.
export default function ExercisePicker({ onPick, onClose, title = "Add exercise", timed = false, single = false, muscle }) {
  const [picked, setPicked] = useState([]);
  const [creating, setCreating] = useState(false);
  const toggle = (id) => {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  return (
    <Screen title={title} onBack={onClose} className="picker"
      right={<button className="text-btn accent" onClick={() => setCreating(true)}>Create</button>}
      foot={picked.length > 0 && (
        <button className="btn accent wide" onClick={() => onPick(picked)}>{timed ? "Start with" : "Add"} {picked.length} exercise{picked.length === 1 ? "" : "s"}</button>
      )}>
      <ExerciseBrowser mode="pick" timed={timed} muscle={muscle} picked={picked} onRow={(e) => (single ? onPick([e.id]) : toggle(e.id))} />
      {creating && <CustomExercise timed={timed} onDone={(ex) => { setCreating(false); if (ex) single ? onPick([ex.id]) : toggle(ex.id); }} />}
    </Screen>
  );
}

// Every exercise, to look up how to do it, records and history.
export function ExercisesScreen({ onBack, onOpen }) {
  const [creating, setCreating] = useState(false);
  return (
    <Screen title="Exercises" onBack={onBack}
      right={<button className="text-btn accent" onClick={() => setCreating(true)}>Create</button>}>
      <ExerciseBrowser mode="browse" onRow={(e) => onOpen(e.id)} />
      {creating && <CustomExercise onDone={() => setCreating(false)} />}
    </Screen>
  );
}

export function CustomExercise({ onDone, timed = false }) {
  const [name, setName] = useState("");
  const [muscle, setMuscle] = useState(timed ? "cardio" : "chest");
  const [target, setTarget] = useState(timed ? "Cardio" : "Chest");
  const [equipment, setEquipment] = useState(timed ? "Bodyweight" : "Machine");
  const [kind, setKind] = useState(timed ? "time" : "weight");
  const targets = MUSCLES.find((m) => m.id === muscle).targets;
  return (
    <Sheet title="Create exercise" onClose={() => onDone(null)} tall
      foot={<button className="btn accent wide" disabled={!name.trim()} onClick={() => { haptic("success"); onDone(addCustomExercise({ name, muscle, target, equipment, kind })); }}><IconPlus size={20} /> Save exercise</button>}>
      <div className="form">
        <label>Name<input value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} placeholder="e.g. Hip Abduction" autoFocus /></label>
        <label>Muscle group
          <select value={muscle} onChange={(e) => { setMuscle(e.target.value); setTarget(MUSCLES.find((m) => m.id === e.target.value).targets[0]); }}>
            {MUSCLES.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        {targets.length > 1 && (
          <label>Main muscle
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              {targets.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
        )}
        <label>Equipment
          <select value={equipment} onChange={(e) => setEquipment(e.target.value)}>
            {EQUIPMENT.map((x) => <option key={x}>{x}</option>)}
          </select>
        </label>
        <label>What you log
          <select disabled={timed} value={kind} onChange={(e) => setKind(e.target.value)}>
            {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
        </label>
      </div>
    </Sheet>
  );
}
