"""Offline checks for the exact package that is about to run."""
from pathlib import Path
from hashlib import sha256
import json, re, zipfile, tempfile
from PIL import Image, ImageChops
from io import BytesIO
def read(path):
 return json.loads(Path(path).read_text())
def digest(path):
 return sha256(Path(path).read_bytes()).hexdigest()
def require(ok,reason):
 if not ok:raise ValueError(reason)
def manifest(m,v):
 require(m['version']==v and m['manifest_version']==3,'version')
 require(sorted(m['permissions'])==['declarativeNetRequest','storage'] and m['optional_permissions']==['webNavigation'],'permission drift')
 require(m['incognito']=='not_allowed' and m['content_security_policy']=={'extension_pages':"default-src 'self'; script-src 'self'; object-src 'none'; connect-src https://raw.githubusercontent.com/bdsrca/AISafeNow/main/feeds/v4.json https://raw.githubusercontent.com/bdsrca/AISafeNow/main/feeds/briefing.json; base-uri 'none'; form-action 'none'"},'CSP or private window change')
 require(not set(m)-set('manifest_version name version description default_locale minimum_chrome_version incognito permissions optional_permissions background action options_page icons content_security_policy declarative_net_request'.split()),'unexpected manifest property')
 require(m['background']=={'service_worker':'worker-'+v+'.js','type':'module'} and m['action']=={'default_popup':'popup.html'} and m['options_page']=='settings.html','entry point')
def verify(path,expected=None):
 v=read('package.json')['version']
 require(path.name=='BlueWall-Chrome-v'+v+'.zip','stale ZIP')
 if expected:require(digest(path)==expected,'digest mismatch')
 data=read('src/data.json')
 require(read('package-lock.json')['packages']['']['version']==read('package-lock.json')['version']==data['version']==v and path.name in Path('README.md').read_text(),'version drift')
 require(digest('src/data.json')==Path('approved.sha256').read_text().strip(),'unreviewed data')
 src=read('src/manifest.json');manifest(src,v)
 with zipfile.ZipFile(path) as z:
  require(z.testzip() is None,'CRC')
  m=json.loads(z.read('manifest.json'));manifest(m,v)
  rel=json.loads(z.read('release.json'))
  require(rel['version']==v and rel['generatedAt']==data['release']['packagedAt'] and rel['rulesPublishedAt']==data['release']['rulesPublishedAt'],'metadata')
  require(len(data['brands'])>=60 and len({r['host'] for x in data['brands'] for r in x['hostRules']})>=120 and len(data['sensitive'])>=32 and len({x['host'] for x in data['sensitive']})>=10,'insufficient coverage')
  allowed=set('region-catalog.json _locales/es/messages.json _locales/fr/messages.json defaults.json manifest.json ui.js release.json NOTICE.txt style.css shield.svg family.png mark.svg _locales/en/messages.json _locales/zh_CN/messages.json'.split())
  allowed.add(m['background']['service_worker'])
  allowed.update(x+'.html' for x in 'welcome popup warning exit settings links help linkcheck briefing'.split())
  for size in (16,32,48,128):
   icon=str(size)+'.png'
   require(m['icons'][str(size)]==icon and Image.open(BytesIO(z.read(icon))).size==(size,size),'invalid icon')
   allowed.add(icon)
  for frame in ("pulse1","pulse2","pulse3","pulse4","pulse5","risk","warning"):
   for size in (16,32):
    name=f"indicator/{frame}-{size}.png"
    require(Image.open(BytesIO(z.read(name))).size==(size,size),"invalid indicator frame")
    allowed.add(name)
  groups=m['declarative_net_request']['rule_resources']
  expected={}
  for r in data['structuralRules']:
   key=('global' if r['group']=='account' else 'US' if r['sourceId'].startswith('us-') else 'CA')+'_'+r['group']
   expected.setdefault(key,set()).add(r['ruleId'])
  for n,key in enumerate(list(expected)):expected['adv_'+key]={90001+n}
  start=91000
  for group,count in [('CA_bank',14),('US_bank',10),('CA_gov',3),('US_gov',2),('CA_delivery',6),('US_delivery',1),('global_account',25)]:
   expected[group].update(range(start,start+count))
   start+=count
  start=92000
  for group,count in [('CA_bank',64),('US_bank',28),('CA_gov',32),('US_gov',28),('global_account',30),('CA_bank',17),('US_bank',14),('CA_gov',5),('US_gov',8),('global_account',10)]:
   expected[group].update(range(start,start+count))
   start+=count
  require(sorted(x['id'] for x in groups)==sorted(expected),'group mismatch')
  for group in groups:
   file='rules/'+group['id']+'.json'
   require(group['enabled']==(not group['id'].startswith('adv_')) and group['path']==file,'disabled group')
   rows=json.loads(z.read(file));allowed.add(file)
   require(rows and {r['id'] for r in rows}==expected[group['id']],'rule coverage')
   for r in rows:
    cond=r['condition']
    require(r['action']=={'type':'block'} and cond['resourceTypes']==['main_frame'] and cond['regexFilter'].startswith('^https?://'),'unsafe rule')
  require(len(z.namelist())==len(allowed) and set(z.namelist())==allowed,'unexpected files')
  for f in allowed:
   b=z.read(f)
   require(b==(Path('dist')/f).read_bytes(),'dist drift')
   if f!='release.json':require(sha256(b).hexdigest()==rel['hashes'][f],'resource digest')
   if f.endswith(('.js','.html','.json','.css','.svg')):
    if f == m['background']['service_worker']:
     require(b'AI research audit' not in b and b'publicationEffect' not in b,'research model leaked');require(len(re.findall(rb'\bfetch\(',b))==1 and all(endpoint in b for endpoint in [b'https://raw.githubusercontent.com/bdsrca/AISafeNow/main/feeds/v4.json', b'https://raw.githubusercontent.com/bdsrca/AISafeNow/main/feeds/briefing.json']),'expected fixed signed update clients')
    else:
     require(not re.search(rb'\bfetch\(',b),'unexpected network client')
    require(not re.search(rb'PRIVATE KEY|localhost:|127\.0\.0\.1|demobank\.example|storage\.sync|XMLHttpRequest|sendBeacon|WebSocket\(|<script[^>]+https?://|QA_FRAGMENT|555-0100',b),'unexpected network or test marker')
  require(m==read('dist/manifest.json') and all(m[k]==val for k,val in src.items()),'manifest drift')
  license_text=Path('LICENSE').read_bytes()
  require(license_text.startswith(b'MIT License') and b'Permission is hereby granted' in license_text and z.read('NOTICE.txt').startswith(license_text),'missing MIT notice')
  require(read('package.json')['license']==read('package-lock.json')['packages']['']['license']=='MIT' and 'SPDX-License-Identifier: MIT' in Path('README.md').read_text(),'license metadata mismatch')
  require(all('MIT' in read('src/'+lang+'.json')['license'] for lang in ('en','zh','fr','es')),'license translation mismatch')
 return digest(path)
