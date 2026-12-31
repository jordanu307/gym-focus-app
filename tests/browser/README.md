# Spotter browser tests

These Python scripts open Spotter in a temporary browser and print what they find. They use a fake camera or demo data where needed. The account, friends and clips scripts intercept Supabase requests in the browser and answer them with fake data. Use a local server. You don't need a Google login or database access.

## Set up once

Start in the repo root on your Mac with Node.js and Python 3 installed. If you already installed the app dependencies, skip the first line.

```sh
npm install
python3 -m venv ../spotter-browser-venv
source ../spotter-browser-venv/bin/activate
python -m pip install playwright
python -m playwright install chromium
```

The virtual environment keeps Microsoft's Playwright for Python (Apache 2.0) outside the app. It only runs tests. In a new test terminal, run the `source` line again.

## Run against the development server

In one terminal, run `npm run dev` and leave it running. In your Python terminal, from the repo root, run the following scripts. They use `window.__spotterSupabase`, which exists only in development.

```sh
python tests/browser/account_test.py
python tests/browser/friends_test.py
python tests/browser/clips_test.py
```

- **account_test** checks sign-in and sign-out, profile names, a taken username, workout syncing in both directions, deletion and what stays on the phone.
- **friends_test** checks the feed and leaderboard, accepting a request, username search, sending a request, viewing a friend's profile and read-only workout, and removing a friend.
- **clips_test** plays Maya's sample video from `maya-clip.mp4`, checks sharing a new clip and its expiration date, then checks removal when the workout goes private.

## Run against the production preview

Stop the dev server with Control-C. In that terminal, run both commands to build the app and serve the result locally.

```sh
npm run build
npx vite preview
```

In the Python terminal, run these scripts.

```sh
python tests/browser/hide_test.py
python tests/browser/video_test.py
python tests/browser/run7.py
python tests/browser/recovery_test.py
```

- **hide_test** checks the five-second camera preview, hidden recording, continued recording while minimized and saved photo chunks.
- **video_test** checks how a saved workout becomes a video, what stays in browser storage, playback in workout details, feed autoplay and camera settings.
- **run7** opens `?demo` and takes screenshots of the feed, leaderboard, routine, filming, rest timer, dimming, exercise picker, finish screen, profile, settings and exercise search.

- **recovery_test** checks saving a weekly plan, tapping sore muscles, the closed-by-default descriptions, starting, pausing and skipping stretches, quick stretches, and clearing choices. It uses demo and empty histories at phone and desktop widths.

## Read the results

Read the printed answers and look for `errors: []`. A finished script can still report a failed or skipped check. For example, the preview should show at first, while “mentions photos while filming” should be false. Review the screenshots in `tests/browser/v7/`. Later runs overwrite them. Git ignores this folder.

## Optional settings

The scripts use Playwright's Chromium by default. To use an installed Chrome instead, set `CHROME_PATH` to its executable. Set `BASE_URL` to the local address Vite prints if it differs from `http://localhost:5173/` (dev) or `http://localhost:4173/` (preview). Leave off `?demo` because run7 adds it. These examples apply to one run each.

```sh
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" python tests/browser/clips_test.py
BASE_URL=http://localhost:4174/ python tests/browser/run7.py
python tests/browser/recovery_test.py
```

Run `python tests/browser/coach_test.py` against the production preview. It checks the training setup, weekly planner, warm-up, soreness shared with Recovery and forgotten after two days, the check-in after a workout, and a rest day for pain. It uses a temporary browser with empty and demo history.

Run `python tests/browser/welcome_test.py` against preview to check the welcome pages: every question, skipping, the plan, ages under 13, and that people who already use Spotter never see them. Other tests start with `SEEN_WELCOME`.

Run `python tests/browser/logging_test.py` against preview to check Workout settings, the warm-up player, plates, effort, supersets and the stopwatch at three sizes.

Run `python tests/browser/builder_test.py` against preview to check gym equipment, time changes, swaps and next weights with synthetic history.

Run `python tests/browser/paper_test.py` on preview to check the feed, illustrated clips, comments, grade breakdown, settings and exercise playback. The friends test also checks adding and deleting props and comments using its fake Supabase server.

### Exercise demonstrations

