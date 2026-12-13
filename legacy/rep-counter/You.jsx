import { useEffect, useState } from "react";
import { useStore, updateProfile, deleteSession } from "../lib/store.js";
import { loadFrames, deleteFrames, loadTrace } from "../lib/frames.js";
import {
  totals, streakDays, weekMinutes, counterAccuracy, fmtDuration, sessionMs, sessionReps,
  sessionQuality, focusPct, setReps, sessionVolume,
} from "../lib/stats.js";
import { exerciseById } from "../engine/exercises.js";
import Sheet from "../components/Sheet.jsx";
import Flipbook from "../components/Flipbook.jsx";
import { IconFlame, IconGrid, IconTrend } from "../components/icons.jsx";

export default function You({ openId, onOpened }) {
  const { profile, sessions: all } = useStore();
  const [view, setView] = useState("stats");
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(null);

  useEffect(() => {
    if (openId) { setOpen(openId); setView("sessions"); onOpened(); }
  }, [openId, onOpened]);

  const sessions = filter === "all" ? all : all.filter((s) => s.exercise === filter);
  const t = totals(all);
  const streak = streakDays(all);
  const used = [...new Set(all.map((s) => s.exercise))];
  const openSession = all.find((s) => s.id === open);

  return (
    <section className="page you">
      <header className="you-head">
        <div className="avatar" aria-hidden="true">{(profile.name || "?").slice(0, 1).toUpperCase()}</div>
        <div className="you-id">
          <input className="name-input" value={profile.name} placeholder="Your name"
            onChange={(e) => updateProfile({ name: e.target.value })} aria-label="Your name" />
          <span className={"streak" + (streak ? "" : " zero")}><IconFlame size={16} />{streak}-day streak</span>
        </div>
      </header>

      <div className="stat-row">
        <Stat value={fmtDuration(t.ms, { seconds: true })} label="All time" />
        <Stat value={t.reps} label="Reps" />
        <Stat value={fmtDuration(t.longestMs, { seconds: true })} label="Longest" />
      </div>

      <div className="seg" role="tablist">
        <button role="tab" aria-selected={view === "stats"} className={view === "stats" ? "on" : ""} onClick={() => setView("stats")}><IconTrend /> <span>Stats</span></button>
        <button role="tab" aria-selected={view === "sessions"} className={view === "sessions" ? "on" : ""} onClick={() => setView("sessions")}><IconGrid /> <span>Sessions</span></button>
      </div>

      {used.length > 1 && (
        <div className="chips" role="group" aria-label="Filter by exercise">
          <button className={"chip" + (filter === "all" ? " on" : "")} onClick={() => setFilter("all")}>All</button>
          {used.map((id) => (
            <button key={id} className={"chip" + (filter === id ? " on" : "")} onClick={() => setFilter(id)}>
              <span className={"dot plate-" + id} />{exerciseById(id).name}
            </button>
          ))}
        </div>
      )}

      {!all.length && (
        <div className="empty-state">
          <p>Your workouts land here: time, reps, depth and a timelapse of every set.</p>
          <p className="muted">Go to Lift, turn on the camera, and start your first set.</p>
        </div>
      )}

      {all.length > 0 && view === "stats" && <StatsView sessions={sessions} all={all} />}
      {all.length > 0 && view === "sessions" && (
        <div className="grid">
          {sessions.map((s) => <SessionTile key={s.id} s={s} onOpen={() => setOpen(s.id)} />)}
        </div>
      )}

      {openSession && <SessionView s={openSession} unit={profile.unit} onClose={() => setOpen(null)} />}

      <footer className="settings">
        <label>Units
          <select value={profile.unit} onChange={(e) => updateProfile({ unit: e.target.value })}>
            <option value="lb">lb</option><option value="kg">kg</option>
          </select>
        </label>
        <label>Body tracking
          <select value={profile.model} onChange={(e) => updateProfile({ model: e.target.value })}>
            <option value="full">Accurate (recommended)</option>
            <option value="lite">Fast (older phones)</option>
          </select>
        </label>
        <p className="muted small">Your workouts are saved on this phone only, until accounts arrive. Changing body tracking takes effect next time you open the app.</p>
        <button className="btn ghost small" onClick={() => exportData(all)} disabled={!all.length}>Export workout data</button>
        <p className="muted small">Downloads every set's rep counts and motion data as a file. Share it when the counter gets something wrong so it can be tuned.</p>
      </footer>
    </section>
  );
}

