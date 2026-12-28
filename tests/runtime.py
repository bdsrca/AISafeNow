"""Shared browser contract. The launcher owns a separate ephemeral X server."""
from pathlib import Path
from hashlib import sha256
import os, json, zipfile
from playwright.sync_api import expect
VERSION=json.loads(Path('dist/manifest.json').read_text())['version']
ZIP=Path(os.environ['SAFENOW_ZIP'])
OUT=Path(os.environ['SAFENOW_ARTIFACT_DIR'])
FULL=os.environ.get('MODE')!='smoke'
def isolated():
 pid=int(os.environ['SAFENOW_X_PID'])
 raw=Path(f'/proc/{pid}/cmdline').read_bytes().split(b'\0')
 assert raw[0].endswith(b'Xvfb') and os.environ['DISPLAY'].encode()==raw[1] and os.environ['XAUTHORITY'].encode() in raw and b'-nolisten' in raw and b'tcp' in raw
 display=os.environ['DISPLAY']
 assert display==os.environ['SAFENOW_DISPLAY'] and int(Path('/tmp/.X'+display[1:]+'-lock').read_text())==pid
def unpack(folder,old=False):
 isolated()
 path=Path('SafeNOW-Chrome-v1.0.0.zip') if old else ZIP
 digest='6e26ae21cf9b32183e960f248af9708a8b3a9f541b481fe51bf657389f9a20bb' if old else os.environ['SAFENOW_SHA256']
 assert sha256(path.read_bytes()).hexdigest()==digest
 with zipfile.ZipFile(path) as z:
  assert not z.testzip()
  assert json.loads(z.read('manifest.json'))['version']==('1.0.0' if old else VERSION)
  for entry in z.namelist():
   assert (Path(folder)/entry).resolve().is_relative_to(Path(folder).resolve()) and '\\' not in entry
  z.extractall(folder)
def check_worker(w):
 assert w.evaluate("chrome.runtime.getManifest().version")==VERSION
 assert w.url.endswith('/worker-'+VERSION+'.js')
def picture(p,name):
 p.locator('h1').wait_for()
 p.evaluate('document.fonts.ready')
 try:
  assert p.evaluate("""()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth &&
   [...document.querySelectorAll('button,a,summary,input,select')].every(x=>{
    const b=x.getBoundingClientRect()
    return !b.width || (b.width>=48 && b.height>=48 && b.left>=-1 && b.right<=innerWidth+1)
   })"""),name
  primary=p.locator('.primary:visible')
  assert primary.count()<=1
  if primary.count() and ('welcome' in name or 'remote' in name or 'warning' in name or 'device' in name or 'popup' in name):
   assert primary.evaluate("""el=>{const b=el.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight&&el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}"""),name
  if 'warning' in name or 'remote' in name or 'device' in name:
   expect(primary).to_be_focused()
 except Exception:
  p.screenshot(path=OUT/'failure.png',mask=[p.locator('input,bdi,.number,.row')])
  raise
 if FULL:
  import re
  from base64 import b64decode
  p.bring_to_front()
  p.evaluate("Promise.all([...document.images].map(img=>img.decode()))")
  session=p.context.new_cdp_session(p)
  try:
   for full in (False,True):
    try:
     params={'format':'png','fromSurface':True,'captureBeyondViewport':full}
     if full:
      size=session.send('Page.getLayoutMetrics')['cssContentSize']
      size['width']=p.evaluate('innerWidth')
      params['clip']={**size,'scale':1}
     png=b64decode(session.send('Page.captureScreenshot',params)['data'])
     assert png.startswith(b'\x89PNG') and len(png)>1024
     (OUT/(name+('' if full else '-first')+'.png')).write_bytes(png)
    except Exception as err:
     reason=re.sub(r'[^a-zA-Z ]',' ',str(err).splitlines()[0])[:100]
     print('Capture failure',name,type(err).__name__,reason)
     raise
  finally:session.detach()
