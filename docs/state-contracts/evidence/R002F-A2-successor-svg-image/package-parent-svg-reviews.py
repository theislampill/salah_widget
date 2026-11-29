"""Receive immutable source/review packets and archive their exact populations.

This is custody packaging, not a product test or lifecycle decision. Existing
packets are read only; only the two new publication directories are written.
"""
import datetime
import gzip
import hashlib
import io
import json
import pathlib
import shutil
import stat
import tarfile

BASE = pathlib.Path('/workspace/scratch/b36a38df86ff')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def record(path, name):
    data = path.read_bytes()
    return {'path': name, 'bytes': len(data), 'sha256': sha(data),
            'gitBlob': hashlib.sha1(f'blob {len(data)}\0'.encode() + data).hexdigest()}


def receive(name, expected, seal=None, excluded_tree=None):
    root = BASE / name
    manifest = root / 'MANIFEST.json'
    assert sha(manifest.read_bytes()) == expected, (name, 'manifest')
    body = json.loads(manifest.read_bytes())
    rows = body['files']
    names = [row['path'] for row in rows]
    assert len(names) == len(set(names))
    complete = set(names) | {'MANIFEST.json'}
    if seal:
        assert sha((root / 'SEAL.json').read_bytes()) == seal, (name, 'seal')
        complete.add('SEAL.json')
    actual = set()
    for path in root.rglob('*'):
        if path.is_dir():
            continue
        rel = path.relative_to(root).as_posix()
        if excluded_tree and rel.startswith(excluded_tree + '/'):
            continue
        assert stat.S_ISREG(path.lstat().st_mode) and not path.is_symlink(), rel
        actual.add(rel)
    assert actual == complete, (name, 'census', sorted(actual - complete), sorted(complete - actual))
    for row in rows:
        rel = pathlib.PurePosixPath(row['path'])
        assert not rel.is_absolute() and '..' not in rel.parts
        path = root / rel
        data = path.read_bytes()
        assert len(data) == row['bytes'] and sha(data) == row['sha256'], (name, row['path'])
    return {'root': name, 'manifestSha256': expected, 'sealSha256': seal,
            'listedMembers': len(rows), 'listedBytes': sum(r['bytes'] for r in rows),
            'completeMembers': len(complete),
            'completeBytes': sum((root / rel).stat().st_size for rel in complete),
            'declaredPostSealTreeExcluded': excluded_tree,
            'exactCensusAndEveryMemberHashMatch': True}, [(root / rel, name + '/' + rel) for rel in sorted(complete)]


def package(output_name, archive_name, subjects, copies):
    out = BASE / output_name
    out.mkdir(exist_ok=False)
    received, files = [], []
    for args in subjects:
        receipt, members = receive(*args)
        received.append(receipt)
        files.extend(members)
    archive = out / archive_name
    inventory = []
    with archive.open('wb') as raw:
        with gzip.GzipFile(fileobj=raw, filename='', mode='wb', mtime=0) as compressed:
            with tarfile.open(fileobj=compressed, mode='w|', format=tarfile.PAX_FORMAT) as bundle:
                for path, name in sorted(files, key=lambda item: item[1]):
                    row = record(path, name)
                    inventory.append(row)
                    info = tarfile.TarInfo(name)
                    info.size, info.mode, info.uid, info.gid, info.mtime = row['bytes'], 0o644, 0, 0, 0
                    bundle.addfile(info, io.BytesIO(path.read_bytes()))
    expected = {row['path']: row for row in inventory}
    with tarfile.open(archive, 'r:gz') as bundle:
        members = bundle.getmembers()
        assert len(members) == len(expected) and {m.name for m in members} == set(expected)
        for member in members:
            assert member.isfile() and not member.name.startswith('/') and '..' not in pathlib.PurePosixPath(member.name).parts
            row = expected[member.name]
            data = bundle.extractfile(member).read()
            assert len(data) == row['bytes'] and sha(data) == row['sha256']
    publication = {'schema': 'a2-parent-svg-publication-payload/1',
        'archive': record(archive, archive.name), 'memberCount': len(inventory),
        'memberBytes': sum(row['bytes'] for row in inventory), 'files': inventory}
    (out / 'PUBLICATION-MANIFEST.json').write_text(json.dumps(publication, indent=2) + '\n')
    for source, target in copies:
        shutil.copyfile(BASE / source, out / target)
    shutil.copyfile(pathlib.Path(__file__), out / pathlib.Path(__file__).name)
    root_receiving = {'schema': 'a2-root-parent-svg-packet-receiving/1',
        'receivedAtUtc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'subjects': received, 'archive': publication['archive'],
        'archiveMemberCount': publication['memberCount'], 'archiveMemberBytes': publication['memberBytes'],
        'allArchivedBytesIndependentlyReadBack': True, 'sourceOrBrowserReplay': False,
        'scope': 'Exact custody packaging of historical author and non-author records, including negative outputs. No new product qualification.'}
    (out / 'ROOT-RECEIVING.json').write_text(json.dumps(root_receiving, indent=2) + '\n')
    print(json.dumps(root_receiving, indent=2))


