"""Exercise swaps and progression with synthetic local history in a temporary browser."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS


def run(page, width):
    page.set_default_timeout(5000)
    page.add_init_script("""(() => {
      const workouts = [5, 10].map(day => {
        const end = Date.now() - day * 86400000;
        return {id: 'sample'+day, title:'Legs', unit:'lb', startedAt:end-600000, endedAt:end,
          exercises:[{key:'lift', exId:'leg-press', sets:[1,2].map(key => ({
            key, type:'normal', weight:100, reps:8, done:true
          }))}]};
      });
      localStorage.setItem('spotter.demo.v5',JSON.stringify({workouts}));
    })()""")
    page.goto(PREVIEW_URL + "?demo")

    def tap(name):
        page.get_by_role("button", name=name, exact=True).last.click()

    page.locator(".coach-card").click()
    tap("Get stronger")
    tap("Intermediate")
    tap("Continue")
    tap("Full gym")
    boxes = page.locator(".equip-grid")
    expect(boxes.get_by_role("checkbox", checked=True)).to_have_count(12)
    boxes.get_by_role("checkbox", name="Chest press").click()
    expect(boxes.get_by_role("checkbox", checked=True)).to_have_count(11)
    page.wait_for_timeout(250)
    page.screenshot(path=SHOTS / f"equipment-{width}.png")
    tap("Continue")
    page.get_by_label("Age in years").fill("17")
    expect(page.get_by_role("button", name="Bulk")).to_have_count(0)
    page.get_by_label("Age in years").fill("24")
    tap("Bulk")
    tap("See my workout")
    moves = page.locator(".coach-move")
    expect(page.locator(".warm-box li")).not_to_have_count(0)
    tap("Legs")
    expect(moves.first).to_contain_text("4 sets")  # getting stronger puts an extra set on the big lifts
    expect(moves.first).to_contain_text("105 lb × 6")
    expect(page.locator(".screen-body")).not_to_contain_text("Chest Press")
    assert page.locator(".screen-body").evaluate("el => el.scrollWidth <= el.clientWidth")
    page.wait_for_timeout(300)
    page.screenshot(path=SHOTS / f"workout-builder-{width}.png")
    page.get_by_label("Time today").select_option("10")
    expect(moves).to_have_count(3)
    expect(moves.first).to_contain_text("1 set")
    moves.first.get_by_role("button", name="Swap Leg Press (Machine)").click()
    sheet = page.get_by_role("dialog", name="Swap exercise")
    expect(sheet).not_to_contain_text("Chest Press")
    page.wait_for_timeout(300)
    page.screenshot(path=SHOTS / f"swap-{width}.png")
    sheet.get_by_role("button", name="Goblet Squat (Dumbbell)").click()
    expect(moves.first).to_contain_text("Goblet Squat")
    tap("Shuffle")
    page.get_by_label("Time today").select_option("45")
    expect(moves).not_to_have_count(3)
    tap("Edit")
    tap("Continue")
    tap("Continue")
    tap("Cut")
    tap("See my workout")
    # Cut allows at most two sets per move.
    expect(page.locator(".screen-body")).not_to_contain_text("3 sets")
    expect(page.locator(".screen-body")).not_to_contain_text("Ready to go up")
    tap("Start workout"); page.locator(".warm-first").get_by_role("button", name="Skip").click()
    field = page.get_by_label("Set 1 weight", exact=True).first
    field.press_sequentially("21.25")
    expect(field).to_have_value("21.25")
    expect(page.locator(".lift-target").first).to_be_visible()
    print("Passed", width)


with sync_playwright() as p:
    SHOTS.mkdir(exist_ok=True)
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    for width in (390, 320, 1100):
        page = browser.new_page(viewport={"width": width, "height": 844})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        run(page, width)
        assert not errors, errors
        page.close()
    browser.close()
