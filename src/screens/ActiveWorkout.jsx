import { ask } from "../components/Ask.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore, updateActive, updateProfile, newExercise, finishActive, startWorkout, discardActive, newId } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { metricsOf, parseMetrics, timedOnly, timedTotals, timedSetText, previousSets, convert, workoutVolume, doneSets, findPRs, PR_LABELS, prValue, fmtClock, fmtDuration, fmtMiles, fmtNum, fmtWeight, lastTap, leftOpen, workoutMs, workoutPace } from "../lib/stats.js";
import Art from "../components/Art.jsx";
import { WarmUpFirst, WarmUpPlayer, warmUpMinutes } from "../components/WarmUp.jsx";
import PlateSheet from "../components/PlateSheet.jsx";
import WorkoutSettings from "./WorkoutSettings.jsx";
import { warmUpForExercises } from "../data/warmups.js";
import { afterSet, linkSuperset } from "../lib/superset.js";
import { warmUpSets } from "../lib/plates.js";
import { impossible, maxReps, maxVolume, maxWeight } from "../lib/limits.js";
import { useHeart, takeHeart } from "../lib/heart.js";
import RecordStar from "../components/RecordStar.jsx";
import { autoRest, recommendedRest, restAfter } from "../lib/rest.js";
import { dimAfter, shouldDim } from "../lib/dim.js";
import { nudge } from "../lib/nudge.js";
import { isMain, lighter, setType } from "../lib/settypes.js";
import Nudge from "../components/Nudge.jsx";
import { useTimelapse } from "../lib/timelapse.js";
import { useLast } from "../lib/useLast.js";
import { carryOn, changeType, onNow, setLabel, weightStart, weightStep } from "../lib/quicklog.js";
import Film, { Dimmed, FilmSettings, GetReady, Go, INSTALLED } from "./Film.jsx";
import DecimalField from "../components/DecimalField.jsx";
import TimedFields from "../components/TimedFields.jsx";
import SetType, { TYPE_LABEL, TYPE_NAME } from "../components/SetType.jsx";
import { useCheck } from "../components/CheckIn.jsx";
import { closePad } from "../components/NumberPad.jsx";
import { deleteTimelapse } from "../lib/frames.js";
import { makePendingVideos } from "../lib/videos.js";
import { useAccount } from "../lib/account.js";
import { haptic, chime } from "../lib/haptics.js";
import { IN_APP, ask as askPhone, keepAwake } from "../lib/native.js";
import { useNow } from "../lib/time.js";
import ExercisePicker from "../components/ExercisePicker.jsx";
import Sheet from "../components/Sheet.jsx";
import SwapSheet from "../components/SwapSheet.jsx";
import OrderSheet, { useReorder } from "../components/Reorder.jsx";
import { swapExercise } from "../lib/swap.js";
import { moveTo } from "../lib/order.js";
import { groupOf } from "../data/groups.js";
import Thumb from "../components/Thumb.jsx";
import { HowToSheet } from "../components/HowTo.jsx";
import { IconCamera, IconCheck, IconDotsV, IconDown, IconGrip, IconSwap, IconPlus, IconTimer, IconTrophyFill } from "../components/icons.jsx";

