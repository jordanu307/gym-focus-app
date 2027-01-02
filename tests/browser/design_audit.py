"""Opens every screen of Spotter with the sample data, takes its picture and measures what a picture can't prove: text that's too
small or too pale, things too small to tap, cut-off or spilling words, pages wider than the screen, buttons without a name, repeated
words and more than one main button. It only reports. People decide what to change (see .claude/skills/design).

  python tests/browser/design_audit.py                       390 wide, light, every screen
  python tests/browser/design_audit.py 320 390 768 1280 1440 dark   pick widths, add dark
  python tests/browser/design_audit.py 390 only=home,profile        just these
  python tests/browser/design_audit.py 390 tall                     a whole page in one picture
Pictures and report.json go to /tmp/spotter-audit (or AUDIT_DIR). Needs a fresh build and `npx vite preview`."""
import json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_settings import CHROME_PATH, PREVIEW_URL

OUT = Path(os.getenv("AUDIT_DIR", "/tmp/spotter-audit")); OUT.mkdir(parents=True, exist_ok=True)
MEASURE = r"""() => {
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .05 && !e.closest('[inert],[aria-hidden=true]'); };
  // Only what's on top: a sheet or page hides what's under it.
  const layers = [...document.querySelectorAll('[data-layer],.story,.welcome,.film:not(.away)')], top = layers.at(-1) || document.querySelector('.active:not(.minimized)') || document.body;
  const all = [...top.querySelectorAll('*')].filter(seen), name = (e) => (e.getAttribute('aria-label') || e.innerText || e.textContent || e.title || '').trim().replace(/\s+/g, ' ').slice(0, 46);
  const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
  const rgb = (c) => { const m = c.match(/[\d.]+/g)?.map(Number) || [0, 0, 0, 0]; if (c.startsWith('color(srgb')) return [m[0] * 255, m[1] * 255, m[2] * 255, m[3] ?? 1]; return [m[0], m[1], m[2], m[3] ?? 1]; };
  const mix = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), lum = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const behind = (e) => { const stack = []; for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.backgroundImage !== 'none' || p.tagName === 'VIDEO') return null; const c = rgb(s.backgroundColor); if (c[3] > 0) { stack.push(c); if (c[3] === 1) break; } } let out = [255, 255, 255, 1]; for (const c of stack.reverse()) out = mix(c, out); return out; };
  const out = { spill: [], small: [], pale: [], tap: [], cut: [], nameless: [], twice: [], comma: [], long: [] }, sizes = {}, words = {};
  for (const e of all) {
    const t = own(e), s = getComputedStyle(e), r = e.getBoundingClientRect();
    if (t) {
      const px = parseFloat(s.fontSize); sizes[px.toFixed(1)] = (sizes[px.toFixed(1)] || 0) + 1;
      if (px < 13) out.small.push(`${px.toFixed(1)}px "${t.slice(0, 30)}"`);
      const bg = behind(e); if (bg && !e.closest('svg')) { const fg = mix(rgb(s.color), bg), a = lum(fg), b = lum(bg), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), need = px >= 24 || (px >= 18.6 && +s.fontWeight >= 700) ? 3 : 4.5; if (k < need && !e.closest(':disabled')) out.pale.push(`${k.toFixed(1)} "${t.slice(0, 30)}"`); }
      if (s.overflow !== 'visible' && s.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) out.cut.push(t.slice(0, 46));
      const box = e.closest('button,a,.tile'); if (box && !e.closest('.sr-only')) { const range = document.createRange(); range.selectNodeContents(e); const w = range.getBoundingClientRect(), b = box.getBoundingClientRect(); if (w.right > b.right + 1 || w.left < b.left - 1) out.spill.push(t.slice(0, 46)); }
      if (t.length > 14 && !e.closest('button,a,li,option,select')) words[t] = (words[t] || 0) + 1;
      if (t.length > 110 && !e.closest('.works')) out.long.push(t.slice(0, 60) + '…');
    }
    if (e.matches('input') && /^(text|datetime-local)$/.test(e.type) && e.scrollWidth > e.clientWidth + 1) out.cut.push('typed: ' + e.value.slice(0, 40));
    if (e.matches('button,a[href],input:not([type=hidden]),select,textarea,[role=switch],summary')) {
      const big = e.matches('input,select') && e.closest('label') ? e.closest('label').getBoundingClientRect() : r, line = e.matches('a') && s.display === 'inline';
      if (!line && (big.width < 43.5 || big.height < 43.5)) out.tap.push(`${Math.round(big.width)}x${Math.round(big.height)} "${name(e) || e.className}"`);
      if (e.matches('button,a') && !name(e)) out.nameless.push(e.className);
      if (e.matches('button') && !e.querySelector('dl') && e.children.length < 2 && /,/.test(e.innerText)) out.comma.push(name(e));
    }
  }
  out.twice = Object.entries(words).filter(([, n]) => n > 1).map(([t, n]) => `${n}x "${t.slice(0, 40)}"`);
  const main = all.filter((e) => e.matches('.btn.accent') && !e.disabled), uniq = (l) => [...new Set(l)];
  for (const k in out) out[k] = uniq(out[k]);
  return { ...out, main: main.length > 1 ? main.map(name) : [], wide: document.documentElement.scrollWidth > innerWidth || top.scrollWidth > top.clientWidth + 1, sizes: Object.keys(sizes).length };
}"""

