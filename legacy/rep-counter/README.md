# Camera rep counter (retired)

Spotter v2-v3 tried to count squats from the camera with MediaPipe Pose, Google's ML Kit pose classifier
and a thigh-angle state machine. It was shelved in favor of a workout logger with timelapses, because
reliable camera rep counting in a real gym is a hard research problem.

Kept here for reference. It isn't part of the app build. To bring it back you'd need `@mediapipe/tasks-vision`
again and to wire `engine/squat.js` into a screen.
