import { useStore } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { ago, allRecords, findPRs, fmtDuration, fmtNum, weekStart, workoutMs, workoutVolume } from "../lib/stats.js";
import Cover, { Avatar } from "../components/Cover.jsx";
import Thumb from "../components/Thumb.jsx";
import { IconBell, IconCalendar, IconCheck, IconPlus, IconTrophyFill, IconUsers } from "../components/icons.jsx";

const LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

// Feed of workouts. Friends' workouts land here too once accounts exist.
export default function Home({ nav, onStart }) {
  const { workouts, profile } = useStore();
  const name = profile.name || "You";
  const start = weekStart(Date.now());
  const trained = new Set(workouts.filter((w) => w.startedAt >= start).map((w) => new Date(w.startedAt).getDay()));
  const today = new Date().getDay();
  const weekCount = workouts.filter((w) => w.startedAt >= start).length;
  const newRecords = allRecords(workouts).filter((r) => r.w.startedAt >= Date.now() - 7 * 864e5).length;

  return (
    <section className="page">
      <header className="top">
        <h1 className="wordmark">Spotter<i className="dot-gold" aria-hidden="true" /></h1>
        <div className="pill-group">
          <button onClick={nav.calendar} aria-label="Calendar"><IconCalendar size={22} /></button>
          <span className="sep" aria-hidden="true" />
          <button onClick={nav.activity} aria-label={`Activity${newRecords ? `, ${newRecords} new records` : ""}`}>
            <IconBell size={22} />{newRecords > 0 && <i className="badge-dot" aria-hidden="true" />}
          </button>
        </div>
      </header>

      <div className="week-strip" aria-label={`This week: ${weekCount} of ${profile.weekGoal} workouts`}>
        <div className="week-strip-head">
          <b>This week</b>
          <span className={weekCount >= profile.weekGoal ? "goal met" : "goal"}>{weekCount} of {profile.weekGoal} workouts</span>
        </div>
        <ol>
          {LETTERS.map((l, i) => (
            <li key={i} className={(trained.has(i) ? "hit" : "") + (i === today ? " today" : "") + (i > today ? " later" : "")}>
              <span>{l}</span>
              <i>{trained.has(i) && <IconCheck size={14} />}</i>
            </li>
          ))}
        </ol>
      </div>

      {!workouts.length ? (
        <div className="empty-hero">
          <h2 className="display-md">No workouts yet<i className="dot-gold" aria-hidden="true" /></h2>
          <p className="muted">Log your sets, prop your phone up, and your workout shows up here with a timelapse of the whole session.</p>
          <button className="btn gold" onClick={onStart}><IconPlus size={20} /> Start a workout</button>
        </div>
      ) : (
        <div className="rule-label"><span>Your workouts</span></div>
      )}

      <div className="feed">
        {workouts.map((w) => <Post key={w.id} w={w} name={name} unit={profile.unit} workouts={workouts} onOpen={() => nav.workout(w.id)} />)}
      </div>

      {workouts.length > 0 && (
        <div className="friends-card">
          <span className="friends-icon"><IconUsers size={22} /></span>
          <div>
            <b>Friends are next</b>
            <p className="muted small">With accounts, you'll follow friends, see their workouts and timelapses here, and give kudos.</p>
          </div>
        </div>
      )}
    </section>
  );
}

function Post({ w, name, unit, workouts, onOpen }) {
  const custom = useStore((s) => s.customExercises);
  const find = (id) => findExercise(id, custom);
  const prs = findPRs(w, workouts).length;
  return (
    <article className="post">
      <header className="post-head">
        <Avatar name={name} />
        <div className="post-who">
          <b>{name}</b>
          <span>{ago(w.startedAt)}</span>
        </div>
      </header>
      <button className="post-main" onClick={onOpen}>
        <h2>{w.title}</h2>
        <dl className="post-stats">
          <div><dt>Time</dt><dd>{fmtDuration(workoutMs(w))}</dd></div>
          <div><dt>Volume</dt><dd>{fmtNum(workoutVolume(w, unit))} {unit}</dd></div>
          {prs > 0 && <div><dt>Records</dt><dd className="gold-text"><IconTrophyFill size={18} /> {prs}</dd></div>}
        </dl>
      </button>
      <Cover w={w} onOpen={onOpen} />
      <ul className="post-ex">
        {w.exercises.slice(0, 3).map((ex) => (
          <li key={ex.key}><Thumb e={find(ex.exId)} size={40} /><span>{ex.sets.length} {ex.sets.length === 1 ? "set" : "sets"} {fullName(find(ex.exId))}</span></li>
        ))}
      </ul>
      {w.exercises.length > 3 && <button className="see-more" onClick={onOpen}>See {w.exercises.length - 3} more exercise{w.exercises.length - 3 === 1 ? "" : "s"}</button>}
    </article>
  );
}
