"""Exercise goal placement, chart labels and controls on a fresh demo profile."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS

with sync_playwright() as p:
    SHOTS.mkdir(exist_ok=True)
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_page(viewport={"width":390,"height":844}, timezone_id="America/New_York", has_touch=True, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # Friday afternoon gives the demo three workouts since Sunday.
    page.clock.set_fixed_time("2026-12-18T17:00:00Z")
    page.goto(PREVIEW_URL + "?demo")
    page.locator(".logo").wait_for(timeout=30000)
    page.set_default_timeout(10000)

    def tap(name):
        page.get_by_role("button", name=name, exact=True).last.click()

    def check(selector, name):
        panel = page.locator(selector).first
        panel.scroll_into_view_if_needed()
        panel.screenshot(path=SHOTS / f"chart-{name}.png")
        for row in panel.locator(".seg-chips").all():
            tabs = row.locator(".chip")
            assert tabs.evaluate_all("""tabs=>tabs.every(t=>t.offsetTop===tabs[0].offsetTop &&
                Math.abs(t.offsetWidth-tabs[0].offsetWidth)<=1 && t.scrollWidth<=t.clientWidth)"""), name
        assert panel.evaluate("el => el.scrollWidth <= el.clientWidth + 1"), name
        assert panel.evaluate("""el => [...el.querySelectorAll('svg text')].every(t => {
          const bounds=t.ownerSVGElement.getBoundingClientRect(), b=t.getBoundingClientRect();
          return b.left>=bounds.left-1 && b.right<=bounds.right+1 && b.top>=bounds.top-1 && b.bottom<=bounds.bottom+1;
        })"""), name

        assert panel.evaluate("""el => [...el.querySelectorAll('svg')].every(svg => {
          const labels = [...svg.querySelectorAll('text')].map(t=>t.getBoundingClientRect());
          return labels.every((a,i) => labels.slice(i+1).every(b =>
            a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top));
        })"""), "Overlapping labels in " + name

    def inspect_points(name, indices):
        slider = page.get_by_role("slider", name=name)
        slider.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
        box = slider.bounding_box()
        last = int(slider.get_attribute("max"))
        latest = slider.get_attribute("aria-valuetext")
        for index in indices:
            point = page.locator(".chart-fig .pt:not(.selected)").nth(index).bounding_box()
            page.touchscreen.tap(point["x"]+point["width"]/2, box["y"]+box["height"]/2)
            expect(slider).to_have_value(str(index))
        assert slider.get_attribute("aria-valuetext") != latest
        slider.press("End")
        expect(slider).to_have_value(str(last))
        expect(slider).to_have_attribute("aria-valuetext", latest)

    def weeks(indices):
        """6 weeks and 3 months work like the days: tap a bar and its details pop out next to it."""
        card, tip = page.locator(".trend"), page.locator(".day-detail")
        bars = page.locator(".day-taps button")
        box = card.bounding_box()
        for index in indices:
            bars.nth(index).tap()
            expect(tip).to_be_visible()
            expect(page.locator(".boxes.picked")).to_have_count(1)
            bounds = tip.bounding_box()
            assert box["x"] - 1 <= bounds["x"] and bounds["x"] + bounds["width"] <= box["x"] + box["width"] + 1, (index, box, bounds)
        page.keyboard.press("Escape")
        expect(tip).to_have_count(0)

    expect(page.locator(".quest strong").first).to_have_text("3 / 3", timeout=30000)
    widths = (390, 320, 1024)
    for width in widths:
        page.set_viewport_size({"width":width,"height":844})
        check(".week-strip", f"home-{width}")
    page.locator(".quest").last.click()
    for width in widths:
        page.set_viewport_size({"width":width,"height":844})
        check(".training-time .card", f"minutes-{width}")
    tap("Back")
    tap("Profile")
    for width in widths:
        page.set_viewport_size({"width":width,"height":844})
        card = page.locator(".trend")
        labels = page.locator(".daystack .axis:not(.day)").all_text_contents()
        assert len({label[-1] for label in labels}) == 1
        days = page.locator(".day-taps button")
        tip = page.locator(".day-detail")
        box = card.bounding_box()
        for index in (0, 3, 6, 2):
            days.nth(index).tap()
            expect(tip).to_be_visible()
            expect(days.nth(index)).to_have_attribute("aria-pressed", "true")
            expect(page.locator(".sheet-wrap")).to_have_count(0)
            bounds = tip.bounding_box()
            assert box["x"] - 1 <= bounds["x"] and bounds["x"] + bounds["width"] <= box["x"] + box["width"] + 1, (index, box, bounds)
            assert box["height"] == card.bounding_box()["height"]
            if index == 6:
                expect(tip).to_contain_text("No workouts")
        page.keyboard.press("Escape")
        expect(tip).to_have_count(0)
        days.first.tap()
        page.locator(".week-nav b").tap()
        expect(tip).to_have_count(0)
        check(".trend", f"days-{width}")
        tap("6 weeks")
        for metric in ("Time","Volume","Reps"):
            page.get_by_role("tab", name=metric, exact=True).click()
            check(".trend", f"{metric}-{width}")
        weeks([0, 3, 4])
        tap("3 months")
        check(".trend", f"12weeks-{width}")
        weeks([0, 5, 10])
        tap("Week")
    tap("Previous week")
    expect(page.locator(".week-nav")).to_contain_text("Dec 6 to Dec 12")
    for _ in range(6):
        tap("Previous week")
    expect(page.locator(".week-card .chart-empty")).to_be_visible()
    for _ in range(7):
        tap("Next week")
    expect(page.locator(".week-nav")).to_contain_text("This week")
    expect(page.get_by_role("button", name="Next week")).to_be_disabled()
    tap("Exercises")
    page.locator(".browser .search input").fill("bench press barbell")
    page.locator(".browser .ex-row").first.click()
    tap("Progress")
    for width in widths:
        page.set_viewport_size({"width":width,"height":844})
        check(".screen .card:has(.chart-fig)", f"progress-{width}")
        inspect_points("Selected workout", [0, 2])
        check(".stat-grid", f"bests-{width}")
        assert page.locator(".stat-grid dd").evaluate_all("nodes => nodes[0].offsetTop === nodes[1].offsetTop && nodes[2].offsetTop > nodes[0].offsetTop")
    page.reload()
    page.locator(".post-main").first.click(timeout=30000)
    for width in widths:
        page.set_viewport_size({"width":width,"height":844})
        check(".box:has(.muscle-view)", f"muscles-{width}")
    tap("Body")
    expect(page.locator(".muscle-view .muscle-map")).to_be_visible()
    tap("Chart")
    expect(page.locator(".muscle-view .balance")).to_be_visible()
    tap("Back")
    tap("Profile")
    page.locator(".muscles-card").click()
    # Strength: ranked by score, not by how many sets.
    scores = [int(x) for x in page.locator(".ranked li > button > strong").all_text_contents()]
    assert len(scores) == 5 and scores == sorted(scores, reverse=True), scores
    page.locator(".ranked li > button").first.click()
    expect(page.locator(".best-lift")).to_contain_text("lb")
    page.get_by_role("tab", name="Training", exact=True).click()
    for interval in ["Last year", "Last 6 months", "Last month", "Last 7 days"]:
        tap(interval)
        total = sum(int(x[:-1]) for x in page.locator(".split b").all_text_contents())
        assert total == 100, total
    for width in widths:
        page.set_viewport_size({"width":width,"height":844})
        check(".muscles-page .screen-body", f"muscles-page-{width}")
    assert not errors, errors
    browser.close()
    print("Goal status, graph labels, metric tabs, week navigation and muscle balance passed")
