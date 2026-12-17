"""Local demo smoke test for feed, playback, review, settings and form demos."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS

with sync_playwright() as p:
    SHOTS.mkdir(exist_ok=True)
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(8000)
    page.goto(PREVIEW_URL + "?demo")

    def tap(name):
        page.get_by_role("button", name=name, exact=True).first.click()

    def shot(name):
        page.wait_for_timeout(350)
        page.screenshot(path=SHOTS / ("paper-" + name + ".png"))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    page.locator(".logo").wait_for(timeout=30000)
    shot("home")
    post = page.locator("article.post").first
    post.scroll_into_view_if_needed()
    post.locator(".cover").evaluate("el=>el.scrollIntoView({block:'center'})")
    expect(post.locator("canvas")).to_have_css("opacity","1")
    page.wait_for_timeout(600)
    shot("feed")
    tap("Props")
    expect(post.locator('[aria-pressed=true]').last).to_contain_text("1 Prop")
    tap("Comments")
    page.get_by_label("Write a comment").fill("Nice session!")
    tap("Post")
    expect(page.get_by_text("Nice session!")).to_be_visible()
    shot("comments")
    tap("Delete")
    tap("Close")
    post.locator(".post-main").click()
    tap("Play recap")
    for name, target in [("complete", "Your numbers"), ("numbers","Your grade"), ("grade-slide","For next time"), ("improve","View workout")]:
        page.wait_for_timeout(950)
        shot(name)
        if name == "improve":
            tip = page.locator(".story-tip").first
            tip.locator("summary").click()
            expect(tip.locator("p")).to_be_visible()
        tap(target)
    page.locator(".read-grade").scroll_into_view_if_needed()
    shot("grade")
    tap("Read more Grade & next targets →")
    expect(page.locator(".feedback")).to_be_visible()
    shot("review")
    page.locator(".feedback").get_by_role("button", name="Back").click()
    tap("Back")
    tap("Profile")
    tap("Settings")
    badge = page.get_by_role("switch", name="New record badge")
    badge.click()
    expect(badge).to_have_attribute("aria-checked","false")
    page.get_by_text("Notifications", exact=True).evaluate("el=>el.scrollIntoView({block:'center'})")
    shot("settings")
    page.get_by_role("dialog", name="Settings").get_by_role("button", name="Back").click()
    tap("Workout")
    tap("Start routine")
    shot("logger")
    page.locator(".ex-name").first.click()
    tap("Pause")
    shot("bench")
    tap("Play")
    tap("Close")
    assert not errors, errors
    print("Feed, responses, review, settings and movement controls passed.")
    browser.close()
