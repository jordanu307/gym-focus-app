// A finished workout, yours or a friend's: what you did, how it scored, and every set.
import { ask } from "../components/Ask.jsx";
import { useMemo, useState } from "react";
import { MuscleBalance } from "../components/Charts.jsx";
import WorkoutStory from "../components/WorkoutStory.jsx";
import Sheet, { Screen } from "../components/Sheet.jsx";
import TimelapsePlayer from "../components/TimelapsePlayer.jsx";
import RemoteClip from "../components/RemoteClip.jsx";
import Responses from "../components/Responses.jsx";
import MuscleMap from "../components/MuscleMap.jsx";
import Split from "../components/Split.jsx";
import Art from "../components/Art.jsx";
import Thumb from "../components/Thumb.jsx";
import { Avatar } from "../components/Cover.jsx";
import { ScoreRing, GradeRows, tone, TipList, TargetList } from "../components/Grade.jsx";
import { trainedMuscles } from "../lib/muscles.js";
import { gradeWorkout } from "../lib/grade.js";
import { findExercise, fullName } from "../data/exercises.js";
import HowNext from "../components/HowNext.jsx";
import TryWorkout from "../components/TryWorkout.jsx";
import { useStore, deleteWorkout, saveRoutine, routineFromWorkout, setShareVideo, setVisibility } from "../lib/store.js";
import { useAccount } from "../lib/account.js";
import { deleteTimelapse } from "../lib/frames.js";
import { milePace, timedOnly, timedTotals, timedSetText, topRecords, doneSets, fmtDuration, fmtMiles, fmtNum, fmtWeight, fmtClock, workoutMs, workoutPace, workoutVolume } from "../lib/stats.js";
import { IconDots, IconPlay, IconTrophyFill } from "../components/icons.jsx";

const TYPE_LABEL = { warmup: "W", drop: "D", failure: "F" };

export function setText(s, kind, unit) {
  if (kind === "time" || s.seconds > 0) {
    const pace = milePace(s);
    return <>{timedSetText(s)}{s.weight > 0 && ` with ${fmtWeight(s.weight)} ${unit}`}{pace && <small className="interval-pace">{pace}/mi</small>}</>;
  }
  if (kind === "reps") return `${s.reps} reps`;
  return `${fmtWeight(s.weight || 0)} ${unit} × ${s.reps}`;
}

