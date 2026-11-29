"""Build only this publication package from exact existing sealed evidence."""
from pathlib import Path, PurePosixPath
import datetime as dt
import gzip
import hashlib
import io
import json
import os
import stat
import sys
import tarfile
import time

ROOT = Path('/workspace/scratch/b36a38df86ff')
OUT = Path(__file__).resolve().parent
ARCHIVE_NAME = 'nonblank-outcome-publication.tar.gz'
SEALED = [
    ('v2-instrument-inputs', 'nonblank-product-proposal-v2', 'REVIEW-MANIFEST.json',
     '3f03c322db91e23d43a984667cf8ba2c1b95b85c08edd04f02afabcd790e437c', 76),
    ('v1-source-review-gap', 'nonblank-instrument-review', 'EVIDENCE-MANIFEST.json',
     '5f11f00faec81e97eaf74edc89c98069a5c5682b9646e6adaa7b783e6a3321bc', 33),
    ('v2-source-review-pass', 'nonblank-instrument-review-v2', 'EVIDENCE-MANIFEST.json',
     '747a0bde449882c5f0a4f2fef903557f242fc770f7b9cc1e94eaf733e74a1d71', 38),
    ('actual-outcome-review-pass', 'nonblank-outcome-review', 'EVIDENCE-MANIFEST.json',
     'ed8e95b0101675c82016e5c6c65f38416a9f6633e9086a52e26b6efbd0ff2543', 59),
]


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + '\n').encode()


