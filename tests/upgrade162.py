from runtime import unpack,isolated,check_worker
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import tempfile,json,zipfile,os,time
isolated()
previous=os.environ.get('SAFENOW_PREVIOUS_VERSION','1.6.2')
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 d=Path(tmp)/'ext'
 with zipfile.ZipFile(os.environ['SAFENOW_PREVIOUS_ZIP']) as z:
  assert z.testzip() is None and json.loads(z.read('manifest.json'))['version']==previous
  z.extractall(d)
 def launch():
  c=pw.chromium.launch_persistent_context(tmp+'/profile',channel='chromium',headless=False,ignore_default_args=['--disable-extensions'],args=['--disable-gpu','--ozone-platform=x11','--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * 127.0.0.1','--disable-extensions-except='+str(d),'--load-extension='+str(d)])
  w=c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
  c.pages[0].wait_for_timeout(850)
  return c,w
 c,w=launch()
 base=w.url.rsplit('/',1)[0]+'/'
 stamp=int(time.time()*1000)
 prefs=dict(schemaVersion=3,catalogVersion=previous,locale='fr',regions=['CA'],useList=True,disabledBrandIds=['td'],personalLists=dict(block=['local.example'],trust=['private.example'],watch=[]),contacts=[dict(name='A',phone='555-0100')])
 seed=dict(prefs=prefs,paused=['delivery'],onlineLists=False,listAttempt=stamp,installed=True,warningTotal=19)
 w.evaluate('seed=>chrome.storage.local.set(seed)',seed)
 c.close()
 # Replace files in the same directory, preserving Chromium extension ID and profile.
 import shutil
 shutil.rmtree(d);unpack(d)
 c,w=launch();check_worker(w)
 assert w.url.startswith(base)
 assert not any(p.url.endswith('welcome.html') for p in c.pages)
 p=c.new_page();p.goto(base+'settings.html');p.locator('.summary').wait_for()
 state=w.evaluate('chrome.storage.local.get(null)')
 for k in ('paused','onlineLists','listAttempt','warningTotal','installed'):assert state[k]==seed[k],k
 assert state['prefs']['catalogVersion']==json.loads(Path('src/data.json').read_text())['version']
 for k in ('locale','regions','disabledBrandIds','personalLists','contacts'):assert state['prefs'][k]==prefs[k],k
 assert len(w.evaluate('chrome.declarativeNetRequest.getDynamicRules()'))==1
 assert 'CA_delivery' not in w.evaluate('chrome.declarativeNetRequest.getEnabledRulesets()')
 assert not w.evaluate("chrome.permissions.contains({permissions:['webNavigation']})")
 print('D19 '+previous+' upgrade, saved preferences, list consent and cooldown retained')
 c.close()
