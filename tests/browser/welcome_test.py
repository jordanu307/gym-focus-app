"""The welcome pages: every question, skipping, the plan, ages under 13, and who never sees them."""
import json
from datetime import datetime
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS


def start(browser, width=390, path="", height=844):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    page.set_default_timeout(8000)
    page.errors = []
    page.on("pageerror", lambda error: page.errors.append(str(error)))
    page.goto(PREVIEW_URL + path)
    return page


def tap(page, name):
    page.get_by_role("button", name=name, exact=True).click()


def pick(page, name):
    page.get_by_role("radio", name=name, exact=True).click()


def profile(page, key="spotter.v4"):
    return json.loads(page.evaluate(f"localStorage.getItem('{key}')"))["profile"]


def title(page, text):
    expect(page.locator(".welcome h1")).to_have_text(text)


def everything(browser, width):
    page = start(browser, width)
    title(page, "Watch yourself get stronger")
    expect(page.get_by_role("button", name="I already have an account")).to_be_visible()
    page.wait_for_timeout(2500)
    page.screenshot(path=SHOTS / f"welcome-{width}.png")
    tap(page, "Get started")
    go = page.get_by_role("button", name="Continue", exact=True)
    expect(go).to_be_disabled()  # nothing is picked for you
    page.get_by_label("Your name").fill("Jordan")
    go.click()
    title(page, "What are your goals?"); goal = lambda name: page.get_by_role("checkbox", name=name, exact=True)
    expect(page.get_by_role("checkbox")).to_have_count(6); expect(page.locator("[aria-checked=true]")).to_have_count(0); expect(go).to_be_disabled()
    for name in ["Get stronger", "Better cardio", "Stay consistent"]: goal(name).click()
    goal("Stay consistent").click(); expect(page.locator("[aria-checked=true]")).to_have_count(2); page.screenshot(path=SHOTS / f"welcome-goals-{width}.png"); go.click()
    # All picks every muscle, and takes them all away again.
    tap(page, "All"); expect(page.locator(".pick[aria-pressed=true]")).to_have_count(9); tap(page, "All"); expect(page.locator(".pick[aria-pressed=true]")).to_have_count(0); expect(go).to_be_disabled()
    tap(page, "Chest")
    tap(page, "Legs")
    go.click()
    title(page, "Have you lifted before?")  # the big muscles are enough, no page of exact parts
    for answer in ["Intermediate", None, "Full gym", "4 days", "Upper and lower", "45 min"]:
        expect(page.locator("[aria-checked=true]")).to_have_count(0)
        if answer: pick(page, answer)
        else:  # the push-ups slider: none, any number, and 100+ at the end
            bar, says = page.get_by_role("slider", name="How many push-ups can you do?"), page.locator(".push-ups output"); title(page, "How many push-ups can you do?")
            bar.fill("0"); expect(says).to_have_text("None yet"); bar.fill("100"); expect(says).to_have_text("100+"); page.screenshot(path=SHOTS / f"welcome-pushups-{width}.png"); bar.fill("37"); expect(says).to_have_text("37")
        assert page.locator(".welcome main").evaluate("el => el.scrollWidth <= el.clientWidth")
        go.click()
    page.get_by_label("Month").select_option("2")
    page.get_by_label("Day").select_option("31")
    page.get_by_label("Year").select_option("2000")
    expect(go).to_be_disabled()  # February 31st isn't a day
    page.get_by_label("Day").select_option("20")
    go.click()
    pick(page, "Male")
    go.click()
    def wheel(name, key, times=1):
        for _ in range(times): page.get_by_role("spinbutton", name=name).press(key)
    # The wheels: 5 ft 7 in to start, three clicks down is 5 ft 10 in, and centimeters say the same height.
    wheel("Inches", "ArrowDown", 3)
    expect(page.get_by_role("spinbutton", name="Inches")).to_have_attribute("aria-valuetext", "10 in")
    tap(page, "Centimeters")
    expect(page.get_by_role("spinbutton", name="Centimeters")).to_have_attribute("aria-valuetext", "178")
    tap(page, "Feet and inches")
    expect(page.locator(".wheel .on").last).to_have_text("10 in")
    go.click()
    wheel("Pounds", "PageDown", 3)
    expect(page.get_by_role("spinbutton", name="Pounds")).to_have_attribute("aria-valuetext", "165")
    tap(page, "Make my plan")
    title(page, "Your plan is ready, Jordan")
    expect(page.locator(".plan-week .on")).to_have_count(4)
    # Four days a week means four workouts, all of them saved, not one sample.
    expect(page.locator(".plan-day")).to_have_count(4); expect(page.locator(".plan-day").first.locator("li")).not_to_have_count(0)
    expect(page.locator(".plan-week p")).to_contain_text("Intermediate")
    page.get_by_role("button", name="Change my plan").click(); expect(page.locator(".split-page .next-tag")).to_have_text("Upper and lower"); page.locator(".split-page button[aria-label='Back']").click()
    page.screenshot(path=SHOTS / f"welcome-plan-{width}.png")
    go.click()
    title(page, "Save your progress")
    expect(page.get_by_role("button", name="Continue with Google")).to_be_visible()
    p = profile(page)
    assert (p["name"], p["aim"], p["build"], p["spots"], p["weekGoal"], p["sessionMinutes"], p["birthday"]) == ("Jordan", "strength", ["chest", "legs"], [], 4, 45, "2000-02-20"), p
    assert (p["metrics"]["weight"], p["metrics"]["feet"], p["metrics"]["inches"], p["metrics"]["gender"]) == ("165", "5", "10", "male"), p["metrics"]
    assert (p["coach"]["equipment"], p["coach"]["experience"], p["coach"]["pushups"]) == ("gym", "regular", 37), p["coach"]
    assert p["aims"] == ["strength", "cardio"] and p["coach"]["goal"] == "strength", p
    # The split became a routine for each day.
    assert p["split"]["id"] == "upper"
    routines = page.evaluate("JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith('spotter.') && JSON.parse(localStorage.getItem(k)).routines))).routines.map(r => r.name)")
    assert routines == ["Upper A", "Lower A", "Upper B", "Lower B"], routines
    tap(page, "Not now")
    # Home already has a workout ready, and the welcome pages never come back.
    expect(page.locator(".coach-card")).to_contain_text("Upper A"); expect(page.locator(".coach-card img")).not_to_have_count(0)
    # Any day of the week can be today's. Finish one and the next one is up.
    page.locator(".coach-card").click(); page.locator(".train-today").get_by_role("button", name="Lower B").click(); expect(page.locator(".coach h2.display-md")).to_have_text("Lower B")
    page.screenshot(path=SHOTS / f"welcome-today-{width}.png"); page.locator(".screen button[aria-label='Back']").click()
    page.evaluate("""() => { const k = Object.keys(localStorage).find((x) => x.startsWith('spotter.') && JSON.parse(localStorage.getItem(x)).routines), s = JSON.parse(localStorage.getItem(k)), t = Date.now() - 30 * 36e5;
        s.workouts = [{ id: 'w1', title: 'Upper A', unit: 'lb', startedAt: t, endedAt: t + 36e5, notes: '', timelapse: null, exercises: s.routines[0].exercises.map((x, i) => ({ key: 'e' + i, exId: x.exId, notes: '', restSec: 90, sets: [{ key: 's', type: 'normal', weight: 50, reps: 8, seconds: null, done: true, doneAt: t }] })) }]; localStorage.setItem(k, JSON.stringify(s)); }""")
    page.reload(); expect(page.locator(".coach-card")).to_contain_text("Lower A")
    # Changing how often you train offers new routines, and keeps the ones you edited.
    page.get_by_role("button", name="Workout", exact=True).last.click(); expect(page.locator(".today-card b").first).to_have_text("Lower A"); expect(page.locator(".plan-line", has_text="Today")).to_contain_text("Lower A")
    page.get_by_role("button", name="See Upper B").click(); page.get_by_role("button", name="Edit", exact=True).click(); page.get_by_role("button", name="Remove").first.click(); page.get_by_role("button", name="Save", exact=True).click(); page.locator(".screen").last.get_by_role("button", name="Back").click()
    page.get_by_role("button", name="Profile", exact=True).last.click(); page.locator("button[aria-label='Settings']").click(); page.locator(".set-row", has_text="Weekly goal").locator("select").select_option("6")
    page.get_by_text("Update your routines to match?").wait_for(); page.get_by_role("button", name="Update", exact=True).click(); page.wait_for_timeout(400)
    routines = page.evaluate("JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith('spotter.') && JSON.parse(localStorage.getItem(k)).routines))).routines.map(r => r.name)")
    assert routines == ["Upper A", "Lower A", "Lower B", "Upper C", "Lower C", "Upper B"], routines
    page.locator(".screen button[aria-label='Back']").click(); page.get_by_role("button", name="Home", exact=True).last.click()
    page.reload()
    expect(page.locator(".coach-card")).to_be_visible()
    expect(page.locator(".welcome")).to_have_count(0)
    assert not page.errors, page.errors
    page.close()


