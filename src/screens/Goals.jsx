import { useMemo, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import LoadArt, { plateText } from "../components/LoadArt.jsx";
import GoalChart from "../components/GoalChart.jsx";
import Thumb from "../components/Thumb.jsx";
import ExercisePicker from "../components/ExercisePicker.jsx";
import { IconCheck, IconNext, IconPlus } from "../components/icons.jsx";
import { useStore, saveGoal, deleteGoal } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { fmtWeight } from "../lib/stats.js";
import { alreadyDone, barWeight, canSetGoal, goalProgress, isYouth, liftsFor, loadStep, minReps, roundDown, setsToBeat, suggestTargets, usesBar } from "../lib/goals.js";
import { haptic } from "../lib/haptics.js";
import "./goals.css";

const WEEK = 7 * 864e5;
const day = (t, year) => new Date(t).toLocaleDateString(undefined, { month: "long", day: "numeric", ...(year && new Date(t).getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) });
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const goalText = (g) => `${fmtWeight(g.weight)} ${g.unit} × ${g.reps}`;

// What you could lift today for the goal's reps, rounded down to a weight you can load.
const today = (g, p, e) => Math.min(g.weight, Math.max(usesBar(e) && p.current ? Math.min(barWeight(g.unit), p.nowWeight) : 0, roundDown(p.nowWeight, loadStep(e, g.unit))));

// One line that sums up where a goal stands.
export function headline(p, g) {
  switch (p.status) {
    case "reached": return `Reached ${day(p.won.startedAt, true)}`;
    case "ready": return "You look ready to try it";
    case "start": return "Log this lift to begin";
    case "learning": return p.missing > 1 || p.recent.length < 2 ? `${plural(p.missing, "more session")} for a forecast` : "Keep logging for a forecast";
    case "flat": return "Holding steady lately";
    case "far": return "More than a year away at this pace";
    default: return `Around ${day(p.at, true)}`;
  }
}

function explain(p, g) {
  const rate = p.weekly ? `${fmtWeight(Math.round(p.weekly * 10) / 10)} ${g.unit} a week` : "";
  switch (p.status) {
    case "ready": return `Your recent sets suggest you can lift ${goalText(g)}. The goal is reached when you log that set.`;
    case "start": return "The forecast starts once you've logged a few working sets with weight.";
    case "learning": return p.recent.length >= 3 ? "Spotter needs sessions at least two weeks apart before it guesses a date." : "Spotter needs three sessions, at least two weeks apart, before it guesses a date.";
    case "flat": return "Your best sets have stayed about the same over the last 12 weeks. One of the sets below would move you forward.";
    case "far": return `You're gaining about ${rate}. A closer target may be more useful for now.`;
    default: return `You're gaining about ${rate}. Give or take ${plural(p.give, "week")}.`;
  }
}
const PACE = { ahead: "Ahead of your date", on: "On pace for your date", behind: "Behind your date" };

export function useGoals() {
  const { goals, workouts, customExercises } = useStore();
  return useMemo(() => goals.map((g) => ({ g, e: findExercise(g.exId, customExercises), p: goalProgress(g, workouts) }))
    .sort((a, b) => (a.p.status === "reached") - (b.p.status === "reached") || b.p.fraction - a.p.fraction || b.g.createdAt - a.g.createdAt), [goals, workouts, customExercises]);
}

// The goal you're closest to, on Home.
export function GoalCard({ nav }) {
  const list = useGoals();
  const lifts = useStore((s) => s.workouts.length);
  const open = list.filter((x) => x.p.status !== "reached");
  if (!open.length) return lifts ? (
    <button className="goal-invite" onClick={() => (list.length ? nav.goals() : nav.newGoal())}>
      <span><b>{list.length ? "All goals reached" : "Set a lift goal"}</b><small>{list.length ? "See them, or set the next one." : "Pick a weight and see when you'll get there."}</small></span><IconNext size={18} />
    </button>
  ) : null;
  const { g, e, p } = open[0], now = today(g, p, e);
  return (
    <section className="goal-home">
      <button className="goal-home-main" onClick={() => nav.goal(g.id)} aria-label={`Goal: ${fullName(e)} ${goalText(g)}. ${headline(p, g)}`}>
        <span className="goal-home-text">
          <small>{e.name}</small>
          <b>{fmtWeight(g.weight)} <i>{g.unit} × {g.reps}</i></b>
          <span>{headline(p, g)}</span>
        </span>
        <LoadArt e={e} now={now} goal={g.weight} unit={g.unit} small />
      </button>
      <button className="goal-home-all" onClick={nav.goals}>{open.length > 1 ? `All ${open.length} goals` : "All goals"} <IconNext size={14} /></button>
    </section>
  );
}

export default function GoalsScreen({ onBack, nav }) {
  const list = useGoals();
  const open = list.filter((x) => x.p.status !== "reached"), won = list.filter((x) => x.p.status === "reached");
  return (
    <Screen title="Goals" onBack={onBack} className="goals"
      right={list.length > 0 && <button className="round-btn" onClick={nav.newGoal} aria-label="New goal"><IconPlus size={22} /></button>}>
      {!list.length && (
        <div className="goals-empty">
          <LoadArt e={{ equipment: "Barbell" }} now={135} goal={225} unit="lb" />
          <h2>What are you building up to?</h2>
          <p>Pick a lift and a weight. Spotter shows what's left to add and when your logged sets say you'll get there.</p>
          <button className="btn accent wide" onClick={nav.newGoal}>Set a goal</button>
        </div>
      )}
      {open.map(({ g, e, p }) => (
        <button key={g.id} className="goal-row" onClick={() => nav.goal(g.id)}>
          <span className="goal-row-head"><b>{fullName(e)}</b><span>{goalText(g)}</span></span>
          <LoadArt e={e} now={today(g, p, e)} goal={g.weight} unit={g.unit} small />
          <span className="goal-row-foot"><b>{headline(p, g)}</b>{p.pace && <span className={"goal-pace " + p.pace}>{PACE[p.pace]}</span>}</span>
        </button>
      ))}
      {won.length > 0 && <h2 className="section-title">Reached</h2>}
      {won.map(({ g, e, p }) => (
        <button key={g.id} className="goal-won" onClick={() => nav.goal(g.id)}>
          <span className="goal-tick"><IconCheck size={17} /></span>
          <span><b>{fullName(e)}</b><small>{day(p.won.startedAt, true)}</small></span><strong>{goalText(g)}</strong>
        </button>
      ))}
    </Screen>
  );
}

export function GoalScreen({ id, onBack, nav }) {
  const { goals, workouts, customExercises, profile } = useStore();
  const [editing, setEditing] = useState(false);
  const g = goals.find((x) => x.id === id);
  if (!g) return <Screen title="Goal" onBack={onBack}><p className="muted pad">This goal was deleted.</p></Screen>;
  if (editing) return <GoalForm goal={g} onBack={() => setEditing(false)} onSaved={() => setEditing(false)} />;
  const e = findExercise(g.exId, customExercises), p = goalProgress(g, workouts), now = today(g, p, e), done = p.status === "reached";
  const text = usesBar(e) ? plateText(now, g.weight, g.unit) : null;
  const beat = done ? [] : setsToBeat(g, e, p, profile);
  const remove = () => { if (confirm("Delete this goal? Your workouts stay.")) { deleteGoal(g.id); onBack(); } };
  return (
    <Screen title={e.name} label={`${fullName(e)} goal`} onBack={onBack} className="goals"
      right={!done && <button className="text-btn" onClick={() => setEditing(true)}>Edit</button>}>
      <div className="goal-hero">
        <LoadArt key={g.weight + "/" + now} e={e} now={now} goal={g.weight} unit={g.unit} done={done} />
        <h2><b>{fmtWeight(g.weight)}</b> {g.unit} for {plural(g.reps, "rep")}</h2>
        {!done && p.current > 0 && <dl className="goal-gap">
          <div><dt>Today, estimated</dt><dd>{fmtWeight(now)} {g.unit}</dd></div>
          <div><dt>Still to add</dt><dd>{fmtWeight(Math.max(0, g.weight - now))} {g.unit}</dd></div>
        </dl>}
        {text && !done && p.current > 0 && text.toAdd && <p className="goal-plates">{text.on} on each side now. Add {text.toAdd}.</p>}
      </div>

      <section className={"goal-when " + p.status}>
        <h3>{headline(p, g)}</h3>
        {!done && <p>{explain(p, g)}</p>}
        {done && <button className="text-btn accent" onClick={() => nav.workout(p.won.id)}>See the workout</button>}
        {g.by && !done && <p className={"goal-pace " + (p.pace || "")}>{p.pace ? `${PACE[p.pace]}, ${day(g.by, true)}` : `Your date is ${day(g.by, true)}`}</p>}
      </section>

      {!done && <GoalChart p={p} unit={g.unit} />}

      {beat.length > 0 && <section className="goal-beat">
        <h3>Sets that beat your best</h3>
        <p>Your best recent set is {fmtWeight(p.best.weight)} {g.unit} × {p.best.reps}. Any one of these tops it.</p>
        <ul>{beat.map((s) => <li key={s.reps}><b>{fmtWeight(s.weight)}</b><span>{g.unit} × {s.reps}</span></li>)}</ul>
        <p className="goal-safe">Warm up first and stop if your form slips. Use a spotter or safety bars for heavy sets.</p>
      </section>}

      <button className="row-btn goal-link" onClick={() => nav.exercise(g.exId)}><Thumb e={e} size={36} />How to do it<IconNext size={18} /></button>
      {done && <button className="btn accent wide" onClick={() => nav.newGoal(g.exId)}>Set the next goal</button>}

      <details className="goal-how">
        <summary>How the forecast works</summary>
        <p>Spotter turns the best working set of each session into an estimated one-rep max: weight × (1 + reps ÷ 30), the Epley formula. That lets sets with different reps be compared, and it's less accurate above about 10 reps.</p>
        <p>The date follows a straight line through the last 12 weeks, with gains capped at 1.5% a week. Strength rarely moves in a straight line, so treat it as a guess. "Today" is an estimate too.</p>
        <p>Goals are saved on this phone.</p>
      </details>
      <button className="text-btn danger goal-delete" onClick={remove}>Delete goal</button>
    </Screen>
  );
}

// Choose the lift, the weight and the reps. The drawing and forecast follow along.
export function GoalForm({ goal, exId, onBack, onSaved }) {
  const { workouts, customExercises, profile } = useStore();
  const find = (id) => findExercise(id, customExercises);
  const lifts = useMemo(() => liftsFor(workouts, find), [workouts, customExercises]); // eslint-disable-line react-hooks/exhaustive-deps
  const unit = goal?.unit || profile.unit, least = minReps(profile), youth = isYouth(profile);
  const [lift, setLift] = useState(goal?.exId || exId || lifts[0]?.e.id || null);
  const [reps, setReps] = useState(goal?.reps || 5);
  const [weight, setWeight] = useState(goal?.weight || null); // null: use the first suggestion
  const [by, setBy] = useState(goal?.by ? localDay(goal.by) : "");
  const [picking, setPicking] = useState(false);
  const [problem, setProblem] = useState("");
  const e = lift && find(lift), step = e ? loadStep(e, unit) : 5;
  const current = useMemo(() => (lift ? goalProgress({ exId: lift, weight: 1e5, reps: 1, unit, createdAt: 0 }, workouts).current : 0), [lift, unit, workouts]);
  const ideas = e ? suggestTargets(current, reps, e, unit) : [];
  const value = weight ?? ideas[1] ?? ideas[0] ?? (e && usesBar(e) ? barWeight(unit) + 10 * step : 10 * step);
  const draft = { ...goal, exId: lift, weight: value, reps, unit, by: by ? new Date(by + "T12:00").getTime() : null, createdAt: goal?.createdAt || Date.now() };
  const p = e ? goalProgress({ ...draft, createdAt: Infinity }, workouts) : null;
  const had = e && alreadyDone(draft, workouts);
  const chips = lifts.slice(0, 6).map((x) => x.e);
  if (e && !chips.some((x) => x.id === e.id)) chips.unshift(e);
  const least_w = e && usesBar(e) ? barWeight(unit) : step;
  const move = (n) => { haptic(); setWeight(Math.max(least_w, Math.min(2000, (n > 0 ? Math.floor(value / step + 1e-6) + 1 : Math.ceil(value / step - 1e-6) - 1) * step))); };
  const save = () => {
    haptic("success");
    // Progress counts from here, or from the original start when you only adjust the target.
    const startMax = goal && goal.exId === lift && goal.startMax != null ? goal.startMax : current || null;
    onSaved(saveGoal({ ...draft, startMax, createdAt: goal && goal.exId === lift ? goal.createdAt : Date.now() }));
  };

  return (
    <Screen title={goal ? "Edit goal" : "New goal"} onBack={onBack} className="goals goal-form" dismiss={!goal}
      foot={<button className="btn accent wide" disabled={!e || had} onClick={save}>{goal ? "Save goal" : "Set goal"}</button>}>
      <h2 className="goal-q">Which lift?</h2>
      <div className="goal-lifts" role="group" aria-label="Lift">
        {chips.map((x) => <button key={x.id} aria-pressed={lift === x.id} onClick={() => { haptic(); setLift(x.id); setWeight(null); setProblem(""); }}><Thumb e={x} size={34} /><span>{x.name}</span></button>)}
        <button className="more" onClick={() => setPicking(true)}><IconPlus size={18} /><span>{chips.length ? "Another lift" : "Choose a lift"}</span></button>
      </div>
      {problem && <p role="alert" className="goal-problem">{problem}</p>}

      {e && <>
        <h2 className="goal-q">How much?</h2>
        <div className="goal-pick">
          <LoadArt key={lift} e={e} now={current ? today(draft, p, e) : 0} goal={value} unit={unit} />
          <div className="goal-dialer">
            <button onClick={() => move(-1)} disabled={value <= least_w} aria-label={`${step} ${unit} less`}>−</button>
            <strong aria-live="polite">{fmtWeight(value)}<small>{unit}</small></strong>
            <button onClick={() => move(1)} aria-label={`${step} ${unit} more`}>+</button>
          </div>
          {ideas.length > 0 && <div className="goal-ideas" role="group" aria-label="Suggested weights">
            {ideas.map((w) => <button key={w} className="chip" aria-pressed={value === w} onClick={() => { haptic(); setWeight(w); }}>{fmtWeight(w)} {unit}</button>)}
          </div>}
        </div>
        <div className="goal-line"><span><b>Reps</b>{youth && <small>Goals under 18 use five or more.</small>}</span>
          <span className="stepper"><button onClick={() => { haptic(); setReps(reps - 1); }} disabled={reps <= least} aria-label="One less rep">−</button><b>{reps}</b><button onClick={() => { haptic(); setReps(reps + 1); }} disabled={reps >= 12} aria-label="One more rep">+</button></span>
        </div>
        <label className="goal-line"><span><b>By a date</b><small>Optional</small></span>
          <input type="date" value={by} min={localDay(Date.now() + 864e5)} onChange={(ev) => setBy(ev.target.value)} /></label>

        <div className={"goal-preview" + (had ? " warn" : "")} role="status">
          {had ? <p><b>You've already done this.</b> Pick a bit more weight or another rep.</p>
            : <p><b>{headline(p, draft)}</b>{current > 0 ? `${explain(p, draft)}${p.pace ? ` ${PACE[p.pace]}.` : ""}` : "Log it a few times and the forecast appears."}</p>}
        </div>
      </>}
      {picking && <ExercisePicker multi={false} title="Choose a lift" onClose={() => setPicking(false)} onPick={(ids) => {
        const pick = ids.map(find).find(canSetGoal);
        if (pick) { setLift(pick.id); setWeight(null); setProblem(""); } else if (ids.length) setProblem("Goals need a lift logged with weight and reps. Pick a different one.");
        setPicking(false);
      }} />}
    </Screen>
  );
}
function localDay(t) { const d = new Date(t); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
