import { ask } from "../components/Ask.jsx";
import { useCheck } from "../components/CheckIn.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore, updateActive, updateProfile, newExercise, finishActive, startWorkout, discardActive, newId } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { milePace, timedOnly, timedTotals, setDuration, timeParts, timedSetText, exerciseTarget, previousSets, matchPrevious, convert, workoutVolume, doneSets, findPRs, PR_LABELS, prValue, fmtClock, fmtDuration, fmtMiles, fmtNum, fmtWeight, workoutMs, workoutPace } from "../lib/stats.js";
import Art from "../components/Art.jsx";
import { WarmUpPlayer, warmUpMinutes } from "../components/WarmUp.jsx";
import PlateSheet from "../components/PlateSheet.jsx";
import WorkoutSettings from "./WorkoutSettings.jsx";
import { warmUpForExercises } from "../data/warmups.js";
import { afterSet, linkSuperset } from "../lib/superset.js";
import { warmUpSets } from "../lib/plates.js";
import { useHeart, takeHeart } from "../lib/heart.js";
import RecordStar from "../components/RecordStar.jsx";
import { recommendedRest } from "../lib/rest.js";
import { useTimelapse } from "../lib/timelapse.js";
import { deleteTimelapse } from "../lib/frames.js";
import { makePendingVideos } from "../lib/videos.js";
import { useAccount } from "../lib/account.js";
import { haptic, chime } from "../lib/haptics.js";
import { useNow } from "../lib/time.js";
import ExercisePicker from "../components/ExercisePicker.jsx";
import Sheet from "../components/Sheet.jsx";
import Thumb from "../components/Thumb.jsx";
import { HowToSheet } from "../components/HowTo.jsx";
import { IconCamera, IconCheck, IconClose, IconDotsV, IconDown, IconFlip, IconNote, IconPlates, IconPlus, IconTimer, IconTrophyFill } from "../components/icons.jsx";

// Plain words for effort: RPE 8 means you had two reps left.
const EFFORT = [[10, "Nothing left"], [9.5, "Maybe one more"], [9, "1 rep left"], [8.5, "1 or 2 left"], [8, "2 reps left"], [7.5, "2 or 3 left"], [7, "3 reps left"], [6, "4 or more left"]];
const REST_OPTIONS = [0, 30, 60, 90, 120, 150, 180, 240, 300];
const TYPE_LABEL = { warmup: "W", drop: "D", failure: "F" };
const TYPE_NAME = { normal: "Normal set", warmup: "Warm-up set", drop: "Drop set", failure: "Failure set" };

