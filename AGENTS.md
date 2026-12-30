# Spotter: notes for AI assistants

Read this before helping with this repo.

## What it is

A workout tracker with a timelapse camera. You log lifts (exercises, sets, weight, reps), prop your phone up so it films a timelapse while you log, and get a grade at the end. Friends and a weekly leaderboard come with accounts.

Camera rep counting was tried in v2 and v3 and retired because it was too unreliable in a real gym. That code lives in `legacy/rep-counter/` and is not part of the app.

## Stack

- React 19 + Vite, plain JavaScript (no TypeScript)
- Saved on the phone for now: workouts, routines, custom exercises and settings in localStorage (`src/lib/store.js`); timelapses in IndexedDB (`src/lib/frames.js`): photos while filming, then one short video, a small clip for friends and a cover picture once the workout is saved
- Deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`
- Installable to the home screen as a web app (`public/manifest.webmanifest`)
- Runtime packages: react, react-dom, Three.js (loaded locally on request), the Archivo font (Fontsource, SIL Open Font License, bundled into the app) and @supabase/supabase-js (Supabase's official library, MIT; all its dependencies are Supabase's own). The 3D viewer runs locally. The video player can load an isolated YouTube frame on a tap.
- Accounts: Supabase Auth with Sign in with Google (Google Cloud project "Spotter", client "Spotter web"). Database tables and their rules (row level security) are in `supabase/migrations/`. Free plan, no card on file, so it can never bill: at its limits it restricts instead.
- Shared clips: Supabase Storage bucket `clips` (private, 3 MB per file, mp4/webm only). Each file lives at `<user id>/<workout id>.mp4`. Friends can watch it for 7 days after the workout; after that, or when the workout is made private or deleted, the app removes it. You keep at most 10 online, and the Storage rules allow at most 12.

## Accounts and services

- Supabase project `spotter` (ref `lznnwetlyyshqgngfgef`, region `us-east-1`) runs on the free plan with no card. Hitting a limit restricts usage. The publishable key in `src/lib/supabase.js` is public by design.
- The three existing migrations for accounts, account deletion and shared clips are already live. Different timestamps in Supabase history are expected. Never edit or rerun them. Put database changes in a new migration under `supabase/migrations/`. Jordan and Claude apply it together. ChatGPT needs no database access.
- Google is the only sign-in method. Supabase email sign-in is off. Google Cloud project “Spotter” uses OAuth client “Spotter web” and is published as “In production”. Keep secrets in the Google and Supabase dashboards. Never ask for passwords or secrets or commit them.
- Use the private Supabase Storage bucket `clips` described above. Cloudflare R2 was dropped because it requires a card.

## Commands

- `npm install`: first time only
- `npm run dev`: run locally. Add `?demo` for sample workouts, sample friends and a fake camera (kept separate from real data). `/dev/patterns.html` shows sample exercise thumbnails by pattern.
- `npm test`: tests for workout math, grades, the exercise catalog, 3D joint paths and equipment (`tests/`)
- [Browser tests](tests/browser/README.md): run the Python Playwright scripts against `npm run dev` for accounts, friends and clips, or a fresh build with `npx vite preview` for camera, video and demo checks.
- `npm run build`: production build into `dist/`
- `npm run import-exercises`: rebuild `src/data/library.js` from free-exercise-db

Phone cameras only work on https, so test filming on a phone with the GitHub Pages link.

## Files

- `src/App.jsx`: four tabs (Home, Workout, Recovery, Profile), a stack of full screens on top, the live workout overlay and its minimized bar
- `src/screens/`
  - `Home.jsx`: this week, leaderboard card, feed of workouts with grades; timelapses autoplay in the feed (`AutoPlayer`)
  - `Leaderboard.jsx`: weekly board by grade, volume, workouts or focus
  - `Activity.jsx`: your records and streak
  - `Calendar.jsx`: month view of the days you trained
  - `WorkoutTab.jsx`: start a workout, routines, routine editor
  - `ActiveWorkout.jsx`: the live workout: camera, exercise cards and sets table (tap the name for how-to), suggested rest timer with alerts, a three-second screen fade after 10 idle seconds by default during recorded rests (tap to wake, automatic wake five seconds before rest ends), finish with grade and next-time targets
  - `WorkoutDetail.jsx`: a finished workout: timelapse, grade with breakdown, records, sets with rest times
  - `ExerciseDetail.jsx`: video when available, how-to cues, records, progress chart, history
  - `Goals.jsx`: "What do you want to build?", saved as you tap
  - `Profile.jsx`: you, one training card (Week, 6 weeks, 3 months), Muscles, tiles, and a Timelapses tab. `components/EditProfile.jsx` edits name, username and photo
  - `Settings.jsx`: units, goals, timers, camera, dimming, haptics, storage, export
- `src/components/`: `Sheet` (bottom sheets and the `Screen` layer), `ExercisePicker` (pick, browse, create), `Motion` (static stretch illustrations and equipment icons) and `Thumb` (adds an equipment badge), `HowTo` (cues for every movement; a test checks none are missing), `Grade` (score, tips with points, next-time targets), `TimelapsePlayer`, `AutoPlayer` (feed autoplay when 60% visible), `Cover`, `Charts`, `icons` (also the logo)
- `src/data/exercises.js`: the curated list (stable ids) plus `library.js` (generated). `patterns.js` matches each exercise to a movement and supplies pattern keys for cues.
- `src/lib/stats.js`: volume, previous sets, records, PRs, Epley 1RM, weekly totals, streaks, unit conversion
- `src/lib/grade.js`: the workout grade, tips worth the most points, and next-time targets (double progression); the research is in the comments
- `src/lib/rest.js`: suggested rest per exercise (heaviest lifts 3:00, heavy compounds 2:30, other compounds 2:00, isolation 1:30, small muscles 1:15, holds 1:00, abs 0:45) and `restFor`, which uses the user's own pick first
- `src/lib/timelapse.js`: `useTimelapse` (always automatic, iPhone-style pacing, 450-photo limit = 15 s at 30 fps), `makeVideo`, `makeVideos` (several sizes in one pass), `shareOrDownload`. The camera picture shows for 5 seconds after record, then hides while photos keep being taken; the page never mentions photos.
- `src/lib/videos.js`: after a workout is saved, turns its photos into one video (about 5 MB) and a small clip for friends (540 px, well under 3 MB) in one pass, checks the video plays, then deletes the photos. Retries when the app opens or comes back to the screen.
- `src/lib/haptics.js`: tap feedback and the rest chime; `src/lib/friends.js`: leaderboard rows (sample friends only in demo)
- `src/lib/supabase.js`: the Supabase connection (the publishable key is meant to be public). `src/lib/account.js`: sign in and out, delete account, profile saved online (a taken username gets a clear message), and workout syncing: deletions go first, then workouts from your other phones come down, then new or changed ones go up (fingerprints in localStorage `spotter.sync.v1` avoid resending). `src/components/Account.jsx`: the sign-in card and the Account part of Settings.
- `public/privacy.html`: the privacy page (also needed for Google sign-in to open to everyone)
- `src/lib/social.js`: friends (requests, accept, remove), username search, and friends' last 30 days of workouts for the feed and leaderboard. `src/screens/Friends.jsx`: the Friends screen, someone's profile, and a friend's workout (read-only, shown with their own grade). Each workout can be shared with friends (default) or kept private (finish screen switch, or the workout's menu).
- `src/lib/clips.js`: uploads the small clip of each shared workout once the workout itself is online, takes it down when the workout goes private, gets too old (7 days) or is deleted, and tidies leftovers. `clipUrl` gives a link that works for one hour. `src/components/RemoteClip.jsx`: plays a friend's clip in the feed and on their workout, loading it only when it scrolls into view.

## Recovery and weekly planning

- The Recovery tab opens `screens/Recovery.jsx`. The front and back paths in `components/BodyMap.jsx` have equivalent text controls. Keep muscle selections in memory only. Use the last 72 hours of saved primary-target work sets to highlight areas and order only the user's picks. This is training history, not an injury or readiness score.
- `src/data/stretches.js` contains original cues with reference links for mild soreness. Each of 13 areas has at least three selectable moves. Show one selected area at a time. Use the most frequently trained specific target within that area for the default, preserve manual choices, and label where to feel each stretch. Keep area keys separate from movement IDs so history is counted once. Each hold starts manually. All 40 stretches open in local 3D via `data/stretchRigs.js` and `form/stretch.js`. Each preview eases into a hold. The timer locks the pose at phase 0.5 on the requested side and still allows rotation. Only mount nearby previews. The static fallback lives in `data/stretchPoses.js`. Respect reduced motion and keep equipment fixed. No account or network is needed.
- The stretch cues draw on [NHS cooldown stretches](https://www.nhs.uk/live-well/exercise/how-to-stretch-after-exercising/), [Mayo Clinic upper body](https://www.mayoclinic.org/healthy-lifestyle/adult-health/multimedia/shoulder-stretches/vid-20084699), [Cambridge University Hospitals neck exercises](https://www.cuh.nhs.uk/patient-information/neck-exercises-and-advice/), [Mayo Clinic basic stretches](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/stretching/art-20546848) and the sources in stretches.js. These are general mobility examples. Avoid promising soreness relief.
- Home → Edit plan (`components/WeeklyPace.jsx`) opens the weekly planner. The Home rings show Sunday–Saturday progress and status inside each card. Minutes use a planned estimate until a time goal is set. `weeklyPace` in `src/lib/stats.js` compares progress with evenly spaced sessions through yesterday. `weeklySchedule` caps the suggestion at available days. Saving updates the local profile's `weekGoal`, optional `weekMinutes`, `availableDays` and `sessionMinutes`. No database migration.
- Run `python tests/browser/recovery_test.py` against a fresh production preview to check both features.

## Daily workout suggestions

- Optional step 3 (`components/Metrics.jsx`) saves age in years, height, weight and optional space and user limits in `profile.coach.metrics` in the selected units. Keep them local and omit coach from exports. No birth date, BMI or load estimates. Age is entered manually. Under 18, cap suggestions at one set and three moves with supervision. Compare height with available floor length and weight with the entered machine user limit. Missing measurements never block setup.

- Home → Today’s workout opens `components/DailyCoach.jsx`. Optional setup saves goal, equipment, experience and push-up comfort to local `profile.coach`. The planner uses the same weekly settings as Home → Plan. Clear preferences via Edit.
- `components/CheckIn.jsx` shares soreness with Recovery and holds sleep, resting pulse comparisons and pain in memory until reload or local date change. Never sync these answers, include them in workout names or persist them.
- `dailyPlan` in stats.js ranks a small movement list by goal and completed sets in the past 72 hours. Exclude sore areas and yesterday’s primary targets including when they assist a proposed move. Offer rest after training today, at the weekly count, with pain or when nothing fits. These are planning rules, not clinical thresholds. Working targets use exercise history only. Start through the existing routine logger.
- Run `python tests/browser/coach_test.py` against the production preview.

## Workout builder
- Time today, refresh and swaps are temporary. Store gear and optional adult phase in local coach preferences. Equipment presets and specific machines use the same filter for replacements. Budget five minutes to warm up, one per setup and set, plus rest.
- `exerciseTarget` in stats.js powers the plan, live cards and personalized next targets. Compare normal sets on the exact lift within 28 days. Only suggest a load increase for regular adults after two different days at the top of the range, at least two sets each at the same weight. Never auto-log a suggestion. Coach phases are training preferences only.
- Research: [ACSM review](https://pubmed.ncbi.nlm.nih.gov/41843416/), [progression](https://pubmed.ncbi.nlm.nih.gov/11828249/), [energy deficit](https://pubmed.ncbi.nlm.nih.gov/34623696/). The exact rep windows, volume limits and readiness rules are product choices. Run `python tests/browser/builder_test.py` against preview.

## Design

White surfaces, ink type, indigo actions, coral for the second ring and a red recording indicator. See `src/paper.css`. Use normal-width Archivo and tabular numbers for timers. Home groups workout and minute rings with the week calendar. Profile shows six weeks by default with a twelve-week option. Plot controls in `components/Charts.jsx` use native sliders for touch and keyboard access. Keep navigation labels visible and respect reduced motion. Each muscle group has a color (`--m-chest` and so on) used for dots, the exercise figures and chart stacks. Buttons give way slightly when pressed, and important taps buzz on phones that allow it.

## Data model

```
workout = { id, title, startedAt, endedAt, unit: "lb" | "kg", notes, routineId, plannedSets,
  exercises: [{ key, exId, notes, restSec,
    sets: [{ key, type: "normal" | "warmup" | "drop" | "failure", weight, reps, seconds, miles?, done, doneAt }] }],
  timelapse: { chunks, frames, bytes, step, video?, type?, seconds?,
    clip?: "ready" | "shared" | null, clipPath?, clipUntil? } | null,
  visibility: "friends" | "private" }
