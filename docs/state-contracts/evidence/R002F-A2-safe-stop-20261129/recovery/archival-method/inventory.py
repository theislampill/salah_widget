#!/usr/bin/env python3
"""Safe-stop archival inventory only. No source, Git, or remote mutations."""
import os, stat, json, hashlib, subprocess, datetime, sys
from pathlib import Path

ROOT = Path('/workspace/scratch/b36a38df86ff')
SHM = Path('/dev/shm')
OUT = Path('/dev/shm/a2-safe-stop-recovery-yk09lmig')
REPO = ROOT / 'salah_widget'
ENV = dict(os.environ, GIT_OPTIONAL_LOCKS='0', GIT_NO_LAZY_FETCH='1', GIT_NO_REPLACE_OBJECTS='1', PYTHONDONTWRITEBYTECODE='1')
FILES, DIRECTORIES, LINKS, EXCLUSIONS, ROOTS, ERRORS = {}, [], [], [], [], []


def git(*args):
    return subprocess.check_output(['git', '-C', str(REPO), *args], env=ENV)


def meta(s):
    return dict(mode=stat.S_IMODE(s.st_mode), bytes=s.st_size, uid=s.st_uid, gid=s.st_gid,
                dev=s.st_dev, ino=s.st_ino, nlink=s.st_nlink, mtime_ns=s.st_mtime_ns,
                ctime_ns=s.st_ctime_ns, allocated=s.st_blocks * 512)


def label(path):
    p = str(path)
    for base, name in ((str(ROOT), 'workspace'), (str(SHM), 'tmpfs')):
        if p == base or p.startswith(base + '/'):
            return name + p[len(base):]
    return None


def digest(path):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NOATIME)
    try:
        s = os.fstat(fd)
        h = hashlib.sha256()
        g = hashlib.sha1(b'blob ' + str(s.st_size).encode() + b'\0')
        n = 0
        while True:
            b = os.read(fd, 1024 * 1024)
            if not b: break
            n += len(b); h.update(b); g.update(b)
        after = os.fstat(fd)
        if n != s.st_size or (s.st_dev,s.st_ino,s.st_size,s.st_mtime_ns,s.st_ctime_ns) != (after.st_dev,after.st_ino,after.st_size,after.st_mtime_ns,after.st_ctime_ns):
            raise RuntimeError('source changed while hashing: ' + str(path))
        return dict(meta(s), sha256=h.hexdigest(), git_blob=g.hexdigest())
    finally: os.close(fd)


def excluded(path, logical):
    parts = path.parts
    if '.git' in parts:
        return 'Git metadata/object store: physical container omitted, no bit-exact container recovery claim'
    if path.parent.name == 'quarantine' and path.name == 'objects':
        return 'Git quarantine object store: physical containers omitted; carrier thinpacks and exact source-object receipts remain inventoried'
    if path.name == 'node_modules':
        return 'installed dependency tree; package manifests/locks and task evidence retained separately'
    return None


def exclude_census(path, logical, reason):
    count=0; size=0; containers=[]
    if path.is_dir():
        for parent, ds, fs in os.walk(path, followlinks=False):
            for name in fs:
                p=Path(parent)/name; s=p.lstat()
                if stat.S_ISREG(s.st_mode):
                    count += 1; size += s.st_size
                    if name.endswith(('.pack','.idx','.rev')):
                        containers.append(dict(path=str(p.relative_to(path)),bytes=s.st_size))
    EXCLUSIONS.append(dict(path=logical, observed_absolute=str(path), reason=reason,
                           regular_files=count, logical_bytes=size, physical_pack_containers=containers,
                           content_hashed=False, preserved_in_original_location=True))


def file(path, logical, root_name):
    real = path.resolve(strict=True)
    key = str(real)
    if key in FILES:
        FILES[key]['logical_paths'].add(logical)
        FILES[key]['packet_roots'].add(root_name)
        return
    row=digest(real)
    row.update(source_absolute=key, logical_paths={logical}, packet_roots={root_name})
    FILES[key]=row


