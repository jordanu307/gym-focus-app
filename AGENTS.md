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
- Runtime packages: react, react-dom, Three.js (loaded locally on request), the Rubik font (Fontsource, SIL Open Font License, bundled into the app) and @supabase/supabase-js (Supabase's official library, MIT; all its dependencies are Supabase's own). The 3D viewer runs locally. Videos are local files; nothing plays from another site.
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
- `npm run ios`: build and copy Spotter into the iPhone project
- `npm run import-exercises`: rebuild `src/data/library.js` from free-exercise-db

Phone cameras only work on https, so test filming on a phone with the GitHub Pages link.

## Files

- `src/screens/Welcome.jsx`: what new people see first: hello, one question per page (all skippable, nothing picked for them), the plan, then Continue with Google. `profileFrom` turns the answers into the normal profile, saved before sign-in. Accounts are for ages 13 and up, so younger people only get "Start training". `?demo&welcome` is the full tour to show people: the welcome pages, then the app with sample workouts, starting over each time it's opened. Never add made-up reviews, ratings, user counts or weight goals here
- `src/App.jsx`: `Root` picks the welcome pages or the app. Four tabs (Home, Workout, Recovery, Profile), a stack of full screens on top, the live workout overlay and its minimized bar
- `src/screens/`
  - `Home.jsx`: the week, today's workout, leaderboard and the feed. Each post shows the best set of an exercise, not how many sets
  - `Leaderboard.jsx`: this week by points, volume or workouts. Points (`weekPoints` in `lib/friends.js`) are your best workout score of each day, for up to five days. The top three are on the stage, then who you're chasing, then everyone else once
  - `Activity.jsx`: your records and streak. `Calendar.jsx`: the days you trained and the rest days you logged (`components/RestDays.jsx`, `profile.restDays` as plain dates; a week off with one in it keeps the streak)
  - `WorkoutTab.jsx`: today's workout with a Start button (`DailyCoach big`), Your plan (one row per day, Change opens `SplitPicker`), Your routines, then Something else: ready-made workouts (`data/explore.js`), make your own, empty, timed. Tap a row to see the exercises, edit or delete
  - `ActiveWorkout.jsx`: the live workout: a button to the camera, exercise cards and sets table (tap the name for how-to), suggested rest timer with alerts, the warm-up that fills the screen first (`WarmUpFirst`; only a card when you started empty or timed), plates, effort (RPE), supersets, a stopwatch for holds, heart rate, screen dimming while filming, finish with score and next-time targets. Any exercise can log time instead of reps (`timed` on the exercise)
  - `EditWorkout.jsx`: change a finished workout: name, day, length, notes, sets and exercises. Nothing is saved until Save changes
  - `WorkoutDetail.jsx`: a finished workout on one page: timelapse, score, records, muscles, every set (trophies on the sets that broke records), next time
  - `ExerciseDetail.jsx`: 3D, steps, muscles, progress, history
  - `Goals.jsx`: "What do you want to build?" and exact parts, saved as you tap
  - `Profile.jsx`: you, then three tabs: Stats (overview, training chart, muscles, badges), Workouts (all of them, by month) and Timelapses (sorted with a dropdown). `components/EditProfile.jsx` is the full edit page
  - `Muscles.jsx`: Strength (muscles ranked by strength score) and Training (how the work was shared, in percent)
  - `Badges.jsx`, `YearReview.jsx`: badges (`lib/badges.js`) and the year in review (`lib/year.js`, only in December, starting December 2027)
  - `Film.jsx` + `film.css`: the full-screen filming page (clock, zoom, current set, log panel), the dimmed screen and its settings. The video element lives here and is never removed while filming, because photos are copied from it; going back to the full workout shrinks it to an invisible 4 px corner
  - `Settings.jsx`: theme, units, goals, storage, export. `WorkoutSettings.jsx`: everything about the live workout (rest, sound, vibration, alerts, previous values, RPE, plates, stopwatch, supersets, warm-up, records, keep awake, dimming, heart rate). It opens from Settings and from inside a workout
