// Loads Google's MediaPipe Pose Landmarker in the browser.
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
// Google hosts the models on Hugging Face now; the older storage.googleapis.com links are a fallback.
const MODELS = {
  full: [
    "https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Full/resolve/main/pose_landmarker_full.task",
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",
  ],
  lite: [
    "https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite/resolve/main/pose_landmarker_lite.task",
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
  ],
};

let cache = { kind: null, promise: null };

export function loadPose(kind = "full") {
  if (cache.kind === kind && cache.promise) return cache.promise;
  cache = { kind, promise: create(kind) };
  cache.promise.catch(() => { cache = { kind: null, promise: null }; });
  return cache.promise;
}

async function create(kind) {
  const vision = await FilesetResolver.forVisionTasks(WASM);
  let lastErr;
  for (const url of MODELS[kind]) {
    for (const delegate of ["GPU", "CPU"]) {
      try {
        return await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: url, delegate },
          runningMode: "VIDEO",
          numPoses: 2,                    // see everyone, then let the tracker pick the lifter
          minPoseDetectionConfidence: 0.6,
          minPosePresenceConfidence: 0.6,
          minTrackingConfidence: 0.6,
        });
      } catch (e) {
        lastErr = e;
      }
    }
  }
  throw lastErr || new Error("Couldn't load the pose model");
}

export const POSE_CONNECTIONS = PoseLandmarker.POSE_CONNECTIONS;
