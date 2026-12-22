import TimedTotals from "../components/TimedTotals.jsx";
import WorkoutStory from "../components/WorkoutStory.jsx";
import { useState } from "react";
import Sheet, { Screen } from "../components/Sheet.jsx";
import TimelapsePlayer from "../components/TimelapsePlayer.jsx";
import RemoteClip from "../components/RemoteClip.jsx";
import { MuscleChart } from "../components/Targets.jsx";
import Thumb from "../components/Thumb.jsx";
import { Avatar } from "../components/Cover.jsx";
import Grade from "../components/Grade.jsx";
import { gradeWorkout, letterFor } from "../lib/grade.js";
import { findExercise, fullName } from "../data/exercises.js";
import { useStore, deleteWorkout, saveRoutine, routineFromWorkout, setVisibility } from "../lib/store.js";
import { goalsReachedIn } from "../lib/goals.js";
import { deleteTimelapse } from "../lib/frames.js";
import { milePace, timedOnly, timedSetText, doneSets, findPRs, fmtDuration, fmtNum, fmtWeight, fmtClock, workoutMs, workoutVolume, PR_LABELS, prValue } from "../lib/stats.js";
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
  const [saved, setSaved] = useState(false);
  if (!w) return <Screen title="Workout" onBack={onBack}><p className="muted pad">{mine ? "This workout was deleted." : "This workout isn't shared with you anymore."}</p></Screen>;
  const find = (exId) => findExercise(exId, customExercises);
  const prs = findPRs(w, workouts);
  const justTimed = timedOnly(w);
  // A friend's grade is the one their own phone worked out (with their full history).
  const computed = gradeWorkout(w, workouts, find, mine ? profile : null);
  const g = !mine && w.grade != null ? { ...computed, score: w.grade, letter: letterFor(w.grade) } : computed;
  const won = mine ? goalsReachedIn(w, goals, workouts) : [];
  const prKeys = new Set(prs.map((p) => p.exId));

  const remove = async () => {
    if (!confirm("Delete this workout and its timelapse? This can't be undone.")) return;
    if (w.timelapse) await deleteTimelapse(w.id, w.timelapse.chunks || 0).catch(() => {});
    deleteWorkout(w.id);
    onBack();
  };

  if (story) return <WorkoutStory w={w} g={g} prs={prs} won={won} find={find} unit={profile.unit} close={() => showStory(false)} />;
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
        <div><dt>{justTimed ? "Elapsed" : "Time"}</dt><dd>{justTimed ? fmtClock(workoutMs(w)) : fmtDuration(workoutMs(w))}</dd></div>
        {justTimed ? <div><dt>Exercises</dt><dd>{w.exercises.length}</dd></div>
          : <div><dt>Volume</dt><dd>{fmtNum(workoutVolume(w, profile.unit))} {profile.unit}</dd></div>}
        <div><dt>Sets</dt><dd>{doneSets(w)}</dd></div>
        {prs.length > 0 && <div><dt>Records</dt><dd className="pr-text"><IconTrophyFill size={18} /> {prs.length}</dd></div>}
      </dl>

      <TimedTotals workout={w} />
      {won.map((x) => <button key={x.id} className="goal-banner" onClick={() => nav.goal(x.id)}><IconCheck size={18} /><span><b>Goal reached</b>{find(x.exId).name}, {fmtWeight(x.weight)} {x.unit} × {x.reps}</span><IconNext size={16} /></button>)}
      {mine && w.timelapse?.frames > 0 && <TimelapsePlayer w={w} />}
      {!mine && w.video && <RemoteClip path={w.video} className="big" />}
      {mine && w.visibility === "private" && <p className="muted small private-note">Only you can see this workout.</p>}
      {mine && w.visibility !== "private" && w.timelapse?.clip === "shared" && w.timelapse.clipUntil && (
        <p className="muted small private-note">Friends can watch this timelapse until {new Date(w.timelapse.clipUntil).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}.</p>
      )}

      <div className="card"><Grade g={g} full={mine} find={find} brief={!mine} /></div>

      {prs.length > 0 && (
        <div className="card records-card">
          <h2 className="card-title">Records</h2>
          <ul className="prs">
            {[...new Set(prs.map((p) => p.exId))].map((exId) => (
              <li key={exId} className="record-entry"><b><IconTrophyFill size={18} className="pr-text" />{fullName(find(exId))}</b>
                {prs.filter(p => p.exId === exId).map(p => <div key={p.kind}><span>{PR_LABELS[p.kind]}</span><strong>{prValue(p,w.unit)}</strong></div>)}</li>
            ))}
          </ul>
        </div>
      )}

      <MuscleChart values={g.muscles} />
      <h2 className="section-title">Workout</h2>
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