- `src/data/spots.js`: the exact parts of each muscle (upper chest, biceps long head), which exercises work each one more (`spotsOf`) and the best moves for it. Say "works it more", never "isolates". `src/lib/spots.js` finds the parts a workout missed for "Next time": an extra exercise under 10 sets for that muscle in a week, a swap over it, and one idea at most after a long workout. `components/SpotPicker.jsx` picks them on Goals, in today's workout and in the welcome pages (`profile.spots`; today only: `check.spots`)
- `src/screens/HowItWorks.jsx`: "How Spotter works", opened from Settings, next to Next time, and by itself at `./?how` (the website links there). Everything on it must be true, and it never gives exact numbers such as thresholds and percents: Jordan wants the math kept private. Never make up a fake version either. `tests/how.test.js` checks for numbers that slipped in
- `src/components/Post.jsx`: one workout in a list, used by Home and Profile. `NumberPad.jsx`: the pad for weight, reps and time (one for the whole app, in `App.jsx`)
- `src/components/Ask.jsx`: `await ask({ title, body, yes })` for "Are you sure?". Never use the browser's `confirm` or `alert`
- Pictures: `public/moves/m` and `/f` (every exercise, male and female figure) and `public/gear` (equipment) are photos of our own 3D model. After adding an exercise or changing how one looks, run `npm run dev` and `python3 scripts/make_pictures.py <ids>` (it uses `dev/pictures.js`). `tests/pictures.test.js` fails if one is missing. `Thumb` shows them everywhere
- `MusclePicker` (`BodyMuscles` whole body, `MuscleParts` close-up, `MuscleSheet` filter), `EquipGrid`, `Wheel` (`MeasureRow`, `YearsRow`, `MeasureWheels`), `SplitPicker`. The data behind them: `src/data/groups.js` (which drawn regions belong to a muscle, close-up boxes), `src/data/splits.js`, `src/lib/filter.js` (`matches`, `recommend`), `src/lib/split.js` (`splitRoutines`). `profile.split = { id, days: [{ name, muscles, spots? }] }`; without it Spotter picks the day itself
- `src/components/`: `Sheet` (bottom sheets and the `Screen` layer), `ExercisePicker` (pick, browse, create), `Motion` (static stretch illustrations and equipment icons) and `Thumb` (adds an equipment badge), `HowTo` (cues for every movement; a test checks none are missing), `Grade` (score ring, score bars, tips, targets), `Split` (percent bars by muscle), `Art` (Spotter’s own color icons and badges), `TimelapsePlayer`, `AutoPlayer` (feed autoplay when 60% visible), `Cover`, `Charts`, `icons` (also the logo)
- `src/data/exercises.js`: the curated list (stable ids) plus `library.js` (generated). `patterns.js` matches each exercise to a movement and supplies pattern keys for cues.
- `src/lib/limits.js`: the most weight, reps, time and volume Spotter will log, a bit above the world records, by muscle and equipment. Typing past them isn't accepted, and older or shared numbers come down to them
- `src/lib/stats.js`: volume, previous sets, records, PRs, Epley 1RM, weekly totals, streaks, unit conversion
- `src/lib/grade.js`: the workout grade and the tips worth the most points; the research is in the comments. Next-time targets come from `exerciseTarget` in `stats.js`. `src/lib/names.js`: names a workout nobody named from what was done ("Chest and triceps")
- `src/lib/rest.js`: suggested rest per exercise (heaviest lifts 3:00, heavy compounds 2:30, other compounds 2:00, isolation 1:30, small muscles 1:15, holds 1:00, abs 0:45) and `restFor`, which uses the user's own pick first
- `src/lib/timelapse.js`: `useTimelapse` (always automatic, iPhone-style pacing, 510-photo limit = 17 s at 30 fps), `makeVideo`, `makeVideos` (several sizes in one pass), `shareOrDownload`. `view`, `flip` and `zoomTo` also work mid-film: they swap the camera and keep filming. `src/lib/lens.js` has the zoom math: 0.5× is the phone's ultra-wide lens (only offered when the phone has one), 2× and 3× crop the picture, and photos are cropped the same way. Phones allow one open camera at a time. The page never mentions photos. `src/lib/quicklog.js`: which set is next, the numbers to start from, the + and − steps. `src/lib/useLast.js`: last time and target, shared by the sets table and the camera page.
- `src/lib/videos.js`: after a workout is saved, turns its photos into one video (about 5 MB) and a small clip for friends (540 px, well under 3 MB) in one pass, checks the video plays, then deletes the photos. Retries when the app opens or comes back to the screen.
- `src/lib/plates.js` (plates for each side, warm-up sets), `src/lib/superset.js` (rest only after the last exercise of a superset), `src/lib/heart.js` (heart rate from a Bluetooth strap; browsers on iPhone can't do this)
- `src/lib/haptics.js`: tap feedback and the rest sounds (made in code, no sound files); `src/lib/friends.js`: leaderboard rows (sample friends only in demo)
- `src/lib/supabase.js`: the Supabase connection (the publishable key is meant to be public). `src/lib/account.js`: sign in and out, delete account, profile saved online (a taken username gets a clear message), and workout syncing: deletions go first, then workouts from your other phones come down, then new or changed ones go up (local fingerprints avoid resending). `src/components/Account.jsx`: the sign-in card and the Account part of Settings.
- `src/lib/phoneBar.js`: the color behind the phone's clock on pages with their own color.
- `src/lib/localAccount.js` keeps the original phone data and sync history (`spotter.v4`, `spotter.sync.v1`) for the first account. Later accounts get separate keys ending in their user ID. Sign-out keeps the last local copy available offline. Erase this phone clears all copies. Old ambiguous switches marked `backup.at === null` keep the original copy aside without uploading it.
- `src/lib/routines.js` compares exercises, sets, timing, rests and supersets for Try this workout. Saving changes to a generated day sets `splitEdited` so refreshing a plan and merging backups preserve it. Keep checking `fromSplit` for exercise list changes from older versions.
- `public/privacy.html`: the privacy page (also needed for Google sign-in to open to everyone)
- `src/lib/social.js`: friends (requests, accept, remove), username search, and friends' last 30 days of workouts for the feed and leaderboard. `src/screens/Friends.jsx`: the Friends screen, someone's profile, and a friend's workout (read-only, shown with their own grade). Each workout can be shared with friends (default) or kept private (finish screen switch, or the workout's menu).
- `src/lib/clips.js`: uploads the small clip of each shared workout once the workout itself is online, takes it down when the workout goes private, gets too old (7 days) or is deleted, and tidies leftovers. `clipUrl` gives a link that works for one hour. `src/components/RemoteClip.jsx`: plays a friend's clip in the feed and on their workout, loading it only when it scrolls into view.

## Recovery and weekly planning

- `screens/Recovery.jsx`: tap sore muscles on the body or the ten broad buttons, or pick a quick stretch. Violet is sore, orange is trained lately; the small key at the top right says so. Selections are shared with today's workout (`CheckIn.jsx`).
- `src/data/stretches.js`: 14 sore spots (`stretches`, ids used by the planner, keep them stable), 10 broad areas people see (`GROUPS`, no tiny areas such as "Inner thigh"), 31 stretches with our own short cues and reference links, `defaultPicks`, `buildRoutine` and `RECOVERY_ROUTINES`. The cue stays closed under "How to do it" until someone opens it.
- `components/MovePlayer.jsx` is the follow-along player for stretches and warm-ups. It shows the move while a 3 second "Get ready" runs, then counts the hold, then goes to the next side by itself. Pause, back and skip are always there. Finishing saves the day in `profile.stretchDays` for the badge.
- Every stretch is a 3D motion: `data/stretchRigs.js` (camera and which muscles light up) and `form/stretch.js` (the poses). The set-up comes first, then the stretch. `tests/stretch-rigs.test.js` checks bone lengths, hands never passing through the body, walls and floor, for both athletes and both sides. Look at a contact sheet too, because tests can't tell if it looks like a stretch.
- These are general mobility examples. Avoid promising soreness relief.
- Home → Edit plan (`components/WeeklyPace.jsx`) opens the weekly planner. `weeklyPace` compares progress with evenly spaced sessions through yesterday. `weeklySchedule` caps the suggestion at available days. No database migration.

