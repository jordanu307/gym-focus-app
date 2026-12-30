"""Test the in-app viewer on the production preview with a fresh, offline-safe profile."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    errors, external = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://www.youtube-nocookie.com/**", lambda route: (external.append(route.request.url), route.abort()))
    page.goto(PREVIEW_URL + "?demo")
    page.set_default_timeout(18000)
    SHOTS.mkdir(exist_ok=True)

    def tap(label):
        page.get_by_role("button", name=label, exact=True).last.click()

    page.locator(".logo").wait_for(timeout=30000)
    tap("Profile")
    tap("Exercises")
    expect(page.locator(".result-count")).to_contain_text("796 exercises")
    search = page.get_by_role("textbox", name="Search exercises")
    search.fill("chin-up")
    page.locator(".browser .ex-row").first.click()
    canvas = page.locator(".rig-stage canvas")
    expect(canvas).to_be_visible()
    expect(page.get_by_text("Loading 3D…")).to_have_count(0)
    expect(page.locator("iframe, .form-demo video")).to_have_count(0)
    start = canvas.screenshot()
    slider = page.get_by_role("slider", name="Rep position")
    slider.press("Home")
    slider.press("PageUp")
    tap("Zoom in")
    tap("Female")
    canvas.press("ArrowRight")
    tap("½× Slow")
    tap("Play")
    page.wait_for_function("document.querySelector('.form-rig input').valueAsNumber > 200")
    tap("Pause")
    assert canvas.screenshot() != start
    tap("Reset view")
    for width in [320, 390, 768]:
        page.set_viewport_size({"width": width, "height": 800})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        controls = page.locator(".rig-tools button, .film-controls button, .rig-model button")
        expect(controls).to_have_count(7)
        assert controls.evaluate_all("els => els.every(e => e.offsetWidth >= 44 && e.offsetHeight >= 44)")
        assert page.locator(".form-rig").evaluate("el => el.scrollWidth <= el.clientWidth")
        page.screenshot(path=SHOTS / f"rig-{width}.png")
    tap("Video")
    expect(canvas).to_have_count(0)
    expect(page.locator(".demo-start")).to_be_visible()
    assert not external
    page.get_by_role("button", name="Back", exact=True).last.click()
    search.fill("bench press barbell")
    page.locator(".browser .ex-row").first.click()
    expect(canvas).to_be_visible()
    expect(page.locator(".form-demo video, iframe")).to_have_count(0)
    tap("Video")
    expect(page.locator(".form-demo video")).to_have_count(1)
    tap("3D view")
    expect(canvas).to_be_visible()
    expect(page.locator(".form-demo video")).to_have_count(0)
    tap("Progress")
    expect(canvas).to_have_count(0)
    assert not errors, errors
    browser.close()
    print("3D filtering, playback, controls, resizing, cleanup and video fallback passed")
