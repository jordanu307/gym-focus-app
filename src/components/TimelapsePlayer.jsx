import { useEffect, useMemo, useState } from "react";
import { loadFrames } from "../lib/frames.js";
import { canMakeVideo, makeVideo, shareOrDownload } from "../lib/timelapse.js";
import { IconPause, IconPlay, IconShare } from "./icons.jsx";

// Plays a workout timelapse and can save it as a video.
export default function TimelapsePlayer({ workoutId, chunks, title = "workout", fps = 12 }) {
  const [blobs, setBlobs] = useState(null);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    let alive = true;
    loadFrames(workoutId, chunks).then((b) => alive && setBlobs(b)).catch(() => alive && setBlobs([]));
    return () => { alive = false; };
  }, [workoutId, chunks]);

  const urls = useMemo(() => (blobs || []).map((b) => URL.createObjectURL(b)), [blobs]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  useEffect(() => {
    if (!playing || urls.length < 2) return;
    const id = setInterval(() => setI((n) => (n + 1) % urls.length), 1000 / fps);
    return () => clearInterval(id);
  }, [playing, urls.length, fps]);

  if (!blobs) return <div className="player empty">Loading timelapse…</div>;
  if (!urls.length) return <div className="player empty">This timelapse isn't on this phone.</div>;

  const save = async () => {
    setNote("");
    setProgress(0);
    try {
      const video = await makeVideo(blobs, { fps: 24, onProgress: setProgress });
      const ext = video.type.includes("mp4") ? "mp4" : "webm";
      const name = `${title.replace(/[^\w ]+/g, "").trim() || "workout"} timelapse.${ext}`;
      const r = await shareOrDownload(video, name);
      if (r === "downloaded") setNote("Saved to your downloads.");
    } catch {
      setNote("This browser can't make the video. Try Safari or Chrome.");
    }
    setProgress(null);
  };
  const secs = Math.max(1, Math.round(urls.length / 24));

  return (
    <div className="player">
      <button className="player-view" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause timelapse" : "Play timelapse"}>
        <img src={urls[i]} alt="" />
        <span className="glass-badge tl"><IconPlay size={13} /> Timelapse</span>
        {!playing && <span className="player-big"><IconPlay size={30} /></span>}
      </button>
      <input className="scrub" type="range" min="0" max={urls.length - 1} value={i}
        onChange={(e) => { setPlaying(false); setI(+e.target.value); }} aria-label="Timelapse position" />
      <div className="player-row">
        <button className="round-btn sm" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Play"}>
          {playing ? <IconPause size={16} /> : <IconPlay size={16} />}
        </button>
        <span className="muted small">{urls.length} photos, about {secs} s as a video</span>
        {canMakeVideo() && (
          <button className="btn gold small" onClick={save} disabled={progress != null}>
            <IconShare size={18} /> {progress != null ? `${Math.round(progress * 100)}%` : "Save video"}
          </button>
        )}
      </div>
      {note && <p className="muted small">{note}</p>}
    </div>
  );
}
