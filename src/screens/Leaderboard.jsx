import { useMemo, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import { Avatar } from "../components/Cover.jsx";
import { useStore, IS_DEMO } from "../lib/store.js";
import { useSocial, fromRow } from "../lib/social.js";
import { useAccount } from "../lib/account.js";
import { findExercise } from "../data/exercises.js";
import { METRICS, board, myWeek, friendWeek } from "../lib/friends.js";
import { haptic } from "../lib/haptics.js";

export function useBoard(metric) {
  const { workouts, profile, customExercises } = useStore();
  const social = useSocial();
  const find = (id) => findExercise(id, customExercises);
  const week = useMemo(() => myWeek(workouts, find, profile.unit), [workouts, profile.unit, customExercises]); // eslint-disable-line react-hooks/exhaustive-deps
  // Each friend's week, worked out from the workouts they share with you.
  const friends = useMemo(() => social.friends.map((f) => ({
    id: f.id, name: f.name || f.username, username: f.username, photo: f.avatar,
    week: friendWeek(social.workouts.filter((r) => r.user_id === f.id).map(fromRow), find, profile.unit),
  })), [social.friends, social.workouts, profile.unit, customExercises]); // eslint-disable-line react-hooks/exhaustive-deps
  return { rows: board(metric, { ...profile, week }, friends), unit: profile.unit, friendCount: friends.length };
}

function Result({ row, metric, unit }) {
  const value = row.week[metric.id];
  if (metric.id !== "grade") return metric.fmt(value, unit);
  if (!row.week.workouts) return "–";
  return <span className="board-score">{metric.fmt(value)} <small>{value}/100</small></span>;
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
        <span className="lb-val"><Result row={r} metric={m} unit={unit} /></span>
      </div>
    );
  });
}

// This week's leaderboard among friends, by grade (efficiency), volume, workouts or focus.
export default function Leaderboard({ onBack, nav }) {
  const [metric, setMetric] = useState("grade");
  const { rows, unit, friendCount } = useBoard(metric);
  const { user } = useAccount();
  const m = METRICS.find((x) => x.id === metric);
  const top = rows.slice(0, 3);
  return (
    <Screen title="Leaderboard" className="board" serif onBack={onBack}>
      <div className="chips scroll" role="tablist">
        {METRICS.map((x) => <button key={x.id} role="tab" aria-selected={metric === x.id} className={"chip" + (metric === x.id ? " solid" : "")} onClick={() => { haptic(); setMetric(x.id); }}>{x.label}</button>)}
      </div>
      <h2 className="board-heading">This week</h2>
      {rows.length >= 3 && (
        <div key={metric} className="podium" aria-hidden="true">
          {[top[1], top[0], top[2]].map((r, i) => (
            <div key={r.id} className={"p" + [2, 1, 3][i]}>
              <Avatar name={r.name} photo={r.photo} size={[48, 60, 44][i]} />
              <b>{r.me ? "You" : r.name}</b>
              <span><Result row={r} metric={m} unit={unit} /></span>
              <span className="stand">{[2, 1, 3][i]}</span>
            </div>
          ))}
        </div>
      )}
      <div className="lb-card" key={"list-" + metric}><BoardRows rows={rows} metric={metric} unit={unit} /></div>
      {IS_DEMO
        ? <p className="demo-note">Demo friends</p>
        : !friendCount && (
          <div className="demo-note">
            <p>{user ? "Add friends and they show up here with their week." : "Sign in and add friends to see how your week stacks up."}</p>
            {nav?.friends && <button className="btn accent small" onClick={nav.friends}>{user ? "Add friends" : "Sign in"}</button>}
          </div>
        )}
    </Screen>
  );
}
