import { useMemo, useState } from "react";
import { useStore, updateProfile, getState } from "../lib/store.js";
import { findExercise, MUSCLES } from "../data/exercises.js";
import { weeks, weekStreak, weekStart, weekSummary, muscleSplit, longestWorkout, totalTime, thisWeekCount, isWork, workoutMs, fmtDuration, fmtNum, fmtClock } from "../lib/stats.js";
import { DayStack, WeekBars } from "../components/Charts.jsx";
import Sheet from "../components/Sheet.jsx";
import Cover, { Avatar } from "../components/Cover.jsx";
import { IconBack, IconBody, IconCalendar, IconDumbbell, IconFlame, IconGrid, IconGridFill, IconMenu, IconNext, IconShare, IconTrend, IconTrophy } from "../components/icons.jsx";

const METRICS = [
  { id: "ms", label: "Duration", head: (v) => fmtDuration(v), axis: (v) => (v >= 3600e3 ? `${Math.round(v / 3600e3)} h` : `${Math.round(v / 60e3)} m`) },
  { id: "volume", label: "Volume", head: (v, u) => `${fmtNum(v)} ${u}`, axis: (v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : fmtNum(v)) },
  { id: "reps", label: "Reps", head: (v) => `${fmtNum(v)} reps`, axis: (v) => fmtNum(v) },
];

export default function Profile({ nav }) {
  const { profile, workouts, customExercises } = useStore();
  const find = (id) => findExercise(id, customExercises);
  const [view, setView] = useState("stats");
  const [muscle, setMuscle] = useState("all");
  const [sheet, setSheet] = useState(null); // "settings" | "friends" | "muscles"

  // With a muscle group picked, each workout shrinks to that group's exercises and its share of the time.
  const shown = useMemo(() => muscle === "all" ? workouts : workouts.map((w) => {
    const ex = w.exercises.filter((e) => find(e.exId).muscle === muscle);
    if (!ex.length) return null;
    const count = (list) => list.reduce((n, e) => n + e.sets.filter(isWork).length, 0);
    const share = count(w.exercises) ? count(ex) / count(w.exercises) : ex.length / w.exercises.length;
    return { ...w, exercises: ex, endedAt: w.startedAt + workoutMs(w) * share };
  }).filter(Boolean), [workouts, muscle, customExercises]); // eslint-disable-line react-hooks/exhaustive-deps

  const used = MUSCLES.filter((m) => workouts.some((w) => w.exercises.some((e) => find(e.exId).muscle === m.id)));
  const streak = weekStreak(workouts);
  const name = profile.name || "You";

  return (
    <section className="page">
      <header className="top">
        <h1 className="display-title">Profile<i className="dot-gold" aria-hidden="true" /></h1>
        <button className="round-btn" onClick={() => setSheet("settings")} aria-label="Settings"><IconMenu size={22} /></button>
      </header>

      <div className="me">
        <Avatar name={name} size={88} />
        <div className="me-right">
          <div className="me-name">
            <b>{name}</b>
            <button className="streak-pill" onClick={nav.calendar} aria-label={`${streak}-week streak, ${thisWeekCount(workouts)} of ${profile.weekGoal} workouts this week. Open calendar`}>
              <IconFlame size={16} className="gold-text" /><b>{streak}</b><span className="sep" /><span>{thisWeekCount(workouts)}/{profile.weekGoal}</span><IconNext size={14} />
            </button>
          </div>
          <dl className="me-stats">
            <div><dd>{workouts.length}</dd><dt>Workouts</dt></div>
            <div><dd>{fmtDuration(totalTime(workouts))}</dd><dt>All time</dt></div>
            <div><dd>{fmtDuration(longestWorkout(workouts))}</dd><dt>Longest</dt></div>
          </dl>
        </div>
      </div>
      <div className="two-btns">
        <button className="btn panel" onClick={() => setSheet("settings")}>Edit profile</button>
        <button className="btn gold" onClick={() => setSheet("friends")}>Add friends</button>
      </div>

      <div className="icon-tabs" role="tablist">
        <button role="tab" aria-selected={view === "stats"} aria-label="Stats" className={view === "stats" ? "on" : ""} onClick={() => setView("stats")}><IconTrend size={24} /></button>
        <button role="tab" aria-selected={view === "grid"} aria-label="Timelapses" className={view === "grid" ? "on" : ""} onClick={() => setView("grid")}>{view === "grid" ? <IconGridFill size={24} /> : <IconGrid size={24} />}</button>
      </div>

      {used.length > 0 && (
        <div className="chips scroll" role="group" aria-label="Muscle group">
          <button className={"chip" + (muscle === "all" ? " solid" : "")} onClick={() => setMuscle("all")}>All</button>
          {used.map((m) => (
            <button key={m.id} className={"chip" + (muscle === m.id ? " solid" : "")} onClick={() => setMuscle(m.id)}><i className={"dot bg-" + m.id} />{m.name}</button>
          ))}
        </div>
      )}

      {view === "stats" ? (
        <>
          <WeekCard workouts={shown} find={find} />
          <TrendCard workouts={shown} unit={profile.unit} />
          <h2 className="section-title">Dashboard</h2>
          <div className="tiles">
            <button className="tile" onClick={nav.exercises}><IconDumbbell size={22} /> Exercises</button>
            <button className="tile" onClick={nav.calendar}><IconCalendar size={22} /> Calendar</button>
            <button className="tile" onClick={nav.activity}><IconTrophy size={22} /> Records</button>
            <button className="tile" onClick={() => setSheet("muscles")}><IconBody size={22} /> Muscles</button>
          </div>
        </>
      ) : (
        <Grid workouts={workouts.filter((w) => shown.some((s) => s.id === w.id))} onOpen={nav.workout} />
      )}

      {sheet === "settings" && <Settings onClose={() => setSheet(null)} />}
      {sheet === "friends" && <Friends onClose={() => setSheet(null)} />}
      {sheet === "muscles" && <Muscles workouts={workouts} find={find} onClose={() => setSheet(null)} />}
    </section>
  );
}

