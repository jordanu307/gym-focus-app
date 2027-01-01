import asyncio, json, base64, time, re
from urllib.parse import urlparse, parse_qs, unquote
from playwright.async_api import async_playwright
from browser_settings import CHROME_PATH, SHOTS, DEV_URL

ME = "aaaaaaaa-0000-4000-8000-000000000001"
MAYA = "bbbbbbbb-0000-4000-8000-000000000002"
THEO = "cccccccc-0000-4000-8000-000000000003"
SAM = "dddddddd-0000-4000-8000-000000000004"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
TOKEN = b64({"alg":"HS256","typ":"JWT"}) + "." + b64({"sub":ME,"aud":"authenticated","role":"authenticated","exp":int(time.time())+3600}) + ".sig"
USER = {"id":ME,"aud":"authenticated","role":"authenticated","email":"me@example.com","app_metadata":{"provider":"google"},"user_metadata":{},"created_at":"2026-12-14T00:00:00Z"}
now = int(time.time()*1000)
P = {ME: {"id":ME,"username":"jordan.u","name":"Jordan","avatar":None},
     MAYA: {"id":MAYA,"username":"maya.squats","name":"Maya","avatar":None},
     THEO: {"id":THEO,"username":"theo_lifts","name":"Theo","avatar":None},
     SAM: {"id":SAM,"username":"sam.k","name":"Sam","avatar":None}}
links = [{"requester":MAYA,"addressee":ME,"status":"accepted"},{"requester":THEO,"addressee":ME,"status":"pending"}]
def wk(uid, wid, title, daysago, w, reps):
    t = now - daysago*86400000
    data = {"id":wid,"title":title,"startedAt":t-3600000,"endedAt":t,"unit":"lb","plannedSets":3,
            "exercises":[{"key":"k","exId":"squat-bb","restSec":180,"sets":[{"key":f"s{i}","type":"normal","weight":w,"reps":reps,"done":True,"doneAt":t-3000000+i*200000} for i in range(3)]}]}
    return {"user_id":uid,"id":wid,"title":title,"started_at":time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime((t-3600000)/1000)),"ended_at":None,"grade":88,"volume":w*reps*3,"visibility":"friends","data":data,"video_key":None,"video_expires_at":None}
W = [wk(MAYA,"m1","Leg day",0,185,5), wk(MAYA,"m2","Squat PR",2,195,3)]
calls = []
responses = []
blocks = []
reports = []

