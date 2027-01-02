"""Workout settings, warm-up, plates, effort, supersets and the stopwatch in a live workout."""
import json
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS


def run(page, width):
    page.set_default_timeout(6000)
    page.goto(PREVIEW_URL + "?demo")

    def tap(name):
        page.get_by_role("button", name=name, exact=True).last.click()

    def back():
        page.locator(".screen").last.get_by_role("button", name="Back", exact=True).click()

    def active():
        return json.loads(page.evaluate("localStorage.getItem('spotter.demo.v5')"))["active"]

    def setting(name, on):
        switch = page.get_by_role("switch", name=name, exact=True)
        switch.click()
        expect(switch).to_have_attribute("aria-checked", on)

    def fits(root):
        assert page.locator(root).last.evaluate("el => el.scrollWidth <= el.clientWidth"), root

    # Settings: every choice in one place.
    tap("Profile")
    tap("Settings")
    tap("Workout settings")
    dim = page.get_by_label("Dim the screen after")
    assert dim.locator("option").all_text_contents() == ["3 seconds", "5 seconds", "10 seconds", "15 seconds"]
    dim.select_option("15")
    setting("Track effort (RPE)", "true")
    fits(".screen-body")
    page.screenshot(path=SHOTS / f"workout-settings-{width}.png")
    back()
    back()

    # Warm-up first, then it gets out of the way.
    tap("Workout")
    page.get_by_role("button", name="Start Push day", exact=True).first.click()
    card = page.locator(".warm-first")
    expect(card).to_be_visible(); expect(card.get_by_role("heading", name="min to get warm")).to_be_visible(); fits(".warm-first .screen-body")
    page.wait_for_timeout(900); page.screenshot(path=SHOTS / f"warm-first-{width}.png")
    card.get_by_role("button", name="Start warm-up").click()
    expect(page.locator(".rig-stage canvas")).to_be_visible(timeout=20000)
    page.wait_for_timeout(1500)
    page.screenshot(path=SHOTS / f"warmup-{width}.png")
    page.locator(".screen").last.get_by_role("button", name="Close", exact=True).click()
    # Done early? The offer is still there. Done for real: straight to the workout, and it never comes back.
    card.get_by_role("button", name="Start warm-up").click()
    while page.locator(".rec-player").count(): page.locator(".player-keys").get_by_role("button", name="Skip").click(); page.wait_for_timeout(60)
    expect(card).to_have_count(0); expect(page.locator(".toast")).to_contain_text("You’re warm")
    tap("Minimize workout"); page.locator(".mini-bar").click(); expect(page.locator(".ex-card").first).to_be_visible(); expect(card).to_have_count(0)

    # Plates: the sheet starts at this set's own weight, and what you pick lands in the set.
    first = page.locator(".ex-card").first
    first.get_by_role("button", name="Plates").click()
    sheet = page.get_by_role("dialog", name="Plates")
    weight = sheet.get_by_role("textbox")
    weight.fill("185")
    expect(sheet.locator(".plate-words")).to_have_text("Each side: 45, 25")
    sheet.get_by_role("button", name="More weight").click()
    page.wait_for_timeout(300)
    page.screenshot(path=SHOTS / f"plates-{width}.png")
    sheet.get_by_role("button", name="Use 190 lb").click()
    expect(first.get_by_label("Set 1 weight", exact=True)).to_have_value("190")

    # Effort.
    first.get_by_role("button", name="Set 1 effort", exact=True).click()
    page.get_by_role("dialog", name="How hard was that set?").get_by_role("button", name="8 2 reps left").click()
    assert active()["exercises"][0]["sets"][0]["rpe"] == 8
    fits(".active-body")

    # Superset: no rest after the first exercise, then rest after the second.
    first.locator("header button[aria-label^='Options']").click()
    tap("Superset")
    page.get_by_role("dialog", name="Superset").get_by_role("checkbox").first.click()
    tap("Done")
    expect(page.locator(".superset-tag")).to_have_text(["Superset A", "Superset A"])
    first.get_by_role("button", name="Complete set 1", exact=True).click()
    expect(page.locator(".rest-bar")).to_have_count(0)
    page.wait_for_timeout(900)
    page.screenshot(path=SHOTS / f"superset-{width}.png")
    page.locator(".ex-card").nth(1).get_by_role("button", name="Complete set 1", exact=True).click()
    expect(page.locator(".rest-bar")).to_be_visible()
    page.locator(".rest-bar").get_by_role("button", name="Skip").click()

    # Stopwatch on a hold. Planks only need the time.
    tap("Add exercise")
    page.get_by_label("Search exercises").fill("plank")
    page.locator(".picker .ex-row").first.click()
    tap("Add 1 exercise")
    plank = page.locator(".ex-card").last
    expect(plank).not_to_contain_text("Miles")
    plank.get_by_role("button", name="Time set 1").click()
    page.wait_for_timeout(2200)
    plank.locator(".stopwatch.on").click()
    done = active()["exercises"][-1]["sets"][0]
    assert done["done"] and 2 <= done["seconds"] <= 4, done

    # The finished workout keeps the superset and effort.
    tap("Finish")
    tap("Save workout")
    tap("Skip")
    expect(page.locator(".workout-page .superset-tag")).to_have_count(2)
    expect(page.locator(".log-rpe").first).to_have_text("RPE 8")
    fits(".workout-page .screen-body")
    print("Passed", width)


with sync_playwright() as p:
    SHOTS.mkdir(exist_ok=True)
    browser = p.chromium.launch(executable_path=CHROME_PATH, args=["--use-gl=angle", "--use-angle=swiftshader"])
    for width in (390, 320, 1100):
        page = browser.new_page(viewport={"width": width, "height": 844})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        run(page, width)
        assert not errors, errors
        page.close()
    browser.close()
