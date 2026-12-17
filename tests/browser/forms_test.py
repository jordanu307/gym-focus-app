"""Exercise library, slow motion, seeking and all local MP4s. Use Chrome with H.264."""
import base64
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
    tap("YouTube ↗")
    page.locator(".browser .search input").fill("chin-up")
    expect(page.locator(".browser .thumb-btn").first).to_have_attribute("href","https://www.youtube.com/watch?v=yVxa1-2QnBY")
    tap("Clear filters")
    tap("In app")
    expect(page.locator(".result-count")).to_contain_text("with in-app video")
    page.wait_for_timeout(600)
    page.screenshot(path=SHOTS / "search.png")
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
    tap("Progress")
    expect(video).to_have_count(0)
    tap("History")
    expect(page.locator(".history")).to_be_visible()
    tap("How to")
    page.get_by_role("button", name="Back", exact=True).last.click()
    page.locator(".browser .search input").fill("goblet squat dumbbell")
    page.locator(".browser .ex-row").first.click()
    expect(video).to_have_js_property("videoHeight", 1280)
    expect(page.get_by_text("Exercise video by Your Move")).to_be_visible()
    page.screenshot(path=SHOTS / "film-studio.png")
    page.reload()
    tap("Recovery")
    tap("Forearms")
    tap("View stretches · 0:30")
    expect(video).to_have_attribute("src", "./forms/stretch/d753725.mp4")
    tap("Play")
    expect(video).to_have_js_property("paused", False)
    tap("Start routine · 0:30")
    tap("Start hold")
    expect(page.locator(".rec-hold .filmed img")).to_be_visible()
    page.screenshot(path=SHOTS / "film-hold.png")
    root = Path(__file__).resolve().parents[2] / "public/forms"
    paths = list(root.rglob("*.mp4"))
    # Create contact sheets for visual review. A replayable file alone cannot tell
    # us if a grip is correct or if the bench and lifter stay in frame.
    for path in sorted(paths):
        row = page.evaluate("""name => new Promise((resolve, reject) => {
          const v = document.createElement('video')
          const canvas = document.createElement('canvas')
          canvas.width = 1100
          canvas.height = 166
          const ctx = canvas.getContext('2d')
          ctx.fillStyle = '#fff'
          ctx.fillRect(0,0,1100,166)
          ctx.fillStyle = '#000'
          ctx.font = '14px sans-serif'
          ctx.fillText(name,8,16)
          let frame = 0
          const timer = setTimeout(() => reject(Error(name + ' timed out')), 10000)
          v.onloadeddata = () => {
            if (Math.min(v.videoWidth,v.videoHeight) < 720 || v.videoWidth*v.videoHeight < 898560 || !(v.duration > 0))
              return reject(Error(name + ' resolution or duration'))
            v.currentTime = v.duration * .05
          }
          v.onseeked = () => {
            const scale = Math.min(216/v.videoWidth,140/v.videoHeight)
            const w = v.videoWidth*scale, h = v.videoHeight*scale
            ctx.drawImage(v, frame*220+(220-w)/2, 22+(140-h)/2, w, h)
            frame++
            if (frame < 5) v.currentTime = v.duration*(.05 + frame*.225)
            else {
              clearTimeout(timer)
              resolve(canvas.toDataURL('image/jpeg',.86).split(',')[1])
            }
          }
          v.onerror = () => reject(Error(name + ' playback'))
          v.muted = true
          v.src = './forms/' + name
        })""", path.relative_to(root).as_posix())
        (SHOTS / ("review-" + path.stem + ".jpg")).write_bytes(base64.b64decode(row))
    print(f"Player and {len(paths)} local videos passed")
    browser.close()
