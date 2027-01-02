// You: who you are, how strong you are, what you've earned, and all your timelapses.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../lib/store.js";
import EditProfile from "../components/EditProfile.jsx";
import { safeLink } from "../lib/links.js";
import { useSocial } from "../lib/social.js";
import { findExercise, fullName } from "../data/exercises.js";
import Muscles from "./Muscles.jsx";
import Badges, { BadgeSheet, BadgeTile, useBadges } from "./Badges.jsx";
import YearReview from "./YearReview.jsx";
import Art from "../components/Art.jsx";
import MuscleMap from "../components/MuscleMap.jsx";
import { yearsText } from "../components/Wheel.jsx";
import { trainedMuscles } from "../lib/muscles.js";
import { strengthScores } from "../lib/strength.js";
import { reviewTime, yearReview } from "../lib/year.js";
import { allRecords, weeks, weekStart, weekStreak, weekSummary, rangeStart, shiftDays, workoutMs, workoutVolume, fmtDuration, fmtNum } from "../lib/stats.js";
import { DayStack, WeekStack, MuscleTime } from "../components/Charts.jsx";
import Cover, { Avatar } from "../components/Cover.jsx";
import Post from "../components/Post.jsx";
import { haptic } from "../lib/haptics.js";
import { IconBack, IconNext, IconSettings, IconShare } from "../components/icons.jsx";
import { SITE_URL, canShareLinks, shareLink } from "../lib/native.js";

const compact = new Intl.NumberFormat("en", { notation:"compact", maximumFractionDigits:1 });
const METRICS = [
  { id: "ms", label: "Time", head: fmtDuration, short: fmtDuration, axis: fmtDuration },
  { id: "volume", label: "Volume", head: (v, u) => `${fmtNum(v)} ${u}`, short: (v, u) => `${compact.format(v)} ${u}`, axis: compact.format },
  { id: "reps", label: "Reps", head: v => `${fmtNum(v)} reps`, short: v => fmtNum(v), axis: compact.format },
];

