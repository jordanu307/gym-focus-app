// Which muscles you've trained lately: the body colored by how many sets each one got, and the counts.
import { useMemo, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import MuscleMap, { MuscleRows } from "../components/MuscleMap.jsx";
import { useStore } from "../lib/store.js";
import { findExercise } from "../data/exercises.js";
import { rangeStart } from "../lib/stats.js";
import { trainedMuscles } from "../lib/muscles.js";
import { haptic } from "../lib/haptics.js";

const ranges = [
  ["day", "Day", "Last 24 hours"], ["week", "Week", "Last 7 days"],
  ["month", "Month", "Last month"], ["half", "6 mo", "Last 6 months"], ["year", "Year", "Last year"],
];

export default function Muscles({ onBack }) {
  const { workouts, customExercises } = useStore();
  const [range, setRange] = useState("month");
  const [picked, pick] = useState(null);
  const { groups, regions } = useMemo(() => {
    const now = Date.now(), from = rangeStart(range, now);
    return trainedMuscles(workouts.filter(w => w.startedAt >= from && w.startedAt <= now),
      id => findExercise(id, customExercises));
  }, [workouts, customExercises, range]);
  const count = groups.reduce((n, g) => n + g.sets, 0);
  const group = groups.find((g) => g.id === picked);
  return (
    <Screen title="Sets by muscle" className="muscles-page" onBack={onBack}>
      <div className="range-pick" role="group" aria-label="Time range">
        {ranges.map(([id, label, description]) =>
          <button key={id} aria-label={description} aria-pressed={range === id} onClick={() => { haptic(); setRange(id); pick(null); }}>{label}</button>)}
      </div>
      <div className="range-total" aria-live="polite">
        <strong>{group?.sets ?? count}</strong>
        <span>{group?.name || "Working sets"}<small>{ranges.find(r => r[0] === range)[2]}</small></span>
        {group && <button className="text-btn" onClick={() => pick(null)}>Show all</button>}
      </div>
      <div className="lights" key={range}><MuscleMap regions={group ? group.regions : regions} label={group ? group.name + " " + group.sets : groups.length ? "Trained: " + groups.map((g) => g.name + " " + g.sets).join(", ") : "Nothing trained yet"} /></div>
      {groups.length ? <>
        <div className="heat-key" aria-hidden="true"><span>Fewer sets</span>{[1, 2, 3, 4].map((n) => <i key={n} className={"k" + n} />)}<span>More sets</span></div>
        <MuscleRows groups={groups} selected={picked} onSelect={(id) => { haptic(); pick(id); }} />
      </> : <p className="idle-note">No working sets in this range.</p>}
    </Screen>
  );
}
