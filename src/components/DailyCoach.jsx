import { useAccount } from "../lib/account.js";
import Metrics from "./Metrics.jsx";
import { Plan } from "./WeeklyPace.jsx";
import { useState } from "react";
import { useStore, updateProfile, getState, startWorkout } from "../lib/store.js";
import { dayStart, metricsOf, parseMetrics } from "../lib/stats.js";
import { fillCoach, planToday } from "../lib/focus.js";
import { findExercise } from "../data/exercises.js";
import { stretches } from "../data/stretches.js";
import { haptic } from "../lib/haptics.js";
import { AIMS, BUILD, aimsOf, mainAim, phasesFor } from "../lib/goals.js";
import PushUps from "./PushUps.jsx";
import { useCheck } from "./CheckIn.jsx";
import { IconNext, IconCheck } from "./icons.jsx";
import { Equipment, WorkoutBuilder } from "./WorkoutBuilder.jsx";
import Art from "./Art.jsx";
import { WarmUpList } from "./WarmUp.jsx";
import SpotPicker from "./SpotPicker.jsx";
import SplitPicker from "./SplitPicker.jsx";
import { splitDays, splitName } from "../data/splits.js";
import { LEVELS } from "../data/levels.js";
import { myStyle, refreshPlan } from "../lib/plan.js";
import { lengthLabel } from "../lib/split.js";
import Thumb from "./Thumb.jsx";
import { spotsIn } from "../data/spots.js";
import Sheet, { Screen } from "./Sheet.jsx";
import { warmUpForExercises } from "../data/warmups.js";
import "./coach.css";

const locations = { home: "No equipment", db: "Dumbbells", gym: "Full gym" };

// Nothing starts picked. Tap an answer again to clear it. A list as the value means you can pick several.
export function Choices({ label, options, value, change, titled = false }) {
  const many = Array.isArray(value), on = (key) => (many ? value.includes(key) : value === key);
  return <div className="coach-options" role="group" aria-label={label}>
    {!titled && <h3>{label}</h3>}
    {Object.entries(options).map(([key, text]) =>
      <button key={key} aria-pressed={on(key)} onClick={() => { haptic(); change(many ? (on(key) ? value.filter((x) => x !== key) : [...value, key]) : on(key) ? undefined : key); }}>
        {text}{on(key) && <IconCheck size={16} />}
      </button>)}
  </div>;
}

