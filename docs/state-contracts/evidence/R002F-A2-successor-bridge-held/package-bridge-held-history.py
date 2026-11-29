import gzip,hashlib,io,json,pathlib,shutil,tarfile
B=pathlib.Path('/workspace/scratch/b36a38df86ff');sha=lambda data:hashlib.sha256(data).hexdigest()
specs=[('parent-bridge-proposal-v1','0b4c0cc802a673eea7c5c0dda098b52e29c04643479c9cb77c713ca59a83a44c'),('parent-bridge-review-v1','e61e8a39a410f067412578e47024456e35ee2b1a7d8945039f33f53d3d8a3220'),('parent-bridge-proposal-v2','c00867ad787abc35bab14ab9625404bd2287d55c8205eb16cfcf0243af7adc2c'),('parent-bridge-review-v2','112ae7c10d22cd656ea6498eb55d1f8ebd68ea66beeaea49b4bf2e1806fca7ab')]
members=[]
for directory,pin in specs:
 root=B/directory;raw=(root/'MANIFEST.json').read_bytes();assert sha(raw)==pin
 rows=json.loads(raw)['files'];names={row['path'] for row in rows}|{'MANIFEST.json','SEAL.json'}
 assert len(names)==len(rows)+2;assert {p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}==names
 for row in rows:
  path=root/row['path'];assert not path.is_symlink();data=path.read_bytes();assert len(data)==row['bytes'] and sha(data)==row['sha256']
 members += [(root/name,directory+'/'+name) for name in sorted(names)]
out=B/'bridge-held-publication-package';out.mkdir(exist_ok=False);archive=out/'bridge-adapter-history-through-v2.tar.gz';payload=[]
with archive.open('wb') as raw:
 with gzip.GzipFile(fileobj=raw,filename='',mode='wb',mtime=0) as compressed:
  with tarfile.open(fileobj=compressed,mode='w|',format=tarfile.PAX_FORMAT) as tar:
   for source,name in members:
    data=source.read_bytes();info=tarfile.TarInfo(name);info.mode=0o644;info.uid=info.gid=info.mtime=0;info.size=len(data);tar.addfile(info,io.BytesIO(data));payload.append({'path':name,'bytes':len(data),'sha256':sha(data)})
with tarfile.open(archive,'r:gz') as tar:
 actual=tar.getmembers();assert len(actual)==len(payload)
 for member,row in zip(actual,payload):
  assert member.isfile() and member.name==row['path'];data=tar.extractfile(member).read();assert len(data)==row['bytes'] and sha(data)==row['sha256']
for source,name in [('parent-bridge-proposal-v1/API-CONTRACT.md','API-CONTRACT-V1.md'),('parent-bridge-proposal-v2/API-DELTA.md','API-DELTA-V2.md'),('parent-bridge-review-v1/REVIEW.md','REVIEW-V1.md'),('parent-bridge-review-v2/REVIEW.md','REVIEW-V2.md'),('parent-bridge-review-v2/FINDINGS.json','FINDINGS-V2.json')]:shutil.copyfile(B/source,out/name)
shutil.copyfile(pathlib.Path(__file__),out/pathlib.Path(__file__).name)
data=archive.read_bytes();record={'schema':'a2-held-bridge-adapter-history-publication/1','disposition':'HOST_INPUT_HELPER_HELD_BRI_2','runtimeAdoption':False,'bridgeDisposition':'Unchanged98f bridge separately received in exact passive-bootstrap installation; host-input helper absent','archiveMembers':len(payload),'archiveMemberBytes':sum(row['bytes'] for row in payload),'archiveBytes':len(data),'archiveSha256':sha(data),'archiveGitBlob':hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest(),'completeOriginalPacketsVerified':True,'allArchiveMembersReadBack':True,'sourceManifests':[{'directory':directory,'sha256':pin} for directory,pin in specs],'scope':'All V1/V2 author and non-author evidence, including original failures. BRI-1 repaired atV2; BRI-2 blocks host-input adoption. No native incident or product failure inferred. Laterrepair remains separate.','files':payload}
(out/'PUBLICATION-RECEIVING.json').write_text(json.dumps(record,indent=2)+'\n');print(json.dumps({key:value for key,value in record.items() if key!='files'},indent=2))
