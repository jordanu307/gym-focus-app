import { useAccount } from "../lib/account.js";
import Metrics from "./Metrics.jsx";
import { Plan } from "./WeeklyPace.jsx";
import { useState } from "react";
import { useStore, updateProfile, getState, startWorkout } from "../lib/store.js";
import { dailyPlan, recentAreas, parseMetrics } from "../lib/stats.js";
import { findExercise } from "../data/exercises.js";
import { stretches } from "../data/stretches.js";
import { haptic } from "../lib/haptics.js";
import { AIMS } from "../lib/goals.js";
import { Screen } from "./Sheet.jsx";
import { useCheck } from "./CheckIn.jsx";
import { IconNext, IconCheck } from "./icons.jsx";
import { Equipment, WorkoutBuilder } from "./WorkoutBuilder.jsx";
import BodyMap from "./BodyMap.jsx";
import "../screens/recovery.css";
import "./coach.css";

const locations = { home: "Bodyweight", db: "Dumbbells", gym: "Full gym" };
const levels = { new: "Starting out", regular: "Train regularly" };

function Choices({ label, options, value, change }) {
  return <div className="coach-options" role="group" aria-label={label}>
    <h3>{label}</h3>
    {Object.entries(options).map(([key, text]) =>
      <button key={key} aria-pressed={value === key} onClick={() => { haptic(); change(key); }}>
        {text}{value === key && <IconCheck size={16} />}
      </button>)}
  </div>;
}

export function Setup({ profile, close, review, settings = false }) {
  const [draft, set] = useState(profile.coach || { goal: profile.aim, experience: "new", equipment: "home", pushups: false });
  const [fields, change] = useState(draft.metrics ?? { units: profile.unit === "lb" ? "us" : "metric" });
  const { errors, age } = parseMetrics(fields);
  const [planning, editPlan] = useState(false);
  const [step, next] = useState(1);
  const choose = key => value => {
    if (key === "equipment" && value !== "gym") change({ ...fields, capacity: "" });
    set({ ...draft, [key]: value, ...(key === "equipment" ? { gear: undefined } : {}) });
  };
  const save = () => {
    const metrics = { ...fields };
    if (draft.equipment !== "gym") delete metrics.capacity;
    updateProfile({ coach: { ...draft, metrics, phase: age >= 18 ? draft.phase : "base" }, trainingPromptSeen: true });
    haptic("success");
    review();
  };
  return <Screen key={step} title={step + " of 3"} className="coach"
    right={!profile.coach && <button className="text-btn" onClick={close}>Skip</button>}
    onBack={step === 1 ? close : () => next(step - 1)}
    foot={<button className="btn wide accent" disabled={!draft.goal || (step === 3 && !!Object.keys(errors).length)} onClick={step < 3 ? () => next(step + 1) : save}>
      {step < 3 ? "Continue" : settings ? "Save preferences" : "See today’s plan"} <IconNext size={18} /></button>}>
    {step === 1 ? <>
      <h2 className="display-md">What brings you here?</h2>
      <Choices label="Main goal" options={AIMS} value={draft.goal} change={choose("goal")} />
      <Choices label="Experience" options={levels} value={draft.experience} change={choose("experience")} />
      {profile.coach && <button className="text-btn" onClick={() => { updateProfile({ coach: null }); close(); }}>Clear training preferences</button>}
    </> : step === 2 ? <>
      <h2 className="display-md">Where do you train?</h2>
      <Choices label="Equipment available" options={locations} value={draft.gear ? "" : draft.equipment} change={choose("equipment")} />
      <Equipment draft={draft} set={set} />
      <Choices label="Are floor push-ups comfortable?" options={{ no: "No or unsure", yes: "Yes" }}
        value={draft.pushups ? "yes" : "no"} change={key => choose("pushups")(key === "yes")} />
      <button className="set-row plan-row" onClick={() => editPlan(true)}>Weekly plan<span>{profile.weekGoal} × {profile.sessionMinutes ?? 45} min <IconNext size={18} /></span></button>
      {planning && <Plan profile={profile} onClose={() => editPlan(false)} />}
    </> : <>
      <Metrics fields={fields} errors={errors} change={change} gym={draft.equipment === "gym"} />
      {age >= 18 && <>
        <Choices label="Current training phase" options={{ base: "Standard", cut: "Cut", bulk: "Bulk" }}
          value={draft.phase || "base"} change={choose("phase")} />
      </>}
    </>}
  </Screen>;
}

