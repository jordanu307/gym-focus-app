import { MuscleBalance } from "../components/Charts.jsx";
import WorkoutStory from "../components/WorkoutStory.jsx";
import { useState } from "react";
import Sheet, { Screen } from "../components/Sheet.jsx";
import TimelapsePlayer from "../components/TimelapsePlayer.jsx";
import RemoteClip from "../components/RemoteClip.jsx";
import MuscleMap, { MuscleRows } from "../components/MuscleMap.jsx";
import { trainedMuscles } from "../lib/muscles.js";
import Thumb from "../components/Thumb.jsx";
import { Avatar } from "../components/Cover.jsx";
import Grade from "../components/Grade.jsx";
import { gradeWorkout, letterFor } from "../lib/grade.js";
import { findExercise, fullName } from "../data/exercises.js";
import { useStore, deleteWorkout, saveRoutine, routineFromWorkout, setVisibility } from "../lib/store.js";
import { goalsReachedIn } from "../lib/goals.js";
import { deleteTimelapse } from "../lib/frames.js";
import { milePace, timedOnly, timedTotals, timedSetText, topRecords, doneSets, fmtDuration, fmtMiles, fmtNum, fmtWeight, fmtClock, workoutMs, workoutPace, workoutVolume } from "../lib/stats.js";
import { IconCheck, IconDots, IconNext, IconTrophyFill } from "../components/icons.jsx";

const TYPE_LABEL = { warmup: "W", drop: "D", failure: "F" };

export function setText(s, kind, unit) {
  if (kind === "time" || s.seconds > 0) {
    const pace = milePace(s);
    return <>{timedSetText(s)}{pace && <small className="interval-pace">{pace}/mi</small>}</>;
  }
  if (kind === "reps") return `${s.reps} reps`;
  return `${fmtWeight(s.weight || 0)} ${unit} × ${s.reps}`;
}