## Daily workout suggestions

- **Every recommended workout is built from `src/data/moves.js`**: one line per movement (bench, row, hinge, side raise…) with its exercises from best to fallback, and the order a coach would fill each kind of day, in A, B and C versions. `focusPlan` takes the movements in that order until the time is used up. Fix a weak workout there, not with special cases in `focus.js`. `tests/moves.test.js` keeps the promises: every big muscle twice a week, big lifts first, at least two sets of everything from 20 minutes up, and it fits the time. When the workouts get clearly better, raise `RECIPE` in that file: people with an older plan see "Better workouts are ready" once (`betterPlan` in `lib/plan.js`), and nothing changes unless they tap Update.
- Home → Today’s workout opens `components/DailyCoach.jsx`. `planToday` in `lib/focus.js` makes the workout. **If someone picks a muscle, every exercise is for that muscle** (`focusPlan`, `SLOTS`). Soreness, training it yesterday or a last workout that was "Too much" make it lighter with a short note; they never swap the muscle. Pain means no workout.
- "Pick for me" uses `autoFocus`: one sensible day (push, pull, legs, or whole body for beginners) that has rested longest, without sore muscles or yesterday's, with the Goals muscles winning ties. There is always a workout, even after training today or reaching the week's goal: Spotter never tells people to rest (only pain stops it). Then it says "Next workout". `dailyPlan` in stats.js is only what's left when everything is sore or was just trained. These are planning rules, not clinical thresholds.
- Optional age, height, weight, sex, floor space and machine limit live in `profile.metrics` (copied to `profile.coach.metrics` for the planner). `metricsOf` works out the age from `profile.birthday`. Keep all of it on this device and out of exports. Under 18: two sets at most, no barbells, and a reminder to train with a coach. Missing measurements never block setup.
- Setup is three pages with nothing picked for people. Continue waits for an answer; Skip moves on one page. `fillCoach` fills what was skipped.
- If someone picks exact parts, those moves come first and take turns with the usual ones. Every exercise is still for the muscle.
- The check-in comes after a workout, as the last slide of the recap: how hard was it, any pain, sore anywhere. `lib/checkin.js` and `components/CheckIn.jsx` keep it in `profile.checkIn` on this phone for two days. Never sync or export it. Today's muscle picks, minutes and swaps stay in memory until reload or the next day.
- Training phases are in `lib/goals.js`. Under 18, or with no age, only Standard and Deload week show, because the others are about eating more or less or lifting very heavy.
- Every plan and live workout starts with a warm-up for its muscles: `data/warmups.js` (which moves), `form/warmup.js` (the 3D motions), `components/WarmUp.jsx`.

