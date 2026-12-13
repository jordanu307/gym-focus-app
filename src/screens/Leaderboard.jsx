import { useMemo, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import { Avatar } from "../components/Cover.jsx";
import { useStore } from "../lib/store.js";
import { findExercise } from "../data/exercises.js";
import { METRICS, board, hasFriends, myWeek } from "../lib/friends.js";
import { haptic } from "../lib/haptics.js";

export function useBoard(metric) {
  const { workouts, profile, customExercises } = useStore();
  const week = useMemo(() => myWeek(workouts, (id) => findExercise(id, customExercises), profile.unit), [workouts, profile.unit, customExercises]);
  return { rows: board(metric, { ...profile, week }), unit: profile.unit };
}

export function BoardRows({ rows, metric, unit, limit = rows.length }) {
  const m = METRICS.find((x) => x.id === metric);
  const shown = rows.slice(0, limit);
  const me = rows.findIndex((r) => r.me);
  if (me >= limit) shown.push(rows[me]);
  return shown.map((r) => {
    const rank = rows.indexOf(r) + 1;
    return (
      <div key={r.id} className={"lb-row" + (r.me ? " me" : "")}>
        <span className={"lb-rank r" + rank}>{rank}</span>
        <Avatar name={r.name} photo={r.photo} size={40} />
        <span className="lb-name"><b>{r.me ? `${r.name} (you)` : r.name}</b>{r.username && <span>@{r.username}</span>}</span>
        <span className="lb-val">{m.fmt(r.week[metric], unit)}</span>
      </div>
    );
  });
}

// This week's leaderboard among friends, by grade (efficiency), volume, workouts or focus.
export default function Leaderboard({ onBack }) {
  const [metric, setMetric] = useState("grade");
  const { rows, unit } = useBoard(metric);
  const m = METRICS.find((x) => x.id === metric);
  const top = rows.slice(0, 3);
  return (
    <Screen title="Leaderboard" serif onBack={onBack}>
      <div className="chips scroll" role="tablist">
        {METRICS.map((x) => <button key={x.id} role="tab" aria-selected={metric === x.id} className={"chip" + (metric === x.id ? " solid" : "")} onClick={() => { haptic(); setMetric(x.id); }}>{x.label}</button>)}
      </div>
      <p className="muted small">{m.note} Resets every Sunday.</p>
      {rows.length >= 3 && (
        <div className="podium" aria-hidden="true">
          {[top[1], top[0], top[2]].map((r, i) => (
            <div key={r.id} className={"p" + [2, 1, 3][i]}>
              <Avatar name={r.name} photo={r.photo} size={[48, 60, 44][i]} />
              <b>{r.me ? "You" : r.name}</b>
              <span>{m.fmt(r.week[metric], unit)}</span>
              <span className="stand">{[2, 1, 3][i]}</span>
            </div>
          ))}
        </div>
      )}
      <div className="lb-card"><BoardRows rows={rows} metric={metric} unit={unit} /></div>
      {hasFriends()
        ? <p className="demo-note">These friends are samples so you can try the leaderboard. Real friends join when accounts are added.</p>
        : <p className="demo-note">Friends join the board when accounts are added. For now it's you against your own week.</p>}
    </Screen>
  );
}
