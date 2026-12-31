import { useMemo, useState } from "react";
import { useStore } from "../lib/store.js";
import EditProfile from "../components/EditProfile.jsx";
import { useSocial } from "../lib/social.js";
import { SignInCard } from "../components/Account.jsx";
import { findExercise } from "../data/exercises.js";
import Muscles from "./Muscles.jsx";
import MuscleMap from "../components/MuscleMap.jsx";
import { trainedMuscles } from "../lib/muscles.js";
import { weeks, weekStreak, weekStart, weekSummary, rangeStart, shiftDays, workoutMs, fmtDuration, fmtNum } from "../lib/stats.js";
import { DayStack, WeekBars, MuscleTime } from "../components/Charts.jsx";
import Cover, { Avatar } from "../components/Cover.jsx";
import { haptic } from "../lib/haptics.js";
import { IconBack, IconCalendar, IconDumbbell, IconMedal, IconNext, IconSettings, IconTarget } from "../components/icons.jsx";

const compact = new Intl.NumberFormat("en", { notation:"compact", maximumFractionDigits:1 });
const METRICS = [
  { id: "ms", label: "Time", head: fmtDuration, axis: fmtDuration },
  { id: "volume", label: "Lifted", head: (v, u) => `${fmtNum(v)} ${u}`, axis: compact.format },
  { id: "reps", label: "Reps", head: v => `${fmtNum(v)} reps`, axis: compact.format },
];

export default function Profile({ nav }) {
  const { profile, workouts, customExercises } = useStore();
  const find = (id) => findExercise(id, customExercises);
  const [view, setView] = useState("stats");
  const [sheet, setSheet] = useState(null); // "edit" | "muscles"
  const social = useSocial();
  const requests = social.incoming.length;
  const streak = weekStreak(workouts);
  const month = useMemo(() => trainedMuscles(workouts.filter((w) => w.startedAt >= rangeStart("month")), find), [workouts, customExercises]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = profile.name || "You";
  const show = (v) => { if (view !== v) haptic(); setView(v); };

  return (
    <section className="page profile-page">
      <header className="top">
        <h1 className="title">Profile</h1>
        <button className="round-btn" onClick={nav.settings} aria-label="Settings"><IconSettings size={24} /></button>
      </header>

      <div className="profile-intro">
        <div className="profile-summary">
          <Avatar name={name} photo={profile.photo} size={88} />
          <div className="me-right">
            <div className="me-name"><b>{name}</b>{profile.username && <span>@{profile.username}</span>}</div>
            <dl className="me-stats">
              <div><dt>Workouts</dt><dd>{workouts.length}</dd></div>
              <div><dt>Friends</dt><dd>{social.friends.length}</dd></div>
              <div><dt>Streak</dt><dd>{streak} {streak === 1 ? "week" : "weeks"}</dd></div>
            </dl>
          </div>
        </div>
        <div className="two-btns">
          <button className="btn panel" onClick={() => setSheet("edit")}>Edit profile</button>
          <button className="btn accent" onClick={nav.friends}>{social.friends.length ? "Friends" : "Add friends"}</button>
        </div>
      </div>
      <SignInCard />
      {requests > 0 && <button className="request-banner" onClick={nav.friends}><b>{requests} friend request{requests === 1 ? "" : "s"}</b><span>See</span></button>}

      <div className="icon-tabs" role="tablist">
        <button role="tab" aria-selected={view === "stats"} className={view === "stats" ? "on" : ""} onClick={() => show("stats")}>Stats</button>
        <button role="tab" aria-selected={view === "grid"} className={view === "grid" ? "on" : ""} onClick={() => show("grid")}>Timelapses</button>
      </div>

      {view === "stats" ? (
        <div className="profile-stats">
          <Training workouts={workouts} find={find} unit={profile.unit} />
          <button className="card muscles-card" onClick={() => setSheet("muscles")}>
            <b className="card-title">Muscles<IconNext size={20} /></b>
            <MuscleMap regions={month.regions} label="Muscles trained in the last month" />
          </button>
          <div className="tiles">
            <button className="tile" onClick={nav.goals}><IconTarget size={24} /> Goals</button>
            <button className="tile" onClick={nav.exercises}><IconDumbbell size={24} /> Exercises</button>
            <button className="tile" onClick={nav.calendar}><IconCalendar size={24} /> Calendar</button>
            <button className="tile" onClick={nav.leaderboard}><IconMedal size={24} /> Leaderboard</button>
          </div>
        </div>
      ) : (
        <Grid workouts={workouts} onOpen={nav.workout} />
      )}

      {sheet === "edit" && <EditProfile onClose={() => setSheet(null)} />}
      {sheet === "muscles" && <Muscles onBack={() => setSheet(null)} />}
    </section>
  );
}

const shortDate = (at) => new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });

