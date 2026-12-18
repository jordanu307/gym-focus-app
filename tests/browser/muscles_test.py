"""Inspect the exercise muscle map, including zoom and changing sides."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(PREVIEW_URL + "?demo")
    page.locator(".logo").wait_for(timeout=30000)
    SHOTS.mkdir(exist_ok=True)

    def tap(name):
        page.get_by_role("button", name=name, exact=True).last.click()

    tap("Profile")
    tap("Exercises")
    for query, main, other in [
        ("bicep curl", "Biceps · long head", "Biceps · short head"),
        ("overhead triceps extension", "Triceps · long head", "Triceps · lateral head"),
        ("seated row", "Mid traps and rhomboids", "Biceps · short head"),
        ("incline bench press", "Upper chest", "Triceps · medial head"),
    ]:
        page.locator(".browser .search input").fill(query)
        page.locator(".browser .ex-row").first.click()
        panel = page.locator(".targets")
        expect(panel.locator(".target-body")).to_have_count(2)
        expect(panel.locator("button.chosen")).to_contain_text([main])
        for width in (320, 390):
            page.set_viewport_size({"width": width, "height": 844})
            panel.scroll_into_view_if_needed()
            assert panel.evaluate("e=>e.scrollWidth<=e.clientWidth")
            tap(main)
            expect(panel.get_by_role("img", name="Close-up · " + main)).to_be_visible()
            panel.screenshot(path=SHOTS / f"muscles-{query}-{width}.png")
            tap(other)
            expect(panel.get_by_role("img", name="Close-up · " + other)).to_be_visible()
            tap("Show all")
            expect(panel.locator("button[aria-pressed=true]")).to_have_count(0)
        tap("Back")
    assert not errors, errors
    browser.close()
    print("Muscle groups, detail zoom and both sides passed at 320 and 390 pixels")
