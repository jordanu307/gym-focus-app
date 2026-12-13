import { useEffect, useState } from "react";
import { loadCover } from "../lib/frames.js";
import { fmtDuration, workoutMs } from "../lib/stats.js";
import { IconPlay } from "./icons.jsx";

// A photo from a workout's timelapse. kind: "post" (feed), "cell" (profile grid), "mini" (activity row).
export default function Cover({ w, onOpen, kind = "post", label }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!w.timelapse?.frames) return;
    let u, alive = true;
    loadCover(w.id).then((b) => { if (b && alive) { u = URL.createObjectURL(b); setUrl(u); } }).catch(() => {});
    return () => { alive = false; if (u) URL.revokeObjectURL(u); };
  }, [w.id, w.timelapse?.frames]);
  if (!w.timelapse?.frames) return null;
  return (
    <button className={"cover " + kind} onClick={onOpen} aria-label={label || `Watch the timelapse of ${w.title}`}>
      {url ? <img src={url} alt="" /> : <span className="cover-blank" />}
      {kind !== "mini" && <span className="glass-badge">{kind === "post" && <IconPlay size={12} />}{fmtDuration(workoutMs(w))}</span>}
    </button>
  );
}

export function Avatar({ name, photo, size = 44 }) {
  if (photo) return <img className="avatar" src={photo} alt="" width={size} height={size} style={{ width: size, height: size, objectFit: "cover" }} />;
  return <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">{(name || "?")[0].toUpperCase()}</span>;
}
