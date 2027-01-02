"""Pictures of every exercise, the equipment grid, the body picker, recommendations, splits and the scroll wheels."""
import json
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS

KEY = "spotter.demo.v5"


def run(browser, width, height, scheme):
    page = browser.new_page(viewport={"width": width, "height": height}, color_scheme=scheme)
    page.set_default_timeout(8000)
    problems = []
    page.on("pageerror", lambda e: problems.append(str(e)))
    page.on("response", lambda r: r.status >= 400 and problems.append(r.url))
    page.goto(PREVIEW_URL + "?demo")
    tap = lambda name: page.get_by_role("button", name=name, exact=True).last.click()
    saved = lambda: json.loads(page.evaluate(f"localStorage.getItem('{KEY}')"))
    fits = lambda: page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    tap("Workout"); tap("Empty workout"); tap("Add exercise")
    # Every row shows the model doing the move, and the picture opens the 3D demo.
    first = page.locator(".picker .ex-li img").first
    expect(first).to_have_js_property("naturalWidth", 192)
    page.locator(".picker .thumb-btn").first.click()
    expect(page.locator(".rig-stage canvas")).to_be_visible(); tap("Close")

    # Touch the arm: it zooms in, and one part narrows the list and the recommendations.
    tap("All muscles")
    page.locator('.body-pick [data-muscle="biLong"]').first.click()
    expect(page.locator(".parts-view svg")).to_have_count(2); assert fits()
    page.locator(".parts-view .part.p0").first.click()
    expect(page.get_by_role("button", name="Biceps long head").last).to_have_attribute("aria-pressed", "true")
    page.screenshot(path=SHOTS / f"muscles-{width}.png")
    page.get_by_role("button", name="Show ").click()
    expect(page.get_by_role("heading", name="Recommended for you")).to_be_visible()
    expect(page.locator(".best-rows .ex-li")).to_have_count(4)
    expect(page.locator(".best-rows .ex-row-text > span").first).to_have_text("Biceps long head")

    # Equipment: check two boxes.
    tap("All equipment")
    expect(page.locator(".equip-grid button")).to_have_count(12)
    for name in ("Dumbbell", "Cable"): page.get_by_role("checkbox", name=name, exact=True).click()
    page.wait_for_timeout(300); page.screenshot(path=SHOTS / f"equipment-grid-{width}.png"); assert fits()
    page.get_by_role("button", name="Show ").click()
    names = page.locator(".picker .ex-row b").all_text_contents()
    assert names and all("(Dumbbell)" in n or "(Cable)" in n for n in names), names[:6]
    tap("Clear filters"); page.get_by_label("Search exercises").fill("plank"); page.locator(".picker .ex-row").first.click()
    page.get_by_text("Add 1 exercise").click(); tap("Minimize workout")

    # A split of your own: two days, muscles picked on the body, a routine for each.
    page.evaluate(f"() => {{ const s = JSON.parse(localStorage.getItem('{KEY}')); s.profile.coach = {{ goal: 'muscle', experience: 'regular', equipment: 'gym', pushups: 10 }}; s.active = null; localStorage.setItem('{KEY}', JSON.stringify(s)); }}"); page.reload(); tap("Workout")
    page.get_by_role("button", name="Make a routine for each day").click(); expect(page.locator(".split-day")).to_have_count(3); tap("Back")
    expect(page.get_by_role("radio", name="Pick for me").locator(".next-tag")).to_have_text("Full body"); page.screenshot(path=SHOTS / f"plans-{width}.png"); assert fits()
    page.get_by_role("radio", name="Upper and lower").click(); tap("Continue")
    expect(page.locator(".split-day")).to_have_count(2)
    make = page.get_by_role("button", name="Use this plan"); expect(make).to_be_enabled()
    page.locator(".split-day").last.get_by_role("button", name="Change muscles").click()
    page.locator('.split-day .body-pick [data-muscle="biLong"]').first.click(); tap("Done")
    page.wait_for_timeout(400); page.screenshot(path=SHOTS / f"split-{width}.png"); assert fits()
    make.click()
    s = saved()
    assert s["profile"]["split"]["id"] == "own" and "arms" in s["profile"]["split"]["days"][1]["muscles"], s["profile"]["split"]
    assert s["routines"][0]["name"] == "Upper body" and [r["name"] for r in s["routines"]].count("Push day") == 1, [r["name"] for r in s["routines"]]
    # Choosing again replaces the routines the split made, never your own.
    tap("Change"); page.get_by_role("radio", name="Full body").click(); tap("Continue")
    page.get_by_role("button", name="Use this plan").click()  # three days a week, three different days
    names = [r["name"] for r in saved()["routines"]]
    assert names[:3] == ["Full body A", "Full body B", "Full body C"] and "Upper body" not in names and "Push day" in names, names

    # Someone with a plan from before the workouts got better is asked once, and a no sticks.
    page.evaluate(f"() => {{ const s = JSON.parse(localStorage.getItem('{KEY}')); delete s.profile.split.recipe; s.routines[0].exercises.pop(); s.routines[0].fromSplit = s.routines[0].exercises.map(x => x.exId).join(); localStorage.setItem('{KEY}', JSON.stringify(s)); }}"); page.reload(); tap("Workout")
    expect(page.get_by_text("Better workouts are ready")).to_be_visible(); page.screenshot(path=SHOTS / f"better-{width}.png"); assert fits(); had = saved()["routines"]
    tap("Keep mine"); expect(page.locator(".plan-news")).to_have_count(0); page.reload(); tap("Workout"); expect(page.locator(".today-card")).to_be_visible(); expect(page.locator(".plan-news")).to_have_count(0); assert saved()["routines"] == had

    # Ready-made workouts show what's inside.
    page.get_by_role("button", name="Ready-made workouts").click(); page.locator(".shelf-tile").first.click()
    expect(page.locator(".explore-row").first.locator("img")).to_have_count(5)
    page.locator(".explore-row").first.click(); page.locator(".move-rows button").first.click()
    expect(page.locator(".rig-stage canvas")).to_be_visible(); tap("Close"); tap("Back"); tap("Back"); tap("Back")

    # Height, weight and years on wheels. Scrolling one picks the number it stops on.
    tap("Profile"); page.get_by_role("button", name="Edit profile").first.click()
    page.get_by_role("button", name="Height, 5'10\"").click()
    page.get_by_role("spinbutton", name="Feet").evaluate("e => e.scrollTo(0, 48 * 3)"); page.get_by_role("spinbutton", name="Inches").evaluate("e => e.scrollTo(0, 48)")
    expect(page.get_by_role("spinbutton", name="Inches")).to_have_attribute("aria-valuetext", "1 in")
    page.wait_for_timeout(200); page.screenshot(path=SHOTS / f"wheel-{width}.png"); tap("Done")
    expect(page.get_by_role("button", name="Height, 6'1\"")).to_be_visible()
    years = f"{page.evaluate('new Date().getFullYear()') - int(saved()['profile']['since']) + 1} years"  # one more than now, whatever year it is
    page.get_by_role("button", name="Training for").click(); page.get_by_role("spinbutton", name="Years").press("ArrowDown"); tap("Done")
    expect(page.get_by_role("button", name="Training for")).to_contain_text(years)
    tap("Save"); expect(page.locator(".profile-page, .page").first).to_contain_text(f"Training for {years}")
    m = saved()["profile"]["metrics"]; assert (m["feet"], m["inches"]) == ("6", "1"), m
    assert not problems, problems
    print("Passed", width, scheme); page.close()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    for size in [(390, 844, "light"), (320, 568, "dark"), (1280, 860, "light")]: run(browser, *size)
    browser.close()
