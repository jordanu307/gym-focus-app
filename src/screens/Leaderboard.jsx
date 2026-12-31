// This week's leaderboard among friends. One number per person: score, volume or workouts.
import { useMemo, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import { Avatar } from "../components/Cover.jsx";
import Art from "../components/Art.jsx";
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

// Days until the week starts over on Sunday.
const daysLeft = () => 7 - new Date().getDay();

export default function Leaderboard({ onBack, nav }) {
  const [metric, setMetric] = useState("grade");
  const { rows, unit, friendCount } = useBoard(metric);
  const { user } = useAccount();
  const m = METRICS.find((x) => x.id === metric);
  const value = (r) => m.fmt(r.week[metric], unit);
  const podium = rows.length >= 3 ? [rows[1], rows[0], rows[2]] : [];
  const person = (r) => ({ name: r.name, photo: r.photo, color: r.color });
  return (
    <Screen title="Leaderboard" className="board" onBack={onBack}>
      <div className="seg-chips" role="tablist" aria-label="Rank by">
        {METRICS.map((x) => <button key={x.id} role="tab" aria-selected={metric === x.id} className={"chip" + (metric === x.id ? " solid" : "")} onClick={() => { haptic(); setMetric(x.id); }}>{x.label}</button>)}
      </div>
      <p className="board-ends"><Art name="clock" color="orange" size={22} />{daysLeft() === 1 ? "Last day" : `${daysLeft()} days left`}</p>
      {podium.length > 0 && <div key={metric} className="podium" aria-hidden="true">
        {podium.map((r, i) => { const place = [2, 1, 3][i]; return (
          <div key={r.id} className={"place p" + place}>
            {place === 1 && <Art name="crown" color="yellow" size={38} />}
            <Avatar {...person(r)} size={place === 1 ? 84 : 64} />
            <b>{r.me ? "You" : r.name}</b>
            <span className="step"><i>{place}</i><strong>{value(r)}</strong></span>
          </div>); })}
      </div>}
      <ol className="ranks" key={"list-" + metric}>
        {rows.map((r, i) => <li key={r.id} className={(r.me ? "me" : "") + (podium.length && i < 3 ? " top" : "")}>
          <span className="rank">{i + 1}</span><Avatar {...person(r)} size={46} />
          <b>{r.me ? "You" : r.name}</b><strong>{value(r)}</strong></li>)}
      </ol>
      {IS_DEMO ? <p className="demo-note">Sample friends</p>
        : !friendCount && nav?.friends && <button className="btn accent wide" onClick={nav.friends}>{user ? "Add friends" : "Sign in to add friends"}</button>}
    </Screen>
  );
}
