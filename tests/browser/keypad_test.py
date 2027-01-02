"""The number pad: typing, + and −, next box, ticking a set, limits, and staying out of the way of the row you're on."""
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
    for name in ["bench press dumbbell", "squat barbell"]: page.get_by_label("Search exercises").fill(name); tap(page.locator(".picker .ex-row").first)
    tap(page.get_by_text("Add 2 exercises")); pad = page.locator(".number-pad")
    key = lambda name: tap(pad.get_by_role("button", name=name, exact=True)); box = lambda n, what, which=0: page.get_by_label(f"Set {n} {what}").nth(which)
    tap(box(1, "weight")); expect(pad).to_be_visible(); assert box(1, "weight").get_attribute("inputmode") == "none", "the phone's keyboard stays away"
    for k in "72": key(k)
    key("Decimal point"); key("5"); expect(box(1, "weight")).to_have_value("72.5"); key("Add 2.5"); expect(box(1, "weight")).to_have_value("75"); key("Take away 2.5"); expect(box(1, "weight")).to_have_value("72.5")
    key("Next box"); key("8"); key("Add 1"); expect(box(1, "reps")).to_have_value("9"); key("Tick this set"); expect(page.get_by_label("Undo set 1")).to_have_count(1); expect(pad).to_have_count(0)
    # A lift you've done before: + counts from last time. Limits still hold, and the row stays above the pad.
    squat = box(3, "weight", 1); tap(squat); page.wait_for_timeout(600); last = float(squat.get_attribute("placeholder"))
    assert page.evaluate("document.querySelector('.pad-on').getBoundingClientRect().bottom < document.querySelector('.number-pad').getBoundingClientRect().top")
    key("Add 2.5"); expect(squat).to_have_value(f"{last + 2.5:g}")
    for _ in range(5): key("9")
    expect(squat).to_have_value("999"); expect(page.get_by_text("The most for this lift")).to_be_visible()
    key("Delete"); expect(squat).to_have_value("99"); tap(page.locator(".active-stats")); expect(pad).to_have_count(0); expect(squat).to_have_value("99")
    # A real keyboard works too.
    squat.focus(); page.keyboard.press("ControlOrMeta+a"); page.keyboard.type("185"); page.keyboard.press("Enter"); page.keyboard.type("6"); page.keyboard.press("Enter"); expect(page.get_by_label("Undo set 3")).to_have_count(1)
    assert not errors, errors; browser.close(); print("Passed", width)

with sync_playwright() as p:
    for size in [(390, 844), (320, 568), (1280, 800)]: run(p, *size)
