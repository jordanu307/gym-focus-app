// Filming a workout timelapse: a photo every so often while you lift, stamped with what you're doing,
// saved in chunks. It works like the iPhone's Time-Lapse: it starts at 2 photos a second, and each
// time the limit is reached it drops every other photo and halves the pace. So a 10-minute workout and a
// 2-hour one both end up as a 7 to 15 second video, and storage never grows past the limit.
// When the workout is saved, videos.js turns the photos into one small video and deletes them.
import { useCallback, useEffect, useRef, useState } from "react";
import { saveChunk, thinTimelapse } from "./frames.js";
import { drawGymScene } from "./scene.js";

const LONG_SIDE = 1080;     // pixels on the long side of each photo (1080 × 608 for 16:9)
const QUALITY = 0.9;       // JPEG quality
const CHUNK = 20;           // photos per saved chunk
export const MAX_FRAMES = 450;   // 450 photos = a 15 second video at 30 fps (about 30 MB while filming)
// Give short sequences up to twelve seconds, with a floor of three distinct images per second.
export const playbackFps = frames => Math.max(3, frames / 12);
const DEMO = typeof location !== "undefined" && new URLSearchParams(location.search).has("demo");

// Slow down previously encoded short clips only during playback. Keep the original file.
export function paceVideo(video) {
  if (Number.isFinite(video.duration) && video.duration > 0)
    video.playbackRate = Math.min(1, Math.max(.25, video.duration / 12));
}

// Seconds between photos: half a second, doubled once for every time the photos were thinned.
export const paceFor = (step = 0) => 0.5 * 2 ** step;