def screens():
    """name, how to get there from a fresh Home page. g has the helpers below."""
    add = lambda g, *names: (g.tap("Workout"), g.text("Empty workout"), g.page.locator(".active-body").get_by_text("Add exercise").click(), [(g.page.get_by_label("Search exercises").fill(n), g.page.locator(".picker .ex-row").first.click()) for n in names], g.page.get_by_text(f"Add {len(names)} exercise").click())
    past = lambda g: (g.tap("Profile"), g.page.get_by_role("tab", name="Workouts").click())
    menu = lambda g: (past(g), g.page.locator(".past article.post").first.get_by_role("button", name="Options for").click())
    goto = lambda g, words: (g.tap("Profile"), g.label("Settings"), g.page.locator(".settings, .screen").last.get_by_text(words, exact=True).first.click())
    return [
        ("home", lambda g: None), ("leaderboard", lambda g: g.page.locator(".board-tile").click()), ("calendar", lambda g: g.label("Calendar")), ("activity", lambda g: g.page.get_by_role("button", name="Activity").first.click()),
        ("workout-tab", lambda g: g.tap("Workout")), ("explore", lambda g: (g.tap("Workout"), g.page.get_by_text("Ready-made workouts").click())), ("routine", lambda g: (g.tap("Workout"), g.page.locator(".plan-line > button").first.click())), ("warm-up", lambda g: (g.tap("Workout"), g.page.locator(".plan-line .btn").first.click())), ("coach-plan", lambda g: g.page.locator(".coach-card").first.click()),
        ("recovery", lambda g: g.tap("Recovery")), ("profile", lambda g: g.tap("Profile")), ("profile-workouts", past), ("profile-timelapses", lambda g: (g.tap("Profile"), g.page.get_by_role("tab", name="Timelapses").click())),
        ("edit-profile", lambda g: (g.tap("Profile"), g.tap("Edit profile"))), ("friends", lambda g: (g.tap("Profile"), g.tap("Friends"))), ("person", lambda g: (g.tap("Profile"), g.tap("Friends"), g.page.locator(".people button").first.click())),
        ("settings", lambda g: (g.tap("Profile"), g.label("Settings"))), ("workout-settings", lambda g: goto(g, "Workout settings")), ("training-plan", lambda g: goto(g, "Training plan")), ("how", lambda g: goto(g, "How it works")),
        ("goals", lambda g: (g.tap("Profile"), g.page.locator(".tile", has_text="Goals").click())), ("exercises", lambda g: (g.tap("Profile"), g.page.locator(".tile", has_text="Exercises").click())),
        ("exercise", lambda g: (g.tap("Profile"), g.page.locator(".tile", has_text="Exercises").click(), g.page.locator(".browser .search input").fill("bench press barbell"), g.page.locator(".browser .ex-row").first.click())),
        ("exercise-progress", lambda g: (g.tap("Profile"), g.page.locator(".tile", has_text="Exercises").click(), g.page.locator(".browser .search input").fill("bench press barbell"), g.page.locator(".browser .ex-row").first.click(), g.tap("Progress"))),
        ("workout-detail", lambda g: (past(g), g.page.locator(".past .post-main").first.click())), ("workout-menu", menu), ("share-picture", lambda g: (menu(g), g.tap("Share workout"), g.page.wait_for_timeout(1500))), ("edit-workout", lambda g: (menu(g), g.tap("Edit workout"))),
        ("live-empty", lambda g: (g.tap("Workout"), g.text("Empty workout"))), ("live", lambda g: add(g, "incline bench press dumbbell", "squat barbell")),
        ("live-pad", lambda g: (add(g, "squat barbell"), g.page.get_by_label("Set 1 weight").click())), ("set-type", lambda g: (add(g, "squat barbell"), g.page.get_by_role("button", name="Set type for").click())),
        ("live-rest", lambda g: (add(g, "squat barbell"), g.label("Complete set 1"), g.page.wait_for_timeout(4500))), ("exercise-menu", lambda g: (add(g, "squat barbell"), g.page.locator(".active-body").get_by_role("button", name="Options for").first.click())),
        ("picker", lambda g: (g.tap("Workout"), g.text("Empty workout"), g.page.locator(".active-body").get_by_text("Add exercise").click())), ("how-to", lambda g: (add(g, "squat barbell"), g.page.locator(".ex-name").first.click())),
        ("finish", lambda g: (add(g, "squat barbell"), g.label("Complete set 1"), g.page.wait_for_timeout(4500), g.tap("Finish"))), ("film", lambda g: (add(g, "squat barbell"), g.text("Film a timelapse"), g.page.wait_for_timeout(1500), g.label("Start filming"))),
        ("edit-routine", lambda g: (g.tap("Workout"), g.page.locator(".plan-line > button").first.click(), g.tap("Edit"))), ("new-routine", lambda g: (g.tap("Workout"), g.page.get_by_text("Make your own routine").first.click())), ("welcome", lambda g: g.page.goto(PREVIEW_URL + "?demo&welcome")),
    ]

