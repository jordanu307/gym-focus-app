// Turns a saved workout's timelapse photos into one short video, then deletes the photos.
//
// Why: 510 photos take about 34 MB, but the same 17 seconds as a video take about 7 MB, because a
// video only stores what changes between pictures. So the phone keeps the video and a cover picture.
//
// It runs right after a workout is saved, and again whenever the app opens or comes back to the
// screen, so a video that couldn't finish (the app was closed, or went to the background) gets
// another try. Making a video plays the photos in real time, so 17 seconds of video take 17 seconds.
import { useSyncExternalStore } from "react";
import { deleteChunks, loadFrames, saveClip, saveCover, saveVideo } from "./frames.js";
import { canMakeVideo, filmedSeconds, makeVideos, videoSeconds } from "./timelapse.js";
import { getState, IS_DEMO, setTimelapse } from "./store.js";
import { uploadPendingClips } from "./clips.js";

const BITRATE = 3_500_000; // about 6.5 MB for 15 seconds at 1080p
// The small copy friends can watch: 540 pixels on the long side, about 1.3 MB for 15 seconds.
const CLIP = { longSide: 540, bitrate: 650_000 };
const making = new Set();
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
let running = null;

// True while this workout's video is being made (so screens can say so).
export function useMakingVideo(id) {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => making.has(id));
}

const needsVideo = (w) => w.timelapse?.chunks > 0 && !w.timelapse.video && w.timelapse.frames > 1
  // The demo's sample workouts keep their drawn photos.
  && !(IS_DEMO && String(w.id).startsWith("demo-"));

export function makePendingVideos() {
  if (running || !canMakeVideo() || typeof document === "undefined" || document.hidden) return running;
  // .finally runs after `running` is set, even when there's nothing to do and the job ends at once.
  running = (async () => {
    for (const w of getState().workouts.filter(needsVideo)) {
      if (document.hidden) break;
      await makeOne(w).catch((e) => console.warn("Spotter: the timelapse video will be made later.", e));
    }
  })().finally(() => { running = null; });
  return running;
}

async function makeOne(w) {
  making.add(w.id); emit();
  try {
    const t = w.timelapse, filmed = filmedSeconds(t);
    const blobs = await loadFrames(w.id, t.chunks);
    if (blobs.length < 2) throw new Error(`only ${blobs.length} photos found`);
    const [video, clip] = await makeVideos(blobs, [{ bitrate: BITRATE }, CLIP], { filmed, stop: () => document.hidden });
    if (!video.size) throw new Error("the recorder returned an empty video");
    // Only delete the photos once the new video opens and has a picture.
    if (!(await playable(video, videoSeconds(filmed)))) throw new Error("the new video didn't open");
    const cover = blobs[Math.min(blobs.length - 1, 6)];
    // Save the new files before deleting the photos, so nothing is lost if this stops halfway.
    await saveVideo(w.id, video);
    await saveCover(w.id, cover);
    const hasClip = clip.size > 0 && clip.size < 3_000_000;
    if (hasClip) await saveClip(w.id, clip);
    // Someone else signed in while this was being made: their list doesn't have this workout, so the video can't be noted down.
    // Keep the photos, and make it again when the owner is back.
    if (getState().workouts.find((x) => x.id === w.id)?.timelapse?.chunks !== t.chunks) throw new Error("someone else signed in, or the workout is gone");
    setTimelapse(w.id, {
      video: true, type: video.type, chunks: 0, frames: blobs.length, clip: hasClip ? "ready" : null,
      seconds: Math.round(videoSeconds(filmed) * 10) / 10, bytes: video.size + cover.size,
    });
    await deleteChunks(w.id, t.chunks);
    if (hasClip) uploadPendingClips();
  } finally {
    making.delete(w.id); emit();
  }
}

// Try again when the app comes back to the screen.
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(makePendingVideos, 1500); });
}

// Opens the video off-screen and checks it has a picture and roughly the right length.
// (Some browsers don't record a length for webm videos; a picture is enough there.)
function playable(blob, seconds) {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(blob);
    const done = (ok) => { clearTimeout(timer); URL.revokeObjectURL(url); v.removeAttribute("src"); resolve(ok); };
    const timer = setTimeout(() => done(false), 8000);
    v.muted = true;
    v.preload = "metadata";
    v.onloadedmetadata = () => done(v.videoWidth > 0 && (!Number.isFinite(v.duration) || v.duration >= seconds * 0.5));
    v.onerror = () => done(false);
    v.src = url;
  });
}
