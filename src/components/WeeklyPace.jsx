import { useState } from "react";
import { updateProfile } from "../lib/store.js";
import { weeklyPace, weeklySchedule } from "../lib/stats.js";
import { haptic } from "../lib/haptics.js";
import { IconNext } from "./icons.jsx";
import Sheet from "./Sheet.jsx";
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
  return (
    <Sheet title="Weekly plan" onClose={onClose} foot={<button className="btn accent wide" disabled={byTime && !valid} onClick={save}>
      {byTime && !valid ? "Enter weekly minutes" : `Save ${times(byTime ? sessions : goal)}${byTime ? " · " + planned + " min" : ""}`}
    </button>}>
      <div className="plan-mode">
        <button aria-pressed={!byTime} onClick={() => setByTime(false)}>Set a count</button>
        <button aria-pressed={byTime} onClick={() => setByTime(true)}>Suggest a plan</button>
      </div>
      {!byTime ? <>
        <Choice label="Workouts per week" value={goal} options={days} change={setGoal} />
        <p className="small muted">Track workouts only. Choose Suggest a plan to add a time goal and see how often to train.</p>
      </> : <>
        <Choice label="Available days" value={available} options={days} change={setAvailable} />
        <Choice label="Minutes per workout" value={session} options={[10, 15, 20, 30, 45, 60, 75, 90]} change={setSession} />
        <label className="set-row">Weekly minutes
          <input type="number" min="1" max="630" inputMode="numeric" value={minutes}
            onChange={e => setMinutes(e.target.value)} aria-invalid={!valid} />
        </label>
        {!valid ? <p className="small">Enter 1–630 whole minutes.</p> : <div className="plan-result" aria-live="polite">
          <b>Try {times(sessions)} a week</b>
          <p>{planned} minutes across {sessions} {sessions === 1 ? "day" : "days"}, up to {session} minutes each.</p>
          {shortfall > 0 && <p>Your schedule is {shortfall} min short of {minutes}. Save the smaller goal or change your availability.</p>}
        </div>}
      </>}
      <p className="small muted plan-note">Sunday to Saturday. On track means you’ve kept up with an evenly spaced plan through yesterday. Today still counts. Time includes rest between sets.</p>
    </Sheet>
  );
}

function Choice({ label, value, options, change }) {
  return <label className="set-row">{label}
    <select value={value} onChange={e => change(Number(e.target.value))}>
      {options.map(n => <option key={n} value={n}>{n}</option>)}
    </select>
  </label>;
}
