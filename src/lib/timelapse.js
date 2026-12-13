// Filming a workout timelapse: one small photo every few seconds while you lift, stamped with
// what you're doing, saved in chunks. Plus turning those photos into a video you can share.
import { useCallback, useEffect, useRef, useState } from "react";
import { saveChunk } from "./frames.js";
import { drawGymScene } from "./scene.js";

const WIDTH = 360;          // frame width in pixels (portrait frames are 360 × 640)
const QUALITY = 0.6;        // JPEG quality
const CHUNK = 20;           // frames per saved chunk
const DEMO = typeof location !== "undefined" && new URLSearchParams(location.search).has("demo");

export function useTimelapse({ workoutId, intervalSec, stamp, initial, onSaved }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const bufRef = useRef([]);
  const chunkRef = useRef(initial?.chunks || 0);
  const countRef = useRef(initial?.frames || 0);
  const canvasRef = useRef(null);
  const stampRef = useRef(stamp);
  stampRef.current = stamp;
  const savedRef = useRef(onSaved);
  savedRef.current = onSaved;
  const [on, setOn] = useState(false);
  const [facing, setFacing] = useState("environment");
  const [frames, setFrames] = useState(initial?.frames || 0);
  const [error, setError] = useState("");

  const flush = useCallback(async () => {
    if (!bufRef.current.length) return;
    const part = bufRef.current;
    bufRef.current = [];
    const n = chunkRef.current++;
    try { await saveChunk(workoutId, n, part); } catch { /* storage full: lose this chunk */ }
    savedRef.current?.({ chunks: chunkRef.current, frames: countRef.current });
  }, [workoutId]);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const start = useCallback(async (face = facing) => {
    setError("");
    try {
      stopStream();
      const stream = DEMO ? demoStream() : await navigator.mediaDevices.getUserMedia({
        video: { facingMode: face, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false,
      });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setOn(true);
    } catch (e) {
      setError(e?.name === "NotAllowedError"
        ? "Camera access is off. Allow it for this site in Settings, then try again."
        : "Couldn't start the camera. Close other apps using it and try again.");
    }
  }, [facing]);

  const stop = useCallback(async () => {
    setOn(false);
    stopStream();
    await flush();
  }, [flush]);

  const flip = () => {
    const f = facing === "user" ? "environment" : "user";
    setFacing(f);
    if (on) start(f);
  };

  // Take a frame every few seconds while filming.
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => {
      const v = videoRef.current;
      if (!v || v.readyState < 2 || !v.videoWidth) return;
      const c = (canvasRef.current ??= document.createElement("canvas"));
      const w = WIDTH, h = Math.round((WIDTH * v.videoHeight) / v.videoWidth);
      c.width = w; c.height = h;
      const g = c.getContext("2d");
      if (facing === "user") { g.save(); g.translate(w, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, w, h); g.restore(); }
      else g.drawImage(v, 0, 0, w, h);
      drawStamp(g, w, h, stampRef.current?.());
      c.toBlob((b) => {
        if (!b) return;
        bufRef.current.push(b);
        countRef.current++;
        setFrames(countRef.current);
        if (bufRef.current.length >= CHUNK) flush();
      }, "image/jpeg", QUALITY);
    }, intervalSec * 1000);
    return () => clearInterval(id);
  }, [on, intervalSec, facing, flush]);

  // Stop filming if this screen goes away.
  useEffect(() => () => { stopStream(); flush(); }, [flush]);

  return { videoRef, on, start, stop, flip, facing, frames, error, flush };
}

export function drawStamp(g, w, h, s) {
  if (!s) return;
  const pad = 16;
  g.save();
  const grad = g.createLinearGradient(0, h - 110, 0, h);
  grad.addColorStop(0, "rgba(14,13,12,0)");
  grad.addColorStop(1, "rgba(14,13,12,.72)");
  g.fillStyle = grad;
  g.fillRect(0, h - 110, w, 110);
  g.fillStyle = "#f3eee3";
  g.font = '700 20px Figtree, system-ui, sans-serif';
  if (s.title) g.fillText(s.title, pad, h - 44, w - pad * 2 - 70);
  g.font = '600 15px Figtree, system-ui, sans-serif';
  g.fillStyle = "rgba(243,238,227,.78)";
  if (s.detail) g.fillText(s.detail, pad, h - 20, w - pad * 2 - 70);
  if (s.clock) {
    g.fillStyle = "#e8c766";
    g.font = '800 20px Figtree, system-ui, sans-serif';
    g.textAlign = "right";
    g.fillText(s.clock, w - pad, h - 20);
  }
  g.restore();
}

// Fake camera for ?demo: a drawn lifter doing reps, so the whole flow can be tried on a laptop.
function demoStream() {
  const c = document.createElement("canvas");
  c.width = 720; c.height = 1280;
  const g = c.getContext("2d");
  const t0 = performance.now();
  let live = true;
  const draw = () => {
    if (!live) return;
    const t = (performance.now() - t0) / 1000;
    g.save(); g.scale(2, 2);
    drawGymScene(g, 360, 640, "squat", (1 - Math.cos(t * 2.4)) / 2, 0);
    g.restore();
    requestAnimationFrame(draw);
  };
  draw();
  const stream = c.captureStream(30);
  stream.getTracks()[0].addEventListener("ended", () => { live = false; });
  return stream;
}

// ---------- Making a video ----------
const TYPES = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];

export const canMakeVideo = () => typeof MediaRecorder !== "undefined" && TYPES.some((t) => MediaRecorder.isTypeSupported?.(t));

export async function makeVideo(blobs, { fps = 24, onProgress } = {}) {
  const type = TYPES.find((t) => MediaRecorder.isTypeSupported?.(t));
  const first = await createImageBitmap(blobs[0]);
  const c = document.createElement("canvas");
  c.width = first.width; c.height = first.height;
  const g = c.getContext("2d");
  g.drawImage(first, 0, 0);
  const stream = c.captureStream(fps);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 3_000_000 });
  const parts = [];
  rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const done = new Promise((r) => (rec.onstop = r));
  rec.start();
  for (let i = 0; i < blobs.length; i++) {
    const bmp = i === 0 ? first : await createImageBitmap(blobs[i]);
    g.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close?.();
    onProgress?.((i + 1) / blobs.length);
    await new Promise((r) => setTimeout(r, 1000 / fps));
  }
  rec.stop();
  await done;
  return new Blob(parts, { type: type.split(";")[0] });
}

export async function shareOrDownload(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return "shared"; } catch { /* cancelled */ return "cancelled"; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return "downloaded";
}
