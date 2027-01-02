"""Exercise demos: 3D only, in the library, the picker and Recovery. No videos, and nothing from another site."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_page(viewport={"width": 320, "height": 750}, reduced_motion="reduce")
    outside, clips = [], []
    page.on("request", lambda r: outside.append(r.url) if r.url.startswith("http") and not r.url.startswith(PREVIEW_URL) else None)
    page.on("request", lambda r: clips.append(r.url) if "/forms/" in r.url or r.url.endswith(".mp4") else None)
    page.goto(PREVIEW_URL + "?demo"); page.set_default_timeout(12000)
    tap = lambda name: page.get_by_role("button", name=name, exact=True).first.click()

    def only_3d():
        expect(page.locator(".rig-stage canvas").first).to_be_visible()
        expect(page.locator(".form-demo video, .stretch-demo video, iframe")).to_have_count(0)
        for name in ["Video", "3D view"]: expect(page.get_by_role("button", name=name, exact=True)).to_have_count(0)

    page.locator(".logo").wait_for(timeout=30000); tap("Profile"); tap("Exercises")
    search, start = page.locator(".browser .search input"), page.url
    # The ones that used to have a video, and one that never did.
    for name in ["bench press barbell", "incline bench press dumbbell", "hip thrust barbell", "goblet squat dumbbell", "chin-up"]:
        search.fill(name); page.locator(".browser .ex-row").first.click(); only_3d()
        expect(page.locator(".cues li").first).to_be_visible(); assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.get_by_role("button", name="Back", exact=True).last.click(); expect(search).to_have_value(name)
    page.locator(".browser .thumb-btn").first.click(); only_3d(); tap("Close"); assert page.url == start
    page.screenshot(path=SHOTS / "search.png")
    # Progress and History still work from there.
    search.fill("bench press barbell"); page.locator(".browser .ex-row").first.click(); tap("Progress"); expect(page.locator(".rig-stage")).to_have_count(0); tap("History"); expect(page.locator(".history")).to_be_visible(); tap("How to"); only_3d()
    for width in [320, 390]: page.set_viewport_size({"width": width, "height": 844}); assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"); page.screenshot(path=SHOTS / f"demo-{width}.png")
    # Stretches too, and the stretch timer.
    page.reload(); tap("Recovery"); tap("Arms"); tap("Show my stretches"); stretch = page.get_by_role("button", name="Overhead triceps stretch")
    if stretch.get_attribute("aria-expanded") == "false": stretch.click()
    only_3d(); tap("Start"); expect(page.locator(".rec-player canvas")).to_be_visible(); expect(page.locator(".rec-player .film-controls")).to_have_count(0)
    assert not outside and not clips, (outside, clips); print("3D only, everywhere"); browser.close()