export default function Profile({ nav }) {
  const { profile, workouts, customExercises } = useStore();
  const find = (id) => findExercise(id, customExercises);
  const [view, setView] = useState("stats");
  const [sheet, setSheet] = useState(null); // "edit" | "muscles" | "badges" | "year"
  const [badge, openBadge] = useState(null);
  const [note, say] = useState("");
  const social = useSocial();
  const requests = social.incoming.length;
  const earned = useBadges();
  const month = useMemo(() => trainedMuscles(workouts.filter((w) => w.startedAt >= rangeStart("month")), find), [workouts, customExercises]); // eslint-disable-line react-hooks/exhaustive-deps
  const strength = useMemo(() => strengthScores(workouts, find, profile), [workouts, profile]); // eslint-disable-line react-hooks/exhaustive-deps
  const records = useMemo(() => new Set(allRecords(workouts).map((r) => r.w.id + r.exId)).size, [workouts]);
  const year = new Date().getFullYear(), hasYear = useMemo(() => reviewTime() && yearReview(workouts, year, find, profile.unit)?.workouts >= 3, [workouts, year]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = profile.name || "You", link = safeLink(profile.link);
  const favorite = profile.favorite && findExercise(profile.favorite, customExercises);
  const ms = workouts.reduce((n, w) => n + workoutMs(w), 0), hours = Math.round(ms / 36e5), volume = workouts.reduce((n, w) => n + workoutVolume(w, profile.unit), 0);
  const show = (v) => { if (view !== v) haptic(); setView(v); };
  const about = [profile.gym, profile.since && `Training for ${yearsText(profile.since).toLowerCase()}`, favorite && `Loves ${fullName(favorite)}`].filter(Boolean);
  const share = async () => {
    const text = `${profile.username ? "@" + profile.username : name} on Spotter`;
    if (canShareLinks()) return shareLink(text);
    try { await navigator.clipboard.writeText(`${text} ${SITE_URL}`); say("Copied"); setTimeout(() => say(""), 2500); } catch { /* not allowed */ }
  };

  return (
    <section className="page profile-page">
      <header className="top">
        <h1 className="title">{profile.username ? "@" + profile.username : "Profile"}</h1>
        <div className="top-actions">
          <button className="round-btn" onClick={share} aria-label="Share profile"><IconShare size={25} /></button>
          <button className="round-btn" onClick={nav.settings} aria-label="Settings"><IconSettings size={25} /></button>
        </div>
      </header>
      {note && <p className="muted small" role="status">{note}</p>}

      <div className="my-top">
        <Avatar name={name} photo={profile.photo} color={profile.color} size={92} />
        <div><b>{name}</b>
          <dl><div><dd>{workouts.length}</dd><dt>Workouts</dt></div><div><dd>{social.friends.length}</dd><dt>Friends</dt></div><div><dd>{weekStreak(workouts, undefined, profile.restDays)}</dd><dt>Week streak</dt></div></dl></div>
      </div>
      {(profile.bio || link || about.length > 0 || profile.styles?.length > 0) && <div className="me-about">
        {profile.bio && <p>{profile.bio}</p>}
        {link && <a href={link} target="_blank" rel="noopener noreferrer nofollow">{link.replace(/^https?:\/\/(www\.)?|\/$/g, "")}</a>}
        {about.length > 0 && <ul className="me-facts">{about.map((x) => <li key={x}>{x}</li>)}</ul>}
        {profile.styles?.length > 0 && <ul className="me-styles">{profile.styles.map((x) => <li key={x}>{x}</li>)}</ul>}
      </div>}
      <div className="two-btns">
        <button className="btn panel" onClick={() => setSheet("edit")}>Edit profile</button>
        <button className="btn accent" onClick={nav.friends}>{social.friends.length ? "Friends" : "Add friends"}</button>
      </div>
      {requests > 0 && <button className="tile request-banner" onClick={nav.friends}><Art name="friends" color="blue" size={38} /><b>{requests} friend request{requests === 1 ? "" : "s"}</b><IconNext size={20} /></button>}

      <div className="icon-tabs" role="tablist">
        <button role="tab" aria-selected={view === "stats"} className={view === "stats" ? "on" : ""} onClick={() => show("stats")}>Stats</button>
        <button role="tab" aria-selected={view === "workouts"} className={view === "workouts" ? "on" : ""} onClick={() => show("workouts")}>Workouts</button>
        <button role="tab" aria-selected={view === "grid"} className={view === "grid" ? "on" : ""} onClick={() => show("grid")}>Timelapses</button>
      </div>

      {view === "grid" ? <Grid workouts={workouts} onOpen={nav.workout} /> : view === "workouts" ? <Past workouts={workouts} profile={profile} nav={nav} /> : <>
        {hasYear && <button className="year-card" onClick={() => { haptic(); setSheet("year"); }}><Art name="trophy" color="yellow" size={60} /><span><b>Your {year}</b><small>See your year in review</small></span><IconNext size={24} /></button>}

        <div className="overview">
          <button onClick={() => setSheet("muscles")}><Art name="bolt" color="yellow" size={34} /><span><b>{strength.overall ?? "–"}</b><small>Strength score</small></span></button>
          <button onClick={nav.activity}><Art name="medal" color="yellow" size={34} /><span><b>{records}</b><small>Records</small></span></button>
          <div><Art name="clock" color="orange" size={34} /><span><b>{hours || fmtDuration(ms)}</b><small>{hours === 1 ? "Hour trained" : hours ? "Hours trained" : "Time trained"}</small></span></div>
          <div><Art name="dumbbell" color="violet" size={34} /><span><b>{compact.format(volume)}</b><small>{profile.unit} lifted</small></span></div>
        </div>

        <Trainings workouts={workouts} find={find} unit={profile.unit} />

        <button className="muscles-card" onClick={() => setSheet("muscles")}>
          <span className="band-head"><h2>Muscles</h2><IconNext size={22} /></span>
          <MuscleMap regions={month.regions} label="Muscles trained in the last month" />
        </button>

        <div className="band-head badge-head"><h2>Badges</h2><button className="text-btn accent" onClick={() => setSheet("badges")}>See all</button></div>
        <div className="badge-grid">{earned.slice(0, 3).map((b) => <BadgeTile key={b.id} b={b} onClick={() => { haptic(); openBadge(b); }} />)}</div>

        <div className="tiles dash">
          <button className="tile" onClick={nav.exercises}><Art name="dumbbell" color="blue" size={34} /> Exercises</button>
          <button className="tile" onClick={nav.goals}><Art name="target" color="red" size={34} /> Goals</button>
          <button className="tile" onClick={nav.calendar}><Art name="calendar" color="green" size={34} /> Calendar</button>
          <button className="tile" onClick={nav.leaderboard}><Art name="trophy" color="yellow" size={34} /> Leaderboard</button>
        </div>
      </>}

      {sheet === "edit" && <EditProfile onClose={() => setSheet(null)} />}
      {sheet === "muscles" && <Muscles onBack={() => setSheet(null)} nav={nav} />}
      {sheet === "badges" && <Badges onBack={() => setSheet(null)} />}
      {sheet === "year" && <YearReview year={year} onBack={() => setSheet(null)} />}
      {badge && <BadgeSheet b={badge} onClose={() => openBadge(null)} />}
    </section>
  );
}

const shortDate = (at) => new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });

// Week shows each day; the longer ranges show one bar per week.
function Trainings({ workouts, find, unit }) {
  const [range, setRange] = useState(1);
  return (
    <section className="trend">
      <div className="seg-chips ranges" role="group" aria-label="Chart range">
        {[[1, "Week"], [4, "Month"], [12, "3 months"]].map(([n, label]) =>
          <button key={n} className={"chip" + (range === n ? " solid" : "")} aria-pressed={range === n} onClick={() => { haptic(); setRange(n); }}>{label}</button>)}
      </div>
      {range === 1 ? <Week workouts={workouts} find={find} /> : <Trend workouts={workouts} find={find} unit={unit} range={range} />}
    </section>
  );
}

