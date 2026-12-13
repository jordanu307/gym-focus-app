import { useEffect, useMemo, useRef, useState } from "react";
import { useStore, updateActive, updateProfile, newExercise, finishActive, discardActive, newId } from "../lib/store.js";
import { findExercise, fullName } from "../data/exercises.js";
import { previousSets, convert, workoutVolume, doneSets, findPRs, PR_LABELS, fmtClock, fmtDuration, fmtNum, fmtWeight } from "../lib/stats.js";
import { useTimelapse } from "../lib/timelapse.js";
import { deleteTimelapse } from "../lib/frames.js";
import ExercisePicker from "../components/ExercisePicker.jsx";
import Sheet from "../components/Sheet.jsx";
import Thumb from "../components/Thumb.jsx";
import { IconCamera, IconCheck, IconDotsV, IconDown, IconFlip, IconNote, IconPlus, IconTimer, IconTrophyFill } from "../components/icons.jsx";

const REST_OPTIONS = [0, 30, 60, 90, 120, 150, 180, 240, 300];
const INTERVALS = [1, 2, 3, 5];
const TYPE_LABEL = { warmup: "W", drop: "D", failure: "F" };
const TYPE_NAME = { normal: "Normal set", warmup: "Warm-up set", drop: "Drop set", failure: "Failure set" };

