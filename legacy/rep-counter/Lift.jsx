import { useCallback, useEffect, useRef, useState } from "react";
import { SquatCounter, REJECT_LABELS } from "../engine/squat.js";
import { PoseClassifier } from "../engine/poseClassifier.js";
import poseSamples from "../engine/data/poseSamples.json";
import { EXERCISES, exerciseById } from "../engine/exercises.js";
import { LEG } from "../engine/landmarks.js";
import { loadPose, POSE_CONNECTIONS } from "../lib/pose.js";
import { useStore, saveSession, updateProfile, newId } from "../lib/store.js";
import { saveFrames, saveTrace } from "../lib/frames.js";
import { fmtClock } from "../lib/stats.js";
import SetSheet from "../components/SetSheet.jsx";
import { sidePose } from "../dev/sim.js";
import Sheet from "../components/Sheet.jsx";
import { IconChevron, IconFlip, IconSound } from "../components/icons.jsx";

const REST_CHOICES = [60, 90, 120, 180];
const FRAME_EVERY_MS = 500;   // timelapse: 2 frames a second
const MAX_FRAMES = 600;       // 5 minutes of set per timelapse
// Open the app with ?demo to drive it with a simulated lifter instead of the camera.
const DEMO = typeof location !== "undefined" && new URLSearchParams(location.search).has("demo");
const DEMO_FRAME = { videoWidth: 720, videoHeight: 1280, readyState: 4 };
// Google ML Kit squat samples, compared against every frame (see engine/poseClassifier.js).
const classifier = new PoseClassifier(poseSamples);

