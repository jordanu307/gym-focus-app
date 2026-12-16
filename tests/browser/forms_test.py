"""Exercise library, slow motion, seeking and all local MP4s. Use Chrome with H.264."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_page(viewport={"width": 320, "height": 750}, reduced_motion="reduce")
    page.goto(PREVIEW_URL + "?demo")
    page.set_default_timeout(12000)

    def tap(name):
        page.get_by_role("button", name=name, exact=True).first.click()

    page.locator(".logo").wait_for(timeout=30000)
    tap("Profile")
    tap("Exercises")
    tap("Videos")
    page.locator(".browser .search input").fill("bench press barbell")
    page.locator(".browser .ex-row").first.click()
    video = page.locator(".form-demo video")
    expect(video).to_have_js_property("paused", True)
    expect(page.get_by_role("slider", name="Video position")).to_be_enabled()
    tap("Play")
    tap("Slow motion")
    expect(video).to_have_js_property("playbackRate", 0.5)
    expect(video).to_have_js_property("paused", False)
    page.get_by_role("slider", name="Video position").press("Home")
    page.get_by_role("slider", name="Video position").press("ArrowRight")
    expect(video).to_have_js_property("paused", True)
    SHOTS.mkdir(exist_ok=True)
    for width in [320, 390]:
        page.set_viewport_size({"width": width, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.screenshot(path=SHOTS / f"film-{width}.png")
    paths = list((Path(__file__).resolve().parents[2] / "public/forms").glob("*.mp4"))
    for path in paths:
        ok = page.evaluate("""name => new Promise(resolve => {
          const v = document.createElement('video')
          v.onloadeddata = () => resolve(v.videoWidth === 1280 && v.videoHeight === 720 && v.duration > 0)
          v.onerror = () => resolve(false)
          v.src = './forms/' + name
        })""", path.name)
        assert ok, path.name
    print(f"Player and {len(paths)} local videos passed")
    browser.close()
