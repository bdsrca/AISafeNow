from runtime import unpack, isolated, picture, check_worker, FULL
from playwright.sync_api import sync_playwright,expect,Error
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import tempfile,threading,json
isolated()
hits=[]
class Local(BaseHTTPRequestHandler):
 def do_GET(self):
  hits.append(self.headers['Host']);self.send_response(200);self.end_headers()
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Local)
threading.Thread(target=server.serve_forever,daemon=True).start()
def launch():
 global c,p,w,base
 c=pw.chromium.launch_persistent_context(tmp+'/profile',channel='chromium',headless=False,locale='fr-CA',timezone_id='America/Toronto',viewport={'width':1280,'height':720},ignore_default_args=['--disable-extensions'],args=['--disable-gpu','--ozone-platform=x11','--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * 127.0.0.1','--disable-extensions-except='+folder,'--load-extension='+folder])
 c.set_default_timeout(8000)
 w=c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker',timeout=30000)
 check_worker(w)
 base=w.url.rsplit('/',1)[0]+'/'
 p=c.new_page();home()
def home():
 p.goto(base+'settings.html');p.locator('.access').wait_for()
def go(id):
 if id=="groups":go("advanced")
 p.locator('[data-route='+id+']').click()
 expect(p.locator('.detail')).to_have_attribute('data-view',id)
def sets():return w.evaluate("chrome.declarativeNetRequest.getEnabledRulesets()")
def request(host,blocked):
 n=len(hits)
 try:q.goto('http://'+host+':'+str(server.server_port)+'/')
 except Error as exc:
  assert blocked and 'ERR_BLOCKED_BY_CLIENT' in str(exc)
  q.wait_for_timeout(220)
 else:assert not blocked
 assert any(x.startswith(host+':') for x in hits[n:])!=blocked
def select(region):
 p.locator('.region').select_option(region)
 expect(p.locator('.region')).to_have_value(region)