// Three pages of questions, all optional. Skip moves on one page, and what you skip gets a safe default (fillCoach).
export function Setup({ profile, close, review, settings = false }) {
  const { workouts, customExercises } = useStore();
  const [draft, set] = useState({ ...profile.coach, aims: aimsOf(profile) });
  const [fields, change] = useState(metricsOf(profile));
  const { errors, age } = parseMetrics(fields);
  const [planning, editPlan] = useState(false), [splitting, editSplit] = useState(false);
  const [step, next] = useState(1);
  const choose = key => value => {
    if (key === "equipment" && value !== "gym") change({ ...fields, capacity: "" });
    set({ ...draft, [key]: value, ...(key === "equipment" ? { gear: undefined } : {}) });
  };
  const save = () => {
    const { aims, ...answers } = draft, metrics = { ...fields }, coach = fillCoach({ ...answers, goal: mainAim(aims) }, workouts, profile, id => findExercise(id, customExercises));
    for (const key of Object.keys(errors)) delete metrics[key];
    if (coach.equipment !== "gym") delete metrics.capacity;
    updateProfile({ metrics, aims, aim: coach.goal, coach: { ...coach, metrics, phase: phasesFor(age)[draft.phase] ? draft.phase : undefined }, trainingPromptSeen: true });
    haptic("success");
    refreshPlan(); // your answers become a week of routines
    review();
  };
  // Continue wakes up once something on the page is answered. Skip moves on without an answer.
  const answered = step === 3 || !!profile.coach || (step === 1 ? draft.aims.length || draft.experience || draft.pushups !== undefined : draft.equipment || draft.gear);
  return <Screen key={step} title={step + " of 3"} className="coach"
    right={!profile.coach && <button className="text-btn" onClick={() => { haptic(); step < 3 ? next(step + 1) : save(); }}>Skip</button>}
    onBack={step === 1 ? close : () => next(step - 1)}
    foot={<button className="btn wide accent" disabled={!answered || (step === 3 && !!Object.keys(errors).length)} onClick={step < 3 ? () => next(step + 1) : save}>
      {step < 3 ? "Continue" : settings ? "Save" : "See my workout"}</button>}>
    {step === 1 ? <>
      <h2 className="display-md">What are your goals?</h2>
      <Choices titled label="Goals" options={AIMS} value={draft.aims} change={choose("aims")} />
      <Choices label="Experience" options={LEVELS} value={draft.experience} change={choose("experience")} />
      <div className="coach-options"><h3>How many push-ups can you do?</h3></div>
      <PushUps value={draft.pushups} change={choose("pushups")} />
      {profile.coach && <button className="text-btn" onClick={() => { updateProfile({ coach: null }); close(); }}>Clear my answers</button>}
    </> : step === 2 ? <>
      <h2 className="display-md">Where do you train?</h2>
      <Choices label="Equipment" options={locations} value={draft.gear ? "" : draft.equipment} change={choose("equipment")} />
      <Equipment draft={draft} set={set} />
      <button className="set-row plan-row" onClick={() => editPlan(true)}>Weekly plan<span>{profile.weekGoal} × {lengthLabel(profile.sessionMinutes ?? 45)} <IconNext size={18} /></span></button>
      {profile.coach && <button className="set-row plan-row" onClick={() => { haptic(); editSplit(true); }}>Plan<span>{splitName(profile)} <IconNext size={18} /></span></button>}
      {splitting && <SplitPicker onClose={() => editSplit(false)} />}
      {planning && <Plan profile={profile} onClose={() => editPlan(false)} />}
    </> : <>
      <Metrics birthday={!!profile.birthday} fields={fields} errors={errors} change={change} gym={draft.equipment === "gym"} />
      <Choices label="Training phase" options={phasesFor(age)} value={draft.phase} change={choose("phase")} />
    </>}
  </Screen>;
}

