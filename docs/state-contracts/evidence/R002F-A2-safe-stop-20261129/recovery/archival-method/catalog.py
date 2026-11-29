#!/usr/bin/env python3
"""Read-only verified durable byte locators for safe-stop recovery."""
import os,json,hashlib,subprocess,io,tarfile,zipfile,datetime
from pathlib import Path
ROOT=Path('/workspace/scratch/b36a38df86ff');REPO=ROOT/'salah_widget';OUT=Path('/dev/shm/a2-safe-stop-recovery-yk09lmig')
BASE='4bb53f18fa863e17334e1f66373750e1fedf476e'
ENV=dict(os.environ,GIT_OPTIONAL_LOCKS='0',GIT_NO_LAZY_FETCH='1',GIT_NO_REPLACE_OBJECTS='1')
DIRECT={};MEMBERS={};ARCHIVES=[];ISSUES=[];PREUPLOADED={}

def git(*a):return subprocess.check_output(['git','-C',str(REPO),*a],env=ENV)
def dig(b):return hashlib.sha256(b).hexdigest()
def oid(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def isarchive(name):return name.endswith(('.tar.gz','.tgz','.tar.xz','.tar.bz2','.tar','.zip'))

def members(data,base,chain=(),depth=0):
    if depth>4:
        ISSUES.append(dict(base=base,chain=list(chain),reason='nested archive depth exceeds bounded inventory limit'));return
    rows=[]
    try:
        if data[:4]==b'PK\x03\x04':
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                infos=z.infolist();names=[x.filename for x in infos]
                if len(names)!=len(set(names)):raise ValueError('duplicate ZIP member names')
                for x in infos:
                    if x.is_dir():continue
                    if x.flag_bits&1:raise ValueError('encrypted ZIP member')
                    if x.file_size>200000000:raise ValueError('member over inventory size bound')
                    rows.append((x.filename,z.read(x)))
        else:
            with tarfile.open(fileobj=io.BytesIO(data),mode='r:*') as t:
                seen=set()
                for x in t:
                    if x.name in seen:raise ValueError('duplicate TAR member names')
                    seen.add(x.name)
                    if x.isdir():continue
                    if not x.isfile():
                        ISSUES.append(dict(base=base,chain=list(chain)+( [x.name]),reason='non-regular archive member recorded, not used as byte locator'));continue
                    if x.size>200000000:raise ValueError('member over inventory size bound')
                    body=t.extractfile(x).read()
                    if len(body)!=x.size:raise ValueError('archive member size mismatch')
                    rows.append((x.name,body))
    except (tarfile.TarError,zipfile.BadZipFile,ValueError,EOFError) as e:
        ISSUES.append(dict(base=base,chain=list(chain),reason=type(e).__name__+': '+str(e)));return
    for name,body in rows:
        sha=dig(body)
        locator=dict(kind='archive-member',archive=base,member_chain=list(chain)+( [name]),bytes=len(body),sha256=sha)
        MEMBERS.setdefault(sha,locator)
        if isarchive(name):members(body,base,chain+(name,),depth+1)

def main():
    history=[]
    for row in git('log','--format=%H %T','-n','32',BASE).decode().splitlines():
        commit,tree=row.split();history.append(dict(commit=commit,tree=tree))
        for item in git('ls-tree','-r','-l','-z','--full-tree',tree).split(b'\0'):
            if not item:continue
            meta,path=item.split(b'\t',1);mode,kind,blob,size=meta.decode().split()
            if kind!='blob':continue
            DIRECT.setdefault(blob,dict(kind='git-blob',commit=commit,tree=tree,path=os.fsdecode(path),git_blob=blob,bytes=int(size),git_mode=mode,
                                        durable_status='reachable from released 4bb history'))
    # The relevant published source/evidence archives; no baseline repository/assets copy.
    for blob,entry in list(DIRECT.items()):
        if entry['commit']==BASE and entry['path'].startswith('docs/state-contracts/evidence/R002F-A2') and isarchive(entry['path']):
            body=git('cat-file','blob',blob)
            assert len(body)==entry['bytes'] and oid(body)==blob
            base=dict(entry,sha256=dig(body),actual_git_blob_hash_verified=True)
            ARCHIVES.append(base);members(body,base)
    proof_path=Path('/dev/shm/a2-post-bootstrap-publication-20261129/PREUPLOAD-MANIFEST.json')
    proof=json.loads(proof_path.read_bytes())
    for entry in proof['files']:
        body=Path(entry['source']).read_bytes()
        assert len(body)==entry['bytes'] and dig(body)==entry['sha256'] and oid(body)==entry['blob']
        base=dict(kind='preuploaded-git-blob',git_blob=entry['blob'],bytes=len(body),sha256=dig(body),git_mode=entry['mode'],
                  owner_provided_path_hint=entry['path'],durable_status='owner-verified unreferenced upload; must be attached by final recovery publication; not present at 4bb',
                  preupload_manifest_sha256=dig(proof_path.read_bytes()),local_source_bytes_verified=True,
                  canonical_active_adoption=False)
        PREUPLOADED[base['sha256']]=base
        if isarchive(entry['path']):ARCHIVES.append(base);members(body,base)
    result=dict(schema='a2-durable-content-catalog/1',observed=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                base_commit=BASE,history=history,direct_by_git_blob=DIRECT,archive_members_by_sha256=MEMBERS,
                preuploaded_by_sha256=PREUPLOADED,archives=ARCHIVES,issues=ISSUES)
    p=OUT/'work/DURABLE-CATALOG.json';p.write_text(json.dumps(result,separators=(',',':'),sort_keys=True)+'\n')
    print(json.dumps(dict(catalog=str(p),history_commits=len(history),direct_blob_ids=len(DIRECT),verified_archive_roots=len(ARCHIVES),
                         distinct_archive_member_contents=len(MEMBERS),preuploaded_blobs=len(PREUPLOADED),archive_issues=ISSUES),indent=2),flush=True)

if __name__=='__main__':main()
