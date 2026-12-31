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
    for question, answer in [("What’s your main goal?", "Get stronger")]:
        title(page, question)
        expect(page.locator("[aria-checked=true]")).to_have_count(0)
        pick(page, answer)
        go.click()
    tap(page, "Chest")
    tap(page, "Legs")
    go.click()
    title(page, "Any exact parts?")
    tap(page, "Upper chest")
    go.click()
    for answer in ["I train regularly", "More than 10", "Full gym", "4 days", "Upper and lower", "45 min"]:
        expect(page.locator("[aria-checked=true]")).to_have_count(0)
        pick(page, answer)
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
    expect(page.locator(".plan-first li")).not_to_have_count(0)
    page.screenshot(path=SHOTS / f"welcome-plan-{width}.png")
    go.click()
    title(page, "Save your progress")
    expect(page.get_by_role("button", name="Continue with Google")).to_be_visible()
    p = profile(page)
    assert (p["name"], p["aim"], p["build"], p["spots"], p["weekGoal"], p["sessionMinutes"], p["birthday"]) == ("Jordan", "strength", ["chest", "legs"], ["upperChest"], 4, 45, "2000-02-20"), p
    assert (p["metrics"]["weight"], p["metrics"]["feet"], p["metrics"]["inches"], p["metrics"]["gender"]) == ("165", "5", "10", "male"), p["metrics"]
    assert (p["coach"]["equipment"], p["coach"]["experience"], p["coach"]["pushups"]) == ("gym", "regular", 10), p["coach"]
    # The split became a routine for each day.
    assert p["split"]["id"] == "upper"
    routines = page.evaluate("JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith('spotter.') && JSON.parse(localStorage.getItem(k)).routines))).routines.map(r => r.name)")
    assert routines[:2] == ["Upper body", "Lower body"], routines
    tap(page, "Not now")
    # Home already has a workout ready, and the welcome pages never come back.
    expect(page.locator(".coach-card")).to_contain_text("Today’s workout")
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
    assert not p["metrics"].get("weight") and not p["metrics"].get("feet"), "Skipping must not save the number the wheel showed"
    page.get_by_role("button", name="Continue", exact=True).click()
    tap(page, "Not now")
    expect(page.locator(".coach-card")).to_be_visible()
    assert not page.errors, page.errors
    page.close()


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
        page.get_by_role("button", name="Start routine", exact=True).first.click()
        page.reload()
        assert json.loads(page.evaluate("localStorage.getItem('spotter.demo.v5')"))["active"]
    assert not page.errors, page.errors
    page.close()


with sync_playwright() as p:
    SHOTS.mkdir(exist_ok=True)
    browser = p.chromium.launch(executable_path=CHROME_PATH, args=["--use-gl=angle", "--use-angle=swiftshader"])
    for width in (390, 320, 1100):
        everything(browser, width)
    skipping(browser)
    young(browser)
    old_friends(browser)
    tour(browser)
    browser.close()
    print("Welcome passed")