// Your own workout, or a friend's (remote = { w, history, owner }): a friend's is read-only.
export default function WorkoutDetail({ id, fresh, remote, onBack, nav }) {
  const { user } = useAccount();
  const { workouts: mineAll, customExercises, profile } = useStore();
  const mine = !remote;
  const workouts = remote ? remote.history : mineAll;
  const w = remote ? remote.w : mineAll.find((x) => x.id === id);
  const who = remote ? remote.owner : { name: profile.name || "You", photo: profile.photo, color: profile.color };
  const [story, showStory] = useState(!!fresh && mine);
  const [menu, setMenu] = useState(false);
  const [saved, setSaved] = useState(false);
  const [seen, setSeen] = useState(false); // the check-in is only asked once, right after the workout
  if (!w) return <Screen title="Workout" onBack={onBack}><p className="muted pad">{mine ? "This workout was deleted." : "This workout isn't shared with you anymore."}</p></Screen>;
  const find = (exId) => findExercise(exId, customExercises);
  const best = topRecords(w, workouts);
  const trained = trainedMuscles([w], find);
  const lifted = trained.groups.filter((x) => x.id !== "cardio");
  const timed = timedTotals(w), pace = workoutPace(w), volume = workoutVolume(w, profile.unit);
  // A friend's score is the one their own phone worked out (with their full history).
  const computed = gradeWorkout(w, workouts, find, mine ? profile : null);
  const g = !mine && w.grade != null ? { ...computed, score: w.grade } : computed;
  const medals = new Map(best.map((r) => [r.set?.key, r.label]));

  const remove = async () => {
    if (!await ask({ title: "Delete this workout?", body: w.timelapse?.frames ? "Its timelapse goes too. You can’t undo this." : "You can’t undo this.", yes: "Delete" })) return;
    if (w.timelapse) await deleteTimelapse(w.id, w.timelapse.chunks || 0).catch(() => {});
    deleteWorkout(w.id);
    onBack();
  };

  if (story) return <WorkoutStory w={w} g={g} history={workouts} find={find} unit={profile.unit} fresh={!!fresh && !seen} close={() => { showStory(false); setSeen(true); }} />;
  return (
    <Screen className="workout-page" title={fresh ? "Workout complete" : ""} label={w.title} onBack={onBack}
      right={mine && <button className="round-btn" onClick={() => setMenu(true)} aria-label="Workout options"><IconDots size={26} /></button>}>
      <div className="detail-who">
        <Avatar name={who.name || who.username} photo={who.photo || who.avatar} color={who.color} size={46} />
        <div>
          <b>{who.name || who.username}</b>
          <span>{new Date(w.startedAt).toLocaleString(undefined, { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
        </div>
      </div>
      <h1 className="display-lg">{w.title}</h1>
      {w.notes && <p className="detail-notes">{w.notes}</p>}
      <dl className="stat-tiles">
        <Tile art="clock" color="orange" label="Time" value={timedOnly(w) ? fmtClock(timed.seconds * 1000) : fmtDuration(workoutMs(w))} />
        {timed.miles > 0 && <Tile art="target" color="blue" label="Miles" value={fmtMiles(timed.miles)} />}
        {pace && <Tile art="bolt" color="yellow" label="Pace" value={pace} unit="/mi" />}
        {volume > 0 && <Tile art="dumbbell" color="violet" label="Volume" value={fmtNum(volume)} unit={profile.unit} />}
        <Tile art="chart" color="blue" label="Sets" value={doneSets(w)} />
        {best.length > 0 && <Tile art="trophy" color="yellow" label={best.length === 1 ? "Record" : "Records"} value={best.length} />}
        {w.heart && <Tile art="heart" color="pink" label="Avg heart rate" value={w.heart.avg} unit="bpm" />}
      </dl>
      {mine && w.timelapse?.frames > 0 && <TimelapsePlayer w={w} />}
      {!mine && w.video && <RemoteClip path={w.video} className="big" />}
      {mine && w.visibility === "private" && <p className="muted small private-note">Only you can see this workout.</p>}
      {mine && w.visibility !== "private" && w.shareVideo && w.timelapse?.clip === "shared" && w.timelapse.clipUntil && (
        <p className="muted small private-note">Friends can watch this timelapse until {new Date(w.timelapse.clipUntil).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}.</p>
      )}
      {!mine && <TryWorkout w={w} onStart={nav.start} main />}
      <Responses w={w} />

      <section className={"box score-box tone-" + tone(g.score)}>
        <div className="score-top">
          <ScoreRing score={g.score} size={120} />
          <div><h2>Workout score</h2><p>{g.summary}</p></div>
        </div>
        {mine && g.parts.length > 0 && <GradeRows g={g} />}
        {mine && <button className="btn panel wide" onClick={() => showStory(true)}><IconPlay size={20} /> Play recap</button>}
      </section>

      {best.length > 0 && <section className="box record-box">
        <h2>{best.length === 1 ? "New record" : "New records"}</h2>
        <ul className="medals">{best.map((r) => <li key={r.exId}><Art name="medal" color="yellow" size={52} />
          <span><b>{fullName(find(r.exId))}</b><small>{r.label}</small></span><strong>{setText(r.set, find(r.exId).kind, w.unit)}</strong></li>)}</ul>
      </section>}

      {lifted.length > 0 && <Muscles trained={trained} groups={lifted} />}

      <section className="workout-log">
        <h2 className="section-title">Every set</h2>
        {w.exercises.map((ex) => <Exercise key={ex.key} ex={ex} e={find(ex.exId)} unit={w.unit} medals={medals} onOpen={() => nav.exercise(ex.exId)} />)}
      </section>

      {mine && (g.tips.length > 0 || g.next.length > 0) && <section className="box next-box">
        <div className="next-head"><h2>Next time</h2><HowNext /></div>
        <TargetList g={g} find={find} />
        <TipList tips={g.tips} />
      </section>}

      {menu && (
        <Sheet title={w.title} onClose={() => setMenu(false)}>
          <ul className="menu">
            <li><button disabled={saved} onClick={() => { saveRoutine(routineFromWorkout(w)); setSaved(true); setMenu(false); }}>{saved ? "Saved as routine" : "Save as routine"}</button></li>
            <li><button onClick={() => { setVisibility(w.id, w.visibility === "private" ? "friends" : "private"); setMenu(false); }}>
              {w.visibility === "private" ? "Share with friends" : "Make private (only me)"}</button></li>
            {user && w.visibility !== "private" && w.timelapse?.clip && <li><button onClick={() => { setShareVideo(w.id, !w.shareVideo); setMenu(false); }}>{w.shareVideo ? "Stop sharing the video" : "Share the video for 7 days"}</button></li>}
            <li><button className="danger" onClick={() => { setMenu(false); remove(); }}>Delete workout</button></li>
          </ul>
        </Sheet>
      )}
    </Screen>
  );
}

const Tile = ({ art, color, label, value, unit }) => <div className={"tint-" + color}><Art name={art} color={color} size={30} /><dt>{label}</dt><dd>{value}{unit && <small>{unit}</small>}</dd></div>;

function Muscles({ trained, groups }) {
  const [view, show] = useState(groups.length > 2 ? "Chart" : "Body"); // a chart needs three muscles to have a shape
  return <section className="box">
    <div className="band-head"><h2>Muscles</h2>
      <div className="mini-seg" role="group" aria-label="Muscle view">{["Chart", "Body"].map((v) =>
        <button key={v} aria-pressed={view === v} onClick={() => show(v)}>{v}</button>)}</div>
    </div>
    <div className="muscle-view">{view === "Chart" ? <MuscleBalance groups={trained.groups} />
      : <MuscleMap regions={trained.regions} label={"Trained: " + groups.map((x) => x.name).join(", ")} />}</div>
    <Split groups={groups} />
  </section>;
}

function Exercise({ ex, e, unit, medals, onOpen }) {
  const timed = ex.timed || e.kind === "time" || ex.sets.some((s) => s.seconds > 0);
  const label = timed ? (ex.sets.some((s) => s.miles > 0) ? "Time and distance" : "Time") : e.kind === "weight" ? "Weight and reps" : "Reps";
  const rests = useMemo(() => ex.sets.map((s, i) => (i && s.doneAt && ex.sets[i - 1].doneAt
    ? Math.max(0, (s.doneAt - ex.sets[i - 1].doneAt) / 1000 - ((s.seconds || 0) + (s.reps || 0) * 3 + 10)) : null)), [ex]);
  let n = 0;
  return <article className={"box log-ex mc-" + e.muscle}>
    {ex.superset && <span className={"superset-tag s-" + ex.superset}>Superset {ex.superset}</span>}
    <button className="log-head" onClick={onOpen}><Thumb e={e} size={60} /><h3>{fullName(e)}</h3></button>
    {ex.notes && <p className="log-note">{ex.notes}</p>}
    <table className="log-sets">
      <thead><tr><th>Set</th><th>{label}</th><th>{rests.some((r) => r != null) ? "Rest" : ""}</th></tr></thead>
      <tbody>{ex.sets.map((s, i) => {
        if (s.type !== "warmup") n++;
        const medal = medals.get(s.key);
        return <tr key={s.key} className={medal ? "best" : ""}>
          <td><span className={"set-tag t-" + s.type}>{TYPE_LABEL[s.type] || n}</span></td>
          <td><span className="log-val">{setText(s, timed ? "time" : e.kind, unit)}{s.rpe && <small className="log-rpe">RPE {s.rpe}</small>}{medal && <span className="log-medal" title={medal}><IconTrophyFill size={18} /><span className="sr-only">{medal}</span></span>}</span></td>
          <td>{rests[i] != null ? fmtClock(rests[i] * 1000) : ""}</td>
        </tr>;
      })}</tbody>
    </table>
  </article>;
}
