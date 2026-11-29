#!/usr/bin/env python3
"""Recovery byte classification and restricted-content screening, not qualification."""
import os,json,hashlib,subprocess,re,datetime,io,tarfile,zipfile
from pathlib import Path
OUT=Path('/dev/shm/a2-safe-stop-recovery-yk09lmig');REPO=Path('/workspace/scratch/b36a38df86ff/salah_widget')
ENV=dict(os.environ,GIT_OPTIONAL_LOCKS='0',GIT_NO_LAZY_FETCH='1',GIT_NO_REPLACE_OBJECTS='1')
PATTERNS=[
 ('private-key-material',re.compile(rb'-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----')),
 ('github-access-token',re.compile(rb'\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b')),
 ('literal-bearer-token',re.compile(rb'(?i)(?:authorization[\"\x27 ]*[:=][\"\x27 ]*bearer\s+)([A-Za-z0-9_./+\-=]{24,})')),
 ('literal-secret-environment-assignment',re.compile(rb'(?im)^\s*(?:export\s+)?(?:GH_TOKEN|GITHUB_TOKEN|OPENAI_API_KEY|AWS_SECRET_ACCESS_KEY|AZURE_CLIENT_SECRET)\s*=\s*[\"\x27]?([A-Za-z0-9_./+\-=]{20,})')),
 ('signed-download-url',re.compile(rb'(?i)[?&](?:X-Amz-Signature|X-Goog-Signature|sig)=[A-Za-z0-9%_+./\-=]{20,}')),
 ('private-evaluation-key',re.compile(rb'(?i)[\"\x27](?:private[_-]?(?:evaluation|eval|answer)[_-]?key|evaluation[_-]?secret|benchmark[_-]?answer[_-]?key)[\"\x27]\s*:\s*[\"\x27][^\"\x27]{8,}')),
]

def sha(b):return hashlib.sha256(b).hexdigest()
def read(p):
 fd=os.open(p,os.O_RDONLY|os.O_NOFOLLOW|os.O_NOATIME)
 with os.fdopen(fd,'rb') as f:return f.read()

