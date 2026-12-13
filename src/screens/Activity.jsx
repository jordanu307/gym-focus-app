import { Screen } from "../components/Sheet.jsx";
import Cover, { Avatar } from "../components/Cover.jsx";
import { useStore } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { allRecords, prValue, PR_LABELS, weekStreak } from "../lib/stats.js";
import { IconFlame, IconTrophyFill } from "../components/icons.jsx";

const day = 864e5;
function group(t, now = Date.now()) {
  const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
  if (t >= d0.getTime()) return "Today";
  if (t >= d0.getTime() - day) return "Yesterday";
  if (t >= d0.getTime() - 6 * day) return "This week";
  return "Earlier";
}
function short(t, now = Date.now()) {
  const d = Math.floor((now - t) / day);
  return d < 1 ? `${Math.max(1, Math.floor((now - t) / 3600e3))}h` : d < 7 ? `${d}d` : `${Math.floor(d / 7)}w`;
}

// Your records and streaks, newest first. Kudos and comments from friends join this list later.
export default function Activity({ onBack, nav }) {
  const { workouts, profile, customExercises } = useStore();
  const find = (id) => findExercise(id, customExercises);
  // One row per exercise per workout, listing every record it set.
  const recs = [];
  for (const r of allRecords(workouts)) {
    const same = recs.find((x) => x.w === r.w && x.exId === r.exId);
    if (same) same.list.push(r); else recs.push({ w: r.w, exId: r.exId, list: [r] });
  }
  const streak = weekStreak(workouts);
  const groups = [];
  for (const r of recs) {
    const g = group(r.w.startedAt);
    if (!groups.length || groups[groups.length - 1].name !== g) groups.push({ name: g, items: [] });
    groups[groups.length - 1].items.push(r);
  }

  return (
    <Screen title="Activity" serif onBack={onBack}>
      {streak > 1 && (
        <div className="act-row">
          <span className="act-avatar"><Avatar name={profile.name} photo={profile.photo} size={52} /><i className="act-badge"><IconFlame size={14} /></i></span>
          <p><b>{streak}-week streak.</b> You've trained every week for {streak} weeks.</p>
        </div>
      )}
      {!recs.length && (
        <div className="empty-hero small">
          <p className="muted">When you lift more weight or do more reps than ever before on an exercise, the record shows up here.</p>
        </div>
      )}
      {groups.map((g) => (
        <section key={g.name} className="act-group">
          <h2>{g.name}</h2>
          {g.items.map((r, i) => (
            <div className="act-row" key={i}>
              <span className="act-avatar"><Avatar name={profile.name} photo={profile.photo} size={52} /><i className="act-badge"><IconTrophyFill size={14} /></i></span>
              <button className="act-text" onClick={() => nav.exercise(r.exId)}>
                New {PR_LABELS[r.list[0].kind][0].toLowerCase()}{PR_LABELS[r.list[0].kind].slice(1)} on <b>{fullName(find(r.exId))}</b>: {prValue(r.list[0], r.w.unit)}.{r.list.length > 1 && <span className="muted"> Plus {r.list.length - 1} more.</span>} <span className="muted">{short(r.w.startedAt)}</span>
              </button>
              <Cover w={r.w} kind="mini" onOpen={() => nav.workout(r.w.id)} />
            </div>
          ))}
        </section>
      ))}
    </Screen>
  );
}
