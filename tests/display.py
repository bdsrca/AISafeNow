import os,sys,tempfile,subprocess,select,signal
from pathlib import Path
def stop(*args):raise SystemExit(1)
signal.signal(signal.SIGTERM,stop)
with tempfile.TemporaryDirectory() as work:
 import secrets,time
 name=":"+str(300+secrets.randbelow(20000))
 lock=Path('/tmp/.X'+name[1:]+'-lock')
 if lock.exists() or Path('/tmp/.X11-unix/X'+name[1:]).exists():raise RuntimeError("Display busy")
 cookie=work+"/authority"; Path(cookie).touch(mode=0o600)
 subprocess.run(["xauth","-f",cookie,"add",name,".",secrets.token_hex(16)],check=True)
 display=subprocess.Popen(['Xvfb',name,'-auth',cookie,'-nolisten','tcp','-screen','0','1440x950x24'])
 try:
  env=dict(os.environ,DISPLAY=name,XAUTHORITY=cookie,SAFENOW_DISPLAY=name,SAFENOW_X_PID=str(display.pid),TMPDIR=work)
  for attempt in range(100):
   if display.poll() is not None:raise RuntimeError("X server unavailable")
   if lock.exists() and subprocess.run(["xdpyinfo"],env=env,capture_output=True).returncode==0:break
   time.sleep(.1)
  else:raise TimeoutError("No display")
  for script in sys.argv[1:]:
   child=subprocess.Popen([sys.executable,'-u',str(Path(__file__).parent/(script+'.py'))],env=env,start_new_session=True)
   try:
    if child.wait(timeout=420):raise SystemExit(1)
   finally:
    try:os.killpg(child.pid,signal.SIGTERM)
    except ProcessLookupError:pass
    child.wait()
 finally:
  display.terminate();display.wait()
