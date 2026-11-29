#!/usr/bin/env python3
"""Offline byte receiving only. Does not import or execute peer source."""
from pathlib import Path, PurePosixPath
import hashlib
import json
import tarfile

ROOT = Path(__file__).resolve().parent
EVIDENCE = 'docs/state-contracts/evidence/R0035-local-resource-receiving-20261129/'
COMMIT = 'fc0a0ed7a938ab00dd7cc6d846bef6ecb02d99d0'
TREE = '1235c041c86ada7fa1e554f34cef39f9d7888b3a'
PARENT = '9fcb9f9c83e4e827a9e11adc4295d65ff8e21b58'
ARCHIVE_SHA = 'c70267f04c6629d2061aa2910c650a6e0983365342748f5acbfce0b71bb67836'
ARCHIVE_BLOB = '4e01a671879f95d5c39b58b58ed98bad422ac75c'
CLAIMED_PUBLICATION = '977fa9a4ddcf53c69cd25100f399727c036d833fd3e725a8e4c5467ca404e315'
CLAIMED_DOC_REVIEW = 'db33308503f18518abe290a8bdab64bc39b79c75380a125f4be5f3f7c5673f88'

def sha(data):
    return hashlib.sha256(data).hexdigest()

def blob(data):
    return hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()

def safe(name):
    p = PurePosixPath(name)
    assert not p.is_absolute() and '..' not in p.parts and str(p) == name

def write_json(name, value):
    (ROOT / name).write_text(json.dumps(value, indent=2, sort_keys=True) + '\n')

