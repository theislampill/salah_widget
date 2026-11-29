import gzip,hashlib,io,json,pathlib,shutil,tarfile
B=pathlib.Path('/workspace/scratch/b36a38df86ff');P=B/'source-gate-bb13-review'
M='REVIEW-OUTPUT-MANIFEST.json';pin='a289bbf1f1325a5bcb7a9877d4eced9897672e5c33771c55cafdbff935a2621e'
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha((P/M).read_bytes())==pin
v=json.loads((P/M).read_bytes());rows=v['files'];names={r['path'] for r in rows}|{M};assert len(names)==len(rows)+1
assert {p.relative_to(P).as_posix() for p in P.rglob('*') if p.is_file()}==names
for row in rows:
 p=P/row['path'];assert p.is_file() and not p.is_symlink();d=p.read_bytes();assert len(d)==row['bytes'] and sha(d)==row['sha256']
O=B/'source-gate-bb13-publication-package';O.mkdir(exist_ok=False);archive=O/'hosted-source-gate-bb13.tar.gz';payload=[]
with archive.open('wb') as raw:
 with gzip.GzipFile(fileobj=raw,filename='',mode='wb',mtime=0) as comp:
  with tarfile.open(fileobj=comp,mode='w|',format=tarfile.PAX_FORMAT) as tar:
   for name in sorted(names):
    p=P/name;data=p.read_bytes();relative='source-gate-bb13-review/'+name;row={'path':relative,'bytes':len(data),'sha256':sha(data)};payload.append(row)
    info=tarfile.TarInfo(relative);info.mode=0o644;info.size=len(data);info.uid=info.gid=info.mtime=0;tar.addfile(info,io.BytesIO(data))
with tarfile.open(archive,'r:gz') as tar:
 actual=tar.getmembers();assert len(actual)==len(payload)
 for item,row in zip(actual,payload):
  assert item.isfile() and item.name==row['path'];d=tar.extractfile(item).read();assert len(d)==row['bytes'] and sha(d)==row['sha256']
for name in ['REVIEW.md',M,'job-artifact-source-joins.json','terminal-census.json']:
 shutil.copyfile(P/name,O/name)
shutil.copyfile(pathlib.Path(__file__),O/pathlib.Path(__file__).name)
data=archive.read_bytes();out={'schema':'a2-bb13-gate-publication-custody/1','reviewManifestSha256':pin,'reviewMembers':len(rows),'reviewMemberBytes':sum(r['bytes'] for r in rows),'everyMemberAndCompleteCensusVerified':True,'archiveMembers':len(payload),'archiveMemberBytes':sum(r['bytes'] for r in payload),'archiveBytes':len(data),'archiveSha256':sha(data),'archiveGitBlob':hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest(),'allArchiveMembersReadBack':True,'files':payload,'scope':'Complete independent receiving of exact bb13 hosted run46253024035, not the next parent source increment. No tests/build/browser replay during packaging.'}
(O/'PUBLICATION-RECEIVING.json').write_text(json.dumps(out,indent=2)+'\n');print(json.dumps({k:v for k,v in out.items() if k!='files'},indent=2))