function WeekCard({ workouts, find }) {
  const [offset, setOffset] = useState(0);
  const start = weekStart(Date.now()) + offset * 7 * 864e5;
  const s = weekSummary(workouts, start, find);
  const end = new Date(start + 6 * 864e5);
  const label = offset === 0 ? "This week" : offset === -1 ? "Last week"
    : `${new Date(start).toLocaleDateString(undefined, { month: "short", day: "numeric" })} to ${end.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
  const changeMin = Math.round(s.change / 60e3);

  return (
    <div className="card week-card">
      <div className="week-nav">
        <button className="round-btn sm ghost" onClick={() => setOffset((o) => o - 1)} aria-label="Previous week"><IconBack size={20} /></button>
        <button className="week-pill" onClick={() => setOffset(0)} disabled={offset === 0}>{label}</button>
        <button className="round-btn sm ghost" onClick={() => setOffset((o) => Math.min(0, o + 1))} disabled={offset === 0} aria-label="Next week"><IconNext size={20} /></button>
      </div>
      <div className="week-figures">
        <div>
          <span className="label">Total time</span>
          <b className="serif-xl">{s.total ? fmtDuration(s.total) : "0m"}</b>
          {s.lastTotal > 0 || s.total > 0 ? (
            <span className={"delta" + (changeMin < 0 ? " down" : "")}>
              <i aria-hidden="true">{changeMin < 0 ? "▼" : "▲"}</i> {fmtDuration(Math.abs(s.change))} <span>vs last week</span>
            </span>
          ) : null}
        </div>
        <div className="week-side">
          <span className="label">Daily average</span>
          <b className="serif-md">{fmtDuration(s.dailyAvg)}</b>
          <span className="label">Session average</span>
          <b className="serif-md">{s.sessions ? fmtDuration(s.sessionAvg) : "0m"}</b>
        </div>
      </div>
      <DayStack days={s.days} avg={s.dailyAvg} todayIndex={offset === 0 ? new Date().getDay() : -1} />
    </div>
  );
}

function TrendCard({ workouts, unit }) {
  const [metric, setMetric] = useState("ms");
  const m = METRICS.find((x) => x.id === metric);
  const wk = weeks(workouts, 12, unit);
  const now = wk[wk.length - 1][metric];
  return (
    <div className="card">
      <div className="trend-head">
        <p><b>{m.head(now, unit)}</b> this week</p>
        <span className="muted small">Last 12 weeks</span>
      </div>
      <WeekBars values={wk.map((w) => ({ label: new Date(w.start).toLocaleDateString(undefined, { month: "short", day: "numeric" }), value: w[metric] }))} axis={m.axis} />
      <div className="seg-chips" role="tablist">
        {METRICS.map((x) => <button key={x.id} role="tab" aria-selected={metric === x.id} className={"chip" + (metric === x.id ? " solid" : "")} onClick={() => setMetric(x.id)}>{x.label}</button>)}
      </div>
    </div>
  );
}

function Grid({ workouts, onOpen }) {
  const filmed = workouts.filter((w) => w.timelapse?.frames > 0);
  return (
    <>
      <p className="muted small grid-count">{filmed.length} in this view</p>
      {filmed.length ? (
        <div className="tl-grid">
          {filmed.map((w) => <Cover key={w.id} w={w} kind="cell" onOpen={() => onOpen(w.id)} />)}
        </div>
      ) : (
        <p className="muted pad">Timelapses you film during workouts collect here. Start a workout and tap the gold camera button.</p>
      )}
    </>
  );
}

function Muscles({ workouts, find, onClose }) {
  const split = muscleSplit(workouts, find);
  const max = Math.max(1, ...Object.values(split));
  return (
    <Sheet title="Sets per muscle group" onClose={onClose}>
      <p className="muted small">Working sets in the last 30 days.</p>
      {!Object.keys(split).length && <p className="muted">No sets in the last 30 days yet.</p>}
      <ul className="split">
        {MUSCLES.filter((x) => split[x.id]).map((x) => (
          <li key={x.id}>
            <span>{x.name}</span>
            <span className="split-bar"><i className={"bg-" + x.id} style={{ width: `${(100 * split[x.id]) / max}%` }} /></span>
            <b>{split[x.id]}</b>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function Friends({ onClose }) {
  const [note, setNote] = useState("");
  const url = location.origin + location.pathname;
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Spotter", text: "Track your lifts and film a timelapse of every workout.", url });
      else { await navigator.clipboard.writeText(url); setNote("Link copied."); }
    } catch { /* closed the share sheet */ }
  };
  return (
    <Sheet title="Friends are coming" onClose={onClose}
      foot={<button className="btn gold wide" onClick={share}><IconShare size={20} /> Share Spotter</button>}>
      <p className="muted">Accounts come next. Then you'll add friends, see their workouts and timelapses in your feed, and give kudos. For now, send them the app so they can start logging.</p>
      {note && <p className="small gold-text">{note}</p>}
    </Sheet>
  );
}

function Settings({ onClose }) {
  const profile = useStore((s) => s.profile);
  return (
    <Sheet title="Settings" onClose={onClose} tall>
      <div className="form">
        <label>Name<input value={profile.name} placeholder="Your name" onChange={(e) => updateProfile({ name: e.target.value })} /></label>
        <label>Units
          <select value={profile.unit} onChange={(e) => updateProfile({ unit: e.target.value })}>
            <option value="lb">Pounds (lb)</option><option value="kg">Kilograms (kg)</option>
          </select>
        </label>
        <label>Workouts a week goal
          <select value={profile.weekGoal} onChange={(e) => updateProfile({ weekGoal: +e.target.value })}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label>Default rest timer
          <select value={profile.restSec} onChange={(e) => updateProfile({ restSec: +e.target.value })}>
            {[0, 60, 90, 120, 150, 180, 240].map((s) => <option key={s} value={s}>{s ? fmtClock(s * 1000) : "Off"}</option>)}
          </select>
        </label>
        <label>Timelapse photo every
          <select value={profile.tlIntervalSec} onChange={(e) => updateProfile({ tlIntervalSec: +e.target.value })}>
            {[1, 2, 3, 5].map((s) => <option key={s} value={s}>{s} second{s === 1 ? "" : "s"}</option>)}
          </select>
        </label>
      </div>
      <button className="btn panel wide" onClick={exportData}>Export my workouts</button>
      <p className="muted small">Workouts are saved on this phone until accounts arrive. Export them now and then as a backup.</p>
    </Sheet>
  );
}

function exportData() {
  const { workouts, routines, customExercises, profile } = getState();
  const blob = new Blob([JSON.stringify({ app: "spotter", exportedAt: new Date().toISOString(), profile, workouts, routines, customExercises }, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `spotter-workouts-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
