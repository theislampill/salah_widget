import pathlib, json, hashlib, tarfile, datetime

base = pathlib.Path('/workspace/scratch/b36a38df86ff')
root = base / 'nonblank-publication-package'
seal = root / 'PACKAGE-MANIFEST.json'
expected_seal = '5b75c8b49254004573d425beee7f6bc5f486427dfd4758ffd47f8e958d472758'
assert hashlib.sha256(seal.read_bytes()).hexdigest() == expected_seal
packet = json.loads(seal.read_bytes())
rows = packet['files']
names = {row['path'] for row in rows}
assert len(names) == len(rows)
assert names == {path.name for path in root.iterdir() if path.is_file()} - {'PACKAGE-MANIFEST.json'}
for row in rows:
    path = root / row['path']
    assert path.is_file() and not path.is_symlink()
    data = path.read_bytes()
    assert len(data) == row['bytes'] and hashlib.sha256(data).hexdigest() == row['sha256']
    assert hashlib.sha1(('blob ' + str(len(data)) + '\0').encode() + data).hexdigest() == row['gitBlob']

payload = root / 'PAYLOAD-MANIFEST.json'
content = json.loads(payload.read_bytes())
members = {row['archivePath']: row for row in content['files']}
assert len(members) == len(content['files'])
manifest_path = content['manifestArchivePath']
assert manifest_path not in members
members[manifest_path] = {'bytes': payload.stat().st_size,
    'sha256': hashlib.sha256(payload.read_bytes()).hexdigest(), 'originalPath': str(payload)}
assert len(members) == packet['archiveMemberCount'] == 215
metadata_names = {'publication/COVER.md', 'publication/INPUT-RECEIPT.json',
                  'publication/build-package.py', 'publication/receive-package.py'}
assert {name for name, row in members.items() if 'originalPath' not in row} == metadata_names
with tarfile.open(root / packet['archive']['path'], 'r:gz') as archive:
    items = archive.getmembers()
    assert len(items) == len(members) and {item.name for item in items} == set(members)
    for item in items:
        assert item.isfile() and not item.name.startswith('/')
        assert '..' not in pathlib.PurePosixPath(item.name).parts
        row = members[item.name]
        data = archive.extractfile(item).read()
        assert len(data) == row['bytes'] and hashlib.sha256(data).hexdigest() == row['sha256']
        if 'gitBlob' in row:
            assert hashlib.sha1(('blob ' + str(len(data)) + '\0').encode() + data).hexdigest() == row['gitBlob']
        if 'originalPath' in row:
            original = pathlib.Path(row['originalPath'])
        else:
            assert row['group'] == 'publication-metadata' and item.name in metadata_names
            original = root / pathlib.PurePosixPath(item.name).name
        assert original.is_file() and not original.is_symlink()
        assert original.read_bytes() == data, (item.name, 'original mismatch')

record = {'schema': 'a2-root-nonblank-package-receiving/1',
    'receivedUtc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'packageSealSha256': expected_seal, 'outerFilesIncludingSeal': len(rows) + 1,
    'archive': packet['archive'], 'archiveMembers': len(members),
    'allMemberShaSizeGitAndOriginalBytesMatch': True, 'allMembersSafeRegularFiles': True,
    'priorReceivingFailure': 'nonblank-package-root-attempt-001.json',
    'correction': 'Four named publication metadata members bind to the exact outer package files; all other rows retain their declared originalPath.',
    'sourceOrBrowserReplay': False, 'packageMutation': False, 'newQualification': False}
(base / 'successor-evidence' / 'nonblank-package-root-receiving.json').write_text(json.dumps(record, indent=2) + '\n')
print(json.dumps(record, indent=2))
