# Spotter: notes for AI assistants

Read this before helping with this repo.

## What it is

A lifting app that keeps you off your phone. You prop your phone up and start a set. The app counts your reps from the camera, scores each rep, records a timelapse of the set, and runs your rest timer. Leaving the app counts as "time away" and lowers your focus score. The goal is to compete with friends each week on reps, sets, time, rep quality and focus.

The layout follows the Latent focus app (three tabs: Friends, Lift, You), but the design is its own: cast-iron greys, chalk white, bumper-plate colors per exercise, and Barlow / Barlow Condensed type.

## Stack

- React 19 + Vite, plain JavaScript (no TypeScript)
- MediaPipe Pose Landmarker (`@mediapipe/tasks-vision` 1.4.0) running in the browser
- Data saved on the phone for now: sessions in localStorage (`src/lib/store.js`), timelapse frames in IndexedDB (`src/lib/frames.js`)
- Deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`
- Installable to the home screen as a web app (`public/manifest.webmanifest`)

## Commands

- `npm install`: first time only
- `npm run dev`: run locally. Open the localhost link on your laptop. Add `?demo` to the address to drive the app with a simulated lifter (no camera).
- `npm test`: rep counter tests (simulated squats, no camera)
- `npm run build`: production build into `dist/`

Phone cameras only work on https, so test on a phone with the GitHub Pages link, not the local one.

## Files

- `src/engine/`: the rep counter. Pure JavaScript, no React, DOM or camera code.
  - `tracker.js`: picks the lifter, rejects detections that can't be a real body (like a water bottle), and stays locked on that person
  - `squat.js`: squat counting, depth and rep quality
  - `landmarks.js`: MediaPipe landmark indices and geometry helpers
  - `exercises.js`: exercise list (only squat works so far)
- `src/dev/sim.js`: fake poses of a squatting person, used by tests and `?demo`
- `src/screens/`: `Lift.jsx` (camera, sets, rest), `You.jsx` (profile, stats, sessions), `Friends.jsx` (leaderboard preview)
- `src/components/`: sheets, set review, timelapse player, icons
- `src/lib/`: storage, stats, pose model loading
- `legacy/`: the first single-file prototype, kept for reference

## How squat counting works (engine v2)

1. **Lock onto the lifter.** Every detection must pass checks: hip, knee, ankle and shoulder visible on one side; body big enough in frame; thigh/shin and torso/thigh proportions human; shoulder above hip above ankle. The biggest valid body that stays steady for 8 frames gets locked, and after that only the detection overlapping the lifter's box is used.
2. **Learn standing height.** While you stand still, it learns your leg length and standing hip height. No calibration reps.
3. **Track hip drop.** The main signal is how far the hips drop, measured in leg lengths. That works from the side or front and doesn't depend on height or distance from the phone. From the side, the knee angle is a second check.
4. **Validate each rep.** A rep needs at least 0.18 leg lengths of hip drop, knee bent at least to a quarter squat (140° interior angle) from the side, 0.5 to 12 seconds long, and the lifter tracked for at least 60% of it. Losing the lifter for over 1.5 s mid-rep cancels that rep.
5. **Score it.** Depth is where the hip ends up compared with the knee: 100% = hip level with the knee (parallel). Quality = 60% depth + 20% control on the way down + 20% consistency with earlier reps.

## Reference points

- Parallel squat: hip crease level with the top of the kneecap. Deep squat: below it. ([UNC review](https://dptportfolios.web.unc.edu/wp-content/uploads/sites/2565/2020/05/McClureC_AdvOrtho.pdf))
- Knee flexion: quarter squat about 40-50°, deeper squats 110-130° ([trial protocol citing Escamilla 2001](https://cdn.clinicaltrials.gov/large-docs/97/NCT07351097/Prot_SAP_ICF_000.pdf)). The code uses interior angles (180° = straight).
- Off-the-shelf pose models struggle in gyms because of camera angles, equipment blocking the body, lighting and clothing ([Fitness-AQA paper](https://arxiv.org/abs/2202.14019v2)).

## Datasets for adding more exercises

Use these to test each new counter: run MediaPipe over the videos, compare the counter's reps with the labeled reps, and tune. Check each license before using one in a product; many are research-only or non-commercial.

| Dataset | What's in it | Useful for |
| --- | --- | --- |
| [Penn Action](https://dreamdragon.github.io/PennAction) | 2,326 videos, 15 actions incl. bench press, squat, pull-up, push-up, clean and jerk; joints labeled every frame | Bench, pull-up, push-up |
| [Fit3D](https://fit3d.imar.ro/fit3d) | 47 exercises, 611 recordings, 4 camera angles, every rep's start and end labeled | Barbell and dumbbell lifts, rep timing |
| [RepCount](https://svip-lab.github.io/dataset/RepCount_dataset.html) | 1,041 YouTube videos incl. squats and pull-ups, start and end of every rep labeled | Testing rep counts on messy real videos |
| [Fitness-AQA](https://github.com/ParitoshParmar/Fitness-AQA) | Real gym videos of back squat, barbell row and overhead press with form errors | Form feedback, gym conditions |
| [Kaggle Workout/Exercises Video](https://huggingface.co/datasets/34data/workout-vids) | 22 exercises incl. lat pulldown, incline bench, shoulder press | Machine exercises |
| [Multi-view 7-exercise set](https://data.mendeley.com/datasets/kgbb3yn47p/3) | Phone videos filmed in a gym, good and bad form, several angles | Phone-camera conditions |

Best data of all: your own sets. Every time someone fixes a rep count after a set, that set is a labeled example.

## Rules for changes

- Keep `src/engine/` pure so it can be tested without a camera. Add a test in `tests/engine.test.js` for every bug fixed or rule changed.
- Run `npm test` after engine changes and `npm run build` before pushing.
- Explain the plan before editing, and keep changes small.
- I'm a high school student learning as I build. Explain anything new in plain words.

## Roadmap

1. Squat counter accurate on real sets (now). Track it on the You tab under "Camera count accuracy".
2. Accounts and friends with Supabase: profiles, sessions in the database, weekly leaderboard.
3. More exercises, one at a time, each tested against a dataset above.
4. Share timelapses as video.
5. React Native with Expo only if App Store features are needed (push notifications, blocking other apps).
