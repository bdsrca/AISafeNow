import json,zipfile,pathlib
root=pathlib.Path('dist')
m=json.loads((root/'manifest.json').read_text())
assert m['permissions']==['storage','declarativeNetRequest'] and m['optional_permissions']==['webNavigation']
assert not set(m)-set('name version description manifest_version default_locale minimum_chrome_version incognito permissions optional_permissions background action options_page icons content_security_policy declarative_net_request'.split())
with zipfile.ZipFile('BlueWall-Chrome-v'+m['version']+'.zip','w') as z:
 for f in sorted(root.rglob('*')):
  if f.is_file():
   b=f.read_bytes()
   assert not any(x in b for x in (b'demobank.example',b'127.0.0.1',b'BEGIN PRIVATE KEY',b'localhost:',b'http://localhost'))
   z.writestr(zipfile.ZipInfo(f.relative_to(root).as_posix()),b,zipfile.ZIP_DEFLATED)
