# Spotter

A workout tracker that films a timelapse of your workout and scores it when you finish. Log exercises, sets, weight and reps, prop your phone up to film the session, and compare your week with friends.

**Open it:** https://jordanu307.github.io/gym-focus-app/ (add `?demo` to try it with sample workouts)

## Using it

1. Go to **Workout** and tap **Start today's workout**, start any day of your plan, or pick from **Ready-made workouts**, **Empty workout** and **Timed workout**.
2. Prop your phone up and tap the red **record** button. Auto films like the iPhone's Time-Lapse: fast at first, slower as the workout goes on, so every workout becomes a 12 to 24 second video.
3. Add exercises (about 800, grouped by muscle, or create your own) and log each set: weight, reps, then tick it off. Last time's numbers show in grey and the rest timer starts on its own.
4. Each exercise gets a suggested rest time based on research (about 2:30 to 3:00 for heavy squats and presses, 1:15 for curls and raises, 0:45 for abs). Tap the rest chip to change it; Spotter remembers your pick for that exercise.
5. While filming, tap the picture to log a set. Leave the phone alone for 10 seconds and the screen dims while the camera keeps going. It lights back up 5 seconds before your rest is over, then chimes.
6. Tap an exercise's name or picture to see how to do it. The animation shows the equipment: barbell, dumbbell, kettlebell, cable, machine or band.
7. Tap **Finish** for your score out of 100, your records, which muscles you trained, and your targets for next time, and the timelapse, which you can save as a video.
8. Timelapses in the feed play on their own as you scroll past them. Tap one to pause it.

On iPhone, tap Share, then **Add to Home Screen** to use it like an app. Workouts are saved on your phone for now; **Profile > Settings > Export my workouts** makes a backup.

## Developing

```
npm install
npm run dev     # open the localhost link; add ?demo for sample data and a fake camera
npm test
npm run build
```

Open `/dev/patterns.html` on the dev server to see every exercise animation. `npm run import-exercises` rebuilds the exercise list from free-exercise-db.

Pushing to `main` deploys to GitHub Pages automatically (see `.github/workflows/deploy.yml`). See `AGENTS.md` for how everything fits together.
