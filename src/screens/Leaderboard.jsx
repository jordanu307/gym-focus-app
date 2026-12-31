// This week's leaderboard among friends: the top three on the stage, who you're chasing, then everyone else.
// One number per person: points (lib/friends.js), volume or workouts.
import { useMemo, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import { Avatar } from "../components/Cover.jsx";
import Art from "../components/Art.jsx";
import { useStore, IS_DEMO } from "../lib/store.js";
import { useSocial, fromRow } from "../lib/social.js";
import { useAccount } from "../lib/account.js";
import { findExercise } from "../data/exercises.js";
import { METRICS, board, chase, myWeek } from "../lib/friends.js";
import { haptic } from "../lib/haptics.js";

export function useBoard(metric) {
  const { workouts, profile, customExercises } = useStore();
  const social = useSocial();
  const find = (id) => findExercise(id, customExercises);
  const week = useMemo(() => myWeek(workouts, find, profile.unit), [workouts, profile.unit, customExercises]); // eslint-disable-line react-hooks/exhaustive-deps
  // Each friend's week, worked out from the workouts they share with you.
  const friends = useMemo(() => social.friends.map((f) => ({
    id: f.id, name: f.name || f.username, username: f.username, photo: f.avatar,
    week: myWeek(social.workouts.filter((r) => r.user_id === f.id).map(fromRow), find, profile.unit),
  })), [social.friends, social.workouts, profile.unit, customExercises]); // eslint-disable-line react-hooks/exhaustive-deps
  return { rows: board(metric, { ...profile, week }, friends), unit: profile.unit, friendCount: friends.length };
}

// Days until the week starts over on Sunday.
const daysLeft = () => 7 - new Date().getDay();
export const ordinal = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");

export default function Leaderboard({ onBack, nav }) {
  const [metric, setMetric] = useState("points");
  const { rows, unit, friendCount } = useBoard(metric);
  const { user } = useAccount();
  const m = METRICS.find((x) => x.id === metric), value = (r) => m.fmt(r.week[metric], unit);
  const stage = rows.length >= 3 ? [rows[1], rows[0], rows[2]] : [], rest = stage.length ? rows.slice(3) : rows;
  const person = (r) => ({ name: r.name, photo: r.photo, color: r.color }), name = (r) => (r.me ? "You" : r.name);
  const me = chase(rows, metric), gap = me && (metric === "workouts" ? `${me.gap} ${me.gap === 1 ? "workout" : "workouts"}` : metric === "points" ? `${me.gap} ${me.gap === 1 ? "point" : "points"}` : m.fmt(me.gap, unit));
  return (
    <Screen title="Leaderboard" className="board" onBack={onBack}>
      <div className="seg-chips" role="tablist" aria-label="Rank by">
        {METRICS.map((x) => <button key={x.id} role="tab" aria-selected={metric === x.id} className={"chip" + (metric === x.id ? " solid" : "")} onClick={() => { haptic(); setMetric(x.id); }}>{x.label}</button>)}
      </div>
      {stage.length > 0 && <section className="stage">
        <p><Art name="clock" color="yellow" size={22} />{daysLeft() === 1 ? "Last day" : `${daysLeft()} days left`}</p>
        <ol key={metric} className="podium">
          {stage.map((r, i) => { const place = [2, 1, 3][i]; return (
            <li key={r.id} className={"place p" + place} aria-label={`${ordinal(place)}: ${name(r)}, ${value(r)}`}>
              {place === 1 && <Art name="crown" color="yellow" size={40} />}
              <Avatar {...person(r)} size={place === 1 ? 82 : 62} />
              <b>{name(r)}</b><strong>{value(r)}</strong>
              <span className="step" aria-hidden="true">{place}</span>
            </li>); })}
        </ol>
      </section>}
      {me && <section className="chase">
        <b className="chase-place">{ordinal(me.place)}</b>
        <div><b>{me.gap === 0 ? `Tied with ${me.name}` : me.ahead ? `${gap} ahead of ${me.name}` : `${gap} behind ${me.name}`}</b>
          <i aria-hidden="true"><i style={{ width: Math.max(4, 100 * me.share) + "%" }} /></i></div>
      </section>}
      {rest.length > 0 && <ol className="ranks" key={"list-" + metric} start={stage.length + 1}>
        {rest.map((r) => <li key={r.id} className={r.me ? "me" : ""}>
          <span className="rank">{rows.indexOf(r) + 1}</span><Avatar {...person(r)} size={48} /><b>{name(r)}</b><strong>{value(r)}</strong></li>)}
      </ol>}
      {IS_DEMO ? <p className="demo-note">Sample friends</p>
        : nav?.friends && <button className={"btn wide " + (friendCount ? "panel" : "accent")} onClick={nav.friends}>{user ? "Add friends" : "Sign in to add friends"}</button>}
    </Screen>
  );
}
