"""Run the retained scientific suites in a disposable copy, never mutate the oracle."""
import argparse, hashlib, json, os, shutil, subprocess, sys, tempfile, time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def hashes(root):
    return {p.relative_to(root).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob('*') if p.is_file() and '__pycache__' not in p.parts and 'dist' not in p.relative_to(root).parts}
def tree_sha256(digests):
    """One digest of a tree's {relative path: sha256} map; the scientific inventory pins this value."""
    return hashlib.sha256(''.join(f'{path}\0{digests[path]}\n' for path in sorted(digests)).encode('utf-8')).hexdigest()
# R0028 (owner decision 2026-12-01): membership is observed from the actual run, not from discovery.
# This reporter receives the same node:test event stream as the TAP reporter and writes one JSON line
# per reported test with its file and full title path. tools/cp9/scientific_inventory.py and the
# runner's scientific adapter compare it with tests/scientific-inventory.json.
IDENTITY_REPORTER=r"""import {relative,sep} from 'node:path';
export default async function* identities(source){
 const stacks=new Map();
 for await (const event of source){
  const d=event.data??{};
  if(event.type==='test:start'){const s=stacks.get(d.file)??[];s.length=d.nesting;s[d.nesting]=d.name;stacks.set(d.file,s);continue;}
  if(event.type!=='test:pass'&&event.type!=='test:fail')continue;
  const s=stacks.get(d.file)??[],file=typeof d.file==='string'?relative(process.cwd(),d.file).split(sep).join('/'):null;
  yield JSON.stringify({file,nesting:d.nesting,path:[...s.slice(0,d.nesting),d.name],type:d.details?.type??null,status:event.type==='test:pass'?'pass':'fail',skip:d.skip??false,todo:d.todo??false})+'\n';
 }
}
"""
def run(root,out):
    out=out.resolve()
    out.mkdir(parents=True,exist_ok=False);source=root/'vendor/real-sky';before=hashes(source);rows=[]
    invocation=os.environ.get('NATIVE_REGRESSION_INVOCATION')
    with tempfile.TemporaryDirectory(prefix='cp9-science-') as temp:
        t=Path(temp)/'science';shutil.copytree(source,t,ignore=shutil.ignore_patterns('__pycache__','dist'));(t/'dist').mkdir()
        reporter=Path(temp)/'identity-reporter.mjs';reporter.write_text(IDENTITY_REPORTER,encoding='utf-8')
        identities=out/'scientific-js.identities.jsonl'
        commands=[('viewer-build',[sys.executable,'tools/build_cp75_viewer.py']),
                  ('scientific-js',['node','--test','--test-reporter=tap','--test-reporter-destination=stdout',
                                    '--test-reporter='+reporter.as_uri(),'--test-reporter-destination='+str(identities),
                                    '--test-concurrency=1',*map(str,sorted((t/'tests').glob('*.test.mjs')))]),
                  ('scientific-python',[sys.executable,'-m','unittest','discover','-s','tests','-p','*_test.py','-v'])]
        for name,cmd in commands:
            start=time.monotonic()
            log=out/(name+'.log')
            with log.open('w',encoding='utf-8') as f:
                p=subprocess.run(cmd,cwd=t,stdout=f,stderr=subprocess.STDOUT,timeout=600,env={**os.environ,'PYTHONUTF8':'1'})
            rows.append({'name':name,'command':cmd,'exitCode':p.returncode,'seconds':time.monotonic()-start,
                         'logSha256':hashlib.sha256(log.read_bytes()).hexdigest()})
            if name=='scientific-js':rows[-1]['identitiesSha256']=hashlib.sha256(identities.read_bytes()).hexdigest() if identities.is_file() else None
            print(name,p.returncode,flush=True)
    unchanged=hashes(source)==before
    result={'status':'PASS' if unchanged and all(r['exitCode']==0 for r in rows) else 'FAIL','oracleUnchanged':unchanged,
            'vendorTreeSha256':tree_sha256(before),
            'invocation':invocation,'outputDirectory':str(out),'commands':rows,
            'node':subprocess.check_output(['node','--version'],text=True).strip(),'python':sys.version,'scope':'Retained scientific tests and builders in an isolated copy. One documented seal test may skip when the historical checkpoint runtime is not supplied. No scientific source or threshold edits.'}
    (out/'results.json').write_text(json.dumps(result,indent=2),encoding='utf-8');return result
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--output',type=Path,required=True);a=p.parse_args();sys.exit(0 if run(a.root,a.output)['status']=='PASS' else 1)
