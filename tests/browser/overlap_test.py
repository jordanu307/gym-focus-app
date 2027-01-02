"""Nothing sits half on top of anything else. Opens every page on an iPhone-shaped screen, with its notch and home bar, three ways:
as usual, with a workout put away, and with "New version ready" showing. Then it looks for bars that cover part of each other,
slits where the page peeks through between two bars, buttons you can't scroll out from under a bar, and words under the clock.

  python tests/browser/overlap_test.py                 everything
  python tests/browser/overlap_test.py only=recovery   just one page (add report to list problems without failing)
  how=workout phone=iphone                             one of the three ways, one of the two phones (each takes a minute or two)"""
import json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_settings import CHROME_PATH, PREVIEW_URL
from design_audit import Go, screens

SHOTS = Path(os.getenv("AUDIT_DIR", "/tmp/spotter-overlap")); SHOTS.mkdir(parents=True, exist_ok=True)
PHONES = {"iphone": (393, 852, 59, 34), "small": (320, 568, 20, 0), "computer": (1280, 800, 0, 0)}
APP = "window.webkit = { messageHandlers: { spotter: { postMessage: async () => true } } };"
NOTCH = "document.addEventListener('DOMContentLoaded', () => { const s = document.documentElement.style; s.setProperty('--safe-t', '%dpx'); s.setProperty('--safe-b', '%dpx'); });"
LOOK = r"""(safeTop) => {
  const out = [], H = innerHeight, W = innerWidth, seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && r.bottom > 1 && r.top < H - 1 && s.visibility !== 'hidden' && +s.opacity > .05; };
  const name = (e) => (e.className?.baseVal ?? e.className ?? '').toString().split(' ').slice(0, 2).join('.') || e.tagName, words = (e) => (e.getAttribute('aria-label') || e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 30);
  const bars = [...document.querySelectorAll('body *')].filter((e) => { const p = getComputedStyle(e).position, r = e.getBoundingClientRect(); return (p === 'fixed' || e.matches('.screen-foot,.sheet-foot')) && seen(e) && r.height < H * .6 && !e.matches('.flash,.sr-only,.record-star,.ready,.mini-fade') && !e.closest('.film,[aria-hidden=true]:not(.mini-bar)'); });
  const at = (x, y) => document.elementFromPoint(Math.min(W - 1, Math.max(1, x)), Math.min(H - 1, Math.max(1, y)));
  for (const b of bars) {  // a bar is either all there or all hidden
    const r = b.getBoundingClientRect(); let mine = 0, all = 0, over = null;
    for (let i = 1; i < 12; i++) for (let j = 1; j < 8; j++) { const x = r.left + r.width * i / 12, y = r.top + r.height * j / 8; if (x < 0 || x > W || y < 0 || y > H) continue; all++; const t = at(x, y); if (t && (b.contains(t) || t.contains(b))) mine++; else over ||= t; }
    if (all && mine && mine < all * .97) out.push(`${name(b)} is ${Math.round(100 - 100 * mine / all)}% covered by ${over ? name(over.closest('.mini-bar,.tabbar,.rec-go,.app-update,.rest-bar,.number-pad,.screen,.toast,.nudge') || over) : '?'}`);
  }
  const low = bars.filter((b) => { const r = b.getBoundingClientRect(); return !b.matches('.sheet-foot,.mini-bar,.mini-fade') && r.width > W * .6 && r.bottom > H * .55 && at(r.left + r.width / 2, r.top + 4) && b.contains(at(r.left + r.width / 2, r.top + 4)); }).sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top);
  let edge = H; for (const b of low) { const r = b.getBoundingClientRect(), gap = edge - r.bottom; if (gap > .6 && gap < 60 + (document.querySelector('.mini-bar') ? 20 : 0) && !(document.querySelector('.mini-fade') && getComputedStyle(document.querySelector('.mini-fade')).backgroundImage === 'none')) out.push(`the page peeks through ${Math.round(gap)}px under ${name(b)}`); edge = Math.min(edge, r.top); }
  const mini = document.querySelector('.mini-bar')?.getBoundingClientRect(), tabs = document.querySelector('.tabbar')?.getBoundingClientRect();
  // The pill floats, but only just above the tabs, never on them, and never as wide as the phone.
  if (mini && tabs?.height && (mini.bottom > tabs.top - 4 && W < 860 || mini.width > W - 30)) out.push('the workout pill touches the tabs or the edges');
  return { out, back: !!mini && !!at(mini.left + 40, mini.top + mini.height / 2)?.closest('.mini-bar') };
}"""
# Scrolls the page to its end: everything tappable has to come out from under the bars.
END = r"""async () => {
  const layers = [...document.querySelectorAll('[data-layer]')], top = layers.at(-1) || document.querySelector('.active:not(.minimized)') || document.querySelector('.page'); if (!top || top.closest('.film')) return [];
  const box = [...top.querySelectorAll('.screen-body,.sheet-body,.active-body'), ...(top.matches('.screen-body,.active-body') ? [top] : [])].at(-1); for (let i = 0, was = -1; i < 12; i++) { if (box) box.scrollTop = 1e6; else scrollTo(0, 1e6); await new Promise((ok) => setTimeout(ok, 220)); const at = (box || document.documentElement).scrollHeight; if (at === was) break; was = at; }
  const out = [], room = box || top;
  for (const e of room.querySelectorAll('button,a[href],input,select')) { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.top > innerHeight || r.bottom < 0 || getComputedStyle(e).visibility === 'hidden' || e.closest('[aria-hidden=true],[inert]') || r.left < 0 || r.right > innerWidth + 1) continue;
    for (const y of [r.top + 3, r.top + r.height / 2, r.bottom - 3]) { if (y < 0 || y > innerHeight) { if (y > innerHeight) out.push(`"${(e.getAttribute('aria-label') || e.innerText).slice(0, 30)}" ends below the screen`); continue; } const t = document.elementFromPoint(r.left + r.width / 2, y), bar = t?.closest('.mini-bar,.tabbar,.rec-go,.app-update,.rest-bar,.screen-foot'); if (bar && !bar.contains(e)) { out.push(`"${(e.getAttribute('aria-label') || e.innerText).trim().slice(0, 30)}" is stuck under ${bar.className.split(' ')[0]}`); break; } } }
  return [...new Set(out)];
}"""
# Words that slide up behind the clock.
CLOCK = r"""async (safe) => { if (safe < 30 || document.querySelector('[data-layer],.active:not(.minimized),.welcome')) return []; scrollTo(0, Math.min(420, document.documentElement.scrollHeight)); await new Promise((ok) => setTimeout(ok, 150)); const hit = [];
  for (let x = 20; x < innerWidth; x += 24) for (const y of [14, 30, 46]) { const t = document.elementFromPoint(x, y); if (t && t.closest('.page') && !t.matches('.page,.home-side,.home-main,.feed,section,article,div')) hit.push(t.className?.baseVal ?? t.className ?? t.tagName); } return hit.length ? [`the page shows behind the clock (${[...new Set(hit)].slice(0, 3).join(', ')})`] : []; }"""
