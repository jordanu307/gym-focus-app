import { meets, reachedBy } from "../lib/goals.js";
import "./goals.css";
import { useCheck } from "../components/CheckIn.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore, updateActive, updateProfile, newExercise, finishActive, startWorkout, discardActive, newId } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { milePace, timedOnly, timedTotals, setDuration, timeParts, timedSetText, exerciseTarget, previousSets, convert, workoutVolume, doneSets, findPRs, PR_LABELS, prValue, fmtClock, fmtDuration, fmtMiles, fmtNum, fmtWeight, workoutMs, workoutPace } from "../lib/stats.js";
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
import { IconCamera, IconCheck, IconDotsV, IconDown, IconFlip, IconNote, IconPlus, IconTimer, IconTrophyFill } from "../components/icons.jsx";

const REST_OPTIONS = [0, 30, 60, 90, 120, 150, 180, 240, 300];
const TYPE_LABEL = { warmup: "W", drop: "D", failure: "F" };
const TYPE_NAME = { normal: "Normal set", warmup: "Warm-up set", drop: "Drop set", failure: "Failure set" };

export default function ActiveWorkout({ hidden, onMinimize, onFinished, replacement, clearReplacement }) {
  const { active: w, workouts, profile, customExercises } = useStore();
  const find = (id) => findExercise(id, customExercises);
  const [picker, setPicker] = useState(null);
  const [setMenu, setSetMenu] = useState(null);   // { exKey, setKey }
  const [exMenu, setExMenu] = useState(null);     // exKey
  const [howTo, setHowTo] = useState(null);       // exercise id
  const [rest, setRest] = useState(null);         // { endsAt, total }
  const [switching, setSwitching] = useState(false);
  const [later, defer] = useState([]);
  const [finishing, setFinishing] = useState(false);
  const [restFor, setRestFor] = useState(null);
  const [manualRest, setManualRest] = useState(false);
  const [settings, setSettings] = useState(false);
  const [dimmed, setDimmed] = useState(false);
  const [toast, setToast] = useState(null);
  const [flash, setFlash] = useState(0);
  const lastDoneRef = useRef(null);

  // Keep the screen on while a workout runs (the phone is often propped up filming).
  useEffect(() => {
    let lock = null;
    const grab = async () => { try { lock = await navigator.wakeLock?.request("screen"); } catch { /* unsupported */ } };
    const onVis = () => document.visibilityState === "visible" && grab();
    grab();
    document.addEventListener("visibilitychange", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); lock?.release?.(); };
  }, []);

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
    const e = find(ex.exId);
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
  const busy = Boolean(replacement || picker || setMenu || exMenu || howTo || finishing || restFor || manualRest || settings);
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
    const kind = find(ex.exId).kind;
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
    if (set.type !== "warmup" && profile.recordAlerts !== false) {
      const updated = { ...ex, sets: ex.sets.map(s => s.key === set.key ? { ...s, ...patch } : s) };
      const before = findPRs({ ...w, exercises: [ex] }, workouts);
      const hit = findPRs({ ...w, exercises: [updated] }, workouts).find(p =>
        !before.some(old => old.kind === p.kind && old.value >= p.value));
      if (hit) setToast({ record: true, title: "Personal record · " + find(ex.exId).name,
        body: PR_LABELS[hit.kind] + " · " + prValue(hit,w.unit) });
    }
    editSet(ex.key, set.key, patch);
    lastDoneRef.current = { exKey: ex.key, setKey: set.key };
    const allDone = ex.sets.every((s) => s.key === set.key || s.done);
    haptic(allDone ? "success" : "tap");
    if (ex.restSec) setRest({ endsAt: Date.now() + ex.restSec * 1000, total: ex.restSec });
  };

  const addSet = (ex) => {
    haptic();
    editEx(ex.key, (e) => {
      const last = e.sets[e.sets.length - 1];
      return { ...e, sets: [...e.sets, { key: newId(), type: "normal", weight: last?.weight ?? null, reps: last?.reps ?? null, seconds: last?.seconds ?? null, done: false }] };
    });
  };

  const addExercises = (ids) => {
    haptic("success");
    updateActive((a) => ({ ...a, exercises: [...a.exercises, ...ids.map((id) => newExercise(id, 3))] }));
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
  const hasTimed = w.exercises.some(ex => find(ex.exId).kind === "time");
  const justTimed = hasTimed && w.exercises.every(ex => find(ex.exId).kind === "time");
  const sets = doneSets(w);
  const muscles = [...new Set(w.exercises.filter((e) => e.sets.some((x) => x.done)).map((e) => find(e.exId).muscle))];

  const finish = async (visibility = "friends") => {
    await tl.stop();
    const saved = finishActive({ title: w.title, visibility });
    haptic("success");
    onFinished(saved.id);
    // Turn the photos into a short video in the background.
    setTimeout(makePendingVideos, 600);
  };

  const discard = async (event, switching = false) => {
    if (!switching && !confirm(`Discard “${w.title}”? All unsaved sets and the recording will be lost.`)) return;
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
          : <div><span>Lifted</span><b>{fmtNum(volume)} {w.unit}</b></div>}
        {timed.miles > 0 && <div><span>Miles</span><b>{fmtMiles(timed.miles)}</b></div>}
        <div><span>Sets</span><b>{sets}</b></div>
        <div className="muscle-dots" aria-label={muscles.length ? `Muscles worked: ${muscles.join(", ")}` : "No sets yet"}>
          {muscles.map((m) => <i key={m} className={"bg-" + m} />)}
        </div>
      </div>

      <div className="active-body">
        <CameraPanel tl={tl} startedAt={w.startedAt} />
        {stale && <div className="stale" role="status"><p><b>Still working out?</b>This one was left open. Time you weren't training won't count.</p>
          <button className="btn accent small" onClick={() => { haptic(); setFinishing(true); }}>Finish it</button></div>}

        {w.exercises.filter(ex => later.includes(ex.key) && ex.sets.some(s => !s.done)).map(ex =>
          <button className="later-row" key={ex.key} onClick={() => {
            defer(keys => keys.filter(k => k !== ex.key));
            updateActive(a => ({ ...a, exercises: [ex, ...a.exercises.filter(x => x.key !== ex.key)] }));
          }}>Waiting · {find(ex.exId).name}<b>Bring to top ↑</b></button>)}
        {w.exercises.map((ex) => (
          <ExerciseCard key={ex.key} ex={ex} e={find(ex.exId)} unit={w.unit} workouts={workouts} startedAt={w.startedAt}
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
            <p className="muted">Add an exercise to start logging sets.</p>
          </div>
        )}
        <button className="btn accent wide" onClick={() => { haptic(); setPicker({}); }}><IconPlus size={20} /> Add exercise</button>
        <div className="two-btns">
          <button className="btn panel" onClick={() => setSettings(true)}>Workout settings</button>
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
              <b>Suggested · {recommendedRest(find(ex.exId)) ? fmtClock(recommendedRest(find(ex.exId)) * 1000) : "off"}</b>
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
            <p className="muted small">Spotter remembers what you pick for this exercise.</p>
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
              {ex.sets.some(s => !s.done) && w.exercises.length > 1 && !later.includes(ex.key) &&
                <li><button onClick={() => {
                  updateActive(a => ({ ...a, exercises: [...a.exercises.filter(x => x.key !== ex.key), ex] }));
                  defer(keys => [...keys, ex.key]);
                  setExMenu(null);
                }}>Equipment busy · Come back later</button></li>}
              <li><button onClick={() => { moveEx(ex.key, -1); setExMenu(null); }}>Move up</button></li>
              <li><button onClick={() => { moveEx(ex.key, 1); setExMenu(null); }}>Move down</button></li>
              <li><button className="danger" onClick={() => { updateActive((a) => ({ ...a, exercises: a.exercises.filter((e) => e.key !== ex.key) })); setExMenu(null); }}>Remove exercise</button></li>
            </ul>
          </Sheet>
        );
      })()}

      {settings && (
        <Sheet title="Workout settings" onClose={() => setSettings(false)}>
          <div className="form">
            <label>Dim during recorded rests after
              <select value={profile.dimSec ?? 10} onChange={(e) => updateProfile({ dimSec: +e.target.value })}>
                {[[0, "Never"], [10, "10 seconds"], [20, "20 seconds"], [30, "30 seconds"], [60, "1 minute"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          </div>
          <p className="muted small">While recording, the screen fades during rest. Tap to wake it, or it brightens five seconds before rest ends.</p>
        </Sheet>
      )}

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
      {!tl.on && (!tl.preview || tl.error) && <p className="cam-msg">{tl.error || (tl.opening ? "Opening camera…" : "Film a timelapse of your workout")}</p>}
      {tl.on && tl.warning && <p className="cam-msg err">{tl.warning}</p>}
      <div className="cam-bottom">
        {tl.preview && tl.facing === "environment" && (tl.lens ?
          <button className="lens" aria-pressed={tl.wide} onClick={tl.zoom}>{tl.wide ? "0.5× · Switch to 1×" : "1× · Switch to 0.5×"}</button> :
          <small>0.5× unavailable in this browser</small>)}
        <div className="cam-controls">
          {tl.on ? <span /> : <button className="cam-hide" onClick={() => { tl.stop(); setOpen(false); }} aria-label="Hide camera">Hide</button>}
          {!tl.preview && !tl.on ? <button className="lens" disabled={tl.opening} onClick={() => tl.view()}>Preview camera</button> :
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

function TimedFields({ set, previous, index, change }) {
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
    <td><DecimalField distance value={set.miles} aria-label={`Set ${index} miles`}
      placeholder="—" change={miles => change({ miles })} />
      {pace && <small className="interval-pace">{pace}/mi</small>}
    </td>
  </>;
}

function ExerciseCard({ ex, e, unit, workouts, startedAt, onSet, onToggle, onSetMenu, onAddSet, onMenu, onRest, onHow, onNotes }) {
  const goals = useStore((s) => s.goals);
  const [noteOpen, setNoteOpen] = useState(!!ex.notes);
  const profile = useStore(s => s.profile);
  const { check } = useCheck();
  const easy = check.sleep === "less" || check.pulse === "higher";
  const target = useMemo(() => profile.coach && !check.pain
    ? exerciseTarget(e, workouts, { ...profile, unit }, startedAt, easy) : null,
    [profile, workouts, e, unit, startedAt, easy, check.pain]);
  const prev = useMemo(() => previousSets(workouts, ex.exId, startedAt), [workouts, ex.exId, startedAt]);
  const prevFor = (i) => {
    const p = prev?.sets[i];
    if (!p) return null;
    return { ...p, weight: p.weight != null ? convert(p.weight, prev.unit, unit) : null };
  };
  const prevText = (p) => {
    if (!p) return "–";
    if (e.kind === "weight") return `${fmtWeight(p.weight || 0)} × ${p.reps}`;
    if (e.kind === "reps") return `× ${p.reps}`;
    return <>{fmtClock((p.seconds || 0) * 1000)}{p.miles > 0 && <small>{p.miles} mi</small>}</>;
  };
  // Your open goal on this lift, and whether a set you just ticked reaches it.
  const goal = goals.find((g) => g.exId === e.id && !reachedBy(g, workouts));
  const hit = goal && ex.sets.some((s) => meets(s, unit, goal));
  let n = 0;
  const num = (v) => (v === "" ? null : Number.isFinite(+v) ? +v : null);

  return (
    <article className="ex-card">
      <header>
        <button onClick={onHow} aria-label={`How to do ${fullName(e)}`}><Thumb e={e} size={46} /></button>
        <button className="ex-name" onClick={onHow}><h3>{fullName(e)}</h3><span>{e.target || "How to"}</span></button>
        <button className="round-btn sm ghost" onClick={onMenu} aria-label={`Options for ${fullName(e)}`}><IconDotsV size={20} /></button>
      </header>
      <div className="ex-chips">
        <button className={"chip" + (ex.restSec ? " on" : "")} onClick={onRest}><IconTimer size={17} /> Rest {ex.restSec ? fmtClock(ex.restSec * 1000) : "off"}</button>
        <button className={"chip" + (noteOpen ? " on" : "")} onClick={() => setNoteOpen((o) => !o)}><IconNote size={17} /> Note</button>
      </div>
      {goal && <div className={"live-goal" + (hit ? " hit" : "")} role={hit ? "status" : undefined}>{hit ? <><b>Goal reached</b>{fmtWeight(goal.weight)} {goal.unit} × {goal.reps}. Finish the workout to save it.</> : <><b>Goal</b>{fmtWeight(goal.weight)} {goal.unit} × {goal.reps}</>}</div>}
      {target && <div className="lift-target"><b>Target · {target.text}</b>{target.why}</div>}
      {noteOpen && <input className="ex-notes" value={ex.notes} onChange={(x) => onNotes(x.target.value)} placeholder="Seat height, grip, how it felt…" aria-label="Exercise note" autoFocus={!ex.notes} />}
      <table className={"sets k-" + e.kind}>
        <thead>
          <tr>
            <th>Set</th><th className="prev">Last time</th>
            {e.kind === "weight" && <th>{unit}</th>}
            {e.kind !== "time" && <th>Reps</th>}
            {e.kind === "time" && <><th aria-label="Minutes">Min</th><th aria-label="Seconds">Sec</th><th>Miles</th></>}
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
                {e.kind === "time" && <TimedFields set={s} previous={p} index={i + 1} change={patch => onSet(s, patch)} />}
                <td><button className={"check" + (s.done ? " on" : "")} onClick={() => onToggle(ex, s, p)} aria-label={s.done ? `Undo set ${i + 1}` : `Complete set ${i + 1}`} aria-pressed={s.done}><IconCheck size={18} /></button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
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
  const preview = useMemo(() => ({
    ...w, endedAt: Date.now(),
    plannedSets: w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.type !== "warmup").length, 0),
    exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length),
  }), [w]);
  if (!sets) {
    return (
      <Sheet title="No sets yet" onClose={onClose}
        foot={<div className="two-btns"><button className="btn panel danger" onClick={onDiscard}>Discard</button><button className="btn accent" onClick={onClose}>Keep going</button></div>}>
        <p className="muted">Tick off at least one set to save this workout, or discard it.</p>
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
        {workoutVolume(preview) > 0 && <div><dt>Lifted</dt><dd>{fmtNum(workoutVolume(preview))} {w.unit}</dd></div>}
        {tlFrames > 0 && <div><dt>Timelapse</dt><dd>Ready</dd></div>}
      </dl>
      {user && (
        <button className="set-row share-row" role="switch" aria-checked={share} onClick={() => { haptic(); setShare((x) => !x); }}>
          <span>Share with friends<small>{share ? "Your friends can see this workout." : "Only you can see this workout."}</small></span>
          <span className={"switch" + (share ? " on" : "")} aria-hidden="true"><i /></span>
        </button>
      )}
      <p className="muted small">Only the sets you ticked are saved.</p>
    </Sheet>
  );
}