def skipping(browser):
    page = start(browser, 320, height=568)
    tap(page, "Get started")
    seen = []
    while page.get_by_role("button", name="Skip", exact=True).count():
        seen.append(page.locator(".welcome h1").inner_text())
        tap(page, "Skip")  # one page at a time
        page.wait_for_timeout(60)
    assert len(seen) == 13 == len(set(seen)), seen
    title(page, "Your plan is ready")
    p = profile(page)
    assert p["name"] == "" and p["coach"]["equipment"] == "home" and p["weekGoal"] == 3 and p["birthday"] == "", p
    # Skipping everything still leaves you with a week of workouts.
    assert p["split"]["id"] == "full" and p["split"]["auto"], p["split"]
    expect(page.locator(".plan-day")).to_have_count(3)
    assert not p["metrics"].get("weight") and not p["metrics"].get("feet"), "Skipping must not save the number the wheel showed"
    page.get_by_role("button", name="Continue", exact=True).click()
    tap(page, "Not now")
    expect(page.locator(".coach-card")).to_be_visible()
    assert not page.errors, page.errors
    page.close()


def my_days(browser, width, height=844):
    """"Let me pick": your own muscles for each day, one day at a time."""
    page = start(browser, width, height=height); go = page.get_by_role("button", name="Continue", exact=True); later = page.get_by_role("button", name="Next day", exact=True)
    tap(page, "Get started")
    def skip_to(text):
        while text not in page.locator(".welcome h1").inner_text(): tap(page, "Skip"); page.wait_for_timeout(60)
    skip_to("How many days a week?"); pick(page, "4 days"); go.click(); title(page, "How do you want to split it up?")
    expect(page.get_by_role("radio").first).to_have_attribute("aria-label", "Pick for me"); expect(page.get_by_role("radio").nth(1)).to_have_attribute("aria-label", "Let me pick")
    page.screenshot(path=SHOTS / f"own-choice-{width}.png"); pick(page, "Let me pick"); go.click()
    title(page, "What do you train on day 1?"); expect(page.get_by_role("tab")).to_have_count(4); expect(later).to_be_disabled()
    tap(page, "Chest"); tap(page, "Arms"); page.wait_for_timeout(200); page.screenshot(path=SHOTS / f"own-days-{width}.png"); later.click()
    title(page, "What do you train on day 2?"); tap(page, "Legs"); later.click(); title(page, "What do you train on day 3?"); page.locator(".pick", has_text="Back").click(); later.click(); title(page, "What do you train on day 4?"); tap(page, "Legs")
    # Every day has something, so it's Continue now. Going back to a day shows what you picked and lets you change it.
    expect(go).to_be_enabled(); page.get_by_role("tab", name="Day 1: Chest, Arms").click(); expect(page.get_by_role("button", name="Chest", exact=True)).to_have_attribute("aria-pressed", "true"); tap(page, "Abs"); tap(page, "Abs")
    page.screenshot(path=SHOTS / f"own-done-{width}.png"); assert page.locator(".welcome main").evaluate("el => el.scrollWidth <= el.clientWidth"); go.click()
    title(page, "How long is a workout?"); expect(page.get_by_role("radio")).to_have_count(8); expect(page.get_by_role("radio", name="10 min", exact=True)).to_be_visible(); page.screenshot(path=SHOTS / f"lengths-{width}.png"); pick(page, "120+ min"); go.click()
    title(page, "When were you born?"); skip_to("Your plan is ready"); p = profile(page)
    assert p["sessionMinutes"] == 120 and p["weekGoal"] == 4 and p["split"]["id"] == "own" and [d["name"] for d in p["split"]["days"]] == ["Chest and arms", "Leg day A", "Back day", "Leg day B"], p["split"]
    expect(page.locator(".plan-day")).to_have_count(4); expect(page.locator(".plan-week")).to_contain_text("120+ min"); page.screenshot(path=SHOTS / f"own-plan-{width}.png"); assert not page.errors, page.errors; page.close()
    # Skipping that page means Spotter picks, and no question gets lost on the way.
    page = start(browser, width, height=height); tap(page, "Get started"); skip_to("How do you want to split it up?"); pick(page, "Let me pick"); page.get_by_role("button", name="Continue", exact=True).click(); title(page, "What do you train on day 1?"); tap(page, "Skip"); title(page, "How long is a workout?")
    page.get_by_role("button", name="Back", exact=True).click(); title(page, "How do you want to split it up?"); skip_to("Your plan is ready"); assert profile(page)["split"]["auto"]; page.close()


