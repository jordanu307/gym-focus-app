import DailyCoach from "../components/DailyCoach.jsx";
import { useEffect, useMemo } from "react";
import { haptic } from "../lib/haptics.js";
import { useStore } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { ago, allRecords, findPRs, fmtDuration, fmtNum, weekStart, workoutMs, workoutVolume } from "../lib/stats.js";
import { gradeWorkout, letterFor } from "../lib/grade.js";
import { useSocial, refreshSocial, fromRow } from "../lib/social.js";
import { Avatar } from "../components/Cover.jsx";
import AutoPlayer from "../components/AutoPlayer.jsx";
import RemoteClip from "../components/RemoteClip.jsx";
import WeeklyPace from "../components/WeeklyPace.jsx";
import Thumb from "../components/Thumb.jsx";
import { BoardRows, useBoard } from "./Leaderboard.jsx";
import { IconBell, IconCalendar, IconCheck, IconNext, IconPlus, IconTrophyFill, Logo } from "../components/icons.jsx";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function WeekTrack({ count, goal }) {
  const progress = Math.min(1, count / goal);
  // A lap starts at the top of the straight. Each lane fills with the weekly goal.
  return (
    <svg className="week-track" viewBox="0 0 168 128" aria-hidden="true">
      <g transform="rotate(-24 84 64)" fill="none">
        {[31, 37, 43, 49].map((r) => {
          const lane = `M84 ${64-r} h28 a${r} ${r} 0 0 1 0 ${2*r} h-56 a${r} ${r} 0 0 1 0 ${-2*r} Z`;
          return <g key={r} strokeWidth="4.5">
            <path d={lane} stroke="currentColor" opacity=".14" />
            <path d={lane} stroke="currentColor" pathLength="1" strokeDasharray={`${progress} 1`} />
          </g>;
        })}
        <path d="M84 11v24" stroke="currentColor" strokeWidth="2" />
      </g>
      <text x="84" y="71" textAnchor="middle" fill="currentColor">{Math.round(progress * 100)}%</text>
    </svg>
  );
}

