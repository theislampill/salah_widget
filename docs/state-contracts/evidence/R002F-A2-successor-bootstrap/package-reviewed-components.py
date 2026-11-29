import gzip,hashlib,io,json,pathlib,shutil,tarfile
B=pathlib.Path('/workspace/scratch/b36a38df86ff');sha=lambda data:hashlib.sha256(data).hexdigest()
def sealed(directory,manifest,pin,extras):
 root=B/directory;raw=(root/manifest).read_bytes();assert sha(raw)==pin
 rows=json.loads(raw)['files'];names={r['path'] for r in rows}|{manifest,*extras}
 assert len(names)==len(rows)+1+len(extras)
 assert {p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}==names
 for row in rows:
  path=root/row['path'];assert not path.is_symlink();data=path.read_bytes();assert len(data)==row['bytes'] and sha(data)==row['sha256']
 return [(root/name,directory+'/'+name) for name in sorted(names)]
def emit(folder,archive_name,members,covers,scope):
 out=B/folder;out.mkdir(exist_ok=False);archive=out/archive_name;rows=[]
 with archive.open('wb') as raw:
  with gzip.GzipFile(fileobj=raw,filename='',mode='wb',mtime=0) as compressed:
   with tarfile.open(fileobj=compressed,mode='w|',format=tarfile.PAX_FORMAT) as tar:
    for source,name in members:
     assert source.is_file() and not source.is_symlink();data=source.read_bytes();info=tarfile.TarInfo(name);info.mode=0o644;info.uid=info.gid=info.mtime=0;info.size=len(data);tar.addfile(info,io.BytesIO(data));rows.append({'path':name,'bytes':len(data),'sha256':sha(data)})
 with tarfile.open(archive,'r:gz') as tar:
  actual=tar.getmembers();assert len(actual)==len(rows)
  for member,row in zip(actual,rows):
   assert member.isfile() and member.name==row['path'];data=tar.extractfile(member).read();assert len(data)==row['bytes'] and sha(data)==row['sha256']
 for source,name in covers:shutil.copyfile(B/source,out/name)
 shutil.copyfile(pathlib.Path(__file__),out/pathlib.Path(__file__).name)
 data=archive.read_bytes();record={'schema':'a2-reviewed-component-publication-custody/1','archiveMembers':len(rows),'archiveMemberBytes':sum(row['bytes'] for row in rows),'archiveBytes':len(data),'archiveSha256':sha(data),'archiveGitBlob':hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest(),'allOriginalMembersAndCompleteCensusesVerified':True,'allArchiveMembersReadBack':True,'scope':scope,'files':rows}
 (out/'PUBLICATION-RECEIVING.json').write_text(json.dumps(record,indent=2)+'\n');print(json.dumps({key:value for key,value in record.items() if key!='files'},indent=2))

bootstrap=sealed('parent-bootstrap-proposal-v1','MANIFEST.json','5db5ffa1f6e57cef3e4b3f99aa467a7ee67e9c4f8908b31c38a0158fda586656',['SEAL.json'])
bootstrap+=sealed('parent-bootstrap-review-v1','MANIFEST.json','52db994802aaa88ce66aa9f275a0dccaf9286b82c1c91fbaa9671ef9322a1025',['SEAL.json'])
emit('bootstrap-publication-package','passive-bootstrap-source-and-review.tar.gz',bootstrap,[
 ('parent-bootstrap-proposal-v1/API-AND-REPORT.md','API-AND-REPORT.md'),('parent-bootstrap-proposal-v1/GENERATED-RECEIVING.json','GENERATED-RECEIVING.json'),('parent-bootstrap-review-v1/REVIEW.md','REVIEW.md'),('parent-bootstrap-review-v1/MANIFEST.json','REVIEW-MANIFEST.json'),('parent-bootstrap-review-v1/CONTROL-RESULTS.json','CONTROL-RESULTS.json')],
 'Complete source/build/actual-generated-NodeVM proposal and non-author review. Every generated output is externally bound, not duplicated in this archive. Selected hosts, native/browser/visual/physical/human and closure remain unqualified.')
transport=sealed('source-publication-proposal-v3','REVIEW-MANIFEST.json','5777b6d3b9579b79a3bc8fb2e85273110da09137384870bd4b3212975eed6cb8',[])
transport+=sealed('source-publication-v3-review','MANIFEST.json','50f62ebfa9246605110c3523105c8abfee1e901301e8f358354f757ed9387ce8',['SEAL.json'])
capacity=B/'publication-capacity-plan';assert sha((capacity/'PLAN.md').read_bytes())=='a2c20f2473519907b0163da9c5e015958727cad7e425e682609183227600c1e9'
assert {p.name for p in capacity.iterdir()}=={'PLAN.md','OBSERVATIONS.json'}
transport += [(capacity/name,'publication-capacity-plan/'+name) for name in ['PLAN.md','OBSERVATIONS.json']]
emit('transport-v3-publication-package','transport-v3-mechanism-and-review.tar.gz',transport,[
 ('source-publication-proposal-v3/README.md','MECHANISM.md'),('source-publication-proposal-v3/EFFECTS.md','EFFECTS.md'),('source-publication-v3-review/REVIEW.md','REVIEW.md'),('source-publication-v3-review/MANIFEST.json','REVIEW-MANIFEST.json'),('publication-capacity-plan/PLAN.md','CAPACITY-PLAN.md')],
 'Complete v3 mechanism/static-event proposal and independent43-method review, plus exact capacity observations. Production payload, rendered workflow, clean production receiver and actual publication effects remain separate receiving requirements.')
