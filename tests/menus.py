"""Walk the extension's own menus in each locale in an isolated Chrome profile."""
import json
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from runtime import check_worker, isolated, unpack

isolated()
routes = {
    "home": ("demoRun", "advanced", "about"),
    "advanced": ("groups", "block", "trust", "family"),
    "about": ("clear",),
}
with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    extension = Path(folder) / "extension"
    unpack(extension)
    browser = pw.chromium.launch_persistent_context(
        str(Path(folder) / "profile"), channel="chromium", headless=False,
        ignore_default_args=["--disable-extensions"],
        args=["--disable-gpu", "--ozone-platform=x11", "--disable-background-networking",
              "--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND",
              "--load-extension=" + str(extension), "--disable-extensions-except=" + str(extension)],
    )
    worker = browser.service_workers[0] if browser.service_workers else browser.wait_for_event("serviceworker")
    check_worker(worker)
    base = worker.url.rsplit("/", 1)[0] + "/"
    page = browser.new_page()
    page.goto(base + "settings.html")
    external_requests = []
    browser.on("request", lambda req: external_requests.append(req.url)
               if req.url.startswith(("https:", "http:")) else None)

    def walk(parent, strings):
        expect(page.locator(".detail")).to_have_attribute("data-view", parent)
        children = routes.get(parent, ())
        items = page.locator(".detail [data-route]")
        expect(items).to_have_count(len(children))
        actual = [item.get_attribute("data-route") for item in items.all()]
        assert sorted(actual) == sorted(children), (parent, actual, children)
        for child in children:
            item = page.locator(f'[data-route="{child}"]')
            expect(item).to_be_visible()
            assert strings[child] in item.get_attribute("aria-label")
            item.focus()
            item.press("Enter")
            expect(page.get_by_role("heading", level=1)).to_have_text(strings[child])
            walk(child, strings)
            page.locator(".back").click()
            expect(page.locator(".detail")).to_have_attribute("data-view", parent)

    for locale in ("en", "zh", "fr", "es"):
        strings = json.loads(Path(f"src/{locale}.json").read_text())
        page.goto(base + "settings.html")
        page.locator(".language").select_option(locale)
        expect(page.locator("html")).to_have_attribute("lang", "zh-CN" if locale == "zh" else locale)
        walk("home", strings)
        for screen in ("settings", "popup"):
            page.goto(base + screen + ".html")
            for name in ("linkcheck", "briefing"):
                link = page.get_by_role("link", name=strings[name], exact=True)
                expect(link).to_have_attribute("href", name + ".html")
                with browser.expect_page() as opened:
                    link.click()
                tool = opened.value
                expect(tool.get_by_role("heading", level=1)).to_have_text(strings[name])
                tool.close()

    page.goto(base + "linkcheck.html")
    strings = json.loads(Path("src/es.json").read_text())
    address = page.get_by_label(strings["previewInput"])
    check = page.get_by_role("button", name=strings["previewRun"])
    before = worker.evaluate("chrome.storage.local.get(null)")
    requests_before = len(external_requests)
    tabs_before = len(browser.pages)
    for url, expected in [
        ("https://tdbank-verify-account.net/?private=QA_QUERY", "previewOffline"),
        ("https://bit.ly/fictional", "previewShort"),
        ("https://alias:dummy@example.org/", "previewCredentials"),
        ("https://example.org/", "previewQuiet"),
        ("javascript:void(0)", "previewInvalid"),
    ]:
        address.fill(url)
        check.click()
        expect(page.get_by_role("status")).to_contain_text(strings[expected])
        expect(page.get_by_role("status")).not_to_contain_text("QA_QUERY")
    page.get_by_role("button", name=strings["previewClear"]).click()
    expect(address).to_have_value("")
    expect(page.get_by_role("status")).to_be_empty()
    page.goto(base + "briefing.html")
    expect(page.locator("article")).to_have_count(3)
    expect(page.locator(".briefingToggle")).to_have_attribute("aria-checked", "false")
    for link in page.locator("article a").all():
        assert link.get_attribute("href").startswith(("https://consumer.ftc.gov/consumer-alerts/",
            "https://www.cyber.gc.ca/en/alerts-advisories/", "https://github.com/cisagov/kev-data"))
        assert link.get_attribute("rel") == "noopener noreferrer"
    assert len(browser.pages) == tabs_before
    assert not any(url for url in external_requests[requests_before:]
                   if url != "https://raw.githubusercontent.com/bdsrca/AISafeNow/main/feeds/v4.json")
    after = worker.evaluate("chrome.storage.local.get(null)")
    for key in ["prefs", "warningTotal", "contacts", "personalLists"]:
        assert before.get(key) == after.get(key)
    assert "QA_QUERY" not in json.dumps(after)
    assert not worker.evaluate("chrome.permissions.contains({permissions:['webNavigation']})")
    print("D21 Menu audit passed in four languages, local link checks and opt-in briefing")
    browser.close()
