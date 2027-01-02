import { Screen } from "../components/Sheet.jsx";
import Cover from "../components/Cover.jsx";
import Thumb from "../components/Thumb.jsx";
import Art from "../components/Art.jsx";
import { useStore } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { allRecords, prValue, PR_LABELS, weekStreak } from "../lib/stats.js";

const day = 864e5;
function group(t, now = Date.now()) {
  const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
  if (t >= d0.getTime()) return "Today";
  if (t >= d0.getTime() - day) return "Yesterday";
  if (t >= d0.getTime() - 6 * day) return "This week";
  return "Earlier";
}
// The heading already says today or yesterday, so only older rows need a day.
const when = (t, heading) => heading === "This week" ? new Date(t).toLocaleDateString(undefined, { weekday: "long" }) : heading === "Earlier" ? new Date(t).toLocaleDateString(undefined, { month: "long", day: "numeric" }) : "";

// Your records and streaks, newest first. Props and comments from friends join this list later.
export default function Activity({ onBack, nav }) {
  const { workouts, customExercises, profile } = useStore();
  const find = (id) => findExercise(id, customExercises);
  // One row per exercise per workout, listing every record it set.
  const recs = [];
  for (const r of allRecords(workouts)) {
    const same = recs.find((x) => x.w === r.w && x.exId === r.exId);
    if (same) same.list.push(r); else recs.push({ w: r.w, exId: r.exId, list: [r] });
  }
  const streak = weekStreak(workouts, undefined, profile.restDays);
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
          <Art name="flame" color="orange" size={56} />
          <p><b>{streak}-week streak</b></p>
        </div>
      )}
      {!recs.length && (
        <div className="empty-hero small">
          <p className="muted">No records yet</p>
        </div>
      )}
      {groups.map((g) => (
        <section key={g.name} className="act-group">
          <h2>{g.name}</h2>
          {g.items.map((r, i) => (
            <div className="act-row" key={i}>
              <Thumb e={find(r.exId)} size={56} />
              <button className="act-text" onClick={() => nav.exercise(r.exId)}>
                <b>{fullName(find(r.exId))}</b>{when(r.w.startedAt, g.name) && <small>{when(r.w.startedAt, g.name)}</small>}
                {r.list.map(p => <span className="act-value" key={p.kind}>{PR_LABELS[p.kind]} <strong>{prValue(p,r.w.unit)}</strong></span>)}
              </button>
              <Cover w={r.w} kind="mini" onOpen={() => nav.workout(r.w.id)} />
            </div>
          ))}
        </section>
      ))}
    </Screen>
  );
}
