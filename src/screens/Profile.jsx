import { useMemo, useState } from "react";
import { useStore, IS_DEMO } from "../lib/store.js";
import { useAccount, saveProfile } from "../lib/account.js";
import { SignInCard, GoogleButton } from "../components/Account.jsx";
import { findExercise, MUSCLES } from "../data/exercises.js";
import { weeks, weekStreak, weekStart, weekSummary, muscleSplit, longestWorkout, totalTime, thisWeekCount, isWork, workoutMs, fmtDuration, fmtNum, fmtClock } from "../lib/stats.js";
import { DayStack, WeekBars } from "../components/Charts.jsx";
import Sheet from "../components/Sheet.jsx";
import Cover, { Avatar } from "../components/Cover.jsx";
import { haptic } from "../lib/haptics.js";
import { IconBack, IconBody, IconCalendar, IconDumbbell, IconFlame, IconGrid, IconGridFill, IconImage, IconMedal, IconNext, IconSettings, IconShare, IconTrend } from "../components/icons.jsx";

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
  const [sheet, setSheet] = useState(null); // "edit" | "friends" | "muscles"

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
        <h1 className="title">Profile</h1>
        <button className="round-btn" onClick={nav.settings} aria-label="Settings"><IconSettings size={22} /></button>
      </header>

      <div className="me">
        <Avatar name={name} photo={profile.photo} size={88} />
        <div className="me-right">
          <div className="me-name">
            <b>{name}{profile.username && <span className="muted small" style={{ display: "block", fontWeight: 600, fontStretch: "100%" }}>@{profile.username}</span>}</b>
            <button className="streak-pill" onClick={nav.calendar} aria-label={`${streak}-week streak, ${thisWeekCount(workouts)} of ${profile.weekGoal} workouts this week. Open calendar`}>
              <IconFlame size={16} className="pr-text" /><b>{streak}</b><span className="sep" /><span>{thisWeekCount(workouts)}/{profile.weekGoal}</span><IconNext size={14} />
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
        <button className="btn panel" onClick={() => setSheet("edit")}>Edit profile</button>
        <button className="btn accent" onClick={() => setSheet("friends")}>Add friends</button>
      </div>
      <SignInCard />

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
            <button className="tile" onClick={nav.leaderboard}><IconMedal size={22} /> Leaderboard</button>
            <button className="tile" onClick={() => setSheet("muscles")}><IconBody size={22} /> Muscles</button>
          </div>
        </>
      ) : (
        <Grid workouts={workouts.filter((w) => shown.some((s) => s.id === w.id))} onOpen={nav.workout} />
      )}

      {sheet === "edit" && <EditProfile onClose={() => setSheet(null)} />}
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
        <p className="muted pad">Timelapses you film during workouts collect here. Start a workout and tap record.</p>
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
  const { user } = useAccount();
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
      foot={<button className="btn accent wide" onClick={share}><IconShare size={20} /> Share Spotter</button>}>
      {!user && !IS_DEMO
        ? <><p className="muted">Sign in first, so friends can find you by your username.</p><GoogleButton /></>
        : <p className="muted">Friends are almost here: you'll search by username, add each other, and see each other's workouts. For now, send them the app so they can start logging.</p>}
      {note && <p className="small pr-text">{note}</p>}
    </Sheet>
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
