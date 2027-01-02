"""Training style, swapping an exercise, dragging to change the order, the small workout pill, and the end of a stretch. Demo only."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL

SHOTS = Path(os.getenv("AUDIT_DIR", "/tmp/spotter-order")); SHOTS.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH, args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 393, "height": 852}, has_touch=True)
    errors = []; page.on("pageerror", lambda e: errors.append(str(e)))
    shot = lambda name: (page.wait_for_timeout(500), page.screenshot(path=SHOTS / f"{name}.png"))
    tap = lambda name, **k: page.get_by_role("button", name=name, exact=True, **k).last.click()
    now = lambda: page.evaluate("() => JSON.parse(localStorage.getItem('spotter.demo.v5')).active.exercises.map((x) => ({ id: x.exId, types: x.sets.map((s) => s.type), done: x.sets.filter((s) => s.done).length, pair: x.superset || null }))")
    # Someone who answered the questions and uses the Push and pull plan.
    page.goto(PREVIEW_URL + "?demo"); tap("Workout"); tap("Empty workout"); tap("Minimize workout")
    page.evaluate("() => { const k = 'spotter.demo.v5', s = JSON.parse(localStorage.getItem(k)); s.active = null; s.profile.metrics = { units: 'us', age: '25' }; s.profile.coach = { goal: 'muscle', experience: 'regular', equipment: 'gym', pushups: 10 }; s.profile.sessionMinutes = 60; localStorage.setItem(k, JSON.stringify(s)); }")
    page.reload(); tap("Workout"); tap("Choose a plan"); tap("Back"); expect(page.get_by_role("radio", name="Let me pick")).to_be_visible(); page.get_by_role("radio", name="Push, pull, legs").click(); shot("plan"); tap("Continue"); shot("plan-week"); tap("Use this plan"); shot("workout")
    expect(page.get_by_role("button", name="Choose plan")).to_be_visible()

    # A training style changes the sets when a workout from your plan starts.
    page.locator(".style-row").click(); expect(page.get_by_role("radio")).to_have_count(4); page.get_by_role("radio", name="Top set").click(); shot("style"); tap("Done")
    expect(page.locator(".style-row small")).to_have_text("Top set")
    page.get_by_role("button", name="Start Push day", exact=True).first.click()
    if page.get_by_role("button", name="Skip", exact=True).count(): page.get_by_role("button", name="Skip", exact=True).last.click()
    page.locator(".ex-card").first.wait_for(); first = now(); assert "backoff" in first[0]["types"] and first[0]["types"][0] == "normal", first[0]; shot("live")

    # Swap the first exercise: the same muscle, still empty, in the same place.
    page.locator(".ex-chips").first.get_by_role("button", name="Swap").click(); expect(page.locator(".swap-list li")).to_have_count(6); shot("swap")
    page.locator(".swap-list button").first.click(); page.wait_for_timeout(200)
    after = now(); assert after[0]["id"] != first[0]["id"] and [x["id"] for x in after[1:]] == [x["id"] for x in first[1:]], after; shot("swapped")
    # With a set done, that set stays and the new exercise takes the rest.
    card = page.locator(".ex-card").first; card.locator("input").nth(0).fill("50"); card.locator("input").nth(1).fill("8"); page.keyboard.press("Escape"); card.locator(".check").first.click(); page.wait_for_timeout(300)
    if page.get_by_role("button", name="Skip", exact=True).count(): page.get_by_role("button", name="Skip", exact=True).last.click()
    card.get_by_role("button", name="Swap").click(); expect(page.get_by_text("The set you did will stay.")).to_be_visible(); page.locator(".swap-list button").nth(1).click(); page.wait_for_timeout(200)
    split = now(); assert split[0]["done"] == 1 and len(split[0]["types"]) == 1 and len(split) == len(after) + 1 and len(split[1]["types"]) == len(after[0]["types"]) - 1, split[:2]

    # Drag the first one down two places, then use the arrow keys.
    tap("Change order"); rows = page.locator(".drag-row"); before = [x["id"] for x in now()]; handle = page.locator(".drag-handle").first.bounding_box(); size = rows.nth(0).bounding_box()["height"]
    x, y = handle["x"] + 20, handle["y"] + 30; page.mouse.move(x, y); page.mouse.down(); page.mouse.move(x, y + size, steps=6); page.mouse.move(x, y + size * 1.9, steps=6); shot("dragging"); page.mouse.up(); page.wait_for_timeout(200)
    moved = [x["id"] for x in now()]; assert moved == [before[1], before[2], before[0], *before[3:]], (before, moved)
    page.locator(".drag-handle").nth(2).press("ArrowUp"); page.wait_for_timeout(150); assert [x["id"] for x in now()] == [before[1], before[0], *before[2:]]; shot("order"); tap("Done")

    # Put away, it's a small pill, and nothing on a page sits behind it.
    tap("Minimize workout"); pill = page.locator(".mini-bar"); expect(pill).to_be_visible(); shot("pill-workout"); tap("Home"); shot("pill-home")
    box, tabs = pill.bounding_box(), page.locator(".tabbar").bounding_box(); assert box["width"] < 345 and 6 < tabs["y"] - (box["y"] + box["height"]) < 16, (box, tabs)
    pill.click(); page.locator(".ex-card").first.wait_for(); page.get_by_role("button", name="Minimize workout").click()

    # The last stretch ends with a short animation, then the numbers.
    tap("Recovery"); page.locator(".quick-row").first.click(); page.get_by_role("button", name="Start", exact=True).click(); skip = page.get_by_role("button", name="Skip", exact=True)
    for _ in range(20):
        if page.locator(".stretch-done").count(): break
        skip.click(); page.wait_for_timeout(60)
    page.wait_for_timeout(250); page.screenshot(path=SHOTS / "stretch-1.png"); page.wait_for_timeout(450); page.screenshot(path=SHOTS / "stretch-2.png"); page.wait_for_timeout(1200); page.screenshot(path=SHOTS / "stretch-3.png")
    expect(page.get_by_text("Nice stretching")).to_be_visible(); tap("Done")
    assert not errors, errors
    print("Styles, swaps, dragging, the pill and the end of a stretch all work"); browser.close()
