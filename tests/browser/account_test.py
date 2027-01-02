# Tests the app's account code against a pretend Supabase inside the test browser (nothing real is touched).
import asyncio, json, base64, time, re
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
from browser_settings import CHROME_PATH, SHOTS, DEV_URL

UID = "aaaaaaaa-0000-4000-8000-000000000001"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
TOKEN = b64({"alg":"HS256","typ":"JWT"}) + "." + b64({"sub":UID,"aud":"authenticated","role":"authenticated","email":"tester@example.com","exp":int(time.time())+3600}) + ".sig"
USER = {"id":UID,"aud":"authenticated","role":"authenticated","email":"tester@example.com","app_metadata":{"provider":"google"},"user_metadata":{"full_name":"Test Person"},"created_at":"2026-12-14T00:00:00Z"}

db = {"profile": {"id":UID,"username":"useraaaaaaaa00","name":"Test Person","avatar":None},
      "workouts": {"remote1": {"id":"remote1","data":{"id":"remote1","title":"From my other phone","startedAt": int(time.time()*1000)-86400000*2,"endedAt": int(time.time()*1000)-86400000*2+3600000,"unit":"lb","exercises":[]}}},
      "taken": {"jordan.lifts"}, "calls": []}

async def handle(route):
    req = route.request; u = urlparse(req.url); path = u.path; q = parse_qs(u.query)
    db["calls"].append(f"{req.method} {path}")
    J = lambda body, status=200: route.fulfill(status=status, content_type="application/json", body=json.dumps(body))
    if path == "/auth/v1/token":
        return await J({"access_token":TOKEN,"token_type":"bearer","expires_in":3600,"expires_at":int(time.time())+3600,"refresh_token":"r1","user":USER})
    if path == "/auth/v1/user": return await J(USER)
    if path == "/auth/v1/logout": return await route.fulfill(status=204, body="")
    if path == "/rest/v1/profiles":
        if req.method == "GET": return await J(db["profile"])
        if req.method == "PATCH":
            row = json.loads(req.post_data or "{}")
            if row.get("username") in db["taken"]:
                return await J({"code":"23505","message":"duplicate key value violates unique constraint \"profiles_username_key\"","details":None,"hint":None}, 409)
            db["profile"].update({k:v for k,v in row.items() if k in ("username","name","avatar")})
            return await J(db["profile"])
    if path == "/rest/v1/workouts":
        if req.method == "GET": return await J(list(db["workouts"].values()))
        if req.method == "POST":
            for r in json.loads(req.post_data): db["workouts"][r["id"]] = {"id": r["id"], "data": r["data"], "row": r}
            return await route.fulfill(status=201, body="")
        if req.method == "DELETE":
            ids = re.findall(r"[A-Za-z0-9_-]+", q.get("id",[""])[0].replace("in.",""))
            for i in ids: db["workouts"].pop(i, None)
            return await route.fulfill(status=204, body="")
    if path == "/rest/v1/rpc/delete_my_account":
        db["deleted"] = True; return await route.fulfill(status=204, body="")
    return await J({"message":"not mocked: "+path}, 404)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME_PATH)
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2)
        await ctx.route("https://lznnwetlyyshqgngfgef.supabase.co/**", handle)
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        # A phone that already has a profile and one workout.
        now = int(time.time()*1000)
        local = {"profile":{"name":"Jordan","username":"jordan.u","unit":"lb","weekGoal":3},"routines":[],"customExercises":[],"active":None,
                 "workouts":[{"id":"local1","title":"Push day","startedAt":now-3600000,"endedAt":now-60000,"unit":"lb","plannedSets":2,"notes":"shoulder felt bad","heart":{"avg":131},
                   "exercises":[{"key":"k1","exId":"bench-bb","restSec":150,"sets":[{"key":"s1","type":"normal","weight":135,"reps":8,"done":True,"doneAt":now-3000000},{"key":"s2","type":"normal","weight":135,"reps":8,"done":True,"doneAt":now-2800000}]}],"timelapse":None}]}
        await pg.goto(DEV_URL)
        await pg.evaluate("s => localStorage.setItem('spotter.v4', s)", json.dumps(local))
        await pg.reload(); await pg.wait_for_selector(".logo", timeout=30000)
        await pg.get_by_role("button", name="Profile", exact=True).click(); await pg.wait_for_timeout(800)
        print("1. signed out")
        await pg.screenshot(path=SHOTS / "a1-signin-card.png")
        # Every sign-in button asks for a birthday first. Under 13 there's no account, and no trip to Google.
        await pg.click("button[aria-label='Settings']")
        await pg.route("**/auth/v1/authorize**", lambda r: r.abort())
        ask = pg.get_by_role("button", name="Continue with Google")
        async def born(year):
            await ask.click(); await pg.get_by_text("When were you born?").wait_for()
            assert await pg.get_by_role("button", name="Continue", exact=True).is_disabled()
            box = pg.locator(".born select"); assert [await box.nth(i).input_value() for i in range(3)] == ["","",""]
            # The longest month still fits next to its arrow, and so do the day and year.
            for i, v in enumerate(["9", "28", str(year)]): await box.nth(i).select_option(v)
            cut = await pg.evaluate("""[...document.querySelectorAll('.born select')].filter((s) => { const c = getComputedStyle(s), x = document.createElement('canvas').getContext('2d'); x.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
                return x.measureText(s.selectedOptions[0].text).width > s.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) + 1; }).map((s) => s.selectedOptions[0].text)"""); assert not cut, cut
            for i, v in enumerate(["3", "9", str(year)]): await box.nth(i).select_option(v)
        this_year = time.gmtime().tm_year
        await born(this_year - 10); await pg.wait_for_timeout(300); await pg.screenshot(path=SHOTS / "a0-born.png")
        await pg.get_by_role("button", name="Continue", exact=True).click(); await pg.get_by_text("Accounts are for ages 13 and up").wait_for(); await pg.wait_for_timeout(300); await pg.screenshot(path=SHOTS / "a0-young.png")
        await pg.get_by_role("button", name="OK", exact=True).click(); await ask.click(); await pg.get_by_text("Accounts are for ages 13 and up").wait_for()
        assert not any("authorize" in c for c in db["calls"]); print("Age check passed")
        await pg.evaluate("s => localStorage.setItem('spotter.v4', s)", json.dumps(local)); await pg.reload(); await pg.wait_for_selector(".logo")
        # Someone who skipped their name: Save goes to the empty box instead of staying gray.
        blank = {**local, "workouts": [], "profile": {"unit": "lb", "weekGoal": 3, "trainingPromptSeen": True, "welcomed": True, "birthday": "2005-05-05"}}
        await pg.evaluate("s => localStorage.setItem('spotter.v4', s)", json.dumps(blank)); await pg.reload(); await pg.wait_for_selector(".logo")
        await pg.get_by_role("button", name="Profile", exact=True).click(); await pg.get_by_role("button", name="Edit profile").click()
        await pg.get_by_role("button", name="Save", exact=True).click(); await pg.get_by_text("Add your name").wait_for()
        assert await pg.evaluate("document.activeElement.placeholder") == "Your name"; await pg.wait_for_timeout(300); await pg.screenshot(path=SHOTS / "a0-name.png")
        # A new account has a random username, so Friends asks for a real one. Nobody could find you without it.
        await pg.evaluate("window.__spotterSupabase.auth.signInWithPassword({email:'tester@example.com', password:'x'})"); await pg.wait_for_timeout(2500)
        await pg.reload(); await pg.wait_for_selector(".logo"); await pg.get_by_role("button", name="Profile", exact=True).click(); await pg.get_by_role("button", name="Add friends").click()
        await pg.get_by_text("Pick a username so friends can find you").wait_for(); await pg.wait_for_timeout(300); await pg.screenshot(path=SHOTS / "a0-username.png")
        gap = await pg.evaluate("document.querySelector('.search-box input').getBoundingClientRect().top - document.querySelector('.signin-card').getBoundingClientRect().bottom"); assert gap >= 12, gap
        await pg.get_by_role("button", name="Pick a username").click(); await pg.wait_for_timeout(500)
        assert await pg.evaluate("document.activeElement.placeholder") == "jordan.lifts"; await pg.keyboard.type("nova.lifts")
        await pg.get_by_role("button", name="Save", exact=True).click(); await pg.wait_for_timeout(1200)
        assert db["profile"]["username"] == "nova.lifts", db["profile"]; assert await pg.get_by_text("Pick a username so friends can find you").count() == 0; assert await pg.get_by_role("heading", name="Your friends").is_visible()
        await pg.evaluate("window.__spotterSupabase.auth.signOut()"); await pg.wait_for_timeout(500); print("Username and name prompts passed")
        db["profile"] = {"id":UID,"username":"useraaaaaaaa00","name":"Test Person","avatar":None}; db["calls"].clear()
        await pg.evaluate("s => { localStorage.clear(); localStorage.setItem('spotter.v4', s); }", json.dumps(local)); await pg.reload(); await pg.wait_for_selector(".logo")
        # Sign in (the test stands in for Google).
        await pg.evaluate("window.__spotterSupabase.auth.signInWithPassword({email:'tester@example.com', password:'x'})")
        await pg.wait_for_timeout(4000)
        print("2. signed in")
        print("3. new account got the phone's username:", db["profile"]["username"], "| name:", db["profile"]["name"])
        print("4. workouts online:", sorted(db["workouts"].keys()), "| local1 grade:", db["workouts"].get("local1",{}).get("row",{}).get("grade"), "| volume:", db["workouts"].get("local1",{}).get("row",{}).get("volume"))
        assert "shoulder" not in json.dumps(db["workouts"]) and "heart" not in json.dumps(db["workouts"]); print("Notes and heart rate stay on the phone")
        st = json.loads(await pg.evaluate("localStorage.getItem('spotter.v4')"))
        print("5. workout from the other phone came down:", any(w["id"]=="remote1" for w in st["workouts"]))
        if await pg.locator(".screen.coach").count(): await pg.click(".screen.coach button[aria-label='Back']")  # not now
        await pg.get_by_role("button", name="Profile", exact=True).click(); await pg.wait_for_timeout(500)
        # Edit profile: a taken username shows a clear message.
        await pg.click("text=Edit profile"); await pg.wait_for_timeout(400)
        await pg.fill(".edit-profile .line input >> nth=1", "jordan.lifts")
        await pg.get_by_role("button", name="Save", exact=True).click(); await pg.wait_for_timeout(1500)
        msg = await pg.locator(".edit-profile").inner_text()
        print("6. taken username message:", "taken" in msg.lower())
        await pg.screenshot(path=SHOTS / "a2-taken.png")
        await pg.fill(".edit-profile .line input >> nth=1", "jordan.u2")
        await pg.get_by_role("button", name="Save", exact=True).click(); await pg.wait_for_timeout(1500)
        print("7. new username saved online:", db["profile"]["username"] == "jordan.u2", "| page closed:", await pg.locator(".edit-profile").count() == 0)
        # Deleting a workout deletes it online.
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('spotter.v4')); return s.workouts.length }""")
        await pg.click(".tab >> nth=0"); await pg.wait_for_timeout(600)
        if await pg.locator(".screen.coach").count(): await pg.click(".screen.coach button[aria-label='Back']")  # not now
        await pg.click("text=Push day >> nth=0"); await pg.wait_for_timeout(700)
        await pg.click(".screen button[aria-label='Workout options']")
        await pg.wait_for_timeout(300)
        dele = pg.locator("text=/Delete workout/")
        if await dele.count():
            print("   menu items:", await dele.count(), await dele.first.is_visible())
            await dele.first.click(); await pg.locator(".ask").get_by_role("button", name="Delete", exact=True).click(); await pg.wait_for_timeout(800)
            st2 = json.loads(await pg.evaluate("localStorage.getItem('spotter.v4')"))
            print("   local workouts right after delete:", [w["id"] for w in st2["workouts"]])
            await pg.wait_for_timeout(3700)
            if await pg.locator(".screen button[aria-label='Back']").count(): await pg.click(".screen button[aria-label='Back']"); await pg.wait_for_timeout(300)
            print("8. deleted workout removed online:", "local1" not in db["workouts"])
        else:
            print("8. (skipped: delete button not found)")
        # Settings shows the account and can sign out.
        await pg.get_by_role("button", name="Profile", exact=True).click(); await pg.click("button[aria-label='Settings']"); await pg.wait_for_timeout(700)
        txt = await pg.locator(".screen").inner_text()
        print("9. settings shows the signed-in email:", "tester@example.com" in txt)
        await pg.screenshot(path=SHOTS / "a3-settings.png")
        await pg.click("text=Sign out"); await pg.wait_for_timeout(1200)
        # Signing out ends on the sign-in page, and there's a way back without an account.
        await pg.get_by_role("button", name="I already have an account").wait_for(); await pg.get_by_role("button", name="Back to Spotter").click(); await pg.locator(".tabbar").wait_for()
        print("10. signed out, on the sign-in page, and back:", await pg.locator(".welcome").count() == 0)
        st = json.loads(await pg.evaluate("localStorage.getItem('spotter.v4')"))
        print("11. workouts still on the phone after signing out:", len(st["workouts"]))
        # Someone else signs in on the same phone: the first person's workouts must not go into their account.
        db["workouts"].clear(); st["profile"]["birthday"] = "2000-01-01"
        await pg.evaluate("""([s, sync]) => { localStorage.setItem('spotter.v4', s); localStorage.setItem('spotter.sync.v1', sync); }""", [json.dumps({**st, "workouts": local["workouts"]}), json.dumps({"user":"someone-else","done":{"local1":"abc"}})])
        await pg.reload(); await pg.wait_for_selector(".logo")
        await pg.evaluate("window.__spotterSupabase.auth.signInWithPassword({email:'tester@example.com', password:'x'})"); await pg.wait_for_timeout(3000)
        assert not db["workouts"], db["workouts"]; print("Shared phone passed")
        # Erase this phone.
        if await pg.locator(".screen.coach").count(): await pg.click(".screen.coach button[aria-label='Back']")
        await pg.get_by_role("button", name="Profile", exact=True).click(); await pg.click("button[aria-label='Settings']")
        await pg.get_by_role("button", name="Erase this phone’s data").click(); await pg.wait_for_timeout(300); await pg.screenshot(path=SHOTS / "a4-erase.png")
        await pg.get_by_role("button", name="Erase everything").click(); await pg.locator(".welcome").first.wait_for(timeout=20000)
        left = await pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('sb-') || JSON.stringify(localStorage[k]).includes('Push day'))"); assert left == [], left; print("Erase passed")
        print("errors:", errs); assert not errs
        print("calls:", sorted(set(db["calls"])))
        await b.close()
asyncio.run(main())
