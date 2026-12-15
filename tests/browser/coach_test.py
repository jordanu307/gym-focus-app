"""Check onboarding, shared soreness and the handoff to the workout logger."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS


def check(page, width, demo):
    page.set_default_timeout(5000)
    page.goto(PREVIEW_URL + ("?demo" if demo else ""))
    card = page.locator(".coach-card")

    def tap(name):
        page.get_by_role("button", name=name, exact=True).click()

    card.click()
    tap("Build strength")
    tap("Train regularly")
    page.wait_for_timeout(300)
    page.screenshot(path=SHOTS / f"setup-{width}.png")
    tap("Continue")
    tap("Full gym")
    tap("Adjust weekly plan")
    tap("Close")
    tap("See today’s plan")
    page.locator(".coach-check").click()
    tap("Less")
    tap("Quads")
    tap("See updated plan")
    expect(page.locator(".coach-move")).to_have_count(2)
    expect(page.locator(".coach-move").first).to_contain_text("1 set")
    expect(page.locator(".screen-body")).to_contain_text("quads")
    page.wait_for_timeout(300)
    page.screenshot(path=SHOTS / f"daily-{width}.png")
    tap("Back")
    tap("Workout")
    tap("Recovery")
    expect(page.get_by_role("button", name="Quads", exact=True)).to_have_attribute("aria-pressed", "true")
    tap("Biceps")
    tap("Back")
    tap("Home")
    card.click()
    expect(page.locator(".screen-body")).to_contain_text("biceps")
    page.locator(".coach-check").click()
    tap("Yes")
    tap("See updated plan")
    expect(page.locator(".coach-move")).to_have_count(0)
    tap("Done")
    page.reload()
    card.click()
    expect(page.locator(".screen-body")).not_to_contain_text("Working around")
    expect(page.locator(".coach-move").first).to_contain_text("2 sets")
    assert page.locator(".screen-body").evaluate("el => el.scrollWidth <= el.clientWidth")
    tap("Start suggested workout")
    expect(page.get_by_text("Duration", exact=True).first).to_be_visible()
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