async def handle(route):
    req = route.request; u = urlparse(req.url); path = u.path; q = {k:v[0] for k,v in parse_qs(u.query).items()}
    single = "vnd.pgrst.object" in (req.headers.get("accept") or "")
    calls.append(f"{req.method} {path}?{unquote(u.query)[:90]}")
    async def J(body, status=200):
        if single and isinstance(body, list): body = body[0] if body else None
        await route.fulfill(status=status, content_type="application/json", body=json.dumps(body))
    if path == "/auth/v1/token": return await J({"access_token":TOKEN,"token_type":"bearer","expires_in":3600,"expires_at":int(time.time())+3600,"refresh_token":"r1","user":USER})
    if path == "/auth/v1/user": return await J(USER)
    if path == "/rest/v1/profiles":
        if req.method == "GET":
            pid = q.get("id","").replace("eq.","")
            return await J([P[pid]] if pid in P else [])
        if req.method == "PATCH": return await J(P[ME])
    if path == "/rest/v1/rpc/find_people":
        term = req.post_data_json["q"]; assert len(term) >= 3
        return await J([p for i,p in P.items() if i != ME and p["username"].startswith(term) and i not in blocks])
    if path == "/rest/v1/blocks":
        if req.method == "GET": return await J([{"blocked":i,"person":P[i]} for i in blocks])
        if req.method == "POST":
            who = req.post_data_json["blocked"]; blocks.append(who)
            links[:] = [l for l in links if who not in (l["requester"],l["addressee"])]
            return await route.fulfill(status=201, body="")
        if req.method == "DELETE": blocks.remove(q["blocked"][3:]); return await route.fulfill(status=204, body="")
    if path == "/rest/v1/reports":
        assert req.method == "POST"; reports.append(req.post_data_json); return await route.fulfill(status=201, body="")
    if path == "/rest/v1/friendships":
        if req.method == "GET":
            out = [dict(l, created_at="2026-12-14T00:00:00Z", **{"from":P[l["requester"]],"to":P[l["addressee"]]}) for l in links if ME in (l["requester"], l["addressee"])]
            return await J(out)
        if req.method == "POST":
            row = json.loads(req.post_data); row = row[0] if isinstance(row, list) else row
            links.append({"requester":row["requester"],"addressee":row["addressee"],"status":"pending"}); return await route.fulfill(status=201, body="")
        if req.method == "PATCH":
            rq = q.get("requester","").replace("eq.","")
            for l in links:
                if l["requester"] == rq and l["addressee"] == ME: l["status"] = "accepted"
            return await route.fulfill(status=204, body="")
        if req.method == "DELETE":
            ids = re.findall(r"[0-9a-f-]{36}", q.get("or",""))
            other = [i for i in ids if i != ME][0]
            links[:] = [l for l in links if not (ME in (l["requester"],l["addressee"]) and other in (l["requester"],l["addressee"]))]
            return await route.fulfill(status=204, body="")
    if path == "/rest/v1/comment_hearts":
        if req.method == "POST":
            assert req.post_data_json == {"comment_id":responses[-1]["id"]}
            responses[-1]["comment_hearts"] = [{"author_id":ME}]
            return await J({}, 201)
        if req.method == "DELETE":
            assert q["author_id"] == "eq." + ME
            responses[-1]["comment_hearts"] = []
            return await J({})
    if path == "/rest/v1/workout_responses":
        if req.method == "POST":
            body = req.post_data_json
            assert body["owner_id"] == MAYA and body["workout_id"] == "m1"
            row = {**body, "author_id":ME, "id":str(len(responses)+1)}
            responses.append(row)
            return await J(row, 201)
        if req.method == "DELETE":
            row = next(x for x in responses if x["id"] == q["id"][3:])
            responses.remove(row)
            return await J(row)
        return await J([x for x in responses if x["workout_id"] == q["workout_id"][3:]])
    if path == "/rest/v1/workouts":
        if req.method == "GET":
            uid = q.get("user_id","")
            friends = {l["requester"] if l["addressee"]==ME else l["addressee"] for l in links if l["status"]=="accepted"}
            if uid == f"eq.{ME}": return await J([])
            if uid.startswith("in."):
                ids = re.findall(r"[0-9a-f-]{36}", uid); return await J([r for r in W if r["user_id"] in ids and r["user_id"] in friends])
            if uid.startswith("eq."):
                who = uid[3:]; rows = [r for r in W if r["user_id"] == who and who in friends]
                if "id" in q: rows = [r for r in rows if r["id"] == q["id"][3:]]
                return await J(rows)
        return await route.fulfill(status=201 if req.method=="POST" else 204, body="")
    return await J({"message":"not mocked "+path}, 404)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME_PATH)
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2)
        await ctx.route("https://lznnwetlyyshqgngfgef.supabase.co/**", handle)
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(DEV_URL)
        await pg.evaluate("s => localStorage.setItem('spotter.v4', s)", json.dumps({"profile":{"name":"Jordan","username":"jordan.u","unit":"lb","weekGoal":3},"workouts":[],"routines":[],"customExercises":[],"active":None}))
        await pg.reload(); await pg.wait_for_selector(".logo", timeout=30000)
        await pg.evaluate("window.__spotterSupabase.auth.signInWithPassword({email:'me@example.com', password:'x'})")
        await pg.click(".screen.coach button[aria-label='Back']")  # not now
        await pg.wait_for_timeout(3500)
        feed = await pg.locator(".feed").inner_text()
        print("1. Maya's workouts in the feed:", "Maya" in feed and "Leg day" in feed and "Squat PR" in feed)
        await pg.locator(".board-tile").click(); await pg.wait_for_timeout(500)
        print("2. Maya on the leaderboard:", "Maya" in await pg.locator(".board").inner_text())
        await pg.locator(".board").get_by_role("button", name="Back").click(); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SHOTS / "f1-feed.png")
        post = pg.locator("article.post").first
        await post.get_by_role("button", name="Props", exact=True).click()
        await post.get_by_role("button", name="1 Prop", exact=True).wait_for()
        await post.get_by_role("button", name="Comments", exact=True).click()
        await pg.get_by_label("Write a comment").fill("Great work!")
        await pg.get_by_role("button", name="Post", exact=True).click()
        await pg.get_by_text("Great work!", exact=True).wait_for()
        assert len(responses) == 2
        await pg.get_by_role("button",name="Reply",exact=True).click()
        await pg.get_by_label("Write a comment").fill("Nice squat!")
        await pg.get_by_role("button",name="Post",exact=True).click()
        await pg.get_by_text("Nice squat!",exact=True).wait_for()
        assert responses[2]["parent_id"] == responses[1]["id"]
        await pg.locator(".comment-heart").last.click()
        await pg.locator(".comment-heart[aria-pressed=true]").wait_for()
        assert responses[2]["comment_hearts"] == [{"author_id":ME}]
        await pg.locator(".comment-heart").last.click()
        await pg.locator(".comment-heart[aria-pressed=true]").wait_for(state="detached")
        assert not responses[2]["comment_hearts"]
        await pg.get_by_role("button", name="Delete", exact=True).last.click()
        await pg.get_by_text("Nice squat!",exact=True).wait_for(state="detached")
        await pg.get_by_role("button", name="Delete", exact=True).click()
        await pg.get_by_text("No comments yet.").wait_for()
        await pg.get_by_role("button", name="Close", exact=True).click()
        await post.get_by_role("button", name="1 Prop", exact=True).click()
        await post.get_by_role("button", name="Props", exact=True).wait_for()
        assert responses == []
        print("Props and comments passed")
        # "Try this workout": one tap saves it without her weights, the next starts it.
        await post.get_by_role("button", name="Try this workout").click(); await post.get_by_text("In your routines").wait_for(); await pg.wait_for_timeout(300)
        await post.screenshot(path=SHOTS / "f1-try.png")
        mine = json.loads(await pg.evaluate("localStorage.getItem('spotter.v4')"))["routines"]
        assert [(r["name"], [(e["exId"], e["sets"]) for e in r["exercises"]]) for r in mine] == [("Leg day", [("squat-bb", [{"type": "normal"}] * 3)])], mine
        assert await pg.get_by_text("In your routines").count() == 2, "Squat PR is the same exercise, so it counts as saved too"
        await post.locator(".post-main").click(); await pg.locator(".workout-page").get_by_text("In your routines").wait_for(); await pg.wait_for_timeout(400)
        await pg.screenshot(path=SHOTS / "f1-try-page.png")
        await pg.locator(".workout-page").get_by_role("button", name="Start now").click(); await pg.wait_for_timeout(900)
        live = json.loads(await pg.evaluate("localStorage.getItem('spotter.v4')"))["active"]
        assert live["title"] == "Leg day" and live["exercises"][0]["exId"] == "squat-bb" and all(not s["weight"] and not s["done"] for s in live["exercises"][0]["sets"]), live
        await pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('spotter.v4')); localStorage.setItem('spotter.v4', JSON.stringify({ ...s, active: null, routines: [] })); }")
        await pg.reload(); await pg.wait_for_selector(".logo"); await pg.wait_for_timeout(2500)
        print("Try this workout passed")
        await pg.get_by_role("button", name="Profile", exact=True).click(); await pg.wait_for_timeout(600)
        print("3. request banner on Profile:", await pg.locator(".request-banner").count() == 1, "| button:", await pg.locator(".two-btns .btn.accent").inner_text())
        await pg.click(".request-banner"); await pg.wait_for_timeout(1200)
        txt = await pg.locator(".screen").inner_text()
        print("4. Friends screen lists Theo's request and Maya:", "Theo" in txt and "Maya" in txt)
        await pg.screenshot(path=SHOTS / "f2-friends.png")
        await pg.click(".screen >> text=Accept"); await pg.wait_for_timeout(1500)
        print("5. accepted Theo:", any(l["requester"]==THEO and l["status"]=="accepted" for l in links), "| friends now:", "(2)" in await pg.locator(".screen").inner_text())
        await pg.fill(".search-box input", "sa"); await pg.wait_for_timeout(900)
        assert not any("find_people" in c for c in calls), "two letters is too few to search"
        await pg.fill(".search-box input", "@Sam"); await pg.wait_for_timeout(1500)
        res = await pg.locator(".screen").inner_text()
        print("6. search finds Sam:", "sam.k" in res)
        await pg.click(".screen .person-row:has-text('sam.k') >> text=Add friend"); await pg.wait_for_timeout(1500)
        print("7. request sent to Sam:", any(l["addressee"]==SAM for l in links), "| shows Requested:", "Requested" in await pg.locator(".screen").inner_text())
        await pg.screenshot(path=SHOTS / "f3-search.png")
        await pg.fill(".search-box input", ""); await pg.wait_for_timeout(500)
        await pg.click(".screen .person-row:has-text('maya.squats') .person-main"); await pg.wait_for_timeout(1500)
        ptxt = await pg.locator(".screen >> nth=-1").inner_text()
        print("8. Maya's profile shows her workouts:", "Leg day" in ptxt and "Squat PR" in ptxt)
        await pg.screenshot(path=SHOTS / "f4-person.png")
        await pg.click(".screen >> nth=-1 >> text=Squat PR"); await pg.wait_for_timeout(1500)
        dtxt = await pg.locator(".screen >> nth=-1").inner_text()
        assert "195" in await pg.locator(".workout-log").inner_text()
        print("9. Maya's workout opens read-only:", "Maya" in dtxt and "Workout score" in dtxt and "Next time" not in dtxt, "| no options menu:", await pg.locator(".screen >> nth=-1 >> button[aria-label='Workout options']").count() == 0)
        await pg.screenshot(path=SHOTS / "f5-workout.png")
        await pg.click(".screen >> nth=-1 >> button[aria-label='Back']"); await pg.wait_for_timeout(400)
        # Report Theo and block him in the same step, then find him in Settings and unblock him.
        await pg.click(".screen >> nth=-1 >> button[aria-label='Back']"); await pg.wait_for_timeout(300)
        await pg.click(".screen .person-row:has-text('theo_lifts') .person-main"); await pg.wait_for_timeout(700)
        await pg.get_by_role("button", name="Options for Theo").click(); await pg.get_by_role("button", name="Report", exact=True).click()
        assert await pg.get_by_role("button", name="Send report").is_disabled()
        await pg.get_by_role("button", name="Spam").click(); await pg.get_by_label("Anything else").fill("Sends me ads"); await pg.get_by_role("switch", name="Block them too").click()
        await pg.wait_for_timeout(300); await pg.screenshot(path=SHOTS / "f6-report.png")
        await pg.get_by_role("button", name="Send report").click(); await pg.get_by_text("Report sent").wait_for(); await pg.wait_for_timeout(300); await pg.screenshot(path=SHOTS / "f7-sent.png")
        assert reports == [{"person":THEO,"response_id":None,"reason":"spam","details":"Sends me ads"}] and blocks == [THEO], (reports, blocks)
        await pg.get_by_role("button", name="Done", exact=True).click(); await pg.wait_for_timeout(1200)
        assert "theo_lifts" not in await pg.locator(".screen").inner_text(); print("Report and block passed")
        await pg.click(".screen .person-row:has-text('maya.squats') .person-main"); await pg.wait_for_timeout(700)
        await pg.click(".screen >> nth=-1 >> text=Remove friend"); await pg.locator(".ask").get_by_role("button", name="Remove", exact=True).click(); await pg.wait_for_timeout(1500)
        print("10. removed Maya:", not any(MAYA in (l["requester"],l["addressee"]) for l in links))
        await pg.locator(".screen >> nth=-1").get_by_role("button", name="Back").click(); await pg.wait_for_timeout(300)
        if await pg.locator(".screen").count(): await pg.locator(".screen >> nth=-1").get_by_role("button", name="Back").click(); await pg.wait_for_timeout(300)
        await pg.click("button[aria-label='Settings']"); await pg.get_by_role("button", name="Blocked people").click(); await pg.get_by_text("@theo_lifts").wait_for()
        await pg.wait_for_timeout(300); await pg.screenshot(path=SHOTS / "f8-blocked.png")
        await pg.get_by_role("button", name="Unblock").click(); await pg.get_by_text("Nobody", exact=True).wait_for(); assert blocks == []
        print("Unblock passed"); print("errors:", errs); assert not errs
        await b.close()
asyncio.run(main())
