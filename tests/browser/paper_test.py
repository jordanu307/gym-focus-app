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
    tap("Reply")
    page.get_by_label("Write a comment").fill("What was your best set?")
    tap("Post")
    expect(page.locator(".discussion .thread-line")).to_have_count(2)
    heart = page.locator(".comment-heart").last
    heart.click()
    expect(heart).to_have_attribute("aria-pressed", "true")
    shot("comments")
    tap("Close")
    tap("2 Comments")
    expect(heart).to_have_attribute("aria-pressed", "true")
    page.get_by_role("button", name="Delete", exact=True).last.click()
    tap("Delete")
    tap("Close")
    post.locator(".post-main").click()
    tap("Play recap")
    for name, title in [("complete", "Workout done"), ("record", "New record"), ("muscles", "What you trained"), ("grade-slide", "Your score"), ("improve", "Next time")]:
        expect(page.locator(".story-stage h2")).to_have_text(title)
        page.wait_for_timeout(950)
        shot(name)
        if name == "improve":
            expect(page.locator(".story .tip-list b").first).to_be_visible()
            expect(page.locator(".story details")).to_have_count(0)
        tap("See full workout" if name == "improve" else "Next")
    # Everything about the workout is on one page: score, record, muscles, every set, next time.
    expect(page.locator(".score-box .score-rows li")).to_have_count(6)
    expect(page.locator(".medals li")).to_have_count(1)
    expect(page.locator(".split li").first).to_contain_text("%")
    expect(page.locator(".log-ex")).to_have_count(4)
    expect(page.locator(".log-medal")).to_have_count(1)
    expect(page.locator(".next-box")).to_be_visible()
    page.locator(".next-box").get_by_role("button", name="How it works").click(); expect(page.locator("#works-next")).to_be_in_viewport(); page.get_by_role("button", name="Back").last.click(); expect(page.locator("#works-next")).to_have_count(0)
    page.locator(".workout-log").scroll_into_view_if_needed()
    shot("grade")
    tap("Back")
    tap("Profile")
    tap("Settings")
    badge = page.get_by_role("switch", name="New record badge")
    badge.click()
    expect(badge).to_have_attribute("aria-checked","false")
    page.get_by_text("Workout settings", exact=True).evaluate("el=>el.scrollIntoView({block:'center'})")
    shot("settings")
    page.get_by_role("dialog", name="Settings").get_by_role("button", name="Back").click()
    tap("Workout")
    page.locator(".plan-line .btn").first.click(); page.locator(".warm-first").get_by_role("button", name="Skip").click()
    shot("logger")
    page.locator(".ex-name").first.click()
    tap("Pause")
    shot("bench")
    tap("Play")
    tap("Close")
    assert not errors, errors
    print("Feed, responses, review, settings and movement controls passed.")
    browser.close()
