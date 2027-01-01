"""Exercise the real historical ZIP. It is never selected as a delivery archive."""
from runtime import unpack, isolated, picture, check_worker, FULL
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from hashlib import sha256
import tempfile,zipfile,subprocess,shutil,json

isolated()
def historical(temp,latest=False,rename=False):
 version='1.5.1' if rename else '1.1.0' if latest else '1.0.2'
 path=Path('SafeNOW-Chrome-v'+version+'.zip')
 if not path.is_file():
  pin='28a6806f4a8db01d78282aaaee565950704d3e70' if rename else 'c17e3fbb6908a4fceb4de0597c1e5b1c4bb141a4' if latest else '14e4f83bfb51281b126894a6f37d9d272899bf19'
  work=Path(temp)/version
  work.mkdir()
  archive=work/'source.zip'
  subprocess.run(['git','archive','--format=zip','-o',str(archive),pin,'src',*(['maintenance'] if latest else []),*(['LICENSE'] if rename else []),'generator.js','build.js','pack.py','package-lock.json','package.json','approved.sha256'],check=True)
  with zipfile.ZipFile(archive) as z:z.extractall(work)
  (work/'node_modules').symlink_to(Path('node_modules').resolve())
  subprocess.run(['npm','run','package'],cwd=work,check=True)
  path=work/path
 expected='9848b0edc4dec55dda38a12cdecea27ea0f1838d856a47ddb86c7d5f18d2bf91' if rename else 'f49aafb5551daf1e6168348d943d1b535cf3cdc8bfbcf4d860f7103284f18b25' if latest else '1629d63f95bf144dca909018d8b449474d68eb23e04cecab1e2be089a582154a'
 assert sha256(path.read_bytes()).hexdigest()==expected
 return path

def start():
 c=pw.chromium.launch_persistent_context(profile,channel='chromium',headless=False,locale='en-CA',timezone_id='America/Toronto',viewport={'width':1280,'height':720},ignore_default_args=['--disable-extensions'],args=['--disable-gpu','--ozone-platform=x11','--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * 127.0.0.1','--disable-extensions-except='+folder,'--load-extension='+folder])
 c.set_default_timeout(10000)
 w=c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker',timeout=30000)
 return c,w
def go(id):
 page.locator('[data-route='+id+']').click()
 expect(page.locator('.detail')).to_have_attribute('data-view',id)
def confirm():
 page.locator('dialog button').last.click()
