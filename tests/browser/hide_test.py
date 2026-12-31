import asyncio, json
from playwright.async_api import async_playwright
from browser_settings import CHROME_PATH, SHOTS, PREVIEW_URL, SEEN_WELCOME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME_PATH,
            args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, permissions=["camera"])
        pg = await ctx.new_page(); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.add_init_script(SEEN_WELCOME)
        await pg.goto(PREVIEW_URL); await pg.wait_for_selector(".logo", timeout=30000)
        await pg.click(".tab >> nth=1"); await pg.click("text=Empty workout"); await pg.wait_for_timeout(800)
        await pg.screenshot(path=SHOTS / "h1-before.png")
        await pg.get_by_role("button", name="Film a timelapse").click()
        await pg.click("button[aria-label='Start filming']"); await pg.wait_for_timeout(2000)
        await pg.screenshot(path=SHOTS / "h1b-peek.png")
        assert await pg.evaluate("document.querySelector('.film-stage').getBoundingClientRect().height > 600"), "The camera should fill the screen while filming"
        await pg.wait_for_timeout(4000)
        await pg.screenshot(path=SHOTS / "h2-filming.png")
        body = await pg.inner_text("section.active")
        print("mentions photos while filming:", any(w in body.lower() for w in ["photo","filming"]))
        await pg.get_by_role("button", name="Full workout").first.click(); await pg.wait_for_timeout(400)
        v = await pg.evaluate("(()=>{const v=document.querySelector('video');const r=v.getBoundingClientRect();return {cls:v.closest('.film').className,w:r.width,h:r.height,op:getComputedStyle(v).opacity,t:v.currentTime}})()")
        print("video while the full workout is open:", v)
        assert "away" in v["cls"] and 0 < v["w"] <= 4 and v["t"] > 0
        await pg.click("button[aria-label='Minimize workout']"); await pg.wait_for_timeout(8000)
        t2 = await pg.evaluate("document.querySelector('video').currentTime")
        print("video still running while minimized:", t2 > v["t"]+5, round(t2,1))
        await pg.click(".mini-bar"); await pg.wait_for_timeout(600)
        await pg.wait_for_timeout(9000)
        n = await pg.evaluate("""new Promise(res=>{const r=indexedDB.open('spotter-timelapse');r.onsuccess=()=>{const db=r.result;let total=0,left=db.objectStoreNames.length;if(!left)res(0);for(const s of db.objectStoreNames){const q=db.transaction(s).objectStore(s).count();q.onsuccess=()=>{total+=q.result;if(--left===0)res(total)}}}})""")
        print("photo chunks stored on the device:", n)
        a = json.loads(await pg.evaluate("localStorage.getItem('spotter.v4')")).get("active",{})
        print("active timelapse:", a.get("timelapse"))
        await pg.click(".active-top >> text=Finish"); await pg.wait_for_timeout(700)
        await pg.screenshot(path=SHOTS / "h3-finish.png")
        print("errors:", errs)
        await b.close()
asyncio.run(main())
