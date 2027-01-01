from runtime import unpack,isolated,picture,check_worker,VERSION,OUT,FULL
"""Run in a dedicated Xvfb display only. Sends Tab / Return to Chrome's permission prompt."""
from playwright.sync_api import sync_playwright, Error, expect
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import ssl,subprocess,json
import ctypes as ct, tempfile, os, threading, time,zipfile
isolated()
x=ct.CDLL('libX11.so.6'); xt=ct.CDLL('libXtst.so.6')
x.XOpenDisplay.restype=ct.c_void_p
display=ct.c_void_p(x.XOpenDisplay(None));assert display
def prompt(p,grant):
 isolated()
 expect(p.locator("body")).to_have_attribute("data-consent","pending")
 p.wait_for_timeout(750)
 expect(p.locator("body")).to_have_attribute("data-consent","pending")
 assert p.evaluate("document.visibilityState")=="visible"
 focus=ct.c_ulong();revert=ct.c_int();x.XGetInputFocus(display,ct.byref(focus),ct.byref(revert));assert focus.value>1
 print("Native consent pending, page focus",p.evaluate("document.hasFocus()"))
 for key in ([23,36] if grant else [36]):
  for down in [1,0]:xt.XTestFakeKeyEvent(display,key,down,0)
  x.XFlush(display)
 expect(p.locator("body")).to_have_attribute("data-consent","finished")
 assert allow()==grant
 p.wait_for_timeout(300)
hits=[]
external=[]
held=[]
delay=False
class Site(BaseHTTPRequestHandler):
 def do_GET(self):
  hits.append(self.headers['Host']+self.path)
  self.send_response(200);self.end_headers();self.wfile.write(b'local')
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Site)
threading.Thread(target=server.serve_forever,daemon=True).start()
def local(h):return 'http://'+h+':'+str(server.server_port)+'/local'
remote='https://anydesk.com/en/downloads/windows'
device='https://login.microsoftonline.com/common/oauth2/deviceauth'
# This deeper fixture exercises the navigation warning without a static block.
bait='https://www.td.com.verify.fixture.example.org/'
def route(r):
 u=r.request.url
 if delay and u==remote:
  held.append(r);return
 if r.request.resource_type!='document' and u!='https://raw.githubusercontent.com/bdsrca/AISafeNow/main/feeds/v4.json':external.append(u)
 if u=='https://example.org/start':r.fulfill(status=302,headers={'location':device})
 else:r.fulfill(content_type='text/html',body='<iframe src="'+remote+'"></iframe>' if u.endswith('/frame') else 'fixture')
def launch():
 global c,w,base
 start=time.perf_counter()
 c=pw.chromium.launch_persistent_context(profile,ignore_https_errors=True,channel='chromium',locale="en-CA",timezone_id="America/Toronto",headless=False,ignore_default_args=['--disable-extensions'],viewport={'width':1280,'height':720},args=["--disable-gpu","--ozone-platform=x11","--force-device-scale-factor=1","--disable-background-networking",'--no-proxy-server','--host-resolver-rules=MAP login.microsoftonline.com 127.0.0.1:'+str(tls.server_port)+', MAP * 127.0.0.1','--disable-extensions-except='+d,'--load-extension='+d])
 c.set_default_timeout(15000)
 c.route('https://**/*',route)
 def audit(req):
  if req.url.startswith(('https://','http://')) and (req.service_worker or req.resource_type!='document') and req.url!='https://raw.githubusercontent.com/bdsrca/AISafeNow/main/feeds/v4.json':
   external.append('unexpected runtime network')
 c.on('request',audit)
 w=c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
 print(c.browser.version,'launch to worker ms',round(1000*(time.perf_counter()-start)))
 check_worker(w)
 base=w.url.rsplit('/',1)[0]+'/'
 c.pages[0].wait_for_timeout(400)
