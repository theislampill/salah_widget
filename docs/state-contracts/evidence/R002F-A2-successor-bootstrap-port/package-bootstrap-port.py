import gzip, hashlib, io, json, pathlib, shutil, tarfile

B = pathlib.Path('/workspace/scratch/b36a38df86ff')
sha = lambda data: hashlib.sha256(data).hexdigest()
specs = [
    ('bootstrap-canonical-port', '51fb70c933399b1d21c3ff6fbaa2035f33bc8b4ba3413389b8ac3f9079233270'),
    ('bootstrap-canonical-port-review', '02e7cb39bf35f13408a93cb82e0e4c49cdeb4ef87d760eb441238e21f3802777'),
]
members = []
packets = {}
for name, pin in specs:
    root = B / name
    raw = (root / 'MANIFEST.json').read_bytes()
    assert sha(raw) == pin
    rows = json.loads(raw)['files']
    names = {r['path'] for r in rows} | {'MANIFEST.json', 'SEAL.json'}
    assert len(names) == len(rows) + 2
    assert {p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()} == names
    for row in rows:
        p = root / row['path']
        assert p.is_file() and not p.is_symlink()
        data = p.read_bytes()
        assert len(data) == row['bytes'] and sha(data) == row['sha256']
    packets[name] = (root, names)

# The complete non-author packet already contains every author member verbatim.
# Retain that complete packet once instead of duplicating its author subtree.
author, author_names = packets['bootstrap-canonical-port']
review, review_names = packets['bootstrap-canonical-port-review']
for name in sorted(author_names):
    nested = review / 'received/port' / name
    assert nested.is_file() and not nested.is_symlink()
    assert nested.read_bytes() == (author / name).read_bytes()
members.extend((review / name, 'bootstrap-canonical-port-review/' + name) for name in sorted(review_names))

out = B / 'bootstrap-port-publication-package'
out.mkdir(exist_ok=False)
archive = out / 'passive-bootstrap-canonical-port-and-review.tar.gz'
census = []
with archive.open('wb') as f:
    with gzip.GzipFile(fileobj=f, filename='', mode='wb', mtime=0) as z:
        with tarfile.open(fileobj=z, mode='w|', format=tarfile.PAX_FORMAT) as t:
            for source, name in members:
                assert not source.is_symlink()
                data = source.read_bytes()
                info = tarfile.TarInfo(name)
                info.mode = 0o644
                info.uid = info.gid = info.mtime = 0
                info.size = len(data)
                t.addfile(info, io.BytesIO(data))
                census.append({'path': name, 'bytes': len(data), 'sha256': sha(data)})
with tarfile.open(archive, 'r:gz') as t:
    actual = t.getmembers()
    assert len(actual) == len(census)
    for member, row in zip(actual, census):
        assert member.isfile() and member.name == row['path']
        data = t.extractfile(member).read()
        assert len(data) == row['bytes'] and sha(data) == row['sha256']

for source, name in [
    ('bootstrap-canonical-port/AUTHOR-PORT-REPORT.md', 'AUTHOR-REPORT.md'),
    ('bootstrap-canonical-port/VERIFICATION.json', 'AUTHOR-VERIFICATION.json'),
    ('bootstrap-canonical-port-review/REVIEW.md', 'REVIEW.md'),
    ('bootstrap-canonical-port-review/MANIFEST.json', 'REVIEW-MANIFEST.json'),
    ('bootstrap-canonical-port-review/FINAL-READBACK.json', 'FINAL-READBACK.json'),
]:
    shutil.copyfile(B / source, out / name)
shutil.copyfile(pathlib.Path(__file__), out / pathlib.Path(__file__).name)
data = archive.read_bytes()
record = {
    'schema': 'a2-reviewed-component-publication-custody/1',
    'archiveMembers': len(census),
    'archiveMemberBytes': sum(r['bytes'] for r in census),
    'archiveBytes': len(data),
    'archiveSha256': sha(data),
    'archiveGitBlob': hashlib.sha1(f'blob {len(data)}\0'.encode() + data).hexdigest(),
    'allOriginalMembersAndCompleteCensusesVerified': True,
    'allArchiveMembersReadBack': True,
    'completeAuthorPacketNestedAt': 'bootstrap-canonical-port-review/received/port/',
    'authorMembersVerifiedIdentical': len(author_names),
    'scope': 'Complete nine-path canonical port, exact four registry insertions, source/generated associations, independent five-case and 46-case receiving. Publication, native/browser qualification, host selection, acceptance and closure remain separate.',
    'files': census,
}
(out / 'PUBLICATION-RECEIVING.json').write_text(json.dumps(record, indent=2) + '\n')
print(json.dumps({k: v for k, v in record.items() if k != 'files'}, indent=2))
