import gzip,hashlib,io,json,pathlib,shutil,tarfile
B=pathlib.Path('/workspace/scratch/b36a38df86ff');R=B/'salah_widget';O=R/'docs/state-contracts/evidence/R002F-A2-successor-parent-port';O.mkdir(exist_ok=False)
sha=lambda b:hashlib.sha256(b).hexdigest()
specs=[('parent-canonical-port','606f5e7a4c2525e40a925263b56b48d2265c7e8fe7aea0824aa98aaa1587696a','bbc7f16c956ec19b9b3eedbc82131ca1f315e09f78c54cb7e828f16e3b78b06a'),('parent-port-review','e4ee9978477bab50d99f883b1a64da7e1d9598330b236507efaf90fc981e9d6d','d546387ffc584b2d6ec2cef77b5cde95fab25db681c5aba7829d0374f64edd85')]
inputs=[];receiving=[]
for name,pin,seal in specs:
 P=B/name;assert sha((P/'MANIFEST.json').read_bytes())==pin and sha((P/'SEAL.json').read_bytes())==seal
 v=json.loads((P/'MANIFEST.json').read_bytes());rows=v['files'];names={r['path'] for r in rows}|{'MANIFEST.json','SEAL.json'}
 assert len(names)==len(rows)+2 and {p.relative_to(P).as_posix() for p in P.rglob('*') if p.is_file()}==names
 for row in rows:
  p=P/row['path'];assert p.is_file() and not p.is_symlink();d=p.read_bytes();assert len(d)==row['bytes'] and sha(d)==row['sha256']
 receiving.append({'root':name,'manifestSha256':pin,'sealSha256':seal,'listedFiles':len(rows),'listedBytes':sum(r['bytes'] for r in rows),'completeCensusAndAllHashesMatch':True})
 inputs.extend((P/p,name+'/'+p) for p in sorted(names))
archive=O/'parent-canonical-port-and-review.tar.gz';payload=[]
with archive.open('wb') as raw:
 with gzip.GzipFile(fileobj=raw,filename='',mode='wb',mtime=0) as comp:
  with tarfile.open(fileobj=comp,mode='w|',format=tarfile.PAX_FORMAT) as tar:
   for p,relative in inputs:
    data=p.read_bytes();row={'path':relative,'bytes':len(data),'sha256':sha(data)};payload.append(row)
    i=tarfile.TarInfo(relative);i.mode=0o644;i.size=len(data);i.uid=i.gid=i.mtime=0;tar.addfile(i,io.BytesIO(data))
with tarfile.open(archive,'r:gz') as tar:
 actual=tar.getmembers();assert len(actual)==len(payload)
 for item,row in zip(actual,payload):
  assert item.isfile() and item.name==row['path'];d=tar.extractfile(item).read();assert len(d)==row['bytes'] and sha(d)==row['sha256']
copies=[('parent-canonical-port/AUTHOR-PORT-REPORT.md','AUTHOR-PORT-REPORT.md'),('parent-canonical-port/MANIFEST.json','AUTHOR-MANIFEST.json'),('parent-canonical-port/SEAL.json','AUTHOR-SEAL.json'),('parent-canonical-port/PORT-MAP.json','PORT-MAP.json'),('parent-canonical-port/registry.patch','registry.patch'),('parent-port-review/REVIEW.md','REVIEW.md'),('parent-port-review/RESULTS.json','RESULTS.json'),('parent-port-review/MANIFEST.json','REVIEW-MANIFEST.json'),('parent-port-review/SEAL.json','REVIEW-SEAL.json'),('parent-port-review/ledger-final/ADMIN-REVIEW.json','ADMIN-REVIEW.json')]
for source,target in copies:shutil.copyfile(B/source,O/target)
shutil.copyfile(pathlib.Path(__file__),O/pathlib.Path(__file__).name)
d=archive.read_bytes();record={'schema':'a2-parent-port-publication-receiving/1','subjects':receiving,'archive':{'path':archive.name,'bytes':len(d),'sha256':sha(d),'gitBlob':hashlib.sha1(f'blob {len(d)}\0'.encode()+d).hexdigest()},'archiveMembers':len(payload),'archiveMemberBytes':sum(r['bytes'] for r in payload),'allArchiveMembersReadBack':True,'files':payload,'scope':'Complete author port and separate non-author code/registry/administrative receiving; exact optional source only. No host, generated topology, native or acceptance claim.'}
(O/'PUBLICATION-RECEIVING.json').write_text(json.dumps(record,indent=2)+'\n');print(json.dumps({k:v for k,v in record.items() if k!='files'},indent=2))