// Your week, the leaderboard, and a feed of your workouts and your friends' workouts, newest first.
export default function Home({ nav, onStart, onOpenActive }) {
  const { workouts, profile } = useStore();
  const social = useSocial();
  useEffect(() => { refreshSocial(60e3); }, []);
  const feed = useMemo(() => {
    const friendById = new Map(social.friends.map((f) => [f.id, f]));
    const theirs = social.workouts.filter((r) => friendById.has(r.user_id)).slice(0, 40)
      .map((r) => ({ key: `f-${r.user_id}-${r.id}`, friend: friendById.get(r.user_id), w: fromRow(r) }));
    return [...workouts.map((w) => ({ key: w.id, w })), ...theirs].sort((a, b) => b.w.startedAt - a.w.startedAt);
  }, [workouts, social.friends, social.workouts]);
  const start = weekStart(Date.now());
  const trained = new Set(workouts.filter((w) => w.startedAt >= start).map((w) => new Date(w.startedAt).getDay()));
  const today = new Date().getDay();
  const week = workouts.filter((w) => w.startedAt >= start);
  const weekCount = week.length;
  const duration = week.reduce((sum, w) => sum + workoutMs(w), 0);
  const newRecords = allRecords(workouts).filter((r) => r.w.startedAt >= Date.now() - 7 * 864e5).length;
  const { rows, unit } = useBoard("grade");

  return (
    <section className="page home">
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

      <div className="week-strip">
        <button className="week-summary" onClick={nav.calendar} aria-label={`This week: ${weekCount} of ${profile.weekGoal} workouts. Open calendar`}>
          <span>
            <span className="week-label">This week <IconNext size={15} /></span>
            <span className="week-count">{weekCount}<small> / {profile.weekGoal}</small></span>
            <span className="week-caption">{weekCount >= profile.weekGoal ? "Goal reached" : "Workouts"}{duration > 0 && ` · ${fmtDuration(duration)}`}</span>
          </span>
          <WeekTrack count={weekCount} goal={profile.weekGoal} />
        </button>
        <ol>
          {DAYS.map((day, i) => {
            const date = new Date(start);
            date.setDate(date.getDate() + i);
            return (
              <li key={day} aria-current={i === today ? "date" : undefined}>
                <span>{day}</span>
                {trained.has(i) ? <b aria-label="Workout logged"><IconCheck size={16} /></b> : <i>{date.getDate()}</i>}
              </li>
            );
          })}
        </ol>
        <WeeklyPace profile={profile} workouts={workouts} />
      </div>

      <DailyCoach onOpenActive={onOpenActive} />

      {(workouts.length > 0 || social.friends.length > 0) && (
        <button className="lb-card" style={{ display: "block", width: "100%", textAlign: "left" }} onClick={nav.leaderboard}>
          <div className="card-head"><b className="card-title">Leaderboard</b><span className="muted small">By grade <IconNext size={14} /></span></div>
          <BoardRows rows={rows} metric="grade" unit={unit} limit={3} />
        </button>
      )}

      {!feed.length ? (
        <div className="empty-hero">
          <h2 className="display-md">No workouts yet</h2>
          <p className="muted">Log your first set to get started. You can film a timelapse as you go.</p>
          <button className="btn accent" onClick={() => { haptic(); onStart(); }}><IconPlus size={20} /> Start a workout</button>
        </div>
      ) : (
        <h2 className="section-title">{social.friends.length ? "Recent activity" : "Your workouts"}</h2>
      )}

      <div className="feed">
        {feed.map((it) => it.friend
          ? <FriendPost key={it.key} w={it.w} friend={it.friend} unit={profile.unit} onOpen={() => nav.friendWorkout(it.friend.id, it.w.id)} onPerson={() => nav.person(it.friend.id)} onExercise={nav.exercise} />
          : <Post key={it.key} w={it.w} profile={profile} workouts={workouts} onOpen={() => nav.workout(it.w.id)} onExercise={nav.exercise} />)}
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

// A friend's workout in the feed.
function FriendPost({ w, friend, unit, onOpen, onPerson, onExercise }) {
  const custom = useStore((s) => s.customExercises);
  const find = (id) => findExercise(id, custom);
  return (
    <article className="post">
      <header className="post-head">
        <button className="post-person" onClick={onPerson}>
          <Avatar name={friend.name || friend.username} photo={friend.avatar} />
          <div className="post-who">
            <b>{friend.name || friend.username}</b>
            <span>{ago(w.startedAt)}</span>
          </div>
        </button>
      </header>
      <button className="post-main" onClick={onOpen}>
        <h2>{w.title}</h2>
        <dl className="post-stats">
          {w.grade != null && <div><dt>Grade</dt><dd className="accent-text">{letterFor(w.grade)}</dd></div>}
          <div><dt>Time</dt><dd>{fmtDuration(workoutMs(w))}</dd></div>
          <div><dt>Volume</dt><dd>{fmtNum(workoutVolume(w, unit))} {unit}</dd></div>
        </dl>
      </button>
      {w.video && <RemoteClip path={w.video} />}
      <ul className="post-ex">
        {w.exercises.slice(0, 3).map((ex) => (
          <li key={ex.key}><button onClick={() => onExercise(ex.exId)}><Thumb e={find(ex.exId)} size={40} /><span>{ex.sets.length} {ex.sets.length === 1 ? "set" : "sets"} {fullName(find(ex.exId))}</span></button></li>
        ))}
      </ul>
      {w.exercises.length > 3 && <button className="see-more" onClick={onOpen}>See {w.exercises.length - 3} more exercise{w.exercises.length - 3 === 1 ? "" : "s"}</button>}
    </article>
  );
}
