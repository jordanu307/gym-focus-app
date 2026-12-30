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
import { GoalCard } from "./Goals.jsx";
import { Avatar } from "../components/Cover.jsx";
import AutoPlayer from "../components/AutoPlayer.jsx";
import RemoteClip from "../components/RemoteClip.jsx";
import WeeklyPace from "../components/WeeklyPace.jsx";
import Thumb from "../components/Thumb.jsx";

import { IconBell, IconCalendar, IconCheck, IconNext, IconPlus, IconTrophyFill, Logo } from "../components/icons.jsx";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function Metric({ label, value, target, status, time }) {
  const progress = Math.min(100, 100 * value / target);
  const complete = status === "Goal met" || status === "Plan reached";
  return <span className={"metric" + (time ? " minutes" : "")}>
    <strong>{label}</strong>
    <span className="metric-ring">
      <svg viewBox="0 0 88 88" aria-hidden="true">
        <circle cx="44" cy="44" r="40" />
        {progress > 0 && <circle cx="44" cy="44" r="40" pathLength="100" strokeDasharray={progress + " 100"} />}
      </svg>
      <span><b>{value}</b><small>of {target}</small></span>
    </span>
    <span className={"metric-status" + (complete ? " met" : "")}>
      {complete && <IconCheck size={14} />}{status}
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
  const daily = DAYS.map((_, i) => week.reduce((ms, w) =>
    new Date(w.startedAt).getDay() === i ? ms + workoutMs(w) : ms, 0));
  const longestDay = Math.max(1, ...daily);
  const newRecords = allRecords(workouts).filter((r) => r.w.startedAt >= Date.now() - 7 * 864e5).length;
  const [timeView, showTime] = useState(false);
  const { minutes, count: weekCount } = pace;
  const timeStatus = pace.minutesStatus || (minutes >= minuteTarget ? "Plan reached" : `${minuteTarget - minutes} min to go`);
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
        <div className="week-overview">
          <div className="week-summary">
            <button onClick={nav.calendar} aria-label={`This week: ${weekCount} of ${profile.weekGoal} workouts. ${pace.workoutsStatus}. Open calendar`}>
              <Metric label="Workouts" value={weekCount} target={profile.weekGoal} status={pace.workoutsStatus} />
            </button>
            <button onClick={() => showTime(true)}>
              <Metric time label="Minutes" value={minutes} target={minuteTarget}
                status={timeStatus} />
            </button>
          </div>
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
        {timeView && <Screen title="Training time" className="training-time" onBack={() => showTime(false)}>
          <div className="card">
            <h2 className="card-title">This week</h2>
            <div className="week-total"><b>{minutes} min</b><span>of {minuteTarget} min {profile.weekMinutes ? "goal" : "planned"}</span></div>
            {DAYS.map((day, i) => (
              <div className="day-time" key={day} aria-current={i === today ? "date" : undefined}>
                <b>{day}</b>
                <span aria-hidden="true"><i style={{width: daily[i] / longestDay * 100 + "%"}} /></span>
                <span>{daily[i] ? fmtDuration(daily[i]) : "—"}</span>
              </div>
            ))}
            <p className="muted small">Includes time between sets.</p>
          </div>
          <h2 className="section-title">Workouts</h2>
          {week.length ? <div className="card time-list">{week.map(w =>
            <button key={w.id} onClick={() => nav.workout(w.id)}>
              <span>{w.title}<small>{new Date(w.startedAt).toLocaleDateString(undefined, {weekday:"short", month:"short", day:"numeric"})}</small></span>
              <b>{fmtDuration(workoutMs(w))}</b><IconNext size={18}/>
            </button>)}</div> : <p className="muted">No workouts yet this week.</p>}
        </Screen>}
      </div>

      <DailyCoach onOpenActive={onOpenActive} />
      <GoalCard nav={nav} />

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
    <div><dt>Time</dt><dd>{onlyTime ? fmtClock(seconds * 1000) : fmtDuration(workoutMs(w))}</dd></div>
    {miles != null && <div><dt>Miles</dt><dd>{fmtMiles(miles)}</dd></div>}
    {pace && <div><dt>Pace</dt><dd>{pace}/mi</dd></div>}
    {(!seconds || volume > 0) && <div><dt>Lifted</dt><dd>{fmtNum(volume)} {unit}</dd></div>}
  </>;
}

function Post({ w, profile, workouts, onOpen, onExercise }) {
  const custom = useStore((s) => s.customExercises);
  const find = (id) => findExercise(id, custom);
  const prs = new Set(findPRs(w, workouts).map((p) => p.exId)).size;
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
          <div><dt>Grade</dt><dd className="accent-text">{g.letter} <small>{g.score}/100</small></dd></div>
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
          {w.grade != null && <div><dt>Grade</dt><dd className="accent-text">{letterFor(w.grade)} <small>{w.grade}/100</small></dd></div>}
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
