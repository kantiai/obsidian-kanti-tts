"""The real Obsidian: a new vault, the plugin turned on, commands chosen in the command palette. The workflow records the sound card."""
import json
import os
import pathlib
import shutil
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

top = pathlib.Path(__file__).resolve().parent.parent
home = pathlib.Path.home()
vault, out = home / "Tea", top / "out"
out.mkdir(exist_ok=True)
plugin = vault / ".obsidian/plugins/kanti-tts"
plugin.mkdir(parents=True)
for f in ("main.js", "manifest.json", "styles.css"):
    shutil.copy(top / "dist" / f, plugin)
(vault / ".obsidian/community-plugins.json").write_text('["kanti-tts"]')
(vault / ".obsidian/app.json").write_text('{"promptDelete": false}')
long_part = "\n\n".join(f"Step {n} is easy, and it takes only a short while to do." for n in range(1, 31))
(vault / "Two cups of tea.md").write_text(f"---\ntags: tea\n---\nYour parcel is next to the **plant**. See [[Kettle|the kettle]].\n\n- Pour the water slowly\n- Wait four minutes\n\n```\nnot this\n```\n\n{long_part}\n")
config = home / ".config/obsidian"
config.mkdir(parents=True, exist_ok=True)
(config / "obsidian.json").write_text(json.dumps({"vaults": {"0123456789abcdef": {"path": str(vault), "ts": 1, "open": True}}}))
began, marks = float(os.environ["BEGAN"]), open(out / "obsidian.times", "w")


def mark(what):
    print(f"{time.time() - began:.1f} {what}", file=marks, flush=True)


app = subprocess.Popen(["obsidian", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=9222"], stdout=open("obsidian.log", "w"), stderr=subprocess.STDOUT)
try:
    with sync_playwright() as p:
        for _ in range(40):
            time.sleep(1)
            try:
                browser = p.chromium.connect_over_cdp("http://127.0.0.1:9222")
                page = next(x for x in browser.contexts[0].pages if "index.html" in x.url)
                break
            except Exception:
                continue
        time.sleep(4)
        page.screenshot(path=str(out / "1-start.png"))
        trust = page.get_by_role("button", name="Trust")
        if trust.count():
            trust.first.click()
            time.sleep(2)
        for _ in range(3):
            page.keyboard.press("Escape")
        print("Obsidian", page.evaluate("navigator.userAgent"), "plugins:", page.evaluate("Object.keys(app.plugins.plugins)"))
        page.evaluate("app.workspace.openLinkText('Two cups of tea', '', false)")
        time.sleep(2)
        page.locator(".cm-content").first.click()

        def command(name, picture=None):
            page.keyboard.press("Control+p")
            time.sleep(.6)
            page.keyboard.type("Kanti " + name)
            time.sleep(.8)
            if picture:
                page.screenshot(path=str(out / picture))
            page.keyboard.press("Enter")

        page.keyboard.press("Control+Home")
        page.evaluate("app.workspace.activeEditor.editor.setCursor(3)")
        command("read selection", "2-palette.png")
        mark("short")
        time.sleep(6)
        command("export selection")
        time.sleep(1)
        page.screenshot(path=str(out / "2b-export.png"))
        for _ in range(60):
            time.sleep(1)
            if list(vault.rglob("*.wav")):
                break
        time.sleep(1)
        files = [f.name for f in vault.rglob("*.wav")]
        print("saved:", files, [f.stat().st_size for f in vault.rglob("*.wav")])
        assert len(files) == 1 and files[0].startswith("Two cups of tea audio")
        mark("window")
        page.evaluate("app.workspace.activeEditor.editor.setCursor(3)")
        command("read selection")
        time.sleep(5)
        command("read current")
        mark("long")
        time.sleep(4)
        page.screenshot(path=str(out / "3-reading.png"))
        longest = page.evaluate("""async () => { let worst = 0, last = performance.now(); const end = last + 8000
          while (last < end) { await new Promise(r => setTimeout(r, 5)); const now = performance.now(); worst = Math.max(worst, now - last); last = now } return worst }""")
        print(f"while it reads, the window waits {longest:.0f} ms at most")
        assert longest < 800  # one sentence at a time, on a slow test machine
        time.sleep(60)
        mark("end")
        command("stop")
        time.sleep(1)
        assert page.locator(".kanti-status-bar").inner_text() == "Kanti"
    print("Obsidian: PASS")
finally:
    app.terminate()
    print(open("obsidian.log").read()[-1500:])
