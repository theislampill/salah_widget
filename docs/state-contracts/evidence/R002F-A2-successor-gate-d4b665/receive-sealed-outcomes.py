import datetime, gzip, hashlib, io, json, pathlib, shutil, stat, tarfile

BASE = pathlib.Path('/workspace/scratch/b36a38df86ff')
OUT = BASE / 'source-gate-publication-package'
OUT.mkdir(exist_ok=True)
SUBJECTS = [
    ('source-gate-d4b665-review', 'REVIEW-OUTPUT-MANIFEST.json', '034ed6ebd4d422bc3b809728c9ca8911ff45cbe2d79e32cc912c79b2f3c0769f'),
    ('nonblank-outcome-review', 'EVIDENCE-MANIFEST.json', 'ed8e95b0101675c82016e5c6c65f38416a9f6633e9086a52e26b6efbd0ff2543'),
    ('parent-review-v1', 'MANIFEST.json', '5086f7b43a802ec6a89b0cce3fe8238fa1fd5daf9b43e6ccaa2453ad1c040e78'),
]

def digest(data):
    return hashlib.sha256(data).hexdigest()

def file_record(path, relative):
    data = path.read_bytes()
    return {'path': relative, 'bytes': len(data), 'sha256': digest(data),
            'gitBlob': hashlib.sha1(('blob ' + str(len(data)) + '\0').encode() + data).hexdigest()}

received = []
for directory, seal_name, expected_seal in SUBJECTS:
    root = BASE / directory
    seal = root / seal_name
    assert digest(seal.read_bytes()) == expected_seal, directory
    packet = json.loads(seal.read_bytes())
    rows = packet['files']
    names = {row['path'] for row in rows}
    assert len(names) == len(rows)
    assert names == {p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()} - {seal_name}
    total = 0
    for row in rows:
        relative = pathlib.PurePosixPath(row['path'])
        assert not relative.is_absolute() and '..' not in relative.parts
        path = root / relative
        assert stat.S_ISREG(path.lstat().st_mode) and not path.is_symlink()
        data = path.read_bytes()
        assert len(data) == row['bytes'] and digest(data) == row['sha256'], row['path']
        total += len(data)
    received.append({'directory': directory, 'manifest': seal_name, 'manifestSha256': expected_seal,
                     'listedFiles': len(rows), 'listedBytes': total,
                     'completeFilesIncludingSeal': len(rows) + 1,
                     'completeBytesIncludingSeal': total + seal.stat().st_size,
                     'exactCensusAndAllMemberHashesMatch': True})

gate = BASE / SUBJECTS[0][0]
archive = OUT / 'hosted-source-gate-d4b665.tar.gz'
inventory = []
with archive.open('wb') as raw:
    with gzip.GzipFile(fileobj=raw, mode='wb', filename='', mtime=0) as compressed:
        with tarfile.open(fileobj=compressed, mode='w|', format=tarfile.PAX_FORMAT) as bundle:
            for path in sorted(gate.rglob('*')):
                if path.is_dir():
                    continue
                assert stat.S_ISREG(path.lstat().st_mode) and not path.is_symlink()
                relative = 'source-gate-d4b665-review/' + path.relative_to(gate).as_posix()
                record = file_record(path, relative)
                inventory.append(record)
                item = tarfile.TarInfo(relative)
                item.size = record['bytes']; item.mode = 0o644; item.uid = item.gid = 0; item.mtime = 0
                bundle.addfile(item, io.BytesIO(path.read_bytes()))

expected = {row['path']: row for row in inventory}
with tarfile.open(archive, 'r:gz') as bundle:
    members = bundle.getmembers()
    assert len(members) == len(expected)
    assert {item.name for item in members} == set(expected)
    for item in members:
        assert item.isfile() and not item.name.startswith('/') and '..' not in pathlib.PurePosixPath(item.name).parts
        row = expected[item.name]
        data = bundle.extractfile(item).read()
        assert len(data) == row['bytes'] and digest(data) == row['sha256']

(OUT / 'PAYLOAD-MANIFEST.json').write_text(json.dumps({'schema': 'a2-source-gate-publication-payload/1',
    'memberCount': len(inventory), 'memberBytes': sum(row['bytes'] for row in inventory),
    'archive': file_record(archive, archive.name), 'files': inventory}, indent=2) + '\n')
shutil.copyfile(gate / 'REVIEW.md', OUT / 'REVIEW.md')
shutil.copyfile(gate / 'REVIEW-OUTPUT-MANIFEST.json', OUT / 'REVIEW-OUTPUT-MANIFEST.json')
shutil.copyfile(gate / 'final-reconciliation.json', OUT / 'final-reconciliation.json')
record = {'schema': 'a2-root-sealed-outcomes-receiving/1', 'receivedAtUtc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'subjects': received, 'gateArchive': file_record(archive, archive.name),
    'gateArchiveMemberCount': len(inventory), 'gateArchiveMemberBytes': sum(row['bytes'] for row in inventory),
    'archiveStreamVerified': True, 'sourceOrBrowserReplay': False,
    'scope': 'Root custody receiving and packaging of the exact independent reports; no additional product qualification.'}
(OUT / 'ROOT-RECEIVING.json').write_text(json.dumps(record, indent=2) + '\n')
shutil.copyfile(pathlib.Path(__file__), OUT / 'receive-sealed-outcomes.py')
print(json.dumps(record, indent=2))
