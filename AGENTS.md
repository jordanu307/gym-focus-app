# Spotter: notes for AI assistants

Read this before helping with this repo.

## What it is

A workout tracker in the style of Hevy, plus a timelapse camera in the spirit of Latent. You log your lifts (exercises, sets, weight, reps) and, if you want, prop your phone up so it films a timelapse of the whole workout while you log. The goal later is to follow friends, see their workouts and timelapses, and compete.

Camera rep counting was tried in v2 and v3 and retired because it was too unreliable in a real gym. That code lives in `legacy/rep-counter/` and is not part of the app.

## Stack

- React 19 + Vite, plain JavaScript (no TypeScript)
- Saved on the phone for now: workouts, routines, custom exercises and settings in localStorage (`src/lib/store.js`); timelapse photos in IndexedDB (`src/lib/frames.js`)
- Deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`
- Installable to the home screen as a web app (`public/manifest.webmanifest`)

## Commands

- `npm install`: first time only
- `npm run dev`: run locally. Add `?demo` to the address for sample workouts, routines and a fake camera (kept separate from real data).
- `npm test`: tests for the workout math (`tests/stats.test.js`)
- `npm run build`: production build into `dist/`

Phone cameras only work on https, so test filming on a phone with the GitHub Pages link.

## Files

- `src/App.jsx`: three tabs (Home, Workout, Profile), a stack of full screens on top of them, the live workout overlay and its minimized bar
- `src/screens/`
  - `Home.jsx`: this week's days, feed of finished workouts (friends' workouts will join it)
  - `Activity.jsx`: your records and streak (kudos and comments join later)
  - `Calendar.jsx`: month view of the days you trained, streak and rest days
  - `WorkoutTab.jsx`: start an empty workout, routines, routine editor
  - `ActiveWorkout.jsx`: the live workout: timer, volume and sets, camera panel, exercise cards with sets table, set types, rest timer, finish
  - `WorkoutDetail.jsx`: a finished workout with its timelapse, records and sets
  - `ExerciseDetail.jsx`: records, progress chart and history for one exercise
  - `Profile.jsx`: totals, this-week card, 12-week chart, timelapse grid, dashboard, settings
- `src/components/`: `Sheet` (bottom sheets and the `Screen` full-page layer), `ExercisePicker` (pick or browse exercises, custom exercises), `TimelapsePlayer` (play, scrub, save as video), `Cover` (timelapse cover photo, avatar), `Thumb` (round exercise picture), `Charts`, `icons`
- `src/lib/scene.js` and `src/lib/demoFrames.js`: a drawn gym scene used only by `?demo` for the fake camera and sample timelapses
- `src/data/exercises.js`: built-in exercise library. `kind` is `weight` (weight × reps), `reps` (bodyweight) or `time` (seconds)
- `src/lib/stats.js`: volume, previous sets, records, PRs, Epley 1RM, weekly totals, streaks, unit conversion. Pure functions, tested.
- `src/lib/timelapse.js`: `useTimelapse` (takes a photo every N seconds, stamps it with the current exercise, set and time, saves chunks of 20 to IndexedDB), `makeVideo` (MediaRecorder on a canvas), `shareOrDownload`

## Design

Latent's look with Hevy's layout. Keep new screens in this style:
- Colors live in `:root` in `src/styles.css`: warm black background, cream text, gold (`--gold`) for the main action on a screen, green only for completed sets. Each muscle group has its own color (`--m-chest` and so on), used for dots, exercise pictures and chart stacks.
- Type: Instrument Serif for page titles (with the small gold dot after them) and big numbers; Figtree for everything else.
- Buttons are rounded (16px) or pills; controls over the camera are dark glass. The tab bar floats at the bottom.

## Data model

```
workout = { id, title, startedAt, endedAt, unit: "lb" | "kg", notes, routineId,
  exercises: [{ key, exId, notes, restSec,
    sets: [{ key, type: "normal" | "warmup" | "drop" | "failure", weight, reps, seconds, done }] }],
  timelapse: { chunks, frames, intervalSec } | null }
routine = { id, name, exercises: [{ exId, restSec, sets: [{ type }] }] }
```

- Weights are stored in the unit the workout was logged in; `convert()` handles display in the other unit.
- Warm-up sets don't count toward volume or records. Only ticked-off sets are saved when a workout finishes.
- Previous values come from the most recent earlier workout with that exercise. Empty boxes use them when you tick a set.

## Rules for changes

- Keep math in `src/lib/stats.js` and add a test in `tests/stats.test.js` when you change it.
- Run `npm test` and `npm run build` before pushing.
- Explain the plan before editing, and keep changes small.
- I'm a high school student learning as I build. Explain anything new in plain words.

## Roadmap

1. Workout tracker with timelapses (now)
2. Accounts and friends with Supabase: profiles, workouts in the database, follow friends, feed of their workouts and timelapses, likes and comments
3. Weekly leaderboards with friends (volume, sets, workouts, time)
4. Maybe later: suggest which exercise you're doing from the timelapse (see `legacy/rep-counter/` for the pose work already done)
5. React Native with Expo only if App Store features are needed (push notifications, Live Activities)