def check_git(locator,expected):
 p=subprocess.Popen(['git','-C',str(REPO),'cat-file','blob',locator['git_blob']],env=ENV,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
 h=hashlib.sha256();g=hashlib.sha1(b'blob '+str(expected['bytes']).encode()+b'\0');n=0
 while True:
  b=p.stdout.read(1024*1024)
  if not b:break
  n+=len(b);h.update(b);g.update(b)
 error=p.stderr.read();rc=p.wait()
 if rc or n!=expected['bytes'] or h.hexdigest()!=expected['sha256'] or g.hexdigest()!=locator['git_blob']:
  return False,dict(git_blob=locator['git_blob'],returncode=rc,bytes_observed=n,reason='actual Git byte binding unavailable/mismatched',stderr=error.decode(errors='replace')[:300])
 return True,None

def scan_bytes(data,context,findings,depth=0):
 for label,pattern in PATTERNS:
  matches=list(pattern.finditer(data))
  if matches:findings.append(dict(pattern=label,context=context,match_count=len(matches),byte_offsets=[m.start() for m in matches[:8]],values_omitted=True))
 if depth>=3:return
 archive=context.lower().endswith(('.zip','.tar.gz','.tgz','.tar.xz','.tar.bz2','.tar'))
 if not archive:return
 try:
  if data[:4]==b'PK\x03\x04':
   with zipfile.ZipFile(io.BytesIO(data)) as z:
    for x in z.infolist():
     if not x.is_dir() and x.file_size<=200000000:scan_bytes(z.read(x),context+'!'+x.filename,findings,depth+1)
  else:
   with tarfile.open(fileobj=io.BytesIO(data),mode='r:*') as t:
    for x in t:
     if x.isfile() and x.size<=200000000:scan_bytes(t.extractfile(x).read(),context+'!'+x.name,findings,depth+1)
 except (tarfile.TarError,zipfile.BadZipFile,ValueError,RuntimeError,EOFError) as e:
  findings.append(dict(pattern='archive-screening-unavailable',context=context,error=type(e).__name__))

def main():
 inv=json.loads((OUT/'work/SOURCE-INVENTORY.json').read_bytes());cat=json.loads((OUT/'work/DURABLE-CATALOG.json').read_bytes())
 initial=json.loads((OUT/'work/CONTENT-CLASSIFICATION.initial.json').read_bytes())
 cached=initial['contents']; cached_flags={x['sha256']:x['findings'] for x in initial['summary']['restricted_findings']}
 frozen_dir=OUT/'work/frozen-objects'; frozen_dir.mkdir(exist_ok=True)
 groups={}
 for f in inv['files']:groups.setdefault(f['sha256'],[]).append(f)
 contents={};restricted=[];git_issues=[]
 for digest,files in sorted(groups.items()):
  f=files[0];data=read(f['source_absolute'])
  assert len(data)==f['bytes'] and sha(data)==digest
  body_findings=list(cached_flags.get(digest,[]))
  if digest not in cached:scan_bytes(data,f['logical_paths'][0],body_findings)
  if body_findings:restricted.append(dict(sha256=digest,bytes=f['bytes'],logical_paths=[p for x in files for p in x['logical_paths']],findings=body_findings))
  locator=None
  if f['git_blob'] in cat['direct_by_git_blob']:
   candidate=cat['direct_by_git_blob'][f['git_blob']]
   old_locator=cached.get(digest,{}).get('locator') or {}
   valid,issue=(True,None) if old_locator.get('git_blob')==candidate['git_blob'] and old_locator.get('actual_git_blob_bytes_verified') else check_git(candidate,f)
   if valid:locator=dict(candidate,sha256=digest,actual_git_blob_bytes_verified=True)
   else:git_issues.append(issue)
  if locator is None and digest in cat['preuploaded_by_sha256']:locator=cat['preuploaded_by_sha256'][digest]
  if locator is None and digest in cat['archive_members_by_sha256']:locator=cat['archive_members_by_sha256'][digest]
  fixture_digest = digest in {'b987b0512631e0fda721d9b372edc3c40f47b4a88795f37411512df5a8d7dca8','a7dd0c506baf932aa34c970906384e4144e230acae2b6d9f245173e4a34be7e2'}
  status='restricted-pending-owner-review' if body_findings and not fixture_digest else ('durable-reference' if locator else 'novel-object')
  frozen_path=None
  if status=='novel-object':
   frozen_path=frozen_dir/digest
   if frozen_path.exists():assert sha(frozen_path.read_bytes())==digest
   else:
    temp=frozen_dir/(digest+'.writing')
    with open(temp,'xb') as out:out.write(data);out.flush();os.fsync(out.fileno())
    os.chmod(temp,0o444);os.rename(temp,frozen_path)
  contents[digest]=dict(frozen_object=str(frozen_path) if frozen_path else None,sha256=digest,bytes=f['bytes'],status=status,locator=locator,
                        representative_source=f['source_absolute'],representative_logical_path=f['logical_paths'][0],
                        source_file_records=len(files),logical_paths=sum(len(x['logical_paths']) for x in files))
 def total(status):
  selected=[x for x in contents.values() if x['status']==status]
  return dict(unique_contents=len(selected),unique_bytes=sum(x['bytes'] for x in selected),
              physical_file_records=sum(x['source_file_records'] for x in selected),logical_file_paths=sum(x['logical_paths'] for x in selected))
 novel=sorted((x for x in contents.values() if x['status']=='novel-object'),key=lambda x:-x['bytes'])
 summary=dict(schema='a2-recovery-delta-estimate/1',observed=datetime.datetime.now(datetime.timezone.utc).isoformat(),
              inventory_sha256=sha((OUT/'work/SOURCE-INVENTORY.json').read_bytes()),
              counts={s:total(s) for s in ('durable-reference','novel-object','restricted-pending-owner-review')},
              largest_novel=[{k:x[k] for k in ('sha256','bytes','representative_logical_path')} for x in novel[:20]],
              restricted_findings=restricted,restricted_disposition_file='RESTRICTED-CONTENT-DISPOSITION.json',git_locator_issues=git_issues,
              raw_index_versions={digest:[x['logical_paths'] for x in inv['files'] if x['sha256']==digest] for digest in
                ['2c4950b0e84a2b09754d4a07297ec8e642ab7cfc3b5b01e4a56108af82a2e62f','826fcf84b3534d6cdcae252ac9d68f5777fd6e5b295bc984ca6f45c496dc97f2']})
 (OUT/'work/CONTENT-CLASSIFICATION.json').write_text(json.dumps(dict(contents=contents,summary=summary),separators=(',',':'),sort_keys=True)+'\n')
 (OUT/'DELTA-ESTIMATE.json').write_text(json.dumps(summary,indent=2)+'\n')
 print(json.dumps(summary,indent=2),flush=True)

if __name__=='__main__':main()
