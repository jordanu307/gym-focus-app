"""Phone-sized checks for the weekly board, chart details and stretch controls."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    SHOTS.mkdir(exist_ok=True)
    for width, height in [(390, 844), (320, 568), (430, 932)]:
        page = browser.new_page(viewport=dict(width=width, height=height), has_touch=True,
                                timezone_id="America/New_York", reduced_motion="reduce")
        page.clock.set_fixed_time("2026-12-18T17:00:00Z")
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.goto(PREVIEW_URL + "?demo")
        page.locator(".logo").wait_for(timeout=30000)
        page.set_default_timeout(8000)

        def tap(label):
            page.get_by_role("button", name=label, exact=True).last.tap()

        def shot(name):
            page.screenshot(path=SHOTS / f"insights-{name}-{width}.png")
            assert page.evaluate("""[...document.querySelectorAll('.screen-body,.sheet-body,.page')]
              .every(el=>el.scrollWidth<=el.clientWidth+1)"""), name

        shot("home")
        page.locator(".home .lb-card").tap()
        expect(page.locator(".lb-val").first).to_contain_text("/100")
        expect(page.locator(".board .lb-name")).to_have_count(5)
        shot("rank")
        for metric in ("Lifted","Rest","Workouts","Grade"):
            page.get_by_role("tab", name=metric, exact=True).tap()
            expect(page.locator(".lb-val").first).to_be_visible()
        tap("Back")
        tap("Profile")
        shot("profile")
        page.locator(".day-taps button").nth(4).tap()
        expect(page.locator(".day-detail")).to_contain_text("Chest")
        expect(page.locator(".day-detail")).to_contain_text("Arms")
        shot("day")
        tap("Close")
        page.locator(".muscles-card").tap()
        shot("sets")
        tap("Back")
        tap("Recovery")
        tap("Back view")
        tap("Upper back")
        page.locator(".rec-actions .btn").tap()
        tap("Preview Seated neck tilt")
        expect(page.locator("canvas[aria-label^='Seated neck tilt']")).to_be_visible()
        page.wait_for_timeout(500)
        shot("neck")
        tap("View")
        expect(page.locator(".rig-model")).to_be_visible()
        shot("view")
        assert not errors, errors
        page.close()
        print("Insights passed", width)
    browser.close()
