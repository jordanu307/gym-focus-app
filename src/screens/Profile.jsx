import { useEffect, useMemo, useState } from "react";
import { useStore } from "../lib/store.js";
import EditProfile from "../components/EditProfile.jsx";
import { useSocial } from "../lib/social.js";
import { SignInCard } from "../components/Account.jsx";
import { findExercise, MUSCLES } from "../data/exercises.js";
import Muscles from "./Muscles.jsx";
import MuscleMap from "../components/MuscleMap.jsx";
import { trainedMuscles } from "../lib/muscles.js";
import { weeks, weekStreak, weekStart, weekSummary, longestWorkout, totalTime, workoutMs, timeByMuscle, rangeStart, shiftDays, fmtDuration, fmtNum } from "../lib/stats.js";
import { DayStack, WeekBars, MuscleTime } from "../components/Charts.jsx";
import Cover, { Avatar } from "../components/Cover.jsx";
import { haptic } from "../lib/haptics.js";
import { IconBack, IconCalendar, IconDumbbell, IconFlame, IconGrid, IconGridFill, IconGauge, IconMedal, IconNext, IconSettings, IconTrend, IconTarget } from "../components/icons.jsx";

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
  // A wider viewport shows the two charts side by side.
  const [wide, setWide] = useState(() => matchMedia("(min-width:860px)").matches);
  useEffect(() => {
    const size = matchMedia("(min-width:860px)");
    const resize = () => setWide(size.matches);
    size.addEventListener("change", resize);
    return () => size.removeEventListener("change", resize);
  }, []);
  const [offset, setOffset] = useState(0);
  const [muscle, setMuscle] = useState("all");
  const tab = wide && view === "trends" ? "stats" : view;
  const [sheet, setSheet] = useState(null); // "edit" | "muscles"
  const social = useSocial();
  const friendCount = social.friends.length;
  const requests = social.incoming.length;

  // With a muscle group picked, each workout shrinks to that group's exercises and its share of the time.
  const shown = useMemo(() => muscle === "all" ? workouts : workouts.map((w) => {
    const ex = w.exercises.filter((e) => find(e.exId).muscle === muscle);
    if (!ex.length) return null;
    return { ...w, exercises: ex, groupMs: timeByMuscle(w, find)[muscle] || 0 };
  }).filter(Boolean), [workouts, muscle, customExercises]); // eslint-disable-line react-hooks/exhaustive-deps

  const switchView = next => {
    if (view !== next) haptic();
    setView(next);
  };

  const used = MUSCLES.filter((m) => workouts.some((w) => w.exercises.some((e) => find(e.exId).muscle === m.id)));
  const streak = weekStreak(workouts);
  const month = useMemo(() => {
    const now = Date.now(), from = rangeStart("month", now);
    return trainedMuscles(workouts.filter(w => w.startedAt >= from && w.startedAt <= now), find);
  }, [workouts, customExercises]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = profile.name || "You";

  return (
    <section className="page profile-page">
      <header className="top">
        <h1 className="title">{profile.username ? "@" + profile.username : "Profile"}</h1>
        <button className="round-btn" onClick={nav.settings} aria-label="Settings"><IconSettings size={22} /></button>
      </header>

      <div className="profile-intro">
        <div className="profile-summary">
          <Avatar name={name} photo={profile.photo} size={76} />
          <div className="me-right">
            <div className="me-name">
              <b>{name}</b>
              {streak > 0 && <button className="streak-pill" onClick={nav.calendar}
                aria-label={streak + "-week streak, open calendar"}><IconFlame size={16} />{streak}w<IconNext size={13} /></button>}
            </div>
            <dl className="me-stats">
              <div><dd>{workouts.length}</dd><dt>Workouts</dt></div>
              <div><dd>{fmtDuration(totalTime(workouts))}</dd><dt>All time</dt></div>
              <div><dd>{fmtDuration(longestWorkout(workouts))}</dd><dt>Longest</dt></div>
            </dl>
          </div>
        </div>
        <div className="two-btns">
          <button className="btn panel" onClick={() => setSheet("edit")}>Edit profile</button>
          <button className="btn accent" onClick={nav.friends}>{friendCount ? `Friends (${friendCount})` : "Add friends"}</button>
        </div>
      </div>
      <SignInCard />
      {requests > 0 && <button className="request-banner" onClick={nav.friends}><b>{requests} friend request{requests === 1 ? "" : "s"}</b><span>See</span></button>}

      <div className="icon-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "stats"} className={tab === "stats" ? "on" : ""} onClick={() => switchView("stats")}><IconTrend size={19} /><span className="stats-wide">Stats</span><span className="stats-small">Week</span></button>
        <button role="tab" className={"stats-small " + (view === "trends" ? "on" : "")} aria-selected={tab === "trends"} onClick={() => switchView("trends")}><IconGauge size={19} />Trends</button>
        <button role="tab" aria-selected={view === "grid"} aria-label="Timelapses" className={view === "grid" ? "on" : ""} onClick={() => switchView("grid")}>{view === "grid" ? <IconGridFill size={18} /> : <IconGrid size={18} />}Timelapses</button>
      </div>

      {used.length > 0 && (
        <div className="chips scroll" role="group" aria-label="Muscle group">
          <button className={"chip" + (muscle === "all" ? " solid" : "")} aria-pressed={muscle === "all"} onClick={() => setMuscle("all")}>All</button>
          {used.map((m) => (
            <button key={m.id} className={"chip" + (muscle === m.id ? " solid" : "")} aria-pressed={muscle === m.id} onClick={() => setMuscle(m.id)}><i className={"dot bg-" + m.id} />{m.name}</button>
          ))}
        </div>
      )}

      {view !== "grid" ? (
        <>
          <div className={"profile-graphs show-" + view}>
            <WeekCard workouts={workouts} find={find} muscle={muscle} offset={offset} setOffset={setOffset} />
            <TrendCard workouts={shown} unit={profile.unit} />
          </div>
          <button className="card muscles-card" onClick={() => setSheet("muscles")}>
            <span><b className="card-title">Sets by muscle</b>{month.groups.reduce((n, g) => n + g.sets, 0)} working sets · 1 month</span>
            <MuscleMap regions={month.regions} label="Muscles trained in the last month" />
          </button>
          <h2 className="section-title">More</h2>
          <div className="tiles">
            <button className="tile" onClick={nav.exercises}><IconDumbbell size={22} /> Exercises</button>
            <button className="tile" onClick={nav.goals}><IconTarget size={22} /> Goals</button>
            <button className="tile" onClick={nav.calendar}><IconCalendar size={22} /> Calendar</button>
            <button className="tile" onClick={nav.leaderboard}><IconMedal size={22} /> Leaderboard</button>
          </div>
        </>
      ) : (
        <Grid workouts={shown} onOpen={nav.workout} />
      )}

      {sheet === "edit" && <EditProfile onClose={() => setSheet(null)} />}
      {sheet === "muscles" && <Muscles onBack={() => setSheet(null)} />}
    </section>
  );
}

