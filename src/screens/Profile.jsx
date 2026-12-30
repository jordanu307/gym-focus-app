import { useEffect, useMemo, useState } from "react";
import { useStore } from "../lib/store.js";
import { saveProfile } from "../lib/account.js";
import { useSocial } from "../lib/social.js";
import { SignInCard } from "../components/Account.jsx";
import { findExercise, MUSCLES } from "../data/exercises.js";
import Muscles from "./Muscles.jsx";
import MuscleMap from "../components/MuscleMap.jsx";
import { trainedMuscles } from "../lib/muscles.js";
import { weeks, weekStreak, weekStart, weekSummary, longestWorkout, totalTime, timeByMuscle, rangeStart, shiftDays, fmtDuration, fmtNum } from "../lib/stats.js";
import { DayStack, WeekBars } from "../components/Charts.jsx";
import Sheet from "../components/Sheet.jsx";
import Cover, { Avatar } from "../components/Cover.jsx";
import { haptic } from "../lib/haptics.js";
import { IconBack, IconCalendar, IconDumbbell, IconFlame, IconGrid, IconGridFill, IconImage, IconMedal, IconNext, IconSettings, IconTrend, IconTarget } from "../components/icons.jsx";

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
        <h1 className="title">Profile</h1>
        <button className="round-btn" onClick={nav.settings} aria-label="Settings"><IconSettings size={22} /></button>
      </header>

      <div className="profile-intro">
        <div className="profile-summary">
          <Avatar name={name} photo={profile.photo} size={88} />
          <div className="me-right">
            <div className="me-name">
              <b>{name}{profile.username && <span className="muted small" style={{ display: "block", fontWeight: 600, fontStretch: "100%" }}>@{profile.username}</span>}</b>
              {streak > 1 && <span className="streak-pill"><IconFlame size={17} />{streak}-week streak</span>}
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
        <button role="tab" aria-selected={tab === "stats"} className={tab === "stats" ? "on" : ""} onClick={() => { if (view !== "stats") haptic(); setView("stats"); }}><IconTrend size={19} /><span className="stats-wide">Stats</span><span className="stats-small">Week</span></button>
        <button role="tab" className={"stats-small " + (view === "trends" ? "on" : "")} aria-selected={tab === "trends"} onClick={() => setView("trends")}>Trends</button>
        <button role="tab" aria-selected={view === "grid"} aria-label="Timelapses" className={view === "grid" ? "on" : ""} onClick={() => { if (view !== "grid") haptic(); setView("grid"); }}>{view === "grid" ? <IconGridFill size={18} /> : <IconGrid size={18} />}Timelapses</button>
      </div>

      {used.length > 0 && (
        <div className="chips scroll" role="group" aria-label="Muscle group">
          <button className={"chip" + (muscle === "all" ? " solid" : "")} onClick={() => setMuscle("all")}>All</button>
          {used.map((m) => (
            <button key={m.id} className={"chip" + (muscle === m.id ? " solid" : "")} onClick={() => setMuscle(m.id)}><i className={"dot bg-" + m.id} />{m.name}</button>
          ))}
        </div>
      )}

      {view !== "grid" ? (
        <>
          <div className={"profile-graphs show-" + view}>
            <WeekCard workouts={workouts} find={find} muscle={muscle} />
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
        <Grid workouts={workouts.filter((w) => shown.some((s) => s.id === w.id))} onOpen={nav.workout} />
      )}

      {sheet === "edit" && <EditProfile onClose={() => setSheet(null)} />}
      {sheet === "muscles" && <Muscles onBack={() => setSheet(null)} />}
    </section>
  );
}

