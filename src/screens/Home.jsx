import { useBoard } from "./Leaderboard.jsx";
import Responses from "../components/Responses.jsx";
import DailyCoach from "../components/DailyCoach.jsx";
import { Screen } from "../components/Sheet.jsx";
import { useEffect, useMemo, useState } from "react";
import { haptic } from "../lib/haptics.js";
import { useStore } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { weeklyPace, workoutPace, fmtClock, timedOnly, timedTotals, fmtMiles, ago, allRecords, findPRs, fmtDuration, fmtNum, weekStart, workoutMs, workoutVolume } from "../lib/stats.js";
import { gradeWorkout, letterFor } from "../lib/grade.js";
import { useSocial, refreshSocial, fromRow } from "../lib/social.js";
import { Avatar } from "../components/Cover.jsx";
import AutoPlayer from "../components/AutoPlayer.jsx";
import RemoteClip from "../components/RemoteClip.jsx";
import WeeklyPace from "../components/WeeklyPace.jsx";
import Thumb from "../components/Thumb.jsx";

import { IconBell, IconCalendar, IconCheck, IconNext, IconPlus, IconTrophyFill, Logo } from "../components/icons.jsx";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function Metric({ label, value, target, status, time }) {
  const progress = Math.min(100, 100 * value / target);
  return <span className={"metric" + (time ? " minutes" : "")}>
    <strong>{label}</strong>
    <span className="metric-ring">
      <svg viewBox="0 0 88 88" aria-hidden="true">
        <circle cx="44" cy="44" r="40" />
        {progress > 0 && <circle cx="44" cy="44" r="40" pathLength="100" strokeDasharray={progress + " 100"} />}
      </svg>
      <span><b>{value}</b><small>of {target}</small></span>
    </span>
    <span className={"metric-status" + (status === "Goal met" ? " met" : "")}>
      {status === "Goal met" && <IconCheck size={14} />}{status}
    </span>
  </span>;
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
  const pace = weeklyPace(workouts, profile);
  const minuteTarget = profile.weekMinutes || (profile.sessionMinutes || 45) * profile.weekGoal;
  const duration = week.reduce((sum, w) => sum + workoutMs(w), 0);
  const newRecords = allRecords(workouts).filter((r) => r.w.startedAt >= Date.now() - 7 * 864e5).length;
  const [timeView, showTime] = useState(false);
  const { minutes, count: weekCount } = pace;
  const timeStatus = pace.minutesStatus || (minutes >= minuteTarget ? "Plan reached" : "Planned time");
  const { rows } = useBoard("grade");

  return (
    <section className="page home">
      <header className="top">
        <Logo />
        <div className="pill-group">
          <button onClick={nav.calendar} aria-label="Calendar"><IconCalendar size={22} /></button>
          <span className="sep" aria-hidden="true" />
          <button onClick={nav.activity} aria-label={`Activity${newRecords ? `, ${newRecords} new records` : ""}`}>
            <IconBell size={22} />{profile.recordAlerts !== false && newRecords > 0 && <i className="badge-dot" aria-hidden="true" />}
          </button>
        </div>
      </header>

      <div className="week-strip">
        <div className="week-heading">
          <h1>This week</h1>
          <WeeklyPace profile={profile} />
        </div>
        <div className="week-summary">
          <button onClick={nav.calendar} aria-label={`This week: ${weekCount} of ${profile.weekGoal} workouts. ${pace.workoutsStatus}. Open calendar`}>
            <Metric label="Workouts" value={weekCount} target={profile.weekGoal} status={pace.workoutsStatus} />
          </button>
          <button onClick={() => showTime(true)}>
            <Metric time label="Minutes" value={minutes} target={minuteTarget}
              status={timeStatus} />
          </button>
        </div>
        {timeView && <Screen title="Training time" onBack={() => showTime(false)}>
          <h2 className="display-lg">{minutes} min this week</h2>
          <p className="muted">{profile.weekMinutes ? Math.max(0,profile.weekMinutes-minutes) + " min left to goal" : "Time from start to finish, including rests."}</p>
          {DAYS.map((day,i) => {
            const ms = week.filter(w => new Date(w.startedAt).getDay() === i).reduce((n,w) => n + workoutMs(w),0);
            return <div className="day-time" key={day}><b>{day}</b><progress max={duration || 1} value={ms} />{Math.floor(ms/60000)} min</div>;
          })}
          {week.map(w => <button key={w.id} className="set-row" onClick={() => nav.workout(w.id)}>{w.title}<b>{fmtDuration(workoutMs(w))} →</b></button>)}
        </Screen>}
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
      </div>

      <DailyCoach onOpenActive={onOpenActive} />

      {(workouts.length > 0 || social.friends.length > 0) && (
        <button className="lb-card" onClick={nav.leaderboard}>
          <div className="card-head"><b className="card-title"><IconTrophyFill size={17} /> Leaderboard</b><span className="muted small">By grade <IconNext size={14} /></span></div>
          {rows.length > 1 && <div className="podium-line">{rows.slice(0,3).map((row,i) =>
            <span key={row.id}>{i + 1} · {row.me ? "You" : row.name}</span>)}</div>}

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

function PostMetrics({ w, unit }) {
  const { seconds, miles } = timedTotals(w);
  const onlyTime = timedOnly(w);
  const pace = workoutPace(w);
  const volume = workoutVolume(w, unit);
  return <>
    <div><dt>{onlyTime ? "Timed sets" : "Time"}</dt><dd>{onlyTime ? fmtClock(seconds * 1000) : fmtDuration(workoutMs(w))}</dd></div>
    {miles != null && <div><dt>Miles</dt><dd>{fmtMiles(miles)}</dd></div>}
    {pace && <div><dt>Avg pace</dt><dd>{pace}/mi</dd></div>}
    {(!seconds || volume > 0) && <div><dt>Volume</dt><dd>{fmtNum(volume)} {unit}</dd></div>}
  </>;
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
          <PostMetrics w={w} unit={profile.unit} />
          {prs > 0 && <div><dt>Records</dt><dd className="pr-text"><IconTrophyFill size={17} /> {prs}</dd></div>}
        </dl>
      </button>
      {w.timelapse?.frames > 0 && <AutoPlayer w={w} />}
      <Responses w={w} />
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
          <PostMetrics w={w} unit={unit} />
        </dl>
      </button>
      {w.video && <RemoteClip path={w.video} />}
      <Responses w={w} />
      <ul className="post-ex">
        {w.exercises.slice(0, 3).map((ex) => (
          <li key={ex.key}><button onClick={() => onExercise(ex.exId)}><Thumb e={find(ex.exId)} size={40} /><span>{ex.sets.length} {ex.sets.length === 1 ? "set" : "sets"} {fullName(find(ex.exId))}</span></button></li>
        ))}
      </ul>
      {w.exercises.length > 3 && <button className="see-more" onClick={onOpen}>See {w.exercises.length - 3} more exercise{w.exercises.length - 3 === 1 ? "" : "s"}</button>}
    </article>
  );
}
