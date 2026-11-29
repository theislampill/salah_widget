#!/usr/bin/env python3
"""Verify or restore archived data only. Never executes recovered programs."""
import argparse, functools, gzip, hashlib, io, json, os, subprocess, tarfile, zipfile
from pathlib import Path, PurePosixPath

def sha(data): return hashlib.sha256(data).hexdigest()
def require(ok, message):
    if not ok: raise RuntimeError(message)

def safe_path(root, name):
    p=PurePosixPath(name)
    require(not p.is_absolute() and '..' not in p.parts and len(p.parts)>0, 'unsafe restore path')
    dest=root.joinpath(*p.parts)
    require(not any(x.is_symlink() for x in [dest,*dest.parents] if x!=root.parent), 'symlink in output path')
    return dest

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--bundle',type=Path,default=Path(__file__).resolve().parent)
    ap.add_argument('--repo',type=Path,help='local repository containing the pinned published Git blobs; read-only access')
    ap.add_argument('--blob-map',type=Path,help='optional JSON map of Git blob ID to a locally available file; no network is used')
    ap.add_argument('--verify-only',action='store_true')
    ap.add_argument('--output',type=Path,help='new/empty directory; never the active project repository')
    ap.add_argument('--prefix',action='append',default=[],help='restore only these portable logical path prefixes; repeatable')
    args=ap.parse_args()
    require(args.verify_only or args.output is not None,'choose --verify-only or --output')
    bundle=args.bundle.resolve()
    index=json.loads(gzip.decompress((bundle/'RECOVERY-INDEX.json.gz').read_bytes()))
    parts=json.loads((bundle/'DELTA-PARTS.json').read_bytes())
    compressed=[]
    for part in parts['parts']:
        data=(bundle/part['path']).read_bytes()
        require(len(data)==part['bytes'] and sha(data)==part['sha256'],'delta part digest mismatch: '+part['path'])
        compressed.append(data)
    archive=b''.join(compressed)
    require(sha(archive)==parts['combined_sha256'] and len(archive)==parts['compressed_bytes'],'combined delta stream mismatch')
    novel={}; expected_novel={key for key,x in index['contents'].items() if x['kind']=='delta-object'}
    with tarfile.open(fileobj=io.BytesIO(archive),mode='r:gz') as tf:
        for member in tf:
            require(member.isfile() and member.name.startswith('sha256/'),'unexpected delta archive entry')
            digest=member.name.split('/',1)[1]
            require(digest in expected_novel and digest not in novel,'unknown/duplicate delta content object')
            data=tf.extractfile(member).read()
            require(sha(data)==digest and len(data)==index['contents'][digest]['bytes'],'delta object content mismatch')
            novel[digest]=data
    require(set(novel)==expected_novel,'delta object census mismatch')
    blob_map=json.loads(args.blob_map.read_bytes()) if args.blob_map else {}
    env=dict(os.environ,GIT_OPTIONAL_LOCKS='0',GIT_NO_LAZY_FETCH='1',GIT_NO_REPLACE_OBJECTS='1')

    @functools.lru_cache(maxsize=8)
    def blob(oid):
        if oid in blob_map:
            data=Path(blob_map[oid]).read_bytes()
        else:
            require(args.repo is not None,'a published repository or local blob map is required for '+oid)
            p=subprocess.run(['git','-C',str(args.repo),'cat-file','blob',oid],env=env,capture_output=True)
            require(p.returncode==0,'pinned Git blob unavailable locally: '+oid+'; supply full published history or a verified local blob map')
            data=p.stdout
        require(hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==oid,'raw Git blob identity mismatch')
        return data

    @functools.lru_cache(maxsize=2)
    def archive_members(oid, chain):
        data=blob(oid)
        for name in chain:
            data=member(data,name)
        result={}
        if data[:4]==b'PK\x03\x04':
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                for x in z.infolist():
                    if x.is_dir():continue
                    require(x.filename not in result,'ambiguous ZIP member')
                    result[x.filename]=z.read(x)
        else:
            with tarfile.open(fileobj=io.BytesIO(data),mode='r:*') as tf:
                for x in tf:
                    if not x.isfile():continue
                    require(x.name not in result,'ambiguous TAR member')
                    result[x.name]=tf.extractfile(x).read()
        return result

    def member(data,name):
        if data[:4]==b'PK\x03\x04':
            with zipfile.ZipFile(io.BytesIO(data)) as z:return z.read(name)
        with tarfile.open(fileobj=io.BytesIO(data),mode='r:*') as tf:
            x=tf.getmember(name);require(x.isfile(),'non-regular referenced member')
            return tf.extractfile(x).read()

    def get_content(digest,row):
        if row['kind']=='delta-object':return novel[digest]
        locator=row['locator']
        if locator['kind'] in ('git-blob','preuploaded-git-blob'):
            return blob(locator['git_blob'])
        require(locator['kind']=='archive-member','unknown recovery locator')
        base=locator['archive'];raw=blob(base['git_blob'])
        require(len(raw)==base['bytes'] and sha(raw)==base['sha256'],'outer published archive mismatch')
        chain=locator['member_chain']
        return archive_members(base['git_blob'],tuple(chain[:-1]))[chain[-1]]

    output=args.output.resolve() if args.output else None
    if output:
        require(not output.exists() or not any(output.iterdir()),'output must be new or empty')
        require(args.repo is None or output!=args.repo.resolve(),'refusing to restore into active repository')
        output.mkdir(parents=True,exist_ok=True)
    wanted={}
    for file in index['files']:
        for logical in file['logical_paths']:
            if not args.prefix or any(logical==p or logical.startswith(p.rstrip('/')+'/') for p in args.prefix):
                wanted.setdefault(file['sha256'],[]).append((logical,file))
    def order(item):
        digest,row=item;loc=row.get('locator') or {}
        return (row['kind'],loc.get('archive',{}).get('git_blob',loc.get('git_blob','')),digest)
    count=0;total=0;restored=0
    for digest,row in sorted(index['contents'].items(),key=order):
        if not args.verify_only and digest not in wanted:continue
        data=get_content(digest,row)
        require(len(data)==row['bytes'] and sha(data)==digest,'recovered bytes mismatch: '+digest)
        count+=1;total+=len(data)
        if output:
            for logical,file in wanted.get(digest,[]):
                dest=safe_path(output,logical);dest.parent.mkdir(parents=True,exist_ok=True)
                with open(dest,'xb') as stream:stream.write(data)
                os.chmod(dest,file['mode']);os.utime(dest,ns=(file['mtime_ns'],file['mtime_ns']))
                restored+=1
    if output:
        # Logical file views are materialized. Original aliases remain separately recoverable metadata.
        (output/'RECOVERED-LINK-AND-VENUE-METADATA.json').write_text(json.dumps(index['symlinks'],indent=2)+'\n')
        (output/'RECOVERY-NOTICE.txt').write_text('Recovered data only. Original directory/file aliases are materialized where their regular bytes are indexed. Borrowed baseline venues and original alias metadata are listed separately; attach a pinned release checkout explicitly before any later execution. No recovered program or test has been run.\n')
    print(json.dumps(dict(schema='a2-recovery-byte-verification/1',verified_unique_contents=count,
                         verified_unique_bytes=total,novel_objects=len(novel),delta_compressed_bytes=len(archive),
                         indexed_physical_files=len(index['files']),indexed_logical_paths=sum(len(x['logical_paths']) for x in index['files']),
                         restored_logical_files=restored,product_or_test_execution=False,git_mutation=False,network=False),indent=2))

if __name__=='__main__':main()
