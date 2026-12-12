# Gym Focus App: notes for AI assistants

Read this before helping with this repo.

## What this project is

A gym app that keeps you off your phone during workouts. You prop your phone up, start a session, and the app films a timelapse, counts your reps from the camera, and runs your rest timer. Leaving the app pauses the session and counts as "time away".

The long-term goal is a real app with user accounts, similar to the Latent focus timelapse app.

## Where it is now: step 1, testing the rep counter

`index.html` is a single-page prototype that counts squats from the phone camera. It exists only to measure how accurate camera-based rep counting is before anything else gets built.

- Live site (GitHub Pages): https://jordanu307.github.io/gym-focus-app/
- Pose tracking: MediaPipe Pose Landmarker (`@mediapipe/tasks-vision`, loaded from a CDN), running in the browser
- Knee angle comes from the hip, knee and ankle on the leg the camera sees best
- 2 calibration squats learn the user's top and bottom knee angles
- A rep counts when the smoothed angle drops below the "down line" and comes back above the "up line"
- Each test set is logged with the counted vs. actual reps, and can be exported as CSV and JSON

## Files

- `index.html`: the whole app (HTML, CSS and JS in one file)
- `tests/engine-test.cjs`: tests for the rep logic using simulated squats
- `README.md`: how to run and test it

## Rules for changes

- Keep everything in `index.html` with no build step, so GitHub Pages keeps working.
- The rep logic is the `RepEngine` class between `// ENGINE START` and `// ENGINE END`. Keep it pure: no DOM, camera or `window` code inside it.
- After any change to `RepEngine` or `jointAngle`, run `node tests/engine-test.cjs` and make sure everything passes. Add a test case for any bug you fix.
- Explain your plan before editing, and keep changes small.
- I'm a high school student learning as I build. Explain anything new in plain words.

## Roadmap

1. Rep counter test page (now)
2. Test on myself: about 30 sets with known counts. Tune until most sets are exactly right.
3. Backend and focus session: Supabase logins, workout and set tables, timelapse storage, focus timer, rest countdown
4. Give it to 5 to 10 testers. Their +/- corrections save angle data with the right count, which becomes the dataset.
5. Improve, then add more lifts one at a time

After step 2, the real app gets built in React as an installable web app (PWA) on Vercel, with Supabase. React Native with Expo comes later only if App Store features are needed, like push notifications or blocking other apps.
