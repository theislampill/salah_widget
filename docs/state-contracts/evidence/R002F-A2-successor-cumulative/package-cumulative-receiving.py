import datetime, gzip, hashlib, io, json, pathlib, shutil, stat, tarfile

BASE = pathlib.Path('/workspace/scratch/b36a38df86ff')
REVIEW = BASE / 'cumulative-prerequisites-review'
ORIGINAL = pathlib.Path('/workspace/scratch/c1255643dee2/recovery/evidence02/analysis/admission-repair-independent-review')
OUT = BASE / 'cumulative-publication-package'
assert OUT.is_dir() and {p.name for p in OUT.iterdir()} == {'packaging-attempt-001.py', 'packaging-attempt-001.json', 'packaging-attempt-002.py', 'packaging-attempt-002.json'}
def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def check_packet(root, seal_hash, sidecar=False):
    manifest = root / 'MANIFEST.json'; assert sha(manifest) == seal_hash
    packet = json.loads(manifest.read_bytes()); rows = packet['entries']
    assert len({row['path'] for row in rows}) == len(rows) == packet['entryCount']
    names = {row['path'] for row in rows}
    extra = {'MANIFEST.json'}
    extra_bytes = manifest.stat().st_size
    if sidecar:
        seal = root / 'SEAL.txt'
        assert seal.read_text() == seal_hash + '  MANIFEST.json\n'
        assert sha(seal) == '5b82ebe6cf3044ad7e7eef5d9450f34879071cc0bc5673d2f798c396dd597667'
        extra.add('SEAL.txt'); extra_bytes += seal.stat().st_size
    assert names | extra == {p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}
    total = 0
    for row in rows:
        name = pathlib.PurePosixPath(row['path']); assert not name.is_absolute() and '..' not in name.parts
        path = root / name; assert stat.S_ISREG(path.lstat().st_mode) and not path.is_symlink()
        assert path.stat().st_size == row['bytes'] and sha(path) == row['sha256']; total += row['bytes']
    assert total == packet['totalBytes']
    return {'root': str(root), 'manifestSha256': seal_hash, 'listedFiles': len(rows), 'listedBytes': total,
            'completeFiles': len(rows) + len(extra), 'completeBytes': total + extra_bytes}

received = [check_packet(REVIEW, '15ba6499c6df7eb9e8e5e7f18ec8facb353357fb0d80ba0d02ab3b0e2cc0104c', True),
            check_packet(ORIGINAL, 'c3357cc9d5fe8129331dc50ae3eacb89f76b066322cbc5e81724c9371f5e4286')]
for name in ('REPORT.md', 'MANIFEST.json'):
    assert (ORIGINAL / name).read_bytes() == (REVIEW / 'evidence/original-admission-review' / name).read_bytes()
members = []
archive = OUT / 'cumulative-prerequisites-evidence.tar.gz'
with archive.open('wb') as stream:
    with gzip.GzipFile(fileobj=stream, mode='wb', filename='', mtime=0) as compressed:
        with tarfile.open(fileobj=compressed, mode='w|', format=tarfile.PAX_FORMAT) as tar:
            for root, prefix in [(REVIEW, 'cumulative-prerequisites-review'), (ORIGINAL, 'original-admission-review-full')]:
                for path in sorted(root.rglob('*')):
                    if path.is_dir(): continue
                    assert stat.S_ISREG(path.lstat().st_mode) and not path.is_symlink()
                    name = prefix + '/' + path.relative_to(root).as_posix(); data = path.read_bytes()
                    row = {'path': name, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(),
                           'gitBlob': hashlib.sha1(('blob ' + str(len(data)) + '\0').encode() + data).hexdigest()}
                    members.append(row); item = tarfile.TarInfo(name); item.size = len(data)
                    item.mode = 0o644; item.uid = item.gid = 0; item.mtime = 0; tar.addfile(item, io.BytesIO(data))
expected = {row['path']: row for row in members}
with tarfile.open(archive, 'r:gz') as tar:
    actual = tar.getmembers(); assert len(actual) == len(expected) and {item.name for item in actual} == set(expected)
    for item in actual:
        assert item.isfile() and not item.name.startswith('/') and '..' not in pathlib.PurePosixPath(item.name).parts
        data = tar.extractfile(item).read(); row = expected[item.name]
        assert len(data) == row['bytes'] and hashlib.sha256(data).hexdigest() == row['sha256']
data = archive.read_bytes()
record = {'schema': 'a2-cumulative-publication-receiving/1', 'receivedAtUtc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'received': received, 'archive': {'path': archive.name, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(),
        'gitBlob': hashlib.sha1(('blob ' + str(len(data)) + '\0').encode() + data).hexdigest()},
    'members': len(members), 'memberBytes': sum(row['bytes'] for row in members), 'allMembersByteVerified': True,
    'originalSealsUnchanged': True, 'supplement': 'All original admission review members are additionally preserved; no original source/test execution was repeated.',
    'files': members}
(OUT / 'PUBLICATION-MANIFEST.json').write_text(json.dumps(record, indent=2) + '\n')
for name in ('REPORT.md', 'COORDINATOR-NOTE.md', 'source-path-map.json', 'source-path-map.tsv', 'engineering-namespace-comparison.json', 'source-bindings.json', 'MANIFEST.json', 'SEAL.txt'):
    shutil.copyfile(REVIEW / name, OUT / name)
shutil.copyfile(ORIGINAL / 'REPORT.md', OUT / 'original-admission-review.md')
shutil.copyfile(ORIGINAL / 'MANIFEST.json', OUT / 'original-admission-manifest.json')
shutil.copyfile(pathlib.Path(__file__), OUT / 'package-cumulative-receiving.py')
print(json.dumps({key: value for key, value in record.items() if key != 'files'}, indent=2))