export default function DailyCoach({ onOpenActive, label }) {
  const { active, workouts, profile, customExercises } = useStore();
  const { check, update } = useCheck();
  const { user } = useAccount();
  const [screen, show] = useState(null);
  const onboarding = !label && user && !profile.trainingPromptSeen && !profile.coach && !screen;
  const [rear, flip] = useState(false);
  const close = () => show(null);
  const review = () => show("plan");
  const openIt = () => { haptic(); show(profile.coach ? "plan" : "setup"); };
  const find = id => findExercise(id, customExercises);
  const coach = profile.coach;
  if (active) return null;
  const plan = coach && dailyPlan(workouts, profile, check, find, stretches);
  const begin = () => {
    if (getState().active || !plan.exercises.length) return;
    startWorkout(plan);
    update({ picks: [], rotation: 0 });
    haptic("success");
    close();
    onOpenActive();
  };
  const toggle = id => {
    haptic();
    update({ sore: check.sore.includes(id) ? check.sore.filter(x => x !== id) : [...check.sore, id] });
  };
  return <>
    {label ? <button className="btn accent wide" onClick={openIt}>{label}</button>
      : <button className="coach-card" onClick={openIt}>
        <span><b>{coach ? "Today’s workout" : "Get a workout made for you"}</b>{plan && <span>{plan.name}</span>}</span>
        <IconNext size={22} />
      </button>}
    {onboarding && <Setup profile={profile} close={() => updateProfile({ trainingPromptSeen:true })} review={review} />}
    {screen === "setup" && <Setup profile={profile} close={close} review={review} />}
    {screen === "check" && <Screen key="check" title="Today’s check-in" className="coach recovery" onBack={review}
      foot={<button className="btn accent wide" onClick={review}>See updated plan</button>}>
      <Choices label="Last night’s sleep" options={{ "": "Skip", usual: "Usual or more", less: "Less" }}
        value={check.sleep} change={sleep => update({ sleep })} />
      <Choices label="Resting pulse" options={{ "": "Skip", usual: "Usual", higher: "Higher" }}
        value={check.pulse} change={pulse => update({ pulse })} />
      <Choices label="Any pain or injury?" options={{ no: "No", yes: "Yes" }}
        value={check.pain ? "yes" : "no"} change={key => update({ pain: key === "yes" })} />
      <h3>Where are you sore?</h3>
      <div className="rec-switch">{["Front", "Back"].map((label, i) =>
        <button key={label} aria-pressed={rear === !!i} onClick={() => flip(!!i)}>{label}</button>)}</div>
      <BodyMap rear={rear} selected={check.sore} toggle={toggle} history={recentAreas(workouts, find, stretches)} />
      {!!check.sore.length && <button className="text-btn" onClick={() => update({ sore: [] })}>Clear sore areas ({check.sore.length})</button>}
    </Screen>}
    {screen === "plan" && plan && <Screen key="plan" title="Today’s workout" className="coach" onBack={close}
      right={<button className="text-btn" onClick={() => show("setup")}>Edit</button>}
      foot={<button className="btn accent wide" onClick={plan.exercises.length ? begin : close}>
        {plan.exercises.length ? "Start suggested workout" : "Done"}</button>}>
      <h2 className="display-md">{plan.name}</h2>
      {!!plan.exercises.length && <p className="muted">{plan.exercises.length} exercises, {plan.estimate} min</p>}
      <button className="coach-check" onClick={() => show("check")}>
        <span>Check in</span><IconNext size={19} />
      </button>
      {(plan.exercises.length ? plan.notes : plan.reasons).map(reason => <p className="plan-note" key={reason}>{reason}</p>)}
      {!!plan.exercises.length && <WorkoutBuilder {...{ plan, profile, check, update, find }} />}
      {!!plan.exercises.length && <p className="safe-note">Warm up first. Stop if it hurts.</p>}
    </Screen>}
  </>;
}
