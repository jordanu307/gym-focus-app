"""Check onboarding, shared soreness and the handoff to the workout logger."""
import re
from datetime import datetime
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SEEN_WELCOME, SHOTS


def feel(page, card):
    """The check-in comes after the workout, nothing is picked for you, and it changes the next plan."""
    def tap(name):
        page.get_by_role("button", name=name, exact=True).last.click()

    page.locator(".warm-first").get_by_role("button", name="Skip").click()
    expect(page.locator(".warm-first")).to_have_count(0)
    first = page.locator(".ex-card").first
    first.get_by_label("Set 1 reps", exact=True).fill("8")
    if first.get_by_label("Set 1 weight", exact=True).count():
        first.get_by_label("Set 1 weight", exact=True).fill("50")
    first.get_by_role("button", name="Complete set 1", exact=True).click()
    tap("Finish")
    tap("Save workout")
    tap("Show How do you feel?")
    expect(page.locator(".story-stage h2")).to_have_text("How do you feel?")
    expect(page.locator(".feel [aria-pressed=true]")).to_have_count(0)
    tap("Too much")
    tap("Yes")
    tap("Shoulders")
    expect(page.locator(".feel [aria-pressed=true]")).to_have_count(3)
    page.wait_for_timeout(300)
    page.screenshot(path=SHOTS / "feel.png")
    tap("See full workout")
    page.locator(".screen-head").get_by_role("button", name="Back").click()
    # Pain means no workout until you say you feel better. Then it's a lighter one.
    card.click()
    expect(page.locator(".coach-move")).to_have_count(0)
    expect(page.locator(".screen-body")).to_contain_text("Skip training with pain")
    tap("I feel better")
    expect(page.locator(".screen-body")).not_to_contain_text("Skip training with pain")
    tap("Chest")  # you already trained today, so you have to choose
    expect(page.locator(".coach-move").first).to_contain_text("2 sets")


def check(page, width, demo):
    page.set_default_timeout(5000)
    # A fixed Monday, so the sample week never already has its three workouts.
    page.clock.install(time=datetime(2026, 12, 21, 12))
    page.add_init_script(SEEN_WELCOME)
    page.goto(PREVIEW_URL + ("?demo" if demo else ""))
    card = page.locator(".coach-card")

    def tap(name):
        spot = page.locator(".screen-head") if name == "Back" else page  # "Back" is also a muscle to pick
        spot.get_by_role("button", name=name, exact=True).click()

    # Skip moves on one page at a time, and Continue waits for an answer.
    card.click()
    for step in ("1 of 3", "2 of 3", "3 of 3"):
        expect(page.locator(".screen-title")).to_have_text(step)
        if step != "3 of 3":
            expect(page.get_by_role("button", name="Continue", exact=True)).to_be_disabled()
            tap("Skip")
    for _ in range(3):
        tap("Back")
        page.wait_for_timeout(60)
    card.click()
    tap("Get stronger")
    tap("Intermediate")
    page.wait_for_timeout(300)
    page.screenshot(path=SHOTS / f"setup-{width}.png")
    tap("Continue")
    tap("Full gym")
    page.locator(".plan-row").click()
    tap("Close")
    tap("Continue")
    if width == 390:
        page.get_by_label("Age in years").fill("17")
        page.get_by_role("button", name="Height, 5'10\"").click()
        page.get_by_role("spinbutton", name="Inches").press("ArrowUp")
        page.get_by_role("spinbutton", name="Inches").press("ArrowDown")
        tap("Done")
        page.get_by_role("button", name="Weight, 168 lb").click()
        tap("Kilograms")
        expect(page.get_by_role("spinbutton", name="Kilograms")).to_have_attribute("aria-valuetext", "76")
        tap("Done")
        expect(page.get_by_role("button", name="Height, 178 cm")).to_be_visible()
        page.wait_for_timeout(300)
        page.screenshot(path=SHOTS / "measurements.png")
        tap("See my workout")
        # Under 18: fewer sets, and a reminder to train with a coach.
        expect(page.locator(".coach-move").first).to_contain_text(re.compile("[12] sets?,"))
        expect(page.locator(".plan-note", has_text="coach")).to_be_visible()
        page.reload()
        card.click()
        tap("Edit")
        tap("Continue")
        tap("Continue")
        expect(page.get_by_role("button", name="Weight, 76.2 kg")).to_be_visible()
        tap("Clear measurements")
        expect(page.get_by_label("Age in years")).to_have_value("")
    tap("See my workout")
    # The plan comes with a warm-up you can open and read.
    warm = page.locator(".warm-box li button")
    expect(warm.first).to_be_visible()
    warm.first.click()
    expect(page.locator(".warm-cue")).to_be_visible()
    page.locator(".sheet").get_by_role("button", name="Close").click()
    expect(page.locator(".coach-move").first).to_contain_text(re.compile("[23] sets,"))  # 2 when the sample person trained it yesterday
    tap("Back")
    # Sore quads: no leg day unless you pick it yourself.
    tap("Recovery")
    tap("Quads")
    tap("Home")
    card.click()
    expect(page.locator(".coach h2")).not_to_contain_text(re.compile("legs", re.I))
    tap("Legs")
    expect(page.locator(".coach h2")).to_have_text("Leg day")
    expect(page.locator(".screen-body")).to_contain_text("your legs are sore")
    # Without a pick, a day of your week that leaves your quads alone.
    tap("Full body B")
    expect(page.locator(".coach h2")).to_have_text("Full body B")
    page.wait_for_timeout(300)
    page.screenshot(path=SHOTS / f"daily-{width}.png")
    assert page.locator(".screen-body").evaluate("el => el.scrollWidth <= el.clientWidth")
    # It's remembered after closing the app, then forgotten two days later.
    page.reload()
    tap("Recovery")
    expect(page.get_by_role("button", name="Quads", exact=True)).to_have_attribute("aria-pressed", "true")
    page.clock.fast_forward("49:00:00")
    page.reload()
    tap("Recovery")
    expect(page.get_by_role("button", name="Quads", exact=True)).to_have_attribute("aria-pressed", "false")
    tap("Home")
    card.click()
    tap("Start workout")
    expect(page.locator(".active-stats").get_by_text("Time", exact=True)).to_be_visible()
    expect(page.locator(".warm-first")).to_be_visible()
    if demo:
        feel(page, card)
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
