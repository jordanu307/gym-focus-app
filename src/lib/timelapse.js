// Filming a workout timelapse: a photo every so often while you lift, stamped with what you're doing,
// saved in chunks. It works like the iPhone's Time-Lapse: it starts at 4 photos a second, and each
// time the limit is reached it drops every other photo and halves the pace, so storage never grows past the limit.
// How long the video is comes from videoSeconds below: 4 seconds for a quick clip, 17 for two hours or more.
// When the workout is saved, videos.js turns the photos into one small video and deletes them.
import { useCallback, useEffect, useRef, useState } from "react";
import { saveChunk, thinTimelapse } from "./frames.js";
import { drawGymScene } from "./scene.js";
import { shareFile } from "./native.js";
import { clampZoom, cropBox, findWideLens, splitZoom } from "./lens.js";

const LONG_SIDE = 1080;     // pixels on the long side of each photo (1080 × 608 for 16:9)
const QUALITY = 0.9;       // JPEG quality
const CHUNK = 20;           // photos per saved chunk
export const LONGEST = 17, SMOOTH = 30;   // seconds, and pictures a second
export const MAX_FRAMES = LONGEST * SMOOTH;   // 510 photos, about 34 MB while filming
// How long a video is for this many filmed seconds. It grows quickly at first and then levels off, so everything looks like a
// timelapse: 15 seconds of filming is 4 seconds, 1 minute is 7, 10 minutes is 12, an hour is 15 and a half, and two hours or more is 17.
export const videoSeconds = (filmed) => (filmed <= 15 ? 3 + Math.max(0, filmed) / 15 : Math.min(LONGEST, 4 + (13 * Math.log2(filmed / 15)) / Math.log2(480)));
export const filmedSeconds = (t) => (t?.frames || 0) * paceFor(t?.step || 0);
// The photos that end up in the video: evenly spaced, and never more than a screen shows smoothly.
export function forVideo(photos, filmed) {
  const most = Math.max(2, Math.round(videoSeconds(filmed) * SMOOTH));
  return photos.length <= most ? photos : Array.from({ length: most }, (_, i) => photos[Math.floor((i * photos.length) / most)]);
}
export const playbackFps = (photos, filmed) => photos / videoSeconds(filmed);
const DEMO = typeof location !== "undefined" && new URLSearchParams(location.search).has("demo");

// Older videos were made with other rules. The player alone brings them between 3 and 17 seconds; the file stays as it was.
export function paceVideo(video) {
  const d = video.duration;
  if (Number.isFinite(d) && d > 0) video.playbackRate = d < 3 ? Math.max(.25, d / 3) : Math.max(1, d / LONGEST);
}