export default function Lift({ active, onSaved }) {
  const profile = useStore((s) => s.profile);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const capRef = useRef(null);
  const streamRef = useRef(null);
  const landmarkerRef = useRef(null);
  const counterRef = useRef(null);
  counterRef.current ??= new SquatCounter({}, { classifier });
  const liveRef = useRef({});
  const framesRef = useRef([]);
  const lastCapRef = useRef(0);
  const modeRef = useRef("idle");
  const sessionRef = useRef(null);
  const awayStartRef = useRef(null);
  const restAnnouncedRef = useRef(false);
  const sayRef = useRef(() => {});
  const facingRef = useRef("user");
  const rejectRef = useRef(null);

  const [camOn, setCamOn] = useState(false);
  const [facing, setFacing] = useState("user");
  const [modelState, setModelState] = useState("off"); // off | loading | ready | error
  const [camError, setCamError] = useState("");
  const [live, setLive] = useState({});
  const [mode, setModeState] = useState("idle"); // idle | arming | set | review | rest
  const [armStart, setArmStart] = useState(0);
  const [session, setSessionState] = useState(null);
  const [setStart, setSetStart] = useState(0);
  const [restStart, setRestStart] = useState(0);
  const [review, setReview] = useState(null);
  const [exercise, setExercise] = useState("squat");
  const [picker, setPicker] = useState(false);
  const [now, setNow] = useState(Date.now());

  const setMode = (m) => { modeRef.current = m; setModeState(m); };
  const setSession = (s) => { sessionRef.current = s; setSessionState(s); };

  const say = useCallback((text) => {
    if (!profile.sound || !("speechSynthesis" in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text));
      u.rate = 1.15;
      speechSynthesis.speak(u);
    } catch { /* no speech on this device */ }
  }, [profile.sound]);
  sayRef.current = say;
  facingRef.current = facing;

  // ---------- Camera ----------
  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamOn(false);
  }, []);

  const startCamera = useCallback(async (face = facing) => {
    setCamError("");
    if (DEMO) { setCamOn(true); setModelState("ready"); return; }
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCamError("The camera needs a secure (https) page. Open the app from its github.io link.");
      return;
    }
    say(""); // unlocks speech on iPhone, since this runs from a tap
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: face, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setCamOn(true);
    } catch (e) {
      setCamError(e?.name === "NotAllowedError"
        ? "Camera access is off. Allow it for this site in your browser settings, then try again."
        : "Couldn't start the camera. Close other apps using it and try again.");
      return;
    }
    if (!landmarkerRef.current) {
      setModelState("loading");
      try {
        landmarkerRef.current = await loadPose(profile.model);
        setModelState("ready");
      } catch {
        setModelState("error");
      }
    }
  }, [facing, profile.model, say]);

  const flip = () => {
    const f = facing === "user" ? "environment" : "user";
    setFacing(f);
    counterRef.current.tracker.reset();
    if (camOn) startCamera(f);
  };

  // Leaving the tab with no workout running turns the camera off to save battery.
  useEffect(() => {
    if (!active && !sessionRef.current) stopCamera();
  }, [active, stopCamera]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  // ---------- Pose loop ----------
  useEffect(() => {
    if (!camOn || modelState !== "ready") return;
    let raf, lastVT = -1;
    const t0 = performance.now();
    const loop = () => {
      if (DEMO) {
        const t = performance.now();
        // stand still, squat (2.6 s per rep, to just below parallel) only while a set is running
        const ph = ((t - t0) % 2600) / 2600;
        const knee = modeRef.current === "set" ? 175 - 113 * (0.5 - 0.5 * Math.cos(2 * Math.PI * ph)) : 175;
        onFrame({ landmarks: [sidePose(knee)] }, t, DEMO_FRAME);
        raf = requestAnimationFrame(loop);
        return;
      }
      const v = videoRef.current;
      if (v && v.readyState >= 2 && v.currentTime !== lastVT) {
        lastVT = v.currentTime;
        const t = performance.now();
        let res = null;
        try { res = landmarkerRef.current.detectForVideo(v, t); } catch { /* skip frame */ }
        if (res) onFrame(res, t, v);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const ui = setInterval(() => setLive({ ...liveRef.current }), 100);
    return () => { cancelAnimationFrame(raf); clearInterval(ui); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camOn, modelState]);

  function onFrame(res, t, v) {
    const w = v.videoWidth, h = v.videoHeight;
    const out = counterRef.current.update({ t, poses: res.landmarks, width: w, height: h });
    liveRef.current = out;
    draw(out, w, h);

    if (modeRef.current === "arming" && out.event?.type === "ready") {
      setMode("set");
      setSetStart(Date.now());
      setNow(Date.now());
      sayRef.current("Go");
      navigator.vibrate?.(60);
      return;
    }
    if (modeRef.current !== "set") return;
    if (out.event?.type === "rep") {
      sayRef.current(out.event.rep.n);
      navigator.vibrate?.(30);
    }
    if (out.event?.type === "rejected") rejectRef.current = { label: REJECT_LABELS[out.event.reason], at: Date.now() };
    if (t - lastCapRef.current >= FRAME_EVERY_MS && framesRef.current.length < MAX_FRAMES) {
      lastCapRef.current = t;
      capture(v, counterRef.current.reps.length);
    }
  }

  function draw(out, w, h) {
    const c = canvasRef.current;
    if (!c) return;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d");
    g.clearRect(0, 0, w, h);
    const pose = out.pose;
    if (!pose) return;
    const locked = out.status === "locked";
    g.lineCap = "round";
    g.lineWidth = Math.max(2, w / 300);
    g.strokeStyle = locked ? "rgba(237,235,230,.55)" : "rgba(237,235,230,.25)";
    for (const { start, end } of POSE_CONNECTIONS) {
      const a = pose[start], b = pose[end];
      if ((a.visibility ?? 0) < 0.4 || (b.visibility ?? 0) < 0.4) continue;
      g.beginPath(); g.moveTo(a.x * w, a.y * h); g.lineTo(b.x * w, b.y * h); g.stroke();
    }
    if (!locked || !out.side) return;
    const j = LEG[out.side];
    const pts = [pose[j.hip], pose[j.knee], pose[j.ankle]];
    const deep = (out.depthNow ?? 0) >= 1;
    g.strokeStyle = deep ? "#e0353b" : "#edebe6";
    g.lineWidth = Math.max(5, w / 120);
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p.x * w, p.y * h) : g.moveTo(p.x * w, p.y * h)));
    g.stroke();
    g.fillStyle = g.strokeStyle;
    for (const p of pts) { g.beginPath(); g.arc(p.x * w, p.y * h, Math.max(6, w / 90), 0, 7); g.fill(); }
  }

  function capture(v, reps) {
    const c = (capRef.current ??= document.createElement("canvas"));
    const w = 360, h = Math.round((w * v.videoHeight) / v.videoWidth);
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    if (DEMO) { g.fillStyle = "#25272b"; g.fillRect(0, 0, w, h); g.drawImage(canvasRef.current, 0, 0, w, h); }
    else if (facingRef.current === "user") { g.save(); g.translate(w, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, w, h); g.restore(); }
    else g.drawImage(v, 0, 0, w, h);
    g.font = '700 46px "Barlow Condensed", sans-serif';
    g.fillStyle = "#edebe6";
    g.shadowColor = "rgba(0,0,0,.6)";
    g.shadowBlur = 10;
    g.fillText(String(reps), 16, h - 18);
    c.toBlob((b) => b && framesRef.current.push(b), "image/jpeg", 0.62);
  }

  // ---------- Clock, focus and screen-awake while a workout runs ----------
  useEffect(() => {
    if (!session) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    let lock = null;
    const keepAwake = async () => { try { lock = await navigator.wakeLock?.request("screen"); } catch { /* not supported */ } };
    const onVis = () => {
      const s = sessionRef.current;
      if (!s) return;
      if (document.hidden) awayStartRef.current = Date.now();
      else {
        if (awayStartRef.current) setSession({ ...s, awayMs: (s.awayMs || 0) + Date.now() - awayStartRef.current });
        awayStartRef.current = null;
        keepAwake();
      }
    };
    keepAwake();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onVis); lock?.release?.(); };
  }, [session?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const restTarget = profile.restSec || 90;
  useEffect(() => {
    if (mode !== "rest" || restAnnouncedRef.current) return;
    if (now - restStart >= restTarget * 1000) {
      restAnnouncedRef.current = true;
      say("Rest is up");
      navigator.vibrate?.([80, 60, 80]);
    }
  }, [now, mode, restStart, restTarget, say]);

  // ---------- Set flow ----------
  // Tap at the phone, then walk to your spot. Counting starts once you're in place and still.
  function startSet() {
    if (!sessionRef.current) setSession({ id: newId(), startedAt: Date.now(), exercise, sets: [], awayMs: 0 });
    counterRef.current.arm();
    framesRef.current = [];
    lastCapRef.current = 0;
    rejectRef.current = null;
    setArmStart(Date.now());
    setNow(Date.now());
    setMode("arming");
    say("Get in position");
  }

  function cancelArming() {
    counterRef.current.disarm();
    if (sessionRef.current?.sets.length) {
      setMode("rest");
    } else {
      setSession(null);
      setMode("idle");
    }
  }

  function endSet() {
    const c = counterRef.current;
    c.disarm();
    setReview({
      trace: c.trace,
      counted: c.reps.length,
      reps: c.reps.map(({ n, depth, parallel, score, descentMs, ascentMs }) => ({ n, depth, parallel, score, descentMs, ascentMs })),
      summary: c.summary(),
      startedAt: setStart,
      endedAt: Date.now(),
      frames: framesRef.current,
    });
    setMode("review");
  }

  async function saveSet({ actual, weight }) {
    const s = sessionRef.current;
    const idx = s.sets.length;
    const set = {
      idx, exercise, startedAt: review.startedAt, endedAt: review.endedAt,
      counted: review.counted, actual, weight, unit: profile.unit,
      reps: review.reps, summary: review.summary, frames: review.frames.length,
    };
    setSession({ ...s, sets: [...s.sets, set] });
    updateProfile({ lastWeight: { ...(profile.lastWeight || {}), [exercise]: weight } });
    try { await saveFrames(s.id, idx, review.frames); } catch { /* storage full: keep the set, lose the timelapse */ }
    try { await saveTrace(s.id, idx, review.trace); } catch { /* motion data is optional */ }
    setReview(null);
    restAnnouncedRef.current = false;
    setRestStart(Date.now());
    setMode("rest");
  }

  function discardSet() {
    setReview(null);
    if (sessionRef.current?.sets.length) {
      restAnnouncedRef.current = false;
      setRestStart(Date.now());
      setMode("rest");
    } else {
      setSession(null);
      setMode("idle");
    }
  }

  function finishWorkout() {
    const s = sessionRef.current;
    if (!s) return;
    if (s.sets.length) {
      const done = { ...s, endedAt: Date.now() };
      saveSession(done);
      onSaved(done.id);
    }
    setSession(null);
    setMode("idle");
    say("Workout saved");
  }

  // ---------- Render ----------
  const ex = exerciseById(exercise);
  const reps = mode === "set" ? live.reps ?? 0 : 0;
  const seen = live.status === "locked";
  const canStart = camOn && modelState === "ready";
  const ignored = live.rejectedDetections?.length || 0;
  const lastReject = mode === "set" && rejectRef.current && now - rejectRef.current.at < 2500 ? rejectRef.current.label : null;

  let status = "";
  if (camError) status = camError;
  else if (!camOn) status = "";
  else if (modelState === "loading") status = "Loading body tracking…";
  else if (modelState === "error") status = "Couldn't load body tracking. Check your connection and reopen the app.";
  else status = live.message || "Starting…";

  const sessionMs = session ? now - session.startedAt : 0;
  const date = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  return (
    <section className={"lift" + (active ? "" : " hidden")} aria-hidden={!active}>
      <video ref={videoRef} className={"feed" + (facing === "user" ? " mirror" : "")} playsInline muted />
      <canvas ref={canvasRef} className={"overlay" + (facing === "user" ? " mirror" : "")} />
      <div className="shade" />

      {!camOn && (
        <div className="cam-off">
          <h1 className="wordmark">spotter</h1>
          <p>Prop your phone up where it can see your whole body from the side, about 2 to 3 meters away.</p>
          {camError && <p className="err">{camError}</p>}
          <button className="btn primary" onClick={() => startCamera()}>Turn on camera</button>
        </div>
      )}

      {camOn && (
        <>
          <header className="lift-top">
            <div className="date">{session ? `Workout ${fmtClock(sessionMs)}` : date}</div>
            <div className="rail">
              <button className="icon-btn" onClick={flip} aria-label="Flip camera"><IconFlip /></button>
              <button className="icon-btn" onClick={() => updateProfile({ sound: !profile.sound })}
                aria-label={profile.sound ? "Turn off spoken rep count" : "Turn on spoken rep count"}>
                <IconSound on={profile.sound} />
              </button>
            </div>
          </header>

          <div className="hero">
            {mode === "arming" && <><div className="hero-label">Set {(session?.sets.length || 0) + 1}</div><div className="big getset">Get set</div></>}
            {mode === "set" && <><div className="hero-label">Set {(session?.sets.length || 0) + 1}</div><div className="big">{reps}</div></>}
            {mode === "rest" && <><div className="hero-label">Rest (goal {fmtClock(restTarget * 1000)})</div><div className={"big" + (now - restStart >= restTarget * 1000 ? " go" : "")}>{fmtClock(now - restStart)}</div></>}
            {(mode === "idle" || mode === "review") && <div className="big dim">{fmtClock(sessionMs)}</div>}
            <button className="exercise-chip" onClick={() => setPicker(true)} disabled={mode === "set" || mode === "arming"}>
              <span className={"dot plate-" + ex.id} />{ex.name}<IconChevron size={18} />
            </button>
            <div className={"status" + (seen ? " ok" : "")} role="status">
              {lastReject || status}
              {seen && ignored > 0 && <span className="muted">, ignoring {ignored} other {ignored === 1 ? "thing" : "things"} in frame</span>}
            </div>
            {mode === "arming" && now - armStart > 20000 && (
              <p className="tip">Prop the phone 2 to 3 meters away so it sees you from head to feet, then stand still.</p>
            )}
          </div>

          {mode === "set" && live.depthNow != null && <DepthMeter depth={live.depthNow} />}

          {mode === "set" && (
            <div className="ticks" aria-hidden="true">
              {counterRef.current.reps.map((r) => (
                <span key={r.n} className={r.parallel ? "deep" : ""} style={{ height: `${Math.min(100, r.depth) * 0.36 + 8}px` }} />
              ))}
            </div>
          )}

          <div className="controls">
            {mode === "rest" && (
              <div className="rest-picks" role="group" aria-label="Rest goal">
                {REST_CHOICES.map((s) => (
                  <button key={s} className={"pill" + (restTarget === s ? " on" : "")} onClick={() => updateProfile({ restSec: s })}>
                    {s < 120 ? `${s}s` : `${s / 60}m`}
                  </button>
                ))}
              </div>
            )}
            <div className="controls-row">
              <span className="side-slot" />
              <button
                className={"plate-btn" + (mode === "set" ? " stop" : mode === "arming" ? " wait" : "")}
                onClick={mode === "set" ? endSet : mode === "arming" ? cancelArming : startSet}
                disabled={mode === "review" || !canStart}
                aria-label={mode === "set" ? "End set" : mode === "arming" ? "Cancel set" : "Start set"}
              >
                <span>{mode === "set" ? "End set" : mode === "arming" ? "Cancel" : "Start set"}</span>
              </button>
              <span className="side-slot">
                {session && (mode === "rest" || mode === "idle") && <button className="btn ghost small" onClick={finishWorkout}>Finish</button>}
              </span>
            </div>
          </div>
        </>
      )}

      {mode === "review" && review && (
        <SetSheet
          review={review}
          setNumber={(session?.sets.length || 0) + 1}
          exercise={ex}
          unit={profile.unit}
          lastWeight={profile.lastWeight?.[exercise] ?? 0}
          onSave={saveSet}
          onDiscard={discardSet}
        />
      )}

      {picker && (
        <Sheet title="Exercise" onClose={() => setPicker(false)}>
          <ul className="ex-list">
            {EXERCISES.map((e) => (
              <li key={e.id}>
                <button disabled={!e.ready} className={exercise === e.id ? "on" : ""}
                  onClick={() => { setExercise(e.id); setPicker(false); }}>
                  <span className={"dot plate-" + e.id} />
                  <span className="ex-name">{e.name}</span>
                  <span className="ex-note">{e.ready ? e.camera : "Counting soon"}</span>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </section>
  );
}

// Left-edge gauge: where your hips are between standing and below parallel.
function DepthMeter({ depth }) {
  const pct = Math.max(0, Math.min(1.3, depth)) / 1.3;
  return (
    <div className="depth" aria-label={`Depth ${Math.round(depth * 100)} percent of parallel`}>
      <div className="depth-track">
        <div className="depth-line" style={{ top: `${(1 / 1.3) * 100}%` }}><span>parallel</span></div>
        <div className={"depth-dot" + (depth >= 1 ? " deep" : "")} style={{ top: `${pct * 100}%` }} />
      </div>
    </div>
  );
}
