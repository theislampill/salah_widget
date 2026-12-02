"""Advisory source projection using tools/pages_payload.py; no Pages build/readback.

Filter excluded paths before requesting blob sizes so a partial clone need not
fetch retained, unpublished recordings. Requires the published source blobs.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import subprocess

parser=argparse.ArgumentParser()
parser.add_argument('--root', type=Path, required=True)
parser.add_argument('--base', default='8fb2ed0ed200161a5aedc33a7aa66d145c660c3f')
parser.add_argument('--output', type=Path, required=True)
a=parser.parse_args(); root=a.root.resolve()
spec=importlib.util.spec_from_file_location('pages_payload',root/'tools/pages_payload.py')
p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
def git(*args):
    return subprocess.check_output(['git',*args],cwd=root)
ex=p.config_excludes((root/'_config.yml').read_text())
base_ex=p.config_excludes(git('show',a.base+':_config.yml').decode())
if ex != base_ex:
    raise SystemExit('This bounded receipt expects unchanged Pages exclusions')
rows=[]
for record in git('ls-tree','-r','-z',a.base).decode().split('\0'):
    if not record: continue
    meta,name=record.split('\t',1);mode,kind,oid=meta.split()
    if kind=='blob' and not p.jekyll_excluded(name,ex): rows.append((name,oid))
env=dict(os.environ);env['GIT_NO_LAZY_FETCH']='1'
meta=subprocess.run(['git','cat-file','--batch-check=%(objectname) %(objecttype) %(objectsize)'],cwd=root,env=env,
    input=''.join(oid+'\n' for _,oid in rows),text=True,capture_output=True,check=True).stdout.splitlines()
sizes={}
for line in meta:
    fields=line.split()
    if len(fields)!=3 or fields[1]!='blob': raise SystemExit('Missing published blob: '+line)
    sizes[fields[0]]=int(fields[2])
base={name:sizes[oid] for name,oid in rows}
paths=set(git('ls-files','--cached','--others','--exclude-standard','-z').decode().split('\0'))-{''}
deleted=set(git('ls-files','--deleted','-z').decode().split('\0'))-{''}
current={}
for name in sorted(paths-deleted):
    if p.jekyll_excluded(name,ex): continue
    file=root/name
    if file.is_file():current[name]=file.stat().st_size
    elif name in base:current[name]=base[name] # unchanged sparse tracked path
    else:raise SystemExit('Unmeasurable new published path: '+name)
old=p.project_listing(list(base.items()),ex);new=p.project_listing(list(current.items()),ex)
receipt={
    'advisory':True,'method':'Published Git/source-working-overlay byte projection using tools/pages_payload.py project_listing and unchanged Jekyll exclusions. Unpublished blob sizes are intentionally not fetched. Markdown conversion and Pages-generated files are not modelled; this is not an M1/M2 or deployed-payload verdict.',
    'baseCommit':git('rev-parse',a.base).decode().strip(),'checkedOutHead':git('rev-parse','HEAD').decode().strip(),
    'configExcludes':ex,'basePublished':old,'candidatePublished':new,
    'publishedByteDelta':new['projectedBytes']-old['projectedBytes'],
    'bound':p.DEFAULT_BOUND,'projectedBelowBound':new['projectedBytes']<=p.DEFAULT_BOUND,
    'removedPublishedPaths':sorted(set(base)-set(current)),
    'newPublishedPaths':sorted(set(current)-set(base)),
    'newPacketEvidencePublished':[n for n in current if n.startswith('docs/state-contracts/evidence/r0022-target-epoch/')],
    'candidatePathSizeManifestSha256':p.manifest(current.items())['pathSizeManifestSha256']}
if receipt['removedPublishedPaths'] or receipt['newPacketEvidencePublished']:
    raise SystemExit('Unexpected source publication removal/leak')
a.output.write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps({k:receipt[k] for k in ['publishedByteDelta','projectedBelowBound','newPublishedPaths','newPacketEvidencePublished']}))
print('candidate published source bytes',new['projectedBytes'],'files',new['projectedFiles'])
