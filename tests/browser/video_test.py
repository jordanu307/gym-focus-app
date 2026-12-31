import asyncio, json
from playwright.async_api import async_playwright
from browser_settings import CHROME_PATH, SHOTS, PREVIEW_URL, SEEN_WELCOME
IDB_KEYS = """new Promise(res=>{const r=indexedDB.open('spotter-timelapse');r.onsuccess=()=>{const db=r.result;const q=db.transaction('chunks').objectStore('chunks').getAllKeys();q.onsuccess=()=>res(q.result.map(String))}})"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME_PATH,
            args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, permissions=["camera"])
        pg = await ctx.new_page(); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type in ("warning","error","info","log") and errs.append(m.text))
        await pg.add_init_script(SEEN_WELCOME)
        await pg.goto(PREVIEW_URL); await pg.wait_for_selector(".logo", timeout=30000)
        await pg.click(".tab >> nth=1"); await pg.click("text=Empty workout"); await pg.wait_for_timeout(600)
        cam = await pg.inner_text(".cam-row")
        print("camera panel text before filming:", cam.replace("\n"," | "))
        await pg.click(".active-body >> text=Add exercise"); await pg.wait_for_timeout(700)
        await pg.click(".ex-row >> nth=0"); await pg.click("text=/Add 1 exercise/"); await pg.wait_for_timeout(500)
        await pg.get_by_role("button", name="Film a timelapse").click()
        await pg.click("button[aria-label='Start filming']"); await pg.wait_for_timeout(1500)
        await pg.get_by_role("button", name="Full workout").first.click()
        await pg.fill(".ex-card input >> nth=0", "100"); await pg.fill(".ex-card input >> nth=1", "8")
        await pg.click("button[aria-label='Complete set 1'] >> nth=0")
        await pg.wait_for_timeout(16000)
        if await pg.locator(".dim").count(): await pg.click(".dim"); await pg.wait_for_timeout(300)
        await pg.click(".active-top >> text=Finish"); await pg.wait_for_timeout(700)
        print("finish sheet:", (await pg.inner_text(".sheet .facts")).replace("\n"," | "))
        await pg.click("text=Save workout")
        await pg.get_by_role("button", name="Skip", exact=True).click(); await pg.wait_for_timeout(900)
        print("hidden?", await pg.evaluate("document.hidden"), "recorder?", await pg.evaluate("['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm'].map(t=>MediaRecorder.isTypeSupported(t))"))
        st = json.loads(await pg.evaluate("localStorage.getItem('spotter.v4')"))
        print("right after saving:", st["workouts"][0]["timelapse"])
        for i in range(20):
            await pg.wait_for_timeout(1500)
            t = json.loads(await pg.evaluate("localStorage.getItem('spotter.v4')"))["workouts"][0]["timelapse"]
            if t.get("video"): break
        print("after making the video:", t)
        keys = await pg.evaluate(IDB_KEYS)
        print("stored on the phone:", keys)
        await pg.wait_for_timeout(1500)
        assert not await pg.locator(".player input").count(), "The timelapse should loop with no bar"
        v = await pg.evaluate("(()=>{const v=document.querySelector('.player video');return v?{dur:v.duration,t:v.currentTime,paused:v.paused,w:v.videoWidth,h:v.videoHeight}:null})()")
        print("workout screen video:", v)
        await pg.screenshot(path=SHOTS / "v1-detail.png")
        await pg.click(".screen button[aria-label='Back']"); await pg.wait_for_timeout(500)
        await pg.click(".tab >> nth=0"); await pg.locator(".cover.auto").first.scroll_into_view_if_needed(); await pg.wait_for_timeout(2500)
        fv = await pg.evaluate("(()=>{const v=document.querySelector('.cover.auto video');return v?{t:v.currentTime,paused:v.paused}:null})()")
        print("feed video autoplay:", fv)
        assert not await pg.locator(".cover.auto .glass-badge, .cover.auto .auto-bar").count(), "Feed videos should show only the video"
        await pg.screenshot(path=SHOTS / "v2-feed.png")
        await pg.get_by_role("button", name="Profile", exact=True).click(); await pg.click("button[aria-label='Settings']"); await pg.wait_for_timeout(700)
        txt = (await pg.inner_text(".screen")).lower()
        print("settings mentions photos/pace:", [w for w in ["photo a second","timelapse pace","photos a second","720 photos","shrink"] if w in txt])
        print("errors:", errs)
        await b.close()
asyncio.run(main())