class Go:
    def __init__(self, page): self.page = page
    def tap(self, name): self.page.get_by_role("button", name=name, exact=True).last.click()
    def label(self, name): self.page.get_by_label(name, exact=True).first.click()
    def text(self, words): self.page.get_by_text(words).first.click()

if __name__ == "__main__":
    args = sys.argv[1:]; widths = [int(a) for a in args if a.isdigit()] or [390]; only = next((a[5:].split(",") for a in args if a.startswith("only=")), None); tall = "tall" in args; themes = ["dark"] if "dark" in args else ["light"]; report = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME_PATH)
        for theme in themes:
            for width in widths:
                for name, go in screens():
                    if only and name not in only: continue
                    context = browser.new_context(viewport={"width": width, "height": 2600 if tall else 844 if width < 700 else 900}, color_scheme=theme, reduced_motion="reduce", device_scale_factor=2 if width < 700 else 1)
                    page = context.new_page(); page.set_default_timeout(9000); key = f"{name}-{width}-{theme}"
                    try:
                        page.goto(PREVIEW_URL + "?demo"); page.locator(".tabbar").wait_for(); page.wait_for_timeout(500); go(Go(page)); page.wait_for_timeout(900)
                        page.screenshot(path=OUT / f"{key}.png"); report[key] = page.evaluate(MEASURE)
                    except Exception as e: report[key] = {"error": str(e).split("\n")[0][:160]}
                    context.close()
        browser.close()
    (OUT / "report.json").write_text(json.dumps(report, indent=1)); total = {}
    for key, r in report.items():
        found = {k: v for k, v in r.items() if v and k != "sizes"}
        for k, v in found.items(): total[k] = total.get(k, 0) + (len(v) if isinstance(v, list) else 1)
        if found: print(f"{key}  {json.dumps(found, ensure_ascii=False)[:900]}")
    print("\nTOTAL", json.dumps(total), "screens", len(report))
