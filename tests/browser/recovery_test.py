"""Exercise the planner and the sore-area map in a temporary local browser."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS


def check(page, width, demo):
    page.set_viewport_size({"width": width, "height": 844})
    page.goto(PREVIEW_URL + ("?demo" if demo else ""))
    page.set_default_timeout(15000)

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    button("Edit plan").click()
    button("Workouts").click()
    for _ in range(7):
        if button("Fewer workouts").is_enabled():
            button("Fewer workouts").click()
    expect(button("Fewer workouts")).to_be_disabled()
    for _ in range(3):
        button("More workouts").click()
    expect(button("Save 4 workouts")).to_be_enabled()
    page.wait_for_timeout(300)
    page.screenshot(path=SHOTS / f"week-{width}.png")
    button("By time").click()
    page.get_by_label("Available days").select_option("3")
    page.get_by_label("Minutes per workout").select_option("30")
    page.get_by_label("Weekly minutes").fill("120")
    expect(page.locator(".plan-result")).to_contain_text("30 min short")
    page.screenshot(path=SHOTS / f"by-time-{width}.png")
    button("Save 3 workouts · 90 min").click()
    page.reload()
    expect(page.locator(".metric.minutes small")).to_have_text("of 90")
    page.screenshot(path=SHOTS / f"plan-{width}.png")
    expect(page.get_by_role("navigation").get_by_role("button", name="Recovery")).to_be_visible()
    button("Recovery").click()
    expect(button("Select a sore area")).to_be_disabled()
    if demo:
        expect(page.locator(".rec-row").first).to_contain_text("Chest")
    else:
        expect(page.locator(".rec-row")).to_have_count(0)
    # Hit a muscle directly, then use the equivalent accessible controls.
    page.locator('[data-area="chest"]').first.click()
    expect(button("Chest")).to_have_attribute("aria-pressed", "true")
    page.locator(".screen-body").evaluate("el => el.scrollTop = 0")
    page.wait_for_timeout(200)
    page.screenshot(path=SHOTS / f"front-{width}.png")
    page.locator(".rec-switch").get_by_text("Back").click()
    button("Calves").click()
    expect(button("Remove Chest")).to_be_visible()
    expect(page.locator(".body-map")).to_be_visible()
    assert page.locator(".screen-body").evaluate("e => e.scrollWidth <= e.clientWidth")
    page.wait_for_timeout(200)
    page.screenshot(path=SHOTS / f"back-{width}.png")
    button("View stretches · 1:00").click()
    expect(page.locator(".rec-move")).to_have_count(1)
    expect(page.get_by_role("checkbox")).to_have_count(3)
    button("Calves · 1").click()
    expect(button("Preview Bent-knee wall stretch")).to_be_visible()
    expect(page.get_by_role("checkbox")).to_have_count(3)
    button("Chest · 1").click()
    button("Preview Goalpost opener").click()
    expect(page.locator('canvas[aria-label^="Goalpost opener in 3D"]')).to_be_visible()
    goal = page.get_by_role("checkbox", name="Goalpost opener")
    goal.click()
    expect(button("Start routine · 1:15")).to_be_enabled()
    page.screenshot(path=SHOTS / f"choices-{width}.png")
    goal.click()
    button("Preview Chest opener").click()
    button("Start routine · 1:00").click()
    button("Start hold").click()
    expect(page.get_by_role("timer")).to_have_text("19s")
    button("Pause").click()
    page.screenshot(path=SHOTS / f"timer-{width}.png")
    button("Resume").click()
    button("Skip hold").click()
    expect(page.locator(".rec-hold")).to_contain_text("Left")
    button("Skip hold").click()
    expect(page.locator(".rec-hold")).to_contain_text("Right")
    button("Skip hold").click()
    button("Done").click()
    button("Recovery").click()
    # Finishing stretches does not mean soreness is gone. Keep both picks for today's plan.
    expect(button("Remove Chest")).to_be_visible()
    expect(button("Remove Calves")).to_be_visible()
    button("Clear").click()
    expect(button("Select a sore area")).to_be_disabled()
    print("Passed", width, "demo" if demo else "empty history")


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    for width, demo in [(390, True), (320, False), (1100, True)]:
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        check(page, width, demo)
        assert not errors, errors
        page.close()
    browser.close()
