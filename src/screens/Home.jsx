// Home: your week, today's workout, the leaderboard, then a feed of your workouts and your friends'.
import { ordinal, useBoard } from "./Leaderboard.jsx";
import Art from "../components/Art.jsx";
import { ScoreRing } from "../components/Grade.jsx";
import { setText } from "./WorkoutDetail.jsx";
import Responses from "../components/Responses.jsx";
import TryWorkout from "../components/TryWorkout.jsx";
import DailyCoach from "../components/DailyCoach.jsx";
import { Screen } from "../components/Sheet.jsx";
import { useEffect, useMemo, useState } from "react";
import { haptic } from "../lib/haptics.js";
import { useStore } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { bestSet, setKind, weekStreak, weeklyPace, workoutPace, fmtClock, timedOnly, timedTotals, fmtMiles, ago, allRecords, findPRs, fmtDuration, fmtNum, weekStart, workoutMs, workoutVolume } from "../lib/stats.js";
import { gradeWorkout } from "../lib/grade.js";
import { useSocial, refreshSocial, fromRow } from "../lib/social.js";
import { Avatar } from "../components/Cover.jsx";
import AutoPlayer from "../components/AutoPlayer.jsx";
import RemoteClip from "../components/RemoteClip.jsx";
import WeeklyPace from "../components/WeeklyPace.jsx";
import Thumb from "../components/Thumb.jsx";

import { IconBell, IconCalendar, IconCheck, IconNext, IconTrophyFill, Logo } from "../components/icons.jsx";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// One goal for the week: a picture, a thick bar, and how far along you are.
function Quest({ art, color, label, value, target, ...rest }) {
  const done = value >= target;
  return <button className="quest" {...rest}>
    <Art name={art} color={color} size={38} />
    <span><b>{label}</b><i className={"quest-bar q-" + color} aria-hidden="true"><i style={{ width: Math.min(100, (100 * value) / target) + "%" }} /></i></span>
    <strong className={done ? "done" : ""}>{value} / {target}</strong>
  </button>;
}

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
  const { rows } = useBoard("points");
  const streak = weekStreak(workouts), myRank = rows.findIndex((r) => r.me) + 1;

  return (
    <section className="page home">
      <header className="top">
        <Logo />
        <div className="top-actions">
          {streak > 0 && <button className="streak-pill" onClick={nav.calendar} aria-label={`${streak} week streak`}><Art name="flame" color="orange" size={26} />{streak}</button>}
          <button className="round-btn" onClick={nav.calendar} aria-label="Calendar"><IconCalendar size={25} /></button>
          <button className="round-btn" onClick={nav.activity} aria-label={`Activity${newRecords ? `, ${newRecords} new records` : ""}`}>
            <IconBell size={25} />{profile.recordAlerts !== false && newRecords > 0 && <i className="badge-dot" aria-hidden="true" />}
          </button>
        </div>
      </header>

      <div className="home-side">
      <div className="week-strip">
        <div className="week-heading">
          <h1>This week</h1>
          <WeeklyPace profile={profile} />
        </div>
        <ol className="week-days">
          {DAYS.map((day, i) => {
            const date = new Date(start);
            date.setDate(date.getDate() + i);
            return (
              <li key={day} aria-current={i === today ? "date" : undefined}>
                <span>{day}</span>
                {trained.has(i) ? <b aria-label="Workout logged"><IconCheck size={20} /></b> : <i>{date.getDate()}</i>}
              </li>
            );
          })}
        </ol>
        <div className="quests">
          <Quest art="dumbbell" color="violet" label="Workouts" value={weekCount} target={profile.weekGoal} onClick={nav.calendar}
            aria-label={`This week: ${weekCount} of ${profile.weekGoal} workouts. ${pace.workoutsStatus}. Open calendar`} />
          <Quest art="clock" color="orange" label="Minutes" value={minutes} target={minuteTarget} onClick={() => showTime(true)} aria-label={`${minutes} of ${minuteTarget} minutes. Open training time`} />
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

      {(workouts.length > 0 || social.friends.length > 0) && (
        <button className="tile board-tile" onClick={nav.leaderboard}>
          <Art name="trophy" color="yellow" size={42} />
          <span><b>Leaderboard</b>{rows.length > 1 && <small>You’re {ordinal(myRank)} this week</small>}</span>
          {rows.length > 1 && <span className="faces" aria-hidden="true">{rows.slice(0, 3).map((r) => <Avatar key={r.id} name={r.name} photo={r.photo} color={r.color} size={34} />)}</span>}
          <IconNext size={20} />
        </button>
      )}
      </div>

      <div className="home-main">
      {!feed.length ? (
        <div className="empty-hero">
          <Art name="dumbbell" color="violet" size={104} />
          <h2 className="display-md">No workouts yet</h2>
          <button className="btn accent" onClick={() => { haptic(); onStart(); }}>Start a workout</button>
        </div>
      ) : (
        <h2 className="section-title">{social.friends.length ? "Recent activity" : "Your workouts"}</h2>
      )}

      <div className="feed">
        {feed.map((it) => it.friend
          ? <FriendPost key={it.key} w={it.w} friend={it.friend} unit={profile.unit} onOpen={() => nav.friendWorkout(it.friend.id, it.w.id)} onPerson={() => nav.person(it.friend.id)} onExercise={nav.exercise} onStart={nav.start} />
          : <Post key={it.key} w={it.w} profile={profile} workouts={workouts} onOpen={() => nav.workout(it.w.id)} onExercise={nav.exercise} />)}
      </div>
      </div>
    </section>
  );
}


function Stats({ w, unit, score, records = 0 }) {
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
function Lifts({ w, find, onOpen, onExercise }) {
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

function Post({ w, profile, workouts, onOpen, onExercise }) {
  const custom = useStore((s) => s.customExercises);
  const find = (id) => findExercise(id, custom);
  const prs = new Set(findPRs(w, workouts).map((p) => p.exId)).size;
  const g = useMemo(() => gradeWorkout(w, workouts, find), [w, workouts]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <article className="post">
      <header className="post-head">
        <Avatar name={profile.name || "You"} photo={profile.photo} color={profile.color} />
        <div className="post-who"><b>{profile.name || "You"}</b><span>{ago(w.startedAt)}</span></div>
      </header>
      <button className="post-main" onClick={onOpen}>
        <h2>{w.title}</h2>
        <Stats w={w} unit={profile.unit} score={g.score} records={prs} />
      </button>
      {w.timelapse?.frames > 0 && <AutoPlayer w={w} />}
      <Lifts {...{ w, find, onOpen, onExercise }} />
      <Responses w={w} />
    </article>
  );
}

// A friend's workout in the feed.
function FriendPost({ w, friend, unit, onOpen, onPerson, onExercise, onStart }) {
  const custom = useStore((s) => s.customExercises);
  const find = (id) => findExercise(id, custom);
  return (
    <article className="post">
      <header className="post-head">
        <button className="post-person" onClick={onPerson}>
          <Avatar name={friend.name || friend.username} photo={friend.avatar} />
          <div className="post-who"><b>{friend.name || friend.username}</b><span>{ago(w.startedAt)}</span></div>
        </button>
      </header>
      <button className="post-main" onClick={onOpen}>
        <h2>{w.title}</h2>
        <Stats w={w} unit={unit} score={w.grade ?? null} />
      </button>
      {w.video && <RemoteClip path={w.video} />}
      <Lifts {...{ w, find, onOpen, onExercise }} />
      <TryWorkout w={w} onStart={onStart} />
      <Responses w={w} />
    </article>
  );
}
