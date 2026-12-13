import { useMemo, useState } from "react";
import Sheet, { Screen } from "./Sheet.jsx";
import Thumb from "./Thumb.jsx";
import { EXERCISES, MUSCLES, fullName } from "../data/exercises.js";
import { addCustomExercise, useStore } from "../lib/store.js";
import { IconCheck, IconNext, IconSearch, IconPlus } from "./icons.jsx";

const EQUIPMENT = ["Barbell", "Dumbbell", "Machine", "Cable", "Bodyweight", "Kettlebell", "Band", "Other"];
const KINDS = [
  { id: "weight", label: "Weight and reps" },
  { id: "reps", label: "Reps only" },
  { id: "time", label: "Time" },
];
const muscleName = (id) => MUSCLES.find((m) => m.id === id)?.name || "Other";

// Search, filter by equipment and muscle, recent first. Used to pick exercises and to browse them.
function ExerciseBrowser({ picked = [], onRow, mode }) {
  const { customExercises: custom, workouts } = useStore();
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState("all");
  const [equip, setEquip] = useState("all");
  const [filter, setFilter] = useState(null); // "muscle" | "equipment"

  const all = useMemo(() => [...custom, ...EXERCISES], [custom]);
  const recentIds = useMemo(() => {
    const seen = [];
    for (const w of [...workouts].sort((a, b) => b.startedAt - a.startedAt))
      for (const ex of w.exercises) if (!seen.includes(ex.exId)) seen.push(ex.exId);
    return seen.slice(0, 8);
  }, [workouts]);

  const match = (e) => (muscle === "all" || e.muscle === muscle) && (equip === "all" || e.equipment === equip) &&
    fullName(e).toLowerCase().includes(q.trim().toLowerCase());
  const recent = recentIds.map((id) => all.find((e) => e.id === id)).filter((e) => e && match(e));
  const rest = all.filter(match).sort((a, b) => fullName(a).localeCompare(fullName(b)));

  const row = (e) => {
    const on = picked.includes(e.id);
    return (
      <li key={e.id}>
        <button className={"ex-row" + (on ? " on" : "")} onClick={() => onRow(e)} aria-pressed={mode === "pick" ? on : undefined}>
          <Thumb e={e} size={50} />
          <span className="ex-row-text">
            <b>{fullName(e)}</b>
            <span>{muscleName(e.muscle)}{e.custom ? ", custom" : ""}</span>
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
      <label className="search">
        <IconSearch size={20} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exercise" aria-label="Search exercise" />
      </label>
      <div className="filter-row">
        <button className={"filter-btn" + (equip !== "all" ? " on" : "")} onClick={() => setFilter("equipment")}>{equip === "all" ? "All equipment" : equip}</button>
        <button className={"filter-btn" + (muscle !== "all" ? " on" : "")} onClick={() => setFilter("muscle")}>
          {muscle === "all" ? "All muscles" : <><i className={"dot bg-" + muscle} />{muscleName(muscle)}</>}
        </button>
      </div>

      {recent.length > 0 && <>
        <h2 className="list-title">Recent exercises</h2>
        <ul className="ex-rows">{recent.map(row)}</ul>
      </>}
      <h2 className="list-title">{recent.length ? "All exercises" : "Exercises"}</h2>
      <ul className="ex-rows">{rest.map(row)}</ul>
      {!rest.length && <p className="muted small pad">Nothing matches. Tap Create to add it as your own exercise.</p>}

      {filter && (
        <Sheet title={filter === "muscle" ? "Muscle group" : "Equipment"} onClose={() => setFilter(null)}>
          <ul className="menu">
            <li><button className={(filter === "muscle" ? muscle : equip) === "all" ? "on" : ""} onClick={() => { filter === "muscle" ? setMuscle("all") : setEquip("all"); setFilter(null); }}>
              {filter === "muscle" ? "All muscles" : "All equipment"}{(filter === "muscle" ? muscle : equip) === "all" && <IconCheck size={18} />}
            </button></li>
            {(filter === "muscle" ? MUSCLES.map((m) => [m.id, m.name]) : EQUIPMENT.map((x) => [x, x])).map(([id, name]) => {
              const on = (filter === "muscle" ? muscle : equip) === id;
              return (
                <li key={id}><button className={on ? "on" : ""} onClick={() => { filter === "muscle" ? setMuscle(id) : setEquip(id); setFilter(null); }}>
                  <span className="menu-label">{filter === "muscle" && <i className={"dot bg-" + id} />}{name}</span>{on && <IconCheck size={18} />}
                </button></li>
              );
            })}
          </ul>
        </Sheet>
      )}
    </div>
  );
}

// Pick one or more exercises, or make your own.
export default function ExercisePicker({ onPick, onClose, multi = true, title = "Add exercise" }) {
  const [picked, setPicked] = useState([]);
  const [creating, setCreating] = useState(false);
  const toggle = (id) => {
    if (!multi) { onPick([id]); return; }
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  return (
    <Screen title={title} onBack={onClose} className="picker"
      right={<button className="text-btn gold" onClick={() => setCreating(true)}>Create</button>}
      foot={multi && picked.length > 0 && (
        <button className="btn gold wide" onClick={() => onPick(picked)}>Add {picked.length} exercise{picked.length === 1 ? "" : "s"}</button>
      )}>
      <ExerciseBrowser mode="pick" picked={picked} onRow={(e) => toggle(e.id)} />
      {creating && <CustomExercise onDone={(ex) => { setCreating(false); if (ex) toggle(ex.id); }} />}
    </Screen>
  );
}

// Every exercise, to look up records and history.
export function ExercisesScreen({ onBack, onOpen }) {
  const [creating, setCreating] = useState(false);
  return (
    <Screen title="Exercises" onBack={onBack}
      right={<button className="text-btn gold" onClick={() => setCreating(true)}>Create</button>}>
      <ExerciseBrowser mode="browse" onRow={(e) => onOpen(e.id)} />
      {creating && <CustomExercise onDone={() => setCreating(false)} />}
    </Screen>
  );
}

function CustomExercise({ onDone }) {
  const [name, setName] = useState("");
  const [muscle, setMuscle] = useState("chest");
  const [equipment, setEquipment] = useState("Machine");
  const [kind, setKind] = useState("weight");
  return (
    <Sheet title="Create exercise" onClose={() => onDone(null)}
      foot={<button className="btn gold wide" disabled={!name.trim()} onClick={() => onDone(addCustomExercise({ name, muscle, equipment, kind }))}><IconPlus size={20} /> Save exercise</button>}>
      <div className="form">
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Hip abduction" autoFocus /></label>
        <label>Muscle group
          <select value={muscle} onChange={(e) => setMuscle(e.target.value)}>
            {MUSCLES.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label>Equipment
          <select value={equipment} onChange={(e) => setEquipment(e.target.value)}>
            {EQUIPMENT.map((x) => <option key={x}>{x}</option>)}
          </select>
        </label>
        <label>What you log
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
        </label>
      </div>
    </Sheet>
  );
}
