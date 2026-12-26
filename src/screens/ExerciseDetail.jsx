import { useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import { Targets } from "../components/Targets.jsx";
import FormDemo from "../components/FormDemo.jsx";
import { EquipIcon } from "../components/Motion.jsx";
import { cuesFor } from "../components/HowTo.jsx";
import { ProgressLine } from "../components/Charts.jsx";
import { useStore } from "../lib/store.js";
import { findExercise, fullName, muscleName } from "../data/exercises.js";
import { mileTimes, exerciseHistory, fmtClock, fmtNum, fmtWeight, records } from "../lib/stats.js";
import { goalText, headline, useGoals } from "./Goals.jsx";
import { canSetGoal } from "../lib/goals.js";
import { IconNext } from "../components/icons.jsx";
import { setText } from "./WorkoutDetail.jsx";

const CHARTS = {
  weight: [
    { id: "bestE1rm", label: "Est. 1RM" },
    { id: "heaviest", label: "Heaviest" },
    { id: "volume", label: "Volume" },
  ],
  reps: [{ id: "mostReps", label: "Most reps" }],
  time: [],
};

// Records, a progress chart and every session for one exercise.
export default function ExerciseDetail({ id, onBack, nav }) {
  const { workouts, customExercises, profile } = useStore();
  const e = findExercise(id, customExercises);
  const u = profile.unit;
  const r = records(workouts, id, u);
  const hist = exerciseHistory(workouts, id, u);
  const miles = e.kind === "time" ? mileTimes(hist) : [];
  const goal = useGoals().find((x) => x.g.exId === id && x.p.status !== "reached");
  const charts = CHARTS[e.kind];
  const [view, setView] = useState("How to");
  const [metric, setMetric] = useState(charts[0]?.id);
  const fmt = (v) => (metric === "mostReps" ? `${v} reps` : `${fmtNum(v)} ${u}`);

  return (
    <Screen title={e.name} label={fullName(e)} onBack={onBack} className="exercise-view">
      <div className="exercise-tabs">
        {["How to", "Progress", "History"].map(v =>
          <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{v}</button>)}
      </div>
      {view === "How to" ? <div className="ex-hero">
        <FormDemo e={e} />
        <h2>{e.name}</h2>
        <p className="ex-tags">
          <span className="tag"><i className={"dot bg-" + e.muscle} />{e.target || muscleName(e.muscle)}</span>
          {e.equipment && <span className="tag"><EquipIcon equipment={e.equipment} />{e.equipment}</span>}
          <span className="tag">{e.compound ? "Compound" : "Isolation"}</span>
        </p>
        <Targets e={e} />
        <ol className="cues">{cuesFor(e).map((c) => <li key={c}>{c}</li>)}</ol>
      </div> : !r.sessions ? (
        <div className="first-session">
          <Targets e={e} />
          <h2>No workouts logged yet</h2>
          <p>Your {view.toLowerCase()} starts with the first saved set.</p>
          <button className="btn panel wide" onClick={() => setView("How to")}>View exercise</button>
        </div>
      ) : view === "Progress" ? (
        <>
          {canSetGoal(e) && <button className="goal-invite" onClick={() => (goal ? nav.goal(goal.g.id) : nav.newGoal(id))}>
            <span><b>{goal ? `Goal: ${goalText(goal.g)}` : "Set a goal"}</b><small>{goal ? headline(goal.p, goal.g) : "See when you'd get there."}</small></span><IconNext size={18} />
          </button>}
          {miles.length > 1 && <div className="card">
            <h2 className="card-title">Mile times</h2>
            <ProgressLine points={miles} lowerIsBetter format={seconds => fmtClock(seconds * 1000)} />
          </div>}
          {charts.length > 0 && (
            <div className="card progress-card">
              {charts.length > 1 && (
                <div className="seg-chips" role="tablist">
                  {charts.map((c) => <button key={c.id} role="tab" aria-selected={metric === c.id} className={"chip" + (metric === c.id ? " solid" : "")} onClick={() => setMetric(c.id)}>{c.label}</button>)}
                </div>
              )}
              {e.kind === "reps" && <h2 className="card-title">Most reps per workout</h2>}
              <ProgressLine points={hist.map((h) => ({ at: h.at, value: h[metric] }))} format={fmt} />
            </div>
          )}

          {e.kind === "weight" && metric === "bestE1rm" && <details className="estimate-note">
            <summary>How is 1RM estimated?</summary>
            <p>Spotter uses the Epley formula to estimate your one-rep max from each set. Weight × (1 + reps ÷ 30).</p>
          </details>}
          <div className="records-heading">
            <h2>Personal bests</h2>
            <span>{r.sessions} {r.sessions === 1 ? "workout" : "workouts"}</span>
          </div>
          <dl className="stat-grid">
            {e.kind === "weight" && <>
              <div><dt>Heaviest</dt><dd>{fmtWeight(r.heaviest)}<small>{u}</small></dd></div>
              <div><dt>Best est. 1RM</dt><dd>{fmtNum(r.bestE1rm)}<small>{u}</small></dd></div>
              <div><dt>Best set volume</dt><dd>{fmtNum(r.bestSetVolume)}<small>{u}</small></dd></div>
            </>}
            {e.kind !== "time" && <div><dt>Most reps</dt><dd>{r.mostReps}</dd></div>}
            {e.kind === "time" && <div><dt>Longest</dt><dd>{fmtClock(r.longest * 1000)}</dd></div>}
            {miles.length > 0 && <div><dt>Fastest mile</dt><dd>{fmtClock(Math.min(...miles.map(p => p.value)) * 1000)}</dd></div>}
          </dl>
        </>
      ) : (
          <ul className="history">
            {[...hist].reverse().map((h) => {
              const w = workouts.find((x) => x.id === h.id);
              return (
                <li key={h.id}>
                  <button onClick={() => nav.workout(h.id)}>
                    <span className="hist-head"><b>{w?.title}</b><span className="muted small">{new Date(h.at).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span></span>
                    <span className="hist-sets">{h.sets.map((s, i) => <span key={i}>{setText(s, e.kind, h.unit)}</span>)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
      )}
    </Screen>
  );
}
