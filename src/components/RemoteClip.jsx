import { paceVideo } from "../lib/timelapse.js";
import { useEffect, useRef, useState } from "react";
import { clipUrl } from "../lib/clips.js";
import { IconPlay } from "./icons.jsx";

// A friend's shared clip. Like your own timelapses in the feed, it starts playing (muted, looping)
// once it's mostly on screen and pauses when you scroll away. Tap to pause or play.
export default function RemoteClip({ path, className = "" }) {
  const boxRef = useRef(null);
  const vidRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [url, setUrl] = useState(null);
  const [paused, setPaused] = useState(() => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [pos, setPos] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.intersectionRatio >= 0.6), { threshold: [0, 0.6, 1] });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Only ask for the video once it's actually on screen, so scrolling past doesn't download it.
  useEffect(() => {
    if (!visible || url || failed) return;
    clipUrl(path).then((u) => (u ? setUrl(u) : setFailed(true)));
  }, [visible, url, failed, path]);

  useEffect(() => {
    const v = vidRef.current;
    if (!v) return;
    if (visible && !paused) v.play().catch(() => {}); else v.pause();
  }, [visible, paused, url]);

  if (failed) return null;
  return (
    <div ref={boxRef} className={"cover post auto clip " + className} onClick={(e) => { e.stopPropagation(); setPaused((p) => !p); }}
      role="button" aria-label={paused ? "Play timelapse" : "Pause timelapse"}>
      {url && <video onLoadedMetadata={e => paceVideo(e.currentTarget)} ref={vidRef} src={url} muted playsInline loop preload="metadata"
        onTimeUpdate={(e) => { const v = e.currentTarget; if (v.duration) setPos(v.currentTime / v.duration); }} />}
      {paused && <span className="player-big"><IconPlay size={28} /></span>}
      {url && <span className="auto-bar"><i style={{ width: `${100 * pos}%` }} /></span>}
    </div>
  );
}