def goto(p,u):
 try:p.goto(u,wait_until='commit')
 except Error as e:
  if 'ERR_ABORTED' not in str(e):raise
def pause(p,u):
 start=time.perf_counter()
 goto(p,u)
 p.wait_for_url(base+'warning.html#*')
 expect(p.locator('bdi')).to_be_visible()
 print('warning ms',round((time.perf_counter()-start)*1000))
def shot(p,name):picture(p,name)
def allow():return w.evaluate("chrome.permissions.contains({permissions:['webNavigation']})")
def btn(p,label):return p.get_by_role('button',name=label,exact=True)

def confirm(p):
 p.locator('dialog').get_by_role('button',name='Confirm',exact=True).click()
def home(p):
 p.goto(base+"settings.html");p.locator(".access").wait_for()
def menu(p,id):
 home(p)
 if id in ("block","family","trust","groups"):p.locator('[data-route=advanced]').click()
 if id=="clear":p.locator('[data-route=about]').click()
 p.locator('[data-route="'+id+'"]').click()
 expect(p.locator('.detail')).to_have_attribute("data-view",id)
def localeTo(p,code):
 settings=p.url.startswith(base+"settings")
 p.locator("select.language").select_option(code)
 expect(p.locator("html")).to_have_attribute("lang","zh-CN" if code=="zh" else code)
 if settings:home(p)