// Your own workout, or a friend's (remote = { w, history, owner }): a friend's is read-only.
export default function WorkoutDetail({ id, fresh, remote, onBack, nav }) {
  const { workouts: mineAll, customExercises, profile, goals } = useStore();
  const mine = !remote;
  const workouts = remote ? remote.history : mineAll;
  const w = remote ? remote.w : mineAll.find((x) => x.id === id);
  const who = remote ? remote.owner : { name: profile.name || "You", photo: profile.photo };
  const [story, showStory] = useState(!!fresh && mine);
  const [menu, setMenu] = useState(false);
  const [balance, setBalance] = useState(true);
  const [setsOpen, showSets] = useState(false);
  const [saved, setSaved] = useState(false);
  if (!w) return <Screen title="Workout" onBack={onBack}><p className="muted pad">{mine ? "This workout was deleted." : "This workout isn't shared with you anymore."}</p></Screen>;
  const find = (exId) => findExercise(exId, customExercises);
  const best = topRecords(w, workouts);
  const trained = trainedMuscles([w], find);
  const timed = timedTotals(w), pace = workoutPace(w), volume = workoutVolume(w, profile.unit);
  const justTimed = timedOnly(w);
  // A friend's grade is the one their own phone worked out (with their full history).
  const computed = gradeWorkout(w, workouts, find, mine ? profile : null);
  const g = !mine && w.grade != null ? { ...computed, score: w.grade, letter: letterFor(w.grade) } : computed;
  const won = mine ? goalsReachedIn(w, goals, workouts) : [];
  const prKeys = new Set(best.map((p) => p.exId));

  const remove = async () => {
    if (!confirm("Delete this workout and its timelapse? This can't be undone.")) return;
    if (w.timelapse) await deleteTimelapse(w.id, w.timelapse.chunks || 0).catch(() => {});
    deleteWorkout(w.id);
    onBack();
  };

  if (story) return <WorkoutStory w={w} g={g} history={workouts} won={won} find={find} unit={profile.unit} close={() => showStory(false)} />;
  return (
    <Screen className={fresh ? "recap fresh" : "recap"} title={fresh ? "Workout complete" : ""} label={w.title} onBack={onBack}
      right={mine && <button className="round-btn" onClick={() => setMenu(true)} aria-label="Workout options"><IconDots size={22} /></button>}>
      {mine && <button className="story-replay" aria-label="Play recap" onClick={() => showStory(true)}><span aria-hidden="true">▶ </span>Play recap</button>}
      <div className="detail-who">
        <Avatar name={who.name || who.username} photo={who.photo || who.avatar} size={44} />
        <div>
          <b>{who.name || who.username}</b>
          <span className="muted small">{new Date(w.startedAt).toLocaleString(undefined, { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
        </div>
      </div>
      <h1 className="display-lg">{w.title}</h1>
      <dl className="post-stats wide">
        <div><dt>Time</dt><dd>{justTimed ? fmtClock(timed.seconds * 1000) : fmtDuration(workoutMs(w))}</dd></div>
        {timed.miles > 0 && <div><dt>Miles</dt><dd>{fmtMiles(timed.miles)}</dd></div>}
        {pace && <div><dt>Pace</dt><dd>{pace}/mi</dd></div>}
        <div><dt>Sets</dt><dd>{doneSets(w)}</dd></div>
        {volume > 0 && <div><dt>Lifted</dt><dd>{fmtNum(volume)} {profile.unit}</dd></div>}
      </dl>
      {won.map((x) => <button key={x.id} className="goal-banner" onClick={() => nav.goal(x.id)}><IconCheck size={18} /><span><b>Goal reached</b>{find(x.exId).name}, {fmtWeight(x.weight)} {x.unit} × {x.reps}</span><IconNext size={16} /></button>)}
      {mine && w.timelapse?.frames > 0 && <TimelapsePlayer w={w} />}
      {!mine && w.video && <RemoteClip path={w.video} className="big" />}
      {mine && w.visibility === "private" && <p className="muted small private-note">Only you can see this workout.</p>}
      {mine && w.visibility !== "private" && w.timelapse?.clip === "shared" && w.timelapse.clipUntil && (
        <p className="muted small private-note">Friends can watch this timelapse until {new Date(w.timelapse.clipUntil).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}.</p>
      )}

      <button className="review-sets" onClick={() => showSets(true)}>Every set <span>{w.exercises.length} {w.exercises.length === 1 ? "exercise" : "exercises"} <IconNext size={17}/></span></button>
      <Grade g={g} find={find} brief={!mine} />

      {best.length > 0 && (
        <section className="card records-card">
          <h2 className="card-title">{best.length === 1 ? "New record" : "New records"}</h2>
          <ul className="record-list">
            {best.map((r) => <li key={r.exId}><IconTrophyFill size={20} className="pr-text" />
              <span><b>{fullName(find(r.exId))}</b>{r.label}</span><strong>{setText(r.set, find(r.exId).kind, w.unit)}</strong></li>)}
          </ul>
        </section>
      )}

      {trained.groups.some(g => g.id !== "cardio") && <section className="card trained-card">
        <div className="balance-head">
          <h2 className="card-title">Working sets</h2>
          <div role="group" aria-label="Muscle view">
            <button aria-pressed={balance} onClick={() => setBalance(true)}>Chart</button>
            <button aria-pressed={!balance} onClick={() => setBalance(false)}>Body</button>
          </div>
        </div>
        {balance ? <MuscleBalance groups={trained.groups}/> : <>
          <MuscleMap regions={trained.regions} label={"Trained: " + trained.groups.map((x) => x.name).join(", ")} />
          <MuscleRows groups={trained.groups.filter((x) => x.id !== "cardio")} />
        </>}
      </section>}
      {setsOpen && <Screen title="Every set" className="recap review-log" onBack={() => showSets(false)}>
        <div className="detail-ex">
          {w.exercises.map((ex) => {
            const e = find(ex.exId);
            const timed = e.kind === "time" || ex.sets.some(s => s.seconds > 0);
            const label = timed ? (ex.sets.some(s => s.miles > 0) ? "Time and distance" : "Time")
              : e.kind === "weight" ? "Weight and reps" : "Reps";
            let n = 0;
            return (
              <section key={ex.key} className="detail-ex-card">
                <button className="detail-ex-head" onClick={() => nav.exercise(ex.exId)}>
                  <Thumb e={e} size={44} />
                  <h3>{fullName(e)}</h3>
                  {prKeys.has(ex.exId) && <IconTrophyFill size={18} className="pr-text" />}
                  <IconNext size={18} className="chev" />
                </button>
                {ex.notes && <p className="ex-note-text">{ex.notes}</p>}
                <div className="set-head"><span>Set</span><span>{label}</span></div>
                <ol className="set-lines">
                  {ex.sets.map((s, i) => {
                    if (s.type !== "warmup") n++;
                    const before = i && s.doneAt && ex.sets[i - 1].doneAt ? Math.max(0, (s.doneAt - ex.sets[i - 1].doneAt) / 1000 - ((s.seconds || 0) + (s.reps || 0) * 3 + 10)) : null;
                    return <li key={s.key}><span className={"set-tag t-" + s.type}>{TYPE_LABEL[s.type] || n}</span><span>{setText(s, e.kind, w.unit)}</span>
                      {before != null && <span className="rest-after">{fmtClock(before * 1000)} rest</span>}</li>;
                  })}
                </ol>
              </section>
            );
          })}
        </div>

      </Screen>}
      {menu && (
        <Sheet title={w.title} onClose={() => setMenu(false)}>
          <ul className="menu">
            <li><button disabled={saved} onClick={() => { saveRoutine(routineFromWorkout(w)); setSaved(true); setMenu(false); }}>{saved ? "Saved as routine" : "Save as routine"}</button></li>
            <li><button onClick={() => { setVisibility(w.id, w.visibility === "private" ? "friends" : "private"); setMenu(false); }}>
              {w.visibility === "private" ? "Share with friends" : "Make private (only me)"}</button></li>
            <li><button className="danger" onClick={() => { setMenu(false); remove(); }}>Delete workout</button></li>
          </ul>
        </Sheet>
      )}
    </Screen>
  );
}
