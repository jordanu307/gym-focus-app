"""Rest days: Spotter always offers a workout, and you log a rest day yourself from Home or the calendar. Also New workout. Demo only."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL

SHOTS = Path(os.getenv("AUDIT_DIR", "/tmp/spotter-rest")); SHOTS.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    for width, scheme in ((393, "light"), (320, "dark"), (1280, "light")):
        page = browser.new_page(viewport={"width": width, "height": 800}, color_scheme=scheme); errors = []; page.on("pageerror", lambda e: errors.append(str(e)))
        shot = lambda name: (page.wait_for_timeout(400), page.screenshot(path=SHOTS / f"{name}-{width}.png"))
        tap = lambda name: page.get_by_role("button", name=name, exact=True).last.click()
        logged = lambda: page.evaluate("() => JSON.parse(localStorage.getItem('spotter.demo.v5') || 'null')?.profile.restDays")
        # The calendar, and its list of the last week.
        page.goto(PREVIEW_URL + "?demo"); page.get_by_role("button", name="Calendar", exact=True).click(); expect(page.locator(".cal-stats")).to_contain_text("1 rest day"); shot("calendar")
        tap("Log a rest day"); rows = page.locator(".sheet .menu button"); first = rows.first; assert rows.count() >= 2; first.click(); expect(first).to_have_attribute("aria-pressed", "true"); shot("log"); assert len(logged()) == 2; tap("Done")
        expect(page.locator(".cal-stats")).to_contain_text("2 rest days")
        # Tap one of them in the calendar to take it away, and again to put it back.
        off = page.locator(".cal-day.off"); label = off.last.get_attribute("aria-label"); day = label.split(":")[0]; off.last.click(); expect(page.locator(".sheet h2")).to_have_text(day); tap("Remove rest day"); expect(page.locator(".cal-stats")).to_contain_text("1 rest day"); assert len(logged()) == 1
        page.locator(".calendar").get_by_role("button", name=day + ": nothing logged").click(); shot("day"); tap("Log a rest day"); page.wait_for_timeout(200); assert len(logged()) == 2; page.get_by_role("button", name="Back", exact=True).click()
        # Home shows this week: today can be a rest day, and a day you trained opens the workout.
        today = page.locator(".week-days [aria-current] button"); expect(today).to_be_visible(); shot("home"); assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        # New workout is right under today's, with no scrolling, and opens an empty one.
        tap("Workout"); new = page.get_by_role("button", name="New workout", exact=True); box = new.bounding_box(); assert box["y"] + box["height"] < 560, box; shot("workout"); new.click(); expect(page.locator(".active-body").get_by_text("Add exercise")).to_be_visible(); page.get_by_role("button", name="Minimize workout").click(); expect(new).to_have_count(0)
        # Trained today and past the week's goal: there's still a workout.
        page.evaluate("""() => { const k = 'spotter.demo.v5', s = JSON.parse(localStorage.getItem(k)), now = Date.now(); s.active = null; s.profile.weekGoal = 1; s.profile.metrics = { units: 'us', age: '25' };
            s.profile.coach = { goal: 'muscle', experience: 'regular', equipment: 'gym', pushups: 10 }; s.workouts.unshift({ ...s.workouts[0], id: 'now', startedAt: now - 30 * 6e4, endedAt: now - 6e4 }); localStorage.setItem(k, JSON.stringify(s)); }""")
        page.reload(); tap("Workout"); expect(page.get_by_role("button", name="Start next workout")).to_be_visible(); expect(page.get_by_text("Rest day", exact=True)).to_have_count(0); shot("next")
        assert not errors, errors; page.close(); print("Passed", width)
    browser.close()
