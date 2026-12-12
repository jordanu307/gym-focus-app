import { useState } from "react";
import { useStore } from "../lib/store.js";
import { fmtDuration, sessionMs, sessionQuality, sessionReps, focusPct, weekMinutes } from "../lib/stats.js";

const BOARDS = [
  { id: "reps", label: "Reps", fmt: (v) => v },
  { id: "sets", label: "Sets", fmt: (v) => v },
  { id: "time", label: "Time", fmt: (v) => fmtDuration(v) },
  { id: "quality", label: "Rep quality", fmt: (v) => (v == null ? "–" : v) },
  { id: "focus", label: "Focus", fmt: (v) => (v == null ? "–" : `${v}%`) },
];

// Made-up lifters so you can see how the board works before accounts exist. Always labeled as examples.
const EXAMPLES = [
  { name: "Example: Sam", reps: 212, sets: 24, time: 4.6 * 3600e3, quality: 81, focus: 92 },
  { name: "Example: Priya", reps: 168, sets: 20, time: 3.9 * 3600e3, quality: 88, focus: 97 },
  { name: "Example: Marcus", reps: 254, sets: 27, time: 5.2 * 3600e3, quality: 72, focus: 78 },
  { name: "Example: Lena", reps: 96, sets: 12, time: 2.1 * 3600e3, quality: 90, focus: 95 },
];

function myWeek(sessions) {
  const { start } = weekMinutes(sessions, 0);
  const wk = sessions.filter((s) => s.startedAt >= start);
  const qs = wk.map(sessionQuality).filter((q) => q != null);
  return {
    reps: wk.reduce((n, s) => n + sessionReps(s), 0),
    sets: wk.reduce((n, s) => n + s.sets.length, 0),
    time: wk.reduce((n, s) => n + sessionMs(s), 0),
    quality: qs.length ? Math.round(qs.reduce((a, b) => a + b, 0) / qs.length) : null,
    focus: wk.length ? Math.round(wk.reduce((n, s) => n + focusPct(s), 0) / wk.length) : null,
  };
}

export default function Friends() {
  const { profile, sessions } = useStore();
  const [board, setBoard] = useState("reps");
  const [examples, setExamples] = useState(true);
  const b = BOARDS.find((x) => x.id === board);
  const me = { name: profile.name || "You", me: true, ...myWeek(sessions) };
  const rows = [me, ...(examples ? EXAMPLES : [])].sort((x, y) => (y[board] ?? -1) - (x[board] ?? -1));

  return (
    <section className="page friends">
      <header className="page-head">
        <h1 className="wordmark">spotter</h1>
      </header>

      <div className="notice">
        <p><b>Friends arrive with accounts.</b> Then you'll add friends by username and compete on reps, sets, time in the gym, rep quality and focus each week.</p>
        <label className="toggle"><input type="checkbox" checked={examples} onChange={(e) => setExamples(e.target.checked)} /> Show example lifters</label>
      </div>

      <h2 className="board-title">This week</h2>
      <div className="chips" role="tablist" aria-label="Leaderboard">
        {BOARDS.map((x) => (
          <button key={x.id} role="tab" aria-selected={board === x.id} className={"chip" + (board === x.id ? " on" : "")} onClick={() => setBoard(x.id)}>{x.label}</button>
        ))}
      </div>

      <ol className="board">
        {rows.map((r, i) => (
          <li key={r.name} className={r.me ? "me" : "example"}>
            <span className="rank">{i + 1}</span>
            <span className="avatar sm" aria-hidden="true">{r.me ? (profile.name || "Y").slice(0, 1).toUpperCase() : r.name.split(": ")[1][0]}</span>
            <span className="who">{r.me ? (profile.name ? `${profile.name} (you)` : "You") : r.name}</span>
            <span className="val">{b.fmt(r[board])}</span>
          </li>
        ))}
      </ol>
      <p className="muted small">Rep quality scores depth, control on the way down, and how consistent your reps are. Focus is how much of your workout the app stayed open instead of you scrolling.</p>
    </section>
  );
}
