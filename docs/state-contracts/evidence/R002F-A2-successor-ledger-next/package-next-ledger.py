import gzip,hashlib,io,json,pathlib,shutil,tarfile
B=pathlib.Path('/workspace/scratch/b36a38df86ff');P=B/'next-ledger-review';O=B/'next-ledger-publication-package';O.mkdir(exist_ok=False);sha=lambda data:hashlib.sha256(data).hexdigest()
pin='02d969ca16084f665a00e24dac3de9c6ccd73edbd95bf5fcc949cda41daf8026';assert sha((P/'MANIFEST.json').read_bytes())==pin
rows=json.loads((P/'MANIFEST.json').read_bytes())['files'];names={row['path'] for row in rows}|{'MANIFEST.json','SEAL.json'};assert {p.relative_to(P).as_posix() for p in P.rglob('*') if p.is_file()}==names
for row in rows:
 data=(P/row['path']).read_bytes();assert len(data)==row['bytes'] and sha(data)==row['sha256']
members=[(P/name,'next-ledger-review/'+name) for name in sorted(names)]
source=B/'successor-ledger-package-next';assert sha((source/'R002F-A2-evidence-ledger.json').read_bytes())=='1052bce6c657fa9543515d79f9663cf656791dab691ae4612d9b7edd45997316'
members += [(p,'successor-ledger-package-next/'+p.name) for p in sorted(source.iterdir()) if p.is_file()]
archive=O/'ledger-e21-e23-and-review.tar.gz';payload=[]
with archive.open('wb') as raw:
 with gzip.GzipFile(fileobj=raw,filename='',mode='wb',mtime=0) as compressed:
  with tarfile.open(fileobj=compressed,mode='w|',format=tarfile.PAX_FORMAT) as tar:
   for path,name in members:
    assert not path.is_symlink();data=path.read_bytes();info=tarfile.TarInfo(name);info.mode=0o644;info.uid=info.gid=info.mtime=0;info.size=len(data);tar.addfile(info,io.BytesIO(data));payload.append({'path':name,'bytes':len(data),'sha256':sha(data)})
with tarfile.open(archive,'r:gz') as tar:
 actual=tar.getmembers();assert len(actual)==len(payload)
 for member,row in zip(actual,payload):
  assert member.isfile() and member.name==row['path'];data=tar.extractfile(member).read();assert len(data)==row['bytes'] and sha(data)==row['sha256']
for name in ['REVIEW.md','VERIFICATION.json','MANIFEST.json']:shutil.copyfile(P/name,O/name)
shutil.copyfile(source/'LEDGER-APPEND-RECEIVING.json',O/'LEDGER-APPEND-RECEIVING.json');shutil.copyfile(pathlib.Path(__file__),O/pathlib.Path(__file__).name)
data=archive.read_bytes();record={'schema':'a2-e21-e23-ledger-publication-custody/1','reviewManifestSha256':pin,'archiveMembers':len(payload),'archiveMemberBytes':sum(row['bytes'] for row in payload),'archiveBytes':len(data),'archiveSha256':sha(data),'archiveGitBlob':hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest(),'allArchiveMembersReadBack':True,'scope':'Complete administrative append preparation and independent receiving; seven prepared public paths still require exact publication/readback. Acceptance map and allprior20events117receipts unchanged.','files':payload}
(O/'PUBLICATION-RECEIVING.json').write_text(json.dumps(record,indent=2)+'\n');print(json.dumps({key:value for key,value in record.items() if key!='files'},indent=2))
