"""All your past workouts on your Profile, and the ••• menu: share, save as routine, copy, edit, delete."""
import json
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL

def run(p, width):
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_context(viewport={"width": width, "height": 844}, accept_downloads=True).new_page(); errors = []
    # Test both paths on every browser without opening a real OS share sheet.
    page.add_init_script("""
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined });
      Object.defineProperty(navigator, 'share', { value: async ({files}) => {
        const [file] = files;
        window.sharedPicture = { name: file.name, type: file.type, size: file.size };
      } });
    """)
    page.on("pageerror", lambda e: errors.append(str(e))); page.goto(PREVIEW_URL + "?demo")
    tap = lambda name: page.get_by_role("button", name=name, exact=True).last.click()
    state = lambda: json.loads(page.evaluate("localStorage.getItem('spotter.demo.v5')"))
    page.get_by_role("button", name="Profile", exact=True).first.click(); page.get_by_role("tab", name="Workouts").click()
    cards = page.locator(".past article.post"); expect(cards.first).to_be_visible()
    for _ in range(20):
        if cards.count() == 12: break
        page.mouse.wheel(0, 2500); page.wait_for_timeout(150)
    expect(cards).to_have_count(12); page.evaluate("scrollTo(0, 0)")
    menu = lambda: cards.first.get_by_role("button", name="Options for").click()
    # Share: a picture you see first.
    menu(); tap("Share workout"); expect(page.locator(".share-pic img")).to_be_visible(); assert page.evaluate("document.querySelector('.share-pic img').naturalHeight") == 1350
    with page.expect_download() as got: tap("Save picture")
    assert got.value.suggested_filename.endswith(".png"); tap("Close")
    page.evaluate("""() => Object.defineProperty(navigator, 'canShare', {
        value: ({files}) => files.length === 1 && files[0].type === 'image/png'
    })""")
    menu(); tap("Share workout"); tap("Share")
    expect(page.locator(".share-pic")).to_have_count(0)
    pic = page.evaluate("window.sharedPicture")
    assert pic["name"] == got.value.suggested_filename and pic["type"] == "image/png" and pic["size"] > 0
    # Save as routine
    menu(); tap("Save as routine"); expect(page.get_by_text("Saved as routine")).to_be_visible(); routines = len(state()["routines"]); tap("Close")
    # Edit: nothing is saved until you say so.
    title = cards.first.locator("h2").inner_text(); menu(); tap("Edit workout"); edit = page.locator(".edit-page")
    edit.locator("input").first.fill("Changed"); page.get_by_role("button", name="Back", exact=True).last.click(); tap("Keep editing"); expect(edit).to_be_visible()
    page.get_by_role("button", name="Back", exact=True).last.click(); tap("Leave"); expect(edit).to_have_count(0); expect(cards.first.locator("h2")).to_have_text(title)
    before = state()["workouts"][0]; menu(); tap("Edit workout"); edit.locator("input").first.fill("Morning push"); edit.get_by_label("Set 2 weight").first.fill("170"); page.keyboard.press("Escape")
    edit.get_by_label("Remove set 4").first.click(); edit.get_by_role("button", name="Add set").nth(1).click(); tap("Save changes"); expect(edit).to_have_count(0); expect(cards.first.locator("h2")).to_have_text("Morning push")
    after = state()["workouts"][0]; assert after["exercises"][0]["sets"][1]["weight"] == 170 and len(after["exercises"][0]["sets"]) == len(before["exercises"][0]["sets"]) - 1 and len(after["exercises"][1]["sets"]) == len(before["exercises"][1]["sets"]) + 1
    assert after["endedAt"] == before["endedAt"] and after["timelapse"] == before["timelapse"] and len(state()["workouts"]) == 12
    # Make private shows a lock; delete asks first.
    menu(); page.get_by_role("button", name="Make private").click(); assert state()["workouts"][0]["visibility"] == "private"
    menu(); tap("Delete workout"); tap("Delete"); expect(cards.first.locator("h2")).not_to_have_text("Morning push"); assert len(state()["workouts"]) == 11
    # Copy: the same workout starts now, with that day's numbers and nothing ticked.
    first = state()["workouts"][0]; menu(); tap("Copy workout"); expect(page.locator(".active:not(.minimized)")).to_be_visible(); live = state()["active"]
    assert [x["exId"] for x in live["exercises"]] == [x["exId"] for x in first["exercises"]] and live["exercises"][0]["sets"][0]["weight"] == first["exercises"][0]["sets"][0]["weight"] and not any(s["done"] for x in live["exercises"] for s in x["sets"])
    assert len(state()["routines"]) == routines; assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"); assert not errors, errors; browser.close(); print("Passed", width)

with sync_playwright() as p:
    for width in [390, 320, 1100]: run(p, width)