// `focus` is the list of muscles to train (from the Goals page). Without it Spotter picks for you.
// `big` is the card at the top of the Workout tab, with its own Start button.
export default function DailyCoach({ onOpenActive, label, focus, big }) {
  const { active, workouts, profile, customExercises, routines } = useStore();
  const { check, update } = useCheck();
  const { user } = useAccount();
  const [screen, show] = useState(null);
  const [parts, pickParts] = useState(false);
  const onboarding = !label && !big && user && !profile.trainingPromptSeen && !profile.coach && !screen;
  const close = () => show(null);
  const review = () => show("plan");
  const aim = (list, splitDay) => update({ focus: list, splitDay, picks: [], order: undefined, rotation: 0 }), days = splitDays(profile);
  const openIt = () => { haptic(); if (focus) aim(focus); show(profile.coach ? "plan" : "setup"); };
  const find = id => findExercise(id, customExercises);
  const coach = profile.coach;
  if (active) return null;
  const plan = coach && planToday(workouts, profile, check, find, stretches, undefined, routines);
  const warmUp = plan ? warmUpForExercises(plan.exercises, find) : [];
  // Already trained today? Then this is the one after it.
  const which = workouts.some((w) => w.endedAt >= dayStart(Date.now())) ? "Next workout" : "Today’s workout";
  const begin = () => {
    if (getState().active || !plan.exercises.length) return;
    startWorkout(myStyle(plan));
    update({ picks: [], order: undefined, rotation: 0, splitDay: undefined });
    haptic("success");
    close();
    onOpenActive();
  };
  const train = check.focus || [], spots = spotsIn(train, check.spots ?? profile.spots);
  const toggle = id => { haptic(); aim(train.includes(id) ? train.filter(x => x !== id) : [...train, id]); };
  return <>
    {label ? <button className="btn accent wide" onClick={openIt}>{label}</button>
      : big ? <section className="today-card">
        <button className="today-open" onClick={openIt}>
          <span><b>{coach ? plan.name : "Get a workout made for you"}</b>{plan?.exercises.length > 0 && <small>{plan.exercises.length} exercises, {plan.estimate} min</small>}</span>{coach && <IconNext size={24} />}
          {plan?.exercises.length > 0 && <i className="move-strip" aria-hidden="true">{plan.exercises.slice(0, 6).map((x) => <Thumb key={x.exId} e={find(x.exId)} size={60} />)}</i>}</button>
        {(!coach || plan.exercises.length > 0) && <button className="btn accent wide" onClick={coach ? begin : openIt}>{coach ? `Start ${which.toLowerCase()}` : "Make my workout"}</button>}
      </section>
      : <button className="coach-card" onClick={openIt}>
        <Art name="dumbbell" color="yellow" size={46} />
        <span><b>{coach ? plan.name : "Get a workout made for you"}</b>{coach && <small>{which}</small>}
          {plan?.exercises.length > 0 && <i className="move-strip" aria-hidden="true">{plan.exercises.slice(0, 4).map((x) => <Thumb key={x.exId} e={find(x.exId)} size={44} />)}</i>}</span>
        <IconNext size={24} />
      </button>}
    {onboarding && <Setup profile={profile} close={() => updateProfile({ trainingPromptSeen: true })} review={review} />}
    {screen === "setup" && <Setup profile={profile} close={close} review={review} />}
    {screen === "plan" && plan && <Screen key="plan" title={which} className="coach" onBack={close}
      right={<button className="text-btn" onClick={() => show("setup")}>Edit</button>}
      foot={<button className="btn accent wide" onClick={plan.exercises.length ? begin : close}>
        {plan.exercises.length ? "Start workout" : "Done"}</button>}>
      <div className="train-today" role="group" aria-label="What to train">
        {days.length ? days.map((d) => <button key={d.name} aria-pressed={!train.length && plan.name === d.name} onClick={() => { haptic(); aim([], d.name); }}>{d.name}</button>)
          : <button aria-pressed={!train.length} onClick={() => { haptic(); aim([]); }}>Pick for me</button>}
        {BUILD.map(b => <button key={b.id} aria-pressed={train.includes(b.id)} onClick={() => toggle(b.id)}>{b.label}</button>)}
      </div>
      {train.length > 0 && <button className="set-row plan-row" onClick={() => { haptic(); pickParts(true); }}>Exact parts<span>{spots.length ? spots.length === 1 ? spots[0].label : spots.length + " picked" : "All"} <IconNext size={18} /></span></button>}
      {parts && <Sheet title="Exact parts" onClose={() => pickParts(false)} foot={<button className="btn accent wide" onClick={() => pickParts(false)}>Done</button>}>
        <SpotPicker muscles={train} value={spots.map((s) => s.id)} change={(list) => update({ spots: list, picks: [], order: undefined, rotation: 0 })} />
      </Sheet>}
      <h2 className="display-md">{plan.name}</h2>
      {!!plan.exercises.length && <p className="plan-size">{plan.exercises.length} exercises, {plan.estimate} min</p>}
      {(plan.exercises.length ? plan.notes : plan.reasons).map(reason => <p className="plan-note" key={reason}>{reason}</p>)}
      {check.pain && <button className="btn panel wide" onClick={() => { haptic(); update({ pain: false }); }}>I feel better</button>}
      {!!plan.exercises.length && <>
        <WarmUpList ids={warmUp} />
        <WorkoutBuilder {...{ plan, profile, check, update, find }} />
      </>}
    </Screen>}
  </>;
}