def young(browser):
    page = start(browser)
    tap(page, "Get started")
    while page.locator(".born").count() == 0:
        tap(page, "Skip")
        page.wait_for_timeout(60)
    page.get_by_label("Month").select_option("1")
    page.get_by_label("Day").select_option("1")
    page.get_by_label("Year").select_option(str(datetime.now().year - 11))
    tap(page, "Continue")
    for _ in range(3):
        tap(page, "Skip")
        page.wait_for_timeout(60)
    page.get_by_role("button", name="Continue", exact=True).click()
    title(page, "You’re all set")
    expect(page.get_by_role("button", name="Continue with Google")).to_have_count(0)
    tap(page, "Start training")
    expect(page.locator(".coach-card")).to_be_visible()
    page.close()


def old_friends(browser):
    # Anyone who already uses Spotter, and the demo, goes straight in. The preview link still shows it.
    page = browser.new_page()
    page.add_init_script("localStorage.setItem('spotter.v4', JSON.stringify({ profile: { name: 'Sam' } }))")
    page.goto(PREVIEW_URL)
    expect(page.locator(".tabbar")).to_be_visible()
    expect(page.locator(".welcome")).to_have_count(0)
    page.close()
    page = start(browser, path="?demo")
    expect(page.locator(".tabbar")).to_be_visible()
    page.goto(PREVIEW_URL + "?demo&welcome")
    title(page, "Watch yourself get stronger")
    page.close()


