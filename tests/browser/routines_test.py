"""Edit a generated day, then try a friend's version of the same lifts. Demo only."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, DEV_URL


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(DEV_URL + "?demo")
    button = lambda name: page.get_by_role("button", name=name, exact=True).last
    state = lambda: page.evaluate("async () => (await import('/src/lib/store.js')).getState()")
    page.locator("article.post").filter(has_text="Maya").first.wait_for()
    # Make a generated day with the exact same exercises and sets as Maya's post.
    refresh = """async () => {
      const {saveSplit, routineFromFriend} = await import('/src/lib/store.js');
      const {demoSocial} = await import('/src/lib/demoFriends.js');
      const routine = routineFromFriend(demoSocial().workouts[0].data);
      saveSplit({id:'upper', days:[{name:'My legs', muscles:['legs']}]}, [{...routine, name:'My legs'}]);
    }"""
    page.evaluate(refresh)
    maya = page.locator("article.post").filter(has_text="Maya").first
    expect(maya.get_by_text("In your routines")).to_be_visible()
    button("Workout").click()
    button("Options for My legs").click()
    button("Edit routine").click()
    page.get_by_role("button", name="One less set").first.click()
    button("Save").click()
    page.evaluate(refresh)
    page.reload()
    expect(maya.get_by_text("Try this workout")).to_be_visible()
    mine = [r for r in state()["routines"] if r["name"] == "My legs"]
    assert len(mine) == 1 and len(mine[0]["exercises"][0]["sets"]) == 2
    print("Two sets survived plan refresh and reload")
    maya.get_by_text("Try this workout").click()
    maya.get_by_text("Start now").click()
    expect(page.locator(".active:not(.minimized)")).to_be_visible()
    assert [len(e["sets"]) for e in state()["active"]["exercises"]] == [3, 3, 3, 2]
    assert not errors, errors
    print("Starting Maya's version loaded her three sets")
    browser.close()