export default function ActiveWorkout({ hidden, onMinimize, onFinished }) {
  const { active: w, workouts, profile, customExercises } = useStore();
  const find = (id) => findExercise(id, customExercises);
  const [now, setNow] = useState(Date.now());
  const [picker, setPicker] = useState(null);     // { replaceKey? }
  const [setMenu, setSetMenu] = useState(null);   // { exKey, setKey }
  const [exMenu, setExMenu] = useState(null);     // exKey
  const [rest, setRest] = useState(null);         // { endsAt, total }
  const [finishing, setFinishing] = useState(false);
  const [restFor, setRestFor] = useState(null);   // exKey whose rest timer is being picked
  const [manualRest, setManualRest] = useState(false);
  const [settings, setSettings] = useState(false);
  const audioRef = useRef(null);
  const lastDoneRef = useRef(null);               // { exKey, setKey } of the last checked set

  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id); }, []);

  // Keep the screen on while a workout runs (the phone is often propped up filming).
  useEffect(() => {
    let lock = null;
    const grab = async () => { try { lock = await navigator.wakeLock?.request("screen"); } catch { /* unsupported */ } };
    const onVis = () => document.visibilityState === "visible" && grab();
    grab();
    document.addEventListener("visibilitychange", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); lock?.release?.(); };
  }, []);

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
    const what = s ? (e.kind === "weight" ? `${fmtWeight(s.weight || 0)} ${a.unit} × ${s.reps}` : e.kind === "reps" ? `${s.reps} reps` : `${s.seconds}s`) : "";
    return { title: fullName(e), detail: `Set ${Math.max(1, done.length)} of ${ex.sets.length}${what ? `, ${what}` : ""}`, clock };
  };
  const tl = useTimelapse({
    workoutId: w.id,
    intervalSec: profile.tlIntervalSec,
    stamp,
    initial: w.timelapse,
    onSaved: (t) => updateActive((a) => ({ ...a, timelapse: { ...t, intervalSec: profile.tlIntervalSec } })),
  });

  // ---------- Rest timer ----------
  const beep = () => {
    try {
      const ctx = (audioRef.current ??= new (window.AudioContext || window.webkitAudioContext)());
      [0, 0.25].forEach((d) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 880; g.gain.value = 0.15;
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.15);
      });
    } catch { /* no audio */ }
  };
  useEffect(() => {
    if (rest && now >= rest.endsAt) {
      setRest(null);
      beep();
      navigator.vibrate?.([120, 80, 120]);
    }
  }, [now, rest]);

  // ---------- Editing ----------
  const editEx = (exKey, fn) => updateActive((a) => ({ ...a, exercises: a.exercises.map((e) => (e.key === exKey ? fn(e) : e)) }));
  const editSet = (exKey, setKey, patch) => editEx(exKey, (e) => ({ ...e, sets: e.sets.map((s) => (s.key === setKey ? { ...s, ...patch } : s)) }));

  const toggleDone = (ex, set, prev) => {
    // unlock audio on this tap so the rest beep can play later
    try { (audioRef.current ??= new (window.AudioContext || window.webkitAudioContext)()).resume(); } catch { /* no audio */ }
    if (set.done) { editSet(ex.key, set.key, { done: false }); return; }
    const kind = find(ex.exId).kind;
    const patch = { done: true };
    // Empty boxes take last time's numbers, like the grey hints show.
    if (kind === "weight" && set.weight == null && prev?.weight != null) patch.weight = prev.weight;
    if (kind !== "time" && set.reps == null && prev?.reps != null) patch.reps = prev.reps;
    if (kind === "time" && set.seconds == null && prev?.seconds != null) patch.seconds = prev.seconds;
    const reps = patch.reps ?? set.reps, secs = patch.seconds ?? set.seconds;
    if (kind === "time" ? !secs : !reps) return; // nothing to log yet
    if (kind === "weight" && (patch.weight ?? set.weight) == null) patch.weight = 0;
    editSet(ex.key, set.key, patch);
    lastDoneRef.current = { exKey: ex.key, setKey: set.key };
    navigator.vibrate?.(20);
    if (ex.restSec) setRest({ endsAt: Date.now() + ex.restSec * 1000, total: ex.restSec });
  };

  const addSet = (ex) => editEx(ex.key, (e) => {
    const last = e.sets[e.sets.length - 1];
    return { ...e, sets: [...e.sets, { key: newId(), type: "normal", weight: last?.weight ?? null, reps: last?.reps ?? null, seconds: last?.seconds ?? null, done: false }] };
  });

  const addExercises = (ids) => {
    updateActive((a) => ({ ...a, exercises: [...a.exercises, ...ids.map((id) => newExercise(id, 3, profile.restSec))] }));
    setPicker(null);
  };

  const moveEx = (exKey, dir) => updateActive((a) => {
    const i = a.exercises.findIndex((e) => e.key === exKey), j = i + dir;
    if (j < 0 || j >= a.exercises.length) return a;
    const list = [...a.exercises];
    [list[i], list[j]] = [list[j], list[i]];
    return { ...a, exercises: list };
  });

  const volume = workoutVolume(w);
  const sets = doneSets(w);

  const finish = async () => {
    await tl.stop();
    const saved = finishActive({ title: w.title });
    onFinished(saved.id);
  };

  const discard = async () => {
    if (!confirm("Discard this workout? Nothing from it will be saved.")) return;
    await tl.stop();
    if (wRef.current?.timelapse?.chunks) deleteTimelapse(w.id, wRef.current.timelapse.chunks).catch(() => {});
    discardActive();
  };

  const muscles = [...new Set(w.exercises.filter((e) => e.sets.some((x) => x.done)).map((e) => find(e.exId).muscle))];

  return (
    <section className={"active" + (hidden ? " minimized" : "")} aria-hidden={hidden}>
      <header className="active-top">
        <button className="round-btn" onClick={onMinimize} aria-label="Minimize workout"><IconDown size={22} /></button>
        <input className="title-input" value={w.title} onChange={(e) => updateActive((a) => ({ ...a, title: e.target.value }))} aria-label="Workout name" />
        <button className="round-btn" onClick={() => setManualRest(true)} aria-label="Start a rest timer"><IconTimer size={22} /></button>
        <button className="btn gold small" onClick={() => setFinishing(true)}>Finish</button>
      </header>

      <div className="active-stats">
        <div><span>Duration</span><b className="gold-text">{fmtClock(now - w.startedAt)}</b></div>
        <div><span>Volume</span><b>{fmtNum(volume)} {w.unit}</b></div>
        <div><span>Sets</span><b>{sets}</b></div>
        <div className="muscle-dots" aria-label={muscles.length ? `Muscles worked: ${muscles.join(", ")}` : "No sets yet"}>
          {muscles.map((m) => <i key={m} className={"bg-" + m} />)}
        </div>
      </div>

      <div className="active-body">
        <CameraPanel tl={tl} interval={profile.tlIntervalSec} startedAt={w.startedAt} now={now} />

        {w.exercises.map((ex, i) => (
          <ExerciseCard key={ex.key} ex={ex} e={find(ex.exId)} unit={w.unit} workouts={workouts} startedAt={w.startedAt}
            onSet={(set, patch) => editSet(ex.key, set.key, patch)}
            onToggle={toggleDone}
            onSetMenu={(set) => setSetMenu({ exKey: ex.key, setKey: set.key })}
            onAddSet={() => addSet(ex)}
            onMenu={() => setExMenu(ex.key)}
            onRest={() => setRestFor(ex.key)}
            onNotes={(notes) => editEx(ex.key, (e) => ({ ...e, notes }))}
            first={i === 0}
          />
        ))}
        {!w.exercises.length && (
          <div className="empty-ex">
            <h2 className="display-md">Get started<i className="dot-gold" aria-hidden="true" /></h2>
            <p className="muted">Add an exercise to start logging sets.</p>
          </div>
        )}
        <button className="btn gold wide" onClick={() => setPicker({})}><IconPlus size={20} /> Add exercise</button>
        <div className="two-btns">
          <button className="btn panel" onClick={() => setSettings(true)}>Settings</button>
          <button className="btn panel danger" onClick={discard}>Discard workout</button>
        </div>
      </div>

      {rest && <RestBar rest={rest} now={now} onChange={(d) => setRest((r) => (r ? { ...r, endsAt: r.endsAt + d * 1000, total: Math.max(1, r.total + d) } : r))} onSkip={() => setRest(null)} />}

      {picker && <ExercisePicker onClose={() => setPicker(null)} onPick={addExercises} />}

      {setMenu && (() => {
        const ex = w.exercises.find((e) => e.key === setMenu.exKey);
        const set = ex?.sets.find((s) => s.key === setMenu.setKey);
        if (!set) return null;
        return (
          <Sheet title="Set type" onClose={() => setSetMenu(null)}>
            <ul className="menu">
              {Object.entries(TYPE_NAME).map(([type, label]) => (
                <li key={type}><button className={set.type === type ? "on" : ""} onClick={() => { editSet(ex.key, set.key, { type }); setSetMenu(null); }}>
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
            <p className="muted small">Starts when you tick off a set of {fullName(find(ex.exId))}.</p>
            <ul className="menu cols">
              {REST_OPTIONS.map((sec) => (
                <li key={sec}><button className={ex.restSec === sec ? "on" : ""} onClick={() => { editEx(ex.key, (x) => ({ ...x, restSec: sec })); setRestFor(null); }}>
                  {sec ? fmtClock(sec * 1000) : "Off"}{ex.restSec === sec && <IconCheck size={18} />}
                </button></li>
              ))}
            </ul>
          </Sheet>
        );
      })()}

      {manualRest && (
        <Sheet title="Rest timer" onClose={() => setManualRest(false)}>
          <ul className="menu cols">
            {REST_OPTIONS.filter(Boolean).map((sec) => (
              <li key={sec}><button onClick={() => { setRest({ endsAt: Date.now() + sec * 1000, total: sec }); setManualRest(false); }}>{fmtClock(sec * 1000)}</button></li>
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
              <li><button onClick={() => { setExMenu(null); setRestFor(ex.key); }}>Rest timer<span className="muted">{ex.restSec ? fmtClock(ex.restSec * 1000) : "Off"}</span></button></li>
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
            <label>Timelapse photo every
              <select value={profile.tlIntervalSec} onChange={(e) => updateProfile({ tlIntervalSec: +e.target.value })}>
                {INTERVALS.map((s) => <option key={s} value={s}>{s} second{s === 1 ? "" : "s"}</option>)}
              </select>
            </label>
            <label>Rest timer for new exercises
              <select value={profile.restSec} onChange={(e) => updateProfile({ restSec: +e.target.value })}>
                {REST_OPTIONS.map((s) => <option key={s} value={s}>{s ? fmtClock(s * 1000) : "Off"}</option>)}
              </select>
            </label>
          </div>
          <p className="muted small">The screen stays on during a workout so the camera keeps filming.</p>
        </Sheet>
      )}

      {finishing && <FinishSheet w={w} workouts={workouts} find={find} tlFrames={tl.frames} onSave={finish} onClose={() => setFinishing(false)} onDiscard={discard} />}
    </section>
  );
}

function CameraPanel({ tl, interval, startedAt, now }) {
  const [open, setOpen] = useState(true);
  const date = new Date(now).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  if (!open && !tl.on) {
    return (
      <button className="cam-collapsed" onClick={() => setOpen(true)}>
        <IconCamera size={20} /> {tl.frames ? `Timelapse paused, ${tl.frames} photos` : "Film a timelapse"}<span className="gold-text">Show camera</span>
      </button>
    );
  }
  return (
    <div className={"cam" + (tl.on ? " on" : "")}>
      <video ref={tl.videoRef} className={tl.facing === "user" ? "mirror" : ""} playsInline muted />
      <div className="cam-top">
        <span className="cam-date">{date}</span>
        <span className="cam-clock" role="timer">{fmtClock(now - startedAt)}</span>
      </div>
      {!tl.on && <p className={"cam-msg" + (tl.error ? " err" : "")}>{tl.error || (tl.frames ? `${tl.frames} photos so far. Tap the gold button to keep filming.` : "Prop your phone up where it can see you, then tap the gold button.")}</p>}
      <div className="cam-bottom">
        <div className="seg" role="radiogroup" aria-label="Photo every">
          {INTERVALS.map((s) => (
            <button key={s} role="radio" aria-checked={interval === s} className={interval === s ? "on" : ""} onClick={() => updateProfile({ tlIntervalSec: s })}>{s}s</button>
          ))}
        </div>
        <div className="cam-controls">
          {tl.on
            ? <span className="cam-rec"><i aria-hidden="true" />{tl.frames} {tl.frames === 1 ? "photo" : "photos"}</span>
            : <button className="cam-hide" onClick={() => setOpen(false)}>Hide camera</button>}
          <button className={"shutter" + (tl.on ? " live" : "")} onClick={() => (tl.on ? tl.stop() : tl.start())}
            aria-label={tl.on ? "Stop filming" : tl.frames ? "Keep filming" : "Start filming"}>
            <span className="ticks" aria-hidden="true" />
            <span className="knob" aria-hidden="true" />
          </button>
          <button className="round-btn glass" onClick={tl.flip} aria-label="Flip camera"><IconFlip size={22} /></button>
        </div>
      </div>
    </div>
  );
}

function ExerciseCard({ ex, e, unit, workouts, startedAt, onSet, onToggle, onSetMenu, onAddSet, onMenu, onRest, onNotes }) {
  const [noteOpen, setNoteOpen] = useState(!!ex.notes);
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
    return fmtClock((p.seconds || 0) * 1000);
  };
  let n = 0;
  const num = (v) => (v === "" ? null : Number.isFinite(+v) ? +v : null);

  return (
    <article className="ex-card">
      <header>
        <Thumb e={e} size={44} />
        <h3>{fullName(e)}</h3>
        <button className="round-btn sm ghost" onClick={onMenu} aria-label={`Options for ${fullName(e)}`}><IconDotsV size={20} /></button>
      </header>
      <div className="ex-chips">
        <button className={"chip" + (ex.restSec ? " on" : "")} onClick={onRest}><IconTimer size={17} /> Rest: {ex.restSec ? fmtClock(ex.restSec * 1000) : "off"}</button>
        <button className={"chip" + (noteOpen ? " on" : "")} onClick={() => setNoteOpen((o) => !o)}><IconNote size={17} /> Note</button>
      </div>
      {noteOpen && <input className="ex-notes" value={ex.notes} onChange={(x) => onNotes(x.target.value)} placeholder="Seat height, grip, how it felt…" aria-label="Exercise note" autoFocus={!ex.notes} />}
      <table className={"sets k-" + e.kind}>
        <thead>
          <tr>
            <th>Set</th><th className="prev">Previous</th>
            {e.kind === "weight" && <th>{unit}</th>}
            {e.kind !== "time" && <th>Reps</th>}
            {e.kind === "time" && <th>Secs</th>}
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
                {e.kind === "weight" && <td><input inputMode="decimal" value={s.weight ?? ""} placeholder={p?.weight != null ? fmtWeight(p.weight) : ""} onChange={(x) => onSet(s, { weight: num(x.target.value) })} aria-label={`Set ${i + 1} weight`} /></td>}
                {e.kind !== "time" && <td><input inputMode="numeric" value={s.reps ?? ""} placeholder={p?.reps ?? ""} onChange={(x) => onSet(s, { reps: num(x.target.value) })} aria-label={`Set ${i + 1} reps`} /></td>}
                {e.kind === "time" && <td><input inputMode="numeric" value={s.seconds ?? ""} placeholder={p?.seconds ?? ""} onChange={(x) => onSet(s, { seconds: num(x.target.value) })} aria-label={`Set ${i + 1} seconds`} /></td>}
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

function RestBar({ rest, now, onChange, onSkip }) {
  const left = Math.max(0, rest.endsAt - now);
  return (
    <div className="rest-bar" role="timer" aria-label="Rest timer">
      <div className="rest-fill" style={{ width: `${(100 * left) / (rest.total * 1000)}%` }} />
      <div className="rest-time"><span>Rest</span><b>{fmtClock(left)}</b></div>
      <button className="pill" onClick={() => onChange(-15)}>−15</button>
      <button className="pill" onClick={() => onChange(15)}>+15</button>
      <button className="pill gold" onClick={onSkip}>Skip</button>
    </div>
  );
}

function FinishSheet({ w, workouts, find, tlFrames, onSave, onClose, onDiscard }) {
  const [saving, setSaving] = useState(false);
  const sets = doneSets(w);
  const preview = { ...w, exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })) };
  const prs = findPRs(preview, workouts);
  if (!sets) {
    return (
      <Sheet title="No sets yet" onClose={onClose}
        foot={<div className="two-btns"><button className="btn panel danger" onClick={onDiscard}>Discard</button><button className="btn gold" onClick={onClose}>Keep going</button></div>}>
        <p className="muted">Tick off at least one set to save this workout, or discard it.</p>
      </Sheet>
    );
  }
  return (
    <Sheet title="Finish workout" onClose={onClose}
      foot={<div className="two-btns"><button className="btn panel" onClick={onClose}>Keep going</button>
        <button className="btn gold" disabled={saving} onClick={async () => { setSaving(true); await onSave(); }}>{saving ? "Saving…" : "Save workout"}</button></div>}>
      <h3 className="display-md">{prs.length ? "New records" : "Nice work"}<i className="dot-gold" aria-hidden="true" /></h3>
      <dl className="facts">
        <div><dt>Duration</dt><dd>{fmtDuration(Date.now() - w.startedAt)}</dd></div>
        <div><dt>Volume</dt><dd>{fmtNum(workoutVolume(preview))} {w.unit}</dd></div>
        <div><dt>Sets</dt><dd>{sets}</dd></div>
        {tlFrames > 0 && <div><dt>Timelapse</dt><dd>{tlFrames} photos</dd></div>}
      </dl>
      {prs.length > 0 && (
        <ul className="prs">
          {prs.slice(0, 6).map((p, i) => (
            <li key={i}><IconTrophyFill size={18} className="gold-text" /><span><b>{fullName(find(p.exId))}</b><span className="muted">{PR_LABELS[p.kind]}: {p.kind === "time" ? `${p.value}s` : p.kind === "reps" ? `${p.value} reps` : `${fmtNum(p.value)} ${w.unit}`}</span></span></li>
          ))}
        </ul>
      )}
      <p className="muted small">Sets you didn't tick off won't be saved.</p>
    </Sheet>
  );
}
