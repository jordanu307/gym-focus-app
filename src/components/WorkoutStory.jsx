// The recap after a workout: a few full-color slides, one idea each. The picture on the first slide is
// the workout itself, one bar per set.
import { useEffect, useMemo, useRef, useState } from "react";
import { Screen } from "./Sheet.jsx";
import HowNext from "./HowNext.jsx";
import RecordStar from "./RecordStar.jsx";
import { ScoreRing, GradeRows, TipList, TargetList } from "./Grade.jsx";
import MuscleMap from "./MuscleMap.jsx";
import Split from "./Split.jsx";
import { IconTrophyFill, IconArrowLeft } from "./icons.jsx";
import { haptic } from "../lib/haptics.js";
import { useCheck } from "./CheckIn.jsx";
import { Choices } from "./DailyCoach.jsx";
import { FEELS } from "../lib/checkin.js";
import { GROUPS } from "../data/stretches.js";
import { useCountUp } from "../lib/useCountUp.js";
import { setBars, workoutType, FULL_SETS } from "../lib/grade.js";
import { trainedMuscles } from "../lib/muscles.js";
import { fullName } from "../data/exercises.js";
import { usePhoneBar } from "../lib/phoneBar.js";
import { timedOnly, timedTotals, workoutPace, workoutReps, fmtMiles, fmtClock, doneSets, fmtNum, fmtWeight, workoutMs, workoutVolume, topRecords } from "../lib/stats.js";

export default function WorkoutStory({ w, g, history = [], find, unit, close, fresh = false }) {
  const [at, setAt] = useState(0);
  const start = useRef(null);
  const best = useMemo(() => topRecords(w, history), [w, history]);
  const trained = useMemo(() => trainedMuscles([w], find), [w]); // eslint-disable-line react-hooks/exhaustive-deps
  const slides = [
    { id: "done", title: "Workout done" },
    ...(best.length ? [{ id: "records", title: best.length === 1 ? "New record" : "New records" }] : []),
    ...(Object.keys(trained.regions).length ? [{ id: "muscles", title: "What you trained" }] : []),
    { id: "grade", title: "Your score" },
    { id: "next", title: "Next time" },
    ...(fresh ? [{ id: "feel", title: "How do you feel?" }] : []),
  ];
  const { id, title } = slides[at];
  const last = at === slides.length - 1;
  const go = (n) => {
    if (n < 0 || n >= slides.length || n === at) return;
    haptic();
    setAt(n);
  };
  useEffect(() => { if (id === "records") haptic("success"); }, [id]);
  usePhoneBar("--slide", ".story", id);

  return <Screen className={"story on-" + id} dismiss title="" label={title} onBack={close}
    right={!last && <button className="text-btn" onClick={close}>Skip</button>}
    foot={<div className="story-controls">
      {at > 0 && <button aria-label="Previous slide" className="round-btn" onClick={() => go(at - 1)}><IconArrowLeft /></button>}
      <button className="btn accent wide" onClick={() => (last ? close() : go(at + 1))}>{last ? "See full workout" : "Next"}</button>
    </div>}>
    {id === "records" && <RecordStar title={title} />}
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
      {id === "records" && <><ul className={"story-records" + (best.length === 1 ? " one" : "")}>{best.slice(0, 3).map((r, i) => <Record key={r.exId} r={r} i={i} e={find(r.exId)} unit={w.unit} />)}</ul>
        {best.length > 3 && <p>And {best.length - 3} more.</p>}</>}
      {id === "muscles" && <>
        <div className="lights"><MuscleMap regions={trained.regions} label={"Trained: " + trained.groups.map((x) => x.name).join(", ")} /></div>
        <Split groups={trained.groups.filter((x) => x.id !== "cardio")} />
      </>}
      {id === "grade" && <GradeSlide g={g} />}
      {id === "next" && <>
        <TargetList g={g} find={find} />
        <TipList tips={g.tips} />
        {g.next.length > 0 && <HowNext />}
        {!g.tips.length && !g.next.length && <p>{g.workSets ? "Keep it up." : "Log a working set to get targets."}</p>}
      </>}
      {id === "feel" && <Feel />}
    </div>
  </Screen>;
}

// The check-in: three quick questions, all optional. They only change what Spotter suggests next.
function Feel() {
  const { check, update } = useCheck();
  const [before] = useState(check.sore); // still sore from an earlier workout: kept, and shown on Recovery
  const [picked, pick] = useState({ sore: [] });
  useEffect(() => { update({ feel: "" }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const answer = (patch) => { pick((p) => ({ ...p, ...patch })); update({ ...patch, ...(patch.sore ? { sore: [...new Set([...before, ...patch.sore])] } : {}), ...("feel" in patch ? { feel: patch.feel ?? "" } : {}), ...("pain" in patch ? { pain: patch.pain === "yes" } : {}) }); };
  return <div className="feel">
    <Choices label="How hard was it?" options={FEELS} value={picked.feel} change={(feel) => answer({ feel })} />
    <Choices label="Any pain?" options={{ no: "No", yes: "Yes" }} value={picked.pain} change={(pain) => answer({ pain })} />
    {picked.pain === "yes" && <p className="feel-note">Rest until it’s gone. If it doesn’t go away, see a doctor.</p>}
    <div className="coach-options sore-options" role="group" aria-label="Sore anywhere?"><h3>Sore anywhere?</h3>
      {GROUPS.map((x) => { const on = x.areas.some((a) => picked.sore.includes(a)); return <button key={x.id} aria-pressed={on} onClick={() => { haptic(); answer({ sore: on ? picked.sore.filter((a) => !x.areas.includes(a)) : [...picked.sore, ...x.areas] }); }}>{x.label}</button>; })}</div>
  </div>;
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
  const empty = Math.max(0, FULL_SETS - bars.length);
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
    {g.score >= 85 && <Burst late />}
    <div className="story-grade"><ScoreRing score={Math.round(score)} size={190} /></div>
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
