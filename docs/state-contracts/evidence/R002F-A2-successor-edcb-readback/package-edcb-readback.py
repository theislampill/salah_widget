import gzip,hashlib,io,json,pathlib,shutil,tarfile
B=pathlib.Path('/workspace/scratch/b36a38df86ff');E=B/'successor-evidence';O=B/'edcb-readback-publication-package';O.mkdir(exist_ok=False)
sha=lambda data:hashlib.sha256(data).hexdigest()
names=['parent-svg-publication-frozen-target.json','parent-svg-publication-ref-readback.json','parent-svg-publication-remote-readback.json','parent-svg-publication-local-association.json','edcb-comment-readbacks.json','edcb-terminal-and-moon-comment-readbacks.json']
archive=O/'edcb-publication-readbacks.tar.gz';rows=[]
with archive.open('wb') as raw:
 with gzip.GzipFile(fileobj=raw,filename='',mode='wb',mtime=0) as compressed:
  with tarfile.open(fileobj=compressed,mode='w|',format=tarfile.PAX_FORMAT) as tar:
   for name in names:
    data=(E/name).read_bytes();info=tarfile.TarInfo('edcb-publication-readbacks/'+name);info.mode=0o644;info.uid=info.gid=info.mtime=0;info.size=len(data);tar.addfile(info,io.BytesIO(data));rows.append({'path':info.name,'bytes':len(data),'sha256':sha(data)})
with tarfile.open(archive,'r:gz') as tar:
 members=tar.getmembers();assert len(members)==len(rows)
 for member,row in zip(members,rows):
  assert member.isfile() and member.name==row['path'];data=tar.extractfile(member).read();assert len(data)==row['bytes'] and sha(data)==row['sha256']
for name in names[:4]:shutil.copyfile(E/name,O/name)
shutil.copyfile(pathlib.Path(__file__),O/pathlib.Path(__file__).name)
data=archive.read_bytes();record={'schema':'a2-edcb-publication-readbacks-custody/1','subjectCommit':'edcbfec0b6d077f376367290a044f257f2688871','subjectTree':'76f8374ebe80ce3fd62574f9104215ba03fa6c1a','memberCount':len(rows),'memberBytes':sum(row['bytes'] for row in rows),'archiveBytes':len(data),'archiveSha256':sha(data),'archiveGitBlob':hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest(),'allMembersReadBack':True,'scope':'Six explicitly selected exact publication/ref/tree/local-association and comment readbacks; not a claim to archive every preparatory upload observation','files':rows}
(O/'PUBLICATION-RECEIVING.json').write_text(json.dumps(record,indent=2)+'\n');print(json.dumps({key:value for key,value in record.items() if key!='files'},indent=2))