## Workout builder
- Time today, refresh and swaps are temporary. Store gear and optional adult phase in local coach preferences. Equipment presets and specific machines use the same filter for replacements. Budget five minutes to warm up, one per setup and set, plus rest.
- `exerciseTarget` in stats.js is the only formula for what to aim for. The plan, the live workout, the recap and the workout page all use it. The rules and the study behind each are in the comment above it, and `screens/HowItWorks.jsx` explains them in plain words, without the numbers: change both together. In short: beat the weakest set by a rep, go up in weight (2.5 to 5%) once every set reaches the top of the range, only if the estimated max leaves enough reps at the next weight, and 10% lighter after two worse sessions. Under 18 or with no age it takes two good days first, never steps up more than 10%, and never goes under 8 reps on purpose (Jordan approved this on Jan 1, 2027). `tests/next.test.js` tries thousands of weights. Never auto-log a suggestion. Coach phases are training preferences only.
- Research: [ACSM review](https://pubmed.ncbi.nlm.nih.gov/41843416/), [progression](https://pubmed.ncbi.nlm.nih.gov/11828249/), [energy deficit](https://pubmed.ncbi.nlm.nih.gov/34623696/). The exact rep windows, volume limits and readiness rules are product choices. Run `python tests/browser/builder_test.py` against preview.

## Strength score

- `lib/strength.js`: 0 to 100, meant to be built up. Best lifts of the last 90 days against a very strong lifter of the same weight, sex and age; the two best days are averaged; one training day unlocks 40% of a muscle's score and ten unlock all of it; the total averages all six muscle groups, with 0 for ones not trained. `tests/strength.test.js` checks that one huge leg day stays under 10.

## 3D arms

- `form/lunges.js` says where the hips and both feet are at every moment of a lunge, split squat or walking lunge.
- `form/hands.js` turns every hand the way a real one can go, after the pose is worked out (`settle`, called at the end of `sample`). Poses only say which line a handle runs along. It picks the side for the palm once per rep, keeps the wrist close to straight, and turns dumbbells and cable handles with the hand. Empty hands open: flat on the floor, or toward the head, the body or a ball. Curls are palms up and "reverse" curls palms down because of their names (`namedGrip`). A shoe's pitch has to follow the shin: a raised leg's sole faces the ceiling. To look over moves, run `scripts/look_at_moves.py` (it draws start, middle and end of each one on a sheet) and always look at the sheet.
- `armFacing` in `form/athlete.js` decides which way each half of the arm faces. A straight arm has no elbow bend to follow, so it eases over to the natural side instead of spinning. `tests/steady-arms.test.js` checks every exercise, stretch and warm-up.

## Design

- **Before changing anything people see, read `.claude/skills/design/SKILL.md`.** It says how big the job is, when Jordan has to approve first, what good looks like here, and how to prove it. Based on a guide from a friend of Jordan's who designs software, rewritten for Spotter. It applies to every AI, not only Claude.
- **Jordan's rule: nothing gets pushed for publishing until it passes the design guide**, whatever the change is. Run `tests/browser/overlap_test.py` (nothing may overlap) and the audit below, and write a "Design check" in the pull request.
- `tests/browser/design_audit.py` opens every screen, takes its picture and lists what's measurably wrong. Run it before and after.
- `styles.css` holds the colors, sizes and the font (Rubik). `system.css` shapes every box, button, field, tab and list. `pages.css` has one section per page and loads last. Use the tokens (`--t1` to `--t6`, `--r-s/m/l`, `--fill`, `--accent`, `--panel`, `--text`, `--mute`, `--m-<muscle>`), never new pixel sizes or fixed colors, so dark mode keeps working.
- Light and dark: `lib/theme.js` sets `data-theme` on the page from Settings → Look (Auto follows the phone). Check both.
- Things you can press have a thick bottom edge and sink when pressed. Things you only read are flat, with a thick band (`.band`) between sections. The finished-workout page is the exception: each part is a box (`.box`) with its own color, so it doesn't all look the same.
- `--fill` is for filled buttons and bars with white text. `--accent` is for violet text and icons.
- No explaining sublines. A screen should make sense from its title, labels and layout. No commas or numbers inside button labels.
- Rank by quality, not by how many sets: strength score (`lib/strength.js`), best set, workout score. Show each score as one number from 0 to 100.
- Hevy and Duolingo are layout references only. Draw our own icons (`components/Art.jsx`); never copy their artwork, characters or logos.
- Text is 15px or more (13px only on chart axes and the tab bar) and nothing tappable is under 44px. From 860px wide the menu moves to the left. Check 320, 390 and 1280 px. Respect reduced motion. Text needs a contrast of 4.5 (3 when large) in light and dark; never use `--text` as a background under white text.

## Data model

```
workout = { id, title, startedAt, endedAt, unit: "lb" | "kg", notes, routineId, plannedSets,
  exercises: [{ key, exId, notes, restSec, timed?,
    superset?: "A" | "B" | ..., sets: [{ key, type: see src/lib/settypes.js, weight, reps, seconds, miles?, rpe?, done, doneAt }] }],
  heart?: { avg, max } (this phone only, never synced),
  timelapse: { chunks, frames, bytes, step, video?, type?, seconds?,
    clip?: "ready" | "shared" | null, clipPath?, clipUntil? } | null,
  visibility: "friends" | "private" }
routine = { id, name, exercises: [{ exId, restSec, sets: [{ type }] }] }
```

- Workout → Timed workout opens the picker with every exercise, and you can choose several. A lift logged by time keeps `timed: true` on the exercise. Every time-based exercise, including custom ones and routine entries, uses minutes, seconds and optional decimal miles. Save time as total seconds, as before. Distance is always in miles regardless of lifting units. Leave it blank when unknown and never copy it from a past set.
- `timedTotals` sums checked intervals including warm-ups. The live header, finish sheet, recap and workout page show that time with miles and pace, and leave out any number that wasn't logged.
- Pace uses only intervals with positive time and miles. For the workout average divide their combined seconds by their combined miles, excluding unchecked intervals. Fastest mile and Mile times on exercise Progress count only completed sets of exactly 1 mile. Chart the fastest per session, with lower times winning. There is no GPS or automatic split detection.
- Weights are stored in the unit the workout was logged in; `convert()` handles display in the other unit.
- Warm-up sets don't count toward volume or records. Only ticked-off sets are saved when a workout finishes.
- Previous values come from the most recent earlier workout with that exercise (or the same routine, if chosen in Workout settings). `matchPrevious` lines up warm-ups with warm-ups and working sets with working sets. Empty boxes use them when you tick a set.

## The website

`about.html` is a second page next to the app, at jordanu307.github.io/gym-focus-app/about.html. The code is in `src/site/`: `Site.jsx` (all the sections), `LivePhone.jsx` (the phone at the top, which works), `site.css`, `qr.js`. It uses the app's own parts, so it changes when they do. Only say things there that are true: no made-up reviews, ratings or user numbers. After changing how the app looks, run `scripts/make_site.py` for new pictures, then `tests/browser/site_test.py`.

## Safety

Read `SECURITY.md` first. In short:

- `supabase/migrations/*_safety.sql` holds the rules: profiles are only visible to people you're connected to, search goes through `find_people` (start of a username, 3 letters or more), blocks, reports (only Jordan reads them, in the Supabase dashboard), daily limits, clips tied to a workout that's still shared. `tests/database/rules.mjs` tries to break them on a throwaway Postgres. Run it after any change to the database, before touching the real one, and ask Jordan before applying anything.
- `src/lib/clean.js`: rebuilds every workout that comes from the internet, and lists exactly what goes online (notes and heart rate never do). Videos only go online when someone turns on "Share the video too" for that workout (`shareVideo`, off by default). `src/lib/age.js`: 13 and up for accounts, asked by every sign-in button (`SignInButton` in `Account.jsx`).
- `src/components/Report.jsx` (report and block), `Oops.jsx` (what you see if a screen breaks), `src/lib/export.js`, `eraseThisPhone` in `account.js`, `src/lib/frame.js` (other sites can't show Spotter in a frame).
- `vite.config.js` adds the list of places the finished app may talk to. If you add a new one, it's blocked until it's on that list. Test with the built app, because the dev server doesn't have the list.
- `.github/workflows/deploy.yml` uses exact versions (long codes) and no package setup scripts. Keep it that way.

## Rules for changes

- Keep math in `src/lib/stats.js` or `src/lib/grade.js` and add a test in `tests/` when you change it.
- Safety: don't add a package, script or data file from the internet without checking who made it, its license, and what it does. Prefer writing a few lines yourself. Never load scripts, frames or videos from other sites into Spotter.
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
5. Later, not now: creator pages. People post their own workout videos (not only timelapses) in a vertical feed like Reels, search other people's workouts, and follow gym pages. Needs a plan for video storage and cost, reporting and blocking, and rules for users under 18 before any code
6. React Native with Expo only if App Store features are needed (push notifications, Live Activities)

Give Spotter its own look and names. Avoid copying Latent or Hevy. Apple Watch needs an App Store app, so it stays a future project.

## Feed, review and timelapses

- `components/Responses.jsx` handles props and comments below shared posts. Demo responses stay local. Real responses use the `workout_responses` table. Its migration `20261215220000_workout_responses.sql` was applied to the live database on Dec 30, 2026 (recorded there as version 20261230060632). Don't apply it, or any earlier migration, again.
- Nested replies and comment hearts use the new migration `20261230180000_threaded_comments.sql` after workout responses. Jordan and Claude apply it. It has not been applied by ChatGPT. If only the original responses table exists, the sheet falls back to flat comments. Verify reply visibility, owner moderation, parent deletion and hearts as owner, friend and outsider. Use mocked Supabase for automated tests.
- Settings has the profile row, Invite friends (shares only the public link), and controls record badges and optional browser rest alerts while the page is running. RecordStar.jsx is decorative and skips motion when requested. Exercise rows use local posters or equipment icons. Sample clips render the corresponding exercise.
- Use `playbackFps` for photo playback, export and duration metadata. `videoSeconds` sets the length from how long you filmed: 4 seconds for a quick clip, leveling off at 17 for two hours or more (Jordan's rule: never longer). `forVideo` picks the photos. Run `python tests/browser/paper_test.py` on preview, and `friends_test.py` against dev with mocked responses.

## Exercise demonstrations

- Profile → Exercises and Add exercise have search, an equipment filter and a muscle filter. Don't add filters by demo type: every built-in exercise has a 3D demo. Tapping a thumbnail opens the 3D preview. In the picker the name selects the exercise. FormDemo.jsx shows it in the library and the live how-to sheet. Thumb uses shared BodyMap symbols to highlight the target on the same figure throughout the app. Keep unmatched exercises available for logging. Never infer setup from a broad body region. Use exercise-specific cues when available.
- All 796 built-in exercises and every stretch show the 3D athlete, and nothing else. Jordan had the YouTube links and then the saved videos removed (Jan 1, 2027): don't add either back. Steps that need their own words are in `src/data/steps.js`, matched by exercise id.
- People lying down must rest on the bench or the floor. `LIE` in `src/form/poses.js` is how far the spine is above the floor, and bench pads sit 1 cm closer. `tests/resting.test.js` measures the gap under the back on every exercise. After changing a pose, run `scripts/make_pictures.py` with those ids.

## Exercise muscle maps

- `components/Targets.jsx` uses original front and back paths in `data/muscleRegions.js`. Tap a highlighted region or its label for a close-up. `data/muscleFocus.js` maps the catalog target and movement variation to approximate main and assisting areas. Custom exercises get only their broad group. Keep these separate from Recovery selections, set counting and grading.
- The maps illustrate emphasis. Avoid percentages or claims of isolating individual heads. See [curl grips](https://pubmed.ncbi.nlm.nih.gov/36976950/), [overhead triceps extensions](https://pubmed.ncbi.nlm.nih.gov/35819335/), [bench inclinations](https://pubmed.ncbi.nlm.nih.gov/33049982/) and [rows and pulldowns](https://pubmed.ncbi.nlm.nih.gov/15228624/). Verify the maps at small widths with `tests/browser/muscles_test.py`.

## 3D exercise demos

- All 796 built-in exercises open in 3D in the library, previews and workout instructions. In Add exercise, tap the thumbnail to preview and the name to select. Phones without 3D get a still picture. Respect reduced motion. Custom exercises stay available for logging without a generated demo. Never guess a pose from a name, muscle or unrelated variation.
- Run `npm run dev` and open `/dev/form/` for the five original shortcuts and the full demo selector. Both viewers start from the local model preference. Switching models in the viewer does not change the profile.
- The original geometry and movement code lives in `src/form/`. Use `registry.js` for lightweight ID and equipment checks. It combines the original 452 entries, 190 from `keyedCatalog.js` and 154 from `variations.js`. The renderer loads `catalog.js` for detailed timing. Keep Three.js out of the initial bundle. For keyed movements see `sequences.js` and `families.js`. Additional poses use `skeleton.js`, `variationPose.js` and `variationGear.js`. The movements use metres and radians. Separate static equipment from moving parts in `gear.js` and `apparatus.js`. Fit the whole rep before playback. Three.js 0.180.0 by the Three.js authors (MIT, `public/three-license.txt`) is bundled locally and loaded when opening a 3D demo.
- Run `npm test` for joint paths, floor and bench clearance checks, equipment and fixed frames. See the browser test guide for `studio_test.py`, `rig_review.py` and `rigs_test.py`. Check each new motion against the specific exercise, including both athletes, grip, moving equipment, contacts, timing and side views. Rendering and geometry tests cannot certify technique.

## Workout grade

- `src/lib/grade.js` explains the system at the top (tests in `tests/grade.test.js`). Each category is quality × fullness, so a tiny workout scores low in every category. Full is 15 working sets or 45 minutes. Lifting uses sets, weight, reps, time, rest and progress. Cardio uses time, pace and progress. Mixed workouts share the points by how much of each was done.
- Set times are taps, so they can be late. `setClusters` in `stats.js` groups sets ticked together, rest is averaged from the first to the last tap of an exercise, and rest is estimated from the workout length when everything was ticked at once. Keep the late-tap tests passing.
- `workoutMs` is training time. It leaves out long stretches where a workout was left open. Use it everywhere a duration is shown, never `endedAt - startedAt`.
- Run the calibration tests before changing scores. A score of 100 requires all applicable categories to be full before rounding, including demonstrated progress. Sessions without comparable history and cardio with time alone top out at 90. Holding steady earns 55% of the progress points. The 5% full-credit threshold is a scoring choice, never a prescribed increase. Test fixtures for 9, 12 and 15 steady sets score 64, 78 and 92. Stored workout data stays intact. Scores are computed again from the logs and shared through normal sync.

## Recap and muscles

- Profile's training card has three ranges. Week shows each day: tap one for its workouts and estimated time by muscle, tap again, outside or press Escape to clear it. The ring below uses the same breakdown. Month (4 weeks) and 3 months show one bar per week. `timeByMuscle` reserves logged work intervals and splits the remaining training time by working set. Weeks start on local Sundays. The radar and percent bars use primary groups only; the body maps also shade secondary muscles.

- `WorkoutStory.jsx` and `recap.css`: one idea per slide, each slide owns a color. The bars are the real sets (three-minute bars for cardio) and faded bars show what a full workout adds. Advice is always visible: no dropdowns, no "+points". Respect reduced motion through `useCountUp.js` and the media query.
- `MuscleMap.jsx` colors the body using `trainedMuscles` in `lib/muscles.js`. It is used in the recap, the workout page, Profile, the year in review and the Muscles page (`screens/Muscles.jsx`).
- `lib/strength.js`: best set of the last 90 days per muscle, compared with a strong lifter of the same weight and sex, as a 0 to 100 score. More sets never raise it. It needs a bodyweight; without one the page asks for it. The comparison numbers are Spotter's own estimates, not a medical or competition standard.
- Writing: plain words, sentence case. "Volume" for total weight, "Strongest set", not "Best est. 1RM". Show each number once.

## Goals

- Goals has no numbers, on purpose: Jordan wants people to pick what to build, not chase a weight. `lib/goals.js` lists the muscles; `screens/Goals.jsx` saves `profile.build` and `profile.aim` as you tap. "See my workout" on that page makes a workout for exactly those muscles. Don't bring back lift targets or forecasts. (Old lift goals stay in saved data but aren't shown.)

## Session review

- Saving opens WorkoutStory.jsx with the workout picture, records, muscles, grade and next steps. It also replays from personal workout details. Keep it dismissible, support reduced motion, and reuse the saved workout and grade logic. The full-screen weekly planner keeps the same count and time settings. Use the X to close sheets, with Escape for keyboards.

- Preview and flip the camera before capture. Only offer 0.5× when the camera exposes zoom support or a named ultra-wide lens. Keep the recorder mounted across exercise changes and minimizing.
- Keep optional measurements and gender on this device. Gender affects illustrations only. Targets.jsx draws exercise targets and a relative workout chart. Each secondary group gets half credit. 
- Session layouts live in src/session.css. Run session_test.py on preview to check the camera flow, hip thrust demo, routine replacement, equipment queue and recap.

## Recent changes

- Claude took out automatic rest days (Jan 2, 2027), because Jordan found them confusing. There's always a workout now. People log a rest day themselves, after the fact if they like, by tapping a day on Home or in the calendar. Nobody checks it. "Empty workout" is now "New workout", a big button right under today's workout.
- Claude made exercises easy to move and swap (Jan 2, 2027), because Jordan couldn't find Change order or Swap. Every exercise has a grip, and pressing and holding its name picks it up too: in the live workout and a past workout (all the cards fold up to their names while you drag), in the routine editor, and in today's workout. All of it is `useReorder` in `components/Reorder.jsx`; today's order is `check.order` (`inOrder` in `lib/order.js`). Swap is the first button on a card, and it's in the routine editor now. `tests/browser/order_test.py` drags with a real finger.
- Claude redid the warm-up that opens a workout (Jan 2, 2027): the figure fills the top, the four moves are pictures you can tap, and Skip sits next to Start warm-up. Warm-up moves have pictures now (`public/moves/*/warm-*.webp`, made by `scripts/make_pictures.py`).
- Claude redrew every lunge (Jan 2, 2027). The hips only went straight down while both feet slid. `form/lunges.js` keeps the planted foot still, moves the hips over it, and gives each leg a turn. `tests/lunges.test.js` checks for sliding feet.
- Claude fixed how the 3D figure holds things (Jan 2, 2027), after Jordan saw a foot on upside down in Lying leg raise and hammer curls that looked wrong. Almost every hand was a little off: curls were drawn with the knuckles up, dumbbells lay along the forearm, and the one-arm row didn't move. `src/form/hands.js` now works out which side the palm goes on, and the feet turn with the shins. Door and wall stretches go around the posts, the leg press plate faces the feet, and `tests/anatomy.test.js` checks palms, wrists, feet and movement on everything. All exercise pictures were retaken.
- Claude added four things to workouts (Jan 2, 2027): **Swap** on every exercise (`lib/swap.js`), **Change order** by dragging (`components/Reorder.jsx`, `lib/order.js`), **Training style** on the Workout tab (`lib/styles.js`: progressive overload, top set, drop sets, supersets; the heavier two are 18 and up), and a short ending after stretching (`components/StretchDone.jsx`). The workout you put away is a small pill again, and the plan button says "Choose plan".
- Claude checked the order of exercises against research Jordan asked for (Jan 2, 2027). Growth is about the same in any order, and strength goes up most in what comes first (Nunes and others, 2021). Push and pull days now finish one muscle before the next, and every third push day starts with shoulders.
- Claude rebuilt the recommended workouts (Jan 2, 2027) because Jordan found some of them weird. They came from long lists of exercises, so a day could open with a side raise, skip triceps, or pick something nobody does. Now they come from `src/data/moves.js` (see the coach rules above). Three sets is normal, four with a lot of time, two when it's short or under 18; a first time says "8 to 12 hard reps" for adults who have lifted before, and stays "easy" for brand new people, under 18s and anyone back after a month.
- Claude made starting a workout simpler (Jan 2, 2027): the Workout tab shows today's workout first, then your plan, your routines and everything else, and "Switch" is gone. Starting another workout replaces one with nothing logged, and asks a plain question if there's something to lose. The warm-up fills the screen when a workout opens, with Start warm-up and Skip, and never comes back after either. Dimming is 3, 5, 10 or 15 seconds. Timelapses are never longer than 17 seconds.
- Claude added "Let me pick" for your days, and 10 and 120+ minute workouts (Jan 2, 2027).
- Claude fixed everything that overlapped at the bottom (Jan 1, 2027). Jordan found the workout bar sitting on top of "Show my stretches". The tabs, the workout strip, "New version ready" and a page's own button now stack (`--dock` in `styles.css`) and pages end above them; the strip also shows on pages like Settings, where it used to hide. Pages don't slide up behind the phone's clock, the rest timer sits on the bottom edge, and the clock matches colored pages (`lib/phoneBar.js`). `overlap_test.py` checks all of it.
- Claude added a way back to the sign-in page (Jan 1, 2027): signing out ends there, and Settings has a "Sign-in page" row in the iPhone app and the demo. That row is for testing, like "Skip for now": take both out before other people get the app. Looking around never changes your plan unless you say so.
- Claude checked ChatGPT's accounts change and fixed two things in it (Jan 1, 2027): after deleting an account, a new one on the same phone asks "Are these workouts yours?" instead of losing them (`LeftBehind.jsx`, `adopt` in `store.js`), and a timelapse being made when someone else signs in keeps its photos (`videos.js`).
- Claude added the design guide and did a first pass over every screen with it (Jan 1, 2027). One filled button per screen: routines have a small Start, Finish fills in once a set is logged, Add exercise is filled only when the workout is empty. The workout's name fits, the warm-up box is quieter, your own workouts list and Activity don't repeat your face and name on every row, four exercises show as four, the tab called How to lost its second heading, and everything tappable is 44px. Leaderboard and the triceps and biceps heads have one name everywhere. Nothing moved to another page.
- ChatGPT separated accounts on shared phones, protected edited plan days, fixed matching a friend’s routine and tested both ways to share a workout picture.
- Claude fixed the bar at the bottom (Jan 1, 2027): discarding a workout left `open` stuck on "active" in `App.jsx`, which hid it until the next workout. It's now based on whether a workout is really running, and pages you read (`WithBar` in `Sheet.jsx`) keep it on phones too; editors still cover it. Sign-up has six goals you can combine (`AIMS`, `mainAim` in `goals.js`; cardio and health add 10 easy minutes at the end of each routine in `split.js`), an All button for muscles and a push-ups slider from 0 to 100+ (`lib/pushups.js`, `components/PushUps.jsx`). "Skip for now" on the first page only shows in the iPhone app, for testing: remove it from `Welcome.jsx` before other people get the app. The contact email is now spotterappinfo@gmail.com.
- Claude started the iPhone app (Jan 1, 2027): `ios/` has our own small Swift app with no packages (see `ios/README.md`), and `src/lib/native.js` is how the page talks to it. `IN_APP` is false on the website, where nothing changed. Anything new the page asks for needs a `case` in `WebScreen.swift`; `tests/iphone.test.js` checks that both sides match, and `native_test.py` runs the page with a pretend app. `npm run build` also writes `dist/app-files.json`, which the app uses to update itself. Never rename the `spotter://localhost` address or the bundle id: workouts are saved under them.
- Claude removed the saved exercise videos and the 3D / Video switch (Jan 1, 2027). Jordan asked for 3D only; the first try only took out the YouTube links. 82 clips and their pictures are gone (192 MB), every exercise keeps the same written steps (now in `src/data/steps.js`), and a test fails if a video comes back.
- Claude changed the live workout after Jordan trained with it (Jan 1, 2027). Dimming works all the time, not only while filming, and can't get stuck on a selected box, an open menu or a camera warning (`src/lib/dim.js`, checked twice a second; "Never" is gone because Jordan wants it always on). The first set fills the sets after it (`carryOn` in `quicklog.js`): a new weight moves the ones below, reps only come from the first set. Nine kinds of sets in one list (`src/lib/settypes.js`; drop and back-off sets get a lighter weight by themselves), with Set type and Superset buttons under every exercise. Rest starts from the exercise and grows after a hard set, on later sets and late in the workout, by half at most (`restAfter` in `rest.js`, studies in the comment); a rest someone picked is never changed. One small tip when a set clearly goes wrong (`src/lib/nudge.js`, once per exercise, three per workout, more weight only for adults, off switch in Workout settings). + and − move weight by 2.5. Blurring the background of the video waits for the iPhone app, where Apple's own person detection can do it.
- Claude put every past workout on the Profile (Jan 1, 2027): a Workouts tab with month headings, and a ••• menu on each one (`components/WorkoutMenu.jsx`): share a picture of it (`lib/shareCard.js`), save as routine, copy, edit, make private, delete. Edit (`screens/EditWorkout.jsx`, math in `lib/editworkout.js`) checks the same limits as logging and keeps the timelapse. An edit sets `editedAt`, and the newest edit wins when someone uses two phones (`takeEdits` in `store.js`). Weight, reps and time now use our own number pad (`components/NumberPad.jsx`, typing rules in `lib/padkeys.js`): + and − move weight by 5 lb or 2.5 kg and reps by 1, and the last box's arrow is a check that logs the set. A new number box should use `usePad`, so the phone's keyboard stays away.
- Claude fixed what Jordan found on his phone (Jan 1, 2027): limits on weight, reps and volume (`src/lib/limits.js`), big numbers that didn't fit small screens, and bodies that floated 3 to 5 cm over the bench or floor on about 130 exercises. YouTube is gone from every exercise, the privacy page and the list of allowed sites. Opening the app shows Home unless you ticked a set in the last 20 minutes (`training` in `src/lib/store.js`), and a workout nobody logged anything in clears itself after an hour (`tidy`).
- Claude added "How Spotter works" (`screens/HowItWorks.jsx`), took the "Code" link and "The code is public" off the website, and added a `LICENSE` that says all rights reserved. The plan is to make this repo private once Jordan has GitHub Pro (free for students). Don't make it private before that: on the free plan it takes the live site down.
- Claude replaced the two different "Next time" formulas with one (`exerciseTarget`), based on research Jordan asked for, and added "How it works" with links to the studies. The old one most people saw added weight after 6 good reps, even when that was a 25% jump. New: under 18s can get small weight steps (10% at most) after two good days; before, they never did. Workouts nobody named get a name from the exercises, for friends' posts too. "Try this workout" is smaller.
- Claude added "Try this workout" to friends' posts and workout pages (`components/TryWorkout.jsx`, `routineFromFriend` in `src/lib/store.js`): one tap saves it to your routines, the next starts it. It never copies their weights, and it leaves out exercises they made up. It's a small test of the creator pages idea: build those only if people use this. The demo has two sample friends now (`src/lib/demoFriends.js`), only so you can see friend posts.
- Claude made the account a real backup: routines, exercises you made and training settings are saved to a private `backups` row and come back on another phone (`syncBackup` in `src/lib/account.js`, `cleanBackup` and `mergeBackups` in `src/lib/clean.js`). A new setting only gets backed up if you add it to `SETTINGS` in `clean.js`. The same database update (`*_backup_and_words.sql`, live since Dec 31, 2026) stops bad words in comments, names and usernames, and renames workouts with them to "Workout".
- Claude signed in on the real site for the first time (Jan 1, 2027): Google sign-in, the new account and the backup all work. Two fixes came out of it. Friends asks for a username while an account still has its random one (`needsUsername` in `src/lib/account.js`), and the invite message includes it. Save in Edit profile goes to an empty name instead of staying gray.
- Claude wrote `word_filter_fix`, because the word filter called "455 x 5" rude. Jordan approved it and it was applied to the live database on Jan 1, 2027. Don't apply it again. `tests/database/rules.mjs` now runs gym shorthand and every exercise name through the filter.
- Claude made the sign-up answers count. They always become a week of saved routines (`makePlan` in `src/lib/split.js`, `savePlan` in `src/lib/plan.js`): days a week picks the split and how many workouts (`bestSplit`, `weekDays` in `src/data/splits.js`), the muscles you want get more exercises, and there are five levels (`src/data/levels.js`, the middle one keeps the old id `regular`). Today's workout is the next saved routine, exactly as you left it, and any day can be picked. Changing your weekly goal, weekly plan or goals offers to update the routines (`offerPlan.js`); edited ones are kept.
- Claude fixed the app's style order. Building the app and `about.html` together had put old styles after new ones. They're now two builds (`npm run build` does both), and a test checks the order. Never add a second page to the app's own build.
- Claude took the "Any exact parts?" page out of the sign-up questions. The big muscles are enough there. Exact parts are still optional in Goals and in a day's workout.
- Claude gave everything that drops down the same arrow (`--arrow` in `system.css`, same shape as `IconDown`, lighter in dark mode). Menus always keep room for it, so words like "September" aren't cut off. Set `--arrow-in` to move it.
- Claude added a website about Spotter (`about.html`, `src/site/`): a working copy of the filming page, real pages of the app, a dimming slider, a body you tap to see exercises, the real demo in a phone, privacy facts, home screen steps with a QR code, and questions. Its pictures come from `scripts/make_site.py`.

- Claude did a safety pass: a database update (not live until Jordan says yes) that hides profiles from strangers and adds blocking, reporting, daily limits and stricter clip rules, a test that tries to break those rules, an age question before sign-in, notes kept on the phone, videos shared only if you turn that on, "Erase this phone's data", a page for when something breaks, a list of the only places the app may talk to, locked-down publish steps, `terms.html`, a fuller `privacy.html` and `SECURITY.md`.

- Claude gave every exercise a picture of our 3D model doing it with the working muscle lit up, turned the equipment and muscle lists into a picture grid and a body you tap (it zooms in to the exact parts), added "Recommended for you", splits people choose themselves with a routine for each day, scroll wheels for height, weight and years trained, and more Explore routines that aren't push, pull, legs.

- Claude made the last 5 seconds of rest flash the whole screen with a countdown, the next set and "Go" (`GetReady` in `Film.jsx`, off switch in Workout settings), let the dimmed screen go fully black, made the camera reach every edge (and hide the browser bars where the phone allows it), opened the 3D how-to from the camera, and left only the video on Home posts.

- Claude made filming a full-screen page (big clock that turns into the rest countdown, tap the picture to log a set, 0.5×/1×/2×/3× and pinch zoom, flip mid-film, dimming on your own timer with the camera still going, brightness sliders), made timelapses loop with no bar, tidied the checked "today" circle on Home and the calendar, and fixed a countdown that could skip a stretch on slow phones.

- Claude added the welcome pages and login, exact muscle parts, "you missed this part" suggestions, a strength score that has to be earned, weekly points and a new leaderboard, page-by-page Skip and Spotter's own "Are you sure?" pop-up; fixed spinning arms in 3D, unreadable text (the camera box in dark mode) and Google replacing the name you typed; and hid the year in review until December 2027.

- Claude added a Workout settings page (sounds, warm-ups, plates, RPE, supersets, stopwatch, heart rate and more), warm-ups with 3D demos, more training phases and a check-in after the workout instead of before; made Skip go straight to a workout with nothing picked for you; made every chart bar pop out its details; gave the finished-workout page colored boxes; and fixed the calendar, Reset view and screens hiding behind the live workout on laptops.

- Claude rebuilt the look (Rubik, light and dark, color icons, press-down buttons), the finished-workout page, leaderboard, profile, edit profile and Recovery; made picked muscles always match the workout; opened timed workouts to every exercise; added strength scores, badges, a year in review and ready-made routines; and redrew all stretches as 31 new 3D motions.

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