def walk(path, logical, root_name, top=False):
    reason=excluded(path,logical)
    if reason:
        exclude_census(path,logical,reason); return
    s=path.lstat()
    if stat.S_ISLNK(s.st_mode):
        text=os.readlink(path)
        try: resolved=path.resolve(strict=True)
        except (FileNotFoundError,RuntimeError): resolved=None
        target_label=label(resolved) if resolved else None
        link=dict(path=logical, original_link_text=text, observed_absolute=str(path),
                  resolved_logical_path=target_label, metadata=meta(s), target_exists=resolved is not None)
        if resolved and (resolved == REPO or REPO in resolved.parents):
            link['classification']='borrowed canonical venue/reference; target baseline not recursively duplicated'
            link['canonical_relative_target']=str(resolved.relative_to(REPO))
            LINKS.append(link); return
        LINKS.append(link)
        if resolved and resolved.is_file() and (ROOT in resolved.parents or SHM in resolved.parents):
            file(resolved,logical,root_name)
        elif top and resolved and resolved.is_dir() and str(resolved).startswith('/dev/shm/a2-published-staging-4bb53f18-'):
            for p in sorted(path.iterdir()): walk(p,logical+'/'+p.name,root_name)
        return
    if stat.S_ISDIR(s.st_mode):
        DIRECTORIES.append(dict(path=logical,observed_absolute=str(path),metadata=meta(s)))
        for p in sorted(path.iterdir()): walk(p,logical+'/'+p.name,root_name)
    elif stat.S_ISREG(s.st_mode):
        file(path,logical,root_name)
    else:
        EXCLUSIONS.append(dict(path=logical,reason='non-regular special filesystem entry',metadata=meta(s)))


def main():
    for root, namespace in ((ROOT,'workspace'),(SHM,'tmpfs')):
        for p in sorted(root.iterdir()):
            if root == ROOT and p.name == 'salah_widget':
                EXCLUSIONS.append(dict(path='workspace/salah_widget',reason='canonical repository excluded as a duplicate tree; only explicit working-overlay candidate files and durable Git locators are inventoried',preserved_in_original_location=True)); continue
            if root == ROOT and p.name == '.codex':
                EXCLUSIONS.append(dict(path='workspace/[system-owned-settings]',reason='system-owned non-task settings excluded',preserved_in_original_location=True)); continue
            if root == SHM and p.name.startswith('a2-safe-stop-recovery-'): continue
            if root == SHM and p.name == 'a2-safe-stop-first-cut-publication':
                EXCLUSIONS.append(dict(path='tmpfs/'+p.name,reason='explicit owner exclusion: growing first-cut publication receipts will be appended separately in final custody docs',preserved_in_original_location=True)); continue
            if p.lstat().st_uid != os.geteuid():
                EXCLUSIONS.append(dict(path=namespace+'/'+p.name,reason='not task-principal owned',preserved_in_original_location=True)); continue
            logical=namespace+'/'+p.name
            ROOTS.append(dict(path=logical,observed_absolute=str(p),kind='directory' if p.is_dir() else 'file',symlink=p.is_symlink()))
            walk(p,logical,logical,top=True)
    changed=git('diff','--name-only','HEAD','--').decode().splitlines()
    untracked=git('ls-files','--others','--exclude-standard').decode().splitlines()
    for relative in sorted(set(changed+untracked)):
        p=REPO/relative
        if p.is_file():
            logical='canonical-working-overlay/'+relative
            file(p,logical,'canonical-working-overlay')
            FILES[str(p.resolve())]['candidate_canonical_path']=relative
            FILES[str(p.resolve())]['candidate_status']='historical working-tree overlay preserved as recovery candidate only; no active adoption/publication claim'
    rows=[]
    for row in FILES.values():
        row['logical_paths']=sorted(row['logical_paths']);row['packet_roots']=sorted(row['packet_roots']);rows.append(row)
    rows.sort(key=lambda x:x['logical_paths'][0])
    result=dict(schema='a2-safe-stop-source-inventory/1',observed=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                base_commit='4bb53f18fa863e17334e1f66373750e1fedf476e',base_tree='1a0ec9ee9a4cf3ce6980def350c89bab43775f19',
                files=rows,directories=DIRECTORIES,symlinks=LINKS,exclusions=EXCLUSIONS,packet_roots=ROOTS,
                tracked_working_overlay=changed,untracked_working_overlay=untracked,errors=ERRORS,
                physical_file_records=len(rows),logical_file_paths=sum(len(x['logical_paths']) for x in rows),
                logical_bytes=sum(x['bytes'] for x in rows),unique_content_count=len({x['sha256'] for x in rows}),
                unique_content_bytes=sum({x['sha256']:x['bytes'] for x in rows}.values()))
    path=OUT/'work/SOURCE-INVENTORY.json'
    path.write_text(json.dumps(result,separators=(',',':'),sort_keys=True)+'\n')
    summary={k:v for k,v in result.items() if k not in ('files','directories','symlinks','exclusions','packet_roots')}
    summary.update(packet_root_count=len(ROOTS),symlink_records=len(LINKS),exclusions=len(EXCLUSIONS),inventory_path=str(path),inventory_sha256=hashlib.sha256(path.read_bytes()).hexdigest(),raw_original_index_matches=[x['logical_paths'] for x in rows if x['sha256']=='2c4950b0e84a2b09754d4a07297ec8e642ab7cfc3b5b01e4a56108af82a2e62f'])
    (OUT/'work/SOURCE-SUMMARY.json').write_text(json.dumps(summary,indent=2)+'\n')
    print(json.dumps(summary,indent=2),flush=True)


if __name__=='__main__':main()
