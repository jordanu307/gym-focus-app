import { useEffect, useRef, useState } from "react";
import { loadFrames, loadVideo } from "../lib/frames.js";
import { canMakeVideo, makeVideo, shareOrDownload, playbackFps, paceVideo } from "../lib/timelapse.js";
import { haptic } from "../lib/haptics.js";
import { IconPause, IconPlay, IconShare } from "./icons.jsx";

const fileName = (title, type) => `${title.replace(/[^\w ]+/g, "").trim() || "workout"} timelapse.${type.includes("mp4") ? "mp4" : "webm"}`;

// A workout's timelapse. Saved workouts have a finished video; a workout whose video is still being
// made (or one from before videos) plays its photos instead.
export default function TimelapsePlayer({ w }) {
  return w.timelapse?.video
    ? <VideoPlayer workoutId={w.id} title={w.title} />
    : <PhotoPlayer workoutId={w.id} chunks={w.timelapse?.chunks || 0} title={w.title} />;
}

function VideoPlayer({ workoutId, title = "workout" }) {
  const [blob, setBlob] = useState(undefined);
  const [url, setUrl] = useState(null);
  const [playing, setPlaying] = useState(true);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [note, setNote] = useState("");
  const vRef = useRef(null);

  useEffect(() => {
    let u, alive = true;
    loadVideo(workoutId).then((b) => {
      if (!alive) return;
      setBlob(b || null);
      if (b) { u = URL.createObjectURL(b); setUrl(u); }
    });
    return () => { alive = false; if (u) URL.revokeObjectURL(u); };
  }, [workoutId]);

  useEffect(() => {
    const v = vRef.current;
    if (!v) return;
    if (playing) v.play().catch(() => setPlaying(false)); else v.pause();
  }, [playing, url]);

  if (blob === undefined) return <div className="player empty">Loading timelapse…</div>;
  if (!blob) return <div className="player empty">This timelapse isn't on this phone.</div>;

  const toggle = () => { haptic(); setPlaying((p) => !p); };
  const save = async () => {
    haptic();
    setNote("");
    const r = await shareOrDownload(blob, fileName(title, blob.type));
    if (r === "downloaded") setNote("Saved to your downloads.");
  };

  return (
    <div className="player">
      <button className="player-view" onClick={toggle} aria-label={playing ? "Pause timelapse" : "Play timelapse"}>
        <video ref={vRef} src={url} muted playsInline loop autoPlay
          onLoadedMetadata={(e) => { paceVideo(e.currentTarget); setDur(e.currentTarget.duration || 0); }}
          onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} />
        <span className="glass-badge tl"><IconPlay size={13} /> Timelapse</span>
        {!playing && <span className="player-big"><IconPlay size={30} /></span>}
      </button>
      <input className="scrub" type="range" min="0" max={dur || 1} step="0.01" value={Math.min(t, dur || 1)}
        onChange={(e) => { setPlaying(false); const v = vRef.current; if (v) v.currentTime = +e.target.value; setT(+e.target.value); }} aria-label="Timelapse position" />
      <div className="player-row">
        <button className="round-btn sm" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
          {playing ? <IconPause size={16} /> : <IconPlay size={16} />}
        </button>
        <span className="muted small">{dur ? `${Math.round(dur / (vRef.current?.playbackRate || 1))} s` : ""}</span>
        <button className="btn accent small" onClick={save}><IconShare size={18} /> Save video</button>
      </div>
      {note && <p className="muted small">{note}</p>}
    </div>
  );
}

// Plays photos at the export cadence on a canvas, decoding one ahead so playback stays smooth.
function PhotoPlayer({ workoutId, chunks, title = "workout" }) {
  const [blobs, setBlobs] = useState(null);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(null);
  const [note, setNote] = useState("");
  const canvasRef = useRef(null);
  const iRef = useRef(0);

  useEffect(() => {
    let alive = true;
    loadFrames(workoutId, chunks).then((b) => alive && setBlobs(b)).catch(() => alive && setBlobs([]));
    return () => { alive = false; };
  }, [workoutId, chunks]);

  const draw = async (n) => {
    const c = canvasRef.current, b = blobs?.[n];
    if (!c || !b) return;
    const bmp = await createImageBitmap(b);
    if (c.width !== bmp.width || c.height !== bmp.height) { c.width = bmp.width; c.height = bmp.height; }
    c.getContext("2d").drawImage(bmp, 0, 0);
    bmp.close?.();
  };

  useEffect(() => {
    if (!blobs?.length) return;
    if (!playing) { draw(iRef.current); return; }
    let raf, last = 0, busy = false, next = null;
    const tick = (t) => {
      raf = requestAnimationFrame(tick);
      if (busy || t - last < 1000 / playbackFps(blobs.length)) return;
      last = t;
      busy = true;
      const n = (iRef.current + 1) % blobs.length;
      (next ?? createImageBitmap(blobs[n])).then((bmp) => {
        const c = canvasRef.current;
        if (c) {
          if (c.width !== bmp.width || c.height !== bmp.height) { c.width = bmp.width; c.height = bmp.height; }
          c.getContext("2d").drawImage(bmp, 0, 0);
        }
        bmp.close?.();
        iRef.current = n;
        setI(n);
        next = createImageBitmap(blobs[(n + 1) % blobs.length]);
        busy = false;
      }).catch(() => { busy = false; next = null; });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [blobs, playing]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!blobs) return <div className="player empty">Loading timelapse…</div>;
  if (!blobs.length) return <div className="player empty">This timelapse isn't on this phone.</div>;

  const toggle = () => { haptic(); setPlaying((p) => !p); };
  const save = async () => {
    haptic();
    setNote("");
    setProgress(0);
    try {
      const video = await makeVideo(blobs, { onProgress: setProgress });
      const r = await shareOrDownload(video, fileName(title, video.type));
      if (r === "downloaded") setNote("Saved to your downloads.");
    } catch {
      setNote("This browser can't make the video. Try Safari or Chrome.");
    }
    setProgress(null);
  };
  const secs = Math.max(1, Math.round(blobs.length / playbackFps(blobs.length)));

  return (
    <div className="player">
      <button className="player-view" onClick={toggle} aria-label={playing ? "Pause timelapse" : "Play timelapse"}>
        <canvas ref={canvasRef} />
        <span className="glass-badge tl"><IconPlay size={13} /> Timelapse</span>
        {!playing && <span className="player-big"><IconPlay size={30} /></span>}
      </button>
      <input className="scrub" type="range" min="0" max={blobs.length - 1} value={i}
        onChange={(e) => { setPlaying(false); iRef.current = +e.target.value; setI(+e.target.value); draw(+e.target.value); }} aria-label="Timelapse position" />
      <div className="player-row">
        <button className="round-btn sm" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
          {playing ? <IconPause size={16} /> : <IconPlay size={16} />}
        </button>
        <span className="muted small">{secs} s</span>
        {canMakeVideo() && (
          <button className="btn accent small" onClick={save} disabled={progress != null}>
            <IconShare size={18} /> {progress != null ? `${Math.round(progress * 100)}%` : "Save video"}
          </button>
        )}
      </div>
      {note && <p className="muted small">{note}</p>}
    </div>
  );
}
