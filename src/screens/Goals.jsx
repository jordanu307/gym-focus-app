// What do you want to build? Tap muscles and a focus. It saves as you tap and shapes suggested workouts.
import { Screen } from "../components/Sheet.jsx";
import { BodyMuscles } from "../components/MusclePicker.jsx";
import DailyCoach from "../components/DailyCoach.jsx";
import { IconCheck } from "../components/icons.jsx";
import { useStore, updateProfile } from "../lib/store.js";
import { AIMS, BUILD } from "../lib/goals.js";
import { SPOTS } from "../data/spots.js";
import SpotPicker from "../components/SpotPicker.jsx";
import { haptic } from "../lib/haptics.js";
import { offerPlan } from "../components/offerPlan.js";
import { useState } from "react";

export default function Goals({ onBack, onOpenActive }) {
  const { profile, active } = useStore();
  const build = profile.build || [], aim = profile.coach?.goal || profile.aim;
  const spots = profile.spots || [], [before] = useState(() => JSON.stringify([build, aim, spots]));
  const toggle = (id) => {
    haptic();
    const on = build.includes(id);
    updateProfile({ build: on ? build.filter((x) => x !== id) : [...build, id], ...(on ? { spots: spots.filter((s) => !SPOTS[id].some((x) => x.id === s)) } : {}) });
  };
  const pick = (goal) => { haptic(); updateProfile({ aim: goal, ...(profile.coach ? { coach: { ...profile.coach, goal } } : {}) }); };
  return (
    <Screen title="Goals" className="goals-page" onBack={() => { onBack(); if (before !== JSON.stringify([build, aim, spots])) offerPlan(); }}
      foot={!active && <DailyCoach focus={build} label={profile.coach ? "See my workout" : "Make my workout"} onOpenActive={onOpenActive} />}>
      <h2 className="page-q">What do you want to build?</h2>
      <BodyMuscles value={build} parts={spots} onTap={toggle} />
      <div className="pick-grid" role="group" aria-label="Muscles to build">
        {BUILD.map((b) => <Pick key={b.id} on={build.includes(b.id)} onClick={() => toggle(b.id)}>{b.label}</Pick>)}
      </div>
      {build.length > 0 && <>
        <h2 className="page-q">Any exact parts?</h2>
        <SpotPicker muscles={build} value={spots} change={(list) => updateProfile({ spots: list })} />
      </>}
      <h2 className="page-q">What matters most?</h2>
      <div className="pick-grid one" role="group" aria-label="Main focus">
        {Object.entries(AIMS).map(([id, label]) => <Pick key={id} on={aim === id} onClick={() => pick(id)}>{label}</Pick>)}
      </div>
    </Screen>
  );
}

const Pick = ({ on, onClick, children }) => <button className="pick" aria-pressed={on} onClick={onClick}>{children}<i aria-hidden="true">{on && <IconCheck size={16} />}</i></button>;
