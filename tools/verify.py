"""Headless-browser verification of the character showroom.

Loads the page, waits until all 43 models are ready, captures an overview
screenshot plus one close-up per model, and dumps a JSON report with
console errors, load errors and animation-clip names.

Usage: venv python tools/verify.py [port]
"""
import json
import os
import sys

from playwright.sync_api import sync_playwright

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots")
os.makedirs(OUT, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1600, "height": 1000}, device_scale_factor=2)

    console = []
    page.on("console", lambda m: console.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: console.append(f"pageerror: {e}"))

    page.goto(f"http://localhost:{PORT}/index.html")
    page.wait_for_function("window.SHOWROOM_READY === true", timeout=240000)
    page.wait_for_timeout(1200)
    page.screenshot(path=os.path.join(OUT, "showroom-overview.png"))

    names = page.evaluate("window.showroom.names")
    report = {
        "console": console,
        "loadErrors": page.evaluate("window.showroom.errors"),
        "textureFallbacks": page.evaluate("window.showroom.textureFallbacks()"),
        "clips": {n: page.evaluate(f"window.showroom.clips({json.dumps(n)})") for n in names},
    }

    # clean close-ups: no HUD, no floating labels
    page.evaluate("document.getElementById('hud').style.display = 'none'")
    page.evaluate("window.showroom.setLabels(false)")

    for name in names:
        page.evaluate(f"window.showroom.focus({json.dumps(name)})")
        page.wait_for_timeout(1700)
        page.screenshot(path=os.path.join(OUT, f"{name}.png"))

    page.evaluate("document.getElementById('hud').style.display = ''")
    page.evaluate("window.showroom.setLabels(true)")
    page.evaluate("window.showroom.reset()")
    page.wait_for_timeout(1700)
    page.screenshot(path=os.path.join(OUT, "showroom-reset.png"))

    with open(os.path.join(OUT, "report.json"), "w") as f:
        json.dump(report, f, indent=1)

    browser.close()

print(f"console messages: {len(console)}")
for line in console[:20]:
    print(" ", line)