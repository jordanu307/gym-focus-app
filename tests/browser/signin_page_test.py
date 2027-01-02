"""Back to the sign-in page: from Settings while testing, and after signing out. Looking never changes your plan, and a workout
underneath keeps going. Needs `npm run dev` (BASE_URL); nothing real is touched."""
import asyncio, json, time
import backup_test as mock
import switch_test as sw
from native_test_app import APP

async def main():
    async with mock.async_playwright() as p:
        browser = await p.chromium.launch(executable_path=mock.CHROME_PATH); now = int(time.time() * 1000)
        me = {"profile": {"name": "Jo", "welcomed": True, "trainingPromptSeen": True, "aims": ["strength"], "aim": "strength", "weekGoal": 4, "birthday": "2000-01-01"}, "routines": [mock.routine("r1", "My day", "curl-db")],
              "workouts": [{"id": "w1", "title": "Push", "startedAt": now - 9e6, "endedAt": now - 6e6, "unit": "lb", "exercises": []}], "active": {"id": "w2", "title": "Going on", "startedAt": now - 60000, "unit": "lb", "exercises": []}}
        # In the iPhone app, without an account.
        ctx = await browser.new_context(viewport={"width": 393, "height": 852}, bypass_csp=True); await ctx.route("https://lznnwetlyyshqgngfgef.supabase.co/**", mock.handle); await ctx.add_init_script(APP)
        pg = await ctx.new_page(); errors = []; pg.on("pageerror", lambda e: errors.append(str(e))); await pg.goto(mock.DEV_URL); await pg.evaluate("s => localStorage.setItem('spotter.v4', s)", json.dumps(me)); await pg.reload()
        tap = lambda name: pg.get_by_role("button", name=name, exact=True).last.click()
        async def there(): await tap("Profile"); await tap("Settings"); await tap("Sign-in page"); await pg.get_by_role("heading", name="Watch yourself get stronger").wait_for()
        await pg.locator(".mini-bar").wait_for(); await there(); assert await pg.evaluate("!!document.elementFromPoint(200, 830).closest('.welcome')"), "it covers the bars"
        await pg.wait_for_timeout(900); await pg.screenshot(path=mock.SHOTS / "signin-page.png"); await tap("Back to Spotter"); assert await pg.locator(".welcome").count() == 0; await pg.locator(".mini-bar").wait_for()
        # Going through the questions and saying no keeps everything as it was.
        before = await pg.evaluate("JSON.stringify((({ profile, routines }) => ({ profile, routines }))(JSON.parse(localStorage.getItem('spotter.v4'))))"); await there(); await tap("Get started")
        for _ in range(20):
            if await pg.get_by_role("button", name="Skip", exact=True).count(): await tap("Skip"); await pg.wait_for_timeout(120)
            if await pg.get_by_role("dialog").count(): break
        await pg.get_by_role("dialog", name="Switch to this new plan?").wait_for(); await pg.screenshot(path=mock.SHOTS / "signin-switch.png"); await tap("Keep my plan")
        await pg.get_by_role("heading", name="Save your progress").wait_for(); await tap("Not now"); await pg.locator(".mini-bar").click(); await pg.get_by_label("Workout name").wait_for()
        after = await pg.evaluate("JSON.stringify((({ profile, routines }) => ({ profile, routines }))(JSON.parse(localStorage.getItem('spotter.v4'))))"); assert after == before, (before, after); assert not errors, errors; print("Looking around changes nothing")
        # Signing out ends on the sign-in page, for everyone. Signing in again closes it.
        web = await mock.phone(browser, {**me, "active": None}); await sw.login(web, sw.A); tapw = lambda name: web.get_by_role("button", name=name, exact=True).last.click()
        await tapw("Profile"); await tapw("Settings"); assert await web.get_by_role("button", name="Sign-in page").count() == 0, "only for testing"; await tapw("Sign out"); await web.get_by_role("button", name="I already have an account").wait_for()
        await sw.login(web, sw.A); assert await web.locator(".welcome").count() == 0 and await web.locator(".tabbar").count() == 1; assert not web.errs, web.errs; await browser.close(); print("Sign-in page passed")
if __name__ == "__main__": asyncio.run(main())