With a production preview running, run `python tests/browser/forms_test.py`. It checks local and YouTube videos, reduced motion, playback speed, seeking, narrow layouts and whether each local exercise and stretch video loads at its expected resolution. The test saves five frames per clip to `v7/review-*.jpg`. Inspect the movement, equipment, hands, feet and camera angle when changing clips. Watch the full rep too. A stand-in for YouTube checks that the player loads only on a tap, stays on the same page and closes. Check real availability and exercise form separately. Use a browser with H.264 support. For example, on a Mac with Chrome installed, run `CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" python tests/browser/forms_test.py`.

Run `python tests/browser/session_test.py` against preview. It checks weekly minutes, the hip thrust video, camera preview, record celebrations, returning to busy equipment, switching routines, playing a demo without selecting the exercise, recap navigation, the star animation, replay and the workout chart. It uses demo data.

### 3D exercise demos

Use a WebGL 2 browser. If needed, set `CHROME_PATH` as described above.

- With `npm run dev` running, use `python tests/browser/studio_test.py` to check both athletes, the five original shortcuts, playback, seeking, rotation, zoom and responsive layout at `/dev/form/`.
- On that same dev server, `python tests/browser/rig_review.py` renders every mapped exercise at four points in a cycle. It checks for blank frames and saves labeled contact sheets in `v7/rig-review-*.jpg`. The four images use the default camera, the side and a rear angle, with both models represented. Check the sheets for missing parts, grip, equipment and clearance. Use the studio selector and slow playback to inspect transitions. Avoid editing the app while the browser generates these images because Vite reloads the page.
- After `npm run build` and `npm run preview`, run `python tests/browser/rigs_test.py` for opening exercises in 3D, switching between 3D and video, reduced motion, controls, narrow layouts and cleanup. It blocks YouTube requests. Run `forms_test.py` separately for the video library.

`npm test` also samples 121 points per exercise on each model and checks equipment transforms. Visual inspection and technical checks have limits. They cannot establish that every movement is appropriate for a particular lifter.


For exercise previews, `forms_test.py` and `session_test.py` check that the athlete appears first and no video or external frame is present. They then choose Video and check playback. YouTube checks use a fake player and require a separate Play tap. The local clip checks use the real files. To inspect a particular movement, open the development studio and choose its name. The URL updates so you can share that exact view with someone running the same branch locally.

### Timed workouts

Run `python tests/browser/timed_test.py` against the production preview. It logs two treadmill intervals, checks seconds rolling into minutes, and verifies distance, per-mile pace and average pace through undo, reload, recap and exercise history. Two saved one-mile sessions check that the faster time wins on Progress. It also tests a plank without miles, a custom timed exercise and the layout at 320 and 390 pixels.

### Muscle diagrams and Recovery demos

- With the production preview running, use `python tests/browser/muscles_test.py` to check muscle names, switching between front and back close-ups and resetting the view at two phone widths.
- Run `python tests/browser/recovery_test.py` and `python tests/browser/forms_test.py` on preview for 3D stretch selection, the optional video and the hold timer.
- With the development server running, use `python tests/browser/rig_review.py --stretches` to render four frames for each of the 40 stretches into `v7/stretch-review-*.jpg`. Check the opening position, transition, hold and opposite side against the instructions. Look closely at hand placement, foot contact and fixed supports. The script checks for empty frames. A human still needs to judge technique.

### Weekly goals and charts

Run `python tests/browser/charts_test.py` against a fresh production preview. It uses a Friday demo with the three-workout goal met. It checks Home, Training time, weekly totals, six- and twelve-week trends, exercise progress and muscle balance at 320, 390 and 1024 pixels. It checks that tapping across the week leaves the chart in place without a sheet, dismisses the details by keyboard and outside tap, checks for overlapping labels and checks the wide layout and empty weeks. Look at `v7/chart-*.png` for the graph labels and goal layout.


### Profile, grades and replies

Run `python tests/browser/insights_test.py` on preview. It checks the leaderboard scores, estimated day breakdown, weekly ring, sorted timelapses, profile editing from Settings, muscle ranges page and new neck demo at 320, 390 and 430 pixels. The chart test also checks selecting rolling ranges and switching the workout chart to the body view. The paper test covers local replies and hearts across closing and reopening a thread. The friends test covers replies and hearts with a fake server. Neither test runs a database migration or verifies live access policies.