def prefs():
 return w.evaluate("chrome.storage.local.get(null)")
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 old=historical(tmp)
 for fullPause in (True,False):
  profile=tmp+'/profile'+str(fullPause)
  folder=tmp+'/ext'+str(fullPause)
  with zipfile.ZipFile(old) as z:z.extractall(folder)
  c,w=start()
  base=w.url.rsplit('/',1)[0]+'/'
  assert w.evaluate('chrome.runtime.getManifest().version')=='1.0.2'
  paused=['bank','gov','account'] if fullPause else ['gov']
  seed=dict(schemaVersion=2,catalogVersion='1.0.2',largeText=True,locale='zh',disabledBrandIds=['td'],allOff=False,personalLists=dict(watch=[],trust=['before.example'],block=['deny.example']),contacts=[dict(name='Alex',phone='555-0100')])
  c.pages[0].wait_for_timeout(500)
  w.evaluate('x=>chrome.storage.local.set(x)',dict(prefs=seed,installed=True,paused=paused))
  w.evaluate('x=>chrome.declarativeNetRequest.updateEnabledRulesets({disableRulesetIds:x})',paused)
  c.close()
  unpack(folder)
  c,w=start()
  c.pages[0].wait_for_timeout(850)
  page=c.new_page();page.goto(base+'settings.html')
  page.locator('.access').wait_for()
  w=c.service_workers[-1];check_worker(w)
  assert w.url.startswith(base)
  def live():return sorted(w.evaluate('chrome.declarativeNetRequest.getEnabledRulesets()'))
  assert live()==([] if fullPause else ['CA_bank','CA_delivery','US_bank','US_delivery','global_account'])
  saved=prefs()['prefs']
  assert saved['schemaVersion']==3
  assert 'largeText' not in saved
  assert all(saved[k]==seed[k] for k in ['locale','personalLists','contacts','disabledBrandIds'])
  assert not w.evaluate("chrome.permissions.contains({permissions:['webNavigation']})")
  go('advanced');go('groups')
  if fullPause:
   expect(page.locator('.group[aria-checked=false]')).to_have_count(4)
   c.close();continue
  picture(page,'zh-groups')
  page.goto(base+'settings.html#about')
  config={k:v for k,v in seed.items() if k!='contacts'}
  config['disabledBrandIds']=['rbc']
  page.locator('input[type=file]').set_input_files(dict(name='legacy.json',mimeType='application/json',buffer=json.dumps(config).encode()))
  expect(page.locator('dialog input')).not_to_be_checked()
  confirm()
  expect(page.locator("main>p[role=status]")).to_be_visible();assert prefs()["prefs"]["disabledBrandIds"]==["rbc"]
  assert 'largeText' not in prefs()['prefs']
  assert not prefs()['prefs']['personalLists']['trust']
  assert prefs()['paused']==['gov'] and live()==['CA_bank','CA_delivery','US_bank','US_delivery','global_account']
  c.close()
 print('D02 old ZIP, all and partial pauses, legacy import passed')

 profile=tmp+'/profile11'
 folder=tmp+'/ext11'
 with zipfile.ZipFile(historical(tmp,True)) as z:z.extractall(folder)
 c,w=start()
 base=w.url.rsplit('/',1)[0]+'/'
 assert w.evaluate('chrome.runtime.getManifest().version')=='1.1.0'
 page=c.new_page();page.goto(base+'settings.html');page.locator('.access').wait_for()
 seed=dict(schemaVersion=3,catalogVersion='1.1.0',locale='es',regions=['US'],advanced=True,useList=False,disabledScenes=['REMOTE_SUPPORT'],personalLists=dict(block=['deny.example'],trust=['allow.example'],watch=[]))
 w.evaluate('x=>chrome.storage.local.set(x)',dict(prefs=seed,paused=['bank']))
 c.close()
 unpack(folder)
 c,w=start();check_worker(w)
 assert w.url.startswith(base)
 page=c.new_page();page.goto(base+'settings.html')
 expect(page.locator('html')).to_have_attribute('lang','es')
 expect(page.locator('.region')).to_have_value('US')
 saved=prefs()['prefs']
 expected=json.loads((Path(folder)/'manifest.json').read_text())['version']
 assert saved['catalogVersion']==expected and all(saved[k]==v for k,v in seed.items() if k!='catalogVersion')
 assert prefs()['paused']==['bank']
 assert set(live())=={'US_gov','US_delivery','global_account','adv_US_gov','adv_US_delivery','adv_global_account'}
 assert not w.evaluate("chrome.permissions.contains({permissions:['webNavigation']})")
 c.close()
 print('D18 1.1.0 upgrade preserved region, language, protection and privacy choices')

 profile=tmp+'/profile151'
 folder=tmp+'/ext151'
 with zipfile.ZipFile(historical(tmp,True,True)) as z:z.extractall(folder)
 c,w=start()
 base=w.url.rsplit('/',1)[0]+'/'
 old_manifest=w.evaluate('chrome.runtime.getManifest()')
 assert old_manifest['version']=='1.5.1'
 page=c.new_page();page.goto(base+'settings.html');page.locator('.access').wait_for()
 seed.update(catalogVersion='1.5.1',useList=True)
 w.evaluate("x=>chrome.storage.local.set({...x,listAttempt:Date.now()})",dict(prefs=seed,paused=['bank'],onlineLists=True))
 c.close()
 unpack(folder)
 c,w=start();check_worker(w)
 assert w.url.startswith(base)
 current=w.evaluate('chrome.runtime.getManifest()')
 for key in ['permissions','optional_permissions','host_permissions','optional_host_permissions']:
  assert current.get(key)==old_manifest.get(key)
 old_csp=old_manifest['content_security_policy']['extension_pages']
 expected_csp = old_csp.replace('/feeds/v3.json;',
  '/feeds/v4.json https://raw.githubusercontent.com/bdsrca/AISafeNow/main/feeds/briefing.json;')
 assert current['content_security_policy']['extension_pages']==expected_csp
 assert not prefs().get('briefingEnabled')
 page=c.new_page();page.goto(base+'settings.html');expect(page.locator('.region')).to_have_value('US')
 expect(page.locator('header strong')).to_have_text('BlueWall')
 saved=prefs()['prefs']
 # Production stores only overrides. Resolve omitted values against the actual packaged defaults.
 effective={**json.loads((Path(folder)/'defaults.json').read_text()),**saved}
 assert saved['catalogVersion']==current['version'] and all(effective[k]==v for k,v in seed.items() if k!='catalogVersion')
 assert prefs()['paused']==['bank']
 assert prefs()['onlineLists'] is True
 c.close()
 print('SafeNOW 1.5.1 to BlueWall upgrade preserved settings and permissions')
