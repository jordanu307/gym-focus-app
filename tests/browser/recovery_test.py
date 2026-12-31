"""Exercise the planner and the sore-area map in a temporary local browser."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SEEN_WELCOME, SHOTS


def check(page, width, demo):
    page.set_viewport_size({"width": width, "height": 844})
    page.add_init_script(SEEN_WELCOME)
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
    button("Save 3 workouts, 90 min").click()
    page.reload()
    expect(page.locator(".quest strong").last).to_contain_text("/ 90")
    page.screenshot(path=SHOTS / f"plan-{width}.png")
    expect(page.get_by_role("navigation").get_by_role("button", name="Recovery")).to_be_visible()
    button("Recovery").click()
    expect(page.locator(".rec-go")).to_have_count(0)
    expect(page.locator(".area-tiles button")).to_have_count(10)
    # Nothing on the body is colored in until you tap it.
    expect(page.locator(".body-map .chosen, .body-map .trained")).to_have_count(0)
    expect(page.locator(".quick-row")).to_have_count(5 if demo else 4)
    # Tap a muscle directly, then use the button that does the same.
    page.locator('[data-area="chest"]').first.click()
    expect(button("Chest")).to_have_attribute("aria-pressed", "true")
    page.evaluate("scrollTo(0, 0)")
    page.wait_for_timeout(200)
    page.screenshot(path=SHOTS / f"front-{width}.png")
    button("Calves").click()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    button("Show my stretches").click()
    groups = page.locator(".routine-page .list-title")
    expect(groups).to_have_text(["Chest", "Calves"])
    expect(page.get_by_role("checkbox", checked=True)).to_have_count(4)
    expect(page.locator("canvas[aria-label^='Doorway stretch in 3D']")).to_be_visible()
    # The description stays closed until you ask for it.
    cue = page.get_by_text("Rest both forearms on the door frame", exact=False)
    expect(cue).not_to_be_visible()
    page.get_by_text("How to do it", exact=True).click()
    expect(cue).to_be_visible()
    total = page.locator(".foot-row b")
    before = total.text_content()
    page.get_by_role("checkbox", name="Include One-arm wall stretch").click()
    expect(total).not_to_have_text(before)
    expect(button("Start")).to_be_enabled()
    page.screenshot(path=SHOTS / f"choices-{width}.png")
    page.get_by_role("checkbox", name="Include Wall calf stretch").click()
    page.get_by_role("checkbox", name="Include Bent-knee calf stretch").click()
    button("Start").click()
    timer = page.get_by_role("timer")
    expect(timer).to_contain_text("Get ready")
    expect(timer).to_contain_text("Hold", timeout=9000)
    button("Pause").click()
    expect(timer).to_contain_text("Paused")
    held = timer.text_content()
    page.wait_for_timeout(1300)
    assert timer.text_content() == held
    page.screenshot(path=SHOTS / f"timer-{width}.png")
    button("Resume").click()
    button("Skip").click()
    expect(page.locator(".rec-end")).to_contain_text("Nice stretching")
    button("Done").click()
    # Finishing stretches does not mean soreness is gone. Keep both picks for today's plan.
    expect(button("Chest")).to_have_attribute("aria-pressed", "true")
    expect(button("Calves")).to_have_attribute("aria-pressed", "true")
    button("Clear").click()
    expect(page.locator(".rec-go")).to_have_count(0)
    page.locator(".quick-row").last.click()
    expect(page.locator(".routine-page .screen-title")).to_have_text("Full body")
    expect(page.get_by_role("checkbox", checked=True)).to_have_count(6)
    page.locator(".routine-page .screen-head").get_by_role("button", name="Back").click()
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
