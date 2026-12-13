# Pose sample data

`mlkit-fitness-pose-samples.csv` comes from Google's ML Kit Android sample app:
https://github.com/googlesamples/mlkit/blob/master/android/vision-quickstart/app/src/main/assets/pose/fitness_pose_samples.csv
License: Apache 2.0 (https://github.com/googlesamples/mlkit/blob/master/LICENSE).

Each row: image name, class (`squats_up`, `squats_down`, `pushups_up`, `pushups_down`), then 33 landmarks as x, y, z in pixels.
There are about 200 samples per class.

`npm run build:samples` turns it into `src/engine/data/poseSamples.json` (pose embeddings the app compares against).
To teach the app a new exercise, add rows with new class names (for example `bench_up`, `bench_down`) and rebuild.
