// One workout as a card: on Home, and in the list of all your workouts on your Profile.
import { useMemo, useState } from "react";
import { ScoreRing } from "./Grade.jsx";
import { setText } from "../screens/WorkoutDetail.jsx";
import Responses from "./Responses.jsx";
import AutoPlayer from "./AutoPlayer.jsx";
import Thumb from "./Thumb.jsx";
import WorkoutMenu from "./WorkoutMenu.jsx";
import { Avatar } from "./Cover.jsx";
import { useStore } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { ago, bestSet, findPRs, fmtClock, fmtDuration, fmtMiles, fmtNum, setKind, timedOnly, timedTotals, workoutMs, workoutPace, workoutVolume } from "../lib/stats.js";
import { gradeWorkout } from "../lib/grade.js";
import { haptic } from "../lib/haptics.js";
import { IconDots, IconLock, IconTrophyFill } from "./icons.jsx";

export function Stats({ w, unit, score, records = 0 }) {
  const { seconds, miles } = timedTotals(w), pace = workoutPace(w), volume = workoutVolume(w, unit);
  return <dl className="facts-row">
    <div><dt>Time</dt><dd>{timedOnly(w) ? fmtClock(seconds * 1000) : fmtDuration(workoutMs(w))}</dd></div>
    {miles != null && <div><dt>Miles</dt><dd>{fmtMiles(miles)}</dd></div>}
    {pace && <div><dt>Pace</dt><dd>{pace}/mi</dd></div>}
    {(!seconds || volume > 0) && <div><dt>Volume</dt><dd>{fmtNum(volume)} {unit}</dd></div>}
    {records > 0 && <div><dt>Records</dt><dd className="pr-text"><IconTrophyFill size={19} />{records}</dd></div>}
    {score != null && <ScoreRing score={score} size={56} />}
  </dl>;
}

// The best set of each exercise, not how many sets there were.
export function Lifts({ w, find, onOpen, onExercise }) {
  const more = w.exercises.length - 3;
  return <>
    <ul className="post-lifts">
      {w.exercises.slice(0, 3).map((ex) => {
        const e = find(ex.exId), best = bestSet(ex.sets);
        return <li key={ex.key}><button onClick={() => onExercise(ex.exId)}><Thumb e={e} size={58} /><span>{fullName(e)}</span>{best && <b>{setText(best, setKind(best, e), w.unit)}</b>}</button></li>;
      })}
    </ul>
    {more > 0 && <button className="see-more" onClick={onOpen}>See {more} more exercise{more === 1 ? "" : "s"}</button>}
  </>;
}

const fullDate = (at) => new Date(at).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric", ...(new Date(at).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });

// old: in the list of past workouts it shows the date instead of "2 days ago", and leaves out comments.
export default function Post({ w, profile, workouts, nav, old = false }) {
  const custom = useStore((s) => s.customExercises), [menu, open] = useState(false);
  const find = (id) => findExercise(id, custom);
  const prs = useMemo(() => new Set(findPRs(w, workouts).map((p) => p.exId)).size, [w, workouts]);
  const g = useMemo(() => gradeWorkout(w, workouts, find), [w, workouts]); // eslint-disable-line react-hooks/exhaustive-deps
  const onOpen = () => nav.workout(w.id);
  return (
    <article className="post">
      <header className="post-head">
        <Avatar name={profile.name || "You"} photo={profile.photo} color={profile.color} />
        <div className="post-who"><b>{profile.name || "You"}</b><span>{old ? fullDate(w.startedAt) : ago(w.startedAt)}{w.visibility === "private" && <IconLock size={15} aria-label="Only you can see this" />}</span></div>
        <button className="round-btn ghost" onClick={() => { haptic(); open(true); }} aria-label={`Options for ${w.title}`}><IconDots size={26} /></button>
      </header>
      <button className="post-main" onClick={onOpen}>
        <h2>{w.title}</h2>
        <Stats w={w} unit={profile.unit} score={g.score} records={prs} />
      </button>
      {w.timelapse?.frames > 0 && <AutoPlayer w={w} />}
      <Lifts w={w} find={find} onOpen={onOpen} onExercise={nav.exercise} />
      {!old && <Responses w={w} />}
      {menu && <WorkoutMenu w={w} nav={nav} onClose={() => open(false)} />}
    </article>
  );
}
