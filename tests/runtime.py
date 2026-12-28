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
   [...document.querySelectorAll('button,a,summary,input')].every(x=>{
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
  for full in (False,True):
   p.screenshot(path=OUT/(name+('' if full else '-first')+'.png'),full_page=full,animations='disabled')
