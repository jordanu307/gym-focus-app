import asyncio, json, base64, time, re
from urllib.parse import urlparse, parse_qs, unquote
from playwright.async_api import async_playwright
from browser_settings import CHROME_PATH, SHOTS, DEV_URL, TEST_DIR

ME = "aaaaaaaa-0000-4000-8000-000000000001"
MAYA = "bbbbbbbb-0000-4000-8000-000000000002"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
TOKEN = b64({"alg":"HS256","typ":"JWT"}) + "." + b64({"sub":ME,"aud":"authenticated","role":"authenticated","exp":int(time.time())+3600}) + ".sig"
USER = {"id":ME,"aud":"authenticated","role":"authenticated","email":"me@example.com","app_metadata":{"provider":"google"},"user_metadata":{},"created_at":"2026-12-14T00:00:00Z"}
now = int(time.time()*1000)
P = {ME: {"id":ME,"username":"jordan.u","name":"Jordan","avatar":None}, MAYA: {"id":MAYA,"username":"maya.squats","name":"Maya","avatar":None}}
links = [{"requester":MAYA,"addressee":ME,"status":"accepted"}]
iso = lambda ms: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(ms/1000))
maya_w = {"user_id":MAYA,"id":"m1","title":"Leg day","started_at":iso(now-7200000),"ended_at":None,"grade":90,"volume":2775,"visibility":"friends",
  "data":{"id":"m1","title":"Leg day","startedAt":now-7200000,"endedAt":now-3600000,"unit":"lb","exercises":[{"key":"k","exId":"squat-bb","restSec":180,"sets":[{"key":"s","type":"normal","weight":185,"reps":5,"done":True}]}]},
  "video_key":f"{MAYA}/m1.mp4","video_expires_at":iso(now+5*86400000)}
mine = {}       # my workouts rows online
storage = {}    # path -> bytes length
log = []
MP4 = (TEST_DIR / "maya-clip.mp4").read_bytes()

