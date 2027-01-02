# Your backup: routines and your plan are saved to your account and come back on another phone. Uses a pretend Supabase
# inside the test browser (nothing real is touched). Needs "npm run dev".
import asyncio, json, base64, time, re
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
from browser_settings import CHROME_PATH, SHOTS, DEV_URL

UID = "aaaaaaaa-0000-4000-8000-000000000001"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
TOKEN = b64({"alg":"HS256","typ":"JWT"}) + "." + b64({"sub":UID,"aud":"authenticated","role":"authenticated","email":"tester@example.com","exp":int(time.time())+3600}) + ".sig"
USER = {"id":UID,"aud":"authenticated","role":"authenticated","email":"tester@example.com","app_metadata":{"provider":"google"},"user_metadata":{"full_name":"Test Person"},"created_at":"2026-12-14T00:00:00Z"}

db = {"profile": {"id":UID,"username":"jo.lifts","name":"Jo","avatar":None}, "workouts": {}, "backup": None, "puts": 0}

async def handle(route):
    req = route.request; u = urlparse(req.url); path = u.path
    J = lambda body, status=200: route.fulfill(status=status, content_type="application/json", body=json.dumps(body))
    if path == "/auth/v1/token": return await J({"access_token":TOKEN,"token_type":"bearer","expires_in":3600,"expires_at":int(time.time())+3600,"refresh_token":"r1","user":USER})
    if path == "/auth/v1/user": return await J(USER)
    if path == "/auth/v1/logout": return await route.fulfill(status=204, body="")
    if path == "/rest/v1/profiles":
        if req.method == "PATCH":
            row = req.post_data_json
            if "badword" in (row.get("username") or ""): return await J({"code":"P0001","message":"rude_words","details":None,"hint":None}, 400)
            db["profile"].update({k:v for k,v in row.items() if k in ("username","name")})
        return await J(db["profile"])
    if path == "/rest/v1/backups":
        if req.method == "GET": return await J([db["backup"]] if db["backup"] else [])
        assert set(req.post_data_json) == {"data"}, req.post_data_json
        db["puts"] += 1; db["backup"] = {"data": req.post_data_json["data"], "updated_at": f"2026-12-31T00:00:{db['puts']:02d}Z"}
        return await J({"updated_at": db["backup"]["updated_at"]})
    if path == "/rest/v1/workouts" and req.method == "POST":
        for row in req.post_data_json: db["workouts"][row["id"]] = row
        return await route.fulfill(status=201, body="")
    if path == "/rest/v1/workouts" and req.method == "GET" and "data" in u.query: return await J([{"id": k, "data": r["data"]} for k, r in db["workouts"].items()])
    return await J([])

SPLIT = {"id":"upper","auto":True,"days":[{"name":"Upper body","muscles":["chest","back"]},{"name":"Lower body","muscles":["legs"]}]}
routine = lambda id, name, ex, **more: {"id":id,"name":name,"exercises":[{"exId":ex,"restSec":90,"sets":[{"type":"normal"},{"type":"normal"}]}], **more}

async def phone(b, state):
    ctx = await b.new_context(viewport={"width":390,"height":844}); await ctx.route("https://lznnwetlyyshqgngfgef.supabase.co/**", handle)
    pg = await ctx.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e)))
    await pg.goto(DEV_URL)
    if state: await pg.evaluate("s => localStorage.setItem('spotter.v4', s)", json.dumps(state))
    await pg.reload(); await pg.wait_for_function("window.__spotterSupabase"); return pg
