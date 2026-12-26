// The recap after a workout: a few full-color slides, one idea each. The picture on the first slide is
// the workout itself, one bar per set.
import { useEffect, useMemo, useRef, useState } from "react";
import { Screen } from "./Sheet.jsx";
import LoadArt from "./LoadArt.jsx";
import "../screens/goals.css";
import { GradeRing, GradeRows, TipList, TargetList } from "./Grade.jsx";
import MuscleMap, { MuscleRows } from "./MuscleMap.jsx";
import { IconTrophyFill, IconArrowLeft } from "./icons.jsx";
import { haptic } from "../lib/haptics.js";
import { useCountUp } from "../lib/useCountUp.js";
import { setBars, workoutType, FULL_SETS } from "../lib/grade.js";
import { trainedMuscles } from "../lib/muscles.js";
import { fullName } from "../data/exercises.js";
import { timedOnly, timedTotals, workoutPace, workoutReps, fmtMiles, fmtClock, doneSets, fmtNum, fmtWeight, workoutMs, workoutVolume, topRecords } from "../lib/stats.js";

export default function WorkoutStory({ w, g, history = [], won = [], find, unit, close }) {
  const [at, setAt] = useState(0);
  const start = useRef(null);
  const best = useMemo(() => topRecords(w, history), [w, history]);
  const trained = useMemo(() => trainedMuscles([w], find), [w]); // eslint-disable-line react-hooks/exhaustive-deps
  const slides = [
    { id: "done", title: "Workout done" },
    ...(won.length ? [{ id: "goal", title: "Goal reached" }] : []),
    ...(best.length ? [{ id: "records", title: best.length === 1 ? "New record" : "New records" }] : []),
    ...(Object.keys(trained.regions).length ? [{ id: "muscles", title: "What you trained" }] : []),
    { id: "grade", title: "Your grade" },
    { id: "next", title: "Next time" },
  ];
  const { id, title } = slides[at];
  const last = at === slides.length - 1;
  const go = (n) => {
    if (n < 0 || n >= slides.length || n === at) return;
    haptic();
    setAt(n);
  };
  useEffect(() => { if (id === "records" || id === "goal") haptic("success"); }, [id]);

  return <Screen className={"story on-" + id} dismiss title="" label={title} onBack={close}
    right={!last && <button className="text-btn" onClick={close}>Skip</button>}
    foot={<div className="story-controls">
      {at > 0 && <button aria-label="Previous slide" className="round-btn" onClick={() => go(at - 1)}><IconArrowLeft /></button>}
      <button className="btn accent wide" onClick={() => (last ? close() : go(at + 1))}>{last ? "See full workout" : "Next"}</button>
    </div>}>
    <div className="chapters">{slides.map((s, i) =>
      <button key={s.id} aria-label={"Show " + s.title} aria-current={i === at ? "step" : undefined} onClick={() => go(i)}><i className={i <= at ? "seen" : ""} /></button>)}</div>
    <div className="story-stage" key={id} aria-live="polite"
      onTouchStart={(e) => { start.current = e.touches.length === 1 ? e.touches[0] : null; }}
      onTouchEnd={(e) => {
        const a = start.current, b = e.changedTouches[0];
        if (!a || !b) return;
        const dx = b.clientX - a.clientX;
        if (Math.abs(dx) > Math.max(55, 1.5 * Math.abs(b.clientY - a.clientY))) go(at + (dx < 0 ? 1 : -1));
      }}>
      <h2>{title}</h2>
      {id === "done" && <Done w={w} history={history} find={find} unit={unit} />}
      {id === "goal" && won.slice(0, 2).map((x) => <div className="story-goal" key={x.id}>
        <LoadArt e={find(x.exId)} now={x.weight} goal={x.weight} unit={x.unit} done />
        <strong>{fmtWeight(x.weight)} {x.unit} × {x.reps}</strong>
        <p>{fullName(find(x.exId))}. You set this goal, and you lifted it.</p>
      </div>)}
      {id === "records" && <><Burst /><ul className={"story-records" + (best.length === 1 ? " one" : "")}>{best.slice(0, 3).map((r, i) => <Record key={r.exId} r={r} i={i} e={find(r.exId)} unit={w.unit} />)}</ul>
        {best.length > 3 && <p>And {best.length - 3} more.</p>}</>}
      {id === "muscles" && <>
        <div className="lights"><MuscleMap regions={trained.regions} label={"Trained: " + trained.groups.map((x) => x.name).join(", ")} /></div>
        <MuscleRows groups={trained.groups.filter((x) => x.id !== "cardio").slice(0, 4)} />
      </>}
      {id === "grade" && <GradeSlide g={g} />}
      {id === "next" && <>
        <TipList tips={g.tips} />
        {g.next.length > 0 && <><h3>Aim for</h3><TargetList g={g} find={find} /></>}
        {!g.tips.length && !g.next.length && <p>{g.workSets ? "Keep doing what you're doing." : "Do at least one set that isn't a warm-up and you'll get a grade and targets."}</p>}
      </>}
    </div>
  </Screen>;
}

