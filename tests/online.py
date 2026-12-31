"""Exercise the real worker with ephemeral trust and a loopback CORS server."""
from runtime import isolated, unpack, check_worker, VERSION
from playwright.sync_api import sync_playwright, expect
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json, ssl, threading, tempfile, subprocess, time

isolated()
requests = []
class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *args): pass
    def do_GET(self):
        requests.append((self.path, self.headers))
        payload = json.dumps(reply).encode()
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder = tmp + "/extension"
    unpack(folder)
    subprocess.run(["node","tests/keys.js",folder,"worker-"+VERSION+".js"],check=True)
    vectors = json.loads(Path(folder+"/vectors.json").read_text())
    reply = vectors["first"]
    subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes",
                    "-subj","/CN=raw.githubusercontent.com","-keyout",tmp+"/key",
                    "-out",tmp+"/cert"],check=True,stderr=subprocess.DEVNULL)
    server = ThreadingHTTPServer(("127.0.0.1",0), Fixture)
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.load_cert_chain(tmp+"/cert",tmp+"/key")
    server.socket = tls.wrap_socket(server.socket,server_side=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    c = pw.chromium.launch_persistent_context(tmp+"/profile",channel="chromium",
        headless=False,ignore_default_args=["--disable-extensions"],args=[
            "--disable-gpu","--ozone-platform=x11","--no-proxy-server",
            "--disable-background-networking","--ignore-certificate-errors",
            "--host-resolver-rules=MAP raw.githubusercontent.com 127.0.0.1:"+str(server.server_port)+", MAP * 127.0.0.1",
            "--disable-extensions-except="+folder,"--load-extension="+folder])
    w = c.service_workers[0] if c.service_workers else c.wait_for_event("serviceworker")
    check_worker(w)
    page = c.new_page()
    page.goto(w.url.rsplit("/",1)[0]+"/settings.html")
    switch = page.locator(".auto")
    expect(switch).to_have_attribute("aria-checked","true")
    def wait_for(expr):
        for _ in range(100):
            if w.evaluate(expr): return
            time.sleep(.1)
        raise AssertionError(("update failed",len(requests),w.evaluate("chrome.storage.local.get(['listError','listAttempt'])")))
    def check():
        w.evaluate("chrome.storage.local.remove('listAttempt')")
        page.evaluate("chrome.runtime.sendMessage({type:'state'})")
    wait_for("chrome.storage.local.get('listFloor').then(x=>x.listFloor?.version===1)")
    for _ in range(3): page.evaluate("chrome.runtime.sendMessage({type:'state'})")
    assert len(requests)==1
    assert requests[0][0]=="/bdsrca/AISafeNow/main/feeds/v4.json"
    assert not any(requests[0][1].get(k) for k in ["Cookie","Authorization","Referer"])
    reply = dict(vectors["next"],signature="")
    check()
    wait_for("chrome.storage.local.get('listError').then(x=>x.listError===true)")
    assert len(w.evaluate("chrome.declarativeNetRequest.getDynamicRules()"))==1
    reply = vectors["removed"]
    check()
    wait_for("chrome.storage.local.get('listFloor').then(x=>x.listFloor?.version===3)")
    assert not w.evaluate("chrome.declarativeNetRequest.getDynamicRules()")
    reply = vectors["consensus"]
    check()
    wait_for("chrome.storage.local.get('listFloor').then(x=>x.listFloor?.version==="+str(vectors["consensusVersion"])+")")
    rules=w.evaluate("chrome.declarativeNetRequest.getDynamicRules()")
    assert len(rules)==4
    for r in rules:
        assert w.evaluate('regex=>chrome.declarativeNetRequest.isRegexSupported({regex})',r['condition']['regexFilter'])['isSupported']
    for h in vectors["synthetic"]:
        assert w.evaluate('u=>chrome.declarativeNetRequest.testMatchOutcome({url:u,type:"main_frame"})',"https://"+h+"/")["matchedRules"]
        assert not w.evaluate('u=>chrome.declarativeNetRequest.testMatchOutcome({url:u,type:"main_frame"})',"https://www."+h+"/")["matchedRules"]
        assert not w.evaluate('u=>chrome.declarativeNetRequest.testMatchOutcome({url:u,type:"main_frame"})',"https://"+h+".example.org/")["matchedRules"]
    # A genuine top-level navigation must be blocked before DNS/HTTP.
    q=c.new_page()
    from playwright.sync_api import Error
    try:
        q.goto("https://"+vectors["synthetic"][0]+"/")
        raise AssertionError("consensus navigation not blocked")
    except Error as exc:
        assert "ERR_BLOCKED_BY_CLIENT" in str(exc)
    q.close()
    expect(switch).to_have_attribute("aria-checked","true")
    switch.click()
    expect(switch).to_have_attribute("aria-checked","false")
    check()
    page.wait_for_timeout(300)
    assert len(requests)==4
    c.close()
    server.shutdown()
    print("Signed online update, default fresh install, grouped v4 DNR, cooldown, bad signature, withdrawal and opt-out passed")