function WeekCard({ workouts, find, muscle }) {
  const [offset, setOffset] = useState(0);
  const start = shiftDays(weekStart(Date.now()), offset * 7);
  const s = weekSummary(workouts, start, find, muscle);
  const end = new Date(shiftDays(start, 6));
  const label = offset === 0 ? "This week" : offset === -1 ? "Last week"
    : `${new Date(start).toLocaleDateString(undefined, { month: "short", day: "numeric" })} to ${end.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;

  return (
    <div className="card week-card">
      <div className="week-nav">
        <button className="week-pill" onClick={() => setOffset(0)} disabled={offset === 0}>{label}</button>
        <button className="round-btn sm ghost" onClick={() => setOffset(o => o - 1)} aria-label="Previous week"><IconBack size={19} /></button>
        <button className="round-btn sm ghost" onClick={() => setOffset(o => Math.min(0, o + 1))} disabled={offset === 0} aria-label="Next week"><IconNext size={19} /></button>
      </div>
      <div className="week-total">
        <b>{s.total ? fmtDuration(s.total) : "0m"}</b>
        {(s.lastTotal > 0 || s.total > 0) && <span>{s.change ? (s.change < 0 ? "−" : "+") + fmtDuration(Math.abs(s.change)) : "Even"} vs last week</span>}
      </div>
      {s.sessions ? <>
        <DayStack key={start + muscle} days={s.days} todayIndex={offset === 0 ? new Date().getDay() : -1} />
        <dl className="week-averages">
          <div><dt>Per day</dt><dd>{s.total ? fmtDuration(s.dailyAvg) : "0m"}</dd></div>
          <div><dt>Per workout</dt><dd>{s.sessions ? fmtDuration(s.sessionAvg) : "—"}</dd></div>
        </dl>
      </> : <p className="muted small chart-empty">No workouts this week.</p>}
    </div>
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
  const filmed = workouts.filter((w) => w.timelapse?.frames > 0);
  return (
    <>
      <p className="muted small grid-count">{filmed.length} in this view</p>
      {filmed.length ? (
        <div className="tl-grid">
          {filmed.map((w) => <Cover key={w.id} w={w} kind="cell" onOpen={() => onOpen(w.id)} />)}
        </div>
      ) : (
        <p className="muted pad">Timelapses you film during workouts collect here. Start a workout and tap record.</p>
      )}
    </>
  );
}

// Who you are: photo, name and username. (How the app works lives in Settings.)
function EditProfile({ onClose }) {
  const profile = useStore((st) => st.profile);
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username || "");
  const [photo, setPhoto] = useState(profile.photo || "");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const okName = /^[a-z0-9._]{3,20}$/.test(username) || username === "";
  const save = async () => {
    setSaving(true);
    const problem = await saveProfile({ name: name.trim(), username, photo });
    setSaving(false);
    if (problem) { setErr(problem); return; }
    haptic("success");
    onClose();
  };

  const pick = async (file) => {
    if (!file) return;
    try {
      // Shrink to a 256 px square so it stays tiny on the phone.
      const bmp = await createImageBitmap(file);
      const side = Math.min(bmp.width, bmp.height);
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      c.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 256, 256);
      setPhoto(c.toDataURL("image/jpeg", 0.85));
      setErr("");
    } catch { setErr("That photo couldn't be opened. Try a different one."); }
  };

  return (
    <Sheet title="Edit profile" onClose={onClose} tall
      foot={<button className="btn accent wide" disabled={!okName || !name.trim() || saving} onClick={save}>{saving ? "Saving…" : "Save profile"}</button>}>
      <div className="edit-photo">
        <Avatar name={name || "?"} photo={photo} size={96} />
        <label className="btn panel small"><IconImage size={18} /> {photo ? "Change photo" : "Add photo"}
          <input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {photo && <button className="text-btn danger" onClick={() => setPhoto("")}>Remove</button>}
      </div>
      {err && <p className="small" style={{ color: "var(--red)" }}>{err}</p>}
      <div className="form">
        <label>Name<input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder="Your name" /></label>
        <label>Username
          <input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, "").slice(0, 20))} placeholder="e.g. jordan.lifts" autoCapitalize="none" autoCorrect="off" />
          <small className={okName ? "muted" : ""} style={okName ? {} : { color: "var(--red)" }}>
            {okName ? "Friends find you by this." : "3 to 20 characters: letters, numbers, dots or underscores."}
          </small>
        </label>
      </div>
    </Sheet>
  );
}
