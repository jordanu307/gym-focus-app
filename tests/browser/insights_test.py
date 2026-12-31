"""Phone-sized checks for the weekly board, chart details and stretch controls."""
import re
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    SHOTS.mkdir(exist_ok=True)
    for width, height in [(390, 844), (320, 568), (430, 932)]:
        page = browser.new_page(viewport=dict(width=width, height=height), has_touch=True,
                                timezone_id="America/New_York", reduced_motion="reduce")
        page.clock.set_fixed_time("2026-12-18T17:00:00Z")
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.goto(PREVIEW_URL + "?demo")
        page.locator(".logo").wait_for(timeout=30000)
        page.set_default_timeout(8000)

        def tap(label):
            page.get_by_role("button", name=label, exact=True).last.tap()

        def shot(name):
            page.screenshot(path=SHOTS / f"insights-{name}-{width}.png")
            assert page.evaluate("""[...document.querySelectorAll('.screen-body,.sheet-body,.page')]
              .every(el=>el.scrollWidth<=el.clientWidth+1)"""), name

        shot("home")
        page.locator(".board-tile").tap()
        # Top three on the stage, who you're chasing, then everyone else once.
        expect(page.locator(".podium li")).to_have_count(3)
        expect(page.locator(".podium .p1")).to_have_attribute("aria-label", re.compile("^1st: "))
        expect(page.locator(".ranks li")).to_have_count(2)
        expect(page.locator(".chase")).to_contain_text(" points ")
        shot("rank")
        for metric in ("Volume","Workouts","Points"):
            page.get_by_role("tab", name=metric, exact=True).tap()
            expect(page.locator(".podium strong").first).to_be_visible()
        tap("Back")
        tap("Profile")
        shot("profile")
        tap("Settings")
        shot("settings")
        tap("Edit my profile")
        expect(page.get_by_role("dialog", name="Edit profile")).to_be_visible()
        shot("edit")
        tap("Back")
        tap("Back")
        page.locator(".day-taps button").nth(4).tap()
        expect(page.locator(".day-detail")).to_contain_text("Chest")
        expect(page.locator(".day-detail")).to_contain_text("Arms")
        shot("day")
        page.locator(".day-taps button").nth(4).tap()
        expect(page.locator(".day-detail")).to_have_count(0)
        expect(page.locator(".week-nav b")).to_have_text("2h 13m")
        expect(page.locator(".time-ring")).to_be_visible()
        page.get_by_role("tab", name="Timelapses").tap()
        times = {}
        for order in ("Newest", "Oldest", "Shortest", "Longest"):
            page.get_by_label("Sort by").select_option(label=order)
            times[order] = page.locator(".tl-grid .glass-badge").all_text_contents()
        assert times["Longest"][0] == "58m" and times["Newest"] == times["Oldest"][::-1], times
        assert [int(t[:-1]) for t in times["Shortest"]] == sorted(int(t[:-1]) for t in times["Longest"]), times
        expect(page.locator(".tl-grid img")).to_have_count(7)
        page.locator(".tl-grid img").evaluate_all("imgs => Promise.all(imgs.map(i => i.decode()))")
        shot("grid")
        page.get_by_role("tab", name="Stats", exact=True).tap()
        page.locator(".muscles-card").tap()
        shot("sets")
        tap("Back")
        tap("Recovery")
        tap("Neck")
        tap("Show my stretches")
        expect(page.locator("canvas[aria-label^='Ear to shoulder']")).to_be_visible()
        page.wait_for_timeout(500)
        shot("neck")
        tap("View options")
        expect(page.locator(".rig-model")).to_be_visible()
        shot("view")
        assert not errors, errors
        page.close()
        print("Insights passed", width)
    browser.close()