function Week({ workouts, find }) {
  const [offset, setOffset] = useState(0);
  const start = shiftDays(weekStart(Date.now()), offset * 7);
  const s = weekSummary(workouts, start, find);
  const label = shortDate(start) + " to " + shortDate(shiftDays(start, 6));
  return <div className="week-card">
    <div className="week-nav">
      <button className="round-btn" onClick={() => setOffset(offset - 1)} aria-label="Previous week"><IconBack size={24} /></button>
      <div aria-live="polite"><b>{s.total ? fmtDuration(s.total) : "0m"}</b><span>{offset ? label : "This week"}</span></div>
      <button className="round-btn" onClick={() => setOffset(offset + 1)} disabled={offset === 0} aria-label="Next week"><IconNext size={24} /></button>
    </div>
    {s.sessions ? <DayStack key={start} days={s.days} todayIndex={offset === 0 ? new Date().getDay() : -1} />
      : <p className="muted chart-empty">No workouts</p>}
    {s.total > 0 && <MuscleTime total={s.total} parts={s.parts} />}
  </div>;
}

function Trend({ workouts, find, unit, range }) {
  const [metric, setMetric] = useState("ms");
  const m = METRICS.find((x) => x.id === metric);
  const wk = weeks(workouts, range, unit, Date.now(), find);
  const total = wk.reduce((n, w) => n + w[metric], 0), parts = {};
  for (const w of wk) for (const [id, n] of Object.entries(w.parts[metric])) parts[id] = (parts[id] || 0) + n;
  return <div className="week-card">
    <div className="week-nav solo"><div><b>{m.head(total, unit)}</b><span>{range === 4 ? "Last 4 weeks" : "Last 3 months"}</span></div></div>
    {wk.some(w => w.workouts) ? <WeekStack key={range + metric} weeks={wk} metric={metric} axis={m.axis} format={(v) => m.short(v, unit)} />
      : <p className="muted chart-empty">No workouts yet</p>}
    {total > 0 && <MuscleTime total={total} parts={parts} format={(v) => m.short(v, unit)} />}
    <div className="seg-chips" role="tablist">
      {METRICS.map((x) => <button key={x.id} role="tab" aria-selected={metric === x.id} className={"chip" + (metric === x.id ? " solid" : "")} onClick={() => { haptic(); setMetric(x.id); }}>{x.label}</button>)}
    </div>
  </div>;
}

// Every workout you've saved, newest first, under the month it happened. More load as you scroll.
function Past({ workouts, profile, nav }) {
  const [n, more] = useState(8), end = useRef(null), left = n < workouts.length;
  useEffect(() => {
    if (!left) return;
    const see = new IntersectionObserver((x) => { if (x.some((e) => e.isIntersecting)) more((k) => k + 8); }, { rootMargin: "900px" });
    see.observe(end.current); return () => see.disconnect();
  }, [left, n]);
  if (!workouts.length) return <div className="empty-hero"><Art name="dumbbell" color="violet" size={92} /><h2 className="display-md">No workouts yet</h2></div>;
  const month = (w) => new Date(w.startedAt).toLocaleDateString(undefined, { month: "long", year: "numeric" }), counts = {};
  for (const w of workouts) counts[month(w)] = (counts[month(w)] || 0) + 1;
  return <div className="past">
    {workouts.slice(0, n).map((w, i, all) => <Fragment key={w.id}>
      {(!i || month(w) !== month(all[i - 1])) && <h2 className="past-month">{month(w)}<span>{counts[month(w)]} {counts[month(w)] === 1 ? "workout" : "workouts"}</span></h2>}
      <Post w={w} profile={profile} workouts={workouts} nav={nav} old />
    </Fragment>)}
    {left && <div ref={end} className="past-more" aria-hidden="true" />}
  </div>;
}

const SORTS = {
  newest: ["Newest", (a, b) => b.startedAt - a.startedAt], oldest: ["Oldest", (a, b) => a.startedAt - b.startedAt],
  shortest: ["Shortest", (a, b) => workoutMs(a) - workoutMs(b)], longest: ["Longest", (a, b) => workoutMs(b) - workoutMs(a)],
};
function Grid({ workouts, onOpen }) {
  const [sort, setSort] = useState("newest");
  const filmed = workouts.filter((w) => w.timelapse?.frames > 0).sort(SORTS[sort][1]);
  if (!filmed.length) return <div className="empty-hero"><Art name="camera" color="pink" size={92} /><h2 className="display-md">No timelapses yet</h2></div>;
  return <>
    {filmed.length > 1 && <label className="sort">Sort by
      <select value={sort} onChange={(e) => { haptic(); setSort(e.target.value); }}>{Object.entries(SORTS).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}</select>
    </label>}
    <div className="tl-grid">{filmed.map((w) => <Cover key={w.id} w={w} kind="cell" onOpen={() => onOpen(w.id)} />)}</div>
  </>;
}