// Seconds between photos: a quarter of a second, doubled once for every time the photos were thinned.
export function paceFor(step = 0) { return 0.25 * 2 ** step; }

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
  const [wide, setWide] = useState(false);        // this phone has a 0.5× lens on the back
  const [zoom, showZoom] = useState(1);
  const [crop, showCrop] = useState(1);
  const onRef = useRef(false);
  const lensRef = useRef(null);                    // how to reach 0.5×: { device } (another camera) or { zoom: true }
  const zoomRef = useRef({ z: 1, base: 1, crop: 1 });
  const faceRef = useRef("environment");
  const sizeRef = useRef(null);                    // every photo gets the first one's size

  const applyZoom = (z, base, by) => { zoomRef.current = { z, base, crop: by }; showZoom(z); showCrop(by); };
  const stopStream = () => {
    request.current++;
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  // Opens a camera and shows it. Returns false if someone closed, flipped or minimized in the meantime.
  const open = async (face, base, token) => {
    const device = base < 1 ? lensRef.current?.device : null;
    const stream = DEMO ? demoStream(() => zoomRef.current.base) : await navigator.mediaDevices.getUserMedia({
      video: { ...(device ? { deviceId: { exact: device } } : { facingMode: face }),
        width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false,
    });
    if (token !== request.current || !videoRef.current) { stream.getTracks().forEach(t => t.stop()); return false; }
    streamRef.current = stream;
    videoRef.current.srcObject = stream;
    await videoRef.current.play();
    if (token !== request.current) return false;
    const track = stream.getVideoTracks()[0], got = track.getSettings();
    const actual = DEMO ? face : got.facingMode || face;
    faceRef.current = actual;
    setFacing(actual);
    if (actual !== "environment") { lensRef.current = null; setWide(false); return true; }
    if (!lensRef.current) {
      const range = track.getCapabilities?.().zoom;
      if (DEMO || (range?.min <= 0.5 && range.max >= 1)) lensRef.current = { zoom: true };
      else {
        const lens = findWideLens(await navigator.mediaDevices.enumerateDevices().catch(() => []));
        if (token !== request.current) return false;
        // Some phones open on the wide lens itself. Cropping it is then the way back to 1×.
        if (lens) lensRef.current = { device: lens.deviceId, only: got.deviceId === lens.deviceId };
      }
    }
    setWide(!!lensRef.current);
    if (lensRef.current?.zoom && !DEMO) await track.applyConstraints({ advanced: [{ zoom: base }] }).catch(() => {});
    return true;
  };

  // Opening the viewfinder never starts the photos. While filming, this swaps cameras and keeps filming.
  const view = async (face = faceRef.current, z = 1, retry = false) => {
    const was = { face: faceRef.current, z: zoomRef.current.z };
    stopStream();
    const token = request.current;
    setError(""); setOpening(true);
    if (!onRef.current) setPreview(false);
    if (face !== was.face) { lensRef.current = null; setWide(false); }
    const { base, crop: by } = splitZoom(z);
    try {
      applyZoom(z, base, by);
      if (!await open(face, base, token)) return;
      if (lensRef.current?.only) applyZoom(z, 0.5, z / 0.5);
      if (!onRef.current) setPreview(true);
      setOpening(false);
    } catch (e) {
      if (request.current !== token) return;
      // A swap that fails mid-workout goes back to the camera that worked.
      if (onRef.current && !retry) return view(was.face, was.z < 1 ? 1 : was.z, true);
      stopStream(); setOpening(false); setPreview(false);
      const text = e.name === "NotAllowedError" ? "Allow camera access in your browser settings." : "Camera unavailable. Close other camera apps and try again.";
      if (onRef.current) setWarning(text); else setError(text);
    }
  };

  // live: fingers still moving. The crop follows them; the lens only changes once they let go.
  const zoomTo = async (want, live = false) => {
    if (!streamRef.current || opening) return;
    const z = clampZoom(want, !!lensRef.current), now = zoomRef.current, only = lensRef.current?.only;
    const next = only ? { base: 0.5, crop: z / 0.5 } : splitZoom(z);
    if (next.base === now.base) return applyZoom(z, next.base, next.crop);
    if (live) return applyZoom(z, now.base, Math.max(1, z / now.base));
    if (lensRef.current?.device) return view("environment", z);
    const track = streamRef.current.getVideoTracks()[0];
    try {
      if (!DEMO) {
        await track.applyConstraints({ advanced: [{ zoom: next.base }] });
        if (Math.abs((track.getSettings().zoom ?? next.base) - next.base) > 0.05) throw Error();
      }
      applyZoom(z, next.base, next.crop);
    } catch { applyZoom(1, now.base, now.base < 1 ? 2 : 1); }
  };

  const start = async () => {
    if (!preview || opening || !streamRef.current) return;
    onRef.current = true;
    setOn(true); setPreview(false); setWarning("");
    navigator.storage?.persist?.().catch(() => {});
    const est = await navigator.storage?.estimate?.().catch(() => null);
    if (est?.quota && est.quota - est.usage < 150e6) setWarning("Storage is running low.");
  };
  const stop = useCallback(async () => {
    onRef.current = false;
    setOn(false); setPreview(false); setOpening(false);
    stopStream();
    await flush();
  }, [flush]);
  const flip = () => view(faceRef.current === "user" ? "environment" : "user");

  // Coming back from another app or a phone call: the phone may have switched the camera off.
  const viewRef = useRef(view);
  viewRef.current = view;
  useEffect(() => {
    if (!on) return;
    const back = () => {
      if (document.hidden) return;
      const track = streamRef.current?.getVideoTracks()[0];
      if (!track || track.readyState === "ended") viewRef.current(faceRef.current, zoomRef.current.z);
      else videoRef.current?.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [on]);

  // Take photos at the current pace while filming.
  useEffect(() => {
    if (!on) return;
    let timer;
    const shoot = () => {
      timer = setTimeout(shoot, paceFor(stepRef.current) * 1000);
      const v = videoRef.current;
      if (busyRef.current || !v || v.readyState < 2 || !v.videoWidth) return;
      const c = (canvasRef.current ??= document.createElement("canvas"));
      if (!sizeRef.current) {
        const scale = Math.min(1, LONG_SIDE / Math.max(v.videoWidth, v.videoHeight));
        sizeRef.current = { w: Math.round(v.videoWidth * scale), h: Math.round(v.videoHeight * scale) };
      }
      const { w, h } = sizeRef.current, box = cropBox(v.videoWidth, v.videoHeight, zoomRef.current.crop, w, h);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.save();
      if (faceRef.current === "user") { g.translate(w, 0); g.scale(-1, 1); }
      g.drawImage(v, box.x, box.y, box.w, box.h, 0, 0, w, h);
      g.restore();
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
  }, [on, flush, thin]);

  // Stop filming if this screen goes away.
  useEffect(() => () => { stopStream(); flush(); }, [flush]);

  return { videoRef, preview, opening, view, wide, zoom, crop, zoomTo, on, start, stop, flip, facing, frames, step, pace: paceFor(step), error, warning, hush: () => setWarning(""), flush };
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
  g.font = '700 20px "Rubik Variable", system-ui, sans-serif';
  if (s.title) g.fillText(s.title, pad, h - 44, w - pad * 2 - 70);
  g.font = '600 15px "Rubik Variable", system-ui, sans-serif';
  g.fillStyle = "rgba(237,240,245,.78)";
  if (s.detail) g.fillText(s.detail, pad, h - 20, w - pad * 2 - 70);
  if (s.clock) {
    g.fillStyle = "#a594ff";
    g.font = '800 20px "Rubik Variable", system-ui, sans-serif';
    g.textAlign = "right";
    g.fillText(s.clock, w - pad, h - 20);
  }
  g.restore();
}

// Fake camera for ?demo: a drawn lifter doing reps, so the whole flow can be tried on a laptop.
// base: 1, or 0.5 for the wide lens.
function demoStream(base = () => 1) {
  const c = document.createElement("canvas");
  c.width = 720; c.height = 1280;
  const g = c.getContext("2d");
  const t0 = performance.now();
  let live = true;
  const draw = () => {
    if (!live || stream?.getVideoTracks()[0]?.readyState === "ended") return;
    const t = (performance.now() - t0) / 1000;
    const rep = (1 - Math.cos(t * 2.4)) / 2;
    g.save();
    const size = base() < 1 ? 1.2 : 2;   // the wide lens shows more of the room
    g.scale(size, size);
    drawGymScene(g, 720 / size, 1280 / size, "squat", rep, 0);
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

// Plays the photos into a recorder in real time (a 15 s video takes 15 s to make). filmed: how many seconds were filmed.
// stop() is checked between photos: if it returns true the video is abandoned (for example when the
// app goes to the background, where browsers slow timers down and the video would stutter).
export async function makeVideo(blobs, { filmed, bitrate = 8_000_000, onProgress, stop } = {}) {
  const [video] = await record(blobs, [{ bitrate }], { filmed, onProgress, stop });
  return video;
}

// Makes several sizes in the same pass, for example the full video and a small one to share.
// sizes: [{ bitrate, longSide? }]; a size without longSide keeps the photos' own size.
export async function makeVideos(blobs, sizes, opts = {}) {
  return record(blobs, sizes, opts);
}

async function record(all, sizes, { filmed, onProgress, stop }) {
  const blobs = forVideo(all, filmed), fps = playbackFps(blobs.length, filmed);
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
  // Kept to the clock: a slow phone skips a photo instead of making the video longer.
  const from = performance.now(), due = (i) => from + (i * 1000) / fps;
  for (let i = 0; i < blobs.length; i++) {
    if (i && i < blobs.length - 1 && performance.now() > due(i + 1)) continue;
    if (stop?.()) { await finish(); throw new Error("stopped"); }
    const bmp = i === 0 ? first : await createImageBitmap(blobs[i]);
    for (const o of outs) o.g.drawImage(bmp, 0, 0, o.c.width, o.c.height);
    bmp.close?.();
    onProgress?.((i + 1) / blobs.length);
    await new Promise((r) => setTimeout(r, Math.max(0, due(i + 1) - performance.now())));
  }
  // Hold the last photo for a moment so the recorders catch it.
  await new Promise((r) => setTimeout(r, 1000 / fps));
  await finish();
  return outs.map((o) => new Blob(o.parts, { type: type.split(";")[0] }));
}

export async function shareOrDownload(blob, name) {
  const sent = await shareFile(blob, name); // the iPhone app
  if (sent) return sent;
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
