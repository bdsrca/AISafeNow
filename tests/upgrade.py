from runtime import unpack,isolated,picture,check_worker,VERSION,OUT,FULL
"""Real same-directory unpacked upgrade, isolated profile. No live sites."""
import json,os,tempfile,zipfile,ctypes as ct
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
isolated()
exe=os.getenv("CHROME_TEST")
def launch():
 c=pw.chromium.launch_persistent_context(tmp+"/profile",channel=None if exe else "chromium",executable_path=exe,locale="en-CA",timezone_id="America/Toronto",headless=False,no_viewport=True,ignore_default_args=["--disable-extensions"],args=["--disable-gpu","--ozone-platform=x11","--force-device-scale-factor=1","--disable-background-networking","--no-proxy-server","--host-resolver-rules=MAP * 127.0.0.1","--disable-extensions-except="+d,"--load-extension="+d])
 c.set_default_timeout(9000)
 w=c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
 c.pages[0].wait_for_timeout(700)
 return c,w
def snap(name):
 if not exe:picture(p,name)
def zoom(p):
 x=ct.CDLL('libX11.so.6');xt=ct.CDLL('libXtst.so.6')
 x.XOpenDisplay.restype=ct.c_void_p
 display=ct.c_void_p(x.XOpenDisplay(None))
 p.bring_to_front()
 for i in range(6):
  for key,down in [(37,1),(21,1),(21,0),(37,0)]:xt.XTestFakeKeyEvent(display,key,down,0)
  x.XFlush(display);p.wait_for_timeout(230)
  if p.evaluate('devicePixelRatio')>=2:break
 print('zoom',p.evaluate('[devicePixelRatio,innerWidth,innerHeight]'))
 assert p.evaluate('devicePixelRatio===2 && document.documentElement.scrollWidth<=document.documentElement.clientWidth')
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 d=tmp+'/extension'
 unpack(d,True)
 c,w=launch()
 prefix=w.url.rsplit('/',1)[0]+'/'
 print(c.browser.version)
 old=json.load(open('tests/catalog100.json'))
 prefs=dict(schemaVersion=1,enabledBrands=[b['id'] for b in old['brands'] if b['id']!='td'],locale='en',largeText=True,contacts=[dict(name='A',phone='555-0100')],personalLists=dict(block=['demo.example'],watch=[],trust=['private.example']))
 w.evaluate('prefs=>chrome.storage.local.set({prefs,installed:true})',prefs)
 c.close()
 unpack(d)
 c,w=launch()
 w=c.service_workers[-1];check_worker(w);assert w.url.startswith(prefix)
 assert not any(p.url.endswith('welcome.html') for p in c.pages)
 p=c.new_page();p.goto(prefix+'settings.html');p.locator('.summary').wait_for();print(p.locator('.summary').inner_text());p.wait_for_timeout(600);w=c.service_workers[-1]
 migrated=w.evaluate("chrome.storage.local.get('prefs')")['prefs']
 print("check",w.evaluate("chrome.runtime.getManifest().version"),migrated.get("schemaVersion"),migrated.get("disabledBrandIds"),w.evaluate("chrome.declarativeNetRequest.getEnabledRulesets()"))
 assert migrated['schemaVersion']==3 and migrated['disabledBrandIds']==['td']
 assert 'largeText' not in migrated
 for k in ['contacts','personalLists']:assert migrated[k]==prefs[k]
 assert len(w.evaluate("chrome.declarativeNetRequest.getDynamicRules()"))==1
 assert len(w.evaluate("chrome.declarativeNetRequest.getEnabledRulesets()"))==7
 for row in json.load(open('src/data.json'))['structuralRules']:
  hits=w.evaluate('url=>chrome.declarativeNetRequest.testMatchOutcome({url,type:"main_frame"})','https://'+row['host']+'.verify.secure-726.org/')
  assert hits['matchedRules'][0]['ruleId']==row['ruleId']
 print('upgrade, migration, personal block, 34 match checks passed')
 p=c.new_page();p.goto(prefix+'settings.html')
 p.locator('[data-route=about]').click()
 with p.expect_download() as download:p.get_by_text("Save a settings file",exact=True).click()
 f=download.value.path();export=json.loads(f.read_text())
 assert 'contacts' not in export and export['schemaVersion']==3 and export['locale']=='en'
 p.locator('input[type=file]').set_input_files(f)
 expect(p.locator('dialog')).to_contain_text('private.example')
 assert not p.locator('dialog input').is_checked()
 p.keyboard.press('Escape');expect(p.locator('dialog')).to_have_count(0)
 p.locator('input[type=file]').set_input_files(f)
 p.locator('dialog').get_by_text('Confirm',exact=True).click()
 expect(p.get_by_text('Saved on this device',exact=True)).to_be_visible()
 updated=w.evaluate("chrome.storage.local.get('prefs')")['prefs']
 assert updated['contacts']==prefs['contacts'] and updated['personalLists']['trust']==[]
 print('private export, Escape and opt-in import passed')
 assert 'largeText' not in export and 'largeText' not in updated
 for locale in ['en','zh']:
  if locale=='zh':
   p.goto(prefix+'settings.html');p.locator('[data-route=about]').click();p.locator('select.language').select_option('zh')
   expect(p.locator('html')).to_have_attribute('lang','zh-CN')
  for screen in ['settings','links','exit','popup']:
   p.goto(prefix+screen+'.html');p.locator('h1').wait_for()
   if screen=='settings':p.locator('[data-route=advanced]').click();p.locator('[data-route=groups]').click();p.locator('.group').first.wait_for()
   if screen=='popup':p.set_viewport_size(dict(width=360,height=600))
   else:p.set_viewport_size(dict(width=1366,height=768))
   assert p.evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth")
   if screen=='popup':
    for width in (320,390):
     p.set_viewport_size(dict(width=width,height=600))
     p.locator('footer').wait_for()
     assert p.evaluate("""() => {
       const styles = [...document.querySelectorAll('main *')].filter(e =>
         [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
       ).map(e => getComputedStyle(e))
       const footer = document.createRange()
       footer.selectNodeContents(document.querySelector('footer'))
       return new Set(styles.map(s => s.fontFamily)).size === 1 &&
         new Set(styles.map(s => s.fontSize)).size <= 2 &&
         styles.every(s => ['400','600'].includes(s.fontWeight)) &&
         footer.getClientRects().length === 1
     }"""), (locale, width)
     snap(locale+'-popup-'+str(width))
   else:snap(locale+'-'+screen)
 if not exe:
  p.bring_to_front()
  w.evaluate("chrome.action.openPopup()")
  assert w.evaluate("chrome.runtime.getContexts({contextTypes:['POPUP']}).then(a=>a.some(x=>x.documentUrl.endsWith('/popup.html')))")
  print('toolbar popup opened')
  p=c.new_page();p.goto(prefix+'settings.html');p.locator('h1').wait_for();zoom(p)
  p.keyboard.press('Tab')
  print('native zoom layout passed')
 c.close()
