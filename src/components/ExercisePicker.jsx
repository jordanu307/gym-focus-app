import { hasRig } from "../form/registry.js";
import { referenceFor } from "../data/references.js";
import { useMemo, useState } from "react";
import Sheet, { Screen } from "./Sheet.jsx";
import { filmFor } from "../data/films.js";
import Thumb from "./Thumb.jsx";
import { EXERCISES, MUSCLES, fullName, muscleName } from "../data/exercises.js";
import { addCustomExercise, useStore } from "../lib/store.js";
import { haptic } from "../lib/haptics.js";
import { IconCheck, IconNext, IconSearch, IconPlus, IconPlay, IconInfo, IconClose } from "./icons.jsx";
import { HowToSheet } from "./HowTo.jsx";

const EQUIPMENT = ["Barbell", "Dumbbell", "Machine", "Cable", "Smith Machine", "Bodyweight", "Kettlebell", "EZ bar", "Band", "Medicine ball", "Other"];
const KINDS = [
  { id: "weight", label: "Weight and reps" },
  { id: "reps", label: "Reps only" },
  { id: "time", label: "Time" },
];

// Search, filter by equipment and muscle, grouped by muscle group. Used to pick exercises and to browse them.
function ExerciseBrowser({ picked = [], onRow, mode, timedOnly = false }) {
  const { customExercises: custom, workouts } = useStore();
  const [videos, setVideos] = useState("all");
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState("all");   // a group id, or "t:Lats" for one muscle
  const [equip, setEquip] = useState("all");
  const [filter, setFilter] = useState(null);    // "muscle" | "equipment"
  const [how, setHow] = useState(null);          // exercise to preview

  const all = useMemo(() => {
    const list = [...custom, ...EXERCISES];
    return timedOnly ? list.filter(e => e.kind === "time") : list;
  }, [custom, timedOnly]);
  const recentIds = useMemo(() => {
    const seen = [];
    for (const w of [...workouts].sort((a, b) => b.startedAt - a.startedAt))
      for (const ex of w.exercises) if (!seen.includes(ex.exId)) seen.push(ex.exId);
    return seen.slice(0, 8);
  }, [workouts]);

  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const match = (e) => {
    if (videos === "3d" && !hasRig(e)) return false;
    if (videos === "local" && !filmFor(e)) return false;
    if (videos === "external" && !referenceFor(e)) return false;
    if (muscle !== "all" && (muscle.startsWith("t:") ? e.target !== muscle.slice(2) : e.muscle !== muscle)) return false;
    if (equip !== "all" && e.equipment !== equip) return false;
    const name = fullName(e).toLowerCase();
    return words.every((w) => name.includes(w) || (e.target || "").toLowerCase().includes(w));
  };
  const list = all.filter(match);
  const recent = !words.length && videos === "all" ? recentIds.map((id) => all.find((e) => e.id === id)).filter((e) => e && match(e)) : [];
  // Searching: best matches first (name starts with the search, then your own, then A to Z).
  const searched = words.length ? [...list].sort((a, b) =>
    (fullName(b).toLowerCase().startsWith(words[0]) - fullName(a).toLowerCase().startsWith(words[0])) || (!!b.custom - !!a.custom) || fullName(a).localeCompare(fullName(b))) : null;
  const groups = !words.length ? MUSCLES.map((m) => ({ ...m, items: list.filter((e) => e.muscle === m.id).sort((a, b) => fullName(a).localeCompare(fullName(b))) })).filter((g) => g.items.length) : [];
  const muscleLabel = muscle === "all" ? "All muscles" : muscle.startsWith("t:") ? muscle.slice(2) : muscleName(muscle);

  const row = (e) => {
    const on = picked.includes(e.id);
    const film = filmFor(e);
    const link = referenceFor(e);
    return (
      <li key={e.id} className={"ex-li" + (on ? " on" : "")}>
        <button className="thumb-btn" onClick={() => { haptic(); setHow(e); }}
          aria-label={hasRig(e) ? "Preview " + fullName(e) + " in 3D" : `${film || link ? "Play" : "How to do"} ${fullName(e)}${link ? " via YouTube" : ""}`}>
          <Thumb e={e} size={52} badge={false}/>
          <span className="video-badge">{hasRig(e) ? "3D" : film || link ? <IconPlay size={16}/> : <IconInfo size={14}/>}</span>
        </button>
        <button className={"ex-row" + (on ? " on" : "")} onClick={() => { haptic(); if (mode === "browse" && videos === "3d") setHow(e); else onRow(e); }} aria-pressed={mode === "pick" ? on : undefined}>
          <span className="ex-row-text">
            <b>{fullName(e)}</b>
            <span>{e.target || muscleName(e.muscle)}{e.custom ? ", yours" : ""}</span>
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
        <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${all.length} exercises`} aria-label="Search exercises" />
        {q && <button aria-label="Clear search" onClick={() => setQ("")}><IconClose size={19}/></button>}
      </div>
      <div className="video-modes">
        {[["all","All"],["3d","3D"],["local","Spotter"],["external","YouTube"]].map(([key,label]) =>
          <button key={key} aria-pressed={videos === key} onClick={() => { haptic(); setVideos(key); }}>{label}</button>)}
      </div>
      <div className="filter-row">
        <button className={"filter-btn" + (equip !== "all" ? " on" : "")} onClick={() => setFilter("equipment")}>{equip === "all" ? "All equipment" : equip}</button>
        <button className={"filter-btn" + (muscle !== "all" ? " on" : "")} onClick={() => setFilter("muscle")}>{muscleLabel}</button>
      </div>
      <div className="result-count" role="status">
        {list.length} {videos === "3d" ? "3D demos" : videos === "local" ? "Spotter videos" : videos === "external" ? "YouTube videos" : list.length === 1 ? "exercise" : "exercises"}
        {(videos !== "all" || q || equip !== "all" || muscle !== "all") &&
          <button onClick={() => { setQ(""); setEquip("all"); setMuscle("all"); setVideos("all"); }}>Clear filters</button>}
      </div>
      {recent.length > 0 && <>
        <h2 className="group-head">Recent</h2>
        <ul className="ex-rows">{recent.map(row)}</ul>
      </>}
      {searched && <ul className="ex-rows">{searched.map(row)}</ul>}
      {groups.map((g) => (
        <section key={g.id}>
          <h2 className="group-head"><i className={"dot bg-" + g.id} />{g.name}<span>{g.items.length}</span></h2>
          <ul className="ex-rows">{g.items.map(row)}</ul>
        </section>
      ))}
      {!list.length && <p className="muted small pad">No matches. Clear filters or tap Create.</p>}

      {how && <HowToSheet e={how} playRequested={!hasRig(how)} onClose={() => setHow(null)} />}
      {filter && (
        <Sheet title={filter === "muscle" ? "Muscle" : "Equipment"} onClose={() => setFilter(null)} tall={filter === "muscle"}>
          <ul className="menu">
            <li><button className={(filter === "muscle" ? muscle : equip) === "all" ? "on" : ""} onClick={() => { filter === "muscle" ? setMuscle("all") : setEquip("all"); setFilter(null); }}>
              {filter === "muscle" ? "All muscles" : "All equipment"}{(filter === "muscle" ? muscle : equip) === "all" && <IconCheck size={18} />}
            </button></li>
            {filter === "equipment" && EQUIPMENT.map((x) => (
              <li key={x}><button className={equip === x ? "on" : ""} onClick={() => { setEquip(x); setFilter(null); }}>{x}{equip === x && <IconCheck size={18} />}</button></li>
            ))}
            {filter === "muscle" && MUSCLES.flatMap((m) => [
              <li key={m.id}><button className={muscle === m.id ? "on" : ""} onClick={() => { setMuscle(m.id); setFilter(null); }}>
                <span className="menu-label"><i className={"dot bg-" + m.id} /><b>{m.name}</b></span>{muscle === m.id && <IconCheck size={18} />}
              </button></li>,
              ...(m.targets.length > 1 ? m.targets.map((t) => (
                <li key={t}><button className={muscle === "t:" + t ? "on" : ""} onClick={() => { setMuscle("t:" + t); setFilter(null); }}>
                  <span className="menu-label" style={{ paddingLeft: 21 }}>{t}</span>{muscle === "t:" + t && <IconCheck size={18} />}
                </button></li>
              )) : []),
            ])}
          </ul>
        </Sheet>
      )}
    </div>
  );
}

// Pick one or more exercises, or make your own.
export default function ExercisePicker({ onPick, onClose, multi = true, title = "Add exercise", timedOnly = false }) {
  const [picked, setPicked] = useState([]);
  const [creating, setCreating] = useState(false);
  const toggle = (id) => {
    if (!multi) { onPick([id]); return; }
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  return (
    <Screen title={title} onBack={onClose} className="picker"
      right={<button className="text-btn accent" onClick={() => setCreating(true)}>Create</button>}
      foot={multi && picked.length > 0 && (
        <button className="btn accent wide" onClick={() => onPick(picked)}>Add {picked.length} exercise{picked.length === 1 ? "" : "s"}</button>
      )}>
      <ExerciseBrowser mode="pick" timedOnly={timedOnly} picked={picked} onRow={(e) => toggle(e.id)} />
      {creating && <CustomExercise timedOnly={timedOnly} onDone={(ex) => { setCreating(false); if (ex) toggle(ex.id); }} />}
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

export function CustomExercise({ onDone, timedOnly = false }) {
  const [name, setName] = useState("");
  const [muscle, setMuscle] = useState(timedOnly ? "cardio" : "chest");
  const [target, setTarget] = useState(timedOnly ? "Cardio" : "Chest");
  const [equipment, setEquipment] = useState(timedOnly ? "Bodyweight" : "Machine");
  const [kind, setKind] = useState(timedOnly ? "time" : "weight");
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
          <select disabled={timedOnly} value={kind} onChange={(e) => setKind(e.target.value)}>
            {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
        </label>
      </div>
    </Sheet>
  );
}
