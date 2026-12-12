# Squat Counter Test

Step 1 of a gym focus app: a single web page that uses the phone camera to count squats, so I can measure how accurate camera-based rep counting is before building anything else.

**Try it:** https://jordanu307.github.io/gym-focus-app/

## What it does

- Tracks your body with Google's MediaPipe Pose Landmarker, right in the browser (no server, nothing uploaded)
- Measures your knee angle from the leg the camera sees best
- Calibrates to you: stand still, then do 2 slow, full squats, and it learns your top and bottom angles
- Counts a rep when you go down past the "down line" and come back up past the "up line"
- Says each rep number out loud
- Warns you when someone else is in frame
- Logs every test set (what it counted vs. what you actually did) and shows accuracy
- Exports results as CSV, and the knee-angle data as JSON, for each set

## Run it on your laptop

The camera only works on `https` or `localhost`.

1. Install the **Live Server** extension in VS Code.
2. Right-click `index.html` and choose **Open with Live Server**.

Or from a terminal in this folder: `npx serve .` and open the address it prints.

## Run it on your phone (GitHub Pages)

1. Push this repo to GitHub.
2. On GitHub, go to **Settings > Pages**, set Source to **Deploy from a branch**, pick `main` and `/ (root)`, and save.
3. After a minute, open `https://<your-username>.github.io/<repo-name>/` on your phone and allow camera access.

## How to test

1. Prop the phone sideways at about hip height, 2 to 3 meters away, with your whole body in frame from the side.
2. Tap **Start camera**, stand still for a second, then do 2 slow, full squats to calibrate.
3. Do a normal set. Tap **End set** and enter how many reps you actually did.
4. Repeat for about 30 sets. Mix it up: fast and slow reps, deep and shallow, different lighting and clothes.
5. Download the CSV and look at which sets were wrong. Adjust **Tuning** and test again.

## Tuning settings

| Setting | Default | What it does |
| --- | --- | --- |
| Depth needed | 75% | How far down (share of your calibrated range) before a rep can count |
| Lockout needed | 85% | How far back up before the rep counts |
| Smoothing | 0.60 | Higher cancels more jitter but reacts slower |
| Minimum confidence | 50% | Frames where the hip, knee or ankle are less certain than this are ignored |
| Fastest rep allowed | 0.5 s | Reps closer together than this count as one |

## Results

| Date | Sets | Exactly right | Average miss | Notes |
| --- | --- | --- | --- | --- |
| | | | | |

## How the counting works

The rep logic lives in the `RepEngine` class, between the `ENGINE START` and `ENGINE END` comments in `index.html`. It has no camera or page code in it, so it can be tested on its own with fake angle data.

Run the tests (needs Node.js):

```
node tests/engine-test.cjs
```

They simulate normal, fast, jittery, deep and half reps, and check that half reps and standing still never count.
