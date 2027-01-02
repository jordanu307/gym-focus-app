"""The first set fills the rest, kinds of sets, supersets, rest that follows how hard it was, the tip after a bad set, and dimming when you aren't filming."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL

def run(p, width, height):
    phone = width < 900
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_context(viewport={"width": width, "height": height}, has_touch=phone, is_mobile=phone).new_page(); errors = []
    page.on("pageerror", lambda e: errors.append(str(e))); page.goto(PREVIEW_URL + "?demo")
    tap = (lambda x: x.tap()) if phone else (lambda x: x.click())
    button = lambda name: page.get_by_role("button", name=name, exact=True)
    tap(button("Workout").first); tap(page.get_by_text("Empty workout")); tap(page.locator(".active-body").get_by_text("Add exercise"))
    for name in ["incline bench press dumbbell", "bicep curl dumbbell"]: page.get_by_label("Search exercises").fill(name); tap(page.locator(".picker .ex-row").first)
    tap(page.get_by_text("Add 2 exercises")); pad, card = page.locator(".number-pad"), page.locator(".ex-card").first
    key = lambda name: tap(pad.get_by_role("button", name=name, exact=True)); box = lambda n, what: card.get_by_label(f"Set {n} {what}")
    numbers = lambda: card.evaluate("c => [...c.querySelectorAll('tbody tr')].map(r => [...r.querySelectorAll('input')].map(i => i.value).join('x')).join(' ')")
    rest = lambda: (lambda m, s: int(m) * 60 + int(s))(*page.locator(".rest-time b").inner_text().split(":"))
    chip = lambda: card.locator(".ex-chips .chip:not(.swap-chip)").first.inner_text().strip()
    # Type one set and the others follow.
    tap(card.get_by_role("button", name="Add set")); tap(box(1, "weight"))
    for k in "60": key(k)
    key("Next box"); key("1"); key("0"); assert numbers() == "60x10 60x10 60x10 60x10", numbers()
    usual = chip(); key("Tick this set"); page.wait_for_timeout(300); assert abs(rest() - 150) < 4 and usual == "Rest 2:30", (rest(), usual)
    # To failure, and it went badly: a longer rest and one tip that fixes the sets after it.
    tap(card.get_by_role("button", name="Set type")); tap(page.get_by_role("button", name="What do these mean?")); expect(page.get_by_text("Keep going until you can")).to_be_visible()
    tap(page.locator(".set-types button", has_text="To failure")); expect(page.get_by_label("Set 2, To failure. Change type")).to_be_visible()
    tap(box(2, "reps")); key("5"); page.evaluate("() => { const now = Date.now; Date.now = () => now() + 200000; }"); key("Tick this set"); tip = page.locator(".nudge"); expect(tip).to_contain_text("That one was tough", timeout=8000); assert rest() > 170, rest()
    assert numbers() == "60x10 60x5 60x10 60x10", "a bad set doesn't lower the next goal: " + numbers()
    tap(tip.get_by_role("button", name="Use 50 lb")); expect(tip).to_have_count(0); assert numbers() == "60x10 60x5 50x10 50x10", numbers()
    # A drop set is lighter by itself and there's no rest before it.
    tap(page.get_by_label("Set 4, Normal set. Change type").first); tap(page.locator(".set-types button", has_text="Drop set")); assert numbers().endswith("50x10 40x10"), numbers()
    tap(box(3, "reps")); key("9"); key("Tick this set"); expect(page.get_by_text("Go again with 40 lb.")).to_be_visible(); expect(page.locator(".rest-bar")).to_have_count(0)
    # A superset with something that isn't in the workout yet.
    tap(card.get_by_role("button", name="Superset")); tap(button("New exercise")); page.get_by_label("Search exercises").fill("lateral raise"); tap(page.locator(".picker .ex-row").first); tap(page.get_by_text("Add 1 exercise"))
    expect(page.locator(".superset-tag")).to_have_count(2); assert "Lateral Raise" in page.locator(".ex-card").nth(1).inner_text()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    # No camera needed: a phone you put down goes dark, even with a number box still selected.
    if phone:
        tap(box(4, "reps")); page.wait_for_selector(".dim[open]", timeout=16000); tap(page.locator(".dim button")); expect(page.locator(".dim")).to_have_count(0); expect(pad).to_have_count(0)
    assert not errors, errors; browser.close(); print("Passed", width)

with sync_playwright() as p:
    for size in [(390, 844), (320, 568), (1280, 800)]: run(p, *size)
