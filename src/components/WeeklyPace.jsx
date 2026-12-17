import { useState } from "react";
import { updateProfile } from "../lib/store.js";
import { weeklyPace, weeklySchedule } from "../lib/stats.js";
import { haptic } from "../lib/haptics.js";
import { IconNext } from "./icons.jsx";
import { Screen } from "./Sheet.jsx";
import "./weekly.css";

const times = n => n + (n === 1 ? " workout" : " workouts");
const days = [1, 2, 3, 4, 5, 6, 7];

export default function WeeklyPace({ profile, workouts }) {
  const [editing, setEditing] = useState(false);
  const pace = weeklyPace(workouts, profile);
  const remaining = Math.max(0, profile.weekGoal - pace.count);
  return <>
    <button className="weekly-pace" onClick={() => { haptic(); setEditing(true); }} aria-haspopup="dialog">
      <span>
        <b>{pace.workoutsStatus}</b>
        <small>{remaining ? times(remaining) + " left" : times(pace.count) + " logged"} · {pace.daysLeft === 1 ? "Last day" : pace.daysLeft + " days left"}</small>
        {pace.minutesStatus && <small>{pace.minutes} / {profile.weekMinutes} min · {pace.minutesStatus}</small>}
      </span>
      <strong>Plan <IconNext size={15} /></strong>
    </button>
    {editing && <Plan profile={profile} onClose={() => setEditing(false)} />}
  </>;
}

export function Plan({ profile, onClose }) {
  const [goal, setGoal] = useState(profile.weekGoal);
  const [available, setAvailable] = useState(profile.availableDays ?? profile.weekGoal);
  const [session, setSession] = useState(profile.sessionMinutes ?? 45);
  const [minutes, setMinutes] = useState(String(profile.weekMinutes || profile.weekGoal * session));
  const valid = Number.isInteger(+minutes) && +minutes >= 1 && +minutes <= 630;
  const [byTime, setByTime] = useState(!!profile.weekMinutes);
  const { sessions, planned, shortfall } = weeklySchedule(+minutes, session, available);
  const save = () => {
    updateProfile({
      weekGoal: byTime ? sessions : goal, weekMinutes: byTime ? planned : null,
      availableDays: available, sessionMinutes: session,
    });
    haptic("success");
    onClose();
  };
  const count = byTime ? sessions : goal;
  const step = delta => { haptic(); setGoal(goal + delta); };
  return (
    <Screen className="week-edit" dismiss title="Weekly plan" onBack={onClose} foot={<button className="btn accent wide" disabled={byTime && !valid} onClick={save}>
      {byTime && !valid ? "Enter weekly minutes" : `Save ${times(byTime ? sessions : goal)}${byTime ? " · " + planned + " min" : ""}`}
    </button>}>
      <div className="plan-mode">
        <button aria-pressed={!byTime} onClick={() => setByTime(false)}>Workouts</button>
        <button aria-pressed={byTime} onClick={() => setByTime(true)} aria-label="By time">By time</button>
      </div>
      {byTime && <div className="plan-fields">
        <Choice label="Available days" value={available} options={days} change={setAvailable} />
        <Choice label="Minutes per workout" value={session} options={[10, 15, 20, 30, 45, 60, 75, 90]} change={setSession} />
        <label className="set-row">Weekly minutes
          <input type="number" min="1" max="630" inputMode="numeric" value={minutes}
            onChange={e => setMinutes(e.target.value)} aria-invalid={!valid} />
        </label>
      </div>}
      <section className="goal-dial" aria-live="polite">
        <h2>{byTime ? "Suggested week" : "Workouts per week"}</h2>
        <div className="goal-step">
          {!byTime && <button onClick={() => step(-1)} disabled={goal <= 1} aria-label="Fewer workouts">−</button>}
          <strong key={count}>{byTime && !valid ? "–" : count}</strong>
          {!byTime && <button onClick={() => step(1)} disabled={goal >= 7} aria-label="More workouts">+</button>}
        </div>
        {byTime && !valid ? <p>Enter 1–630 whole minutes.</p> : <>
          <div className="week-sketch" aria-hidden="true">{days.map(d => {
            const active = Math.round(d*count/7) > Math.round((d-1)*count/7);
            return <i key={d} className={active ? "train" : ""} />;
          })}</div>
          <div className="plan-result">
            <b>{times(count)}</b> · {byTime ? planned + " min" : (7-count) + " open " + (count === 6 ? "day" : "days")}
            {byTime && shortfall > 0 && <p>{shortfall} min short of your goal</p>}
          </div>
        </>}
      </section>
      <details className="pace-help"><summary>How does “on track” work?</summary>
        We spread your goal across Sunday to Saturday and check progress through yesterday. Rest between sets counts toward time.
      </details>
    </Screen>
  );
}

function Choice({ label, value, options, change }) {
  return <label className="set-row">{label}
    <select value={value} onChange={e => change(Number(e.target.value))}>
      {options.map(n => <option key={n} value={n}>{n}</option>)}
    </select>
  </label>;
}
