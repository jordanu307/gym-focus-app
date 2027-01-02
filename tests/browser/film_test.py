# The full-screen filming page: zoom and lenses, tap to log, dimming, and what ends up in the photos.
# The phone's cameras are pretend ones that behave like an iPhone's: each lens is its own named camera.
import base64, json
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, SHOTS, PREVIEW_URL, SEEN_WELCOME

PHONE = """
(() => {
  const cams = [["front", "Front Camera"], ["back", "Back Camera"], ["ultra", "Back Ultra Wide Camera"]];
  const log = window.__cams = { asked: [], live: 0, most: 0, fail: null };
  const md = navigator.mediaDevices;
  md.enumerateDevices = async () => cams.map(([deviceId, label]) => ({ deviceId, label, kind: "videoinput" }));
  md.getUserMedia = async ({ video }) => {
    const id = video.deviceId?.exact || (video.facingMode === "user" ? "front" : "back");
    log.asked.push({ id, both: !!(video.deviceId && video.facingMode) });
    if (log.fail === id) throw new DOMException("busy", "NotReadableError");
    // Blue around the edge, red in the middle half. At 2x a photo should be all red.
    const c = document.createElement("canvas"); c.width = 720; c.height = 1280;
    const g = c.getContext("2d");
    const draw = () => { g.fillStyle = "#0000ff"; g.fillRect(0, 0, 720, 1280); g.fillStyle = "#ff0000"; g.fillRect(170, 310, 380, 660); };
    draw(); const timer = setInterval(draw, 50);
    const stream = c.captureStream(20), track = stream.getVideoTracks()[0], stop = track.stop.bind(track);
    log.live++; log.most = Math.max(log.most, log.live);
    track.stop = () => { if (track.readyState !== "ended") log.live--; clearInterval(timer); stop(); };
    track.getSettings = () => ({ deviceId: id, facingMode: id === "front" ? "user" : "environment" });
    track.getCapabilities = () => ({});
    return stream;
  };
})();
"""
CORNERS = """async () => {
  const db = await new Promise(r => { const q = indexedDB.open('spotter-timelapse'); q.onsuccess = () => r(q.result); });
  const all = await new Promise(r => { const q = db.transaction('chunks').objectStore('chunks').getAll(); q.onsuccess = () => r(q.result); });
  const out = [];
  for (const blob of all.flat()) {
    const b = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = b.width; c.height = b.height;
    const g = c.getContext('2d'); g.drawImage(b, 0, 0);
    const [r,, bl] = g.getImageData(20, 20, 1, 1).data; out.push([b.width, b.height, r > 180 ? 'red' : bl > 180 ? 'blue' : '?']);
  }
  return out;
}"""

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page(); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(SEEN_WELCOME); page.add_init_script(PHONE)
    page.goto(PREVIEW_URL)
    tap = lambda name, **k: page.get_by_role("button", name=name, exact=True, **k).last.click()
    active = lambda: json.loads(page.evaluate("localStorage.getItem('spotter.v4')"))["active"]
    cams = lambda: page.evaluate("window.__cams")
    page.locator(".tab").nth(1).click(); page.get_by_text("Empty workout").click()
    page.locator(".active-body").get_by_text("Add exercise").click()
    page.get_by_label("Search exercises").fill("bench press barbell"); page.locator(".picker .ex-row").first.click()
    page.get_by_text("Add 1 exercise").click()

    # The camera fills the screen. The back camera has 0.5x, the front one doesn't.
    tap("Film a timelapse")
    zoom = page.locator(".film-zoom button")
    expect(zoom).to_have_text(["0.5", "1×", "2", "3"])
    tap("Flip camera"); expect(zoom).to_have_text(["1×", "2"])
    tap("Flip camera"); expect(zoom).to_have_count(4)
    tap("Start filming"); page.wait_for_timeout(1600)
    tap("Zoom 0.5 times"); expect(zoom).to_have_text(["0.5×", "1", "2", "3"]); page.wait_for_timeout(500)
    assert cams()["asked"][-1] == {"id": "ultra", "both": False}, cams()
    tap("Zoom 1 times"); expect(zoom.nth(1)).to_have_text("1×"); page.wait_for_timeout(300)
    assert cams()["asked"][-1]["id"] == "back"
    # A lens that won't open goes back to the one that worked, and filming never stops.
    page.evaluate("window.__cams.fail = 'ultra'")
    tap("Zoom 0.5 times"); page.wait_for_timeout(500)
    expect(zoom.nth(1)).to_have_text("1×"); expect(page.get_by_role("button", name="Stop filming")).to_be_visible()
    asked = len(cams()["asked"])
    tap("Zoom 2 times"); page.wait_for_timeout(1700)
    assert len(cams()["asked"]) == asked, "2x is a crop, so it shouldn't reopen the camera"
    assert "scale(2, 2)" in page.locator(".film video").get_attribute("style")
    assert cams()["most"] == 1, "Two cameras were open at once, which phones don't allow"

    # Pinch: it follows your fingers, then lands on a round number. It never opens the log panel.
    pinch = lambda gap0, gap1: page.evaluate("""([a, b]) => { const el = document.querySelector('.film-tap');
      const at = (type, id, x) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: 400, bubbles: true, pointerType: 'touch' }));
      at('pointerdown', 1, 190 - a / 2); at('pointerdown', 2, 190 + a / 2);
      for (let i = 1; i <= 5; i++) { const g = a + (b - a) * i / 5; at('pointermove', 1, 190 - g / 2); at('pointermove', 2, 190 + g / 2); }
      at('pointerup', 1, 0); at('pointerup', 2, 0); el.click(); }""", [gap0, gap1])
    pinch(200, 160); expect(zoom.nth(1)).to_have_text("1.6×")
    page.evaluate("window.__cams.fail = null"); pinch(200, 80); expect(zoom.nth(0)).to_have_text("0.6×"); page.wait_for_timeout(400)
    assert cams()["asked"][-1]["id"] == "ultra"
    tap("Zoom 2 times"); page.wait_for_timeout(1500); expect(zoom.nth(2)).to_have_text("2×")
    expect(page.locator(".film-log")).to_have_count(0)

    # Tap the picture, change the numbers, log it. Rest starts by itself.
    page.get_by_role("button", name="Log a set", exact=True).click(position={"x": 180, "y": 360})
    page.get_by_label("Log weight").fill("135"); page.get_by_label("Log reps").fill("8")
    tap("More weight"); expect(page.get_by_label("Log weight")).to_have_value("137.5")
    page.screenshot(path=SHOTS / "film-log.png")
    tap("Log set"); expect(page.locator(".film-log")).to_have_count(0)
    expect(page.locator(".film-clock")).to_contain_text("Rest")
    first = active()["exercises"][0]["sets"][0]
    assert first["done"] and first["weight"] == 137.5 and first["reps"] == 8, first
    page.locator(".film-now").click(); expect(page.get_by_label("Log weight")).to_have_value("137.5")
    tap("Undo last set"); assert not active()["exercises"][0]["sets"][0]["done"]
    tap("Log set"); assert active()["exercises"][0]["sets"][0]["done"]

    # The screen dims on time, during rest and after it. The camera keeps going.
    tap("Camera settings"); tap("5 sec"); page.locator(".sheet [aria-label=Close]").click()
    page.wait_for_selector(".dim[open]", timeout=8000)
    before = page.evaluate("document.querySelector('.film video').currentTime"); page.wait_for_timeout(3300)
    assert page.evaluate("document.querySelector('.film video').currentTime") > before + 2, "The camera stopped when the screen dimmed"
    page.screenshot(path=SHOTS / "film-dim.png")
    page.locator(".dim button").click(); expect(page.locator(".dim")).to_have_count(0); expect(page.locator(".film-log")).to_have_count(0)
    tap("Skip rest"); page.wait_for_selector(".dim[open]", timeout=8000)
    page.locator(".dim button").click(); expect(page.locator(".film-log")).to_be_visible()

    # Both sliders go down to nothing, and then the dimmed screen is completely black.
    page.locator(".film-log").get_by_role("button", name="How to").click()
    expect(page.locator(".rig-stage canvas")).to_be_visible(); page.locator(".sheet [aria-label=Close]").first.click()
    page.locator(".film-tap").click(position={"x": 180, "y": 200}); tap("Camera settings")
    for name in ("Camera brightness", "Clock brightness"): page.get_by_label(name).fill("0")
    page.locator(".sheet [aria-label=Close]").click(); page.wait_for_selector(".dim[open]", timeout=8000); page.wait_for_timeout(3400)
    dark = page.evaluate("""async (png) => { const b = new Image(); b.src = png; await b.decode(); const c = document.createElement('canvas');
      c.width = b.width; c.height = b.height; const g = c.getContext('2d'); g.drawImage(b, 0, 0);
      return g.getImageData(0, 0, b.width, b.height).data.reduce((m, v, i) => i % 4 === 3 ? m : Math.max(m, v), 0); }""",
      "data:image/png;base64," + base64.b64encode(page.screenshot()).decode())
    assert dark == 0, f"Fully dark still shows light: {dark}"
    page.locator(".dim button").click(); page.locator(".film-tap").click(position={"x": 180, "y": 200})

    # The last five seconds of rest flash the whole screen, name the next set, then say Go. It wakes a dimmed screen.
    tap("Start a rest timer"); page.locator(".sheet").get_by_role("button", name="0:30").click()
    page.get_by_role("button", name="−15").click()
    page.wait_for_selector(".ready.full", timeout=16000)
    expect(page.locator(".dim")).to_have_count(0); expect(page.locator(".ready")).to_contain_text("Bench Press")
    expect(page.locator(".ready")).to_contain_text("137.5 lb × 8")
    expect(page.locator(".ready")).to_have_css("pointer-events", "none")
    expect(page.locator(".ready.go")).to_be_visible(timeout=7000); expect(page.locator(".ready")).to_have_count(0, timeout=4000)

    # Going to the full workout keeps filming; Stop saves the photos exactly as they looked.
    tap("Full workout"); expect(page.get_by_label("Set 2 weight")).to_be_visible()
    page.wait_for_timeout(800); page.get_by_role("button", name="Back to camera").click()
    tap("Stop filming"); expect(page.locator(".film.away")).to_have_count(1); page.wait_for_timeout(500)
    photos = page.evaluate(CORNERS)
    assert len(photos) == active()["timelapse"]["frames"] >= 12
    assert len({(w, h) for w, h, _ in photos}) == 1, "Photos changed size"
    assert photos[0][2] == "blue" and photos[-1][2] == "red", photos
    assert cams()["live"] == 0, "The camera stayed on after Stop"
    assert not errors, errors
    print("film ok:", len(photos), "photos")
    browser.close()