async def sign_in(pg): await pg.evaluate("window.__spotterSupabase.auth.signInWithPassword({email:'tester@example.com', password:'x'})"); await pg.wait_for_timeout(3500)
saved = lambda pg: pg.evaluate("JSON.parse(localStorage.getItem('spotter.v4'))")
names = lambda s: [r["name"] for r in s["routines"]]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME_PATH)
        one = await phone(b, {"profile":{"name":"Jo","username":"jo.lifts","welcomed":True,"unit":"kg","weekGoal":4,"trainingPromptSeen":True,"birthday":"2005-05-05","metrics":{"units":"metric","weight":"71"},"split":SPLIT,"coach":{"goal":"muscle","experience":"advanced","equipment":"gym","pushups":10,"metrics":{"units":"metric","weight":"71","age":"21"}}},
            "routines":[routine("a1","Upper body","bench-db",fromSplit="bench-db"),routine("a2","My arm day","curl-db")],"customExercises":[{"id":"custom-abc123","name":"Towel row","muscle":"back","target":"Lats","secondary":[],"compound":False,"equipment":"Bodyweight","kind":"reps","custom":True}],"workouts":[],"active":None})
        await sign_in(one); assert db["backup"], "nothing was saved"
        text = json.dumps(db["backup"]["data"]); assert "My arm day" in text and "Towel row" in text and "advanced" in text and "71" not in text and "2005" not in text, text
        puts = db["puts"]; await one.wait_for_timeout(4000); assert db["puts"] == puts, "it kept saving with nothing new"; print("Routines and the plan are saved, body measurements aren't")
        # A brand new phone: sign in and it's all there.
        two = await phone(b, None); await sign_in(two); s = await saved(two)
        assert names(s) == ["Upper body", "My arm day"] and s["customExercises"][0]["name"] == "Towel row" and s["profile"]["unit"] == "kg" and s["profile"]["weekGoal"] == 4 and s["profile"]["coach"]["experience"] == "advanced", s
        await two.get_by_role("button", name="Workout", exact=True).last.click(); await two.get_by_role("heading", name="My arm day").wait_for(); print("A new phone gets everything back")
        # Delete one there, and it's gone on the first phone too. A check-in or a photo doesn't use the internet.
        await two.get_by_role("button", name="Options for My arm day").click(); await two.get_by_role("button", name="Delete routine").click(); await two.get_by_role("button", name="Delete", exact=True).click(); await two.wait_for_timeout(4500)
        assert "My arm day" not in json.dumps(db["backup"]["data"])
        await one.evaluate("dispatchEvent(new Event('online'))"); await one.wait_for_timeout(2500); assert names(await saved(one)) == ["Upper body"], names(await saved(one)); print("Changes travel between phones")
        # Both changed without the internet: nothing is lost.
        db["backup"] = {"data": {**db["backup"]["data"], "routines": db["backup"]["data"]["routines"] + [routine("t9","From phone two","squat-bb")]}, "updated_at":"2026-12-31T09:00:00Z"}
        st = await saved(one); st["routines"].append(routine("t8","From phone one","deadlift")); await one.goto(DEV_URL + "privacy.html")  # with the app closed, so it can't save over this
        await one.evaluate("s => localStorage.setItem('spotter.v4', s)", json.dumps(st)); await one.goto(DEV_URL); await one.wait_for_timeout(4500)
        assert set(names(await saved(one))) == {"Upper body","From phone one","From phone two"} and "From phone one" in json.dumps(db["backup"]["data"]), names(await saved(one)); print("Two phones changed at once: both kept")
        # A workout edited on one phone: the other phone takes the edit, and never puts the old version back.
        at = int(time.time() * 1000) - 86400000; logged = lambda: {"id":"w1","title":"Push day","startedAt":at,"endedAt":at+2400000,"unit":"lb","notes":"","plannedSets":1,"visibility":"friends","timelapse":None,"exercises":[{"key":"e1","exId":"bench-bb","restSec":90,"notes":"","sets":[{"key":"s1","type":"normal","weight":135,"reps":8,"seconds":None,"done":True,"doneAt":at+600000}]}]}
        a = await phone(b, {"profile":{"name":"Jo","username":"jo.lifts","welcomed":True,"trainingPromptSeen":True},"workouts":[logged()]}); await sign_in(a); assert db["workouts"]["w1"]["title"] == "Push day"
        c = await phone(b, {"profile":{"name":"Jo","username":"jo.lifts","welcomed":True,"trainingPromptSeen":True},"workouts":[logged()]}); await sign_in(c)
        await a.get_by_role("button", name="Profile", exact=True).last.click(); await a.get_by_role("tab", name="Workouts").click(); await a.get_by_role("button", name="Options for Push day").click(); await a.get_by_role("button", name="Edit workout").click()
        await a.locator(".edit-page input").first.fill("Heavy push"); await a.get_by_role("button", name="Save changes").click(); await a.wait_for_timeout(4500); assert db["workouts"]["w1"]["title"] == "Heavy push", db["workouts"]["w1"]["title"]
        await c.evaluate("dispatchEvent(new Event('online'))"); await c.wait_for_timeout(3500); assert (await saved(c))["workouts"][0]["title"] == "Heavy push" and db["workouts"]["w1"]["title"] == "Heavy push"; assert not a.errs and not c.errs, (a.errs, c.errs); print("An edited workout reaches the other phone")
        # A name that isn't allowed says so.
        await one.get_by_role("button", name="Profile", exact=True).last.click(); await one.get_by_role("button", name="Edit profile").first.click(); await one.locator(".line input").nth(1).fill("badword99"); await one.get_by_role("button", name="Save", exact=True).click()
        await one.get_by_text("That name or username isn't allowed").wait_for(); print("Names that aren't allowed are explained")
        assert not one.errs and not two.errs, (one.errs, two.errs); await b.close(); print("Backup passed")
if __name__ == "__main__": asyncio.run(main())