def gallery(out):
 names=[l+'-'+s for l in ('en','zh') for s in 'welcome popup help warning remote device settings exit links popup-320 popup-390'.split()]
 names+=['empty','fault','contact-hidden','offline-en-help','offline-zh-help']
 names+=['default-menu','paused-days','zh-groups','US-selected','CA-selected','CA-only-fixture']
 names += [l+'-'+x for l in ['en','zh','fr','es'] for x in ['menu-home','menu-advanced','menu-family','narrow','parcel','tax','transfer']]
 names += [l+'-'+x for l in ['fr','es'] for x in ['welcome','popup','links','exit','help','warning','remote','device']]
 for name in names:
  for ending in ('-first.png','.png'):
   require((out/(name+ending)).is_file(),'missing screenshot '+name+ending)
def visual(out):
 gallery(out)
 base=Path('tests/approved')
 if not base.exists():return {'status':'PENDING HUMAN APPROVAL'}
 ratios={}
 for actual in out.glob('*-first.png'):
  baseline=base/actual.name
  require(baseline.is_file(),'missing baseline '+actual.name)
  a,b=[Image.open(x).convert('RGB') for x in (actual,baseline)]
  require(a.size==b.size,'image size changed')
  diff=ImageChops.difference(a,b)
  ratios[actual.name]=1-diff.convert('L').histogram()[0]/(a.width*a.height)
  diff.save(out/('diff-'+actual.name));b.save(out/('baseline-'+actual.name))
 (out/'visual.json').write_text(json.dumps({'threshold':0.01,'ratios':ratios}))
 require(max(ratios.values())<=0.01,'visual regression')
 return {'status':'PASS','threshold':0.01,'ratios':ratios}
def negatives(path):
 with tempfile.TemporaryDirectory() as tmp:
  folder=Path(tmp)
  def reject(test,why):
   try:test()
   except ValueError as e:
    require(why in str(e),'wrong rejection reason');print('Rejected fixture:',why);return
   raise AssertionError('gate accepted '+why)
  reject(lambda:verify(Path('SafeNOW-Chrome-v1.0.0.zip')),'stale ZIP')
  reject(lambda:gallery(folder),'missing screenshot')
  with zipfile.ZipFile(path) as z:
   for case in ['permission drift','version','disabled group']:
    m=json.loads(z.read('manifest.json'))
    if case=='permission drift':m['permissions'].append('tabs')
    elif case=='version':m['version']='0.0.0'
    else:m['declarative_net_request']['rule_resources'][0]['enabled']=False
    with zipfile.ZipFile(folder/path.name,'w') as bad:
     for f in z.namelist():bad.writestr(f,json.dumps(m) if f=='manifest.json' else z.read(f))
    reject(lambda:verify(folder/path.name),case)
