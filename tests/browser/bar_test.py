"""The bar at the bottom: it's there on every tab and page, and comes back however a workout ends."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL

def run(p, width, height):
    browser = p.chromium.launch(executable_path=CHROME_PATH); page = browser.new_page(viewport={"width": width, "height": height}); errors = []
    page.on("pageerror", lambda e: errors.append(str(e))); page.goto(PREVIEW_URL + "?demo"); bar = page.locator(".tabbar")
    tap = lambda name: page.get_by_role("button", name=name, exact=True).last.click()
    def there(where):
        page.wait_for_timeout(300); expect(bar, where).to_be_visible(); box = bar.bounding_box(); assert box["y"] + box["height"] <= height + 1, where
        for name in ["Home", "Workout", "Recovery", "Profile"]:  # really on top, not hidden under something
            assert page.evaluate("name => { const b = [...document.querySelectorAll('.tab')].find(x => x.textContent === name), r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }", name), f"{where}: {name} is covered"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), where
    for name in ["Workout", "Recovery", "Profile", "Home"]: page.locator(".tab", has_text=name).click(); there(name)
    # Throw a workout away: this used to hide the bar until you started another one.
    page.locator(".tab", has_text="Workout").click(); page.get_by_text("Empty workout").click(); expect(bar).to_have_count(0); tap("Discard"); page.wait_for_timeout(300)
    if page.get_by_role("button", name="Discard", exact=True).count(): tap("Discard")
    there("after discarding")
    # Put one away, finish one, and read what you did.
    page.get_by_text("Empty workout").click(); page.locator(".active-body").get_by_text("Add exercise").click(); page.get_by_label("Search exercises").fill("bench press barbell"); page.locator(".picker .ex-row").first.click(); page.get_by_text("Add 1 exercise").click()
    page.get_by_label("Minimize workout").click(); there("with a workout put away"); page.locator(".mini-bar").click(); expect(bar).to_have_count(0)
    page.get_by_label("Complete set 1").first.click(); page.wait_for_timeout(300); tap("Finish"); tap("Save workout"); page.wait_for_timeout(1200)
    for _ in range(6):
        if not page.locator(".story").count(): break
        page.keyboard.press("Escape"); page.wait_for_timeout(300)
    there("after finishing")
    page.locator(".tab", has_text="Profile").click(); expect(page.locator(".screen")).to_have_count(0); there("back on Profile")
    # Pages you read keep it. Editing covers it, so a stray tap can't lose changes.
    page.get_by_label("Settings").click(); there("Settings"); page.get_by_role("button", name="Back", exact=True).last.click()
    page.get_by_role("tab", name="Workouts").click(); page.locator(".past .post-main").first.click(); there("a workout"); page.locator(".tab", has_text="Home").click(); expect(page.locator(".screen")).to_have_count(0); there("Home again")
    if width < 860:
        page.locator(".tab", has_text="Profile").click(); page.get_by_role("tab", name="Workouts").click(); page.locator(".past article.post").first.get_by_role("button", name="Options for").click(); tap("Edit workout"); foot = page.locator(".edit-page .screen-foot").bounding_box(); assert foot["y"] + foot["height"] >= height - 1, "editing uses the whole screen"
    assert not errors, errors; browser.close(); print("Passed", width)

with sync_playwright() as p:
    for size in [(390, 844), (320, 568), (1280, 800)]: run(p, *size)
