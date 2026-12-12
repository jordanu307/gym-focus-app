# Spotter

Count your reps from the camera, film a timelapse of every set, and compete with friends on reps, sets, time, rep quality and focus.

**Open it:** https://jordanu307.github.io/gym-focus-app/

Squats are counted now. More exercises come next.

## Using it

1. Prop your phone up 2 to 3 meters away so it sees your whole body, from the side if you can.
2. Turn on the camera and stand still for a second. The status turns green when it has locked onto you.
3. Tap **Start set**, lift, then tap **End set**. Fix the rep count if it's wrong and add the weight.
4. Rest. The timer tells you when your rest goal is up. Tap **Finish** when the workout is done.

On iPhone, tap Share, then **Add to Home Screen** to use it like an app.

## Developing

```
npm install
npm run dev     # open the localhost link; add ?demo for a simulated lifter
npm test        # rep counter tests
npm run build
```

Pushing to `main` deploys to GitHub Pages automatically (see `.github/workflows/deploy.yml`).

See `AGENTS.md` for how the rep counter works, sources, and the dataset plan for more exercises.
