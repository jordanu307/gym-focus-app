# The website about Spotter (about.html): fits every width, talks to nobody else, and everything on it that looks like it
# works does. Needs "npm run build" and "npx vite preview --port 4173".
import os
from playwright.sync_api import sync_playwright, expect
from browser_settings import CHROME_PATH, PREVIEW_URL, SHOTS

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH, args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    for width, height, theme in ((1280, 860, "light"), (820, 1100, "dark"), (390, 844, "dark"), (320, 640, "light")):
        page = browser.new_page(viewport={"width": width, "height": height}, color_scheme=theme); problems, outside = [], set()
        page.on("pageerror", lambda e: problems.append(str(e))); page.on("console", lambda m: m.type == "error" and problems.append(m.text))
        page.on("response", lambda r: r.status >= 400 and problems.append(r.url)); page.on("request", lambda r: r.url.startswith("http") and not r.url.startswith(PREVIEW_URL) and outside.add(r.url))
        page.goto(PREVIEW_URL + "about.html"); expect(page.locator("h1")).to_be_visible()
        shot = lambda name: page.screenshot(path=SHOTS / f"site-{width}-{name}.png")
        # Log a set, rest, get counted in, go again.
        phone = page.locator(".live"); phone.scroll_into_view_if_needed(); expect(phone.locator("canvas")).to_be_visible(); page.wait_for_timeout(1500)
        phone.get_by_role("button", name="Log Squat, set 2").click(); expect(phone.get_by_text("Set 2 done")).to_be_visible(); expect(phone.get_by_text("Rest", exact=True)).to_be_visible(); page.wait_for_timeout(1500); shot("rest")
        expect(phone.get_by_text("Get ready")).to_be_visible(timeout=9000); shot("ready"); expect(phone.get_by_text("Go", exact=True)).to_be_visible(timeout=9000)
        phone.get_by_role("button", name="Log Squat, set 3").click(); phone.get_by_role("button", name="Skip").click(); expect(phone.get_by_role("button", name="Log Bicep Curl, set 1")).to_be_visible()
        # Dim it all the way.
        slider = page.get_by_label("Drag to dim"); slider.scroll_into_view_if_needed(); slider.fill("0"); page.wait_for_timeout(200)
        assert page.evaluate("getComputedStyle(document.querySelector('.dim-band img')).opacity") == "0"; shot("dim")
        # Muscles.
        page.locator('.body-pick [data-muscle]').first.scroll_into_view_if_needed(); before = page.locator(".muscles h3").inner_text()
        page.get_by_role("button", name="Glutes", exact=True).click(); expect(page.locator(".muscles h3")).to_contain_text("glutes"); assert before != page.locator(".muscles h3").inner_text()
        assert page.locator(".muscles li").count() == 6; page.wait_for_timeout(400); shot("muscles")
        # The real app.
        if width > 860:
            page.get_by_role("button", name="Start the demo").click(); app = page.frame_locator("iframe"); expect(app.locator(".logo").first).to_be_visible(timeout=20000); page.wait_for_timeout(2500); shot("app")
        else: assert page.get_by_role("link", name="Open the demo").get_attribute("href") == "./?demo"
        page.locator("summary").first.click(); expect(page.get_by_text("No ads, nothing to buy")).to_be_visible()
        for link in page.locator("a[href^='./']").all(): assert page.request.get(PREVIEW_URL + link.get_attribute("href")[2:]).ok
        for y in range(0, page.evaluate("document.documentElement.scrollHeight"), height): page.evaluate(f"scrollTo(0,{y})"); page.wait_for_timeout(80)
        for i in range(5): page.locator(".strip li").nth(i).scroll_into_view_if_needed(); page.wait_for_timeout(150)
        page.wait_for_timeout(500); assert page.evaluate("[...document.images].filter((i) => i.offsetParent).every((i) => i.naturalWidth > 0)"), "a picture is missing"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "wider than the screen"
        # "How it works" opens by itself, even for someone who has never used Spotter, and Back returns here.
        page.get_by_role("link", name="How it works").click(); expect(page.get_by_role("heading", name="Workout score")).to_be_visible(); expect(page.locator(".welcome")).to_have_count(0)
        assert page.evaluate("document.querySelector('.screen').getBoundingClientRect().left") < 1 and page.evaluate("document.documentElement.scrollWidth <= innerWidth && document.querySelector('.screen-body').scrollWidth <= innerWidth")
        page.wait_for_timeout(300); shot("how"); page.get_by_role("button", name="Back").click(); expect(page.locator("h1")).to_be_visible(); assert page.url.endswith("about.html"), page.url
        assert not problems and not outside, (problems, outside); page.evaluate("scrollTo(0,0)"); page.wait_for_timeout(300); page.screenshot(path=SHOTS / f"site-{width}-full.png", full_page=True); page.close(); print(width, theme, "ok")
    browser.close(); print("Website passed")