package('parent-publication-package', 'parent-source-and-review-history.tar.gz', [
    ('parent-proposal-v1', 'a4424021629332ded309a5b668f185b24255b0d574810070db479adb248140e2'),
    ('parent-review-v1', '5086f7b43a802ec6a89b0cce3fe8238fa1fd5daf9b43e6ccaa2453ad1c040e78'),
    ('parent-proposal-v2', 'ebe7b626dfa9df0587f0f22a6133118e9c2ac779e9dc1aa7447a511c6e60049a'),
    ('parent-review-v2', 'e24bd7f0c0c099ddd8b492e9cd0f6dc28c024dff2b62ce8370038605bb4aca0b'),
    ('parent-proposal-v3', '4395bdbc160e1d5450b36998986745cb4b1330e4a98a88e5cae018aea69a218b',
     '0ac185e626dbc691ffa6d571ff5e1a22dfcf0add4b43e50793f22f6207e00fd2'),
    ('parent-review-v3', '037e31ba751e8c3eb0887760cde2933f3842443fefbd0e27ba5335d24ade2efe'),
], [
    ('parent-review-v3/REVIEW.md', 'REVIEW-V3.md'),
    ('parent-review-v3/FINDINGS.json', 'FINDINGS-V3.json'),
    ('parent-review-v3/RESULTS.json', 'RESULTS-V3.json'),
    ('parent-review-v3/MANIFEST.json', 'REVIEW-V3-MANIFEST.json'),
    ('parent-review-v2/REVIEW.md', 'REVIEW-V2.md'),
    ('parent-review-v1/REVIEW.md', 'REVIEW-V1.md'),
    ('parent-proposal-v1/API-AND-HOST-PLAN.md', 'API-AND-HOST-PLAN-V1.md'),
    ('parent-proposal-v2/API-DELTA.md', 'API-DELTA-V2.md'),
    ('parent-proposal-v3/API-DELTA.md', 'API-DELTA-V3.md'),
    ('parent-proposal-v3/AUTHOR-REPORT.md', 'AUTHOR-REPORT-V3.md'),
    ('parent-proposal-v3/MANIFEST.json', 'AUTHOR-V3-MANIFEST.json'),
    ('parent-proposal-v3/SEAL.json', 'AUTHOR-V3-SEAL.json'),
    ('parent-proposal-v3/v2-to-v3.patch', 'v2-to-v3.patch'),
])

package('svg-image-publication-package', 'svg-image-source-reviews-and-outcome.tar.gz', [
    ('svg-image-filter-proposal/v1', '13b22abc301e389f90076c6a4a41ccdf9e57ccad8fbca1aead668aed1ed3d425',
     '7fbd6cbbe10ee96b784f2d64c2f902800fb917d7a01f0e8459ca39aab01a7e75', 'browser-run-001'),
    ('svg-instrument-review-v1', '307a4493716dc62cb326bf8f2e119cda62161fc52f673614fe10c3664faed95f',
     '246dd2a7ed7fafbac0abcacef6ba012e18cd023028e5eab541878da01c305047'),
    ('svg-image-outcome-review', '2857dc6c1b548e5dc7d8731a83a8cbf82b8a819205b543d55995f95b9ee6fc24',
     'c47bce0cf3fb3df93c386522f4cd223a246d93138044080611fb60b2257b6875'),
], [
    ('svg-image-outcome-review/REPORT.md', 'OUTCOME-REVIEW.md'),
    ('svg-image-outcome-review/OUTCOME.json', 'OUTCOME.json'),
    ('svg-image-outcome-review/MANIFEST.json', 'OUTCOME-MANIFEST.json'),
    ('svg-image-outcome-review/SEAL.json', 'OUTCOME-SEAL.json'),
    ('svg-image-outcome-review/pixel-review.json', 'pixel-review.json'),
    ('svg-image-outcome-review/process-review.json', 'process-review.json'),
    ('svg-image-outcome-review/peer-limitation.json', 'peer-limitation.json'),
    ('svg-instrument-review-v1/REPORT.md', 'SOURCE-REVIEW.md'),
    ('svg-instrument-review-v1/MANIFEST.json', 'SOURCE-REVIEW-MANIFEST.json'),
    ('svg-instrument-review-v1/SEAL.json', 'SOURCE-REVIEW-SEAL.json'),
    ('svg-image-outcome-review/run/capability/svg-image-filter-research.json', 'svg-image-filter-research.json'),
    ('svg-image-outcome-review/operator/operator-receipt.json', 'operator-receipt.json'),
])
