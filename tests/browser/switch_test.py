"""Two accounts on the same phone. Only the simulated Supabase in backup_test receives requests."""
import asyncio
import json
import re
import time
import backup_test as mock

A = mock.UID
B = "bbbbbbbb-0000-4000-8000-000000000002"
accounts = {A: mock.db, B: {"profile": {"id": B, "username": "bea.lifts", "name": "Bea", "avatar": None},
                           "workouts": {}, "backup": None, "puts": 0}}


async def login(page, uid):
    mock.db = accounts[uid]
    mock.USER = {**mock.USER, "id": uid}
    claims = {"sub": uid, "aud": "authenticated", "role": "authenticated", "exp": int(time.time()) + 3600}
    mock.TOKEN = mock.b64({"alg": "HS256", "typ": "JWT"}) + "." + mock.b64(claims) + ".sig"
    await mock.sign_in(page)
    assert await page.evaluate("async () => (await import('/src/lib/account.js')).getAccount().user.id") == uid


async def logout(page):
    await page.evaluate("async () => (await import('/src/lib/account.js')).signOut()")


async def state(page):
    return await page.evaluate("async () => (await import('/src/lib/store.js')).getState()")


async def main():
    async with mock.async_playwright() as p:
        browser = await p.chromium.launch(executable_path=mock.CHROME_PATH)
        now = int(time.time() * 1000)
        page = await mock.phone(browser, {
            "profile": {"welcomed": True, "name": "Jo", "weekGoal": 4, "unit": "kg",
                        "birthday": "2005-05-05", "metrics": {"weight": "71"}, "split": mock.SPLIT},
            "routines": [mock.routine("r1", "Jo's private routine", "curl-db")],
            "customExercises": [{"id": "custom-abc123", "name": "Towel row", "muscle": "back", "custom": True}],
            "workouts": [{"id": "w1", "title": "Jo's workout", "startedAt": now-60000, "endedAt": now, "exercises": []}],
            "active": {"id": "w2", "title": "Jo's next workout", "startedAt": now, "exercises": []},
        })
        await login(page, A)
        assert "Towel row" in json.dumps(accounts[A]["backup"]) and "w1" in accounts[A]["workouts"]
        # Let a response for Jo finish after Bea signs in.
        pending = asyncio.Event()
        release = asyncio.Event()

        async def late_friend(route):
            pending.set()
            await release.wait()
            friend = {"id": "old-friend", "name": "Jo's friend"}
            await route.fulfill(json=[{"requester": A, "status": "accepted", "to": friend}])

        await page.route("**/rest/v1/friendships?*", late_friend, times=1)
        await page.evaluate("async () => { (await import('/src/lib/social.js')).refreshSocial() }")
        await asyncio.wait_for(pending.wait(), timeout=10)
        await logout(page)
        await login(page, B)
        release.set()
        await page.wait_for_timeout(600)
        social = await page.evaluate("async () => (await import('/src/lib/social.js')).getSocial()")
        assert social["loaded"] and not social["friends"], social
        fresh = await state(page)
        assert not any(fresh[k] for k in ["workouts", "active", "customExercises", "routines"]), fresh
        assert fresh["profile"]["unit"] == "lb" and fresh["profile"]["name"] == "Bea"
        assert not any(fresh["profile"].get(k) for k in ["split", "birthday", "metrics"]), fresh
        # The old bug appeared on the NEXT backup, after the first sync seemed fine.
        await page.evaluate("async () => (await import('/src/lib/store.js')).updateProfile({weekGoal:5})")
        await page.wait_for_timeout(3600)
        data = accounts[B]["backup"]["data"]
        assert data["profile"]["weekGoal"] == 5 and data["profile"]["unit"] == "lb", data
        assert not (data["routines"] or data["customExercises"] or data["profile"].get("split") or accounts[B]["workouts"]), data
        print("Changing Bea's settings saved only Bea's data")
        await page.evaluate("async r => (await import('/src/lib/store.js')).saveRoutine(r)",
                            mock.routine("r2", "Bea's routine", "bench-db"))
        await page.evaluate("async () => (await import('/src/lib/account.js')).syncNow()")
        assert mock.names(accounts[B]["backup"]["data"]) == ["Bea's routine"]
        await page.reload()
        await page.wait_for_function("window.__spotterSupabase")
        await page.wait_for_timeout(1800)
        assert mock.names(await state(page)) == ["Bea's routine"]
        await logout(page)
        await login(page, A)
        restored = await state(page)
        assert mock.names(restored) == ["Jo's private routine"] and restored["profile"]["weekGoal"] == 4
        assert restored["active"]["id"] == "w2" and restored["workouts"][0]["id"] == "w1"
        assert restored["customExercises"][0]["name"] == "Towel row" and restored["profile"]["birthday"] == "2005-05-05"
        assert "Bea" not in json.dumps(accounts[A])
        await logout(page)
        await login(page, B)
        assert mock.names(await state(page)) == ["Bea's routine"] and (await state(page))["profile"]["weekGoal"] == 5
        assert not page.errs, page.errs
        print("Reload and both return visits kept each account's own data")
        # Delete an account and sign in to a new one: the old workouts are only added if you say they're yours.
        C = "cccccccc-0000-4000-8000-000000000003"
        accounts[C] = {"profile": {"id": C, "username": "jo.again", "name": "Jo", "avatar": None}, "workouts": {}, "backup": None, "puts": 0}
        phone = await mock.phone(browser, {"profile": {"welcomed": True, "name": "Jo", "trainingPromptSeen": True}, "routines": [mock.routine("r5", "My old day", "curl-db")],
            "workouts": [{"id": "w5", "title": "Before", "startedAt": now - 60000, "endedAt": now, "unit": "lb", "exercises": [{"key": "a", "exId": "curl-db", "restSec": 90, "sets": [{"key": "b", "type": "normal", "weight": 20, "reps": 8, "done": True, "doneAt": now}]}]}]})
        await login(phone, A)
        assert await phone.evaluate("async () => (await import('/src/lib/account.js')).deleteAccount()") is None
        assert [w["id"] for w in (await state(phone))["workouts"]][0] == "w5"  # still on the phone
        await login(phone, C)
        assert not (await state(phone))["workouts"]
        await phone.get_by_role("dialog", name=re.compile("yours")).get_by_role("button", name=re.compile("^Add")).click()
        await phone.wait_for_timeout(4500)
        mine = await state(phone)
        assert "w5" in [w["id"] for w in mine["workouts"]] and "My old day" in mock.names(mine) and "w5" in accounts[C]["workouts"], mine
        await phone.reload()
        await phone.wait_for_function("window.__spotterSupabase")
        await phone.wait_for_timeout(4000)
        assert await phone.locator(".sheet").count() == 0 and "w5" in [w["id"] for w in (await state(phone))["workouts"]]
        print("A new account gets the old workouts only after a yes")
        # Someone else signs in while a timelapse is being made: the photos stay until the owner is back.
        kept = await phone.evaluate("""async (B) => {
          const load = (n) => import('/src/lib/' + n + '.js'), frames = await load('frames'), videos = await load('videos'), store = await load('store'), local = await load('localAccount');
          const c = Object.assign(document.createElement('canvas'), { width: 360, height: 640 }), x = c.getContext('2d'), blobs = [];
          for (let i = 0; i < 24; i++) { x.fillStyle = `hsl(${i * 15} 80% 50%)`; x.fillRect(0, 0, 360, 640); blobs.push(await new Promise((ok) => c.toBlob(ok, 'image/jpeg'))); }
          const id = store.getState().workouts[0].id; await frames.saveChunk(id, 0, blobs); store.setTimelapse(id, { chunks: 1, frames: 24, bytes: 1000, step: 1 });
          const job = videos.makePendingVideos(); await new Promise((ok) => setTimeout(ok, 30)); local.selectAccount(B); store.loadAccountState(); await job;
          return (await frames.loadFrames(id, 1)).length;
        }""", B)
        assert kept == 24, kept
        print("A timelapse survives someone else signing in")
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
