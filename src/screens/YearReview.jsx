// Your year: one colored page for each thing worth remembering. Tap or swipe through it.
import { useMemo, useState } from "react";
import { usePhoneBar } from "../lib/phoneBar.js";
import { Screen } from "../components/Sheet.jsx";
import Art from "../components/Art.jsx";
import MuscleMap from "../components/MuscleMap.jsx";
import Split from "../components/Split.jsx";
import Thumb from "../components/Thumb.jsx";
import { IconArrowLeft } from "../components/icons.jsx";
import { useStore } from "../lib/store.js";
import { useCountUp } from "../lib/useCountUp.js";
import { findExercise, fullName } from "../data/exercises.js";
import { fmtNum } from "../lib/stats.js";
import { shortNum } from "../lib/friends.js";
import { yearReview } from "../lib/year.js";
import { haptic } from "../lib/haptics.js";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function Big({ value, label }) {
  const n = useCountUp(value, { delay: 150 });
  return <p className="year-big"><b>{n >= 1e6 ? shortNum(n) : fmtNum(Math.round(n))}</b><span>{label}</span></p>;
}

export default function YearReview({ year, onBack }) {
  const { workouts, customExercises, profile } = useStore();
  const find = (id) => findExercise(id, customExercises);
  const r = useMemo(() => yearReview(workouts, year, find, profile.unit), [workouts, year, profile.unit]); // eslint-disable-line react-hooks/exhaustive-deps
  const [at, setAt] = useState(0);
  usePhoneBar("--y", ".year", at);
  if (!r) return <Screen title={String(year)} onBack={onBack}><p className="muted pad">Nothing logged in {year}.</p></Screen>;
  const lifted = r.muscles.groups.filter((g) => g.id !== "cardio"), top = Math.max(...r.months), hours = Math.round(r.ms / 36e5);
  const s = (n, one, many = one + "s") => (n === 1 ? one : many);
  const pages = [
    { id: "count", color: "violet", art: "dumbbell", title: `Your ${year}`, body: <><Big value={r.workouts} label={s(r.workouts, "workout")} />{hours > 0 && <Big value={hours} label={s(hours, "hour") + " of training"} />}</> },
    { id: "months", color: "blue", art: "calendar", title: `${MONTHS[r.bestMonth]} was your month`, body: <><div className="year-months" aria-hidden="true">{r.months.map((n, i) => <span key={i} className={i === r.bestMonth ? "best" : ""}><i style={{ height: 4 + (96 * n) / top + "%" }} />{MONTHS[i][0]}</span>)}</div><p className="year-line">You trained most on {DAYS[r.bestDay]}s.</p></> },
    ...(r.top.length ? [{ id: "lifts", color: "orange", art: "flame", title: "Your go-to lifts", body: <ol className="year-lifts">{r.top.map((t) => <li key={t.exId}><Thumb e={find(t.exId)} size={64} /><b>{fullName(find(t.exId))}</b><span>{t.count} {s(t.count, "time")}</span></li>)}</ol> }] : []),
    ...(lifted.length ? [{ id: "muscles", color: "navy", art: "body", title: `${lifted[0].name} got the most work`, body: <><MuscleMap regions={r.muscles.regions} label={"Trained most: " + lifted[0].name} /><Split groups={lifted.slice(0, 3)} /></> }] : []),
    { id: "best", color: "green", art: "trophy", title: r.records ? "You got stronger" : "You kept going", body: <>{r.records > 0 && <Big value={r.records} label={"personal " + s(r.records, "record")} />}<Big value={r.streak} label={s(r.streak, "week") + " in a row"} />{r.volume > 0 && <Big value={r.volume} label={profile.unit + " lifted"} />}</> },
  ];
  const page = pages[at], last = at === pages.length - 1, go = (n) => { haptic(); setAt(n); };
  return <Screen title="" label={`Your ${year}`} className={"year tone-page y-" + page.color} dismiss onBack={onBack}
    foot={<div className="story-controls">
      {at > 0 && <button aria-label="Back one page" className="round-btn" onClick={() => go(at - 1)}><IconArrowLeft /></button>}
      <button className="btn wide" onClick={() => (last ? onBack() : go(at + 1))}>{last ? "Done" : "Next"}</button></div>}>
    <div className="chapters">{pages.map((p, i) => <button key={p.id} aria-label={"Show " + p.title} aria-current={i === at ? "step" : undefined} onClick={() => go(i)}><i className={i <= at ? "seen" : ""} /></button>)}</div>
    <div className="year-stage" key={page.id} aria-live="polite"><Art name={page.art} color="yellow" size={92} /><h2>{page.title}</h2>{page.body}</div>
  </Screen>;
}
