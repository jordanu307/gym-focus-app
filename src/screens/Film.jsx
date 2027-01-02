// The page you see while filming: the camera fills the screen with a big clock on top. Tap the picture to log a set.
// It stays on the page (tiny and invisible) when you go back to the full workout, so filming never stops.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fmtClock, fmtNum, fmtWeight } from "../lib/stats.js";
import { maxMiles, maxReps, maxSeconds, maxWeight } from "../lib/limits.js";
import { cropBox, litStop, snapZoom, zoomStops } from "../lib/lens.js";
import { setLabel, stepBy, suggestSet, weightStart, weightStep } from "../lib/quicklog.js";
import { useLast } from "../lib/useLast.js";
import { updateProfile, useStore } from "../lib/store.js";
import { haptic } from "../lib/haptics.js";
import { IN_APP } from "../lib/native.js";
import { useNow } from "../lib/time.js";
import { fullName } from "../data/exercises.js";
import { DIM_TIMES, dimValue } from "../lib/dim.js";
import { TYPE_NAME, lighter, setType } from "../lib/settypes.js";
import Sheet from "../components/Sheet.jsx";
import Thumb from "../components/Thumb.jsx";
import DecimalField from "../components/DecimalField.jsx";
import { IconBack, IconCheck, IconClipboard, IconClose, IconFlip, IconNext, IconPlay, IconPlus, IconSettings, IconTimer } from "../components/icons.jsx";
import "./film.css";

export const dimLook = (profile) => ({ picture: profile.dimPicture ?? 15, clock: profile.dimClock ?? 60 });