def canonical_sha(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def byte_identity(data):
    return {'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(),
            'gitBlob': hashlib.sha1(('blob ' + str(len(data)) + '\0').encode() + data).hexdigest()}


def file_identity(path):
    assert stat.S_ISREG(path.lstat().st_mode) and not path.is_symlink(), str(path)
    return byte_identity(path.read_bytes())


def safe_name(name):
    p = PurePosixPath(name)
    assert name and not p.is_absolute() and '\\' not in name and '\x00' not in name
    assert name == p.as_posix() and all(c not in ('', '.', '..') for c in name.split('/'))
    assert len(name.encode()) <= 255 and len(p.name.encode()) <= 100
    return name


def write_new(name, value):
    data = encoded(value)
    with (OUT / name).open('xb') as stream:
        stream.write(data)
    return data


def verify_original_census(base, expected, allowed_prefix=None):
    observed = set()
    for p in base.rglob('*'):
        assert not p.is_symlink(), str(p)
        if p.is_file():
            observed.add(str(p.relative_to(base)))
    allowed = {n for n in observed if allowed_prefix and n.startswith(allowed_prefix + '/')}
    assert observed - allowed == expected, (str(base), sorted(observed - allowed - expected), sorted(expected - observed))
    return sorted(allowed)


started = dt.datetime.now(dt.timezone.utc).isoformat()
clock = time.monotonic()
assert OUT == ROOT / 'nonblank-publication-package'
assert not (OUT / ARCHIVE_NAME).exists()
catalog = {}
source_rows = []
seals = []
source_manifests = {}
for role, dirname, seal_name, seal_sha, count in SEALED:
    base = ROOT / dirname
    raw = (base / seal_name).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == seal_sha, dirname
    m = json.loads(raw)
    source_manifests[role] = m
    declared = m['files']
    assert len(declared) == len({r['path'] for r in declared}) == count
    expected_paths = {r['path'] for r in declared} | {seal_name}
    allowed = verify_original_census(base, expected_paths, 'browser-run-001' if role == 'v2-instrument-inputs' else None)
    for row in [*declared, {'path': seal_name, 'bytes': len(raw), 'sha256': seal_sha}]:
        name = safe_name(dirname + '/' + row['path'])
        source = base / row['path']
        assert source.resolve().is_relative_to(base.resolve())
        actual = file_identity(source)
        assert actual['bytes'] == row['bytes'] and actual['sha256'] == row['sha256'], name
        assert name not in catalog
        record = {'archivePath': name, 'originalPath': str(source), 'group': role, **actual}
        source_rows.append(record)
        catalog[name] = {'source': source, **actual}
    seals.append({'role': role, 'originalRoot': str(base), 'archivePrefix': dirname,
                  'sealPath': seal_name, 'sealSha256': seal_sha, 'declaredMembers': count,
                  'filesIncludingSeal': count + 1, 'retainedDisposition': m.get('disposition', m.get('status')),
                  'allowedOriginalOutputFilesOutsideInputCensus': allowed})
source_rows.sort(key=lambda r: r['archivePath'])
assert len(source_rows) == 210 and sum(r['bytes'] for r in source_rows) == 4482990
assert source_manifests['v1-source-review-gap']['disposition'] == 'GAP-REVISE'
assert source_manifests['v2-source-review-pass']['disposition'] == 'PASS'
assert source_manifests['actual-outcome-review-pass']['disposition'] == 'PASS'

aliases = []
outcome_identities = json.loads((ROOT / 'nonblank-outcome-review/identity-receipt.json').read_bytes())
retained = outcome_identities['retained']
assert len(retained) == 32
for row in retained:
    source = Path(row['source'])
    assert source.is_relative_to(ROOT)
    name = safe_name('nonblank-outcome-review/' + row['retained'])
    actual = file_identity(source)
    assert actual == {k: catalog[name][k] for k in ['bytes', 'sha256', 'gitBlob']}
    assert actual['bytes'] == row['bytes'] and actual['sha256'] == row['sha256']
    aliases.append({'originalPath': str(source), 'archivePath': name, **actual,
                    'reason': 'Exact run/operator bytes already present in complete sealed outcome review.'})
run_root = ROOT / 'nonblank-product-proposal-v2/browser-run-001'
operator_root = ROOT / 'nonblank-product-execution-001'
for base, count in [(run_root, 26), (operator_root, 5)]:
    received_paths = {str(Path(r['originalPath']).relative_to(base)) for r in aliases if Path(r['originalPath']).is_relative_to(base)}
    assert len(received_paths) == count
    verify_original_census(base, received_paths)
assert next(r for r in aliases if r['originalPath'] == str(operator_root / 'operator-receipt.json'))['sha256'] == '0aaf7d1120680b85b851bc996e5b1ee8cf1871b65fdd522acfbff56c86d5aed8'

v1_base = ROOT / 'nonblank-product-proposal'
v1_sha = '2c93345b73c3fcd3d65de8abd1468a077c78624dcaa0fa97835cb92b3df8cc7a'
v1_raw = (v1_base / 'REVIEW-MANIFEST.json').read_bytes()
assert hashlib.sha256(v1_raw).hexdigest() == v1_sha
v1_manifest = json.loads(v1_raw)
assert len(v1_manifest['files']) == 36
verify_original_census(v1_base, {r['path'] for r in v1_manifest['files']} | {'REVIEW-MANIFEST.json'})
for row in [*v1_manifest['files'], {'path': 'REVIEW-MANIFEST.json', 'bytes': len(v1_raw), 'sha256': v1_sha}]:
    source = v1_base / row['path']
    name = safe_name('nonblank-product-proposal-v2/prior-v1/' + row['path'])
    actual = file_identity(source)
    assert actual == {k: catalog[name][k] for k in ['bytes', 'sha256', 'gitBlob']}
    assert actual['bytes'] == row['bytes'] and actual['sha256'] == row['sha256']
    aliases.append({'originalPath': str(source), 'archivePath': name, **actual,
                    'reason': 'Complete original V1 proposal already retained byte for byte under V2 prior-v1.'})
aliases.sort(key=lambda r: r['originalPath'])
assert len(aliases) == 69
nested_seals = [{'role': 'original-v1-proposal', 'originalRoot': str(v1_base),
                 'archivePrefix': 'nonblank-product-proposal-v2/prior-v1', 'sealPath': 'REVIEW-MANIFEST.json',
                 'sealSha256': v1_sha, 'declaredMembers': 36, 'filesIncludingSeal': 37,
                 'retainedDisposition': v1_manifest['status']}]

input_receipt = {'schema': 'a2-nonblank-publication-input-receiving/1', 'pass': True,
                 'meaning': 'Deterministic content receipt for frozen input bytes; execution timestamps remain in the outer build receipt.',
                 'originalRoot': str(ROOT), 'sourceFiles': len(source_rows), 'sourceBytes': sum(r['bytes'] for r in source_rows),
                 'sourceCensusSha256': canonical_sha(source_rows), 'exactOriginalAliases': len(aliases),
                 'aliasCensusSha256': canonical_sha(aliases), 'originalSeals': seals, 'nestedSeals': nested_seals,
                 'allSourceBytesVerified': True, 'allAliasBytesVerified': True, 'allOriginalPopulationsVerified': True,
                 'originalAbsolutePathsRewritten': False, 'runtimeAssetBytesCopied': False,
                 'browserOrInstrumentExecuted': False, 'canonicalOrGitModified': False}
write_new('INPUT-RECEIPT.json', input_receipt)
publication_rows = []
for name in ['COVER.md', 'build-package.py', 'receive-package.py', 'INPUT-RECEIPT.json']:
    path = OUT / name
    actual = file_identity(path)
    archive_name = safe_name('publication/' + name)
    catalog[archive_name] = {'source': path, **actual}
    publication_rows.append({'archivePath': archive_name, 'group': 'publication-metadata', **actual})
all_rows = sorted(source_rows + publication_rows, key=lambda r: r['archivePath'])
payload = {'schema': 'a2-nonblank-publication-payload/1', 'meaning': 'Byte-retaining package; no new source/native/acceptance qualification.',
           'originalRoot': str(ROOT), 'originalPathSemanticsPreserved': True, 'locationIndependentExecutionClaim': False,
           'archiveFormat': {'tar': 'USTAR', 'regularFilesOnly': True, 'ordering': 'lexicographic relative POSIX paths',
                             'modeOctal': '0644', 'uid': 0, 'gid': 0, 'mtime': 0, 'ownerNames': '',
                             'gzipMtime': 0, 'gzipFilename': '', 'gzipCompressionLevel': 9},
           'sealedInputs': seals, 'nestedSeals': nested_seals, 'originalLocationAliases': aliases,
           'sourceEvidenceFileCount': len(source_rows), 'sourceEvidenceBytes': sum(r['bytes'] for r in source_rows),
           'fileCountExcludingThisManifest': len(all_rows), 'archiveMemberCount': len(all_rows) + 1,
           'manifestSelfExcluded': True, 'manifestArchivePath': 'publication/PAYLOAD-MANIFEST.json', 'files': all_rows,
           'runtimeAssets': {'included': False, 'count': 82, 'bytes': 140121960,
                             'assetListArchivePath': 'nonblank-product-proposal-v2/RUNTIME-ASSETS.json',
                             'perFilePublishedGitJoinsArchivePath': 'nonblank-outcome-review/identity-receipt.json',
                             'productCommit': 'ecf996e495dcfd33306dab46635d6a522d571293',
                             'productTree': 'e7e127ccf00b427728e7cf312ff0c0bb3d82da79',
                             'executionCommit': 'd4b665ae9bffb9c457661b7f51013ec78c42c821',
                             'executionTree': '870681ec4b8cb439eb05809b20c1a8008f2a3e75'},
           'preservedDispositions': {'V1SourceReview': 'GAP-REVISE', 'V2SourceReview': 'PASS at instrument-source scope',
                                    'execution001Receiving': 'PASS at bounded outcome-receiving scope',
                                    'legacyDerivatives': 'UNQUALIFIED', 'nativeS1SelectedProducerPhysicalHumanAcceptance': 'ABSENT OR OUTSIDE SCOPE'}}
write_new('PAYLOAD-MANIFEST.json', payload)
catalog[payload['manifestArchivePath']] = {'source': OUT / 'PAYLOAD-MANIFEST.json', **file_identity(OUT / 'PAYLOAD-MANIFEST.json')}


def archive_to(sink):
    with gzip.GzipFile(filename='', mode='wb', fileobj=sink, compresslevel=9, mtime=0) as gz:
        with tarfile.open(fileobj=gz, mode='w|', format=tarfile.USTAR_FORMAT) as tar:
            for name in sorted(catalog):
                row = catalog[name]
                data = row['source'].read_bytes()
                assert byte_identity(data) == {k: row[k] for k in ['bytes', 'sha256', 'gitBlob']}, name
                info = tarfile.TarInfo(safe_name(name))
                info.type = tarfile.REGTYPE
                info.size = len(data)
                info.mode = 0o644
                info.uid = info.gid = info.mtime = 0
                info.uname = info.gname = ''
                tar.addfile(info, io.BytesIO(data))


archive = OUT / ARCHIVE_NAME
with archive.open('xb') as stream:
    archive_to(stream)
archive_identity = file_identity(archive)


class ComparingSink:
    def __init__(self, path, expected_size):
        self.reference = path.open('rb')
        self.bytes = 0
        self.sha = hashlib.sha256()
        self.blob = hashlib.sha1(('blob ' + str(expected_size) + '\0').encode())

    def write(self, data):
        assert self.reference.read(len(data)) == data, 'Deterministic rebuild byte mismatch'
        self.bytes += len(data)
        self.sha.update(data)
        self.blob.update(data)
        return len(data)

    def flush(self):
        pass

    def finish(self):
        assert self.reference.read(1) == b''
        self.reference.close()
        return {'bytes': self.bytes, 'sha256': self.sha.hexdigest(), 'gitBlob': self.blob.hexdigest()}


comparison = ComparingSink(archive, archive_identity['bytes'])
archive_to(comparison)
rebuilt_identity = comparison.finish()
assert rebuilt_identity == archive_identity
for row in source_rows:
    assert file_identity(Path(row['originalPath'])) == {k: row[k] for k in ['bytes', 'sha256', 'gitBlob']}
for row in aliases:
    assert file_identity(Path(row['originalPath'])) == {k: row[k] for k in ['bytes', 'sha256', 'gitBlob']}
receipt = {'schema': 'a2-nonblank-publication-build/1', 'pass': True, 'startedUtc': started,
           'finishedUtc': dt.datetime.now(dt.timezone.utc).isoformat(), 'elapsedSeconds': time.monotonic() - clock,
           'program': {'path': str(Path(__file__)), **file_identity(Path(__file__))},
           'runtime': {'executable': sys.executable, 'version': sys.version},
           'archive': {'path': ARCHIVE_NAME, **archive_identity},
           'payloadManifest': {'path': 'PAYLOAD-MANIFEST.json', **file_identity(OUT / 'PAYLOAD-MANIFEST.json')},
           'inputReceipt': {'path': 'INPUT-RECEIPT.json', **file_identity(OUT / 'INPUT-RECEIPT.json')},
           'archiveMembers': len(catalog), 'sourceEvidenceFiles': len(source_rows), 'sourceEvidenceBytes': sum(r['bytes'] for r in source_rows),
           'deterministicRebuild': {'byteForByteEqual': True, 'secondArchiveRetained': False, **rebuilt_identity},
           'sourceBytesUnchangedAfterBuild': True, 'aliasBytesUnchangedAfterBuild': True,
           'runtimeAssetsCopied': False, 'canonicalOrGitModified': False, 'browserOrInstrumentExecuted': False,
           'memberCensus': [{'path': n, **{k: catalog[n][k] for k in ['bytes', 'sha256', 'gitBlob']}} for n in sorted(catalog)]}
write_new('BUILD-RECEIPT.json', receipt)
print(json.dumps({'pass': True, 'archive': archive_identity, 'archiveMembers': len(catalog),
                  'payloadManifestSha256': file_identity(OUT / 'PAYLOAD-MANIFEST.json')['sha256'],
                  'deterministicByteEquality': True, 'sourceFiles': len(source_rows), 'aliases': len(aliases)}))