function Stat({ value, label }) {
  return <div className="stat"><b>{value}</b><span>{label}</span></div>;
}

function StatsView({ sessions, all }) {
  const [offset, setOffset] = useState(0);
  const wk = weekMinutes(sessions, offset);
  const prev = weekMinutes(sessions, offset - 1);
  const total = wk.days.reduce((a, b) => a + b, 0);
  const prevTotal = prev.days.reduce((a, b) => a + b, 0);
  const activeDays = wk.days.filter((d) => d > 0).length;
  const end = new Date(wk.start); end.setDate(end.getDate() + 7);
  const inWeek = sessions.filter((s) => s.startedAt >= wk.start && s.startedAt < end);
  const acc = counterAccuracy(all);
  const label = offset === 0 ? "This week" : offset === -1 ? "Last week"
    : wk.start.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const diff = total - prevTotal;

  return (
    <div className="stats-view">
      <div className="card week">
        <div className="week-nav">
          <button className="icon-btn" onClick={() => setOffset(offset - 1)} aria-label="Previous week">‹</button>
          <span>{label}</span>
          <button className="icon-btn" onClick={() => setOffset(Math.min(0, offset + 1))} disabled={offset === 0} aria-label="Next week">›</button>
        </div>
        <div className="week-nums">
          <div>
            <span className="lbl">Total time</span>
            <b className="num-xl">{fmtDuration(total * 60000, { seconds: true })}</b>
            {prevTotal > 0 && <span className={"delta" + (diff >= 0 ? " up" : " down")}>{diff >= 0 ? "+" : "−"}{fmtDuration(Math.abs(diff) * 60000)} vs week before</span>}
          </div>
          <div className="week-side">
            <span className="lbl">Daily average</span>
            <b className="num-m">{fmtDuration(activeDays ? (total / activeDays) * 60000 : 0, { seconds: true })}</b>
            <span className="lbl">Reps</span>
            <b className="num-m">{inWeek.reduce((n, s) => n + sessionReps(s), 0)}</b>
          </div>
        </div>
        <WeekChart days={wk.days} />
      </div>

      <div className="card accuracy">
        <h3>Camera count accuracy</h3>
        {acc ? (
          <>
            <p className="num-l">{acc.exactPct}% <span className="muted">of {acc.sets} sets exactly right</span></p>
            <p className="muted small">Off by {acc.avgMiss.toFixed(1)} reps on average. Fix the count after each set so this stays honest.</p>
          </>
        ) : <p className="muted small">After each set, fix the rep count if the camera got it wrong. This tracks how often it's right.</p>}
      </div>
    </div>
  );
}

function WeekChart({ days }) {
  const max = Math.max(60, ...days);
  const today = new Date().getDay();
  return (
    <div className="chart" role="img" aria-label={`Minutes lifted each day: ${days.map((d) => Math.round(d)).join(", ")}`}>
      {days.map((m, i) => (
        <div key={i} className={"col" + (i === today ? " today" : "")}>
          <div className="bar-wrap">{m > 0 ? <div className="bar" style={{ height: `${(m / max) * 100}%` }} /> : <div className="nub" />}</div>
          <span>{"SMTWTFS"[i]}</span>
        </div>
      ))}
    </div>
  );
}

function SessionTile({ s, onOpen }) {
  const [cover, setCover] = useState(null);
  useEffect(() => {
    let url;
    loadFrames(s.id, 0).then((f) => {
      if (f.length) { url = URL.createObjectURL(f[Math.floor(f.length / 2)]); setCover(url); }
    }).catch(() => {});
    return () => url && URL.revokeObjectURL(url);
  }, [s.id]);
  return (
    <button className="tile" onClick={onOpen} aria-label={`${exerciseById(s.exercise).name}, ${new Date(s.startedAt).toLocaleDateString()}`}>
      {cover ? <img src={cover} alt="" /> : <div className="tile-blank" />}
      <span className={"tile-dot dot plate-" + s.exercise} />
      <span className="badge">{fmtDuration(sessionMs(s), { seconds: true })}</span>
      <span className="badge right">{sessionReps(s)} reps</span>
    </button>
  );
}

function SessionView({ s, unit, onClose }) {
  const [frames, setFrames] = useState({});
  const [pick, setPick] = useState(0);
  useEffect(() => {
    s.sets.forEach((set) => loadFrames(s.id, set.idx).then((f) => setFrames((m) => ({ ...m, [set.idx]: f }))).catch(() => {}));
  }, [s]);
  const q = sessionQuality(s);
  const vol = sessionVolume(s);
  const remove = async () => {
    if (!confirm("Delete this workout and its timelapses? This can't be undone.")) return;
    try { await deleteFrames(s.id, s.sets.length); } catch { /* already gone */ }
    deleteSession(s.id);
    onClose();
  };
  const when = new Date(s.startedAt).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  return (
    <Sheet title={exerciseById(s.exercise).name} onClose={onClose} tall>
      <p className="muted small">{when}</p>
      <Flipbook key={pick} blobs={frames[pick] || []} className="session-flip" />
      <div className="set-picks" role="group" aria-label="Timelapse for set">
        {s.sets.map((set) => (
          <button key={set.idx} className={"pill" + (pick === set.idx ? " on" : "")} onClick={() => setPick(set.idx)}>Set {set.idx + 1}</button>
        ))}
      </div>
      <dl className="facts">
        <div><dt>Time</dt><dd>{fmtDuration(sessionMs(s), { seconds: true })}</dd></div>
        <div><dt>Reps</dt><dd>{sessionReps(s)}</dd></div>
        <div><dt>Quality</dt><dd>{q ?? "–"}</dd></div>
        <div><dt>Focus</dt><dd>{focusPct(s)}%</dd></div>
        {vol > 0 && <div><dt>Volume</dt><dd>{vol.toLocaleString()} {unit}</dd></div>}
      </dl>
      <table className="sets-table">
        <thead><tr><th>Set</th><th>Reps</th><th>Weight</th><th>Parallel</th><th>Quality</th></tr></thead>
        <tbody>
          {s.sets.map((set) => (
            <tr key={set.idx}>
              <td>{set.idx + 1}</td>
              <td>{setReps(set)}{set.actual != null && set.actual !== set.counted && <span className="muted small"> (cam {set.counted})</span>}</td>
              <td>{set.weight ? `${set.weight} ${set.unit}` : "Body"}</td>
              <td>{set.summary?.reps ? `${set.summary.parallelReps}/${set.summary.reps}` : "–"}</td>
              <td>{set.summary?.avgScore ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Focus is the share of the workout the app stayed open. Switching to other apps lowers it.</p>
      <button className="btn danger" onClick={remove}>Delete workout</button>
    </Sheet>
  );
}


async function exportData(sessions) {
  const out = [];
  for (const s of sessions) {
    const sets = [];
    for (const set of s.sets) sets.push({ ...set, trace: await loadTrace(s.id, set.idx).catch(() => []) });
    out.push({ ...s, sets });
  }
  const blob = new Blob([JSON.stringify({ app: "spotter", version: 3, exportedAt: new Date().toISOString(), traceColumns: ["t_ms", "thigh_angle", "hip_drop", "squat_down_votes"], sessions: out })], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `spotter-data-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