export function useTimelapse({ workoutId, stamp, initial, onSaved }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const bufRef = useRef([]);
  const chunkRef = useRef(initial?.chunks || 0);
  const countRef = useRef(initial?.frames || 0);
  const bytesRef = useRef(initial?.bytes || 0);
  const stepRef = useRef(initial?.step || 0);
  const busyRef = useRef(false);
  const canvasRef = useRef(null);
  const stampRef = useRef(stamp);
  stampRef.current = stamp;
  const savedRef = useRef(onSaved);
  savedRef.current = onSaved;
  const [on, setOn] = useState(false);
  const [facing, setFacing] = useState("environment");
  const [frames, setFrames] = useState(initial?.frames || 0);
  const [step, setStep] = useState(initial?.step || 0);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");

  const report = () => savedRef.current?.({ chunks: chunkRef.current, frames: countRef.current, bytes: bytesRef.current, step: stepRef.current });

  const flush = useCallback(async () => {
    if (!bufRef.current.length) return;
    const part = bufRef.current;
    bufRef.current = [];
    const n = chunkRef.current++;
    try { await saveChunk(workoutId, n, part); } catch { setWarning("Your phone is out of space for photos. The timelapse stopped growing."); }
    report();
  }, [workoutId]); // eslint-disable-line react-hooks/exhaustive-deps

  // At the limit: save what's in memory, drop every other photo, and slow down.
  const thin = useCallback(async () => {
    busyRef.current = true;
    try {
      await flush();
      const r = await thinTimelapse(workoutId, chunkRef.current, CHUNK);
      chunkRef.current = r.chunks; countRef.current = r.frames; bytesRef.current = r.bytes;
      stepRef.current += 1;
      setStep(stepRef.current);
      setFrames(r.frames);
      report();
    } catch { /* keep filming even if thinning failed */ }
    busyRef.current = false;
  }, [flush, workoutId]); // eslint-disable-line react-hooks/exhaustive-deps

  const request = useRef(0);
  const [preview, setPreview] = useState(false);
  const [opening, setOpening] = useState(false);
  const [lens, setLens] = useState(null);
  const [wide, setWide] = useState(false);

  const stopStream = () => {
    request.current++;
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  // Opening the viewfinder never starts the frame timer. Ignore stale camera
  // requests when someone closes, flips or minimizes before permission returns.
  const view = async (face = facing, device = null) => {
    stopStream();
    const token = request.current;
    setError(""); setOpening(true); setPreview(false); setWide(false); setLens(null);
    try {
      const stream = DEMO ? demoStream() : await navigator.mediaDevices.getUserMedia({
        video: { ...(device ? { deviceId: { exact: device } } : { facingMode: face }),
          width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false,
      });
      if (token !== request.current || !videoRef.current) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      if (token !== request.current) return;
      const track = stream.getVideoTracks()[0];
      const actual = track.getSettings().facingMode || face;
      setFacing(actual);
      setPreview(true);
      const range = track.getCapabilities?.().zoom;
      if (actual === "environment" && !DEMO) {
        if (range?.min <= 0.5 && range.max >= 1) setLens({ zoom: true });
        else {
          const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
          const ultra = devices.find(d => d.kind === "videoinput" && /ultra[ -]?wide|0[.,]5[x×]/i.test(d.label) && !/front|facetime/i.test(d.label));
          if (ultra && token === request.current) {
            setLens({ device: ultra.deviceId });
            setWide(track.getSettings().deviceId === ultra.deviceId);
          }
        }
      }
    } catch (e) {
      if (request.current !== token) return;
      stopStream(); setOpening(false); setPreview(false);
      setError(e.name === "NotAllowedError" ? "Allow camera access in your browser settings." : "Camera unavailable. Close other camera apps and try again.");
    } finally { if (token === request.current) setOpening(false); }
  };
  const zoom = async () => {
    if (!lens || on || opening) return;
    if (lens.device) return view("environment", wide ? null : lens.device);
    const track = streamRef.current?.getVideoTracks()[0];
    const value = wide ? 1 : 0.5;
    try {
      await track.applyConstraints({ advanced: [{ zoom: value }] });
      if (track.getSettings().zoom !== value) throw Error();
      setWide(!wide); setError("");
    } catch { setError("This camera couldn’t change zoom."); }
  };
  const start = async () => {
    if (!preview || opening || !streamRef.current) return;
    setOn(true); setPreview(false);
    navigator.storage?.persist?.().catch(() => {});
    const est = await navigator.storage?.estimate?.().catch(() => null);
    if (est?.quota && est.quota - est.usage < 150e6) setWarning("Storage is running low.");
  };
  const stop = useCallback(async () => {
    setOn(false); setPreview(false); setOpening(false); setLens(null);
    stopStream();
    await flush();
  }, [flush]);
  const flip = () => view(facing === "user" ? "environment" : "user");

  // Take photos at the current pace while filming.
  useEffect(() => {
    if (!on) return;
    let timer;
    const shoot = () => {
      timer = setTimeout(shoot, paceFor(stepRef.current) * 1000);
      const v = videoRef.current;
      if (busyRef.current || !v || v.readyState < 2 || !v.videoWidth) return;
      const c = (canvasRef.current ??= document.createElement("canvas"));
      const scale = Math.min(1, LONG_SIDE / Math.max(v.videoWidth, v.videoHeight));
      const w = Math.round(v.videoWidth * scale), h = Math.round(v.videoHeight * scale);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      if (facing === "user") { g.save(); g.translate(w, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, w, h); g.restore(); }
      else g.drawImage(v, 0, 0, w, h);
      drawStamp(g, w, h, stampRef.current?.());
      c.toBlob((b) => {
        if (!b) return;
        bufRef.current.push(b);
        countRef.current++;
        bytesRef.current += b.size;
        setFrames(countRef.current);
        if (countRef.current >= MAX_FRAMES) thin();
        else if (bufRef.current.length >= CHUNK) flush();
      }, "image/jpeg", QUALITY);
    };
    timer = setTimeout(shoot, 300);
    return () => clearTimeout(timer);
  }, [on, facing, flush, thin]);

  // Stop filming if this screen goes away.
  useEffect(() => () => { stopStream(); flush(); }, [flush]);

  return { videoRef, preview, opening, view, lens, zoom, wide, on, start, stop, flip, facing, frames, step, pace: paceFor(step), error, warning, flush };
}

export function drawStamp(g, w, h, s) {
  if (!s) return;
  const pad = 16;
  g.save();
  const grad = g.createLinearGradient(0, h - 110, 0, h);
  grad.addColorStop(0, "rgba(11,12,15,0)");
  grad.addColorStop(1, "rgba(11,12,15,.72)");
  g.fillStyle = grad;
  g.fillRect(0, h - 110, w, 110);
  g.fillStyle = "#edf0f5";
  g.font = '700 20px "Archivo Variable", system-ui, sans-serif';
  if (s.title) g.fillText(s.title, pad, h - 44, w - pad * 2 - 70);
  g.font = '600 15px "Archivo Variable", system-ui, sans-serif';
  g.fillStyle = "rgba(237,240,245,.78)";
  if (s.detail) g.fillText(s.detail, pad, h - 20, w - pad * 2 - 70);
  if (s.clock) {
    g.fillStyle = "#a594ff";
    g.font = '800 20px "Archivo Variable", system-ui, sans-serif';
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
    if (!live || stream?.getVideoTracks()[0]?.readyState === "ended") return;
    const t = (performance.now() - t0) / 1000;
    g.save(); g.scale(2, 2);
    drawGymScene(g, 360, 640, "squat", (1 - Math.cos(t * 2.4)) / 2, 0);
    g.restore();
    requestAnimationFrame(draw);
  };
  const stream = c.captureStream(30);
  draw();
  stream.getTracks()[0].addEventListener("ended", () => { live = false; });
  return stream;
}

// ---------- Making a video ----------
const TYPES = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];

export const canMakeVideo = () => typeof MediaRecorder !== "undefined" && TYPES.some((t) => MediaRecorder.isTypeSupported?.(t));

// Plays the photos into a recorder in real time (a 15 s video takes 15 s to make).
// stop() is checked between photos: if it returns true the video is abandoned (for example when the
// app goes to the background, where browsers slow timers down and the video would stutter).
export async function makeVideo(blobs, { fps = playbackFps(blobs.length), bitrate = 8_000_000, onProgress, stop } = {}) {
  const [video] = await record(blobs, [{ bitrate }], { fps, onProgress, stop });
  return video;
}

// Makes several sizes in the same pass, for example the full video and a small one to share.
// sizes: [{ bitrate, longSide? }]; a size without longSide keeps the photos' own size.
export async function makeVideos(blobs, sizes, opts = {}) {
  return record(blobs, sizes, { fps: playbackFps(blobs.length), ...opts });
}

async function record(blobs, sizes, { fps, onProgress, stop }) {
  const type = TYPES.find((t) => MediaRecorder.isTypeSupported?.(t));
  const first = await createImageBitmap(blobs[0]);
  const outs = sizes.map(({ bitrate, longSide }) => {
    const scale = longSide ? Math.min(1, longSide / Math.max(first.width, first.height)) : 1;
    const c = document.createElement("canvas");
    // Even sizes keep video encoders happy.
    c.width = Math.round((first.width * scale) / 2) * 2;
    c.height = Math.round((first.height * scale) / 2) * 2;
    const g = c.getContext("2d");
    g.drawImage(first, 0, 0, c.width, c.height);
    const stream = c.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: bitrate });
    const parts = [];
    rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
    const done = new Promise((r) => (rec.onstop = r));
    return { c, g, stream, rec, parts, done };
  });
  const finish = async () => {
    outs.forEach((o) => o.rec.stop());
    await Promise.all(outs.map((o) => o.done));
    outs.forEach((o) => o.stream.getTracks().forEach((t) => t.stop()));
  };
  outs.forEach((o) => o.rec.start());
  for (let i = 0; i < blobs.length; i++) {
    if (stop?.()) { await finish(); throw new Error("stopped"); }
    const bmp = i === 0 ? first : await createImageBitmap(blobs[i]);
    for (const o of outs) o.g.drawImage(bmp, 0, 0, o.c.width, o.c.height);
    bmp.close?.();
    onProgress?.((i + 1) / blobs.length);
    await new Promise((r) => setTimeout(r, 1000 / fps));
  }
  // Hold the last photo for a moment so the recorders catch it.
  await new Promise((r) => setTimeout(r, 1000 / fps));
  await finish();
  return outs.map((o) => new Blob(o.parts, { type: type.split(";")[0] }));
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