// Plain words for effort: RPE 8 means you had two reps left.
const TOUCH = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
const EFFORT = [[10, "Nothing left"], [9.5, "Maybe one more"], [9, "1 rep left"], [8.5, "1 or 2 left"], [8, "2 reps left"], [7.5, "2 or 3 left"], [7, "3 reps left"], [6, "4 or more left"]];
const REST_OPTIONS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 300];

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
  const [swapping, swap] = useState(null);        // exKey
  const [ordering, order] = useState(false);
  const [warming, warm] = useState(false);
  const [planned] = useState(w.exercises.length > 0 && !w.timed); // started from a routine, so the warm-up comes first
  const heart = useHeart(), { check } = useCheck();
  const adult = parseMetrics(metricsOf(profile)).age >= 18;
  const [manualRest, setManualRest] = useState(false);
  const [settings, setSettings] = useState(false);
  const [dimmed, setDimmed] = useState(false);
  const [toast, setToast] = useState(null);
  const [flash, setFlash] = useState(null);       // rest just ended: { at, go }, where go is the full-screen "Go"
  const goRef = useRef(false);
  const touched = useRef(Date.now());             // the last time you did anything, for dimming
  const [lastDone, setLastDone] = useState(null); // { exKey, setKey, next }: the set you ticked and where to go after it
  const [film, setFilm] = useState(false);        // the full-screen camera is open
  const [log, setLog] = useState(false);          // its log panel is open
  const [picked, pick] = useState(null);          // an exercise chosen with the arrows in that panel
  const [timing, setTiming] = useState(null);     // { exKey, since }: timing a set from the camera
  const [filmSettings, setFilmSettings] = useState(false);
  const [tip, setTip] = useState(null);           // the small tip after a set that went wrong: { exKey, setKey, ...nudge }
  const tipped = useRef([]);                      // exercises that already had one

  // Keep the screen on while a workout runs (the phone is often propped up filming).
  const awake = profile.keepAwake !== false;
  useEffect(() => (awake ? keepAwake() : undefined), [awake]);

  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 3500); return () => clearTimeout(id); }, [toast]);

  useEffect(() => { if (!flash) return; const id = setTimeout(() => setFlash(null), 1400); return () => clearTimeout(id); }, [flash]);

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
      setFlash({ at: Date.now(), go: goRef.current });
      setRest(null);
      touched.current = Date.now();
      if (!goRef.current) setToast({ title: "Rest is over", body: "Time for your next set." });
    }, Math.max(0, left));
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [rest, profile.restAlerts]);

  // iPhone app: if the phone is locked or you're in another app, a notification says rest is over.
  useEffect(() => {
    if (!IN_APP || !profile.restAlerts) return;
    const ex = rest && onNow(w.exercises, lastDone?.next || lastDone?.exKey), at = ex?.sets.findIndex((s) => !s.done);
    askPhone("rest", rest ? { at: rest.endsAt, ...(ex ? { next: `${find(ex.exId).name}, ${setLabel(ex.sets, at).toLowerCase()}` } : {}) } : {});
  }, [rest, profile.restAlerts]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { askPhone("rest"); }, []);

  // ---------- Timelapse ----------
  const wRef = useRef(w);
  wRef.current = w;
  const stamp = () => {
    const a = wRef.current;
    if (!a) return null;
    const clock = fmtClock(Date.now() - a.startedAt);
    const last = lastDone && a.exercises.find((e) => e.key === lastDone.exKey);
    const ex = last || a.exercises.find((e) => e.sets.some((s) => !s.done)) || a.exercises[a.exercises.length - 1];
    if (!ex) return { title: a.title, clock };
    const e = info(ex);
    const done = ex.sets.filter((s) => s.done);
    const s = done[done.length - 1];
    const what = s ? (e.kind === "weight" ? `${fmtWeight(s.weight || 0)} ${a.unit} × ${s.reps}` : e.kind === "reps" ? `${s.reps} reps` : timedSetText(s)) : "";
    return { title: fullName(e), detail: `${setLabel(ex.sets, s ? ex.sets.indexOf(s) : 0)}${what ? `, ${what}` : ""}`, clock };
  };
  const tl = useTimelapse({
    workoutId: w.id,
    stamp,
    initial: w.timelapse,
    onSaved: (t) => updateActive((a) => a.id === w.id ? { ...a, timelapse: t } : a),
  });

  useEffect(() => { if (hidden) closePad(); }, [hidden]);
  useEffect(() => { if (hidden && !tl.on) { tl.stop(); setFilm(false); } }, [hidden, tl.on, tl.stop]);
  const openFilm = () => {
    haptic(); setLog(false); setFilm(true); if (!tl.on) tl.view();
    // Hide the browser's own bars on phones that allow it. iPhones only do that for apps on the Home Screen.
    if (!INSTALLED && matchMedia("(pointer: coarse)").matches) document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.catch(() => {});
  };
  useEffect(() => { if (!(film && !hidden) && document.fullscreenElement) document.exitFullscreen().catch(() => {}); }, [film, hidden]);
  useEffect(() => () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }, []);
  const closeFilm = () => { setFilm(false); setLog(false); if (!tl.on) tl.stop(); };
  useEffect(() => { if (!log) pick(null); }, [log]);

  // ---------- Dimming ----------
  // The screen goes dark when you haven't touched it for a while, filming or not (rules in lib/dim.js). The camera keeps
  // running underneath. A tap on the dimmed screen never presses a button behind it.
  const menu = Boolean(picker || setMenu || exMenu || finishing || restFor || manualRest || settings || plates || effort || linking || swapping || ordering || filmSettings);
  const warmUp = profile.warmUp === false || w.warmedUp || doneSets(w) ? [] : warmUpForExercises(w.exercises, find);
  const warmFirst = planned && warmUp.length > 0 && !warming && !hidden;
  const busy = menu || Boolean(replacement || howTo || warming || warmFirst);
  // Not while you follow the warm-up. With the workout put away, only if it's still filming. A computer only dims to film.
  const canDim = !warming && !warmFirst && !replacement && (tl.on || (!hidden && TOUCH));
  const after = dimAfter(profile, { menu: menu || hidden, reading: !!howTo });
  useEffect(() => {
    const mark = () => { touched.current = Date.now(); };
    const events = ["pointerdown", "pointermove", "pointerup", "keydown", "input", "wheel", "scroll", "visibilitychange"];
    events.forEach((ev) => document.addEventListener(ev, mark, { capture: true, passive: true }));
    return () => events.forEach((ev) => document.removeEventListener(ev, mark, true));
  }, []);
  useEffect(() => {
    if (!canDim) { setDimmed(false); touched.current = Date.now(); return; }
    if (dimmed) return;
    const id = setInterval(() => {
      if (document.hidden || !shouldDim({ now: Date.now(), touched: touched.current, after, restEnds: rest?.endsAt })) return;
      closePad(); document.activeElement?.matches("input, textarea") && document.activeElement.blur();
      setLog(false); setDimmed(true);
    }, 500);
    return () => clearInterval(id);
  }, [canDim, after, dimmed, rest]);
  const wake = () => { haptic(); touched.current = Date.now(); setDimmed(false); if (film && !hidden && !rest && !busy) setLog(true); };

  // ---------- Editing ----------
  const editEx = (exKey, fn) => updateActive((a) => ({ ...a, exercises: a.exercises.map((e) => (e.key === exKey ? fn(e) : e)) }));
  // Typing past what anyone has ever done: say what the most is.
  const tooBig = (what) => setToast({ title: "Check that number", body: what });
  const editSet = (exKey, setKey, patch, hint) => {
    const x = w.exercises.find((e) => e.key === exKey), s = x?.sets.find((e) => e.key === setKey), next = { ...s, ...patch };
    if (next.done && info(x).kind !== "time" && impossible(info(x), next, w.unit)) return tooBig(`${fmtWeight(next.weight || 0)} ${w.unit} × ${next.reps} is past every record.`);
    return saveSet(exKey, setKey, patch, hint);
  };
  // What you type fills the sets after it. hint: these numbers came from last time, so leave the other sets' hints alone.
  const saveSet = (exKey, setKey, patch, hint = false) => editEx(exKey, (e) => ({ ...e, sets: hint ? e.sets.map((s) => (s.key === setKey ? { ...s, ...patch } : s)) : carryOn(e.sets, setKey, patch, w.unit) }));
  const pickType = (exKey, setKey, type) => editEx(exKey, (e) => {
    if (setKey) return { ...e, sets: changeType(e.sets, setKey, type, w.unit) };
    const last = e.sets.findLast((s) => isMain(s.type)) || e.sets.at(-1), key = newId(); // every set is done: add one of this kind
    return { ...e, sets: changeType([...e.sets, { key, type: "normal", weight: last?.weight ?? null, reps: null, seconds: null, done: false }], key, type, w.unit) };
  });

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
    const weight = patch.weight ?? set.weight ?? 0;
    if (kind !== "time" && impossible(info(ex), { weight, reps }, w.unit)) { tooBig(weight > 0 ? `${fmtWeight(weight)} ${w.unit} × ${reps} is past every record.` : `The most you can log is ${maxReps(info(ex))} reps.`); return; }
    if (kind === "weight" && set.type !== "warmup" && workoutVolume(w) + weight * reps > maxVolume(w.unit)) { tooBig(`The most for one workout is ${fmtNum(maxVolume(w.unit))} ${w.unit}.`); return; }
    if (set.type !== "warmup" && profile.livePr !== false) {
      const updated = { ...ex, sets: ex.sets.map(s => s.key === set.key ? { ...s, ...patch } : s) };
      const before = findPRs({ ...w, exercises: [ex] }, workouts);
      const hit = findPRs({ ...w, exercises: [updated] }, workouts).find(p =>
        !before.some(old => old.kind === p.kind && old.value >= p.value));
      if (hit) setToast({ record: true, title: "New record: " + find(ex.exId).name,
        body: PR_LABELS[hit.kind] + ", " + prValue(hit,w.unit) });
    }
    // Only tapping the check repeats last time, set by set. If you typed anything, the sets after it copy this one.
    editSet(ex.key, set.key, patch, set.weight == null && set.reps == null && set.seconds == null);
    const allDone = ex.sets.every((s) => s.key === set.key || s.done);
    haptic(allDone ? "success" : "tap");
    // In a superset you go straight to the next exercise and rest after the last one.
    const did = { ...set, ...patch }, now = w.exercises.map((x) => (x.key === ex.key ? { ...x, sets: x.sets.map((s) => (s.key === set.key ? did : s)) } : x)), mine = now.find((x) => x.key === ex.key);
    const { rest: resting, next } = afterSet(now, ex), sec = resting ? restAfter({ exercises: now, ex: mine, set: did, profile, find }) : 0;
    setRest(sec ? { endsAt: Date.now() + sec * 1000, total: sec } : null);
    const up = mine.sets.slice(mine.sets.findIndex((s) => s.key === set.key) + 1).find((s) => !s.done);
    if (up?.type === "drop" && !ex.superset) setToast({ title: "Drop set, no rest", body: up.weight > 0 ? `Go again with ${fmtWeight(up.weight)} ${w.unit}.` : "Lower the weight and go again." });
    // Something went clearly wrong: one small tip, once per exercise and at most three in a workout.
    const wrong = profile.nudges !== false && !check.pain && tipped.current.length < 3 && !tipped.current.includes(ex.key)
      && nudge({ ex: mine, e: info(ex), set: did, last: prev, unit: w.unit, rest: autoRest(ex.exId, profile) ? recommendedRest(find(ex.exId)) : ex.restSec, adult });
    if (wrong) tipped.current.push(ex.key);
    setTip(wrong ? { ...wrong, exKey: ex.key, setKey: set.key } : null);
    setLastDone({ exKey: ex.key, setKey: set.key, next });
    if (next && !film && profile.supersetScroll !== false) requestAnimationFrame(() => document.getElementById("ex-" + next)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    return true;
  };

  const useTip = () => {
    haptic("success");
    if (tip.kind === "rest") setRest((r) => (r ? { ...r, endsAt: r.endsAt + 30000, total: r.total + 30 } : { endsAt: Date.now() + 30000, total: 30 }));
    else editEx(tip.exKey, (x) => {
      const at = x.sets.findIndex((s) => s.key === tip.setKey);
      return { ...x, sets: x.sets.map((s, i) => (i <= at || s.done || s.type === "warmup" ? s : tip.kind === "reps" ? { ...s, reps: tip.reps } : setType(s.type).share ? { ...s, weight: lighter(tip.weight, s.type, w.unit) } : { ...s, weight: tip.weight })) };
    });
    setTip(null);
  };

  // From the camera, the numbers on the panel are the numbers saved.
  const filmLog = (ex, set, shown) => {
    if (info(ex).kind === "time" && set.weight == null && shown.weight != null) editSet(ex.key, set.key, { weight: shown.weight });
    return toggleDone(ex, set, shown);
  };
  const undone = lastDone?.setKey && w.exercises.find((x) => x.key === lastDone.exKey)?.sets.find((x) => x.key === lastDone.setKey && x.done);
  const undoLast = () => {
    haptic();
    editSet(lastDone.exKey, lastDone.setKey, { done: false, doneAt: null });
    setRest(null); setLastDone({ exKey: lastDone.exKey }); pick(null);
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
      const last = e.sets.findLast((s) => isMain(s.type)) || e.sets.at(-1); // not the lighter weight of a drop set
      return { ...e, sets: [...e.sets, { key: newId(), type: "normal", weight: last?.weight ?? null, reps: last?.reps ?? null, seconds: last?.seconds ?? null, done: false }] };
    });
  };

  const addExercises = (ids) => {
    if (picker?.swap) return swapFor(picker.swap, ids[0]);
    haptic("success");
    const mate = picker?.superset; // picked to go back to back with this one
    updateActive((a) => {
      const add = ids.map((id) => newExercise(id, 3, undefined, a.timed && find(id).kind !== "time")), at = a.exercises.findIndex((x) => x.key === mate);
      if (at < 0) return { ...a, exercises: [...a.exercises, ...add] };
      const ex = a.exercises[at], mates = a.exercises.filter((x) => x.key !== mate && ex.superset && x.superset === ex.superset).map((x) => x.key);
      const list = [...a.exercises.slice(0, at + 1), ...add, ...a.exercises.slice(at + 1)];
      return { ...a, exercises: linkSuperset(list, mate, [...mates, ...add.map((x) => x.key)]) };
    });
    setPicker(null);
  };

  const moveEx = (from, to) => updateActive((a) => ({ ...a, exercises: moveTo(a.exercises, from, to) }));
  const drag = useReorder(w.exercises.length, moveEx), movable = w.exercises.length > 1;
  const swapFor = (exKey, id) => {
    haptic("success"); swap(null); setPicker(null); setTip(null);
    updateActive((a) => ({ ...a, exercises: swapExercise(a.exercises, exKey, (n) => newExercise(id, n, undefined, a.timed && find(id).kind !== "time")) }));
    setToast({ title: "Swapped", body: `Now it’s ${fullName(find(id))}.`, done: true });
  };

  // The rest coming after the next set, if it goes as planned, so the button and the timer say the same.
  const nextRest = (ex) => {
    const set = ex.sets.find((s) => !s.done) || ex.sets.at(-1);
    if (!set) return autoRest(ex.exId, profile) ? recommendedRest(find(ex.exId)) : ex.restSec;
    const mine = { ...ex, sets: ex.sets.map((s) => (s.key === set.key ? { ...s, done: true } : s)) };
    return restAfter({ exercises: w.exercises.map((x) => (x.key === ex.key ? mine : x)), ex: mine, set, profile, find });
  };

  const volume = workoutVolume(w), timed = timedTotals(w);
  // Left open for hours: say so instead of showing a clock that has run for days.
  const stale = leftOpen(w);
  const hasTimed = w.exercises.some(ex => info(ex).kind === "time");
  const justTimed = hasTimed && w.exercises.every(ex => info(ex).kind === "time");
  const sets = doneSets(w);

  const finish = async (visibility = "friends", shareVideo = false) => {
    await tl.stop();
    const saved = finishActive({ title: w.title, visibility, shareVideo, heart: heart.status === "on" ? takeHeart() : null });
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

  // Started something else while this one is open? With nothing logged or filmed there's nothing to lose, so just do it.
  const inUse = sets > 0 || tl.frames > 0 || tl.on;
  const replaceIt = () => { setSwitching(true); discard(null, true); };
  useEffect(() => { if (replacement && !inUse) replaceIt(); }, [replacement]); // eslint-disable-line react-hooks/exhaustive-deps

  // The exercise you're on, for the camera page and the dimmed screen.
  const nowEx = onNow(w.exercises, lastDone?.next || lastDone?.exKey);
  const filmEx = (picked && w.exercises.find((x) => x.key === picked)) || nowEx;
  const current = nowEx && { name: fullName(find(nowEx.exId)), set: setLabel(nowEx.sets, nowEx.sets.findIndex((x) => !x.done)) };
  const filming = film && !hidden;
  const history = { workouts, routineId: profile.prevFrom === "routine" ? w.routineId : null };
  goRef.current = !!(filming && !log && !busy && nowEx && profile.restFlash !== false);
  const changeRest = (d) => { haptic(); setRest((x) => (x ? { ...x, endsAt: x.endsAt + d * 1000, total: Math.max(1, x.total + d) } : x)); };
  const skipRest = () => { haptic(); setRest(null); };

  const warmed = () => { warm(false); updateActive((a) => ({ ...a, warmedUp: true })); };

  return (
    <section className={"active" + (hidden ? " minimized" : "")} aria-hidden={hidden}>
      <header className="active-top" inert={filming}>
        <button className="round-btn" onClick={onMinimize} aria-label="Minimize workout"><IconDown size={22} /></button>
        <input className="title-input" value={w.title} onChange={(e) => updateActive((a) => ({ ...a, title: e.target.value }))} aria-label="Workout name" />
        <button className="round-btn" onClick={() => setManualRest(true)} aria-label="Start a rest timer"><IconTimer size={22} /></button>
        <button className={"btn small " + (sets ? "accent" : "panel")} onClick={() => { haptic(); setFinishing(true); }}>Finish</button>
      </header>

      <div className="active-stats" inert={filming}>
        <div><span>Time</span><b className="accent-text">{stale ? fmtDuration(workoutMs({ ...w, endedAt: lastTap(w) })) : <Clock since={w.startedAt} />}</b></div>
        {justTimed ? <div><span>Logged</span><b>{fmtClock(timed.seconds * 1000)}</b></div>
          : <div><span>Volume</span><b>{fmtNum(volume)} {w.unit}</b></div>}
        {timed.miles > 0 && <div><span>Miles</span><b>{fmtMiles(timed.miles)}</b></div>}
        <div><span>Sets</span><b>{sets}</b></div>
        {heart.status === "on" && <div><span>Heart</span><b className="bpm">{heart.bpm ?? "–"}</b></div>}
      </div>

      <div className="active-body" inert={filming}>
        <button className={"cam-row" + (tl.on ? " on" : "")} onClick={openFilm}>
          {tl.on ? <><i aria-hidden="true" /><span>Filming</span><em>Back to camera</em></> : <><IconCamera size={24} /><span>{tl.frames ? "Keep filming" : "Film a timelapse"}</span></>}
        </button>
        {stale && <div className="stale" role="status"><p><b>Still working out?</b></p>
          <button className="btn accent small" onClick={() => { haptic(); setFinishing(true); }}>Finish it</button></div>}

        {/* A workout you put together as you go only offers it. */}
        {warmUp.length > 0 && !planned && <section className="warm-card">
          <Art name="flame" color="orange" size={44} />
          <div><b>Warm-up</b><span>{warmUpMinutes(warmUp)}</span></div>
          <button className="text-btn" onClick={() => { haptic(); warmed(); }}>Skip</button>
          <button className="btn panel small" onClick={() => { haptic(); warm(true); }}>Start</button>
        </section>}

        {w.exercises.filter(ex => later.includes(ex.key) && ex.sets.some(s => !s.done)).map(ex =>
          <button className="later-row" key={ex.key} onClick={() => {
            defer(keys => keys.filter(k => k !== ex.key));
            updateActive(a => ({ ...a, exercises: [ex, ...a.exercises.filter(x => x.key !== ex.key)] }));
          }}>{find(ex.exId).name}<b>Do now</b></button>)}
        <div className={"ex-list" + (drag.held === null ? "" : " folded")} ref={drag.list}>{w.exercises.map((ex, i) => (
          <ExerciseCard key={ex.key} row={drag.row(i)} hold={movable ? drag.hold(i) : null} grip={movable ? drag.handle(i, fullName(find(ex.exId))) : null} ex={ex} e={info(ex)} unit={w.unit} workouts={workouts} startedAt={w.startedAt} routineId={profile.prevFrom === "routine" ? w.routineId : null}
            onPlates={(set, weight) => showPlates({ exKey: ex.key, setKey: set?.key, weight })} onEffort={(set) => setEffort({ exKey: ex.key, setKey: set.key })}
            onSet={(set, patch) => editSet(ex.key, set.key, patch)} onOver={tooBig}
            onToggle={toggleDone}
            onSetMenu={(set) => setSetMenu({ exKey: ex.key, setKey: set?.key })}
            onAddSet={() => addSet(ex)} onSuperset={() => setLinking(ex.key)} restNext={nextRest(ex)}
            onMenu={() => setExMenu(ex.key)}
            onRest={() => setRestFor(ex.key)}
            onHow={() => setHowTo(ex.exId)}
            onNotes={(notes) => editEx(ex.key, (e) => ({ ...e, notes }))} onSwap={() => { haptic(); swap(ex.key); }}
          />
        ))}</div>
        <button className={"btn wide " + (w.exercises.length ? "panel" : "accent")} onClick={() => { haptic(); setPicker({}); }}><IconPlus size={20} /> Add exercise</button>
        {w.exercises.length > 1 && <button className="btn panel wide" onClick={() => { haptic(); order(true); }}><IconGrip size={20} /> Change order</button>}
        <div className="two-btns">
          <button className="btn panel" onClick={() => setSettings(true)}>Settings</button>
          <button className="btn panel danger" onClick={discard}>Discard</button>
        </div>
      </div>

      {rest && !filming && <RestBar rest={rest} onChange={changeRest} onSkip={skipRest} />}
      <Film tl={tl} open={filming} dimmed={dimmed && canDim} w={w} ex={filmEx} info={info} history={history}
        rest={rest} timing={timing} log={log} setLog={setLog} onPick={pick} onSet={(set, patch) => editSet(filmEx.key, set.key, patch)} onOver={tooBig} onLog={filmLog}
        onAddSet={() => addSet(filmEx)} onTime={setTiming} onUndo={undone ? undoLast : null} onRest={changeRest} onSkipRest={skipRest} onStartRest={() => setManualRest(true)}
        onType={(exKey, setKey) => setSetMenu({ exKey, setKey })} onList={() => setFilm(false)} onClose={closeFilm} onFinish={() => { haptic(); setFinishing(true); }} onAddExercise={() => { haptic(); setPicker({}); }} onSettings={() => setFilmSettings(true)} onHow={(id) => { haptic(); setHowTo(id); }} />
      {rest && nowEx && !hidden && profile.restFlash !== false && <GetReady rest={rest} w={w} ex={nowEx} info={info} history={history} full={goRef.current} />}

      {toast?.record && !replacement && !dimmed && !hidden &&
        <RecordStar key={toast.title + toast.body} title="Personal record" detail={toast.body} />}
      {toast && !replacement && !dimmed && !hidden && <div className="toast" role="status">{toast.record ? <IconTrophyFill size={24} className="record-hit" /> : toast.done ? <IconCheck size={22} /> : <IconTimer size={22} />}<div><b>{toast.title}</b><small>{toast.body}</small></div></div>}
      {flash && !hidden && (flash.go ? <Go key={flash.at} /> : <div className="flash" key={flash.at} aria-hidden="true" />)}
      {dimmed && canDim && <Dimmed film={filming} on={tl.on} w={w} rest={rest} timing={timing} current={current} onWake={wake} />}
      {tip && !dimmed && !hidden && !busy && !toast && <Nudge tip={tip} film={filming} onUse={useTip} onClose={() => setTip(null)} />}

      {picker && <ExercisePicker {...(picker.swap ? { single: true, title: "Swap for", muscle: groupOf(find(w.exercises.find((x) => x.key === picker.swap)?.exId)) } : {})} onClose={() => setPicker(null)} onPick={addExercises} />}
      {swapping && w.exercises.some((x) => x.key === swapping) && <SwapSheet ex={w.exercises.find((x) => x.key === swapping)} find={find} taken={w.exercises.map((x) => x.exId)}
        onPick={(id) => swapFor(swapping, id)} onMore={() => { haptic(); setPicker({ swap: swapping }); swap(null); }} onClose={() => swap(null)} />}
      {ordering && <OrderSheet items={w.exercises.map((x) => { const did = x.sets.filter((s) => s.done).length; return { key: x.key, e: find(x.exId), name: fullName(find(x.exId)), note: did ? did === x.sets.length ? "Done" : `${did} of ${x.sets.length} sets done` : "" }; })} onMove={moveEx} onClose={() => order(false)} />}
      {howTo && <HowToSheet e={find(howTo)} onClose={() => setHowTo(null)} />}

      {setMenu && (() => {
        const ex = w.exercises.find((e) => e.key === setMenu.exKey);
        const set = ex?.sets.find((s) => s.key === setMenu.setKey);
        if (!ex || (!set && setMenu.setKey)) return null;
        if (!set) return <SetType title="Add a set" onPick={(type) => pickType(ex.key, null, type)} onClose={() => setSetMenu(null)} onSuperset={() => setLinking(ex.key)} />;
        return (
          <SetType title={setLabel(ex.sets, ex.sets.indexOf(set)).replace(/ of \d+$/, "")} type={set.type} onPick={(type) => pickType(ex.key, set.key, type)} onClose={() => setSetMenu(null)} onSuperset={() => setLinking(ex.key)}
            onRemove={() => editEx(ex.key, (e) => ({ ...e, sets: e.sets.filter((x) => x.key !== set.key) }))} />
        );
      })()}

      {restFor && (() => {
        const ex = w.exercises.find((e) => e.key === restFor);
        if (!ex) return null;
        return (
          <Sheet title="Rest timer" onClose={() => setRestFor(null)}>
            <div className="suggest">
              <b>Suggested: {recommendedRest(find(ex.exId)) ? fmtClock(recommendedRest(find(ex.exId)) * 1000) : "off"}</b>
              {recommendedRest(find(ex.exId)) >= 75 && <span>A little more after hard sets and late in your workout.</span>}
            </div>
            <ul className="menu cols">
              {[...new Set([...REST_OPTIONS, recommendedRest(find(ex.exId))])].sort((a, b) => a - b).map((sec) => (
                <li key={sec}><button className={(sec === (autoRest(ex.exId, profile) ? recommendedRest(find(ex.exId)) : ex.restSec) ? "on" : "") + (sec === recommendedRest(find(ex.exId)) ? " rec" : "")} onClick={() => {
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
              <li><button onClick={() => { setExMenu(null); swap(ex.key); }}>Swap exercise</button></li>
              {w.exercises.length > 1 && <li><button onClick={() => { setExMenu(null); order(true); }}>Change order</button></li>}
              <li><button onClick={() => { setExMenu(null); setRestFor(ex.key); }}>Rest timer<span className="muted">{nextRest(ex) ? fmtClock(nextRest(ex) * 1000) : "Off"}</span></button></li>
              <li><button onClick={() => { setExMenu(null); setLinking(ex.key); }}>Superset{ex.superset && <span className="muted">{ex.superset}</span>}</button></li>
              {find(ex.exId).kind === "weight" && !ex.timed && !ex.sets.some((s) => s.done || s.type === "warmup") && previousSets(workouts, ex.exId, w.startedAt, false) &&
                <li><button onClick={() => { haptic("success"); editEx(ex.key, withWarmUps); setExMenu(null); }}>Add warm-up sets</button></li>}
              {ex.sets.some(s => !s.done) && w.exercises.length > 1 && !later.includes(ex.key) &&
                <li><button onClick={() => {
                  updateActive(a => ({ ...a, exercises: [...a.exercises.filter(x => x.key !== ex.key), ex] }));
                  defer(keys => [...keys, ex.key]);
                  setExMenu(null);
                }}>Do this later</button></li>}
              {find(ex.exId).kind !== "time" && !ex.sets.some((s) => s.done) && <li><button onClick={() => { haptic(); editEx(ex.key, (x) => ({ ...x, timed: !x.timed })); setExMenu(null); }}>{ex.timed ? "Log reps" : "Log time instead of reps"}</button></li>}
              <li><button className="danger" onClick={() => { updateActive((a) => ({ ...a, exercises: a.exercises.filter((e) => e.key !== ex.key) })); setExMenu(null); }}>Remove exercise</button></li>
            </ul>
          </Sheet>
        );
      })()}

      {filmSettings && <FilmSettings videoRef={tl.videoRef} onClose={() => setFilmSettings(false)} onMore={() => { setFilmSettings(false); setSettings(true); }} />}
      {settings && <WorkoutSettings onBack={() => setSettings(false)} />}
      {warmFirst && <WarmUpFirst ids={warmUp} onStart={() => warm(true)} onSkip={warmed} onBack={onMinimize} />}
      {warming && !hidden && <WarmUpPlayer ids={warmUp} onClose={() => warm(false)} onDone={() => { warmed(); setToast({ title: "You’re warm", body: "Time for your first set." }); }} />}
      {plates && (() => {
        const ex = w.exercises.find((e) => e.key === plates.exKey);
        return ex && <PlateSheet unit={w.unit} most={maxWeight(find(ex.exId), w.unit)} weight={plates.weight} name={fullName(find(ex.exId))} onClose={() => showPlates(null)}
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
        return <Sheet title="Superset" onClose={() => setLinking(null)} foot={<div className="two-btns"><button className="btn panel" onClick={() => { setLinking(null); setPicker({ superset: ex.key }); }}>New exercise</button><button className="btn accent" onClick={() => setLinking(null)}>Done</button></div>}>
          <p className="sheet-line">Do {fullName(find(ex.exId))} back to back with:</p>
          <ul className="menu">{w.exercises.filter((x) => x.key !== ex.key).map((x) => { const on = mates.includes(x.key); return (
            <li key={x.key}><button role="checkbox" aria-checked={on} className={on ? "on" : ""} onClick={() => { haptic(); updateActive((a) => ({ ...a, exercises: linkSuperset(a.exercises, ex.key, on ? mates.filter((k) => k !== x.key) : [...mates, x.key]) })); }}>
              <span className="menu-label"><Thumb e={find(x.exId)} size={52} />{fullName(find(x.exId))}</span>{on && <IconCheck size={20} />}</button></li>); })}</ul>
        </Sheet>;
      })()}

      {replacement && inUse && <Sheet title={`${w.title} is still going`} onClose={() => !switching && clearReplacement()}>
        <p className="sheet-line">{sets ? `You logged ${sets} ${sets === 1 ? "set" : "sets"}${tl.frames ? " and filmed a timelapse" : ""}.` : "You filmed a timelapse."}</p>
        <button className="btn accent wide" disabled={switching} onClick={clearReplacement}>Keep going</button>
        <button className="btn panel wide" disabled={switching} onClick={() => { clearReplacement(); setFinishing(true); }}>Finish and save it</button>
        <button className="btn danger wide" disabled={switching} onClick={replaceIt}>Delete it and start {replacement.name}</button>
      </Sheet>}
      {finishing && <FinishSheet w={w} tlFrames={tl.frames} onSave={finish} onClose={() => setFinishing(false)} onDiscard={discard} />}
    </section>
  );
}

function Clock({ since }) {
  const now = useNow(1000);
  return <>{fmtClock(now - since)}</>;
}

// Counts up while you hold or row. Stopping it fills in the time and ticks the set.
function Stopwatch({ since, n, onStart, onStop }) {
  const now = useNow(200);
  return since ? <button className="stopwatch on" onClick={onStop}><i aria-hidden="true" /><b role="timer">{fmtClock(Math.max(0, now - since))}</b>Stop</button>
    : <button className="stopwatch" onClick={onStart}><IconTimer size={22} />Time set {n}</button>;
}

function ExerciseCard({ ex, e, unit, workouts, startedAt, routineId, onPlates, onEffort, onSet, onToggle, onOver, onSetMenu, onAddSet, onSuperset, restNext, onMenu, onRest, onHow, onNotes, onSwap, row, hold, grip }) {
  const [noteOpen, setNoteOpen] = useState(!!ex.notes);
  const [running, run] = useState(null); // { key, since }
  const profile = useStore(s => s.profile);
  const { target, prevFor, extra } = useLast(ex, e, { unit, workouts, startedAt, routineId });
  const prevText = (p) => {
    if (!p) return "–";
    if (e.kind === "weight") return `${fmtWeight(p.weight || 0)} × ${p.reps}`;
    if (e.kind === "reps") return `× ${p.reps}`;
    return <>{fmtClock((p.seconds || 0) * 1000)}{p.miles > 0 && <small>{p.miles} mi</small>}</>;
  };
  // Grey numbers to start from: last time's, or the set you just did when there's no last time. Drop sets start lighter.
  const start = (i, was) => {
    const s = ex.sets[i], low = setType(s.type).share, warm = s.type === "warmup";
    if (was && !low) return was;
    const d = ex.sets.slice(0, i).findLast((x) => x.done && (x.type === "warmup") === warm && (s.type !== "backoff" || isMain(x.type))); // a back-off is measured from your heavy set
    if (!d && low && was && setType(was.type).share !== low) return { ...was, weight: lighter(was.weight, s.type, unit) }; // it was a full-weight set last time
    return d ? { weight: low ? lighter(d.weight, s.type, unit) : d.weight, reps: d.reps, seconds: d.seconds } : was;
  };
  let n = 0;

  const rpe = !!profile.rpe && e.kind !== "time";
  const loaded = ["Barbell", "EZ bar", "Smith Machine"].includes(e.equipment), bar = profile.plates !== false && e.kind === "weight" && loaded;
  const next = ex.sets.findIndex((s) => !s.done);
  const stop = () => {
    const i = ex.sets.findIndex((s) => s.key === running.key), seconds = Math.max(1, Math.round((Date.now() - running.since) / 1000));
    run(null);
    if (i < 0) return;
    onSet(ex.sets[i], { seconds });
    if (!ex.sets[i].done) onToggle(ex, { ...ex.sets[i], seconds }, prevFor(i));
  };

  return (
    <article ref={row.ref} className={"ex-card " + row.className + (ex.superset ? " superset s-" + ex.superset : "")} id={"ex-" + ex.key}>
      {ex.superset && <span className="superset-tag">Superset {ex.superset}</span>}
      <header {...hold}>
        <button onClick={onHow} aria-label={`How to do ${fullName(e)}`}><Thumb e={e} size={60} /></button>
        <button className="ex-name" onClick={onHow}><h3>{fullName(e)}</h3><span>{e.target || "How to"}</span></button>
        {grip && <button {...grip}><IconGrip size={22} /></button>}
        <button className="round-btn sm ghost" onClick={onMenu} aria-label={`Options for ${fullName(e)}`}><IconDotsV size={20} /></button>
      </header>
      <div className="ex-chips">
        <button className="chip swap-chip" onClick={onSwap} aria-label={`Swap ${fullName(e)}`}><IconSwap size={18} /> Swap</button>
        <button className={"chip" + (restNext ? " on" : "")} onClick={onRest}>{restNext ? "Rest " + fmtClock(restNext * 1000) : "No rest"}</button>
        <button className={"chip" + (noteOpen ? " on" : "")} onClick={() => setNoteOpen((o) => !o)}>Note</button>
        {bar && <button className="chip" onClick={() => { const i = next < 0 ? ex.sets.length - 1 : next; haptic(); onPlates(next < 0 ? null : ex.sets[i], ex.sets[i]?.weight ?? prevFor(i)?.weight ?? null); }}>Plates</button>}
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
            const was = prevFor(i), p = start(i, was);
            return (
              <tr key={s.key} className={s.done ? "done" : ""}>
                <td><button className={"set-tag t-" + s.type} onClick={() => onSetMenu(s)} aria-label={`Set ${i + 1}, ${TYPE_NAME[s.type]}. Change type`}>{TYPE_LABEL[s.type] || n}</button></td>
                <td className="prev">{prevText(was)}</td>
                {e.kind === "weight" && <td><DecimalField value={s.weight} placeholder={p?.weight != null ? fmtWeight(p.weight) : ""} change={weight => onSet(s, { weight })} pad={{ name: "weight", hint: p?.weight, step: weightStep(unit), start: weightStart(unit, loaded) }} max={maxWeight(e, unit)} over={(m) => onOver(`The most for this lift is ${fmtNum(m)} ${unit}.`)} aria-label={`Set ${i + 1} weight`} /></td>}
                {e.kind !== "time" && <td><DecimalField whole value={s.reps} placeholder={p?.reps ?? ""} change={(reps) => onSet(s, { reps })} pad={{ name: "reps", hint: p?.reps, step: 1, start: 8, done: s.done ? null : () => onToggle(ex, s, p) }} max={maxReps(e)} over={(m) => onOver(`The most for one set is ${m} reps.`)} aria-label={`Set ${i + 1} reps`} /></td>}
                {rpe && <td><button className={"rpe" + (s.rpe ? " on" : "")} onClick={() => onEffort(s)} aria-label={`Set ${i + 1} effort${s.rpe ? ", " + s.rpe : ""}`}>{s.rpe ?? "–"}</button></td>}
                {e.kind === "time" && <TimedFields set={s} previous={p} index={i + 1} extra={extra} unit={unit} change={patch => onSet(s, patch)} done={s.done ? null : () => onToggle(ex, s, p)} />}
                <td><button className={"check" + (s.done ? " on" : "")} onClick={() => onToggle(ex, s, p)} aria-label={s.done ? `Undo set ${i + 1}` : `Complete set ${i + 1}`} aria-pressed={s.done}><IconCheck size={18} /></button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {e.kind === "time" && profile.stopwatch !== false && (running || next >= 0) &&
        <Stopwatch since={running?.since} n={next + 1} onStart={() => { haptic(); run({ key: ex.sets[next].key, since: Date.now() }); }} onStop={stop} />}
      <div className="set-btns">
        <button className="add-set" onClick={onAddSet} aria-label="Add set"><IconPlus size={18} /> Set</button>
        <button className="add-set" onClick={() => { haptic(); onSetMenu(ex.sets[next] || null); }} aria-label={`Set type for ${fullName(e)}`}>Set type</button>
        <button className="add-set" onClick={() => { haptic(); onSuperset(); }} aria-label={`Superset ${fullName(e)}`}>Superset</button>
      </div>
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

function FinishSheet({ w, tlFrames, onSave, onClose, onDiscard }) {
  const [saving, setSaving] = useState(false);
  const { user } = useAccount();
  const [share, setShare] = useState(true), [video, setVideo] = useState(false);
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
        <button className="btn accent" disabled={saving} onClick={async () => { setSaving(true); await onSave(share ? "friends" : "private", !!user && share && video && tlFrames > 0); }}>{saving ? "Saving…" : "Save workout"}</button></div>}>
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
      {user && share && tlFrames > 0 && (
        <button className="set-row share-row" role="switch" aria-checked={video} onClick={() => { haptic(); setVideo((x) => !x); }}>
          <span>Share the video too<small>{video ? "Friends can watch it for 7 days." : "The video stays on your phone."}</small></span>
          <span className={"switch" + (video ? " on" : "")} aria-hidden="true"><i /></span>
        </button>
      )}
      {unticked > 0 && <p className="muted">{unticked} unticked {unticked === 1 ? "set" : "sets"} won’t be saved.</p>}
    </Sheet>
  );
}