function WeekCard({ workouts, find, muscle, offset, setOffset }) {
  const start = shiftDays(weekStart(Date.now()), offset * 7);
  const s = weekSummary(workouts, start, find, muscle);
  const date = ms => new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const label = date(start) + " – " + date(shiftDays(start, 6));
  const delta = s.change ? (s.change < 0 ? "↓ " : "↑ ") + fmtDuration(Math.abs(s.change)) : "Even";

  return (
    <>
      <div className="card week-card">
        <div className="week-nav">
          <button className="round-btn sm ghost" onClick={() => setOffset(o => o - 1)} aria-label="Previous week"><IconBack size={19} /></button>
          <button className="week-pill" onClick={() => setOffset(0)} disabled={offset === 0}
            aria-label={offset ? label + ", return to this week" : "This week, " + label}>
            {label}{offset !== 0 && <span aria-hidden="true">↻</span>}
          </button>
          <button className="round-btn sm ghost" onClick={() => setOffset(o => Math.min(0, o + 1))} disabled={offset === 0} aria-label="Next week"><IconNext size={19} /></button>
        </div>
        <dl className="time-summary">
          <div><dt>Total time</dt><dd>{s.total ? fmtDuration(s.total) : "0m"}</dd>
            <dd className="week-change"><strong>{delta}</strong> vs prior week</dd>
          </div>
          <div><dt>Daily average</dt><dd>{fmtDuration(s.dailyAvg)}</dd></div>
          <div><dt>Per workout</dt><dd>{s.sessions ? fmtDuration(s.sessionAvg) : "—"}</dd></div>
        </dl>
        {s.sessions ? <DayStack key={start + muscle} days={s.days} average={s.dailyAvg}
          todayIndex={offset === 0 ? new Date().getDay() : -1} />
          : <p className="muted small chart-empty">No workouts this week.</p>}
      </div>
      {s.total > 0 && muscle === "all" && <MuscleTime total={s.total} parts={s.parts} label={label} />}
    </>
  );
}

function TrendCard({ workouts, unit }) {
  const [metric, setMetric] = useState("ms");
  const m = METRICS.find((x) => x.id === metric);
  const [range, setRange] = useState(6);
  const wk = weeks(workouts, range, unit);
  return (
    <div className="card trend-card">
      <div className="trend-heading">
        <h2 className="card-title">Weekly trends</h2>
        <div role="group" aria-label="Chart range">
          {[6, 12].map(n => <button key={n} aria-label={n + " weeks"} aria-pressed={range === n}
            onClick={() => setRange(n)}>{n}w</button>)}
        </div>
      </div>
      <div className="seg-chips" role="tablist">
        {METRICS.map((x) => <button key={x.id} role="tab" aria-selected={metric === x.id} className={"chip" + (metric === x.id ? " solid" : "")} onClick={() => setMetric(x.id)}>{x.label}</button>)}
      </div>
      {wk.some(w => w.workouts) ? <WeekBars key={range} axis={m.axis} time={metric === "ms"} format={value => m.head(value, unit)}
        values={wk.map(w => ({
          end: new Date(shiftDays(w.start, 6)).toLocaleDateString(undefined, { month:"short", day:"numeric" }),
          label: new Date(w.start).toLocaleDateString(undefined, {month:"short",day:"numeric"}),
          value: w[metric],
        }))} /> : <p className="muted small chart-empty">No workouts in the last {range} weeks.</p>}
    </div>
  );
}

function Grid({ workouts, onOpen }) {
  const [sort, setSort] = useState("recent");
  const filmed = workouts.filter(w => w.timelapse?.frames > 0).sort((a, b) =>
    sort === "longest" ? workoutMs(b) - workoutMs(a) : b.startedAt - a.startedAt);
  return (
    <>
      <div className="grid-count">
        <span>{filmed.length} {filmed.length === 1 ? "timelapse" : "timelapses"}</span>
        {filmed.length > 1 && <select aria-label="Sort timelapses" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="recent">Newest</option><option value="longest">Longest</option>
        </select>}
      </div>
      {filmed.length ? (
        <div className="tl-grid">
          {filmed.map((w) => <Cover key={w.id} w={w} kind="cell" onOpen={() => onOpen(w.id)} />)}
        </div>
      ) : (
        <p className="muted pad">No timelapses in this view.</p>
      )}
    </>
  );
}
