"""Takes the pictures for the website (public/site): real pages of the demo, the big lifter, and the card you see when
someone shares the link. Run it again when the app looks different:

  npm run build && npx vite preview --port 4173     (leave running)
  npm run dev                                       (leave running, for the lifter)
  python3 scripts/make_site.py
"""
import base64, io, os
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent.parent / "public" / "site"
APP, DEV = "http://localhost:4173/", "http://localhost:5173/"
OUT.mkdir(exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROME_PATH") or None, args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 390, "height": 780}, device_scale_factor=2)
    page.goto(APP + "?demo"); page.wait_for_selector(".logo"); page.wait_for_timeout(2500)
    if page.locator(".screen.coach").count(): page.click(".screen.coach button[aria-label='Back']")
    tap = lambda name: page.get_by_role("button", name=name, exact=True).first.click()

    def shot(name):
        page.wait_for_timeout(1500)
        Image.open(io.BytesIO(page.screenshot())).convert("RGB").resize((520, 1040), Image.LANCZOS).save(OUT / f"{name}.webp", quality=84, method=6)

    page.locator(".board-tile").click(); shot("compete"); page.locator(".board").get_by_role("button", name="Back").click()
    page.locator("article.post .post-main").first.click(); page.wait_for_timeout(800)
    page.locator(".score-box").evaluate("e => e.scrollIntoView({ block: 'start' })"); shot("finish"); page.locator(".screen").get_by_role("button", name="Back").click()
    tap("Profile"); page.locator(".me-tabs, [role=tablist]").first.evaluate("e => window.scrollTo(0, e.getBoundingClientRect().top + scrollY + 250)"); shot("improve")
    page.evaluate("window.scrollTo(0, 0)"); 
    # A plan made from someone's answers, which is what most people see.
    tap("Workout"); page.get_by_text("Empty workout").click(); tap("Discard"); page.wait_for_timeout(300)  # the demo saves itself on the first change
    page.evaluate("() => { const k = 'spotter.demo.v5', s = JSON.parse(localStorage.getItem(k)); s.profile.coach = { goal: 'muscle', experience: 'regular', equipment: 'gym', pushups: 20, metrics: { units: 'us', age: '24' } }; s.profile.metrics = s.profile.coach.metrics; s.profile.weekGoal = 4; s.profile.sessionMinutes = 60; s.routines = []; localStorage.setItem(k, JSON.stringify(s)); }")
    page.reload(); page.wait_for_selector(".logo"); tap("Workout"); page.get_by_role("button", name="Make a routine for each day").click(); page.get_by_role("button", name="Use this plan").click(); shot("plan")
    page.locator(".plan-line .btn").first.click(); page.locator(".warm-first").get_by_role("button", name="Skip").click(); page.wait_for_timeout(1200)
    for n in (1, 2): page.locator(f"button[aria-label='Complete set {n}']").first.click(); page.wait_for_timeout(500)
    shot("lift")

    # The same 3D model as the app, on a see-through background.
    dev = browser.new_page(bypass_csp=True); dev.goto(DEV + "privacy.html")
    url = dev.evaluate("async () => (await import('/dev/pictures.js')).picture('deadlift', { size: 1100, quality: .9, loose: 1.6, yaw: 32, cycle: .5 }).url")
    (OUT / "lifter.webp").write_bytes(base64.b64decode(url.split(",")[1]))

    card = browser.new_page(viewport={"width": 1200, "height": 630}); card.goto(APP + "about.html"); card.wait_for_selector("h1")
    card.evaluate("""async (lifter) => { document.getElementById('site').innerHTML = `<div style="height:630px;display:grid;grid-template-columns:1fr 560px;align-items:center;padding-left:72px;background:#4a35c9;color:#fff;overflow:hidden">
      <div><p style="font-size:44px;font-weight:800">spotter</p><h1 style="margin-top:26px;font-size:78px">The workout tracker that films you</h1></div><img src="${lifter}" style="width:640px;margin-left:-40px"></div>`; await document.fonts.ready; }""", url)
    card.wait_for_timeout(600); card.screenshot(path=str(OUT / "card.png"))
    browser.close()
print(sum(f.stat().st_size for f in OUT.iterdir()) // 1024, "KB")