def confirm():p.locator('dialog button').last.click()
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 folder=tmp+'/ext';unpack(folder);launch()
 expect(p.locator('html')).to_have_attribute('lang','en')
 expect(p.locator('.region')).to_have_value('CA,US')
 assert p.locator('.region option').count()==3
 expect(p.locator('.days em')).to_have_text('1')
 assert len(sets())==7
 go('advanced');p.locator('.remoteSwitch').click();p.keyboard.press('Escape')
 expect(p.locator('.remoteSwitch')).to_have_attribute('aria-checked','false')
 home()
 # New installs default to updates on. The loopback fixture is offline.
 expect(p.locator('.auto')).to_have_attribute('aria-checked','true')
 p.locator('.auto').click()
 expect(p.locator('.auto')).to_have_attribute('aria-checked','false')
 p.locator('.auto').click();p.keyboard.press('Escape')
 expect(p.locator('.auto')).to_have_attribute('aria-checked','false')
 expect(p.locator('body')).to_contain_text('No updates yet')
 go('advanced')
 p.locator('.strict').click();p.keyboard.press('Escape')
 expect(p.locator('.strict')).to_have_attribute('aria-checked','false')
 q=c.new_page()
 rows=json.load(open('src/data.json'))['structuralRules']
 samples={}
 for r in rows:
  key=('global' if r['group']=='account' else 'US' if r['sourceId'].startswith('us-') else 'CA')+'_'+r['group']
  samples.setdefault(key,r['host']+'.signin.verify-identity-726.org')
 for host in samples.values():request(host,False)
 p.bring_to_front();p.locator('.strict').click();confirm()
 expect(p.locator('.strict')).to_have_attribute('aria-checked','true')
 assert len(sets())==14
 for host in samples.values():request(host,True)
 c.close();launch();assert len(sets())==14
 q=c.new_page()
 for region in ['US','CA','CA,US']:
  select(region)
  for k,h in samples.items():
   included=k.startswith('global') or k.split('_')[0] in region.split(',')
   request(h,included)
   request(h.replace('signin.verify-identity','verify.secure'),included)
 go('groups');p.locator('.group').first.click();confirm()
 expect(p.locator('.group').first).to_have_attribute('aria-checked','false')
 assert not any(x.endswith('_bank') for x in sets())
 home();go('advanced');p.locator('.strict').click()
 expect(p.locator('.strict')).to_have_attribute('aria-checked','false')
 assert not any(x.startswith('adv_') for x in sets())
 assert not w.evaluate("chrome.permissions.contains({permissions:['webNavigation']})")
 print('D03 D15 regions and advanced real request checks passed')
 if FULL:
  home();go('groups');p.locator('.group').first.click()
  expect(p.locator('.group').first).to_have_attribute('aria-checked','true')
  home();picture(p,"default-menu")
  w.evaluate("chrome.storage.local.get('protection').then(({protection})=>chrome.storage.local.set({protection:{...protection,days:1234}}))")
  for code in ['en','zh','fr','es']:
   home();go('about')
   if p.locator('.language').input_value()!=code:
    p.locator('.language').select_option(code)
    expect(p.locator('main>p[role=status]')).to_be_visible()
   expect(p.locator('html')).to_have_attribute('lang','zh-CN' if code=='zh' else code)
   home()
   expect(p.locator('.days em')).to_have_text('1234')
   picture(p,code+'-menu-home')
   go('advanced');picture(p,code+'-menu-advanced')
   go('family');picture(p,code+'-menu-family')
   p.go_back();expect(p.locator('[data-route=family]')).to_be_focused()
   p.go_back();expect(p.locator('[data-route=advanced]')).to_be_focused()
   p.set_viewport_size({'width':390,'height':760})
   picture(p,code+'-narrow')
   expect(p.locator('header button')).to_have_count(0)
   p.set_viewport_size({'width':1280,'height':720})
   if code in ('fr','es'):
    for screen in ['welcome','popup','links','exit','help']:
     p.set_viewport_size({'width':360,'height':600} if screen=='popup' else {'width':1280,'height':720})
     p.goto(base+screen+'.html')
     picture(p,code+'-'+screen)
  print('D04 D16 four languages, history focus, narrow layout and 1234-day fixture passed')
 c.close();server.shutdown();server.server_close()
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 folder=tmp+'/ext';unpack(folder);launch()
 original=sorted(sets())
 assert len(original)==7
 w.evaluate("""()=>{const d=chrome.declarativeNetRequest,fn=d.updateEnabledRulesets;self.hit=false;d.updateEnabledRulesets=async args=>{self.hit=true;d.updateEnabledRulesets=fn;throw Error('simulated rejection')}}""")
 p.locator('.region').select_option('US')
 p.wait_for_timeout(1100)
 assert w.evaluate('self.hit')
 assert original==sorted(sets())
 home()
 expect(p.locator('.region')).to_have_value('CA,US')
 print('D03 forced Chrome API rejection preserved all enabled rules and both regions')
 for region in ['US','CA']:
  select(region)
  home()
  expect(p.locator('.region')).to_have_value(region)
  picture(p,region+'-selected')
 c.close()
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 folder=tmp+'/ext';unpack(folder)
 for path in [Path(folder)/'ui.js',Path(folder)/json.loads((Path(folder)/'manifest.json').read_text())['background']['service_worker']]:
  s=path.read_text()
  expected=sum(b['region']=='US' for b in json.loads(Path('src/data.json').read_text())['brands'])
  assert expected>=10 and s.count('region:"US"')==expected
  path.write_text(s.replace('region:"US"','region:"unavailable"'))
 launch()
 expect(p.locator('.region')).to_have_value('CA')
 expect(p.locator('.region')).to_be_disabled()
 assert p.locator('.region option').count()==1
 picture(p,'CA-only-fixture')
 print('D16 separate copy with US coverage unavailable showed Canada only and disabled region selector')
 c.close()
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 folder=tmp+'/ext';unpack(folder);launch()
 go('about')
 tabs={}
 for screen in ['welcome','popup','warning','links','help','exit']:
  tab=c.new_page()
  tab.goto(base+screen+'.html')
  tab.locator('h1').wait_for()
  tabs[screen]=tab
 p.bring_to_front()
 for code in ['zh','fr','es','en']:
  strings=json.load(open('src/'+code+'.json'))
  p.locator('.language').select_option(code)
  expected='zh-CN' if code=='zh' else code
  expect(p.locator('h1')).to_have_text(strings['about'])
  for screen,tab in tabs.items():
   expect(tab.locator('html')).to_have_attribute('lang',expected)
   key={'popup':'off','warning':'expired'}.get(screen,screen)
   expect(tab.locator('h1')).to_have_text(strings[key])
   expect(tab).to_have_title(strings[key]+' · BlueWall')
  expect(tabs['links'].locator('body')).to_contain_text(strings['label_msca'])
  expect(tabs['help'].locator('summary').first).to_have_text(strings['h3'])
  expect(tabs['welcome'].locator('.language')).to_have_value(code)
 print('D04 live language switch on all seven extension pages passed')
 c.close()
