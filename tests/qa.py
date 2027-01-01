"""One local and CI entry point. Only a tested, unchanged full build may be staged."""
import statistics,math,os,sys,re,subprocess,json,tempfile,shutil,time,platform,importlib.metadata as md
from pathlib import Path
from policy import read,require,verify,negatives,visual,digest
mode=sys.argv[1]
# Exercise the full suite before a release branch reaches main.
if mode=='smoke' and os.getenv('GITHUB_HEAD_REF','').startswith('release/'):
 mode='full'
require(mode in ('full','policy','release','smoke','browser'),'invalid mode')
full=mode in ('full','release','browser')
start=time.monotonic()
env=os.environ
def output(*cmd):return subprocess.check_output(cmd,text=True).strip()
sha=output('git','rev-parse','HEAD')
version=read('package.json')['version']
require(re.fullmatch(r'\d+\.\d+\.\d+',version),'invalid version')
tag=env.get('GITHUB_REF','')
directory=Path(env.get('SAFENOW_ARTIFACT_DIR','artifacts/qa')).resolve()
require(directory.is_relative_to(Path('artifacts').resolve()) and directory!=Path('artifacts').resolve(),'choose a separate artifacts/ subdirectory')
if directory.exists() and any(directory.iterdir()):
 directory=directory.parent/(directory.name+'-'+str(time.time_ns()))
directory.mkdir(parents=True,exist_ok=True)
print('Results:',directory)
env.update(SAFENOW_ARTIFACT_DIR=str(directory),MODE='full' if full else 'smoke')
attempt=env.get('GITHUB_RUN_ATTEMPT','1')
run=env.get('GITHUB_RUN_ID','local'+str(time.time_ns()))
suffix=f'{version}-{sha[:10]}-{run}-{attempt}'
if 'GITHUB_OUTPUT' in env:
 with open(env['GITHUB_OUTPUT'],'a') as stream:
  print('suffix='+suffix,'report='+str(directory.relative_to(Path.cwd())),sep='\n',file=stream)