// w: the workout. ex, e: the exercise you're on. log: whether the log panel is open.
export default function Film({ tl, open, dimmed, w, ex, info, history, rest, timing, log, setLog, onPick, onSet, onOver, onLog, onAddSet, onTime, onUndo, onRest, onSkipRest, onStartRest, onType, onList, onClose, onFinish, onAddExercise, onSettings, onHow }) {
  const [pop, setPop] = useState(null);
  const [shape, setShape] = useState("tall");
  const [touching, touch] = useState(false);
  const fingers = useRef(new Map()), pinch = useRef(null), pinched = useRef(false);
  useEffect(() => { if (!pop) return; const id = setTimeout(() => setPop(null), 1300); return () => clearTimeout(id); }, [pop]);
  // Black behind the phone's clock and battery, like the rest of the page.
  useEffect(() => {
    const bar = open && document.querySelector('meta[name="theme-color"]');
    if (!bar) return;
    const was = bar.content;
    bar.content = "#000000";
    return () => { bar.content = was; };
  }, [open]);

  const spread = () => { const [a, b] = [...fingers.current.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const down = (e) => {
    if (!fingers.current.size) pinched.current = false;
    fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.current.size === 2) { pinch.current = { from: Math.max(20, spread()), start: tl.zoom, z: tl.zoom }; pinched.current = true; touch(true); }
  };
  const move = (e) => {
    if (!fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (!pinch.current || fingers.current.size !== 2) return;
    pinch.current.z = (pinch.current.start * spread()) / pinch.current.from;
    tl.zoomTo(pinch.current.z, true);
  };
  const up = (e) => {
    fingers.current.delete(e.pointerId);
    if (!pinch.current || fingers.current.size > 1) return;
    const { z } = pinch.current;
    pinch.current = null; touch(false);
    tl.zoomTo(snapZoom(z, stops));
  };

  const stops = zoomStops(tl.facing, tl.wide), lit = litStop(tl.zoom, stops);
  const mirror = tl.facing === "user" ? -1 : 1;
  const logged = (...args) => { if (onLog(...args)) { setPop({ id: Date.now(), text: args[3].replace(/ of \d+$/, "") }); setLog(false); } };
  const live = tl.on || tl.preview;

  return (
    <section className={"film " + shape + (open ? "" : " away") + (dimmed ? " dimming" : "") + (log ? " logging" : "")} aria-label="Camera" inert={!open}>
      <div className="film-stage">
        <video ref={tl.videoRef} className={touching ? "" : "ease"} style={{ transform: `scale(${mirror * tl.crop}, ${tl.crop})` }} playsInline muted
          onResize={(e) => setShape(e.currentTarget.videoWidth > e.currentTarget.videoHeight ? "wide" : "tall")}
          onLoadedMetadata={(e) => setShape(e.currentTarget.videoWidth > e.currentTarget.videoHeight ? "wide" : "tall")} />
        {open && <>
          <div className="film-shade" aria-hidden="true" />
          {live && <button className="film-tap" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
            onClick={() => { if (pinched.current || !tl.on) return; haptic(); setLog(!log); }}
            aria-label={!tl.on ? "Camera" : log ? "Close" : "Log a set"} />}
          {tl.on && rest && <RestRing rest={rest} />}

          <div className="film-top">
            {tl.on ? <button className="film-btn" onClick={() => { haptic(); onList(); }} aria-label="Full workout"><IconClipboard size={24} /></button>
              : <button className="film-btn" onClick={() => { haptic(); onClose(); }} aria-label="Close camera"><IconClose size={24} /></button>}
            <BigClock since={w.startedAt} rest={rest} timing={timing} on={tl.on} />
            <button className="film-btn" onClick={() => { haptic(); onSettings(); }} aria-label="Camera settings"><IconSettings size={24} /></button>
          </div>
          {tl.on && rest && !log && <div className="film-rest">
            <button onClick={() => onRest(-15)}>−15</button><button onClick={() => onRest(15)}>+15</button><button className="skip" onClick={onSkipRest}>Skip rest</button>
          </div>}

          {(tl.error || (tl.on && tl.warning)) && <div className="film-msg" role="alert"><p>{tl.error || tl.warning}</p><button className="btn accent" onClick={() => (tl.on ? tl.hush() : tl.view())}>{tl.on ? "OK" : "Try again"}</button></div>}
          {tl.opening && !tl.error && !tl.on && <p className="film-msg">Opening camera…</p>}
          {pop && <div className="film-pop" key={pop.id} role="status"><i><IconCheck size={54} /></i><b>{pop.text} done</b></div>}

          {live && !log && <div className="film-low">
            <div className="film-zoom" role="group" aria-label="Zoom">{stops.map((s) => { const on = s === lit; return (
              <button key={s} aria-pressed={on} aria-label={`Zoom ${s} times`} onClick={() => { haptic(); tl.zoomTo(s); }}>{on ? `${tl.zoom.toFixed(1).replace(/\.0$/, "")}×` : s}</button>); })}</div>
            {tl.on && <NowCard w={w} ex={ex} info={info} history={history} onAddExercise={onAddExercise} onHow={onHow} onOpen={() => { haptic(); setLog(true); }} />}
          </div>}
          {tl.on && log && <LogPanel key={ex?.key} {...{ onType, w, ex, info, history, timing, onPick, onSet, onOver, onAddSet, onTime, onFinish, onAddExercise, onHow }} onLog={logged}
            onUndo={onUndo} onList={() => { haptic(); setLog(false); onList(); }} />}
          {!log && <div className="film-keys">
        {tl.on ? <button className="film-btn" onClick={() => { haptic(); onStartRest(); }} aria-label="Start a rest timer"><IconTimer size={26} /></button> : <span />}
        <button disabled={!live} className={"film-shutter" + (tl.on ? " live" : "")} onClick={() => { haptic(tl.on ? "tap" : "success"); if (tl.on) { tl.stop(); onClose(); } else tl.start(); }}
          aria-label={tl.on ? "Stop filming" : tl.frames ? "Keep filming" : "Start filming"}><i aria-hidden="true" /></button>
        {live ? <button disabled={tl.opening} className="film-btn" onClick={() => { haptic(); tl.flip(); }} aria-label="Flip camera"><IconFlip size={26} /></button> : <span />}
          </div>}
        </>}
      </div>
    </section>
  );
}

function BigClock({ since, rest, timing, on }) {
  const now = useNow(250);
  const left = rest && Math.max(0, rest.endsAt - now);
  const [label, ms] = timing ? ["Set time", now - timing.since] : rest ? ["Rest", left] : [on ? "Filming" : "Workout", now - since];
  const text = fmtClock(Math.max(0, ms));
  return <div className={"film-clock" + (rest && !timing ? " resting" : "") + (left <= 5000 && rest ? " ending" : "") + (text.length > 5 ? " long" : "")} role="timer">
    <span className={on && !rest && !timing ? "rec" : ""}>{label}</span><b>{text}</b></div>;
}

// On the Home Screen the page reaches the rounded corners of the phone, so the line has to curve with them.
export const INSTALLED = IN_APP || (typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches);

// A line around the picture that runs out as your rest does, so you can see it from across the room.
function RestRing({ rest }) {
  const now = useNow(250), left = Math.max(0, rest.endsAt - now);
  return <svg className={"film-ring" + (left <= 5000 ? " ending" : "")} aria-hidden="true">
    <rect width="100%" height="100%" rx={INSTALLED ? 48 : 26} pathLength="100" strokeDasharray="100 200" strokeDashoffset={100 - Math.min(100, left / (rest.total * 10))} /></svg>;
}

// The set you're about to do and the numbers to start from.
function useNext(w, ex, e, history) {
  const { target, prevFor, extra } = useLast(ex, e, { unit: w.unit, startedAt: w.startedAt, ...history });
  const i = ex.sets.findIndex((s) => !s.done), set = ex.sets[i];
  if (!set) return { set: null, extra };
  const warm = (s) => s.type === "warmup";
  const j = ex.sets.findLastIndex((s, k) => k < i && s.done && warm(s) === warm(set));
  const last = prevFor(i);
  const shown = suggestSet(set, ex.sets[j], last, j < 0 ? null : prevFor(j));
  if (setType(set.type).share && set.weight == null && j >= 0) shown.weight = lighter(ex.sets[j].weight, set.type, w.unit);
  return { set, i, last, target, extra, shown };
}
const setWords = (e, v, unit) => (e.kind === "time" ? (v.seconds ? fmtClock(v.seconds * 1000) : "") + (v.miles ? ` ${v.miles} mi` : "")
  : e.kind === "weight" ? (v.weight == null && v.reps == null ? "" : `${fmtWeight(v.weight || 0)} ${unit}${v.reps ? ` × ${v.reps}` : ""}`) : v.reps ? `${v.reps} reps` : "");

function NowCard({ w, ex, info, history, onOpen, onAddExercise, onHow }) {
  if (!ex) return <button className="film-now" onClick={w.exercises.length ? onOpen : onAddExercise}>
    <i className="film-plus">{w.exercises.length ? <IconCheck size={24} /> : <IconPlus size={24} />}</i><div><b>{w.exercises.length ? "All sets done" : "Add an exercise"}</b></div></button>;
  return <NowSet {...{ w, ex, history, onOpen, onHow }} e={info(ex)} />;
}
function NowSet({ w, ex, e, history, onOpen, onHow }) {
  const { shown, i } = useNext(w, ex, e, history);
  return <div className="film-now">
    <button className="film-how" onClick={() => onHow(ex.exId)} aria-label={`How to do ${fullName(e)}`}><Thumb e={e} size={60} /><i><IconPlay size={16} /></i></button>
    <button className="film-next" onClick={onOpen} aria-label={`Log ${fullName(e)}`}><div><b>{e.name}</b><span>{["normal", "warmup"].includes(ex.sets[i].type) ? setLabel(ex.sets, i) : TYPE_NAME[ex.sets[i].type]}{shown && setWords(e, shown, w.unit) && <em>{setWords(e, shown, w.unit)}</em>}</span>
      <p className="film-sets" aria-hidden="true">{ex.sets.map((s) => <i key={s.key} className={s.done ? "done" : ""} />)}</p></div>
    <strong>Log</strong></button>
  </div>;
}

function LogPanel(props) {
  const { w, ex, onFinish, onAddExercise, onList } = props;
  if (ex) return <LogSet {...props} e={props.info(ex)} />;
  return <div className="film-log">
    <h2>{w.exercises.length ? "All sets done" : "Nothing to log yet"}</h2>
    {w.exercises.length > 0 && <button className="btn accent wide" onClick={onFinish}>Finish workout</button>}
    <button className={"btn wide " + (w.exercises.length ? "panel" : "accent")} onClick={onAddExercise}><IconPlus size={20} /> Add exercise</button>
    <div className="film-links"><button onClick={onList}>Full workout</button></div>
  </div>;
}

function LogSet({ w, ex, e, history, timing, onType, onPick, onOver, onSet, onLog, onAddSet, onTime, onUndo, onList, onHow }) {
  const profile = useStore((s) => s.profile);
  const { set, i, shown, last, target, extra } = useNext(w, ex, e, history);
  const at = w.exercises.findIndex((x) => x.key === ex.key), many = w.exercises.length > 1;
  const go = (d) => { haptic(); onPick(w.exercises[(at + d + w.exercises.length) % w.exercises.length].key); };
  const bar = ["Barbell", "Smith Machine"].includes(e.equipment);
  const weights = { step: weightStep(w.unit), start: weightStart(w.unit, bar) };
  const running = timing?.exKey === ex.key ? timing : null;
  const hint = !set ? null : target ? ["Target", target.text] : last ? ["Last time", setWords(e, last, w.unit)] : null;
  const cardio = e.muscle === "cardio";
  return (
    <div className="film-log" role="group" aria-label="Log a set">
      <header>
        {many ? <button onClick={() => go(-1)} aria-label="Previous exercise"><IconBack size={26} /></button> : <span />}
        <div><h2>{fullName(e)}</h2>{set ? <button className="film-type" onClick={() => { haptic(); onType(ex.key, set.key); }} aria-label={`${setLabel(ex.sets, i)}, ${TYPE_NAME[set.type]}. Change type`}>{setLabel(ex.sets, i)}{!["normal", "warmup"].includes(set.type) && <b>{TYPE_NAME[set.type]}</b>}</button> : <p>All sets done</p>}</div>
        {many ? <button onClick={() => go(1)} aria-label="Next exercise"><IconNext size={26} /></button> : <span />}
      </header>
      {hint?.[1] && <p className="film-hint"><b>{hint[0]}</b> {hint[1]}</p>}
      {!set ? <button className="btn accent wide film-done" onClick={onAddSet}><IconPlus size={22} /> Add a set</button> : <>
        {(e.kind === "weight" || (e.kind === "time" && extra === "weight")) && <Stepper label={w.unit} name="weight" value={shown.weight} decimal {...weights} max={maxWeight(e, w.unit)} over={(m) => onOver(`The most for this lift is ${fmtNum(m)} ${w.unit}.`)} onChange={(weight) => onSet(set, { weight })} />}
        {e.kind !== "time" && <Stepper label="reps" name="reps" value={shown.reps} step={1} start={8} max={maxReps(e)} over={(m) => onOver(`The most for one set is ${m} reps.`)} onChange={(reps) => onSet(set, { reps })} />}
        {e.kind === "time" && !running && <Stepper label="time" name="time" clock value={shown.seconds} step={cardio ? 60 : 5} start={cardio ? 600 : 30} max={maxSeconds()} onChange={(seconds) => onSet(set, { seconds })} />}
        {extra === "miles" && <Stepper label="miles" name="miles" value={shown.miles} decimal distance step={0.1} start={1} max={maxMiles()} onChange={(miles) => onSet(set, { miles })} />}
        {running ? <button className="btn accent wide film-done" onClick={() => { const seconds = Math.max(1, Math.round((Date.now() - running.since) / 1000)); onTime(null); onSet(set, { seconds }); onLog(ex, { ...set, seconds }, shown, setLabel(ex.sets, i)); }}>Stop and log</button> : <>
          <button className="btn accent wide film-done" onClick={() => onLog(ex, set, shown, setLabel(ex.sets, i))}><IconCheck size={24} /> Log set</button>
          {e.kind === "time" && profile.stopwatch !== false && <button className="btn wide film-second" onClick={() => { haptic(); onTime({ exKey: ex.key, since: Date.now() }); }}><IconTimer size={22} /> Time it</button>}</>}
      </>}
      <div className="film-links"><button onClick={onList}>Full workout</button><button onClick={() => onHow(ex.exId)}>How to</button>{onUndo && <button onClick={onUndo}>Undo last set</button>}</div>
    </div>
  );
}

// − number +. Holding a button keeps going.
function Stepper({ label, name, value, step, start, decimal, distance, clock, max = Infinity, over, onChange }) {
  const now = useRef(value), timer = useRef(null);
  now.current = value;
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const bump = (dir) => { document.activeElement?.matches("input") && document.activeElement.blur(); const v = Math.min(max, stepBy(now.current, step, dir, start)); now.current = v; haptic(); onChange(v); };
  const hold = (dir) => { let n = 0; stop(); const again = () => { bump(dir); timer.current = setTimeout(again, ++n > 8 ? 45 : 90); }; timer.current = setTimeout(again, 450); };
  const key = (dir, sign) => <button aria-label={(dir < 0 ? "Less " : "More ") + name} onClick={() => bump(dir)} onPointerDown={() => hold(dir)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}>{sign}</button>;
  return <div className="film-step">{key(-1, "−")}
    <label>{clock ? <b className={value ? "" : "zero"}>{value ? fmtClock(value * 1000) : "0:00"}</b>
      : <DecimalField value={value == null ? null : +(+value).toFixed(2)} whole={!decimal} distance={distance} max={max} over={over} change={onChange} aria-label={"Log " + name} placeholder="0" onFocus={(e) => e.target.select()} />}
      <span>{label}</span></label>{key(1, "+")}</div>;
}

// The last five seconds of rest: the whole screen flashes once a second and counts you in. It covers the camera, but
// only tints the page when you're typing a set or looking at something else, and it never blocks a tap.
export function GetReady({ rest, w, ex, info, history, full }) {
  const now = useNow(100), left = rest.endsAt - now;
  if (left > 5000 || left <= 0) return null;
  const n = Math.ceil(left / 1000);
  return createPortal(<div className={"ready" + (full ? " full" : "")} aria-hidden="true"><i key={n} />{full && <><span>Get ready</span><b key={"n" + n}>{n}</b><ReadySet w={w} ex={ex} e={info(ex)} history={history} /></>}</div>, document.body);
}
function ReadySet({ w, ex, e, history }) {
  const { shown } = useNext(w, ex, e, history), words = shown && setWords(e, shown, w.unit);
  return <div><strong>{e.name}</strong>{words && <em>{words}</em>}</div>;
}
export const Go = () => createPortal(<div className="ready full go" role="status"><i /><b>Go</b></div>, document.body);

// Covers everything while you lift. The camera keeps running underneath, as bright as you chose.
export function Dimmed({ film, on, w, rest, timing, current, onWake }) {
  const profile = useStore((s) => s.profile), look = dimLook(profile);
  const now = useNow(250), ref = useRef(null);
  useEffect(() => { const dialog = ref.current; dialog.showModal(); return () => dialog.close(); }, []);
  const text = fmtClock(Math.max(0, timing ? now - timing.since : rest ? rest.endsAt - now : now - w.startedAt));
  return createPortal(
    <dialog className="dim" ref={ref} onCancel={onWake} aria-label="Screen dimmed" style={{ background: `rgb(0 0 0 / ${film ? 1 - look.picture / 100 : 1})` }}>
      <button onClick={onWake} aria-label={rest || !film ? "Wake the screen" : "Wake the screen and log a set"} style={{ "--clock": look.clock / 100 }}>
        <span className={"film-clock" + (rest ? " resting" : "") + (text.length > 5 ? " long" : "")}><span className={on && !rest && !timing ? "rec" : ""}>{timing ? "Set time" : rest ? "Rest" : on ? "Filming" : "Workout"}</span><b>{text}</b></span>
        <span className="dim-low">{current && <><b>{current.name}</b><span>{current.set}</span></>}<em>{rest || !film ? "Tap to wake" : "Tap to log"}</em></span>
      </button>
    </dialog>, document.body);
}

// Your own camera at the brightness you picked, so the sliders show what you'll get.
function DimPreview({ videoRef, look }) {
  const ref = useRef(null);
  useEffect(() => {
    const draw = () => {
      const v = videoRef.current, c = ref.current;
      if (!v?.videoWidth || !c) return;
      const b = cropBox(v.videoWidth, v.videoHeight, 1, c.width, c.height);
      c.getContext("2d").drawImage(v, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
    };
    draw();
    const id = setInterval(draw, 200);
    return () => clearInterval(id);
  }, [videoRef]);
  return <div className="dim-demo" aria-hidden="true"><canvas ref={ref} width="700" height="240" style={{ opacity: look.picture / 100 }} /><b style={{ opacity: look.clock / 100 }}>12:45</b></div>;
}

export function FilmSettings({ videoRef, onClose, onMore }) {
  const profile = useStore((s) => s.profile), look = dimLook(profile), delay = dimValue(profile);
  const slide = (label, key, value, min, max) => <label className="film-slide"><span>{label}<b>{value ? value + "%" : "Off"}</b></span>
    <input type="range" className="slider" min={min} max={max} step="5" value={value} onChange={(e) => updateProfile({ [key]: +e.target.value })} aria-label={label} /></label>;
  return (
    <Sheet title="While filming" onClose={onClose}>
      <h3 className="film-h">Dim the screen after</h3>
      <ul className="menu cols">{DIM_TIMES.map(([sec, words]) => <li key={sec}><button className={delay === sec ? "on" : ""} aria-pressed={delay === sec} onClick={() => { haptic(); updateProfile({ dimSec: sec }); }}>{words.replace("seconds", "sec").replace("minute", "min")}</button></li>)}</ul>
      <h3 className="film-h">When it’s dim</h3>
      <DimPreview videoRef={videoRef} look={look} />
      {slide("Camera brightness", "dimPicture", look.picture, 0, 100)}
      {slide("Clock brightness", "dimClock", look.clock, 0, 100)}
      <button className="btn panel wide" onClick={() => { haptic(); onMore(); }}>All workout settings</button>
    </Sheet>
  );
}
