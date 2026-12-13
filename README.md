# Spotter

A workout tracker that films a timelapse of your workout. Log your exercises, sets, weight and reps like in Hevy, and prop your phone up to get a timelapse of the whole session like Latent.

**Open it:** https://jordanu307.github.io/gym-focus-app/

## Using it

1. Go to **Workout** and tap **Start empty workout**, or start one of your routines.
2. Tap **Start filming** and prop your phone up where it can see you. It takes a photo every few seconds.
3. Add exercises and log each set: weight, reps, then tick it off. Your numbers from last time show in grey, and the rest timer starts when you tick a set.
4. Tap the set number to mark warm-up, drop or failure sets.
5. Tap **Finish** to save. You'll see your records and the timelapse, which you can save as a video.

On iPhone, tap Share, then **Add to Home Screen** to use it like an app. Your workouts are saved on your phone for now; use **Profile > Export my workouts** as a backup.

## Developing

```
npm install
npm run dev     # open the localhost link; add ?demo for sample data and a fake camera
npm test
npm run build
```

Pushing to `main` deploys to GitHub Pages automatically (see `.github/workflows/deploy.yml`). See `AGENTS.md` for how everything fits together.