export default function ActiveWorkout({ hidden, onMinimize, onFinished, replacement, clearReplacement }) {
  const { active: w, workouts, profile, customExercises } = useStore();
  const find = (id) => findExercise(id, customExercises);
  // The exercise as it is being logged: anything can be done for time.
  const info = (ex) => (ex.timed ? { ...find(ex.exId), kind: "time" } : find(ex.exId));
  const [picker, setPicker] = useState(null);
  const [setMenu, setSetMenu] = useState(null);   // { exKey, setKey }
  const [exMenu, setExMenu] = useState(null);     // exKey
  const [howTo, setHowTo] = useState(null);       // exercise id
  const [rest, setRest] = useState(null);         // { endsAt, total }
  const [switching, setSwitching] = useState(false);
  const [later, defer] = useState([]);
  const [finishing, setFinishing] = useState(false);
  const [restFor, setRestFor] = useState(null);
  const [plates, showPlates] = useState(null);     // { exKey, setKey, weight }
  const [effort, setEffort] = useState(null);     // { exKey, setKey }
  const [linking, setLinking] = useState(null);   // exKey
  const [warming, warm] = useState(false);
  const heart = useHeart();
  const [manualRest, setManualRest] = useState(false);
  const [settings, setSettings] = useState(false);
  const [dimmed, setDimmed] = useState(false);
  const [toast, setToast] = useState(null);
  const [flash, setFlash] = useState(0);
  const lastDoneRef = useRef(null);

  // Keep the screen on while a workout runs (the phone is often propped up filming).
  const awake = profile.keepAwake !== false;
  useEffect(() => {
    if (!awake) return;
    let lock = null;
    const grab = async () => { try { lock = await navigator.wakeLock?.request("screen"); } catch { /* unsupported */ } };
    const onVis = () => document.visibilityState === "visible" && grab();
    grab();
    document.addEventListener("visibilitychange", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); lock?.release?.(); };
  }, [awake]);

  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 3500); return () => clearTimeout(id); }, [toast]);

  // ---------- Rest timer: light up 5 seconds before the end, then sound and buzz ----------
  useEffect(() => {
    if (!rest) return;
    const left = rest.endsAt - Date.now();
    const t1 = setTimeout(() => setDimmed(false), Math.max(0, left - 5000));
    const t2 = setTimeout(() => {
      chime();
      if (profile.restAlerts && window.Notification?.permission === "granted") {
        try { new Notification("Spotter", { body: "Rest complete", tag: "spotter-rest" }); }
        catch { /* Some mobile browsers support only in-app alerts. */ }
      }
      haptic("alert");
      setFlash(Date.now());
      setRest(null);
      setToast({ title: "Rest is over", body: "Time for your next set." });
    }, Math.max(0, left));
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [rest, profile.restAlerts]);

  // ---------- Timelapse ----------
  const wRef = useRef(w);
  wRef.current = w;
  const stamp = () => {
    const a = wRef.current;
    if (!a) return null;
    const clock = fmtClock(Date.now() - a.startedAt);
    const last = lastDoneRef.current && a.exercises.find((e) => e.key === lastDoneRef.current.exKey);
    const ex = last || a.exercises.find((e) => e.sets.some((s) => !s.done)) || a.exercises[a.exercises.length - 1];
    if (!ex) return { title: a.title, clock };
    const e = info(ex);
    const done = ex.sets.filter((s) => s.done);
    const s = done[done.length - 1];
    const what = s ? (e.kind === "weight" ? `${fmtWeight(s.weight || 0)} ${a.unit} × ${s.reps}` : e.kind === "reps" ? `${s.reps} reps` : timedSetText(s)) : "";
    return { title: fullName(e), detail: `Set ${Math.max(1, done.length)} of ${ex.sets.length}${what ? `, ${what}` : ""}`, clock };
  };
  const tl = useTimelapse({
    workoutId: w.id,
    stamp,
    initial: w.timelapse,
    onSaved: (t) => updateActive((a) => a.id === w.id ? { ...a, timelapse: t } : a),
  });

  useEffect(() => { if (hidden && !tl.on) tl.stop(); }, [hidden, tl.on, tl.stop]);

  // Start fading after idle time only during a recorded rest. A tap on the
  // overlay wakes it without activating a control behind it.
  const busy = Boolean(replacement || picker || setMenu || exMenu || howTo || finishing || restFor || manualRest || settings || plates || effort || linking || warming);
  const canDim = tl.on && !hidden && !busy && !tl.warning && !!rest;
  useEffect(() => {
    const delay = (profile.dimSec ?? 10) * 1000;
    if (!canDim || !delay) { setDimmed(false); return; }
    if (dimmed) return;
    let timer;
    const arm = () => {
      clearTimeout(timer);
      if (document.hidden || document.activeElement?.matches("input, textarea, select")) return;
      // Leave room for the three-second fade and five bright seconds before the chime.
      if (rest.endsAt - Date.now() <= delay + 8000) return;
      timer = setTimeout(() => {
        if (rest.endsAt - Date.now() > 8000) setDimmed(true);
      }, delay);
    };
    arm();
    const events = ["pointerdown", "pointerup", "keydown", "scroll", "focusin", "focusout", "visibilitychange"];
    events.forEach((ev) => document.addEventListener(ev, arm, { capture: true, passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => document.removeEventListener(ev, arm, true));
    };
  }, [canDim, profile.dimSec, dimmed, rest]);

  // ---------- Editing ----------
  const editEx = (exKey, fn) => updateActive((a) => ({ ...a, exercises: a.exercises.map((e) => (e.key === exKey ? fn(e) : e)) }));
  const editSet = (exKey, setKey, patch) => editEx(exKey, (e) => ({ ...e, sets: e.sets.map((s) => (s.key === setKey ? { ...s, ...patch } : s)) }));

  const toggleDone = (ex, set, prev) => {
    if (set.done) { haptic(); editSet(ex.key, set.key, { done: false, doneAt: null }); return; }
    const kind = info(ex).kind;
    const patch = { done: true, doneAt: Date.now() };
    // Empty boxes take last time's numbers, like the grey hints show.
    if (kind === "weight" && set.weight == null && prev?.weight != null) patch.weight = prev.weight;
    if (kind !== "time" && set.reps == null && prev?.reps != null) patch.reps = prev.reps;
    if (kind === "time" && set.seconds == null && prev?.seconds != null) patch.seconds = prev.seconds;
    const reps = patch.reps ?? set.reps, secs = patch.seconds ?? set.seconds;
    if (kind === "time" && !(secs > 0)) {
      setToast({ title: "Add time first", body: "Enter minutes or seconds. Miles are optional." });
      return;
    }
    if (kind !== "time" && !reps) { setToast({ title: "Add reps first", body: "Type how many reps you did." }); return; }
    if (kind === "weight" && (patch.weight ?? set.weight) == null) patch.weight = 0;
    if (set.type !== "warmup" && profile.livePr !== false) {
      const updated = { ...ex, sets: ex.sets.map(s => s.key === set.key ? { ...s, ...patch } : s) };
      const before = findPRs({ ...w, exercises: [ex] }, workouts);
      const hit = findPRs({ ...w, exercises: [updated] }, workouts).find(p =>
        !before.some(old => old.kind === p.kind && old.value >= p.value));
      if (hit) setToast({ record: true, title: "New record: " + find(ex.exId).name,
        body: PR_LABELS[hit.kind] + ", " + prValue(hit,w.unit) });
    }
    editSet(ex.key, set.key, patch);
    lastDoneRef.current = { exKey: ex.key, setKey: set.key };
    const allDone = ex.sets.every((s) => s.key === set.key || s.done);
    haptic(allDone ? "success" : "tap");
    // In a superset you go straight to the next exercise and rest after the last one.
    const { rest: resting, next } = afterSet(w.exercises.map((x) => (x.key === ex.key ? { ...x, sets: x.sets.map((s) => (s.key === set.key ? { ...s, done: true } : s)) } : x)), ex);
    if (resting && ex.restSec) setRest({ endsAt: Date.now() + ex.restSec * 1000, total: ex.restSec });
    else if (!resting) setRest(null);
    if (next && profile.supersetScroll !== false) requestAnimationFrame(() => document.getElementById("ex-" + next)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  // Easier sets that lead up to last time's weight.
  const withWarmUps = (ex) => {
    const e = find(ex.exId), last = previousSets(workouts, ex.exId, w.startedAt, false), top = last && Math.max(0, ...last.sets.filter((s) => s.type !== "warmup").map((s) => convert(s.weight || 0, last.unit, w.unit)));
    if (!top || e.kind !== "weight" || ex.timed || ex.sets.some((s) => s.type === "warmup")) return ex;
    return { ...ex, sets: [...warmUpSets(top, w.unit).map((s) => ({ key: newId(), type: "warmup", seconds: null, done: false, ...s })), ...ex.sets] };
  };
  // With the setting on, the first big lift for each muscle gets them by itself.
  useEffect(() => {
    if (!profile.warmUpSets) return;
    const seen = new Set(), add = [];
    for (const ex of w.exercises) { const e = find(ex.exId); if (seen.has(e.muscle) || !e.compound) continue; seen.add(e.muscle); if (!ex.ramped && !ex.sets.some((s) => s.done)) add.push(ex.key); }
    if (add.length) updateActive((a) => ({ ...a, exercises: a.exercises.map((x) => (add.includes(x.key) ? { ...withWarmUps(x), ramped: true } : x)) }));
  }, [w.exercises.length, profile.warmUpSets]); // eslint-disable-line react-hooks/exhaustive-deps

  const addSet = (ex) => {
    haptic();
    editEx(ex.key, (e) => {
      const last = e.sets[e.sets.length - 1];
      return { ...e, sets: [...e.sets, { key: newId(), type: "normal", weight: last?.weight ?? null, reps: last?.reps ?? null, seconds: last?.seconds ?? null, done: false }] };
    });
  };

  const addExercises = (ids) => {
    haptic("success");
    updateActive((a) => ({ ...a, exercises: [...a.exercises, ...ids.map((id) => newExercise(id, 3, undefined, a.timed && find(id).kind !== "time"))] }));
    setPicker(null);
  };

  const moveEx = (exKey, dir) => updateActive((a) => {
    const i = a.exercises.findIndex((e) => e.key === exKey), j = i + dir;
    if (j < 0 || j >= a.exercises.length) return a;
    const list = [...a.exercises];
    [list[i], list[j]] = [list[j], list[i]];
    return { ...a, exercises: list };
  });

  const volume = workoutVolume(w), timed = timedTotals(w);
  // Left open for hours: say so instead of showing a clock that has run for days.
  const lastTap = Math.max(w.startedAt, ...w.exercises.flatMap((ex) => ex.sets.map((s) => s.doneAt || 0)));
  const stale = Date.now() - lastTap > 3 * 3600e3;
  const hasTimed = w.exercises.some(ex => info(ex).kind === "time");
  const justTimed = hasTimed && w.exercises.every(ex => info(ex).kind === "time");
  const sets = doneSets(w);

  const finish = async (visibility = "friends") => {
    await tl.stop();
    const saved = finishActive({ title: w.title, visibility, heart: heart.status === "on" ? takeHeart() : null });
    haptic("success");
    onFinished(saved.id);
    // Turn the photos into a short video in the background.
    setTimeout(makePendingVideos, 600);
  };

  const discard = async (event, switching = false) => {
    if (!switching && (sets || w.exercises.length || tl.frames) && !await ask({ title: "Discard this workout?", body: sets && tl.frames ? "Your sets and timelapse will be gone." : sets ? "The sets you logged will be gone." : tl.frames ? "Your timelapse will be gone." : "", yes: "Discard", no: "Keep going" })) return;
    await tl.stop();
    if (wRef.current?.timelapse?.chunks) deleteTimelapse(w.id, wRef.current.timelapse.chunks).catch(() => {});
    discardActive();
    if (switching) {
      startWorkout(replacement);
      clearReplacement();
    }
  };

  // What the dimmed screen shows: the exercise you're on.
  const current = (() => {
    const ex = (lastDoneRef.current && w.exercises.find((e) => e.key === lastDoneRef.current.exKey && e.sets.some((s) => !s.done)))
      || w.exercises.find((e) => e.sets.some((s) => !s.done));
    if (!ex) return null;
    return `${find(ex.exId).name}, set ${ex.sets.filter((s) => s.done).length + 1} of ${ex.sets.length}`;
  })();

  const warmUp = profile.warmUp === false || w.warmedUp || sets ? [] : warmUpForExercises(w.exercises, find);

  return (
    <section className={"active" + (hidden ? " minimized" : "")} aria-hidden={hidden}>
      <header className="active-top">
        <button className="round-btn" onClick={onMinimize} aria-label="Minimize workout"><IconDown size={22} /></button>
        <input className="title-input" value={w.title} onChange={(e) => updateActive((a) => ({ ...a, title: e.target.value }))} aria-label="Workout name" />
        <button className="round-btn" onClick={() => setManualRest(true)} aria-label="Start a rest timer"><IconTimer size={22} /></button>
        <button className="btn accent small" onClick={() => { haptic(); setFinishing(true); }}>Finish</button>
      </header>

      <div className="active-stats">
        <div><span>Time</span><b className="accent-text">{stale ? fmtDuration(workoutMs({ ...w, endedAt: lastTap })) : <Clock since={w.startedAt} />}</b></div>
        {justTimed ? <div><span>Logged</span><b>{fmtClock(timed.seconds * 1000)}</b></div>
          : <div><span>Volume</span><b>{fmtNum(volume)} {w.unit}</b></div>}
        {timed.miles > 0 && <div><span>Miles</span><b>{fmtMiles(timed.miles)}</b></div>}
        <div><span>Sets</span><b>{sets}</b></div>
        {heart.status === "on" && <div><span>Heart</span><b className="bpm">{heart.bpm ?? "–"}</b></div>}
      </div>

      <div className="active-body">
        <CameraPanel tl={tl} startedAt={w.startedAt} />
        {stale && <div className="stale" role="status"><p><b>Still working out?</b></p>
          <button className="btn accent small" onClick={() => { haptic(); setFinishing(true); }}>Finish it</button></div>}

        {warmUp.length > 0 && <section className="warm-card">
          <Art name="flame" color="orange" size={44} />
          <div><b>Warm-up</b><span>{warmUpMinutes(warmUp)}</span></div>
          <button className="text-btn" onClick={() => { haptic(); updateActive((a) => ({ ...a, warmedUp: true })); }}>Skip</button>
          <button className="btn small" onClick={() => { haptic(); warm(true); }}>Start</button>
        </section>}

        {w.exercises.filter(ex => later.includes(ex.key) && ex.sets.some(s => !s.done)).map(ex =>
          <button className="later-row" key={ex.key} onClick={() => {
            defer(keys => keys.filter(k => k !== ex.key));
            updateActive(a => ({ ...a, exercises: [ex, ...a.exercises.filter(x => x.key !== ex.key)] }));
          }}>{find(ex.exId).name}<b>Do now</b></button>)}
        {w.exercises.map((ex) => (
          <ExerciseCard key={ex.key} ex={ex} e={info(ex)} unit={w.unit} workouts={workouts} startedAt={w.startedAt} routineId={profile.prevFrom === "routine" ? w.routineId : null}
            onPlates={(set, weight) => showPlates({ exKey: ex.key, setKey: set?.key, weight })} onEffort={(set) => setEffort({ exKey: ex.key, setKey: set.key })}
            onSet={(set, patch) => editSet(ex.key, set.key, patch)}
            onToggle={toggleDone}
            onSetMenu={(set) => setSetMenu({ exKey: ex.key, setKey: set.key })}
            onAddSet={() => addSet(ex)}
            onMenu={() => setExMenu(ex.key)}
            onRest={() => setRestFor(ex.key)}
            onHow={() => setHowTo(ex.exId)}
            onNotes={(notes) => editEx(ex.key, (e) => ({ ...e, notes }))}
          />
        ))}
        {!w.exercises.length && (
          <div className="empty-ex">
            <h2 className="display-md">Get started</h2>
            
          </div>
        )}
        <button className="btn accent wide" onClick={() => { haptic(); setPicker({}); }}><IconPlus size={20} /> Add exercise</button>
        <div className="two-btns">
          <button className="btn panel" onClick={() => setSettings(true)}>Settings</button>
          <button className="btn panel danger" onClick={discard}>Discard</button>
        </div>
      </div>

      {rest && <RestBar rest={rest} onChange={(d) => { haptic(); setRest((r) => (r ? { ...r, endsAt: r.endsAt + d * 1000, total: Math.max(1, r.total + d) } : r)); }} onSkip={() => { haptic(); setRest(null); }} />}

      {toast?.record && !replacement && !dimmed && !hidden &&
        <RecordStar key={toast.title + toast.body} title="Personal record" detail={toast.body} />}
      {toast && !replacement && !dimmed && !hidden && <div className="toast" role="status">{toast.record ? <IconTrophyFill size={24} className="record-hit" /> : <IconTimer size={22} />}<div><b>{toast.title}</b><small>{toast.body}</small></div></div>}
      {flash > 0 && !hidden && <div className="flash" key={flash} aria-hidden="true" />}
      {dimmed && canDim && <DimOverlay rest={rest} current={current} onWake={() => { haptic(); setDimmed(false); }} />}

      {picker && <ExercisePicker onClose={() => setPicker(null)} onPick={addExercises} />}
      {howTo && <HowToSheet e={find(howTo)} onClose={() => setHowTo(null)} />}

      {setMenu && (() => {
        const ex = w.exercises.find((e) => e.key === setMenu.exKey);
        const set = ex?.sets.find((s) => s.key === setMenu.setKey);
        if (!set) return null;
        return (
          <Sheet title="Set type" onClose={() => setSetMenu(null)}>
            <ul className="menu">
              {Object.entries(TYPE_NAME).map(([type, label]) => (
                <li key={type}><button className={set.type === type ? "on" : ""} onClick={() => { haptic(); editSet(ex.key, set.key, { type }); setSetMenu(null); }}>
                  <span className="menu-label"><span className={"set-tag t-" + type}>{TYPE_LABEL[type] || "1"}</span>{label}</span>
                  {set.type === type && <IconCheck size={18} />}
                </button></li>
              ))}
              <li><button className="danger" onClick={() => { editEx(ex.key, (e) => ({ ...e, sets: e.sets.filter((s) => s.key !== set.key) })); setSetMenu(null); }}>Remove set</button></li>
            </ul>
          </Sheet>
        );
      })()}

      {restFor && (() => {
        const ex = w.exercises.find((e) => e.key === restFor);
        if (!ex) return null;
        return (
          <Sheet title="Rest timer" onClose={() => setRestFor(null)}>
            <div className="suggest">
              <b>Suggested: {recommendedRest(find(ex.exId)) ? fmtClock(recommendedRest(find(ex.exId)) * 1000) : "off"}</b>
            </div>
            <ul className="menu cols">
              {[...new Set([...REST_OPTIONS, recommendedRest(find(ex.exId))])].sort((a, b) => a - b).map((sec) => (
                <li key={sec}><button className={(ex.restSec === sec ? "on" : "") + (sec === recommendedRest(find(ex.exId)) ? " rec" : "")} onClick={() => {
                  haptic();
                  editEx(ex.key, (x) => ({ ...x, restSec: sec }));
                  // Remember the choice for this exercise; picking the suggestion goes back to suggesting.
                  const mine = { ...(profile.restByEx || {}) };
                  if (sec === recommendedRest(find(ex.exId))) delete mine[ex.exId]; else mine[ex.exId] = sec;
                  updateProfile({ restByEx: mine });
                  setRestFor(null);
                }}>
                  {sec ? fmtClock(sec * 1000) : "Off"}
                </button></li>
              ))}
            </ul>
          </Sheet>
        );
      })()}

      {manualRest && (
        <Sheet title="Start a rest timer" onClose={() => setManualRest(false)}>
          <ul className="menu cols">
            {REST_OPTIONS.filter(Boolean).map((sec) => (
              <li key={sec}><button onClick={() => { haptic(); setRest({ endsAt: Date.now() + sec * 1000, total: sec }); setManualRest(false); }}>{fmtClock(sec * 1000)}</button></li>
            ))}
          </ul>
        </Sheet>
      )}

      {exMenu && (() => {
        const ex = w.exercises.find((e) => e.key === exMenu);
        if (!ex) return null;
        return (
          <Sheet title={fullName(find(ex.exId))} onClose={() => setExMenu(null)}>
            <ul className="menu">
              <li><button onClick={() => { setExMenu(null); setHowTo(ex.exId); }}>How to do it</button></li>
              <li><button onClick={() => { setExMenu(null); setRestFor(ex.key); }}>Rest timer<span className="muted">{ex.restSec ? fmtClock(ex.restSec * 1000) : "Off"}</span></button></li>
              {w.exercises.length > 1 && <li><button onClick={() => { setExMenu(null); setLinking(ex.key); }}>Superset{ex.superset && <span className="muted">{ex.superset}</span>}</button></li>}
              {find(ex.exId).kind === "weight" && !ex.timed && !ex.sets.some((s) => s.done || s.type === "warmup") && previousSets(workouts, ex.exId, w.startedAt, false) &&
                <li><button onClick={() => { haptic("success"); editEx(ex.key, withWarmUps); setExMenu(null); }}>Add warm-up sets</button></li>}
              {ex.sets.some(s => !s.done) && w.exercises.length > 1 && !later.includes(ex.key) &&
                <li><button onClick={() => {
                  updateActive(a => ({ ...a, exercises: [...a.exercises.filter(x => x.key !== ex.key), ex] }));
                  defer(keys => [...keys, ex.key]);
                  setExMenu(null);
                }}>Do this later</button></li>}
              {find(ex.exId).kind !== "time" && !ex.sets.some((s) => s.done) && <li><button onClick={() => { haptic(); editEx(ex.key, (x) => ({ ...x, timed: !x.timed })); setExMenu(null); }}>{ex.timed ? "Log reps" : "Log time instead of reps"}</button></li>}
              <li><button onClick={() => { moveEx(ex.key, -1); setExMenu(null); }}>Move up</button></li>
              <li><button onClick={() => { moveEx(ex.key, 1); setExMenu(null); }}>Move down</button></li>
              <li><button className="danger" onClick={() => { updateActive((a) => ({ ...a, exercises: a.exercises.filter((e) => e.key !== ex.key) })); setExMenu(null); }}>Remove exercise</button></li>
            </ul>
          </Sheet>
        );
      })()}

      {settings && <WorkoutSettings onBack={() => setSettings(false)} />}
      {warming && <WarmUpPlayer ids={warmUp} onClose={() => warm(false)} onDone={() => { warm(false); updateActive((a) => ({ ...a, warmedUp: true })); }} />}
      {plates && (() => {
        const ex = w.exercises.find((e) => e.key === plates.exKey);
        return ex && <PlateSheet unit={w.unit} weight={plates.weight} name={fullName(find(ex.exId))} onClose={() => showPlates(null)}
          onUse={plates.setKey ? (weight) => { haptic(); editSet(ex.key, plates.setKey, { weight }); showPlates(null); } : null} />;
      })()}
      {effort && (() => {
        const set = w.exercises.find((e) => e.key === effort.exKey)?.sets.find((s) => s.key === effort.setKey);
        return set && <Sheet title="How hard was that set?" onClose={() => setEffort(null)}>
          <ul className="menu effort">{EFFORT.map(([n, words]) => <li key={n}><button className={set.rpe === n ? "on" : ""} onClick={() => { haptic(); editSet(effort.exKey, effort.setKey, { rpe: set.rpe === n ? null : n }); setEffort(null); }}>
            <span className="menu-label"><b>{n}</b>{words}</span>{set.rpe === n && <IconCheck size={18} />}</button></li>)}</ul>
        </Sheet>;
      })()}
      {linking && (() => {
        const ex = w.exercises.find((e) => e.key === linking);
        if (!ex) return null;
        const mates = w.exercises.filter((x) => x.key !== ex.key && ex.superset && x.superset === ex.superset).map((x) => x.key);
        return <Sheet title="Superset" onClose={() => setLinking(null)} foot={<button className="btn accent wide" onClick={() => setLinking(null)}>Done</button>}>
          <p className="sheet-line">Do {fullName(find(ex.exId))} back to back with:</p>
          <ul className="menu">{w.exercises.filter((x) => x.key !== ex.key).map((x) => { const on = mates.includes(x.key); return (
            <li key={x.key}><button role="checkbox" aria-checked={on} className={on ? "on" : ""} onClick={() => { haptic(); updateActive((a) => ({ ...a, exercises: linkSuperset(a.exercises, ex.key, on ? mates.filter((k) => k !== x.key) : [...mates, x.key]) })); }}>
              <span className="menu-label"><Thumb e={find(x.exId)} size={40} />{fullName(find(x.exId))}</span>{on && <IconCheck size={20} />}</button></li>); })}</ul>
        </Sheet>;
      })()}

      {replacement && <Sheet title="Switch routines?" onClose={() => !switching && clearReplacement()}>
        <p>Starting “{replacement.name}” will discard your current “{w.title}” workout, including {sets} logged {sets === 1 ? "set" : "sets"} and any recording. Your saved routine stays intact.</p>
        <button className="btn panel wide" disabled={switching} onClick={clearReplacement}>Keep {w.title}</button>
        <button className="btn danger wide" disabled={switching} onClick={() => { setSwitching(true); discard(null, true); }}>Discard &amp; start {replacement.name}</button>
      </Sheet>}
      {finishing && <FinishSheet w={w} tlFrames={tl.frames} onSave={finish} onClose={() => setFinishing(false)} onDiscard={discard} />}
    </section>
  );
}

function Clock({ since }) {
  const now = useNow(1000);
  return <>{fmtClock(now - since)}</>;
}

function CameraPanel({ tl, startedAt }) {
  const [open, setOpen] = useState(true);
  // Show the picture for a few seconds after record so you can check the angle, then hide it.
  const [peek, setPeek] = useState(false);
  useEffect(() => {
    if (!tl.on) { setPeek(false); return; }
    setPeek(true);
    const t = setTimeout(() => setPeek(false), 5000);
    return () => clearTimeout(t);
  }, [tl.on]);
  const now = useNow(1000);
  const date = new Date(now).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  if (!open && !tl.on) {
    return (
      <button className="cam-collapsed" onClick={() => setOpen(true)}>
        <IconCamera size={20} /> {tl.frames ? "Timelapse paused" : "Film a timelapse"}<span className="accent-text">Show camera</span>
      </button>
    );
  }
  return (
    <div className={"cam" + (tl.on ? " on" : "") + (peek || tl.preview ? " peek" : "")}>
      {/* While filming, the camera keeps running but its picture is hidden off the page.
          The video element can't be removed (pictures are copied from it), so it shrinks to an invisible
          corner instead. It stays "visible" to the browser so the phone keeps feeding it frames. */}
      <video ref={tl.videoRef} className={(tl.facing === "user" ? "mirror" : "") + (tl.on && !peek ? " bg" : "")} playsInline muted />
      <div className="cam-top">
        <span className="cam-date">{tl.on ? "● Recording" : tl.preview ? (tl.facing === "user" ? "Front camera" : "Back camera") + " · Preview" : date}</span>
        <span className="cam-clock" role="timer">{fmtClock(now - startedAt)}</span>
      </div>
      {!tl.on && (tl.opening || tl.error) && <p className="cam-msg">{tl.error || "Opening camera…"}</p>}
      {tl.on && tl.warning && <p className="cam-msg err">{tl.warning}</p>}
      <div className="cam-bottom">
        {tl.preview && tl.facing === "environment" && (tl.lens ?
          <button className="lens" aria-pressed={tl.wide} onClick={tl.zoom}>{tl.wide ? "0.5×" : "1×"}</button> :
          null)}
        <div className="cam-controls">
          {tl.on ? <span /> : <button className="cam-hide" onClick={() => { tl.stop(); setOpen(false); }} aria-label="Hide camera"><IconClose size={20} /></button>}
          {!tl.preview && !tl.on ? <button className="cam-open" disabled={tl.opening} onClick={() => tl.view()}><IconCamera size={22} /> Film a timelapse</button> :
          <button disabled={tl.opening} className={"shutter" + (tl.on ? " live" : "")} onClick={() => { haptic(tl.on ? "tap" : "success"); tl.on ? tl.stop() : tl.start(); }}
            aria-label={tl.on ? "Stop filming" : tl.frames ? "Keep filming" : "Start filming"}>
            <span className="ticks" aria-hidden="true" />
            <span className="knob" aria-hidden="true" />
          </button>}
          {!tl.preview ? <span /> : <button disabled={tl.opening} className="round-btn glass" onClick={() => { haptic(); tl.flip(); }} aria-label="Flip camera"><IconFlip size={22} /></button>}
        </div>
      </div>
    </div>
  );
}

// Keep decimal points and trailing zeroes while typing weights or miles.
function DecimalField({ value, change, distance = false, ...props }) {
  const [draft, setDraft] = useState(null);
  return <input {...props} inputMode="decimal" value={draft ?? value ?? ""}
    onChange={event => {
      const raw = event.target.value.replace(",", ".");
      if (!/^\d*\.?\d*$/.test(raw)) return;
      if (distance && !/^\d{0,5}\.?\d{0,3}$/.test(raw)) return;
      setDraft(raw);
      change(raw === "" || raw === "." ? null : Number(raw));
    }} onBlur={() => setDraft(null)} />;
}

function TimedFields({ set, previous, index, change, extra }) {
  // Preserve the typed digits until blur, including "05" and legacy entries
  // such as "90" seconds. Persist the combined value on every keystroke.
  const [draft, setDraft] = useState(null);
  const pace = milePace(set);
  const parts = timeParts(set.seconds ?? 0);
  const hint = timeParts(set.seconds == null ? previous?.seconds ?? 0 : 0);
  function edit(field, raw) {
    if (!/^\d{0,5}$/.test(raw)) return;
    const next = { ...(draft ?? parts), [field]: raw };
    const seconds = setDuration(next.minutes, next.seconds);
    setDraft(next);
    change({ seconds: raw === "" && !seconds ? null : seconds,
      ...(set.done && !seconds ? { done: false, doneAt: null } : {}) });
  }
  return <>
    {["minutes", "seconds"].map(field => (
      <td key={field}><input inputMode="numeric" aria-label={`Set ${index} ${field}`}
        value={draft?.[field] ?? (set.seconds == null ? "" : parts[field])}
        placeholder={String(hint[field])} onFocus={event => event.target.select()}
        onChange={event => edit(field, event.target.value)} onBlur={() => setDraft(null)} /></td>
    ))}
    {extra === "weight" && <td><DecimalField value={set.weight} aria-label={`Set ${index} weight`} placeholder={previous?.weight ? fmtWeight(previous.weight) : "—"} change={weight => change({ weight })} /></td>}
    {extra === "miles" && <td><DecimalField distance value={set.miles} aria-label={`Set ${index} miles`}
      placeholder="—" change={miles => change({ miles })} />
      {pace && <small className="interval-pace">{pace}/mi</small>}
    </td>}
  </>;
}

// Counts up while you hold or row. Stopping it fills in the time and ticks the set.
function Stopwatch({ since, n, onStart, onStop }) {
  const now = useNow(200);
  return since ? <button className="stopwatch on" onClick={onStop}><i aria-hidden="true" /><b role="timer">{fmtClock(Math.max(0, now - since))}</b>Stop</button>
    : <button className="stopwatch" onClick={onStart}><IconTimer size={22} />Time set {n}</button>;
}

function ExerciseCard({ ex, e, unit, workouts, startedAt, routineId, onPlates, onEffort, onSet, onToggle, onSetMenu, onAddSet, onMenu, onRest, onHow, onNotes }) {
  const [noteOpen, setNoteOpen] = useState(!!ex.notes);
  const [running, run] = useState(null); // { key, since }
  const profile = useStore(s => s.profile);
  const { check } = useCheck();
  const easy = check.feel === "much";
  const target = useMemo(() => profile.coach && !check.pain
    ? exerciseTarget(e, workouts, { ...profile, unit }, startedAt, easy) : null,
    [profile, workouts, e, unit, startedAt, easy, check.pain]);
  const prev = useMemo(() => previousSets(workouts, ex.exId, startedAt, ex.timed ? true : e.kind === "time" ? null : false, routineId), [workouts, ex.exId, startedAt, ex.timed, e.kind, routineId]);
  const prevFor = (i) => {
    const p = prev && matchPrevious(prev.sets, ex.sets, i);
    if (!p) return null;
    return { ...p, weight: p.weight != null ? convert(p.weight, prev.unit, unit) : null };
  };
  const prevText = (p) => {
    if (!p) return "–";
    if (e.kind === "weight") return `${fmtWeight(p.weight || 0)} × ${p.reps}`;
    if (e.kind === "reps") return `× ${p.reps}`;
    return <>{fmtClock((p.seconds || 0) * 1000)}{p.miles > 0 && <small>{p.miles} mi</small>}</>;
  };
  let n = 0;
  const num = (v) => (v === "" ? null : Number.isFinite(+v) ? +v : null);

  // Cardio logs miles, timed lifts log weight, and holds like planks only need the time.
  const extra = e.muscle === "cardio" || ex.sets.some((s) => s.miles > 0) ? "miles" : ex.timed || !["Bodyweight", "None"].includes(e.equipment) ? "weight" : null;
  const rpe = !!profile.rpe && e.kind !== "time";
  const bar = profile.plates !== false && e.kind === "weight" && ["Barbell", "EZ bar", "Smith Machine"].includes(e.equipment);
  const next = ex.sets.findIndex((s) => !s.done);
  const stop = () => {
    const i = ex.sets.findIndex((s) => s.key === running.key), seconds = Math.max(1, Math.round((Date.now() - running.since) / 1000));
    run(null);
    if (i < 0) return;
    onSet(ex.sets[i], { seconds });
    if (!ex.sets[i].done) onToggle(ex, { ...ex.sets[i], seconds }, prevFor(i));
  };

  return (
    <article className={"ex-card" + (ex.superset ? " superset s-" + ex.superset : "")} id={"ex-" + ex.key}>
      {ex.superset && <span className="superset-tag">Superset {ex.superset}</span>}
      <header>
        <button onClick={onHow} aria-label={`How to do ${fullName(e)}`}><Thumb e={e} size={46} /></button>
        <button className="ex-name" onClick={onHow}><h3>{fullName(e)}</h3><span>{e.target || "How to"}</span></button>
        <button className="round-btn sm ghost" onClick={onMenu} aria-label={`Options for ${fullName(e)}`}><IconDotsV size={20} /></button>
      </header>
      <div className="ex-chips">
        <button className={"chip" + (ex.restSec ? " on" : "")} onClick={onRest}><IconTimer size={17} /> Rest {ex.restSec ? fmtClock(ex.restSec * 1000) : "off"}</button>
        <button className={"chip" + (noteOpen ? " on" : "")} onClick={() => setNoteOpen((o) => !o)}><IconNote size={17} /> Note</button>
        {bar && <button className="chip" onClick={() => { const i = next < 0 ? ex.sets.length - 1 : next; haptic(); onPlates(next < 0 ? null : ex.sets[i], ex.sets[i]?.weight ?? prevFor(i)?.weight ?? null); }}><IconPlates size={19} /> Plates</button>}
      </div>
      {target && <div className="lift-target"><b>Target</b> {target.text}</div>}
      {noteOpen && <input className="ex-notes" value={ex.notes} onChange={(x) => onNotes(x.target.value)} placeholder="Seat height, grip, how it felt…" aria-label="Exercise note" autoFocus={!ex.notes} />}
      <table className={"sets k-" + e.kind + (rpe ? " has-rpe" : "")}>
        <thead>
          <tr>
            <th>Set</th><th className="prev">Last time</th>
            {e.kind === "weight" && <th>{unit}</th>}
            {e.kind !== "time" && <th>Reps</th>}
            {rpe && <th>RPE</th>}
            {e.kind === "time" && <><th aria-label="Minutes">Min</th><th aria-label="Seconds">Sec</th>{extra && <th>{extra === "weight" ? unit : "Miles"}</th>}</>}
            <th aria-label="Done"><IconCheck size={15} /></th>
          </tr>
        </thead>
        <tbody>
          {ex.sets.map((s, i) => {
            if (s.type !== "warmup") n++;
            const p = prevFor(i);
            return (
              <tr key={s.key} className={s.done ? "done" : ""}>
                <td><button className={"set-tag t-" + s.type} onClick={() => onSetMenu(s)} aria-label={`Set ${i + 1}, ${TYPE_NAME[s.type]}. Change type`}>{TYPE_LABEL[s.type] || n}</button></td>
                <td className="prev">{prevText(p)}</td>
                {e.kind === "weight" && <td><DecimalField value={s.weight} placeholder={p?.weight != null ? fmtWeight(p.weight) : ""} change={weight => onSet(s, { weight })} aria-label={`Set ${i + 1} weight`} /></td>}
                {e.kind !== "time" && <td><input inputMode="numeric" value={s.reps ?? ""} placeholder={p?.reps ?? ""} onChange={(x) => onSet(s, { reps: num(x.target.value) })} aria-label={`Set ${i + 1} reps`} /></td>}
                {rpe && <td><button className={"rpe" + (s.rpe ? " on" : "")} onClick={() => onEffort(s)} aria-label={`Set ${i + 1} effort${s.rpe ? ", " + s.rpe : ""}`}>{s.rpe ?? "–"}</button></td>}
                {e.kind === "time" && <TimedFields set={s} previous={p} index={i + 1} extra={extra} change={patch => onSet(s, patch)} />}
                <td><button className={"check" + (s.done ? " on" : "")} onClick={() => onToggle(ex, s, p)} aria-label={s.done ? `Undo set ${i + 1}` : `Complete set ${i + 1}`} aria-pressed={s.done}><IconCheck size={18} /></button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {e.kind === "time" && profile.stopwatch !== false && (running || next >= 0) &&
        <Stopwatch since={running?.since} n={next + 1} onStart={() => { haptic(); run({ key: ex.sets[next].key, since: Date.now() }); }} onStop={stop} />}
      <button className="add-set" onClick={onAddSet}><IconPlus size={18} /> Add set</button>
    </article>
  );
}

function RestBar({ rest, onChange, onSkip }) {
  const now = useNow(250);
  const left = Math.max(0, rest.endsAt - now);
  return (
    <div className={"rest-bar" + (left <= 5000 ? " ending" : "")} role="timer" aria-label="Rest timer">
      <div className="rest-fill" style={{ width: `${(100 * left) / (rest.total * 1000)}%` }} />
      <div className="rest-time"><span>Rest</span><b>{fmtClock(left)}</b></div>
      <button className="pill" onClick={() => onChange(-15)}>−15</button>
      <button className="pill" onClick={() => onChange(15)}>+15</button>
      <button className="pill accent" onClick={onSkip}>Skip</button>
    </div>
  );
}

// A modal keeps taps and keyboard focus off the workout while it fades.
function DimOverlay({ rest, current, onWake }) {
  const now = useNow(250);
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog className="dim" ref={ref} onCancel={onWake} aria-label="Rest timer">
      <button onClick={onWake} aria-label="Screen dimmed. Tap to wake">
        <span className="dim-recording">Recording</span>
        <span className="dim-label">Rest</span>
        <span className="dim-rest">{fmtClock(Math.max(0, rest.endsAt - now))}</span>
        {current && <span className="dim-label">{current}</span>}
        <span className="dim-tap">Tap to wake</span>
      </button>
    </dialog>
  );
}

function FinishSheet({ w, tlFrames, onSave, onClose, onDiscard }) {
  const [saving, setSaving] = useState(false);
  const { user } = useAccount();
  const [share, setShare] = useState(true);
  const sets = doneSets(w);
  const unticked = w.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
  const preview = useMemo(() => ({
    ...w, endedAt: Date.now(),
    plannedSets: w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.type !== "warmup").length, 0),
    exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length),
  }), [w]);
  if (!sets) {
    return (
      <Sheet title="No sets yet" onClose={onClose}
        foot={<div className="two-btns"><button className="btn panel danger" onClick={onDiscard}>Discard</button><button className="btn accent" onClick={onClose}>Keep going</button></div>}>
        <p className="muted">Tick a set to save this workout.</p>
      </Sheet>
    );
  }
  return (
    <Sheet title="Finish workout" onClose={onClose}
      foot={<div className="two-btns"><button className="btn panel" onClick={onClose}>Keep going</button>
        <button className="btn accent" disabled={saving} onClick={async () => { setSaving(true); await onSave(share ? "friends" : "private"); }}>{saving ? "Saving…" : "Save workout"}</button></div>}>
      <dl className="facts">
        <div><dt>Time</dt><dd>{timedOnly(preview) ? fmtClock(timedTotals(preview).seconds * 1000) : fmtDuration(workoutMs(preview))}</dd></div>
        <div><dt>Sets</dt><dd>{sets}</dd></div>
        {timedTotals(preview).miles > 0 && <div><dt>Miles</dt><dd>{fmtMiles(timedTotals(preview).miles)}</dd></div>}
        {workoutPace(preview) && <div><dt>Pace</dt><dd>{workoutPace(preview)}/mi</dd></div>}
        {workoutVolume(preview) > 0 && <div><dt>Volume</dt><dd>{fmtNum(workoutVolume(preview))} {w.unit}</dd></div>}
        {tlFrames > 0 && <div><dt>Timelapse</dt><dd>Ready</dd></div>}
      </dl>
      {user && (
        <button className="set-row share-row" role="switch" aria-checked={share} onClick={() => { haptic(); setShare((x) => !x); }}>
          <span>Share with friends<small>{share ? "Your friends can see this workout." : "Only you can see this workout."}</small></span>
          <span className={"switch" + (share ? " on" : "")} aria-hidden="true"><i /></span>
        </button>
      )}
      {unticked > 0 && <p className="muted">{unticked} unticked {unticked === 1 ? "set" : "sets"} won’t be saved.</p>}
    </Sheet>
  );
}