def tour(browser):
    """?demo&welcome: welcome pages into the app with sample workouts, starting over for each person."""
    page = start(browser, path="?demo&welcome")
    for name, handle in [("Jordan", "jordan.lifts"), ("Zoë K", "zoek.lifts")]:
        page.goto(PREVIEW_URL + "?demo&welcome")
        tap(page, "Get started")
        page.get_by_label("Your name").fill(name)
        tap(page, "Continue")
        while page.get_by_role("button", name="Skip", exact=True).count():
            tap(page, "Skip")
            page.wait_for_timeout(60)
        title(page, f"Your plan is ready, {name}")
        page.get_by_role("button", name="Continue", exact=True).click()
        tap(page, "Continue with Google")
        # Straight into the app, with nothing left over from the last person.
        expect(page.locator(".coach-card")).to_be_visible()
        expect(page.locator(".active, .mini")).to_have_count(0)
        assert page.url.endswith("?demo"), page.url
        state = json.loads(page.evaluate("localStorage.getItem('spotter.demo.v5')"))
        p = state["profile"]
        assert (p["name"], p["username"], p["bio"], p["gym"]) == (name, handle, "", ""), p
        assert len(state["workouts"]) == 12 and not state["active"]
        # Leave a mess for the next person. A plain reload keeps it; opening the tour again doesn't.
        page.get_by_role("button", name="Workout", exact=True).last.click()
        page.locator(".plan-line .btn").first.click()
        page.reload()
        assert json.loads(page.evaluate("localStorage.getItem('spotter.demo.v5')"))["active"]
    assert not page.errors, page.errors
    page.close()


with sync_playwright() as p:
    SHOTS.mkdir(exist_ok=True)
    browser = p.chromium.launch(executable_path=CHROME_PATH, args=["--use-gl=angle", "--use-angle=swiftshader"])
    for width in (390, 320, 1100):
        everything(browser, width)
    for size in ((393, 852), (320, 568), (1100, 844)):
        my_days(browser, *size)
    skipping(browser)
    young(browser)
    old_friends(browser)
    tour(browser)
    browser.close()
    print("Welcome passed")
