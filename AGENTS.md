# Spotter: notes for AI assistants

Read this before helping with this repo.

## What it is

A workout tracker with a timelapse camera. You log lifts (exercises, sets, weight, reps), prop your phone up so it films a timelapse while you log, and get a grade at the end. Friends and a weekly leaderboard come with accounts.

Camera rep counting was tried in v2 and v3 and retired because it was too unreliable in a real gym. That code lives in `legacy/rep-counter/` and is not part of the app.

## Stack

- React 19 + Vite, plain JavaScript (no TypeScript)
- Saved on the phone for now: workouts, routines, custom exercises and settings in localStorage (`src/lib/store.js`); timelapse photos in IndexedDB (`src/lib/frames.js`)
- Deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`
- Installable to the home screen as a web app (`public/manifest.webmanifest`)
- Only three runtime packages: react, react-dom and the Archivo font (Fontsource, SIL Open Font License, bundled into the app). The app makes no requests to other servers.

## Commands

- `npm install`: first time only
- `npm run dev`: run locally. Add `?demo` for sample workouts, sample friends and a fake camera (kept separate from real data). `/dev/patterns.html` shows every exercise animation.
- `npm test`: tests for the workout math and the grade (`tests/`)
- `npm run build`: production build into `dist/`
- `npm run import-exercises`: rebuild `src/data/library.js` from free-exercise-db

Phone cameras only work on https, so test filming on a phone with the GitHub Pages link.

## Files

- `src/App.jsx`: three tabs (Home, Workout, Profile), a stack of full screens on top, the live workout overlay and its minimized bar
- `src/screens/`
  - `Home.jsx`: this week, leaderboard card, feed of workouts with grades
  - `Leaderboard.jsx`: weekly board by grade, volume, workouts or focus
  - `Activity.jsx`: your records and streak
  - `Calendar.jsx`: month view of the days you trained
  - `WorkoutTab.jsx`: start a workout, routines, routine editor
  - `ActiveWorkout.jsx`: the live workout: camera, exercise cards and sets table, rest timer with alerts, screen dimming, finish with grade
  - `WorkoutDetail.jsx`: a finished workout: timelapse, grade with breakdown, records, sets with rest times
  - `ExerciseDetail.jsx`: animation, how-to cues, records, progress chart, history
  - `Profile.jsx`: you, this-week card, 12-week chart, timelapse grid, Edit profile (name, username, photo)
  - `Settings.jsx`: units, goals, timers, camera, dimming, haptics, storage, export
- `src/components/`: `Sheet` (bottom sheets and the `Screen` layer), `ExercisePicker` (pick, browse, create), `Motion` (animated exercise figure) and `Thumb`, `HowTo` (cues), `Grade`, `TimelapsePlayer`, `Cover`, `Charts`, `icons` (also the logo)
- `src/data/exercises.js`: the curated list (stable ids) plus `library.js` (generated). `patterns.js` matches each exercise to a movement and holds the two poses the figure animates between.
- `src/lib/stats.js`: volume, previous sets, records, PRs, Epley 1RM, weekly totals, streaks, unit conversion
- `src/lib/grade.js`: the workout grade and the research behind it (see comments)
- `src/lib/timelapse.js`: `useTimelapse` (iPhone-style pacing and the 720-photo limit), `makeVideo`, `shareOrDownload`
- `src/lib/haptics.js`: tap feedback and the rest chime; `src/lib/friends.js`: leaderboard rows (sample friends only in demo)

## Design

Graphite and chalk with one violet signal color (`--accent`); amber for records, green for finished sets, red only for the record button. Archivo for everything: stretched wide and heavy (`font-stretch: 125%`) for titles and big numbers, normal width for the rest. Each muscle group has a color (`--m-chest` and so on) used for dots, the exercise figures and chart stacks. Buttons give way slightly when pressed, and important taps buzz on phones that allow it.

## Data model

```
workout = { id, title, startedAt, endedAt, unit: "lb" | "kg", notes, routineId, plannedSets,
  exercises: [{ key, exId, notes, restSec,
    sets: [{ key, type: "normal" | "warmup" | "drop" | "failure", weight, reps, seconds, done, doneAt }] }],
  timelapse: { chunks, frames, bytes, step } | null }
routine = { id, name, exercises: [{ exId, restSec, sets: [{ type }] }] }
```

- Weights are stored in the unit the workout was logged in; `convert()` handles display in the other unit.
- Warm-up sets don't count toward volume or records. Only ticked-off sets are saved when a workout finishes.
- Previous values come from the most recent earlier workout with that exercise. Empty boxes use them when you tick a set.

## Rules for changes

- Keep math in `src/lib/stats.js` or `src/lib/grade.js` and add a test in `tests/` when you change it.
- Safety: don't add a package, script or data file from the internet without checking who made it, its license, and what it does. Prefer writing a few lines yourself. Never load scripts from other sites at runtime.
- Run `npm test` and `npm run build` before pushing.
- Explain the plan before editing, and keep changes small.
- I'm a high school student learning as I build. Explain anything new in plain words.

## Roadmap

1. Workout tracker with timelapses (now)
2. Accounts with Supabase Auth and "Sign in with Google" (no passwords stored by us), then friends: profiles, workouts in the database, follow friends, their workouts and timelapses in the feed, real leaderboard, kudos
3. Weekly leaderboards with friends (volume, sets, workouts, time)
4. Maybe later: suggest which exercise you're doing from the timelapse (see `legacy/rep-counter/` for the pose work already done)
5. React Native with Expo only if App Store features are needed (push notifications, Live Activities)
