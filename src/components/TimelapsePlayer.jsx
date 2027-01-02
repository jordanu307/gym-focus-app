import { useEffect, useRef, useState } from "react";
import { loadFrames, loadVideo } from "../lib/frames.js";
import { canMakeVideo, makeVideo, shareOrDownload, filmedSeconds, forVideo, playbackFps, paceVideo } from "../lib/timelapse.js";
import { haptic } from "../lib/haptics.js";
import { IconPlay, IconShare } from "./icons.jsx";

const fileName = (title, type) => `${title.replace(/[^\w ]+/g, "").trim() || "workout"} timelapse.${type.includes("mp4") ? "mp4" : "webm"}`;

// A workout's timelapse: it plays by itself, over and over. Tapping it pauses.
// Saved workouts have a finished video. One whose video is still being made plays its photos instead.
export default function TimelapsePlayer({ w }) {
  return w.timelapse?.video
    ? <VideoPlayer workoutId={w.id} title={w.title} />
    : <PhotoPlayer workoutId={w.id} chunks={w.timelapse?.chunks || 0} filmed={filmedSeconds(w.timelapse)} title={w.title} />;
}

function VideoPlayer({ workoutId, title = "workout" }) {
  const [blob, setBlob] = useState(undefined);
  const [url, setUrl] = useState(null);
  const [playing, setPlaying] = useState(true);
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
          onLoadedMetadata={(e) => paceVideo(e.currentTarget)} />
        {!playing && <span className="player-big"><IconPlay size={30} /></span>}
      </button>
      <div className="player-row">
        <button className="btn accent small" onClick={save}><IconShare size={18} /> Save video</button>
      </div>
      {note && <p className="muted small">{note}</p>}
    </div>
  );
}

// Plays photos at the export cadence on a canvas, decoding one ahead so playback stays smooth.
function PhotoPlayer({ workoutId, chunks, filmed, title = "workout" }) {
  const [blobs, setBlobs] = useState(null);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(null);
  const [note, setNote] = useState("");
  const canvasRef = useRef(null);
  const iRef = useRef(0);

  useEffect(() => {
    let alive = true;
    loadFrames(workoutId, chunks).then((b) => alive && setBlobs(forVideo(b, filmed))).catch(() => alive && setBlobs([]));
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
      if (busy || t - last < 1000 / playbackFps(blobs.length, filmed)) return;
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
      const video = await makeVideo(blobs, { filmed, onProgress: setProgress });
      const r = await shareOrDownload(video, fileName(title, video.type));
      if (r === "downloaded") setNote("Saved to your downloads.");
    } catch {
      setNote("This browser can't make the video. Try Safari or Chrome.");
    }
    setProgress(null);
  };

  return (
    <div className="player">
      <button className="player-view" onClick={toggle} aria-label={playing ? "Pause timelapse" : "Play timelapse"}>
        <canvas ref={canvasRef} />
        {!playing && <span className="player-big"><IconPlay size={30} /></span>}
      </button>
      <div className="player-row">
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
