import { useMemo } from "react";
import { useStore } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { ago, allRecords, findPRs, fmtDuration, fmtNum, weekStart, workoutMs, workoutVolume } from "../lib/stats.js";
import { gradeWorkout } from "../lib/grade.js";
import { Avatar } from "../components/Cover.jsx";
import AutoPlayer from "../components/AutoPlayer.jsx";
import Thumb from "../components/Thumb.jsx";
import { BoardRows, useBoard } from "./Leaderboard.jsx";
import { IconBell, IconCalendar, IconCheck, IconNext, IconPlus, IconTrophyFill, Logo } from "../components/icons.jsx";

const LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

// Your week, the leaderboard, and a feed of workouts (friends' workouts join it with accounts).
export default function Home({ nav, onStart }) {
  const { workouts, profile } = useStore();
  const start = weekStart(Date.now());
  const trained = new Set(workouts.filter((w) => w.startedAt >= start).map((w) => new Date(w.startedAt).getDay()));
  const today = new Date().getDay();
  const weekCount = workouts.filter((w) => w.startedAt >= start).length;
  const newRecords = allRecords(workouts).filter((r) => r.w.startedAt >= Date.now() - 7 * 864e5).length;
  const { rows, unit } = useBoard("grade");

  return (
    <section className="page">
      <header className="top">
        <Logo />
        <div className="pill-group">
          <button onClick={nav.calendar} aria-label="Calendar"><IconCalendar size={22} /></button>
          <span className="sep" aria-hidden="true" />
          <button onClick={nav.activity} aria-label={`Activity${newRecords ? `, ${newRecords} new records` : ""}`}>
            <IconBell size={22} />{newRecords > 0 && <i className="badge-dot" aria-hidden="true" />}
          </button>
        </div>
      </header>

      <div className="week-strip" aria-label={`This week: ${weekCount} of ${profile.weekGoal} workouts`}>
        <div className="week-strip-head">
          <b>This week</b>
          <span className={weekCount >= profile.weekGoal ? "goal met" : "goal"}>{weekCount} of {profile.weekGoal} workouts</span>
        </div>
        <ol>
          {LETTERS.map((l, i) => (
            <li key={i} className={(trained.has(i) ? "hit" : "") + (i === today ? " today" : "") + (i > today ? " later" : "")}>
              <span>{l}</span>
              <i>{trained.has(i) && <IconCheck size={14} />}</i>
            </li>
          ))}
        </ol>
      </div>

      {workouts.length > 0 && (
        <button className="lb-card" style={{ display: "block", width: "100%", textAlign: "left" }} onClick={nav.leaderboard}>
          <div className="card-head"><b className="card-title">Leaderboard</b><span className="muted small">By grade <IconNext size={14} /></span></div>
          <BoardRows rows={rows} metric="grade" unit={unit} limit={3} />
        </button>
      )}

      {!workouts.length ? (
        <div className="empty-hero">
          <h2 className="display-md">No workouts yet</h2>
          <p className="muted">Log your sets, prop your phone up, and your workout shows up here with a timelapse and a grade.</p>
          <button className="btn accent" onClick={onStart}><IconPlus size={20} /> Start a workout</button>
        </div>
      ) : (
        <div className="rule-label"><span>Your workouts</span></div>
      )}

      <div className="feed">
        {workouts.map((w) => <Post key={w.id} w={w} profile={profile} workouts={workouts} onOpen={() => nav.workout(w.id)} onExercise={nav.exercise} />)}
      </div>
    </section>
  );
}

function Post({ w, profile, workouts, onOpen, onExercise }) {
  const custom = useStore((s) => s.customExercises);
  const find = (id) => findExercise(id, custom);
  const prs = findPRs(w, workouts).length;
  const g = useMemo(() => gradeWorkout(w, workouts, find), [w, workouts]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <article className="post">
      <header className="post-head">
        <Avatar name={profile.name || "You"} photo={profile.photo} />
        <div className="post-who">
          <b>{profile.name || "You"}</b>
          <span>{ago(w.startedAt)}</span>
        </div>
      </header>
      <button className="post-main" onClick={onOpen}>
        <h2>{w.title}</h2>
        <dl className="post-stats">
          <div><dt>Grade</dt><dd className="accent-text">{g.letter}</dd></div>
          <div><dt>Time</dt><dd>{fmtDuration(workoutMs(w))}</dd></div>
          <div><dt>Volume</dt><dd>{fmtNum(workoutVolume(w, profile.unit))} {profile.unit}</dd></div>
          {prs > 0 && <div><dt>Records</dt><dd className="pr-text"><IconTrophyFill size={17} /> {prs}</dd></div>}
        </dl>
      </button>
      {w.timelapse?.frames > 0 && <AutoPlayer w={w} />}
      <ul className="post-ex">
        {w.exercises.slice(0, 3).map((ex) => (
          <li key={ex.key}><button onClick={() => onExercise(ex.exId)}><Thumb e={find(ex.exId)} size={40} /><span>{ex.sets.length} {ex.sets.length === 1 ? "set" : "sets"} {fullName(find(ex.exId))}</span></button></li>
        ))}
      </ul>
      {w.exercises.length > 3 && <button className="see-more" onClick={onOpen}>See {w.exercises.length - 3} more exercise{w.exercises.length - 3 === 1 ? "" : "s"}</button>}
    </article>
  );
}
