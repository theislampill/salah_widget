"""Verify a pinned package without extracting or executing archived content."""
from pathlib import Path, PurePosixPath
import argparse
import datetime as dt
import hashlib
import json
import re
import sys
import tarfile
import time
import zlib

MAX_ARCHIVE = 10 * 1024 * 1024
MAX_TAR = 16 * 1024 * 1024
MAX_MEMBER = 8 * 1024 * 1024
MANIFEST_PATH = 'publication/PAYLOAD-MANIFEST.json'


def identity(data):
    return {'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(),
            'gitBlob': hashlib.sha1(('blob ' + str(len(data)) + '\0').encode() + data).hexdigest()}


def canonical_sha(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def safe_name(name):
    path = PurePosixPath(name)
    return bool(name) and not path.is_absolute() and '\\' not in name and not any(ord(c) < 32 for c in name) and \
        name == path.as_posix() and all(c not in ('', '.', '..') for c in name.split('/')) and \
        len(name.encode()) <= 255 and len(path.name.encode()) <= 100


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', type=Path, required=True)
    parser.add_argument('--expected-sha256', required=True)
    parser.add_argument('--expected-git-blob', required=True)
    parser.add_argument('--expected-payload-sha256', required=True)
    parser.add_argument('--receipt', type=Path, required=True)
    args = parser.parse_args()
    assert re.fullmatch('[0-9a-f]{64}', args.expected_sha256)
    assert re.fullmatch('[0-9a-f]{40}', args.expected_git_blob)
    assert re.fullmatch('[0-9a-f]{64}', args.expected_payload_sha256)
    assert not args.receipt.exists() and args.receipt.parent.is_dir()
    started = dt.datetime.now(dt.timezone.utc).isoformat()
    clock = time.monotonic()
    checks = []

    def require(name, condition):
        checks.append({'name': name, 'pass': bool(condition)})
        assert condition, name

    require('archive regular and bounded', args.archive.is_file() and not args.archive.is_symlink() and args.archive.stat().st_size <= MAX_ARCHIVE)
    raw = args.archive.read_bytes()
    archive_identity = identity(raw)
    require('archive SHA-256 and Git blob pins', archive_identity['sha256'] == args.expected_sha256 and archive_identity['gitBlob'] == args.expected_git_blob)
    require('deterministic gzip header', raw[:4] == b'\x1f\x8b\x08\x00' and raw[4:8] == b'\0'*4 and raw[8] == 2)
    decoder = zlib.decompressobj(16 + zlib.MAX_WBITS)
    tar_bytes = decoder.decompress(raw, MAX_TAR + 1)
    require('single complete CRC-checked gzip stream within bound', len(tar_bytes) <= MAX_TAR and decoder.eof and
            decoder.unused_data == b'' and decoder.unconsumed_tail == b'')
    members = {}
    contents = {}
    names = []
    offset = 0
    while True:
        header = tar_bytes[offset:offset+512]
        require('complete tar header at ' + str(offset), len(header) == 512)
        if header == b'\0'*512:
            require('two zero end headers and zero record padding', tar_bytes[offset:offset+1024] == b'\0'*1024 and
                    len(tar_bytes) - offset <= 10240 + 1024 and not any(tar_bytes[offset:]))
            break
        info = tarfile.TarInfo.frombuf(header, 'utf-8', 'strict')
        require('safe regular USTAR member ' + info.name, safe_name(info.name) and info.name not in members and
                info.type == tarfile.REGTYPE and header[257:263] == b'ustar\0' and header[263:265] == b'00' and
                info.linkname == '' and info.mode == 0o644 and info.uid == info.gid == info.mtime == 0 and
                info.uname == info.gname == '' and info.devmajor == info.devminor == 0 and 0 <= info.size <= MAX_MEMBER)
        body_start = offset + 512
        body_end = body_start + info.size
        next_offset = body_start + ((info.size + 511) // 512) * 512
        require('complete member and zero padding ' + info.name, next_offset <= len(tar_bytes) and not any(tar_bytes[body_end:next_offset]))
        data = tar_bytes[body_start:body_end]
        members[info.name] = identity(data)
        contents[info.name] = data
        names.append(info.name)
        offset = next_offset
    require('lexicographic unique regular census', names == sorted(names) and len(names) == len(set(names)))
    require('payload manifest pin', MANIFEST_PATH in members and members[MANIFEST_PATH]['sha256'] == args.expected_payload_sha256)
    payload = json.loads(contents[MANIFEST_PATH])
    require('payload schema and explicit self exclusion', payload['schema'] == 'a2-nonblank-publication-payload/1' and
            payload['manifestSelfExcluded'] is True and payload['manifestArchivePath'] == MANIFEST_PATH)
    declared = payload['files']
    require('complete declared census and counts', len(declared) == len({r['archivePath'] for r in declared}) ==
            payload['fileCountExcludingThisManifest'] and len(members) == payload['archiveMemberCount'] and
            set(members) == {r['archivePath'] for r in declared} | {MANIFEST_PATH})
    for row in declared:
        require('exact bytes ' + row['archivePath'], members[row['archivePath']] == {k: row[k] for k in ['bytes', 'sha256', 'gitBlob']})
    seal_results = []
    for seal in payload['sealedInputs'] + payload['nestedSeals']:
        prefix = seal['archivePrefix'] + '/'
        name = prefix + seal['sealPath']
        require('original seal ' + name, members[name]['sha256'] == seal['sealSha256'])
        inner = json.loads(contents[name])
        expected = {prefix + r['path'] for r in inner['files']} | {name}
        present = {n for n in members if n.startswith(prefix)}
        require('complete original population ' + seal['archivePrefix'], len(inner['files']) == seal['declaredMembers'] and
                len(expected) == seal['filesIncludingSeal'] and present == expected)
        for row in inner['files']:
            actual = members[prefix + row['path']]
            require('original sealed member ' + prefix + row['path'], actual['bytes'] == row['bytes'] and actual['sha256'] == row['sha256'])
        require('original disposition preserved ' + seal['archivePrefix'], inner.get('disposition', inner.get('status')) == seal['retainedDisposition'])
        seal_results.append({'role': seal['role'], 'prefix': seal['archivePrefix'], 'sha256': members[name]['sha256'],
                             'membersIncludingSeal': len(expected), 'retainedDisposition': seal['retainedDisposition']})
    aliases = payload['originalLocationAliases']
    require('unique original-location alias census', len(aliases) == len({r['originalPath'] for r in aliases}) == 69)
    for row in aliases:
        require('exact retained alias ' + row['originalPath'], PurePosixPath(row['originalPath']).is_absolute() and
                members[row['archivePath']] == {k: row[k] for k in ['bytes', 'sha256', 'gitBlob']})
    input_receipt = json.loads(contents['publication/INPUT-RECEIPT.json'])
    source_rows = [r for r in declared if r['group'] != 'publication-metadata']
    require('complete 210-file frozen source/evidence census', len(source_rows) == payload['sourceEvidenceFileCount'] == input_receipt['sourceFiles'] == 210 and
            sum(r['bytes'] for r in source_rows) == payload['sourceEvidenceBytes'] == input_receipt['sourceBytes'] == 4482990)
    require('input receiving census hashes exact', input_receipt['pass'] is True and
            input_receipt['sourceCensusSha256'] == canonical_sha(source_rows) and input_receipt['aliasCensusSha256'] == canonical_sha(aliases) and
            input_receipt['originalSeals'] == payload['sealedInputs'] and input_receipt['nestedSeals'] == payload['nestedSeals'])
    require('no location-independent execution or copied asset claim', payload['originalPathSemanticsPreserved'] is True and
            payload['locationIndependentExecutionClaim'] is False and payload['runtimeAssets']['included'] is False and
            input_receipt['originalAbsolutePathsRewritten'] is False and input_receipt['runtimeAssetBytesCopied'] is False)
    outcome_prefix = 'nonblank-outcome-review/'
    source_dispositions = {r['role']: r['retainedDisposition'] for r in seal_results}
    require('distinct source and outcome opinions preserved', source_dispositions['v1-source-review-gap'] == 'GAP-REVISE' and
            source_dispositions['v2-source-review-pass'] == source_dispositions['actual-outcome-review-pass'] == 'PASS')
    preserved_failure = json.loads(contents[outcome_prefix + 'stability-terminal.json'])
    correction = json.loads(contents[outcome_prefix + 'association-terminal.json'])
    require('reviewer packaging failure and separate correction retained', preserved_failure['exitCode'] == 1 and correction['exitCode'] == 0 and
            b"KeyError: 'src/native/index.html'" in contents[outcome_prefix + 'stability.stderr'])
    witness = json.loads(contents[outcome_prefix + 'received/browser/capability/nonblank-product-witness.json'])
    require('actual witness scope retained without legacy qualification', witness['status'] == 'NONBLANK_SOURCE_WITNESS_OBSERVED' and
            witness['sample']['capture']['legacyPath']['qualified'] is False and witness['selectedProducerQualification'] is False and
            witness['registeredAcceptance'] is False and witness['physicalDisplayMeasurement'] is False)
    result = {'schema': 'a2-nonblank-publication-byte-receiving/1', 'pass': True,
              'scope': 'Exact archive byte receiving only; no extraction, instrument replay, or new product/native/acceptance qualification.',
              'startedUtc': started, 'finishedUtc': dt.datetime.now(dt.timezone.utc).isoformat(), 'elapsedSeconds': time.monotonic() - clock,
              'program': {'path': str(Path(__file__).resolve()), **identity(Path(__file__).read_bytes())},
              'runtime': {'executable': sys.executable, 'version': sys.version},
              'archive': {'path': str(args.archive.resolve()), **archive_identity},
              'payloadManifest': {'archivePath': MANIFEST_PATH, **members[MANIFEST_PATH]},
              'gzipHeaderHex': raw[:10].hex(), 'uncompressedTarBytes': len(tar_bytes),
              'archiveMemberCount': len(members), 'sourceEvidenceFiles': len(source_rows), 'sourceEvidenceBytes': sum(r['bytes'] for r in source_rows),
              'exactOriginalAliases': len(aliases), 'verifiedOriginalSeals': seal_results,
              'checks': checks, 'allMembersRegularSafeAndExact': True, 'extractionOrReplayPerformed': False,
              'memberCensus': [{'path': n, **members[n]} for n in names]}
    with args.receipt.open('x') as stream:
        json.dump(result, stream, indent=2); stream.write('\n')
    print(json.dumps({'pass': True, 'checks': len(checks), 'archive': archive_identity,
                      'archiveMembers': len(members), 'verifiedSeals': len(seal_results), 'exactAliases': len(aliases),
                      'receiptSha256': identity(args.receipt.read_bytes())['sha256']}))


if __name__ == '__main__':
    main()
