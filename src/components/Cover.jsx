import { useEffect, useState } from "react";
import { loadCover } from "../lib/frames.js";
import { fmtDuration, workoutMs } from "../lib/stats.js";
import { safePicture } from "../lib/clean.js";
import { IconPlay, IconUsers, IconImage } from "./icons.jsx";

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
  const shared = w.visibility !== "private" && w.timelapse.clip === "shared" && new Date(w.timelapse.clipUntil) > Date.now();
  const still = w.timelapse.frames === 1 && !w.timelapse.video;
  return (
    <button className={"cover " + kind} onClick={onOpen} aria-label={label || `${still ? "Cover" : "Timelapse"} of ${w.title}${shared ? ", shared with friends" : ""}`}>
      {url ? <img src={url} alt="" /> : <span className="cover-blank" />}
      {kind === "cell" && <span className="media-type">{shared ? <IconUsers size={14} /> : still ? <IconImage size={14} /> : <IconPlay size={13} />}</span>}
      {kind === "cell" && <span className="glass-badge">{fmtDuration(workoutMs(w))}</span>}
    </button>
  );
}

// Without a photo you get your first letter on a color: the one you picked, or one that goes with your name.
export const AVATAR_COLORS = ["violet", "blue", "teal", "green", "orange", "pink"];
export function Avatar({ name, photo, size = 44, color }) {
  photo = safePicture(photo);
  if (photo) return <img className="avatar" src={photo} alt="" width={size} height={size} style={{ width: size, height: size, objectFit: "cover" }} />;
  const letter = (name || "?").trim()[0] || "?";
  const pick = color || AVATAR_COLORS[[...(name || "?")].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  return <span className={"avatar av-" + pick} style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">{letter.toUpperCase()}</span>;
}