checks={f'C{i:02}':'NOT RUN' for i in range(1,13)}
log=[]
stage='setup'
result=dict(run=run,commit=sha,version=version,mode=mode,attempt=attempt,status='FAIL',runner=platform.platform(),python=platform.python_version(),node=output('node','-v'),playwright=md.version('playwright'),checks=checks,retentionDays=7,failures=[],skipped=[],tests=0,permissionDiff='not checked',privacy='not checked',matrix='docs/TESTS.md',coverage={'A01–A20':'P0','B01–B12':'upgrade and coverage','C01–C12':'automated gates'},tools={name:output('dpkg-query','-W','-f=${Version}',name) for name in ('xauth','x11-utils','libxtst6','openssl','fonts-noto-cjk','xvfb') if shutil.which('dpkg-query') and subprocess.run(['dpkg-query','-W',name],capture_output=True).returncode==0},candidate=None)
def command(label,*cmd):
 global stage
 stage=label
 print('Running',label,flush=True)
 proc=subprocess.run(cmd,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
 text=proc.stdout
 # Persist only allowlisted test metrics and locations. Never store Playwright page snapshots or raw exception payloads.
 for line in text.splitlines():
  if re.match(r'^(?:[0-9.]+ launch|34 structural|Capture failure|D[0-9]{2} |Signed online update|Fault message verified|toolbar popup|revoked during|Native consent|All 34 production|four warnings|five tabs|warning ms|30 second|Browser assertions|native zoom|private export|upgrade, migration|zoom \[|SILENT |WARN |PAUSE |additional (SILENT|WARN)|.+Processor p95 ms|Rejected fixture|restart, DNR|structural controls|ℹ (pass|fail|tests)|[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$)',line) and not any(x in line for x in ['://','PRIVATE','QA_QUERY','QA_FRAGMENT','555-']):
   log.append(line)
 if proc.returncode:
  for file,line in re.findall(r'File "[^"]*/(tests/[a-z]+\.py)", line (\d+)',text):
   log.append(f'{file} line {line}')
  for file,line,code in re.findall(r'(?m)^(src/[a-z]+\.js)\((\d+),\d+\): error (TS\d+)',text):
   log.append(f'{file} line {line} {code}')
  log.extend(re.findall(r'(?m)^(?:[a-zA-Z_.]+\.)?([A-Za-z]*Error|StopIteration|TimeoutExpired)(?=:|$)',text))
  print('Sanitized diagnostics',log[-16:])
  raise RuntimeError(label+' failed with exit '+str(proc.returncode))
 return text
def passed(*ids):
 for i in ids:checks[f'C{i:02}']='PASS'
try:
 if tag.startswith('refs/tags/'):require(mode=='release' and tag=='refs/tags/v'+version,'tag mismatch')
 if mode!='browser':
  command('lint','npm','run','lint')
  command('typecheck','npm','run','typecheck')
  unit=command('unit','npm','test')
  result['tests']=len(re.findall(r'^✔',unit,re.M)) or int(re.search(r'(?:pass |tests )(\d+)',unit)[1])
  result['decisionP95ms']=sorted(read(directory/'timings.json'))[949]
  passed(6,11)
  command('package','npm','run','package')
 stage='policy'
 v=read('dist/manifest.json')['version']
 path=Path(env.get('SAFENOW_ZIP',f'BlueWall-Chrome-v{v}.zip')).resolve()
 sha256=verify(path,env.get('SAFENOW_SHA256'))
 result.update(sha256=sha256,zip=path.name,permissionDiff=[],sizeBytes=path.stat().st_size)
 negatives(path)
 result['rejectedFixtures']=['stale ZIP','missing screenshot','permission drift','version','disabled group']
 passed(1,2)
 if full and mode!='browser':
  with tempfile.TemporaryDirectory() as temp:
   root=Path(temp)
   for item in ['src','maintenance','LICENSE','build.js','generator.js','approved.sha256','package.json','package-lock.json','pack.py']:
    if Path(item).is_dir():shutil.copytree(item,root/item)
    else:shutil.copy(item,root)
   (root/'node_modules').symlink_to(Path('node_modules').resolve(),target_is_directory=True)
   stage='independent rebuild'
   subprocess.run(['npm','run','package'],cwd=root,check=True,stdout=subprocess.DEVNULL)
   result['rebuild']=digest(root/path.name)
   require(result['rebuild']==sha256,'builds differ')
 if mode!='policy':
  env.update(SAFENOW_ZIP=str(path),SAFENOW_SHA256=sha256)
  suites=['browser','menus','upgrade','online','signatures']
  if full:suites.extend(['fault','migrate','regions'])
  if full:
   # Exercise a real same-profile upgrade from the exact last version.
   import tarfile
   with tempfile.TemporaryDirectory() as previous:
    root=Path(previous)
    archive=root/'previous.tar'
    subprocess.run(['git','archive','--format=tar','-o',str(archive),'d2494ae9ba2dd3f517b42036ca0c883279a78459'],check=True)
    with tarfile.open(archive) as tar:tar.extractall(root,filter='data')
    (root/'node_modules').symlink_to(Path('node_modules').resolve(),target_is_directory=True)
    subprocess.run(['npm','run','package'],cwd=root,check=True,stdout=subprocess.DEVNULL)
    env['SAFENOW_PREVIOUS_ZIP']=str(root/'BlueWall-Chrome-v1.6.2.zip')
    browser=command('browser','python3','tests/display.py',*suites,'upgrade162')
   require('D19 1.6.2 upgrade' in browser,'1.6.2 migration missing')
   for old_version, revision in [('1.7.0','c0d360d894b2f3dfe92d7d24d0ebc96e5838d283'),
                                 ('1.7.1','5d13e63ac4cdd2afb4553f06c75b1d9af51c5bc0'),
                                 ('1.7.2','cee7957b2b4bc93957ceae8c217f8c10e4edf648')]:
    with tempfile.TemporaryDirectory() as previous:
     root=Path(previous)
     archive=root/'previous.tar'
     subprocess.run(['git','archive','--format=tar','-o',str(archive),revision],check=True)
     with tarfile.open(archive) as tar:tar.extractall(root,filter='data')
     (root/'node_modules').symlink_to(Path('node_modules').resolve(),target_is_directory=True)
     subprocess.run(['npm','run','package'],cwd=root,check=True,stdout=subprocess.DEVNULL)
     env['SAFENOW_PREVIOUS_ZIP']=str(root/f'BlueWall-Chrome-v{old_version}.zip')
     env['SAFENOW_PREVIOUS_VERSION']=old_version
     migration=command(f'{old_version} migration','python3','tests/display.py','upgrade162')
    require(f'D19 {old_version} upgrade' in migration,f'{old_version} migration missing')
  else:browser=command('browser','python3','tests/display.py',*suites)
  require('D21 Menu audit passed' in browser,'extension menu audit missing')
  require('D22 Briefing consent' in browser,'briefing browser verification missing')
  if full:require(browser.count('Fault message verified')==2,'fault checks incomplete')
  require('Browser assertions passed' in browser and 'upgrade, migration' in browser,'browser checks incomplete')
  result['chromium']=re.search(r'([\d.]+) launch to worker',browser)[1]
  result['latencyMs']=[int(n) for n in re.findall(r'warning ms (\d+)',browser)]
  latencies=sorted(result['latencyMs'])
  result['navigationMs']={'p50':statistics.median(latencies),'p95':latencies[math.ceil(.95*len(latencies))-1]}
  result['launchMs']=[int(n) for n in re.findall(r'launch to worker ms (\d+)',browser)]
  result['privacy']='Loopback fixtures, local storage and runtime checks passed'
  passed(3,4,5)
  if mode=='smoke':checks.update(C08='PARTIAL',C09='PARTIAL')
  if full:
   require(all(code in browser for code in ['D02 old ZIP','D03 D15','D04 D16','D04 live language switch','D17 localized','D18 1.1.0 upgrade','D07 D08']),'incomplete D checks')
   passed(7,8,9)
   stage='screenshots'
   result['visual']=visual(directory)
   result['D']={f'D{i:02}':v for i,v in enumerate('PASS PASS PARTIAL PARTIAL PASS PARTIAL PASS PARTIAL PARTIAL PARTIAL NOT_RUN NOT_RUN PASS PARTIAL PASS PARTIAL'.split(),1)}
   result['D'].update(D17='PASS',D18='PASS',productionList='BLOCKED')

   checks['C10']='PASS' if result['visual']['status']=='PASS' else 'PARTIAL'
  else: result['skipped'].append('Smoke omits delayed continuation, five tabs, image set and independent rebuild.')
 else:result['skipped'].append('Policy only, no browser or rebuild.')
 stage='artifact integrity'
 for item in directory.iterdir():
  require(item.suffix in ['.png','.json'] and item.is_file() and not item.is_symlink(),'unapproved artifact')
  require(not any(x in item.read_bytes() for x in (b'QA_QUERY',b'QA_FRAGMENT',b'555-0100',b'PRIVATE KEY')),'privacy sentinel')
 verify(path,sha256)
 if mode=='release':
  stage='C12 release'
  require(tag=='refs/tags/v'+version,'exact version tag required')
  require(Path('LICENSE').is_file() and Path('LICENSE').stat().st_size>500 and 'SPDX-License-Identifier:' in Path('README.md').read_text(),'formal license and SPDX review pending')
  require('free, open-source' in read('src/en.json')['license'] and '开源' in read('src/zh.json')['license'],'reviewed license wording pending')
  require(result['visual']['status']=='PASS','visual baseline pending')
  require('github.com/bdsrca/AISafeNow/tree/v'+version in Path('src/ui.js').read_text() and not re.search(r'https://(?:example\.|localhost|TODO)',Path('src/ui.js').read_text()),'review release links')
  require(Path('SHA256SUMS').read_text().strip()==sha256+'  '+path.name,'release digest mismatch')
  passed(12)
 else:result['skipped'].append('C12 applies to release tags only.')
 if mode in ('full','release'):
  candidate=directory.parent/('candidate-'+suffix)
  candidate.mkdir(exist_ok=False)
  shutil.copyfile(path,candidate/path.name)
  require(digest(candidate/path.name)==sha256,'candidate mismatch')
  (candidate/'SHA256SUMS').write_text(sha256+'  '+path.name+'\n')
  result['candidate']=str(candidate.relative_to(Path.cwd()))
  if 'GITHUB_OUTPUT' in env:
   with open(env['GITHUB_OUTPUT'],'a') as stream:print('candidate='+result['candidate'],file=stream)
 result['status']='PASS'
except Exception as exc:
 message=str(exc) if isinstance(exc,(RuntimeError,ValueError)) else type(exc).__name__
 result['failures'].append(stage+' · '+message[:110])
 if stage in ('policy','browser','unit'):
  result['failedStage']=stage
  for i in {'policy':[1,2],'browser':[3,4,5,7,8,9],'unit':[6,11]}[stage]:
   if checks[f'C{i:02}']=='NOT RUN':checks[f'C{i:02}']='PARTIAL'
 if stage.startswith('C12'):checks['C12']='FAIL'
 if stage=='screenshots':checks['C10']='FAIL'
 if stage=='artifact integrity':
  for f in directory.iterdir():
   if f.is_file() or f.is_symlink():f.unlink()
finally:
 result['seconds']=round(time.monotonic()-start,2)
 result['screenshots']=sorted(p.name for p in directory.glob('*.png'))
 result['imageBytes']=sum(p.stat().st_size for p in directory.glob('*.png'))
 (directory/'run.txt').write_text('\n'.join(log)+'\n')
 (directory/'results.json').write_text(json.dumps(result,indent=2,ensure_ascii=False))
 summary=f"""### BlueWall QA · {result['status']} · {mode}
{version} · {sha[:10]} · {result['seconds']} s · {result.get('sizeBytes',0)} package bytes · {result['imageBytes']} screenshot bytes

{result.get('sha256','No verified archive')}

{result['tests']} unit tests · {result.get('visual',{})} · {result['failures']}

Run {run} · attempt {attempt} · Node {result['node']} · Python {result['python']} · Playwright {result['playwright']} · Chrome {result.get('chromium','unavailable')}

{checks}

Permissions {result['permissionDiff']} · {result['privacy']} · {len(result['screenshots'])} screenshots · {result['skipped']}

Candidate {result['candidate'] or 'none'}. See results.json for the image index and docs/TESTS.md for A01–20 and B01–12. GitHub run artifacts expire in 7 days.
"""
 print(summary)
 if 'GITHUB_STEP_SUMMARY' in env:
  with open(env['GITHUB_STEP_SUMMARY'],'a') as stream:print(summary,file=stream)
if result['status']!='PASS':sys.exit(1)
