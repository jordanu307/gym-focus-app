"""The page inside the iPhone app, with a pretend app on the other side: taps, screen, rest reminder, share, sign-in, updates."""
import json
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL

APP = """window.said = []; window.answers = { ready: false, share: true, alerts: true, signIn: null };
window.webkit = { messageHandlers: { spotter: { postMessage: async (m) => { said.push(m); return m.do in answers ? answers[m.do] : true; } } } };"""
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH); context = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, bypass_csp=True); context.add_init_script(APP)
    page = context.new_page(); errors = []; page.on("pageerror", lambda e: errors.append(str(e))); page.goto(PREVIEW_URL + "?demo")
    said = lambda what: page.evaluate("what => said.filter(m => m.do === what)", what); tap = lambda name: page.get_by_role("button", name=name, exact=True).first.tap()
    page.wait_for_function("said.some(m => m.do === 'ready')"); assert said("clock")[-1]["light"] is False
    # Real taps, screen on, and a reminder when rest ends.
    tap("Workout"); page.get_by_text("Empty workout").tap(); assert said("haptic"); page.wait_for_function("said.some(m => m.do === 'awake' && m.on)")
    page.locator(".active-body").get_by_text("Add exercise").tap(); page.get_by_label("Search exercises").fill("incline bench press dumbbell"); page.locator(".picker .ex-row").first.tap(); page.get_by_text("Add 1 exercise").tap()
    tap("Settings"); alerts = page.get_by_role("switch", name="Notify me when rest ends"); alerts.tap(); expect(alerts).to_have_attribute("aria-checked", "true"); page.get_by_role("button", name="Back", exact=True).last.tap()
    tap("Complete set 1"); page.wait_for_function("said.some(m => m.do === 'rest' && m.at > Date.now() + 100000)"); assert said("rest")[-1]["next"] == "Incline Bench Press, set 2 of 3", said("rest")[-1]
    page.wait_for_timeout(4200); page.locator(".rest-bar").get_by_text("Skip").tap(); page.wait_for_function("!said.filter(m => m.do === 'rest').at(-1).at")
    # The camera page turns the phone's clock white. A new version waits until the workout is over.
    page.get_by_text("Film a timelapse").tap(); page.wait_for_function("said.filter(m => m.do === 'clock').at(-1).light"); tap("Close camera"); page.wait_for_function("!said.filter(m => m.do === 'clock').at(-1).light")
    page.evaluate("dispatchEvent(new Event('spotter-update'))"); expect(page.locator(".app-update")).to_have_count(0)
    tap("Finish"); tap("Save workout"); page.wait_for_function("said.some(m => m.do === 'awake' && !m.on)"); page.wait_for_function("!JSON.parse(localStorage.getItem('spotter.demo.v5')).active")
    expect(page.locator(".app-update")).to_have_count(1); page.locator(".app-update button").dispatch_event("click"); page.wait_for_function("said.some(m => m.do === 'update')")
    # Sharing a picture goes through the iPhone's share sheet.
    page.reload(); page.wait_for_function("said.some(m => m.do === 'ready')"); tap("Profile"); page.get_by_role("tab", name="Workouts").tap(); page.locator(".past article.post").first.get_by_role("button", name="Options for").tap(); tap("Share workout"); share = page.locator(".sheet-foot button"); expect(share).to_be_enabled(timeout=15000); assert share.inner_text().strip() == "Share"; share.tap()
    page.wait_for_function("said.some(m => m.do === 'share' && m.data?.length > 1000)"); assert said("share")[-1]["name"].endswith(".png"); tap("Close") if page.get_by_role("button", name="Close", exact=True).count() else None
    assert not errors, errors; print("iPhone features passed")
    # While testing, the first page has a way past the questions, in the app only.
    page = context.new_page(); page.goto(PREVIEW_URL); page.get_by_role("button", name="Skip for now").tap(); expect(page.locator(".tabbar")).to_be_visible(); page.reload(); expect(page.locator(".tabbar")).to_be_visible(); page.evaluate("localStorage.clear()"); page.close()
    # Google sign-in: the page asks the app, and only ever with Spotter's own address and the app's own way back.
    page = context.new_page(); page.on("pageerror", lambda e: errors.append(str(e))); page.goto(PREVIEW_URL); page.evaluate("localStorage.setItem('spotter.v4', JSON.stringify({ profile: { name: 'Jo', welcomed: true, birthday: '2005-05-05' } }))"); page.reload(); page.wait_for_function("said.some(m => m.do === 'ready')")
    page.get_by_role("button", name="Profile", exact=True).first.tap(); page.get_by_role("button", name="Settings", exact=True).first.tap(); page.get_by_role("button", name="Continue with Google").first.tap(); page.wait_for_function("said.some(m => m.do === 'signIn')")
    url = page.evaluate("said.find(m => m.do === 'signIn').url"); assert url.startswith("https://lznnwetlyyshqgngfgef.supabase.co/auth/v1/authorize") and "code_challenge=" in url and "io.github.jordanu307.spotter%3A%2F%2Fsigned-in" in url, url
    assert page.url.startswith(PREVIEW_URL), "the page itself stays"; assert not errors, errors; print("Sign-in passed"); browser.close()