def main():
    transport = json.loads((ROOT / 'text-transport.json').read_text())
    metadata = transport['commit']
    assert (metadata['sha'], metadata['tree'], metadata['parents']) == (COMMIT, TREE, [PARENT])
    assert len(metadata['files']) == 12
    changed = {f['filename']: f['sha'] for f in metadata['files']}
    assert len(changed) == 12
    source_bytes = {}
    publication = []
    for record in transport['received']:
        name = record['path']; safe(name)
        assert record['status'] == 'fulfilled' and record['encoding'] == 'utf-8' and record['error'] is None
        data = record['content'].encode('utf-8')
        assert blob(data) == record['sha'] == record['expectedBlob'] == changed[name]
        assert (ROOT / 'source' / name).read_bytes() == data
        source_bytes[name] = data
        publication.append({'path': name, 'bytes': len(data), 'sha256': sha(data), 'gitBlobSha1': blob(data)})
    archive = (ROOT / 'evidence.tar.xz').read_bytes()
    assert len(archive) == 146180 and sha(archive) == ARCHIVE_SHA and blob(archive) == ARCHIVE_BLOB
    assert changed[EVIDENCE + 'evidence.tar.xz'] == ARCHIVE_BLOB
    publication.append({'path': EVIDENCE + 'evidence.tar.xz', 'bytes': len(archive), 'sha256': sha(archive), 'gitBlobSha1': blob(archive)})
    assert set(changed) == {x['path'] for x in publication}

    supplement = json.loads((ROOT / 'supplementary-transport.json').read_text())
    assert supplement['commit'] == COMMIT
    supplemental = []
    for record in supplement['files']:
        name = record['path']; safe(name)
        assert record['status'] == 'fulfilled' and record['encoding'] == 'utf-8'
        data = record['content'].encode('utf-8')
        assert blob(data) == record['sha']
        target = ROOT / 'source' / name; target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists():
            assert target.read_bytes() == data
        else:
            target.write_bytes(data)
        source_bytes[name] = data
        supplemental.append({'path': name, 'bytes': len(data), 'sha256': sha(data), 'gitBlobSha1': blob(data)})
    assert sha(source_bytes['tools/qa/r0040/png.cjs']) == '9d8209913ff7b4fdeb0aed737932391c0b215645017a693acb4222917036e567'

    manifest_bytes = source_bytes[EVIDENCE + 'MANIFEST.json']
    manifest = json.loads(manifest_bytes)
    assert manifest['parentCommit'] == PARENT
    expected = {m['path']: m for m in manifest['members']}
    assert len(expected) == len(manifest['members']) == 203
    assert sum(x['bytes'] for x in expected.values()) == 4000289
    archive_entries = []
    retained = {}
    with tarfile.open(ROOT / 'evidence.tar.xz', 'r:xz') as source:
        members = source.getmembers()
        assert len(members) == 204 and len({m.name for m in members}) == 204
        assert sum(m.size for m in members) == 4048189
        assert {m.name for m in members} == set(expected) | {'MANIFEST.json'}
        for member in members:
            safe(member.name); assert member.isfile()
            assert member.size <= 4048189
            data = source.extractfile(member).read()
            assert len(data) == member.size
            if member.name == 'MANIFEST.json':
                assert data == manifest_bytes
            else:
                row = expected[member.name]
                assert len(data) == row['bytes'] and sha(data) == row['sha256']
                assert member.mode == int(row['mode'], 8)
            archive_entries.append({'path': member.name, 'bytes': len(data), 'sha256': sha(data), 'mode': oct(member.mode)})
            retained[member.name] = data

    source_matches = []
    for name, data in source_bytes.items():
        matches = [n for n, b in retained.items() if n.endswith('/' + name) and b == data]
        if matches:
            source_matches.append({'publishedPath': name, 'sha256': sha(data), 'archivePaths': matches})
    claims = {}
    for label, digest in [('publicationManifest', CLAIMED_PUBLICATION), ('publicationDocumentationReview', CLAIMED_DOC_REVIEW)]:
        matches = [row['path'] for row in archive_entries + publication + supplemental if row['sha256'] == digest]
        claims[label] = {'advertisedSha256': digest, 'receivedMatchingFiles': matches, 'status': 'RECEIVED' if matches else 'UNRECEIVED'}

    selected = [n for n in retained if n.startswith('receiving/r0035-ordinary-03') or
                n.startswith('receiving/r0035-local-resource-registered-01/') or
                n.startswith('receiving/r0035-local-resource-implementation/check-07/') or
                n.startswith('receiving/r0035-local-resource-implementation/check-08/') or
                n.startswith('receiving/r0035-local-resource-source-review/') and n.rsplit('/', 1)[-1] in
                ('CALLBACK-PROBES.json', 'PARENT-PROBES.json', 'callback-execution.json', 'parent-execution.json') or
                n in ('receiving/r0035-local-resource-source-review/REPORT.md',
                      'receiving/r0035-local-resource-source-review/EVIDENCE-MANIFEST.json',
                      'receiving/r0035-local-resource-implementation/REPORT.md')]
    for name in selected:
        target = ROOT / 'selected-evidence' / name; target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists():
            assert target.read_bytes() == retained[name]
        else:
            target.write_bytes(retained[name])
    independent = source_bytes[EVIDENCE + 'INDEPENDENT-SOURCE-REVIEW.md']
    assert sha(independent) == '56b572d700848833957f613a651a2204955562a30c007c86d87f4e6c77d0c59e'
    assert independent == retained['receiving/r0035-local-resource-source-review/REPORT.md']
    assert source_bytes[EVIDENCE + 'INDEPENDENT-REVIEW-MANIFEST.json'] == retained['receiving/r0035-local-resource-source-review/EVIDENCE-MANIFEST.json']
    registered = retained['receiving/r0035-local-resource-registered-01/results.json']
    assert sha(registered) == 'cc353cf620e3ce20ef77e3ced6163c194f722773c704e860ffcf687caf29ee96'

    def read_record(name):
        return json.loads(retained[name])

    ordinary_prefix = 'receiving/r0035-ordinary-03/'
    ordinary_names = [n for n in retained if n.startswith(ordinary_prefix)]
    outer_names = [n for n in retained if n.startswith('receiving/r0035-ordinary-03-')]
    assert len(ordinary_names) == 13 and len(outer_names) == 7
    nested_manifest = read_record(ordinary_prefix + 'artifact-manifest.json')['files']
    assert len(nested_manifest) == 12
    assert {ordinary_prefix + r['path'] for r in nested_manifest} == set(ordinary_names) - {ordinary_prefix + 'artifact-manifest.json'}
    for row in nested_manifest:
        data = retained[ordinary_prefix + row['path']]
        assert len(data) == row['bytes'] and sha(data) == row['sha256']
    cfg = read_record(ordinary_prefix + 'driver-input.json')
    before = read_record(ordinary_prefix + 'inputs-before.json')
    driver = read_record(ordinary_prefix + 'observation/driver-receipt.json')
    lease = read_record(ordinary_prefix + 'observation/lease.json')
    wrapper = read_record(ordinary_prefix + 'wrapper-receipt.json')
    terminal = read_record(ordinary_prefix + 'supervision/supervision.json')
    lock = read_record(ordinary_prefix + 'lock-terminal.json')
    invocation = read_record(ordinary_prefix + 'invocation.json')
    attempt = read_record('receiving/r0035-ordinary-03-attempt.json')
    intent = read_record('receiving/r0035-ordinary-03-attempt-start.json')
    peer_receiving = read_record('receiving/r0035-ordinary-03-receiving.json')
    assert cfg['runId'] == driver['runId'] == lease['runId'] == wrapper['runId'] == 'r35-1822eb6ed59416d30ae97e9b951d106c'
    assert cfg['inputs'] == before['inputs'] == driver['inputs']
    assert cfg['inputs']['driver'] == '5406bae4cd7eba0a29e2d1ebc09d8b768ce88407d27b8f3434705d82ebdbab10'
    assert cfg['inputs']['wrapper'] == 'ead87829161dfdab217f6657174cd78911b88221b8ab94982085360998c700bf'
    assert cfg['inputs']['supervisor'] == invocation['supervisorSha256'] == '68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d'
    assert cfg['inputs']['driver'] != sha(source_bytes['tools/qa/r0035-observation-driver.cjs'])
    assert cfg['inputs']['wrapper'] != sha(source_bytes['tools/qa/run-r0035-observation.py'])
    assert invocation['inputIdentity']['sha256'] == sha(retained[ordinary_prefix + 'driver-input.json'])
    assert invocation['inputIdentity']['bytes'] == len(retained[ordinary_prefix + 'driver-input.json'])
    assert invocation['argv'][-1] == invocation['inputIdentity']['sha256']
    for key in ['argv', 'sourceCommit', 'callerCommit', 'executionPlanSha256', 'monitorSha256', 'startedUtc']:
        assert attempt[key] == intent[key]
    assert attempt['sourceCommit'] == '57399549a2808eca631fc19fbfe1876df1cc81c7'
    assert attempt['callerCommit'] == PARENT
    assert attempt['returncode'] == attempt['wrapperReturnCode'] == terminal['driverReturnCode'] == 2
    assert retained['receiving/r0035-ordinary-03-chain-status.txt'] == b'2\n'
    assert retained['receiving/r0035-ordinary-03-chain.done'] == b'2026-11-29T10:57:47.284136+00:00\n'
    assert attempt['startedUtc'] == '2026-11-29T10:57:41.717172+00:00'
    assert attempt['finishedUtc'] == '2026-11-29T10:57:47.283665+00:00'
    assert json.loads(retained['receiving/r0035-ordinary-03-wrapper.stdout']) == wrapper
    assert retained['receiving/r0035-ordinary-03-wrapper.stderr'] == b''
    assert driver['completed'] is False and driver['error']['message'] == driver['terminalError'] == 'request URL bound'
    assert 'observation' not in driver and not any(n.endswith(('.png', '.rgba')) for n in ordinary_names)
    assert len(driver['requests']) == driver['attemptLedger']['pwCount'] == driver['attemptLedger']['totalCount'] == 7
    assert driver['attemptLedger']['proxyCount'] == 0 and driver['attemptLedger']['overflow'] is False
    assert sum(e.get('phase') == 'Network.requestWillBeSent' and e.get('message') == 'request URL bound'
               for e in driver['observer']['errors']) == 5
    assert wrapper['admitted'] is False and wrapper['failures'] == [{'type': 'KeyError', 'message': "'observation'"}]
    assert driver['childExited'] is True and driver['childExitCode'] == lease['childExitCode'] == 0
    assert driver['childSignal'] is None and lease['childSignal'] is None
    assert terminal['cleanTerminal'] is False and terminal['cleanupIntervention'] is False
    assert terminal['deadlineExceeded'] is False and terminal['failures'] == []
    assert terminal['remainingOwnedProcesses'] == terminal['remainingLiveOwnedProcesses'] == []
    assert terminal['allObservedOwnedProcessesAbsent'] is True and terminal['leaseParseError'] is None
    assert lease['released'] is True and wrapper['lockReleased'] is True and lock['released'] is True
    assert lock['releaseBasis'] == 'supervised-empty-owned-census'
    for name, digest in peer_receiving['artifactHashes'].items():
        assert sha(retained[ordinary_prefix + name]) == digest
    observed_503 = [r for r in driver['observer']['requests'] if r.get('status') == 503]
    assert len(observed_503) == 1
    assert [{k: r[k] for k in peer_receiving['received503'][0]} for r in observed_503] == peer_receiving['received503']
    assert peer_receiving['frames'] == 0

    author_controls = []
    for label, count, stream in [('check-07', 64, 'stdout'), ('check-08', 44, 'stderr')]:
        prefix = 'receiving/r0035-local-resource-implementation/' + label + '/'
        execution = read_record(prefix + 'execution.json')
        assert execution['returnCode'] == 0
        subjects = read_record(prefix + 'subject-manifest.json')['files']
        assert len(subjects) == 4
        for row in subjects:
            data = retained[prefix + 'subject/' + row['path']]
            assert data == source_bytes[row['path']]
            assert len(data) == row['bytes'] and sha(data) == row['sha256']
        log = retained[prefix + stream].decode()
        if label == 'check-07':
            assert '\nℹ tests 64\n' in log and '\nℹ pass 64\n' in log and '\nℹ fail 0\n' in log
        else:
            assert 'Ran 44 tests' in log and log.endswith('\nOK\n')
        author_controls.append({'label': label, 'recordedExit': 0, 'recordedTests': count,
                                'executionSha256': sha(retained[prefix + 'execution.json']),
                                'logSha256': sha(retained[prefix + stream]), 'sourceBytesJoined': 4})

    reviewer_controls = []
    for label, filename, count, source_key, source_path in [
            ('callback', 'CALLBACK-PROBES.json', 8, 'sourceSha256', 'tools/qa/r0035-observation-driver.cjs'),
            ('parent', 'PARENT-PROBES.json', 22, 'subjectSha256', 'tools/qa/run-r0035-observation.py')]:
        prefix = 'receiving/r0035-local-resource-source-review/'
        result = read_record(prefix + filename)
        execution = read_record(prefix + label + '-execution.json')
        assert result['status'] == 'PASS' and len(result['cases']) == count and all(c['status'] == 'PASS' for c in result['cases'])
        assert result[source_key] == sha(source_bytes[source_path])
        assert execution['exitCode'] == 0 and execution['timedOut'] is False
        joins = {}
        for key in ['probeSha256', 'stdoutSha256', 'stderrSha256']:
            matches = [n for n, b in retained.items() if n.startswith(prefix) and sha(b) == execution[key]]
            assert matches
            joins[key] = {'sha256': execution[key], 'archivePaths': matches}
        reviewer_controls.append({'label': label, 'recordedExit': 0, 'recordedCases': count,
                                  'resultSha256': sha(retained[prefix + filename]),
                                  'executionSha256': sha(retained[prefix + label + '-execution.json']), 'joins': joins})

    registered_result = json.loads(registered)
    assert registered_result['schema'] == 'salah-native-regressions/2'
    assert registered_result['status'] == registered_result['verdict'] == 'PASS'
    assert registered_result['sourceUnchanged'] is True and registered_result['setupErrors'] == []
    assert [c['name'] for c in registered_result['commands']] == ['native-runner-contract', 'r0035-observation-wrapper']
    assert [c['counts'] for c in registered_result['commands']] == [{'tests': 46}, {'passCases': 44, 'failCases': 0, 'notExecutedCases': 0}]
    for command in registered_result['commands']:
        assert command['exitCode'] == 0 and command['status'] == 'PASS'
        for row in command['setup']['files']:
            if row['path'] in source_bytes:
                assert row['sha256'] == sha(source_bytes[row['path']])

    reference = json.loads((ROOT / 'r0040-reference-manifest.json').read_text())
    assert len(reference['files']) == 6
    for row in reference['files']:
        data = (ROOT / 'reference-source' / row['path']).read_bytes()
        assert len(data) == row['bytes'] and sha(data) == row['sha256'] and blob(data) == row['gitBlobSha1']
    assert (ROOT / 'reference-source/tools/qa/r0040/png.cjs').read_bytes() == source_bytes['tools/qa/r0040/png.cjs']

    receipt = {'schema': 'r0035-fc0-independent-byte-receiving/1', 'commit': COMMIT, 'treeMetadata': TREE,
               'soleParentMetadata': PARENT, 'changedPathCount': 12, 'changedFiles': sorted(publication, key=lambda x: x['path']),
               'supplementaryFiles': supplemental, 'archive': {'bytes': len(archive), 'sha256': sha(archive),
               'gitBlobSha1': blob(archive), 'members': 204, 'uncompressedBytes': 4048189,
               'manifestListedBodies': 203, 'entries': archive_entries}, 'exactArchivedSourceMatches': source_matches,
               'advertisedAdditionalIdentities': claims,
               'ordinary03RecordJoins': {'runFiles': 13, 'outerFiles': 7, 'nestedManifestMembers': 12,
                   'runId': cfg['runId'], 'callerCommitRecorded': attempt['callerCommit'],
                   'sourceCommitRecorded': attempt['sourceCommit'], 'driverSha256Recorded': cfg['inputs']['driver'],
                   'wrapperSha256Recorded': cfg['inputs']['wrapper'], 'fc0Runtime': False,
                   'outerReturnCodeRecorded': 2, 'startedUtcRecorded': attempt['startedUtc'],
                   'finishedUtcRecorded': attempt['finishedUtc'], 'elapsedSecondsRecorded': attempt['elapsedSeconds'],
                   'frames': 0, 'driverError': driver['error'], 'wrapperFailures': wrapper['failures'],
                   'requestUrlBoundErrorsWithLostIdentities': 5, 'cleanTerminalRecorded': False,
                   'allObservedOwnedProcessesAbsentRecorded': True, 'lockReleasedRecorded': True,
                   'actual503ReceiptFields': peer_receiving['received503'],
                   'scope': 'Original record bytes and cross-record joins, not re-observed runtime or current process evidence.'},
               'peerRecordedControls': {'author': author_controls, 'reviewer': reviewer_controls,
                   'registeredResultSha256': sha(registered),
                   'registeredCommands': [{k: c[k] for k in ['name', 'exitCode', 'counts', 'status']} for c in registered_result['commands']],
                   'scope': 'Received source-bound original records, not fresh execution or full-project/native qualification.'},
               'r0040ReferenceTuple': reference,
               'scope': 'Byte/hash/population receiving only. No peer execution, fresh tests, browser/runtime, pin adoption, physical/human or acceptance claim.'}
    write_json('byte-receipt.json', receipt)
    print(json.dumps({'changedPaths': 12, 'supplementaryFiles': len(supplemental), 'archiveMembers': 204,
                      'uncompressedBytes': 4048189, 'byteReceiptSha256': sha((ROOT / 'byte-receipt.json').read_bytes()),
                      'archivedSourceMatches': source_matches, 'advertisedAdditionalIdentities': claims}, indent=2))

if __name__ == '__main__':
    main()
