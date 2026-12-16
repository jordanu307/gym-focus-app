"""Viewfinder, workout switching, occupied equipment, personal records and form checks."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import PREVIEW_URL, CHROME_PATH, SHOTS

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_page(viewport={"width":390,"height":844})
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.goto(PREVIEW_URL + "?demo")
    page.locator(".logo").wait_for(timeout=30000)
    def tap(text):
        buttons = page.get_by_role("button", name=text, exact=True)
        (buttons.last if text == "Back" else buttons.first).click()
    def shot(name):
        page.wait_for_timeout(420)
        page.screenshot(path=SHOTS / ("session-" + name + ".png"))
    def active():
        return page.evaluate("JSON.parse(localStorage.getItem('spotter.demo.v5')).active")
    page.locator(".week-summary button").last.click()
    expect(page.locator(".day-time")).to_have_count(7)
    shot("minutes")
    tap("Back")
    tap("Profile")
    tap("Exercises")
    page.locator(".browser .search input").fill("hip thrust barbell")
    page.locator(".browser .ex-row").first.click()
    expect(page.locator(".target-body")).to_have_count(2)
    bench = page.locator(".form-demo video")
    expect(bench).to_have_attribute("src", "./forms/246.mp4")
    expect(bench).to_have_js_property("videoWidth", 1280)
    before = bench.bounding_box()
    shot("hips")
    page.wait_for_timeout(800)
    after = bench.bounding_box()
    assert abs(after["y"] - before["y"]) < 1
    tap("Back")
    tap("Back")
    tap("Workout")
    tap("Start routine")
    tap("Preview camera")
    page.get_by_role("button",name="Start filming").wait_for()
    page.wait_for_timeout(750)
    assert not active()["timelapse"]
    tap("Flip camera")
    expect(page.locator(".cam-date")).to_contain_text("Front")
    tap("Hide camera")
    page.get_by_label("Set 2 weight",exact=True).first.fill("175")
    tap("Complete set 2")
    expect(page.locator(".record-hit")).to_be_visible()
    page.locator(".ex-card button[aria-label^='Options for']").first.click()
    tap("Equipment busy · Come back later")
    page.locator(".later-row").click()
    assert active()["exercises"][0]["sets"][1]["done"]
    old = active()["id"]
    tap("Minimize workout")
    page.get_by_role("button",name="Switch routine").nth(1).click()
    shot("switch")
    tap("Keep Push day")
    assert active()["id"] == old
    tap("Minimize workout")
    page.get_by_role("button",name="Switch routine").nth(1).click()
    tap("Discard & start Leg day")
    expect(page.locator(".title-input")).to_have_value("Leg day")
    assert active()["id"] != old
    tap("Complete set 2")
    tap("Finish")
    tap("Save workout")
    expect(page.locator(".fresh")).to_be_visible()
    page.locator(".radar").scroll_into_view_if_needed()
    shot("radar")
    page.locator(".next-page").click()
    expect(page.get_by_role("dialog",name="For next time")).to_be_visible()
    assert not errors, errors
    print("Session passed")
    browser.close()
