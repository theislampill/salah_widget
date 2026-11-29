import os,sys,json,time,subprocess,signal,hashlib,re,argparse
from pathlib import Path
parser=argparse.ArgumentParser(description='Bounded A2 case for adoption by the shared recorder; no scheduling or acquisition.')
parser.add_argument('label')
parser.add_argument('runtime',type=Path)
parser.add_argument('scenarios')
parser.add_argument('controls',nargs='?',default='{}')
parser.add_argument('--capture-root',type=Path,required=True)
parser.add_argument('--playwright-package',type=Path,required=True)
parser.add_argument('--browser-cache',type=Path,required=True)
parser.add_argument('--webkit-root',type=Path,required=True)
parser.add_argument('--webkit-library-dir',type=Path,required=True)
args=parser.parse_args()
def bound_path(value,label,directory=False,executable=False):
 if not value.is_absolute():parser.error(label+' must be an absolute path')
 if not (value.is_dir() if directory else value.is_file()):parser.error(label+' is missing or has the wrong type')
 value=value.resolve()
 if executable and not os.access(value,os.X_OK):parser.error(label+' must be executable')
 return value
label=args.label
if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*',label):parser.error('label must be one path component containing only letters, digits, dot, underscore or hyphen')
runtime_path=bound_path(args.runtime,'runtime',directory=True)
capture_root=bound_path(args.capture_root,'capture root',directory=True)
if capture_root==runtime_path or runtime_path in capture_root.parents:parser.error('capture root must be outside the immutable runtime')
playwright_package=bound_path(args.playwright_package,'Playwright package',directory=True)
bound_path(playwright_package/'package.json','Playwright package.json')
browser_cache=bound_path(args.browser_cache,'browser cache',directory=True)
webkit_root=bound_path(args.webkit_root,'WebKit root',directory=True)
webkit_libraries=bound_path(args.webkit_library_dir,'WebKit support-library directory',directory=True)
for name,value in [('WebKit root',webkit_root),('WebKit support-library directory',webkit_libraries)]:
 if any(c in str(value) for c in (':',';','$','\n','\r')):parser.error(name+' must be a single literal loader path without separators, dynamic tokens or newlines')
bound_path(webkit_root/'bin'/'MiniBrowser','WebKit MiniBrowser',executable=True)
for member in ('lib','sys/lib','share'):bound_path(webkit_root/member,'WebKit '+member,directory=True)
script_root=Path(__file__).resolve().parent
observer=bound_path(script_root/'observer-linux-early-v5.cjs','matching observer')
webkit_executable=bound_path(script_root.parent/'webkit-with-local-libs.sh','WebKit wrapper',executable=True)
runtime=str(runtime_path);scenarios=args.scenarios
folder=capture_root/label
assert not folder.exists(), 'Refuse to overwrite capture label'
folder.mkdir(parents=True)
cmd=['node',str(observer),str(playwright_package),runtime,str(folder),'webkit',scenarios]
env={k:v for k,v in os.environ.items() if not k.startswith(('R2FA2_','A2_'))}
controls=json.loads(args.controls)
assert all(k in ('A2_CONTROL_PRAYER_REVISION','A2_FAIL_RENDER_ONCE','A2_LOCAL_BLOB','R2FA2_WARM','A2_OPTICS_SIDECARS') and v in ('0','1') for k,v in controls.items())
env.update(R2FA2_DET='0',R2FA2_SCREENCAST='0',A2_CONTROL_PRAYER_REVISION='0',A2_FAIL_RENDER_ONCE='0',A2_LOCAL_BLOB='0',R2FA2_TRIAL='1',R2FA2_WARM='0',R2FA2_PRE='1500',R2FA2_POST='8000',R2FA2_STEP='100',R2FA2_VARIANT=label,A2_CLOUD_RECEIPT_TRACE='1',A2_OPTICS_SIDECARS='1',PLAYWRIGHT_BROWSERS_PATH=str(browser_cache))
env.update(controls)
env.update(R2FA2_WEBKIT_EXECUTABLE=str(webkit_executable),A2_WEBKIT_DIR=str(webkit_root),A2_WEBKIT_LIB_DIR=str(webkit_libraries))
source=(Path(runtime)/'index.html').read_text()
served,n=re.subn(r'<link[^>]+href="https://fonts\.(?:googleapis|gstatic)\.com[^>]*>\n?', '', source)
assert n==3, ('unexpected optional font links',n)
assert not re.search(r'<link[^>]+rel="(?:preconnect|dns-prefetch)"[^>]+https?://',served)
index=folder/'served-index.html';index.write_text(served);env['R2FA2_INDEX']=str(index)
start=time.time();terminal={'command':cmd,'runtimeIndexSha256':hashlib.sha256((Path(runtime)/'index.html').read_bytes()).hexdigest(),'harnessTransform':{'removedOptionalFontLinkCount':n,'servedIndexSha256':hashlib.sha256(index.read_bytes()).hexdigest(),'reason':'Prevent external preconnect sockets; fallback typography intended by original blocked-font recipe'},'instrumentSha256':hashlib.sha256(Path(cmd[1]).read_bytes()).hexdigest(),'startedUtc':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'environment':{k:v for k,v in env.items() if k.startswith(('R2FA2_','A2_','DEBUG'))},'scope':'Linux WPE software/headless diagnostic; never physical/Windows/Safari acceptance'}
with (folder/'stdout.log').open('w') as out,(folder/'stderr.log').open('w') as err:
 p=subprocess.Popen(cmd,env=env,stdout=out,stderr=err,start_new_session=True)
 terminal['processId']=p.pid
 try: terminal['exitCode']=p.wait(timeout=300)
 except subprocess.TimeoutExpired:
  terminal['timeout']=True;os.killpg(p.pid,signal.SIGTERM)
  try:terminal['exitCode']=p.wait(timeout=5)
  except subprocess.TimeoutExpired:os.killpg(p.pid,signal.SIGKILL);terminal['exitCode']=p.wait()
terminal['durationSeconds']=round(time.time()-start,3)
(folder/'terminal.json').write_text(json.dumps(terminal,indent=2)+'\n')
(folder/'chain.done').write_text(str(terminal['exitCode'])+'\n')
print(json.dumps(terminal));sys.exit(0 if terminal['exitCode']==0 else 1)