def add(p,k,values):
 p.bring_to_front()
 menu(p,{3:'block',4:'trust',5:'family'}[k])
 row=p.locator('.detail')
 for i,v in enumerate(values):row.locator('.box input').nth(i).fill(v)
 row.locator('.box button').click();confirm(p)
 expect(p.get_by_text('Saved on this device',exact=True)).to_be_visible()
 p.wait_for_timeout(120)
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN=localhost','-keyout',tmp+'/key','-out',tmp+'/cert'],check=True,stderr=subprocess.DEVNULL)
 tls=ThreadingHTTPServer(('127.0.0.1',0),Site)
 sc=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);sc.load_cert_chain(tmp+'/cert',tmp+'/key')
 tls.socket=sc.wrap_socket(tls.socket,server_side=True)
 threading.Thread(target=tls.serve_forever,daemon=True).start()
 profile=tmp+'/profile';d=tmp+'/ext'
 unpack(d)
 launch()
 for attempt in range(100):
  if any(tab.url==base+'welcome.html' for tab in c.pages):break
  c.pages[0].wait_for_timeout(100)
 p=next(p for p in c.pages if p.url==base+'welcome.html')
 assert not allow()
 assert w.evaluate("chrome.storage.local.get('onlineLists').then(x=>x.onlineLists===true)")
 expect(p.get_by_text('Automatic blocklist updates are on.',exact=False)).to_be_visible()
 # The online suite separately checks default requests, signature and opt-out.
 # Disable network updates in this fixture before checking the offline UI.
 w.evaluate("chrome.storage.local.set({onlineLists:false,listError:false})")
 assert p.locator('.primary').bounding_box()['y']<664
 expect(p.locator('.bar .basic')).to_have_text('Basic blocking is on')
 expect(p.locator('.bar .basic')).to_have_class('basic basicOn')
 assert p.locator('.bar .basic').evaluate('e=>getComputedStyle(e).color')=='rgb(19, 91, 70)'
 expect(p.locator('.bar .official')).to_have_text('BlueWall website')
 expect(p.locator('.bar .official')).to_have_attribute('href','https://getbluewall.github.io/')
 expect(p.locator('.bar .official')).to_have_attribute('rel','noopener noreferrer')
 shot(p,'en-welcome')
 expect(p.locator('header button')).to_have_count(0)
 localeTo(p,'zh')
 expect(p.locator('.bar .official')).to_have_text('BlueWall 官网')
 shot(p,'zh-welcome')
 for locale,label in [('fr','Site officiel BlueWall'),('es','Sitio oficial de BlueWall')]:
  localeTo(p,locale)
  expect(p.locator('.bar .official')).to_have_text(label)
 localeTo(p,'en')
 p.close()
 p=c.new_page();p.goto(base+'popup.html');expect(p.locator('.status div.metric span')).to_have_text(['Active rules','331','Warnings shown','0'])
 expect(p.locator('.status strong')).to_have_text('Protection level')
 expect(p.locator('.status a span')).to_have_text(['Blocklist','Not available yet'])
 expect(p.locator('details')).to_have_count(0)
 with open('src/data.json') as source: packaged=json.load(source)['release']['packagedAt']
 expect(p.locator('footer')).to_have_text(f'BlueWall {VERSION} · {packaged}')
 assert p.locator('footer').evaluate('e=>{const r=document.createRange();r.selectNodeContents(e);return r.getClientRects().length===1}')
 expect(p.locator('.quickCheck')).to_have_count(0)
 shot(p,'en-basic')
 p.goto(base+'settings.html');p.on('dialog',lambda d:d.accept())
 assert p.evaluate("chrome.runtime.sendMessage({type:'continue',url:'https://example.org/'})") is None
 p.locator('.access').click();p.locator('[data-level=Recommended]').click();prompt(p,False);assert not allow()
 # Diagnose actual native support before checking the aggregated self-test.
 extra=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {defaultProtection} from './src/default-protection.js';import d from './src/data.json' with {type:'json'};console.log(JSON.stringify(defaultProtection(d)))"],text=True))
 for row in extra:
  supported=w.evaluate('regex=>chrome.declarativeNetRequest.isRegexSupported({regex})',row['rule']['condition']['regexFilter'])
  match=w.evaluate('url=>chrome.declarativeNetRequest.testMatchOutcome({url,type:"main_frame"})',row['example'])
  if not supported['isSupported'] or dict(ruleId=row['rule']['id'],rulesetId=row['set']) not in match['matchedRules']:
   print('D20 rule',row['rule']['id'],'supported',supported,'match',match,flush=True)
   raise AssertionError('native static rule failure')
 compound_rule=next(row for row in extra if 'requestDomains' in row['rule']['condition'])
 fixture_host=compound_rule['example'].split('/')[2].removesuffix('.net')
 rule_match=dict(ruleId=compound_rule['rule']['id'],rulesetId=compound_rule['set'])
 for suffix in compound_rule['rule']['condition']['requestDomains']:
  url=f'https://{fixture_host}.{suffix}:8443/'
  assert rule_match in w.evaluate('url=>chrome.declarativeNetRequest.testMatchOutcome({url,type:"main_frame"})',url)['matchedRules']
 for url in [f'https://{fixture_host}.ca/',f'https://{fixture_host}.net./',
             f'https://{fixture_host}.net:8443@example.net/',f'https://{fixture_host}.net.example.org/']:
  assert rule_match not in w.evaluate('url=>chrome.declarativeNetRequest.testMatchOutcome({url,type:"main_frame"})',url)['matchedRules']
 menu(p,'demoRun')
 expect(p.locator('.checkRow[data-status=demoOff]')).to_have_count(10)
 expect(p.locator('.checkRow[data-status=demoPass]')).to_have_count(1)
 add(p,4,['demo.example'])
 add(p,3,['demo.example'])
 assert len(w.evaluate('chrome.declarativeNetRequest.getDynamicRules()'))==1
 c.close();launch()
 assert not any('welcome.html' in a.url for a in c.pages)
 p=c.new_page();p.goto(base+'settings.html');p.on('dialog',lambda d:d.accept())
 q=c.new_page()
 try:q.goto(local('demo.example'));raise AssertionError('DNR missed')
 except Error as e:assert 'ERR_BLOCKED_BY_CLIENT' in str(e),str(e)
 q.wait_for_timeout(400)
 assert not hits
 assert sorted(w.evaluate('chrome.declarativeNetRequest.getEnabledRulesets()'))==['CA_bank','CA_delivery','CA_gov','US_bank','US_delivery','US_gov','global_account']
 for row in json.load(open('src/data.json'))['structuralRules']:
  group=('global' if row['group']=='account' else 'US' if row['sourceId'].startswith('us-') else 'CA')+'_'+row['group']
  rule=next(x for x in json.load(open(d+'/rules/'+group+'.json')) if x['id']==row['ruleId'])
  assert w.evaluate('regex=>chrome.declarativeNetRequest.isRegexSupported({regex})',rule['condition']['regexFilter'])['isSupported']
  match=w.evaluate('url=>chrome.declarativeNetRequest.testMatchOutcome({url,type:"main_frame"})',local(row['host']+'.verify.secure-726.org'))
  assert match['matchedRules']==[dict(ruleId=row['ruleId'],rulesetId=group)]
 extra=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {defaultProtection} from './src/default-protection.js';import d from './src/data.json' with {type:'json'};console.log(JSON.stringify(defaultProtection(d)))"],text=True))
 for row in extra:
  assert w.evaluate('regex=>chrome.declarativeNetRequest.isRegexSupported({regex})',row['rule']['condition']['regexFilter'])['isSupported']
  match=w.evaluate('url=>chrome.declarativeNetRequest.testMatchOutcome({url,type:"main_frame"})',row['example'])
  assert dict(ruleId=row['rule']['id'],rulesetId=row['set']) in match['matchedRules']
 for h in ['login.microsoftonline.com','www.canada.ca','www.td.com','paypal.com','chatgpt.com','claude.ai','perplexity.ai','deepseek.com','x.ai','grok.com','mistral.ai','midjourney.com','cursor.com','translate.goog','github.io']:
  assert not w.evaluate('url=>chrome.declarativeNetRequest.testMatchOutcome({url,type:"main_frame"})','https://'+h+'/')['matchedRules']
 print('D20 All 331 production rules supported and matched in Chrome')
 hosts=[r['host'] for r in json.load(open('src/data.json'))['structuralRules']]
 for h in hosts:
  u=local(h+'.verify.secure-726.org')
  try:q.goto(u);raise AssertionError('missing structural block')
  except Error as e:assert 'ERR_BLOCKED_BY_CLIENT' in str(e),str(e)
  q.wait_for_timeout(220)
 assert not hits
 print('34 structural blocks, server requests',len(hits))
 # Embedded-domain rules now cover some of the old .verify neighbors.
 # Use a non-access label to exercise the allowed neighbor boundary.
 for h in [x+'.docs.company.org' for x in hosts]+['easyweb.td.com','other.easyweb.td.com.verify.secure-726.org']:
  q.goto(local(h)+'/easyweb.td.com.verify.secure-726.org')
 assert len([x for x in hits if '/local/' in x])==len(hosts)+2
 menu(p,'groups');p.locator('.group').first.click();confirm(p)
 expect(p.locator('.group').first).to_have_attribute('aria-checked','false')
 welcome=c.new_page();welcome.goto(base+'welcome.html')
 expect(welcome.locator('.bar .basic')).not_to_have_class('basic basicOn')
 assert welcome.locator('.bar .basic').evaluate('e=>getComputedStyle(e).color')!='rgb(19, 91, 70)'
 welcome.close()
 q.goto(local('easyweb.td.com.verify.secure-726.org')+'/paused')
 assert len(w.evaluate('chrome.declarativeNetRequest.getDynamicRules()'))==1
 p.locator('.group').first.click()
 expect(p.locator('.group').first).to_have_attribute('aria-checked','true')
 print('structural controls and neighbors passed')
 for h in ['sub.demo.example','notdemo.example']:q.goto(local(h))
 assert len([v for v in hits if v.endswith('/local')])==2
 p.bring_to_front();menu(p,'block');btn(p,'Remove').click();confirm(p);p.wait_for_timeout(250)
 q.goto(local('demo.example'));assert any(h.startswith('demo.example:') for h in hits)
 print('restart, DNR and exact hosts passed')
 p.bring_to_front();home(p);p.locator('.access').click();p.locator('[data-level=Recommended]').click();prompt(p,True);assert allow()
 print('granted',w.evaluate('chrome.permissions.getAll()'))
 expect(p.locator('.access')).to_have_attribute('data-current','levelRecommended')
 menu(p,'demoRun')
 before=w.evaluate("chrome.storage.local.get(['warningTotal','prefs','listAttempt'])")
 for _ in range(2):
  p.locator('.selfTest').click()
  expect(p.locator('.checkRow[data-status=demoPass]')).to_have_count(9)
 assert w.evaluate("chrome.storage.local.get(['warningTotal','prefs','listAttempt'])")==before
 assert p.locator('.selfResults').evaluate("el=>getComputedStyle(el).position==='static' && el.getBoundingClientRect().top>=document.querySelector('.selfTest').getBoundingClientRect().bottom")
 shot(p,'self-test')
 # Observe actual browser action title and badge, plus packaged frames.
 def badge():
  return w.evaluate("async()=>{const tabs=await chrome.tabs.query({});return Promise.all(tabs.map(t=>chrome.action.getBadgeText({tabId:t.id})))}")
 def titles():
  return w.evaluate("async()=>{const tabs=await chrome.tabs.query({});return Promise.all(tabs.map(t=>chrome.action.getTitle({tabId:t.id})))}")
 p.locator('.pulsePreview').click()
 for _ in range(20):
  if 'BlueWall · Demo' in titles():break
  p.wait_for_timeout(50)
 assert 'BlueWall · Demo' in titles() and 'ON' not in badge()
 p.wait_for_timeout(1400)
 assert 'BlueWall · Demo' not in titles()
 q.bring_to_front();q.goto('https://www.td.com/')
 for _ in range(20):
  if 'BlueWall protection is on' in titles():break
  q.wait_for_timeout(50)
 assert 'BlueWall protection is on' in titles() and 'ON' not in badge()
 q.wait_for_timeout(1400)
 assert 'BlueWall protection is on' not in titles()
 q.reload();q.wait_for_timeout(200)
 assert 'BlueWall protection is on' not in titles()
 q.goto('https://example.org/');q.wait_for_timeout(200)
 assert 'BlueWall protection is on' not in titles()
 q.wait_for_timeout(7500)
 q.goto('https://www.td.com/')
 for _ in range(20):
  if 'BlueWall protection is on' in titles():break
  q.wait_for_timeout(50)
 assert 'BlueWall protection is on' in titles()
 q.goto('https://example.org/');q.wait_for_timeout(1400)
 assert 'BlueWall protection is on' not in titles() and 'ON' not in badge()
 home(p)
 p.locator('.access').click();shot(p,'level-picker')
 p.locator('[data-level=Advanced]').click()
 expect(p.locator('.access')).to_have_attribute('data-current','levelAdvanced')
 menu(p,'advanced')
 opt=p.locator('.aiToggle')
 expect(opt).to_have_attribute('aria-checked','false')
 opt.click();p.keyboard.press('Escape')
 expect(opt).to_have_attribute('aria-checked','false')
 opt.click();confirm(p);expect(opt).to_have_attribute('aria-checked','true')
 q.goto('https://verify-wallet-729143.net/')
 for _ in range(30):
  if '?' in badge():break
  p.wait_for_timeout(100)
 assert '?' in badge() and q.url=='https://verify-wallet-729143.net/'
 p.bring_to_front();opt.click();expect(opt).to_have_attribute('aria-checked','false')
 assert '?' not in badge()
 home(p)
 q.bring_to_front();pause(q,remote)
 for _ in range(20):
  if '!' in badge():break
  q.wait_for_timeout(50)
 assert '!' in badge() and '?' not in badge()
 btnContinue=btn(q,'I arranged this. Continue once')
 expect(btnContinue).to_be_disabled()
 assert not q.evaluate("chrome.runtime.sendMessage({type:'continue'})")
 q.wait_for_function("()=>chrome.storage.local.get('warningTotal').then(x=>x.warningTotal===1)")
 q.reload();expect(btnContinue).to_be_visible()
 expect(btnContinue).to_be_enabled(timeout=8000)
 assert w.evaluate("chrome.storage.local.get('warningTotal').then(x=>x.warningTotal)") == 1
 q.goto(base+'exit.html')
 p.bring_to_front();p.locator('.access').click();p.locator('[data-level=Recommended]').click()
 expect(p.locator('.access')).to_have_attribute('data-current','levelRecommended')
 add(p,4,['anydesk.com'])
 # Stop the real service worker and let the navigation wake it.
 cd=c.browser.new_browser_cdp_session()
 target=next(t for t in cd.send('Target.getTargets')['targetInfos'] if t['url']==base+'worker-'+VERSION+'.js')
 cd.send('Target.closeTarget',{'targetId':target['targetId']})
 p.wait_for_timeout(300)
 assert all(t['targetId']!=target['targetId'] for t in cd.send('Target.getTargets')['targetInfos'])
 pause(q,remote+'?code=PRIVATE&sentinel=QA_QUERY#QA_FRAGMENT')
 w=c.service_workers[-1];shot(q,'en-remote')
 expect(q.locator('a.officialAction')).to_have_attribute('href','https://anydesk.com/')
 expect(q.locator('a.officialAction')).to_have_attribute('target','_self')
 state=str(w.evaluate('Promise.all([chrome.storage.session.get(null),chrome.storage.local.get(null)])'))
 for needle in ['PRIVATE','QA_QUERY','QA_FRAGMENT']:assert needle not in state
 btn(q,'I arranged this. Continue once').click()
 q.wait_for_url(remote);q.wait_for_timeout(300);assert q.url==remote
 q.evaluate("history.pushState(null,'','?step=2')")
 q.wait_for_timeout(250)
 assert q.url==remote+'?step=2'
 q.reload(wait_until='commit');q.wait_for_url(base+'warning.html#*')
 if FULL:
  original=q.url
  delay=True
  btn(q,'I arranged this. Continue once').click(no_wait_after=True)
  p.wait_for_timeout(250)
  assert len(held)==1
  delay=False
  other=c.new_page()
  pause(other,remote)
  other.close()
  p.wait_for_timeout(31000)
  held.pop().fulfill(content_type='text/html',body='delayed fixture')
  q.wait_for_function("old=>location.href!==old && location.href.includes('/warning.html#')",arg=original,timeout=6000)
  expect(q.locator('bdi')).to_be_visible()
  print('30 second expiry and cross-tab isolation passed')
  w=c.service_workers[-1]
 btn(q,'Leave this page').click();q.wait_for_url(base+'exit.html')
 pause(q,bait);shot(q,'en-warning')
 assert not q.get_by_text('Continue once',exact=False).count()
 q.reload();expect(q.locator('bdi')).to_be_visible()
 stolen=c.new_page();stolen.goto(q.url);expect(stolen.locator('h1')).to_contain_text('expired');stolen.close()
 assert not q.locator('button').filter(has_text='Continue once').count()
 q.locator('.primary').first.press('Enter');q.wait_for_url(base+'exit.html')
 q.go_back(wait_until='commit');q.wait_for_timeout(500)
 assert q.url.startswith(base+'warning.html') or q.url.startswith(base+'exit.html')
 print('back destination',q.url.split('#')[0].rsplit('/',1)[-1])
 for u in ['https://anydesk.com/blog','https://example.org/frame','https://login.microsoftonline.com/common/login']:
  q.goto(u);q.wait_for_timeout(180);assert q.url==u
 pause(q,'https://example.org/start')
 expect(q.locator('h1')).to_contain_text('signing in');shot(q,'en-device')
 for locale in ['en','zh']:
  if locale=='zh':
   localeTo(p,'zh')
   pause(q,remote);shot(q,'zh-remote');pause(q,bait);shot(q,'zh-warning')
   pause(q,device);shot(q,'zh-device')
  q.goto(base+'help.html');q.locator('summary').first.click();shot(q,locale+'-help')
  q.set_viewport_size(dict(width=360,height=600));q.goto(base+'popup.html')
  expect(q.locator('h1')).to_contain_text('已开启' if locale=='zh' else 'are on')
  shot(q,locale+'-popup');q.set_viewport_size(dict(width=1280,height=720))
 if FULL:
  for loc in ('fr','es'):
   localeTo(p,loc)
   for target,label in [(remote,'remote'),(bait,'warning'),(device,'device')]:
    pause(q,target);shot(q,loc+'-'+label)
  for loc in ('en','zh','fr','es'):
   localeTo(p,loc)
   copy=json.loads(open('src/'+loc+'.json').read())
   for target,reason in [('usps-redelivery.example.org','PARCEL'),('cra.example.org/refund','TAX'),('zelle-accept-transfer.example.org','TRANSFER'),('chatgpt-installer.net','UNSAFE_INSTALL'),('micros0ft-login.com','VERIFY_ADDRESS')]:
    pause(q,'https://'+target+'?QA_QUERY#QA_FRAGMENT')
    expect(q.locator('h1')).to_have_text(copy[reason])
    expect(q.locator('body')).to_contain_text(copy[reason+'_HELP'])
    assert not q.locator('button').filter(has_text=copy['continue']).count()
    assert 'QA_QUERY' not in str(w.evaluate("chrome.storage.session.get(null)"))
    shot(q,loc+'-'+reason.lower())
  print('D17 localized parcel, tax and transfer reminders passed')
 localeTo(p,'en')
 if FULL:
  menu(p,'advanced');p.locator('.remoteSwitch').click();confirm(p)
  expect(p.locator('.remoteSwitch')).to_have_attribute('aria-checked','false')
  q.goto(remote);q.wait_for_timeout(400);assert q.url==remote
  pause(q,device)
  p.locator('.remoteSwitch').click()
  expect(p.locator('.remoteSwitch')).to_have_attribute('aria-checked','true')
  tabs=[c.new_page() for _ in range(5)]
  sessions=[c.new_cdp_session(tab) for tab in tabs]
  start=time.perf_counter()
  # Keep the foreground tab loading while the other four finish.
  slow=[]
  tabs[-1].route(remote,lambda route:slow.append(route))
  tabs[-1].evaluate("url=>{setTimeout(()=>location.href=url,0)}",remote)
  for channel in sessions[:-1]:channel.send('Page.navigate',{'url':remote})
  for t in tabs[:-1]:expect(t.locator('bdi')).to_contain_text('anydesk.com')
  assert len(slow)==1
  print('four warnings before fifth response ms',round(1000*(time.perf_counter()-start)))
  slow.pop().fulfill(content_type='text/html',body='slow fixture')
  expect(tabs[-1].locator('bdi')).to_contain_text('anydesk.com')
  assert tabs[-1].evaluate('document.visibilityState')=='visible'
  print('five tabs visible ms',round(1000*(time.perf_counter()-start)))
  for t in tabs:t.close()
 add(p,5,['Alex','555-0100'])
 p.bring_to_front()
 c.set_offline(True)
 q.goto(base+'help.html');btn(q,'Alex · Show phone number').wait_for();shot(q,'contact-hidden')
 assert '555-0100' not in q.locator('body').inner_text()
 assert '555-0100' not in str(w.evaluate('chrome.storage.session.get(null)'))
 btn(q,'Alex · Show phone number').click();expect(q.locator('.number')).to_contain_text('555-0100')
 q.reload();q.locator('summary').first.click();shot(q,'offline-en-help')
 localeTo(p,'zh')
 q.reload();q.locator('summary').first.click();shot(q,'offline-zh-help')
 c.set_offline(False)
 pause(q,device)
 pause(q,remote)
 expect(q.locator('header button')).to_have_count(0)
 new=cd.send('Target.createTarget',{'url':'about:blank','newWindow':True})
 p.wait_for_timeout(300)
 r=c.pages[-1];assert r!=q
 pause(r,bait)
 r.evaluate("document.body.style.zoom='200%'")
 assert r.evaluate('document.documentElement.scrollWidth<=innerWidth')
 r.evaluate("document.body.style.zoom='100%'")
 expect(q.locator('bdi')).to_contain_text('anydesk.com')
 for width in [360,640]:
  r.set_viewport_size({'width':width,'height':720})
  assert r.evaluate('document.documentElement.scrollWidth<=innerWidth')
 goto(q,remote);goto(q,'https://example.org/quiet');q.wait_for_timeout(400)
 assert q.url.endswith('/quiet')
 closing=c.new_page();goto(closing,remote);closing.close()
 p.wait_for_function("async()=>Object.keys(await chrome.storage.session.get(null)).length<=1",timeout=5000)
 localeTo(p,'en')
 p.bring_to_front()
 p.locator('.access').click();p.locator('[data-level=Basic]').click();confirm(p)
 expect(p.locator('.access')).to_have_attribute('data-current','levelBasic')
 p.wait_for_function("async()=>!(await chrome.permissions.contains({permissions:['webNavigation']})) && !Object.keys(await chrome.storage.session.get(null)).length",timeout=5000)
 assert not allow() and not w.evaluate('chrome.storage.session.get(null)')
 q.goto(remote);q.wait_for_timeout(300);assert q.url==remote
 add(p,3,['demo.example'])
 p.bring_to_front();home(p);p.locator('.access').click();p.locator('[data-level=Recommended]').click()
 if not allow():prompt(p,True)
 assert allow()
 if FULL:
  w.evaluate('''url=>{chrome.webNavigation.onCommitted.addListener(function drop(e){
   if(e.url!==url||e.frameId!==0)return
   chrome.webNavigation.onCommitted.removeListener(drop)
   chrome.permissions.remove({permissions:['webNavigation']})
  })}''',remote)
  goto(q,remote);p.wait_for_timeout(500)
  assert not allow() and q.url==remote and not w.evaluate('chrome.storage.session.get(null)')
  print('revoked during navigation')
  p.bring_to_front();p.reload();p.locator('.access').click();p.locator('[data-level=Recommended]').click()
  if not allow():prompt(p,True)
  assert allow()
 menu(p,'clear');p.locator('.danger').click();confirm(p);confirm(p);p.wait_for_timeout(400)
 assert not allow()
 # The signed-list request cooldown is not browsing data; it survives a reset.
 cleared=w.evaluate('chrome.storage.local.get(null)')
 assert set(cleared)<= {'installed','protection','listAttempt'}
 assert cleared.get('listAttempt')==before.get('listAttempt')
 assert not w.evaluate('chrome.declarativeNetRequest.getDynamicRules()')
 q.goto(base+'popup.html')
 menu(p,'groups')
 p.locator('.group').first.wait_for()
 for item in p.locator('.group').all():
  item.click();confirm(p);expect(item).to_have_attribute('aria-checked','false')
 home(p);shot(p,"paused-days")
 q.reload();expect(q.locator('h1')).to_contain_text('No automatic');shot(q,'empty')
 await_failure=p.evaluate("chrome.storage.local.set({prefs:{schemaVersion:999}})")
 q.reload();expect(q.locator('h1')).to_contain_text('attention');shot(q,'fault')
 c.close();server.shutdown();tls.shutdown();server.server_close();tls.server_close()
 assert not external,external
 print('Browser assertions passed')
