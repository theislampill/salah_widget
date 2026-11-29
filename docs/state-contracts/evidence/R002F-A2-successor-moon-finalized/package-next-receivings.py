import gzip,hashlib,io,json,pathlib,shutil,tarfile
B=pathlib.Path('/workspace/scratch/b36a38df86ff')
sha=lambda data:hashlib.sha256(data).hexdigest()
def package(source,manifest_name,pin,extras,output,archive_name,covers,scope):
 source=B/source;output=B/output;assert sha((source/manifest_name).read_bytes())==pin
 manifest=json.loads((source/manifest_name).read_bytes());rows=manifest['files']
 names={row['path'] for row in rows}|{manifest_name,*extras};assert len(names)==len(rows)+1+len(extras)
 assert {p.relative_to(source).as_posix() for p in source.rglob('*') if p.is_file()}==names
 for row in rows:
  path=source/row['path'];assert not path.is_symlink();data=path.read_bytes();assert len(data)==row['bytes'] and sha(data)==row['sha256']
 output.mkdir(exist_ok=False);archive=output/archive_name;payload=[]
 with archive.open('wb') as raw:
  with gzip.GzipFile(fileobj=raw,filename='',mode='wb',mtime=0) as compressed:
   with tarfile.open(fileobj=compressed,mode='w|',format=tarfile.PAX_FORMAT) as tar:
    for name in sorted(names):
     data=(source/name).read_bytes();relative=source.name+'/'+name;payload.append({'path':relative,'bytes':len(data),'sha256':sha(data)})
     info=tarfile.TarInfo(relative);info.mode=0o644;info.uid=info.gid=info.mtime=0;info.size=len(data);tar.addfile(info,io.BytesIO(data))
 with tarfile.open(archive,'r:gz') as tar:
  members=tar.getmembers();assert len(members)==len(payload)
  for member,row in zip(members,payload):
   assert member.isfile() and member.name==row['path'];data=tar.extractfile(member).read();assert len(data)==row['bytes'] and sha(data)==row['sha256']
 for name in covers:shutil.copyfile(source/name,output/name)
 shutil.copyfile(pathlib.Path(__file__),output/pathlib.Path(__file__).name)
 data=archive.read_bytes();record={'schema':'a2-next-receiving-publication-custody/1','source':source.name,'manifestSha256':pin,'allManifestMembersAndCompleteCensusVerified':True,'archiveMembers':len(payload),'archiveMemberBytes':sum(row['bytes'] for row in payload),'archiveBytes':len(data),'archiveSha256':sha(data),'archiveGitBlob':hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest(),'allArchiveMembersReadBack':True,'scope':scope,'files':payload}
 (output/'PUBLICATION-RECEIVING.json').write_text(json.dumps(record,indent=2)+'\n')
 print(json.dumps({key:value for key,value in record.items() if key!='files'},indent=2))

package('source-gate-edcb-review','REVIEW-OUTPUT-MANIFEST.json','45eabb790960d7b6854caf65e871885d643ea719e503181e06bbe8e03372f119',[],
 'source-gate-edcb-publication-package','hosted-source-gate-edcb.tar.gz',
 ['REVIEW.md','REVIEW-OUTPUT-MANIFEST.json','job-artifact-source-joins.json','terminal-census.json'],
 'Complete exact edcb run46256949380 receiving; PASS_WITH_DECLARED_FAILURES (10). No future source/build/native qualification.')
package('moon-finalized-receiving','manifest.json','b771654bcc1c324bb7f9159504078b2a94abebda1004eca73ceab8810b12a94c',['seal.json'],
 'moon-finalized-publication-package','canonical-moon-finalized-receiving.tar.gz',
 ['report.md','manifest.json','seal.json','verification.json'],
 'Complete bounded public438/eb/5885 source/finalization receiving. Historical ecf/438 interface review unchanged; exact-selection cleanup future.')
