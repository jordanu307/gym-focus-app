"""Draws moves on one picture so you can look them over: start, middle and end of each.

  npm run dev                                                   (leave this running)
  python3 scripts/look_at_moves.py out.jpg hammer-curl curl-db  these exercises, stretches or warm-ups
  python3 scripts/look_at_moves.py out/ all                     every move, 24 to a picture
Options: --zoom=hand or foot, --turn=90, --pitch=10, --size=260, --across=2, --cycles=0,.2,.4,.6,.8, --female
"""
import base64, json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith("--")]; flags = dict((a[2:].split("=") + ["1"])[:2] for a in sys.argv[1:] if a.startswith("--"))
out, ids = Path(args[0]), args[1:]
options = {k: (json.loads("[" + ",".join(("0" + x if x.startswith(".") else x) for x in x0.split(",")) + "]") if k == "cycles" else x0 if k == "zoom" else True if k == "female" else float(x0)) for k, x0 in flags.items() if k != "per"}
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROME_PATH") or None, args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    page = browser.new_page(bypass_csp=True); page.set_default_timeout(600000); page.goto(os.getenv("DEV_URL", "http://localhost:5173") + "/privacy.html")
    if ids and ids[0] in ("all", "exercises", "stretches", "warmups"):
        every = page.evaluate("async () => (await import('/dev/sheet.js')).all()"); ids = sum(every.values(), []) if ids[0] == "all" else every[ids[0]]
    per = int(flags.get("per", 24 if len(ids) > 30 else 999))
    for n in range(0, len(ids), per):
        url = page.evaluate("async ([ids, o]) => (await import('/dev/sheet.js')).sheet(ids, o)", [ids[n:n + per], options])
        path = out if len(ids) <= per else out / f"{n // per + 1:02}.jpg"; path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(base64.b64decode(url.split(",")[1])); print(path)
    browser.close()
