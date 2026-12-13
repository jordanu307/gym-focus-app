// A timelapse in the feed that plays by itself when you scroll to it, like Instagram or TikTok,
// and stops when it scrolls away. Tap to pause. Only the post that's mostly on screen plays.
import { useEffect, useRef, useState } from "react";
import { loadCover, loadFrames } from "../lib/frames.js";
import { VIDEO_FPS } from "../lib/timelapse.js";
import { fmtDuration, workoutMs } from "../lib/stats.js";
import { haptic } from "../lib/haptics.js";
import { IconPause, IconPlay } from "./icons.jsx";

const REDUCED = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function AutoPlayer({ w }) {
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const [cover, setCover] = useState(null);
  const [blobs, setBlobs] = useState(null);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(REDUCED);
  const [started, setStarted] = useState(false);
  const [pos, setPos] = useState(0);

  useEffect(() => {
    let u, alive = true;
    loadCover(w.id).then((b) => { if (b && alive) { u = URL.createObjectURL(b); setCover(u); } }).catch(() => {});
    return () => { alive = false; if (u) URL.revokeObjectURL(u); };
  }, [w.id]);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.intersectionRatio >= 0.6), { threshold: [0, 0.6, 1] });
    if (boxRef.current) io.observe(boxRef.current);
    return () => io.disconnect();
  }, []);

  const playing = inView && !paused;

  // Load the photos the first time it plays.
  useEffect(() => {
    if (!playing || blobs) return;
    loadFrames(w.id, w.timelapse.chunks).then(setBlobs).catch(() => setBlobs([]));
  }, [playing, blobs, w.id, w.timelapse.chunks]);

  useEffect(() => {
    if (!playing || !blobs?.length) return;
    let raf, last = 0, busy = false, i = pos, next = null;
    const tick = (t) => {
      raf = requestAnimationFrame(tick);
      if (busy || t - last < 1000 / VIDEO_FPS) return;
      last = t;
      busy = true;
      const n = (i + 1) % blobs.length;
      (next ?? createImageBitmap(blobs[n])).then((bmp) => {
        const c = canvasRef.current;
        if (c) {
          if (c.width !== bmp.width || c.height !== bmp.height) { c.width = bmp.width; c.height = bmp.height; }
          c.getContext("2d").drawImage(bmp, 0, 0);
          setStarted(true);
        }
        bmp.close?.();
        i = n;
        if (n % 6 === 0) setPos(n);
        next = createImageBitmap(blobs[(n + 1) % blobs.length]);
        busy = false;
      }).catch(() => { busy = false; next = null; });
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); setPos(i); };
  }, [playing, blobs]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <button ref={boxRef} className="cover post auto" onClick={() => { haptic(); setPaused((p) => !p); }}
      aria-label={playing ? `Pause the timelapse of ${w.title}` : `Play the timelapse of ${w.title}`}>
      {cover ? <img src={cover} alt="" /> : <span className="cover-blank" />}
      <canvas ref={canvasRef} style={{ opacity: started ? 1 : 0 }} />
      <span className="glass-badge">{playing ? <IconPause size={12} /> : <IconPlay size={12} />}{fmtDuration(workoutMs(w))}</span>
      {blobs?.length > 0 && <span className="auto-bar"><i style={{ width: `${(100 * pos) / Math.max(1, blobs.length - 1)}%` }} /></span>}
    </button>
  );
}
