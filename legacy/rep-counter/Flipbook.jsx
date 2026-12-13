import { useEffect, useMemo, useState } from "react";
import { IconPause, IconPlay } from "./icons.jsx";

// Plays timelapse frames like a flipbook: 2 frames a second captured, 12 shown a second (6x speed).
export default function Flipbook({ blobs, fps = 12, className = "", autoPlay = true }) {
  const urls = useMemo(() => blobs.map((b) => URL.createObjectURL(b)), [blobs]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);

  useEffect(() => {
    if (!playing || urls.length < 2) return;
    const id = setInterval(() => setI((n) => (n + 1) % urls.length), 1000 / fps);
    return () => clearInterval(id);
  }, [playing, urls.length, fps]);

  if (!urls.length) return <div className={"flip empty " + className}>No timelapse for this set</div>;
  return (
    <button className={"flip " + className} onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause timelapse" : "Play timelapse"}>
      <img src={urls[i]} alt="" />
      <span className="flip-state">{playing ? <IconPause size={18} /> : <IconPlay size={18} />}</span>
    </button>
  );
}