routine = { id, name, exercises: [{ exId, restSec, sets: [{ type }] }] }
```

- Workout → Start timed workout opens the timed picker and starts one set. Every time-based exercise, including custom ones and routine entries, uses minutes, seconds and optional decimal miles. Save time as total seconds, as before. Distance is always in miles regardless of lifting units. Leave it blank when unknown and never copy it from a past set.
- `timedTotals` sums checked intervals including warm-ups. The live header, finish sheet, recap and workout page show that time with miles and pace, and leave out any number that wasn't logged.
- Pace uses only intervals with positive time and miles. For the workout average divide their combined seconds by their combined miles, excluding unchecked intervals. Fastest mile and Mile times on exercise Progress count only completed sets of exactly 1 mile. Chart the fastest per session, with lower times winning. There is no GPS or automatic split detection.
- Weights are stored in the unit the workout was logged in; `convert()` handles display in the other unit.
- Warm-up sets don't count toward volume or records. Only ticked-off sets are saved when a workout finishes.
- Previous values come from the most recent earlier workout with that exercise. Empty boxes use them when you tick a set.

## Rules for changes

- Keep math in `src/lib/stats.js` or `src/lib/grade.js` and add a test in `tests/` when you change it.
- Safety: don't add a package, script or data file from the internet without checking who made it, its license, and what it does. Prefer writing a few lines yourself. Never load external scripts into Spotter. Jordan approved one isolated frame for tap-to-load YouTube videos (see below).
- Run `npm test` and `npm run build` before pushing.
- Explain the plan before editing, and keep changes small.
- I'm a high school student learning as I build. Explain anything new in plain words.

## Working with two AIs

- Jordan assigns each area. Only one of Claude and ChatGPT works on a given screen or file at a time.
- Start each branch from the latest GitHub `main`. The other AI may have merged changes. Never push directly to `main` because it deploys the live site. Run the checks above, push the branch and open a pull request for Jordan to review and merge.
- Explain any new package and why it is needed before adding it. Keep everything free with no card on file.
- For important changes, update this file in the same pull request. Add one line under Recent changes with what changed and who did it (ChatGPT or Claude).

## Roadmap

1. Workout tracker with timelapses (v0.8)
2. Accounts with Sign in with Google (v0.9), friends with requests, profiles, their workouts in the feed and a real leaderboard (v0.10), friends' timelapse clips in the feed for 7 days (v0.11). Props and comments are ready for database setup.
3. Weekly leaderboards with friends (volume, sets, workouts, time)
4. Maybe later: suggest which exercise you're doing from the timelapse (see `legacy/rep-counter/` for the pose work already done)
5. React Native with Expo only if App Store features are needed (push notifications, Live Activities)

Give Spotter its own look and names. Avoid copying Latent or Hevy. Wearables remain a future project.

## Feed, review and timelapses

- `components/Responses.jsx` handles props and comments below shared posts. Demo responses stay local. Real responses use the `workout_responses` table. Its migration `20261215220000_workout_responses.sql` was applied to the live database on Dec 30, 2026 (recorded there as version 20261230060632). Don't apply it, or any earlier migration, again.
- Nested replies and comment hearts use the new migration `20261230180000_threaded_comments.sql` after workout responses. Jordan and Claude apply it. It has not been applied by ChatGPT. If only the original responses table exists, the sheet falls back to flat comments. Verify reply visibility, owner moderation, parent deletion and hearts as owner, friend and outsider. Use mocked Supabase for automated tests.
- Settings has the profile row, Invite friends (shares only the public link), and controls record badges and optional browser rest alerts while the page is running. Saved workout → Score breakdown, Next time and Every set each open a separate screen. RecordStar.jsx is decorative and skips motion when requested. Exercise rows use local posters or equipment icons. Sample clips render the corresponding exercise.
- Use `playbackFps` for photo playback, export and duration metadata. From 36 frames onward, aim for about 12 seconds. Shorter captures play at 3 fps. Older short videos slow down in the player only. Run `python tests/browser/paper_test.py` on preview, and `friends_test.py` against dev with mocked responses.

## Exercise demonstrations

- Profile → Exercises and Add exercise have search, an equipment filter and a muscle filter. Don't add filters by demo type: every built-in exercise has a 3D demo. Tapping a thumbnail opens the 3D preview. In the picker the name selects the exercise. FormDemo.jsx uses films.js to match stable IDs and equipment in the library and live how-to sheet. Thumb uses shared BodyMap symbols to highlight the target on the same figure throughout the app. Local posters come from the clips. Keep the video available alongside each 3D model. Keep unmatched exercises available for logging. Never infer setup from a broad body region. Use exercise-specific cues when available. Recovery keeps the five local stretch films as optional alternatives before a timed hold.
- Local H.264 clips and thumbnails in public/forms use separate terms. Numeric IDs are Goulart via wger (CC BY-SA 4.0), ym IDs are Your Move (required attribution link, no standalone distribution), d IDs are public domain via DVIDS (keep disclaimer and check individual restrictions). Keep credits.txt, original links, license and modification notes with them. Verify the actual motion, grip, machine and cues before adding matches. Keep these assets local.
- The 796 built-in exercises each have one alternate video source by ID and equipment. 98 use local video and 698 use YouTube. FormDemo mounts the official youtube-nocookie.com player only after a labeled Play tap. Never prefetch, download YouTube clips, add a player script to Spotter or pass workout data, custom names or search terms to the frame. The provider can show ads and links (public/privacy.html). Close by unmounting. IDs and creator names in src/data/references.js were checked with YouTube oEmbed and titles compared against exercise variants. Playback availability, form and duration can vary. Many IDs came from Kinetic.place exercises-db (MIT, public/forms/kinetic-license.txt).
- Run the browser forms test with an H.264-capable browser against a new build. Inspect the review-*.jpg strips and watch the full rep when adding or replacing a clip. Check the visible joints, grip, bench, equipment and cues. Automated decoding cannot confirm form.

## Exercise muscle maps

- `components/Targets.jsx` uses original front and back paths in `data/muscleRegions.js`. Tap a highlighted region or its label for a close-up. `data/muscleFocus.js` maps the catalog target and movement variation to approximate main and assisting areas. Custom exercises get only their broad group. Keep these separate from Recovery selections, set counting and grading.
- The maps illustrate emphasis. Avoid percentages or claims of isolating individual heads. See [curl grips](https://pubmed.ncbi.nlm.nih.gov/36976950/), [overhead triceps extensions](https://pubmed.ncbi.nlm.nih.gov/35819335/), [bench inclinations](https://pubmed.ncbi.nlm.nih.gov/33049982/) and [rows and pulldowns](https://pubmed.ncbi.nlm.nih.gov/15228624/). Verify the maps at small widths with `tests/browser/muscles_test.py`.

## 3D exercise demos

- All 796 built-in exercises open in 3D in the library, previews and workout instructions. In Add exercise, tap the thumbnail to preview and the name to select. Keep Video available as a second option, including when WebGL fails. Respect reduced motion. Custom exercises stay available for logging without a generated demo. Never guess a pose from a name, muscle or unrelated variation.
- Run `npm run dev` and open `/dev/form/` for the five original shortcuts and the full demo selector. Both viewers start from the local model preference. Switching models in the viewer does not change the profile.
- The original geometry and movement code lives in `src/form/`. Use `registry.js` for lightweight ID and equipment checks. It combines the original 452 entries, 190 from `keyedCatalog.js` and 154 from `variations.js`. The renderer loads `catalog.js` for detailed timing. Keep Three.js out of the initial bundle. For keyed movements see `sequences.js` and `families.js`. Additional poses use `skeleton.js`, `variationPose.js` and `variationGear.js`. The movements use metres and radians. Separate static equipment from moving parts in `gear.js` and `apparatus.js`. Fit the whole rep before playback. Three.js 0.180.0 by the Three.js authors (MIT, `public/three-license.txt`) is bundled locally and loaded when opening a 3D demo.
- Run `npm test` for joint paths, floor and bench clearance checks, equipment and fixed frames. See the browser test guide for `studio_test.py`, `rig_review.py` and `rigs_test.py`. Check each new motion against the specific exercise, including both athletes, grip, moving equipment, contacts, timing and side views. Rendering and geometry tests cannot certify technique.

## Workout grade

- `src/lib/grade.js` explains the system at the top (tests in `tests/grade.test.js`). Each category is quality × fullness, so a tiny workout scores low in every category. Full is 15 working sets or 45 minutes. Lifting uses sets, weight, reps, time, rest and progress. Cardio uses time, pace and progress. Mixed workouts share the points by how much of each was done.
- Set times are taps, so they can be late. `setClusters` in `stats.js` groups sets ticked together, rest is averaged from the first to the last tap of an exercise, and rest is estimated from the workout length when everything was ticked at once. Keep the late-tap tests passing.
- `workoutMs` is training time. It leaves out long stretches where a workout was left open. Use it everywhere a duration is shown, never `endedAt - startedAt`.
- Run the calibration tests before changing scores. A+ starts at 95. A score of 100 requires all applicable categories to be full before rounding, including demonstrated progress. Sessions without comparable history and cardio with time alone top out at 90. Holding steady earns 55% of the progress points. The 5% full-credit threshold is a scoring choice, never a prescribed increase. Test fixtures for 9, 12 and 15 steady sets score 64, 78 and 92. Stored workout data stays intact. Scores are computed again from the logs and shared through normal sync.

## Recap and muscles

- Profile's training card has three ranges. Week shows each day: tap one for its workouts and estimated time by muscle, tap again, outside or press Escape to clear it. The ring below uses the same breakdown. 6 weeks and 3 months show one bar per week. `timeByMuscle` reserves logged work intervals and splits the remaining training time by working set. Weeks start on local Sundays. Sets by muscle has rolling day, week, month, six-month and year ranges. Counts and the workout radar use primary groups only; the body maps also shade secondary muscles.

- `WorkoutStory.jsx` and `recap.css`: one idea per slide, each slide owns a color. The bars are the real sets (three-minute bars for cardio) and faded bars show what a full workout adds. Advice is always visible: no dropdowns, no "+points". Respect reduced motion through `useCountUp.js` and the media query.
- `MuscleMap.jsx` colors the body using `trainedMuscles` in `lib/muscles.js`. It is used in the recap, the workout page, Profile and the Muscles page (`screens/Muscles.jsx`).
- Writing: plain words, sentence case, body text 15px or more and nothing under 12px. Say "Lifted", not "Volume"; "Strongest set", not "Best est. 1RM". Show each number once.

## Goals

- Goals has no numbers, on purpose: Jordan wants people to pick what to build, not chase a weight. `lib/goals.js` lists the muscles; `screens/Goals.jsx` saves `profile.build` and `profile.aim` as you tap. `dailyPlan` puts those muscles first, after soreness, recovery and equipment checks. Don't bring back lift targets or forecasts. (Old lift goals stay in saved data but aren't shown.)

## Design system

- `src/system.css` loads last and gives every box, button, field, tab and list its shape. Text sizes are `--t1` to `--t6` and corners are `--r-s`, `--r-m`, `--r-l` (in `styles.css`). Use these, never new pixel values. One main button color: `--accent`.
- No explaining sublines. A screen should make sense from its title, labels and layout. Keep only data, errors, empty states and the short safety lines on stretches and suggested workouts.
- Buttons and fields are about 54px tall, nothing tappable is under 44px, body text is 17px.
- From 860px wide the menu moves to the left and pages use the full width. Check 320, 390 and 1280 px.

## Session review

- Saving opens WorkoutStory.jsx with the workout picture, records, muscles, grade and next steps. It also replays from personal workout details. Keep it dismissible, support reduced motion, and reuse the saved workout and grade logic. The full-screen weekly planner keeps the same count and time settings. Use the X to close sheets, with Escape for keyboards.

- Preview and flip the camera before capture. Only offer 0.5× when the camera exposes zoom support or a named ultra-wide lens. Keep the recorder mounted across exercise changes and minimizing.
- Keep optional measurements and gender on this device. Gender affects illustrations only. Targets.jsx draws exercise targets and a relative workout chart. Each secondary group gets half credit. StretchDemo.jsx shares the athlete drawing with Motion.jsx.
- Session layouts live in src/session.css. Run session_test.py on preview to check the camera flow, hip thrust video, routine replacement, equipment queue and recap.

## Recent changes

- Claude gave the app one design system, larger text, a laptop layout and a one-chart Profile, removed explaining sublines, and replaced lift goals with "What do you want to build?".
- ChatGPT moved day details inside the chart, added a weekly muscle time ring and timelapse sorting, and refreshed Profile, Settings and the tab bar.
- ChatGPT recalibrated scores, updated training and leaderboard typography, added star celebrations and comment threads, split reviews into pages, expanded profile charts and matched 40 Recovery demos to clearer targets.

- Claude removed controls that did nothing useful: the All/3D/Spotter/YouTube tabs, the repeated 3D badges, the Side button, and extra text in Settings and on exercise pages.

- Claude rebuilt the grade so it counts the whole workout, redesigned the recap, workout page and Muscles page, stopped idle hours counting as training time, and raised small text across the app.

- Claude added lift goals: pick a weight, see the plates left to add, a forecast from logged sets, and a recap slide when it's reached.

- ChatGPT corrected floor poses, bench supports, jumps, step-ups, kettlebell handoffs and ball paths, extended clearance tests and improved phone spacing in the viewer and muscle maps.

- ChatGPT regrouped the Home goals, redesigned Training time and muscle balance, and made weekly trends and exercise history graphs interactive with more room for labels.

- ChatGPT corrected three box jumps, both bench rows and Side Hop-Sprint. `tests/motion-clearance.test.js` checks both models against the equipment and floor at 241 points per rep.

- ChatGPT moved weekly status into the Home rings, put Edit plan in the heading and adjusted spacing, scales and labels across Profile, exercise progress and muscle balance charts.

- ChatGPT added per-mile pace and mile history, 39 rotatable Recovery demos and detailed muscle maps with tap-to-zoom labels.

- ChatGPT added Start timed workout, minutes, seconds and optional miles for timed sets, plus totals in the workout and recap.

- Claude added 190 exercise animations. ChatGPT integrated them, added the last 154 and made 3D the first view for all 796 exercises, with additional clearance and browser tests.

- ChatGPT brought the 3D viewer into Spotter for 452 exercises and added a library filter, motion tests and a browser review sheet for every mapped entry.

- ChatGPT added an isolated, rotatable five-lift 3D preview with two athlete models, playback controls and motion tests.

- ChatGPT brought YouTube demos into Spotter, filled the 16 video gaps and standardized muscle thumbnails across the exercise library.
- ChatGPT added a four-slide workout recap, full-screen weekly goals and targets, exercise tabs, clearer play controls, six wider videos and 682 external YouTube references.

- ChatGPT replaced moving sketches with video-only playback, expanded coverage to 98 exercise entries and five stretches, and added playback and daily-plan checks.

- ChatGPT added the Recovery tab, 39 selectable stretching demos and smoother workout animations with updated equipment and joint positions.

- ChatGPT updated demonstrations and stretch poses, added muscle maps, camera preview, busy equipment and routine switching, clarified plans and corrected effort scoring in workout reviews.

- ChatGPT added local exercise videos, thumbnails, slow motion, frame seeking, a Videos filter and setup-specific cues.

- ChatGPT rebuilt the interface in white, added compact grade reviews, exercise illustrations, longer short clips, notifications, props and comments.

- ChatGPT added exercise targets, equipment selection, time-based routines, swaps and adult training phases.

- ChatGPT added optional age, height and weight, unit conversion, shorter youth plans and space and machine checks.

- ChatGPT added opt-in training setup and daily workout suggestions using recent sets and a private check-in shared with Recovery.

- ChatGPT added a front/back Recovery map, guided stretches, weekly pace and a time-based schedule planner.

- ChatGPT added Claude’s six browser tests and setup guide, documented services and collaboration rules, and named the next social feature props.
- ChatGPT redesigned Home, Workout and Profile, updated press feedback and limited gradual dimming to idle rests while recording.