// One card, three ranges. Week shows each day; the longer ranges show one bar per week.
function Training({ workouts, find, unit }) {
  const [range, setRange] = useState(1);
  return (
    <div className="card trend-card">
      <div className="seg-chips ranges" role="group" aria-label="Chart range">
        {[[1, "Week"], [6, "6 weeks"], [12, "3 months"]].map(([n, label]) =>
          <button key={n} className={"chip" + (range === n ? " solid" : "")} aria-pressed={range === n} onClick={() => { haptic(); setRange(n); }}>{label}</button>)}
      </div>
      {range === 1 ? <Week workouts={workouts} find={find} /> : <Trend workouts={workouts} unit={unit} range={range} />}
    </div>
  );
}

function Week({ workouts, find }) {
  const [offset, setOffset] = useState(0);
  const start = shiftDays(weekStart(Date.now()), offset * 7);
  const s = weekSummary(workouts, start, find);
  const label = shortDate(start) + " to " + shortDate(shiftDays(start, 6));
  return <div className="week-card">
    <div className="week-nav">
      <button className="round-btn" onClick={() => setOffset(offset - 1)} aria-label="Previous week"><IconBack size={20} /></button>
      <div aria-live="polite"><b>{s.total ? fmtDuration(s.total) : "0m"}</b><span>{offset ? label : "This week"}</span></div>
      <button className="round-btn" onClick={() => setOffset(offset + 1)} disabled={offset === 0} aria-label="Next week"><IconNext size={20} /></button>
    </div>
    {s.sessions ? <DayStack key={start} days={s.days} todayIndex={offset === 0 ? new Date().getDay() : -1} />
      : <p className="muted chart-empty">No workouts</p>}
    {s.total > 0 && <MuscleTime total={s.total} parts={s.parts} />}
  </div>;
}

function Trend({ workouts, unit, range }) {
  const [metric, setMetric] = useState("ms");
  const m = METRICS.find((x) => x.id === metric);
  const wk = weeks(workouts, range, unit);
  return <>
    {wk.some(w => w.workouts) ? <WeekBars key={range} axis={m.axis} time={metric === "ms"} format={value => m.head(value, unit)}
      values={wk.map(w => ({ label: shortDate(w.start), end: shortDate(shiftDays(w.start, 6)), value: w[metric] }))} />
      : <p className="muted chart-empty">No workouts yet</p>}
    <div className="seg-chips" role="tablist">
      {METRICS.map((x) => <button key={x.id} role="tab" aria-selected={metric === x.id} className={"chip" + (metric === x.id ? " solid" : "")} onClick={() => setMetric(x.id)}>{x.label}</button>)}
    </div>
  </>;
}

function Grid({ workouts, onOpen }) {
  const [sort, setSort] = useState("recent");
  const filmed = workouts.filter((w) => w.timelapse?.frames > 0).sort((a, b) =>
    sort === "longest" ? workoutMs(b) - workoutMs(a) : b.startedAt - a.startedAt);
  if (!filmed.length) return <p className="muted pad">No timelapses yet</p>;
  return <>
    {filmed.length > 1 && <div className="grid-count">
      <select className="link-select" aria-label="Sort timelapses" value={sort} onChange={(e) => { haptic(); setSort(e.target.value); }}>
        <option value="recent">Newest</option><option value="longest">Longest</option>
      </select>
    </div>}
    <div className="tl-grid">{filmed.map((w) => <Cover key={w.id} w={w} kind="cell" onOpen={() => onOpen(w.id)} />)}</div>
  </>;
}
