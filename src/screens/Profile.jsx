import { useMemo, useState } from "react";
import { useStore } from "../lib/store.js";
import { saveProfile } from "../lib/account.js";
import { useSocial } from "../lib/social.js";
import { SignInCard } from "../components/Account.jsx";
import { findExercise } from "../data/exercises.js";
import Muscles from "./Muscles.jsx";
import MuscleMap from "../components/MuscleMap.jsx";
import { trainedMuscles } from "../lib/muscles.js";
import { weeks, weekStreak, fmtDuration, fmtNum } from "../lib/stats.js";
import { WeekBars } from "../components/Charts.jsx";
import Sheet from "../components/Sheet.jsx";
import Cover, { Avatar } from "../components/Cover.jsx";
import { haptic } from "../lib/haptics.js";
import { IconCalendar, IconDumbbell, IconImage, IconMedal, IconNext, IconSettings, IconTarget } from "../components/icons.jsx";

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
  const month = useMemo(() => trainedMuscles(workouts.filter((w) => w.startedAt >= Date.now() - 30 * 864e5), find), [workouts, customExercises]); // eslint-disable-line react-hooks/exhaustive-deps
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
          <TrendCard workouts={workouts} unit={profile.unit} />
          <button className="card muscles-card" onClick={() => setSheet("muscles")}>
            <b className="card-title">Muscles<IconNext size={20} /></b>
            <MuscleMap regions={month.regions} label="Muscles trained in the last 30 days" />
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

function TrendCard({ workouts, unit }) {
  const [metric, setMetric] = useState("ms");
  const m = METRICS.find((x) => x.id === metric);
  const [range, setRange] = useState(() => workouts.some((w) => w.startedAt < Date.now() - 42 * 864e5) ? 12 : 6);
  const wk = weeks(workouts, range, unit);
  return (
    <div className="card trend-card">
      <select className="link-select" aria-label="Chart range" value={range} onChange={(e) => { haptic(); setRange(+e.target.value); }}>
        <option value={6}>Last 6 weeks</option><option value={12}>Last 3 months</option>
      </select>
      {wk.some(w => w.workouts) ? <WeekBars key={range} axis={m.axis} time={metric === "ms"} format={value => m.head(value, unit)}
        values={wk.map(w => ({
          label: new Date(w.start).toLocaleDateString(undefined, {month:"short",day:"numeric"}),
          value: w[metric],
        }))} /> : <p className="muted chart-empty">No workouts yet</p>}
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
      {filmed.length ? (
        <div className="tl-grid">
          {filmed.map((w) => <Cover key={w.id} w={w} kind="cell" onOpen={() => onOpen(w.id)} />)}
        </div>
      ) : (
        <p className="muted pad">No timelapses yet</p>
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
            {okName ? "" : "3 to 20 letters, numbers, dots or underscores"}
          </small>
        </label>
      </div>
    </Sheet>
  );
}
