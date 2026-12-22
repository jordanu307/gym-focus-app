"""Lift goals: set, forecast, edit, reach during a workout, celebrate and delete. Run on preview."""
import json
from datetime import date, timedelta
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS

KEY = "spotter.demo.v5"


def run(p, width, height, name):
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_page(viewport={"width": width, "height": height})
    errors = []
    page.on("pageerror", lambda e: (errors.append(str(e)), print("page error:", e)))
    page.on("dialog", lambda d: d.accept())
    page.set_default_timeout(8000)

    def tap(label):
        page.get_by_role("button", name=label, exact=True).last.click()

    def shot(label):
        page.wait_for_timeout(750)
        page.screenshot(path=SHOTS / f"goals-{name}-{label}.png")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), label
        wide = page.evaluate("[...document.querySelectorAll('.goals .screen-body, .story-stage')].some(e => e.scrollWidth > e.clientWidth + 1)")
        assert not wide, label + " scrolls sideways"

    store = lambda: json.loads(page.evaluate(f"localStorage.getItem('{KEY}')"))

    page.goto(PREVIEW_URL + "?demo")
    home = page.locator(".goal-home")
    home.wait_for(timeout=30000)
    expect(home).to_contain_text("225")
    home.scroll_into_view_if_needed()
    shot("home")

    # The list, with a reached goal of its own.
    page.locator(".goal-home-all").click()
    expect(page.locator(".goal-row")).to_have_count(2)
    expect(page.locator(".goal-won")).to_contain_text("Deadlift")
    shot("list")

    # A new goal: the drawing, suggestions, dialer and forecast follow each other.
    tap("New goal")
    form = page.locator(".goal-form")
    form.get_by_role("button", name="Lat Pulldown").click()
    expect(form.locator(".load-art.stack")).to_be_visible()
    form.get_by_role("button", name="Bench Press", exact=True).click()
    form.get_by_role("button", name="185 lb", exact=True).click()
    expect(form.locator(".goal-dialer strong")).to_have_text("185lb")
    form.get_by_role("button", name="5 lb less").click()
    expect(form.locator(".goal-dialer strong")).to_have_text("180lb")
    for _ in range(4):
        form.get_by_role("button", name="5 lb less").click()
    expect(form.locator(".goal-preview")).to_contain_text("already done this")
    expect(form.get_by_role("button", name="Set goal")).to_be_disabled()
    for _ in range(3):
        form.get_by_role("button", name="5 lb more").click()
    expect(form.locator(".goal-preview")).to_contain_text("You look ready to try it")
    for _ in range(3):
        form.get_by_role("button", name="5 lb more").click()
    form.locator("input[type=date]").fill((date.today() + timedelta(days=3)).isoformat())
    expect(form.locator(".goal-preview")).to_contain_text("Behind your date")
    form.locator("input[type=date]").fill((date.today() + timedelta(days=200)).isoformat())
    expect(form.locator(".goal-preview")).to_contain_text("Ahead of your date")
    shot("form")
    for _ in range(2):
        form.get_by_role("button", name="5 lb less").click()
    form.get_by_role("button", name="Set goal").click()
    expect(page.locator(".goal-hero h2")).to_have_text("180 lb for 5 reps")
    expect(page.locator(".goal-beat li")).to_have_count(3)
    shot("goal")

    # Editing keeps the place it started from.
    before = store()["goals"][0]
    tap("Edit")
    page.locator(".goal-form").get_by_role("button", name="One less rep").click()
    page.locator(".goal-form").get_by_role("button", name="Save goal").click()
    expect(page.locator(".goal-hero h2")).to_have_text("180 lb for 4 reps")
    after = store()["goals"][0]
    assert after["id"] == before["id"] and after["startMax"] == before["startMax"] and after["createdAt"] == before["createdAt"]
    tap("Back")
    expect(page.locator(".goal-row")).to_have_count(3)
    tap("Back")

    # An exercise with no usable weight can't have a goal.
    page.get_by_role("button", name="Profile", exact=True).click()
    tap("Goals")
    tap("New goal")
    page.locator(".goal-form").get_by_role("button", name="Another lift").click()
    page.locator(".picker input").first.fill("plank")
    page.locator(".picker").get_by_text("Plank", exact=True).first.click()
    expect(page.locator(".goal-problem")).to_be_visible()
    tap("Close")
    tap("Back")

    # Reach a goal in a live workout.
    page.get_by_role("button", name="Workout", exact=True).click()
    page.locator(".routine", has_text="Push day").get_by_role("button", name="Start routine").click()
    card = page.locator(".ex-card").first
    live = card.locator(".live-goal")
    expect(live).to_contain_text("Goal")
    row = card.locator("tbody tr").nth(1)
    row.locator("input").nth(0).fill("185")
    row.locator("input").nth(1).fill("5")
    expect(live).not_to_contain_text("reached")
    row.get_by_role("button").last.click()
    expect(live).to_contain_text("Goal reached")
    live.scroll_into_view_if_needed()
    shot("live")
    page.get_by_role("button", name="Finish").first.click()
    page.wait_for_timeout(400)
    save = page.get_by_role("button", name="Save workout")
    if save.count():
        save.last.click()
    page.locator(".story").wait_for()
    page.get_by_role("button", name="Goal reached", exact=False).last.click()
    expect(page.locator(".story-goal .load-art.done")).to_have_count(2)  # 185 x 5 also covers 180 x 4
    shot("celebrate")
    tap("Skip")
    expect(page.locator(".goal-banner")).to_have_count(2)
    shot("detail")
    page.locator(".goal-banner").first.click()
    expect(page.locator(".goal-when")).to_contain_text("Reached")
    shot("reached")
    count = len(store()["goals"])
    tap("Delete goal")
    assert len(store()["goals"]) == count - 1

    # Saved after a reload, and the progress tab links to it.
    page.reload()
    page.locator(".goal-home").wait_for(timeout=30000)
    expect(page.locator(".goal-home")).to_contain_text("Squat")

    # Nothing set yet.
    page.evaluate(f"s=JSON.parse(localStorage.getItem('{KEY}')); s.goals=[]; localStorage.setItem('{KEY}',JSON.stringify(s))")
    page.reload()
    page.get_by_role("button", name="Set a lift goal").wait_for(timeout=30000)
    page.get_by_role("button", name="Profile", exact=True).click()
    tap("Goals")
    expect(page.locator(".goals-empty")).to_be_visible()
    shot("empty")

    # Under 18 and in kilograms: five or more reps, weights in kg.
    page.evaluate(f"""s=JSON.parse(localStorage.getItem('{KEY}')); s.profile.unit='kg';
      s.profile.coach={{goal:'muscle',equipment:'gym',experience:'regular',pushups:'yes',metrics:{{units:'metric',age:'16'}}}}; localStorage.setItem('{KEY}',JSON.stringify(s))""")
    page.reload()
    page.get_by_role("button", name="Set a lift goal").click(timeout=30000)
    form = page.locator(".goal-form")
    expect(form.get_by_role("button", name="One less rep")).to_be_disabled()
    expect(form.get_by_role("button", name="2.5 kg more")).to_be_visible()
    shot("teen-kg")
    form.get_by_role("button", name="Set goal").click()
    expect(page.locator(".goal-hero h2")).to_contain_text("kg for 5 reps")

    # Someone with no workouts at all still gets a working form.
    page.evaluate(f"s=JSON.parse(localStorage.getItem('{KEY}')); s.goals=[]; s.workouts=[]; localStorage.setItem('{KEY}',JSON.stringify(s))")
    page.reload()
    page.get_by_role("button", name="Profile", exact=True).click(timeout=30000)
    tap("Goals")
    tap("Set a goal")
    form = page.locator(".goal-form")
    expect(form.get_by_role("button", name="Set goal")).to_be_disabled()
    form.get_by_role("button", name="Choose a lift").click()
    page.locator(".picker input").first.fill("bench press")
    page.locator(".picker").get_by_text("Bench Press", exact=False).first.click()
    form.get_by_role("button", name="Set goal").click()
    expect(page.locator(".goal-when")).to_contain_text("Log this lift to begin")
    shot("first")

    assert not errors, errors
    browser.close()
    print(name, "passed")


with sync_playwright() as p:
    SHOTS.mkdir(exist_ok=True)
    run(p, 390, 844, "phone")
    run(p, 320, 640, "small")
    run(p, 1280, 860, "desktop")
