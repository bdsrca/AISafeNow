"""D07–10. Temporary offline test page and keys in a disposable copy only."""
from runtime import isolated,unpack,check_worker
from playwright.sync_api import sync_playwright
import json,subprocess,tempfile
from pathlib import Path
isolated()
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 folder=tmp+'/extension';unpack(folder)
 subprocess.run(['node','tests/keys.js',folder],check=True)
 v=json.loads(Path(folder+'/vectors.json').read_text())
 c=pw.chromium.launch_persistent_context(tmp+'/profile',channel='chromium',headless=False,ignore_default_args=['--disable-extensions'],args=['--disable-gpu','--ozone-platform=x11','--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * 127.0.0.1','--disable-extensions-except='+folder,'--load-extension='+folder])
 w=c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
 check_worker(w)
 page=c.new_page()
 page.goto(w.url.rsplit('/',1)[0]+'/audit.html')
 page.wait_for_timeout(750)
 def run(bundle,enabled=True,regions=("CA","US")):
  return page.evaluate("([trust,on,areas])=>audit(trust,on,areas)",[dict(v['trust'],bundle=bundle),enabled,regions])
 def ids():return sorted(r['id'] for r in w.evaluate('chrome.declarativeNetRequest.getDynamicRules()'))
 w.evaluate("chrome.declarativeNetRequest.updateDynamicRules({addRules:[{id:100001,action:{type:'block'},condition:{urlFilter:'||example.org^',resourceTypes:['main_frame']}}]})")
 bad=dict(v['first'],signature='')
 assert run(bad)['status']=='invalidList' and ids()==[100001]
 result=run(v['first'])
 assert result['status']=='active' and ids()==[100001,1100000000]
 assert run(v['first'],False,['US'])['count']==0 and ids()==[100001]
 assert run(v['first'],False,['CA'])['count']==1 and ids()==[100001,1100000000]
 assert run(bad)['status']=='fallback' and ids()==[100001,1100000000]
 assert w.evaluate("chrome.storage.local.get(['listActive','listFloor','listChecked'])")=={}
 assert w.evaluate("chrome.storage.session.get('listFloor').then(x=>x.listFloor.version)")==1
 assert run(v['next'],False)['checked']==result['checked'] and ids()==[100001,1100000000]
 assert run(v['next'])['checked']>result['checked']
 for h,blocked in [('next-qa-only.org:8123',True),('sub.next-qa-only.org',False),('othernext-qa-only.org',False)]:
  matched=w.evaluate("h=>chrome.declarativeNetRequest.testMatchOutcome({url:'https://'+h+'/',type:'main_frame'})",h)
  assert bool(matched['matchedRules'])==blocked
 w.evaluate('chrome.declarativeNetRequest.updateDynamicRules({removeRuleIds:[100001]})')
 assert ids()==[1100000000]
 assert run(v['removed'],False)['count']==0 and not ids()
 assert run(v['first'])['count']==0 and not ids()
 c.close()
 print('D07 D08 signed fixtures and independent dynamic rule IDs passed')