LIVE = {"live", "live-empty", "live-pad", "set-type", "live-rest", "exercise-menu", "picker", "how-to", "finish", "film", "coach-plan", "warm-up"}
MORE = [("recovery", lambda g: (g.tap("Recovery"), [g.tap(n) for n in ("Neck", "Chest", "Back")])),
        ("live-rest-pad", lambda g: (dict(screens())["live-rest"](g), g.page.get_by_label("Set 2 weight").click())), ("edit-pad", lambda g: (dict(screens())["edit-workout"](g), g.page.get_by_label("Set 1 weight").first.click()))]

COVERS = {"edit-workout", "edit-pad", "workout-menu", "share-picture", "new-routine", "edit-routine", "edit-profile", "workout-settings", "training-plan"}  # editors and menus hide everything else on purpose

def put_away(page):
    page.locator(".tab", has_text="Workout").click(); page.get_by_text("Empty workout").click(); page.get_by_label("Minimize workout").click(); page.locator(".tab", has_text="Home").click()

if __name__ == "__main__":
    pick = lambda key: next((a.split("=")[1].split(",") for a in sys.argv if a.startswith(key + "=")), None)
    only, hows, phones, bad = pick("only"), pick("how") or ("usual", "workout", "update"), pick("phone") or ("iphone", "small"), {}
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME_PATH)
        for phone, (w, h, top, bottom) in ((k, PHONES[k]) for k in phones):
            for how in hows:
                if phone == "small" and how == "update" and not pick("how"): continue
                context = browser.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce", color_scheme="dark", bypass_csp=True); context.add_init_script(NOTCH % (top, bottom))
                if how == "update": context.add_init_script(APP)
                page = context.new_page(); page.set_default_timeout(20000); page.goto(PREVIEW_URL + "?demo"); page.wait_for_timeout(9000)  # the sample videos are drawn once
                for name, go in {**dict(screens()), **dict(MORE)}.items():
                    if (only and name not in only) or (how != "usual" and (name.startswith("live") or name in LIVE)) or name == "welcome": continue
                    key = f"{name}-{phone}-{how}"
                    try:
                        page.goto("about:blank"); page.goto(PREVIEW_URL + "privacy.html"); page.evaluate("localStorage.removeItem('spotter.demo.v5')"); page.goto(PREVIEW_URL + "?demo"); page.locator(".tabbar").wait_for(); page.wait_for_timeout(250)
                        if how == "workout": put_away(page)
                        if how == "update": page.evaluate("dispatchEvent(new Event('spotter-update'))")
                        go(Go(page)); page.wait_for_timeout(500); look = page.evaluate(LOOK, top); found = look["out"]; page.screenshot(path=SHOTS / f"{key}.png")
                        if how == "workout" and name not in COVERS and not look["back"]: found.append("no way back to the workout")
                        found += page.evaluate(CLOCK, top) + page.evaluate(END); found += [x for x in page.evaluate(LOOK, top)["out"] if x not in found]
                        if found: bad[key] = found
                    except Exception as e: bad[key] = ["couldn't open it: " + str(e).split("\n")[0][:120]]
                context.close()
        browser.close()
    for key, found in bad.items(): print(key, json.dumps(found, ensure_ascii=False)[:600])
    print("Nothing overlaps" if not bad else f"{len(bad)} pages with problems"); sys.exit(1 if bad and "report" not in sys.argv else 0)
