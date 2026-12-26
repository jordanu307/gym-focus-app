// Which muscles you've trained lately: the body colored by how many sets each one got, and the counts.
import { useMemo, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import MuscleMap, { MuscleRows } from "../components/MuscleMap.jsx";
import { useStore } from "../lib/store.js";
import { findExercise } from "../data/exercises.js";
import { trainedMuscles } from "../lib/muscles.js";
import { haptic } from "../lib/haptics.js";

export const listOf = (names) => names.map((n) => n.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " or $1");

export default function Muscles({ onBack }) {
  const { workouts, customExercises } = useStore();
  const [days, setDays] = useState(30);
  const [picked, pick] = useState(null);
  const { groups, regions, idle } = useMemo(() => trainedMuscles(
    workouts.filter((w) => w.startedAt >= Date.now() - days * 864e5), (id) => findExercise(id, customExercises)), [workouts, customExercises, days]);
  const group = groups.find((g) => g.id === picked);
  return (
    <Screen title="Muscles" className="muscles-page" onBack={onBack}>
      <div className="range-pick" role="group" aria-label="Time range">
        {[[7, "Last 7 days"], [30, "Last 30 days"]].map(([n, label]) =>
          <button key={n} aria-pressed={days === n} onClick={() => { haptic(); setDays(n); pick(null); }}>{label}</button>)}
      </div>
      <div className="lights" key={days}><MuscleMap regions={group ? group.regions : regions} label={groups.length ? "Trained: " + groups.map((g) => g.name + " " + g.sets).join(", ") : "Nothing trained yet"} /></div>
      {groups.length ? <>
        <div className="heat-key" aria-hidden="true"><span>Fewer sets</span>{[1, 2, 3, 4].map((n) => <i key={n} className={"k" + n} />)}<span>More sets</span></div>
        <MuscleRows groups={groups} selected={picked} onSelect={(id) => { haptic(); pick(id); }} />
        {idle.length > 0 && <p className="idle-note">No {listOf(idle)} sets in the last {days} days.</p>}
      </> : <p className="idle-note">No sets in the last {days} days. Finish a workout and the muscles you trained will light up here.</p>}
    </Screen>
  );
}
