"""Run against npm run dev. Exercise the local WebGL preview in a fresh profile."""
from playwright.sync_api import sync_playwright, expect
from browser_settings import DEV_URL, CHROME_PATH, SHOTS

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_page(viewport={"width":390,"height":844}, reduced_motion="reduce")
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(DEV_URL + "dev/form/")
    choices = page.locator("#lifts button")
    expect(choices).to_have_count(5)
    slider = page.locator("#progress")
    play = page.locator("#play")
    expect(play).to_have_attribute("aria-label", "Play")
    SHOTS.mkdir(exist_ok=True)
    for model in ["male", "female"]:
        page.locator("#" + model).click()
        for index, name in enumerate(["Bench press", "Back squat", "Biceps curl", "Hip thrust", "Lat pulldown"]):
            choices.nth(index).click()
            expect(page.locator("h2")).to_have_text(name)
            expect(choices.nth(index)).to_have_attribute("aria-current", "true")
            slider.press("Home")
            expect(slider).to_have_value("0")
            start = page.locator("canvas").screenshot()
            slider.press("PageUp")
            expect(slider).not_to_have_value("0")
            page.locator("#side").click()
            expect(page.locator("#side")).to_have_text("3D view")
            page.locator("#plus").click()
            page.locator("canvas").press("ArrowRight")
            page.locator("#reset").click()
            expect(page.locator("#side")).to_have_text("Side view")
            play.click()
            expect(play).to_have_attribute("aria-label", "Pause")
            page.wait_for_function("document.querySelector('#progress').valueAsNumber > 200")
            play.click()
            assert page.locator("canvas").screenshot() != start
            expect(play).to_have_attribute("aria-label","Play")
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        print(model, "passed", flush=True)
    for width in [320, 476, 1100]:
        page.set_viewport_size({"width":width,"height":750})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.screenshot(path=SHOTS / f"studio-{width}.png")
    page.locator("#speed").click()
    expect(page.locator("#speed")).to_have_attribute("aria-pressed","true")
    selector = page.locator("#library")
    expect(selector.locator("option")).to_have_count(797)
    selector.select_option("chin-up")
    expect(page.locator("#name")).to_have_text("Chin-Up")
    assert "exercise=chin-up" in page.url
    page.reload()
    expect(page.locator("#name")).to_have_text("Chin-Up")
    choices.first.click()
    assert "exercise=" not in page.url
    assert not errors, errors
    browser.close()
