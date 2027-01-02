"""Takes the little picture of every exercise (public/moves/m and /f) and every piece of equipment (public/gear).

Run it again after changing how a move looks or adding exercises:
  npm run dev                               (leave this running)
  python3 scripts/make_pictures.py          every picture, about 20 minutes
  python3 scripts/make_pictures.py bench-bb squat-bb     only these (warm-march for a warm-up move)

It opens dev/pictures.js in a browser, which uses the app's own 3D model, so nothing comes from the internet.
"""
import base64, os, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent / "public"
URL = os.getenv("DEV_URL", "http://localhost:5173") + "/privacy.html"
WORKERS = int(os.getenv("WORKERS", "4"))
# Equipment: which exercise's gear to photograph, and from where. `person` keeps the model in the picture.
GEAR = {
    "barbell": ("squat-bb", {"cycle": 0}), "dumbbell": ("curl-db", {}), "machine": ("chest-press-m", {}), "cable": ("pushdown", {}),
    "smith-machine": ("fx-smith_machine_bench_press", {}), "bodyweight": ("push-up", {"person": True}), "kettlebell": ("fx-kettlebell_dead_clean", {"cycle": 0, "yaw": 25, "pitch": 18}),
    "ez-bar": ("fx-ez-bar_curl", {}), "band": ("fx-band_pull_apart", {"person": True}), "medicine-ball": ("fx-overhead_slam", {"person": True}),
    "exercise-ball": ("fx-exercise_ball_crunch", {}), "other": ("fx-battling_ropes", {}),
    "bench": ("fx-bench_dips", {}), "rack": ("fx-rack_pulls", {}), "pulldown": ("lat-pulldown", {}), "legs": ("leg-press", {}), "extension": ("leg-ext", {}),
    "curl": ("leg-curl", {}), "calves": ("calf-raise", {}), "shoulder": ("shoulder-press-m", {}),
}

# Warm-up moves that aren't exercises, and the moment of each that shows it best.
WARM = {"march": .75, "armcircles": .25, "torsotwist": .75, "cat": .5, "legswing": .25, "hipcircle": .5}


def work(jobs):
    problems = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROME_PATH") or None, args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
        page = browser.new_page(bypass_csp=True)
        page.goto(URL)
        for paths, exercise, options in jobs:
            try:
                # The second picture (the female model) is taken from the same spot as the first.
                urls = page.evaluate("""async ([id, o, two]) => { const { picture } = await import('/dev/pictures.js'); const a = picture(id, o);
                    return two ? [a.url, picture(id, { ...o, female: true, view: a.view }).url] : [a.url]; }""", [exercise, options, len(paths) > 1])
                for path, url in zip(paths, urls):
                    path.parent.mkdir(parents=True, exist_ok=True)
                    path.write_bytes(base64.b64decode(url.split(",")[1]))
            except Exception as error:  # keep going, and list what failed at the end
                problems.append((exercise, str(error)[:160]))
        browser.close()
    return problems


if __name__ == "__main__":
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROME_PATH") or None)
        page = browser.new_page(bypass_csp=True); page.goto(URL)
        ids = page.evaluate("async () => (await import('/src/data/exercises.js')).EXERCISES.map((e) => e.id)")
        browser.close()
    jobs = [([ROOT / "moves" / who / f"{id}.webp" for who in "mf"], id, {}) for id in ids if (not only and "--gear" not in sys.argv) or id in only]
    jobs += [([ROOT / "moves" / who / f"warm-{id}.webp" for who in "mf"], f"warm-{id}", {"cycle": t, "yaw": None}) for id, t in WARM.items() if (not only and "--gear" not in sys.argv) or f"warm-{id}" in only]
    if "--missing" in sys.argv: jobs = [j for j in jobs if not all(p.exists() for p in j[0])]
    if not only:
        jobs += [([ROOT / "gear" / f"{name}.webp"], id, {**{k: v for k, v in o.items() if k != "person"}, "gearOnly": not o.get("person"), "size": 256}) for name, (id, o) in GEAR.items()]
    start = time.time()
    with ThreadPoolExecutor(WORKERS) as pool:
        problems = sum(pool.map(work, [jobs[i::WORKERS] for i in range(WORKERS)]), [])
    print(f"{len(jobs) - len(problems)} done in {time.time() - start:.0f} s")
    for problem in problems: print("Failed:", *problem)
    sys.exit(bool(problems))
