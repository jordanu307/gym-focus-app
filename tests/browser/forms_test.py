"""Exercise library, slow motion, seeking and all local MP4s. Use Chrome with H.264."""
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_page(viewport={"width": 320, "height": 750}, reduced_motion="reduce")
    # Keep normal test runs offline and catch any premature third-party load.
    players = []
    def fake_player(route):
        players.append(route.request.url)
        route.fulfill(content_type="text/html", body="<p>Test player</p>")
    page.route("https://www.youtube-nocookie.com/**", fake_player)
    page.goto(PREVIEW_URL + "?demo")
    page.set_default_timeout(12000)

    def tap(name):
        page.get_by_role("button", name=name, exact=True).first.click()

    page.locator(".logo").wait_for(timeout=30000)
    tap("Profile")
    tap("Exercises")
    expect(page.locator(".video-modes")).to_have_count(0)
    search = page.locator(".browser .search input")
    search.fill("chin-up")
    start = page.url
    frame = page.locator(".form-demo iframe")
    page.locator(".browser .ex-row").first.click()
    expect(page.locator(".rig-stage canvas")).to_be_visible()
    expect(page.locator(".form-demo video, .form-demo iframe")).to_have_count(0)
    tap("Video")
    expect(page.locator(".demo-start")).to_be_visible()
    expect(frame).to_have_count(0)
    assert not players
    page.context.set_offline(True)
    expect(page.locator(".demo-start")).to_be_disabled()
    page.context.set_offline(False)
    expect(page.locator(".demo-start")).to_be_enabled()
    assert not players
    page.locator(".demo-start").click()
    expect(page.frame_locator("iframe").get_by_text("Test player")).to_be_visible()
    assert players == ["https://www.youtube-nocookie.com/embed/yVxa1-2QnBY?playsinline=1&autoplay=1&rel=0"]
    assert frame.bounding_box()["height"] >= 200
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    tap("Close video")
    expect(frame).to_have_count(0)
    tap("Progress")
    tap("How to")
    expect(frame).to_have_count(0)
    page.get_by_role("button", name="Back", exact=True).last.click()
    expect(search).to_have_value("chin-up")
    page.locator(".browser .thumb-btn").first.click()
    expect(page.locator(".rig-stage canvas")).to_be_visible()
    expect(page.locator(".form-demo video, .form-demo iframe")).to_have_count(0)
    tap("Video")
    page.locator(".demo-start").click()
    expect(page.frame_locator("iframe").get_by_text("Test player")).to_be_visible()
    tap("Close")
    expect(frame).to_have_count(0)
    assert len(players) == 2 and len(page.context.pages) == 1 and page.url == start
    search.fill("")
    expect(page.locator(".browser .group-head").first).to_be_visible()
    page.wait_for_timeout(600)
    page.screenshot(path=SHOTS / "search.png")
    page.locator(".browser .search input").fill("bench press barbell")
    page.locator(".browser .ex-row").first.click()
    expect(page.locator(".rig-stage canvas")).to_be_visible()
    expect(page.locator(".form-demo video, .form-demo iframe")).to_have_count(0)
    tap("Video")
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
    expect(page.locator(".rig-stage canvas")).to_be_visible()
    expect(page.locator(".form-demo video, .form-demo iframe")).to_have_count(0)
    tap("Video")
    expect(video).to_have_js_property("videoHeight", 1280)
    expect(page.get_by_text("Exercise video by Your Move")).to_be_visible()
    page.screenshot(path=SHOTS / "film-studio.png")
    page.reload()
    tap("Recovery")
    tap("Arms")
    tap("Show my stretches")
    stretch = page.get_by_role("button", name="Overhead triceps stretch")
    if stretch.get_attribute("aria-expanded") == "false":
        stretch.click()
    expect(page.locator(".stretch-demo canvas")).to_be_visible()
    tap("Video")
    expect(video).to_have_attribute("src", "./forms/stretch/d754443.mp4")
    tap("Play")
    expect(video).to_have_js_property("paused", False)
    tap("Start")
    expect(page.locator(".rec-player canvas")).to_be_visible()
    expect(page.locator(".rec-player .film-controls")).to_have_count(0)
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
