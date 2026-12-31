"""Check onboarding, shared soreness and the handoff to the workout logger."""
import re
from datetime import datetime
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS


def check(page, width, demo):
    page.set_default_timeout(5000)
    # A fixed Monday, so the sample week never already has its three workouts.
    page.clock.install(time=datetime(2026, 12, 21, 12))
    page.goto(PREVIEW_URL + ("?demo" if demo else ""))
    card = page.locator(".coach-card")

    def tap(name):
        spot = page.locator(".screen-head") if name == "Back" else page  # "Back" is also a muscle to pick
        spot.get_by_role("button", name=name, exact=True).click()

    card.click()
    tap("Get stronger")
    tap("Train regularly")
    page.wait_for_timeout(300)
    page.screenshot(path=SHOTS / f"setup-{width}.png")
    tap("Continue")
    tap("Full gym")
    page.locator(".plan-row").click()
    tap("Close")
    tap("Continue")
    if width == 390:
        page.get_by_label("Age in years").fill("17")
        page.get_by_label("Height (ft)").fill("5")
        page.get_by_label("Height (in)").fill("12")
        expect(page.get_by_role("button", name="See today’s plan")).to_be_disabled()
        page.get_by_label("Height (in)").fill("10")
        page.get_by_label("Weight (lb)", exact=True).fill("150")
        tap("kg and cm")
        expect(page.get_by_label("Height (cm)")).to_have_value("177.8")
        page.wait_for_timeout(300)
        page.screenshot(path=SHOTS / "measurements.png")
        tap("See today’s plan")
        # Under 18: fewer sets, and a reminder to train with a coach.
        expect(page.locator(".coach-move").first).to_contain_text("2 sets")
        expect(page.locator(".plan-note")).to_contain_text("coach")
        page.reload()
        card.click()
        tap("Edit")
        tap("Continue")
        tap("Continue")
        expect(page.get_by_label("Weight (kg)", exact=True)).to_have_value("68.04")
        tap("Clear measurements")
        expect(page.get_by_label("Age in years")).to_have_value("")
    tap("See today’s plan")
    page.locator(".coach-check").click()
    tap("Less")
    tap("Quads")
    tap("See updated plan")
    # Tired: lighter. Quads sore: no leg day unless you pick it yourself.
    expect(page.locator(".coach-move").first).to_contain_text("2 sets")
    expect(page.locator(".coach h2")).not_to_contain_text(re.compile("legs", re.I))
    tap("Legs")
    expect(page.locator(".coach h2")).to_have_text("Leg day")
    expect(page.locator(".screen-body")).to_contain_text("your legs are sore")
    tap("Pick for me")
    page.wait_for_timeout(300)
    page.screenshot(path=SHOTS / f"daily-{width}.png")
    tap("Back")
    tap("Workout")
    tap("Recovery")
    expect(page.get_by_role("button", name="Quads", exact=True)).to_have_attribute("aria-pressed", "true")
    tap("Arms")
    tap("Home")
    card.click()
    expect(page.locator(".coach h2")).not_to_contain_text(re.compile("arms", re.I))
    page.locator(".coach-check").click()
    tap("Yes")
    tap("See updated plan")
    expect(page.locator(".coach-move")).to_have_count(0)
    tap("Done")
    page.reload()
    card.click()
    expect(page.locator(".screen-body")).not_to_contain_text("Lighter")
    expect(page.locator(".coach-move").first).to_contain_text("3 sets")
    assert page.locator(".screen-body").evaluate("el => el.scrollWidth <= el.clientWidth")
    tap("Start workout")
    # Suggested sessions may include timed movements, which use the Elapsed label.
    expect(page.locator(".active-stats")).to_be_visible()
    timer = "Time"
    expect(page.locator(".active-stats").get_by_text(timer, exact=True)).to_be_visible()
    print("Passed", width)


with sync_playwright() as p:
    SHOTS.mkdir(exist_ok=True)
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    for width in (320, 390, 1100):
        page = browser.new_page(viewport={"width": width, "height": 844})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        check(page, width, width != 320)
        assert not errors, errors
        page.close()
    browser.close()
