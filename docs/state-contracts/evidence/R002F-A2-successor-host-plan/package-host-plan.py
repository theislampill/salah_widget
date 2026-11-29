import gzip,hashlib,io,json,pathlib,shutil,tarfile
B=pathlib.Path('/workspace/scratch/b36a38df86ff');R=B/'salah_widget';P=B/'parent-host-integration-plan'
manifest=P/'PLAN-MANIFEST.json';expected='ebc3b68bf26979e34477728b65eefd402ca84c2effa5575ab09d99199b19b954'
sha=lambda x:hashlib.sha256(x).hexdigest()
assert sha(manifest.read_bytes())==expected
rows=json.loads(manifest.read_bytes())['files'];names={r['path'] for r in rows};assert len(names)==len(rows)
assert {p.relative_to(P).as_posix() for p in P.rglob('*') if p.is_file()}==names|{'PLAN-MANIFEST.json'}
for r in rows:
 p=P/r['path'];assert not p.is_symlink() and p.is_file();d=p.read_bytes();assert len(d)==r['bytes'] and sha(d)==r['sha256']
out=R/'docs/state-contracts/evidence/R002F-A2-successor-host-plan';out.mkdir(exist_ok=False)
archive=out/'host-integration-plan.tar.gz';payload=[]
with archive.open('wb') as raw:
 with gzip.GzipFile(fileobj=raw,filename='',mode='wb',mtime=0) as comp:
  with tarfile.open(fileobj=comp,mode='w|',format=tarfile.PAX_FORMAT) as tar:
   for name in sorted(names|{'PLAN-MANIFEST.json'}):
    p=P/name;d=p.read_bytes();rel='parent-host-integration-plan/'+name
    row={'path':rel,'bytes':len(d),'sha256':sha(d)};payload.append(row)
    info=tarfile.TarInfo(rel);info.mode=0o644;info.size=len(d);info.uid=info.gid=info.mtime=0;tar.addfile(info,io.BytesIO(d))
with tarfile.open(archive,'r:gz') as tar:
 actual=tar.getmembers();assert len(actual)==len(payload)
 for item,row in zip(actual,payload):
  assert item.isfile() and item.name==row['path'];d=tar.extractfile(item).read();assert len(d)==row['bytes'] and sha(d)==row['sha256']
for name in ['PLAN.md','EFFECTS.md','TESTS.md','ISSUE-140-REQUEST.md','SOURCE-BINDINGS.json','PLAN-MANIFEST.json']:
 shutil.copyfile(P/name,out/name)
for name in ['moon-selected-ownership-request.md','moon-selected-ownership-request-readback.json']:
 shutil.copyfile(B/'successor-evidence'/name,out/name)
shutil.copyfile(pathlib.Path(__file__),out/pathlib.Path(__file__).name)
d=archive.read_bytes();record={'schema':'a2-host-plan-publication-receiving/1','planManifestSha256':expected,'allOriginalMembersVerified':True,'archiveMembers':len(payload),'archiveMemberBytes':sum(r['bytes'] for r in payload),'archiveBytes':len(d),'archiveSha256':sha(d),'archiveGitBlob':hashlib.sha1(f'blob {len(d)}\0'.encode()+d).hexdigest(),'allArchiveMembersReadBack':True,'files':payload,'scope':'Source plan and bounded public-candidate inspection only; no generated topology or host activation. Issue140 dependency comment7254897967 separately posted/read back by root.'}
(out/'PUBLICATION-RECEIVING.json').write_text(json.dumps(record,indent=2)+'\n')
print(json.dumps({k:v for k,v in record.items() if k!='files'},indent=2))
