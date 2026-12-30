"""Goals: tap what you want to build, no numbers, and the suggested workout follows."""
from datetime import datetime
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS

KEY = "spotter.demo.v5"


def run(p, width, height, name):
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.clock.install(time=datetime(2026, 12, 21, 12))
    page.goto(PREVIEW_URL + "?demo")
    page.locator(".logo").wait_for(timeout=30000)

    def tap(label):
        page.get_by_role("button", name=label, exact=True).last.click()

    def profile():
        return page.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).profile")

    # No lift numbers anywhere on Home.
    expect(page.locator(".goal-home, .goal-invite")).to_have_count(0)
    tap("Profile")
    tap("Goals")
    screen = page.locator(".goals-page")
    expect(screen.locator("input")).to_have_count(0)
    for label in ["Chest", "Arms"]:
        tap(label)
    expect(screen.locator(".pick[aria-pressed=true]")).to_have_count(2)
    expect(screen.get_by_role("img", name="Building Chest, Arms")).to_be_visible()
    tap("Get stronger")
    assert profile()["build"] == ["chest", "arms"] and profile()["aim"] == "strength"
    tap("Chest")
    assert profile()["build"] == ["arms"]
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.screenshot(path=SHOTS / f"goals-{name}.png")

    # Setup already knows the focus, and the workout puts arms first.
    tap("Make my workout")
    expect(page.locator(".coach").get_by_role("button", name="Get stronger")).to_have_attribute("aria-pressed", "true")
    tap("Continue")
    tap("Full gym")
    tap("Continue")
    tap("See today’s plan")
    expect(page.locator(".coach-move strong").first).to_have_text("Bicep Curl (Dumbbell)")
    page.screenshot(path=SHOTS / f"goals-plan-{name}.png")
    tap("Start suggested workout")
    expect(page.locator(".active:not(.minimized)")).to_be_visible()
    expect(page.locator(".screen")).to_have_count(0)

    # Saved after a reload.
    page.reload()
    page.locator(".active").wait_for(timeout=30000)
    assert profile()["build"] == ["arms"] and profile()["coach"]["goal"] == "strength"
    assert not errors, errors
    browser.close()
    print(name, "passed")


with sync_playwright() as p:
    SHOTS.mkdir(exist_ok=True)
    run(p, 390, 844, "phone")
    run(p, 320, 640, "small")
    run(p, 1280, 860, "desktop")
