import { useRef, useState } from "react";
import TimedTotals from "./TimedTotals.jsx";
import { Screen } from "./Sheet.jsx";
import LoadArt from "./LoadArt.jsx";
import "../screens/goals.css";
import { GradeRing, TargetList } from "./Grade.jsx";
import { MuscleChart } from "./Targets.jsx";
import { IconTrophyFill, IconArrowLeft, IconNext } from "./icons.jsx";
import { haptic } from "../lib/haptics.js";
import { timedOnly, timedTotals, fmtClock, doneSets, fmtDuration, fmtNum, fmtWeight, workoutMs, workoutVolume, PR_LABELS, prValue } from "../lib/stats.js";

const tips = {
  progress: "Review your next rep targets.",
  completion: "Plan the sets you have time for.",
  effort: "Check for unmarked warm-ups.",
  rest: "Set a rest timer for each lift.",
  focus: "Queue busy equipment for later.",
};

export default function WorkoutStory({ w, g, prs, won = [], find, unit, close }) {
  const [at, setPage] = useState(0);
  const start = useRef(null);
  // A reached goal gets its own slide right after the first.
  const slides = [["Workout saved", 0], ...(won.length ? [["Goal reached", "goal"]] : []), ["Your numbers", 1], ["Your grade", 2], ["For next time", 3]];
  const titles = slides.map(([title]) => title), page = slides[at][1];
  const last = at === titles.length - 1;
  const go = n => {
    if (n < 0 || n >= titles.length || n === at) return;
    haptic();
    setPage(n);
  };
  const stats = timedOnly(w) ? [
    [fmtClock(timedTotals(w).seconds * 1000), "Logged"], [fmtClock(workoutMs(w)), "Elapsed"],
    [doneSets(w), "Sets"], [w.exercises.length, "Exercises"],
  ] : [
    [fmtDuration(workoutMs(w)), "Time"], [fmtNum(workoutVolume(w, unit)), "Volume · " + unit],
    [doneSets(w), "Sets"], [w.exercises.length, "Exercises"],
  ];
  return <Screen className="story" dismiss title={titles[at]} onBack={close}
    right={!last && <button className="text-btn" onClick={close}>Skip</button>}
    foot={<div className="story-controls">
      {at > 0 && <button aria-label="Previous slide" className="round-btn" onClick={() => go(at-1)}><IconArrowLeft /></button>}
      <button className="btn accent wide" onClick={() => last ? close() : go(at+1)}>{last ? "View workout" : titles[at+1]} <IconNext size={18}/></button>
    </div>}>
    <div className="chapters">{titles.map((title,i) =>
      <button key={title} aria-label={"Show " + title} aria-current={i === at ? "step" : undefined} onClick={() => go(i)}><i className={i <= at ? "seen" : ""} /></button>)}</div>
    <div className="story-stage" key={page} aria-live="polite"
      onTouchStart={e => { start.current = e.touches.length === 1 ? e.touches[0] : null; }}
      onTouchEnd={e => {
        const a = start.current, b = e.changedTouches[0];
        if (!a || !b) return;
        const dx = b.clientX - a.clientX;
        if (Math.abs(dx) > Math.max(55, 1.5 * Math.abs(b.clientY-a.clientY))) go(at + (dx < 0 ? 1 : -1));
      }}>
      {page === 0 && <>
        <svg className="complete-mark" viewBox="0 0 200 200" fill="none" strokeLinecap="round" aria-hidden="true">
          <circle cx="100" cy="100" r="88" stroke="#ecebff" strokeWidth="12"/>
          <circle cx="100" cy="100" r="88" stroke="currentColor" strokeWidth="12" pathLength="1" transform="rotate(-90 100 100)" />
          <path d="M61 101l26 26 53-55" stroke="currentColor" strokeWidth="14" strokeLinejoin="round" pathLength="1"/>
        </svg>
        <h2>Workout complete</h2>
        <p>{w.title} · {stats[0][0]}</p>
        {!!prs.length && <strong className="story-pr"><IconTrophyFill/> {prs.length} new {prs.length === 1 ? "record" : "records"}</strong>}
      </>}
      {page === "goal" && <div className="story-goal">{won.slice(0, 2).map(x => <div key={x.id}>
        <LoadArt e={find(x.exId)} now={x.weight} goal={x.weight} unit={x.unit} done />
        <h2>{fmtWeight(x.weight)} {x.unit} × {x.reps}</h2>
        <p>{find(x.exId).name}. You built it up and you lifted it.</p>
      </div>)}</div>}
      {page === 1 && <>
        <dl className="story-stats">{stats.map(([v,k]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <TimedTotals workout={w} />
        <MuscleChart values={g.muscles}/>
        {g.restAvg != null && <div className="story-record">Average rest<b>{fmtDuration(g.restAvg*1000)}</b></div>}
        {prs.map((r,i) => <div className="story-record" key={i}><IconTrophyFill size={20}/><span>{find(r.exId).name}<small>{PR_LABELS[r.kind]}</small></span><b>{prValue(r,w.unit)}</b></div>)}
      </>}
      {page === 2 && <>
        <GradeRing g={g} size={184}/>
        <h2>{g.score} <small>/ 100</small></h2>
        <ul className="story-scores">{g.parts.map(p => <li key={p.id}><span>{p.label}<small>{Math.round(p.weight*100)}% weight</small></span><div><i style={{width:p.score+"%"}}/></div><b>{p.score}</b></li>)}</ul>
      </>}
      {page === 3 && <>
        <h2>{g.tips.length ? "What to improve" : "Keep it going"}</h2>
        {g.tips.map(t => <details className="story-tip" key={t.part}>
          <summary><b>{tips[t.part]}</b><span>+{t.gain}</span></summary>
          <p>{t.text}</p>
        </details>)}
        {g.next.length ? <TargetList g={g} find={find} /> : <p>{g.workSets ? "No new targets for this session." : "Log working sets to get targets."}</p>}
      </>}
    </div>
  </Screen>;
}