function Figure({ value, format = fmtNum, unit, label, delay }) {
  const shown = useCountUp(value, { delay });
  return <div><dd>{format(shown)}{unit && <small> {unit}</small>}</dd><dt>{label}</dt></div>;
}

function Done({ w, history, find, unit }) {
  const total = timedTotals(w), pace = workoutPace(w), cardio = timedOnly(w);
  // Cardio is drawn in three-minute bars, so 45 minutes fills the picture like 15 sets do.
  const inMinutes = workoutType(w, find) === "Cardio";
  const bars = useMemo(() => {
    if (!inMinutes) return setBars(w, history, find);
    const units = total.seconds / 180, n = Math.min(40, Math.ceil(units));
    return Array.from({ length: n }, (_, i) => ({ group: 0, h: 1, part: Math.min(1, units - i) }));
  }, [w, history]); // eslint-disable-line react-hooks/exhaustive-deps
  const empty = Math.max(0, FULL_SETS - bars.length), gold = bars.some((b) => b.record);
  const volume = workoutVolume(w, unit), reps = workoutReps(w), sets = doneSets(w);
  const minutes = Math.max(1, Math.round(workoutMs(w) / 60e3));
  const clock = (x) => fmtClock(Math.round(x) * 1000);
  const figures = cardio
    ? [{ value: total.seconds, format: clock, label: "time" },
      ...(total.miles ? [{ value: total.miles, format: (x) => (x === total.miles ? fmtMiles(x) : x.toFixed(1)), label: total.miles === 1 ? "mile" : "miles" }] : [{ value: sets, label: sets === 1 ? "set" : "sets" }]),
      ...(pace ? [{ value: Math.round(total.seconds / total.miles), format: (x) => (x >= Math.round(total.seconds / total.miles) ? pace : clock(x)), label: "per mile" }] : [])]
    : [{ value: minutes, label: minutes === 1 ? "minute" : "minutes" }, { value: sets, label: sets === 1 ? "set" : "sets" },
      volume ? { value: volume, unit, label: "lifted" } : { value: reps, label: reps === 1 ? "rep" : "reps" }];
  const step = Math.min(90, 1100 / Math.max(1, bars.length));
  return <>
    <p className="story-name">{w.title}</p>
    <div className="set-picture">
      <div className="set-bars" role="img" aria-label={inMinutes ? `${Math.max(1, Math.round(total.seconds / 60))} minutes` : `${bars.length} working ${bars.length === 1 ? "set" : "sets"}`}>
        {bars.map((b, i) => <i key={i} className={(b.record ? "record" : "") + (i && bars[i - 1].group !== b.group ? " first" : "")}
          style={{ "--h": `${b.part != null ? Math.max(6, 100 * b.part) : 28 + 72 * b.h}%`, "--d": `${Math.round(200 + i * step)}ms` }} />)}
        {Array.from({ length: empty }, (_, i) => <i key={"e" + i} className="empty" />)}
      </div>
      <p>{inMinutes ? "Each bar is three minutes." : `Each bar is a set. Taller is closer to your best${gold ? ", and gold beat it" : ""}.`}{empty > 5 && ` Faded bars are what a full workout adds.`}</p>
    </div>
    <dl className="story-figures">{figures.map((f, i) => <Figure key={f.label} {...f} delay={300 + i * 220} />)}</dl>
  </>;
}

function Record({ r, e, unit, i }) {
  const now = r.kind === "time" ? fmtClock(r.set.seconds * 1000) : r.kind === "reps" ? `${r.set.reps} reps` : `${fmtWeight(r.set.weight)} ${unit} × ${r.set.reps}`;
  const was = r.kind === "time" ? `was ${fmtClock(r.old * 1000)}` : r.kind === "reps" ? `was ${r.old}` : r.kind === "heaviest" ? `was ${fmtWeight(r.old)} ${unit}` : "";
  return <li style={{ "--d": `${250 + i * 220}ms` }}>
    <IconTrophyFill size={30} />
    <div><span>{fullName(e)}</span><b>{now}</b><p>{r.label}{was && `, ${was}`}</p></div>
  </li>;
}

function GradeSlide({ g }) {
  const score = useCountUp(g.score, { ms: 1300, delay: 250 });
  return <>
    {g.score >= 83 && <Burst late />}
    <div className="story-grade">
      <GradeRing g={g} size={176} />
      <div><strong>{Math.round(score)}</strong><span>out of 100</span></div>
    </div>
    <p className="story-summary">{g.summary}</p>
    <GradeRows g={g} />
  </>;
}

// A single burst of little weight plates. Hidden with reduced motion.
const PIECES = Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2 + (i % 3) * 0.2, far = 120 + (i * 53) % 110;
  return { "--x": `${Math.round(Math.cos(a) * far)}px`, "--y": `${Math.round(Math.sin(a) * far - 40)}px`, "--s": `${8 + (i * 7) % 12}px`, "--r": `${(i * 97) % 360}deg` };
});
const Burst = ({ late }) => <span className={"burst" + (late ? " late" : "")} aria-hidden="true">{PIECES.map((style, i) => <i key={i} style={style} />)}</span>;