async def handle(route):
    req = route.request; u = urlparse(req.url); path = u.path; q = {k:v[0] for k,v in parse_qs(u.query).items()}
    single = "vnd.pgrst.object" in (req.headers.get("accept") or "")
    async def J(body, status=200):
        if single and isinstance(body, list): body = body[0] if body else None
        await route.fulfill(status=status, content_type="application/json", body=json.dumps(body))
    if path == "/auth/v1/token": return await J({"access_token":TOKEN,"token_type":"bearer","expires_in":3600,"expires_at":int(time.time())+3600,"refresh_token":"r1","user":USER})
    if path == "/auth/v1/user": return await J(USER)
    if path == "/rest/v1/profiles": return await J([P[q.get("id","eq.")[3:]]] if q.get("id","eq.")[3:] in P else [])
    if path == "/rest/v1/friendships": return await J([dict(l, created_at="2026-12-14T00:00:00Z", **{"from":P[l["requester"]],"to":P[l["addressee"]]}) for l in links])
    if path == "/rest/v1/workouts":
        uid = q.get("user_id","")
        if req.method == "GET":
            if uid == f"eq.{ME}":
                if "id" in q: return await J([{"id":q["id"][3:]}] if q["id"][3:] in mine else [])
                return await J([{"id":k,"data":v["data"]} for k,v in mine.items()])
            return await J([maya_w])
        if req.method == "POST":
            for r in json.loads(req.post_data): mine.setdefault(r["id"], {}).update(r)
            log.append("upsert workouts"); return await route.fulfill(status=201, body="")
        if req.method == "PATCH":
            wid = q.get("id","eq.")[3:]; body = json.loads(req.post_data)
            if wid in mine: mine[wid].update(body); log.append(f"patch {wid} video_key={body.get('video_key')}"); return await J([{"id":wid}])
            return await J([])
        if req.method == "DELETE": return await route.fulfill(status=204, body="")
    if path.startswith("/storage/v1/object/sign/clips/") and req.method == "POST":
        p = unquote(path[len("/storage/v1/object/sign/clips/"):]); log.append(f"sign {p}")
        return await J({"signedURL": f"/object/sign/clips/{p}?token=t"})
    if path.startswith("/storage/v1/object/list/clips"):
        body = json.loads(req.post_data or "{}"); pre = body.get("prefix","")
        return await J([{"name":k.split("/",1)[1],"created_at":iso(now),"id":k} for k in storage if k.startswith(pre+"/")])
    if path.startswith("/storage/v1/object/clips/") and req.method in ("POST","PUT"):
        p = unquote(path[len("/storage/v1/object/clips/"):]); storage[p] = len(req.post_data_buffer or b""); log.append(f"upload {p} {storage[p]} bytes")
        return await J({"Key": f"clips/{p}", "Id": "x"})
    if path == "/storage/v1/object/clips" and req.method == "DELETE":
        for p in json.loads(req.post_data).get("prefixes", []): storage.pop(p, None); log.append(f"remove {p}")
        return await J([])
    if path.startswith("/storage/v1/object/sign/") or path.startswith("/storage/v1/object/"):
        return await route.fulfill(status=200, content_type="video/mp4", body=MP4)
    return await J({"message":"not mocked "+path}, 404)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME_PATH, args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--autoplay-policy=no-user-gesture-required"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, permissions=["camera"])
        await ctx.route("https://lznnwetlyyshqgngfgef.supabase.co/**", handle)
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type in ("warning","error") and "Spotter" in m.text and errs.append(m.text))
        pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(DEV_URL)
        await pg.evaluate("s => localStorage.setItem('spotter.v4', s)", json.dumps({"profile":{"name":"Jordan","username":"jordan.u","unit":"lb","weekGoal":3},"workouts":[],"routines":[],"customExercises":[],"active":None}))
        await pg.reload(); await pg.wait_for_selector(".logo", timeout=30000)
        await pg.evaluate("window.__spotterSupabase.auth.signInWithPassword({email:'me@example.com', password:'x'})")
        await pg.click(".screen.coach button[aria-label='Back']")  # not now
        await pg.wait_for_timeout(3000)
        # Part 2 first (feed is visible now): Maya's clip autoplays.
        await pg.evaluate("document.querySelector('.cover.clip')?.scrollIntoView({block:'center'})")
        await pg.wait_for_timeout(3000)
        v = await pg.evaluate("(()=>{const v=document.querySelector('.cover.clip video');return v?{src:v.src.includes('/object/sign/clips/'),t:v.currentTime,paused:v.paused}:null})()")
        print("B1. Maya's clip in the feed plays:", bool(v and v["src"] and not v["paused"] and v["t"] > 0), v)
        await pg.screenshot(path=SHOTS / "c1-feed-clip.png")
        # Part 1: film and save a workout of my own.
        await pg.evaluate("window.scrollTo(0,0)")
        await pg.click(".tab >> nth=1"); await pg.click("text=Empty workout"); await pg.wait_for_timeout(600)
        await pg.click(".active-body >> text=Add exercise"); await pg.wait_for_timeout(700)
        await pg.click(".ex-row >> nth=0"); await pg.click("text=/Add 1 exercise/"); await pg.wait_for_timeout(500)
        await pg.get_by_role("button", name="Film a timelapse").click()
        await pg.click("button[aria-label='Start filming']"); await pg.wait_for_timeout(1000)
        await pg.get_by_role("button", name="Full workout").first.click()
        await pg.fill(".ex-card input >> nth=0", "100"); await pg.fill(".ex-card input >> nth=1", "8")
        await pg.click("button[aria-label='Complete set 1'] >> nth=0")
        await pg.wait_for_timeout(9000)
        if await pg.locator(".dim").count(): await pg.click(".dim"); await pg.wait_for_timeout(300)
        await pg.click(".active-top >> text=Finish"); await pg.wait_for_timeout(700)
        print("A1. share switch on the finish screen, on by default:", await pg.locator(".share-row[aria-checked='true']").count() == 1)
        assert await pg.get_by_role("switch", name="Share the video too").get_attribute("aria-checked") == "false"; await pg.screenshot(path=SHOTS / "c2-finish.png")
        await pg.click("text=Save workout")
        await pg.get_by_role("button", name="Skip", exact=True).click()
        # Nobody asked to share the video, so it stays on the phone even though the workout is shared.
        for i in range(20):
            await pg.wait_for_timeout(1000); st = json.loads(await pg.evaluate("localStorage.getItem('spotter.v4')"))
            if (st["workouts"][0]["timelapse"] or {}).get("clip") == "ready" and st["workouts"][0]["id"] in mine: break
        await pg.wait_for_timeout(5000); assert not any(l.startswith("upload") for l in log), log; print("The video stays on the phone until you share it")
        await pg.click(".screen >> nth=-1 >> button[aria-label='Workout options']"); await pg.click("text=Share the video for 7 days")
        for i in range(25):
            await pg.wait_for_timeout(1000)
            if any(l.startswith("upload") for l in log) and any("video_key=" in l and "None" not in l for l in log): break
        st = json.loads(await pg.evaluate("localStorage.getItem('spotter.v4')")); w = st["workouts"][0]
        print("A2. clip uploaded:", [l for l in log if l.startswith("upload")])
        print("A3. workout row points to the clip:", mine.get(w["id"],{}).get("video_key"), "| until:", mine.get(w["id"],{}).get("video_expires_at"))
        print("A4. local state:", {k: w["timelapse"].get(k) for k in ("video","clip","clipPath")})
        txt = await pg.locator(".screen >> nth=-1").inner_text()
        print("A5. workout screen says friends can watch it:", "Friends can watch this timelapse until" in txt)
        # Make it private: the clip comes down.
        await pg.click(".screen >> nth=-1 >> button[aria-label='Workout options']"); await pg.wait_for_timeout(300)
        await pg.click("text=Make private (only me)")
        for i in range(15):
            await pg.wait_for_timeout(1000)
            if any(l.startswith("remove") for l in log): break
        await pg.wait_for_timeout(1500)
        st = json.loads(await pg.evaluate("localStorage.getItem('spotter.v4')")); w = st["workouts"][0]
        print("A6. made private -> clip removed:", [l for l in log if l.startswith("remove")], "| row video_key:", mine.get(w["id"],{}).get("video_key"), "| visibility online:", mine.get(w["id"],{}).get("visibility"), "| local clip:", w["timelapse"].get("clip"))
        assert any(l.startswith("remove") for l in log) and not mine[w["id"]].get("video_key")
        print("errors:", errs); assert not errs
        await b.close()
asyncio.run(main())
