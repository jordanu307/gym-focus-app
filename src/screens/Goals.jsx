// What do you want to build? Tap muscles and a focus. It saves as you tap and shapes suggested workouts.
import { Screen } from "../components/Sheet.jsx";
import { BodyMuscles } from "../components/MusclePicker.jsx";
import DailyCoach from "../components/DailyCoach.jsx";
import { IconCheck } from "../components/icons.jsx";
import { useStore, updateProfile } from "../lib/store.js";
import { AIMS, BUILD, aimsOf, mainAim } from "../lib/goals.js";
import { SPOTS } from "../data/spots.js";
import SpotPicker from "../components/SpotPicker.jsx";
import { haptic } from "../lib/haptics.js";
import { offerPlan } from "../components/offerPlan.js";
import { useState } from "react";

export default function Goals({ onBack, onOpenActive }) {
  const { profile, active } = useStore();
  const build = profile.build || [], aims = aimsOf(profile), all = BUILD.every((b) => build.includes(b.id));
  const spots = profile.spots || [], [before] = useState(() => JSON.stringify([build, aims, spots]));
  const toggle = (id) => {
    haptic();
    const on = build.includes(id);
    updateProfile({ build: on ? build.filter((x) => x !== id) : [...build, id], ...(on ? { spots: spots.filter((s) => !SPOTS[id].some((x) => x.id === s)) } : {}) });
  };
  const toggleAll = () => { haptic(); updateProfile(all ? { build: [], spots: [] } : { build: BUILD.map((b) => b.id) }); };
  const pick = (id) => {
    haptic();
    const next = aims.includes(id) ? aims.filter((x) => x !== id) : [...aims, id], goal = mainAim(next);
    if (next.length) updateProfile({ aims: next, aim: goal, ...(profile.coach ? { coach: { ...profile.coach, goal } } : {}) }); // one always stays picked
  };
  return (
    <Screen title="Goals" className="goals-page" onBack={() => { onBack(); if (before !== JSON.stringify([build, aims, spots])) offerPlan(); }}
      foot={!active && <DailyCoach focus={build} label={profile.coach ? "See my workout" : "Make my workout"} onOpenActive={onOpenActive} />}>
      <h2 className="page-q">What do you want to build?</h2>
      <BodyMuscles value={build} parts={spots} onTap={toggle} />
      <div className="pick-grid" role="group" aria-label="Muscles to build">
        <Pick on={all} className="all" onClick={toggleAll}>All</Pick>
        {BUILD.map((b) => <Pick key={b.id} on={build.includes(b.id)} onClick={() => toggle(b.id)}>{b.label}</Pick>)}
      </div>
      {build.length > 0 && <>
        <h2 className="page-q">Any exact parts?</h2>
        <SpotPicker muscles={build} value={spots} change={(list) => updateProfile({ spots: list })} />
      </>}
      <h2 className="page-q">What are your goals?</h2>
      <div className="pick-grid one" role="group" aria-label="Goals">
        {Object.entries(AIMS).map(([id, label]) => <Pick key={id} on={aims.includes(id)} onClick={() => pick(id)}>{label}</Pick>)}
      </div>
    </Screen>
  );
}

const Pick = ({ on, onClick, className = "", children }) => <button className={"pick " + className} aria-pressed={on} onClick={onClick}>{children}<i aria-hidden="true">{on && <IconCheck size={16} />}</i></button>;
