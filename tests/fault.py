"""Damage isolated copies or settings only. Never stage these as candidates."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
from playwright.sync_api import sync_playwright, expect
from runtime import unpack, check_worker, isolated

isolated()
with sync_playwright() as pw:
    for scenario in ("missing group", "worker initialization"):
        with TemporaryDirectory() as temp:
            folder = Path(temp) / "extension"
            unpack(folder)
            if scenario == "missing group":
                file = folder / "manifest.json"
                manifest = json.loads(file.read_text())
                removed=manifest["declarative_net_request"]["rule_resources"].pop(1)
                removed_count=len(json.loads((folder/removed["path"]).read_text()))
                file.write_text(json.dumps(manifest))
            for seed in ([True, False] if scenario == "worker initialization" else [False]):
                context = pw.chromium.launch_persistent_context(
                    Path(temp) / "profile", channel="chromium", headless=False,
                    locale="en-CA", ignore_default_args=["--disable-extensions"],
                    args=["--disable-gpu","--ozone-platform=x11","--disable-background-networking", "--no-proxy-server",
                          "--host-resolver-rules=MAP * 127.0.0.1",
                          "--disable-extensions-except="+str(folder), "--load-extension="+str(folder)])
                try:
                    worker = (context.service_workers or [context.wait_for_event("serviceworker")])[0]
                    check_worker(worker)
                    page = context.new_page()
                    page.goto(worker.url.rsplit('/',1)[0]+"/popup.html")
                    if seed:
                        expect(page.locator("h1")).to_contain_text("reminders are off")
                        worker.evaluate("chrome.storage.local.set({paused:['unknown-group']})")
                    else:
                        state = page.evaluate("chrome.runtime.sendMessage({type:'state'})")
                        assert state["broken"] and state["basic"] == (331-removed_count if scenario=="missing group" else 331)
                        expect(page.locator("h1")).to_contain_text("attention")
                        expect(page.locator(".primary")).to_have_text("See what’s wrong")
                        print("Fault message verified", scenario)
                finally:
                    context.close()
