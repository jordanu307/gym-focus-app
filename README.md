# Spotter

A workout tracker that films a timelapse of your workout and grades it when you finish. Log exercises, sets, weight and reps, prop your phone up to film the session, and compare your week with friends.

**Open it:** https://jordanu307.github.io/gym-focus-app/ (add `?demo` to try it with sample workouts)

## Using it

1. Go to **Workout** and tap **Start empty workout**, or start one of your routines.
2. Prop your phone up and tap the red **record** button. Auto films like the iPhone's Time-Lapse: fast at first, slower as the workout goes on, so every workout becomes a 12 to 24 second video.
3. Add exercises (about 800, grouped by muscle, or create your own) and log each set: weight, reps, then tick it off. Last time's numbers show in grey and the rest timer starts on its own.
4. Leave the phone alone and the screen dims. It lights back up 5 seconds before your rest is over, then chimes.
5. Tap an exercise's picture to see how to do it.
6. Tap **Finish** for your grade (volume, rest, progress, completion and focus), your records, and the timelapse, which you can save as a video.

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
