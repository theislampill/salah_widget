#!/usr/bin/env python3
"""Independent offline receiving; reads bytes only, never executes received code."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sys

SUBJECT = '9ff1d891a7858e4a2b926625b7c84eb9af982ad3'
TREE = '8340c5ba83ed93803a31de3c4058b0bc8ef40d99'
BASE = '448d2525bd76235dcb3219ce57a91aaa39ef849e'
BASE_TREE = 'a2468df2c4af3df4446560cf773b6efc77e660ba'
ACQUISITION_SHA = '44bc50742c94306a8abd60ad88bb3c6ed84212b12293b0cef164059027fb4529'
EP = 'docs/rlgwo-execution/r003f-pro-completion/firefox-diagnostic-repair/'
CALLER = 'tools/qa/r003f/r003f-firefox-caller.cjs'
TEST = 'tools/qa/r003f/r003f-firefox-caller.test.cjs'
INPUTS = [CALLER, TEST, 'tools/qa/r003f/r003f-firefox-caller-fixtures.cjs',
          'tools/qa/r003f/r003f-firefox-caller-subject.json', 'tools/qa/r003f/r003f-firefox-health-fixture.json']
ARGV = ['node', '--test', '--test-reporter=tap', '--test-concurrency=1', TEST]
GUARD = b'            if(receipt.fatalReasons.length||pending.size)break;\n'
SELECTED = [
    'firefox-diagnostic-boundary/published-source-red.tap',
    'firefox-diagnostic-boundary/published-source-red.json',
    'firefox-diagnostic-author/evidence/freeze.json',
    'firefox-diagnostic-author/evidence/input-identities.json',
    'firefox-diagnostic-author/evidence/diagnostic-observations.json',
    'firefox-diagnostic-author/evidence/smoke-a-original70.tap',
    'firefox-diagnostic-author/evidence/smoke-a-original70.json',
    'firefox-diagnostic-author/evidence/red-appended74-original-source.tap',
    'firefox-diagnostic-author/evidence/red-appended74-original-source.json',
    'firefox-diagnostic-author/evidence/green-enlarged74-repaired-source.tap',
    'firefox-diagnostic-author/evidence/green-enlarged74-repaired-source.json',
    'firefox-diagnostic-source-review.md',
    'firefox-diagnostic-source-review/green.tap', 'firefox-diagnostic-source-review/green.json',
    'firefox-diagnostic-source-review/red.tap', 'firefox-diagnostic-source-review/red.json',
    'firefox-diagnostic-source-review/identities-and-author-evidence.json',
    'firefox-diagnostic-source-review/final-verification.json',
    'firefox-diagnostic-canonical-registration/results.json',
    'firefox-diagnostic-canonical-registration/r003f-firefox-caller.tap',
]

def must(value, message):
    if not value:
        raise ValueError(message)

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def ident(raw):
    return {'bytes': len(raw), 'sha256': sha(raw),
            'gitBlob': hashlib.sha1(b'blob ' + str(len(raw)).encode() + bytes([0]) + raw).hexdigest()}

def unique(pairs):
    value = {}
    for key, item in pairs:
        must(key not in value, 'Duplicate JSON key')
        value[key] = item
    return value

def parse(raw):
    return json.loads(raw, object_pairs_hook=unique,
                      parse_constant=lambda value: (_ for _ in ()).throw(ValueError('Nonfinite JSON')))

def tap(raw):
    text = raw.decode('utf-8')
    must(text.startswith('TAP version 13\n') and 'Bail out!' not in text, 'Incomplete/unsupported TAP')
    cases = [{'number': int(n), 'verdict': verdict, 'name': name}
             for verdict, n, name in re.findall(r'^(not ok|ok) (\d+) - (.+)$', text, re.M)]
    must([x['number'] for x in cases] == list(range(1, len(cases) + 1)), 'Noncontiguous TAP cases')
    counts = {}
    for field in ['tests', 'suites', 'pass', 'fail', 'cancelled', 'skipped', 'todo']:
        found = re.findall(r'^# ' + field + r' (\d+)$', text, re.M)
        must(len(found) == 1, 'Missing/conflicting TAP count: ' + field)
        counts[field] = int(found[0])
    must(re.findall(r'^1\.\.(\d+)$', text, re.M) == [str(len(cases))], 'Wrong TAP terminal plan')
    must(counts['tests'] == len(cases) and counts['pass'] == sum(c['verdict'] == 'ok' for c in cases)
         and counts['fail'] == sum(c['verdict'] == 'not ok' for c in cases), 'TAP case/summary mismatch')
    must(all(counts[k] == 0 for k in ['suites', 'cancelled', 'skipped', 'todo']), 'Unexpected suite/skip/incomplete TAP')
    must(not re.search(r'^(?:not ok|ok) .+ # (?:SKIP|TODO)\b', text, re.M | re.I), 'Hidden TAP directive')
    must(re.search(r'^# duration_ms [0-9.]+\n\Z', text, re.M) is not None, 'TAP terminal is not final')
    observations = [parse(line[2:]) for line in text.splitlines() if line.startswith('# {')]
    return {'counts': counts, 'cases': cases, 'observations': observations}

def check_observations(values, repaired):
    names = ['settled-late', 'still-pending-real-timer', 'malformed-settled-snapshot', 'ordinary-settled-rejection']
    must([x['control'] for x in values] == names, 'Diagnostic observation census differs')
    original_error = {'name': 'Error', 'message': 'controlled original capture failure'}
    teardown = {'requested': True, 'processExit': 'NOT_ESTABLISHED', 'lockRelease': 'NOT_ESTABLISHED', 'adverseFacts': []}
    fatal = [
        [{'code': 'operation-deadline', 'detail': 'failureScreenshot returned after its unchanged deadline'}],
        [{'code': 'pending-operation', 'detail': 'failureScreenshot may still act after cutoff'},
         {'code': 'operation-deadline', 'detail': 'failureScreenshot timer cutoff'},
         {'code': 'pending-operation', 'detail': 'unclosed operation after page cleanup'}],
        [{'code': 'record-snapshot', 'detail': 'failureScreenshot: snapshot non-data or proxy value'}], [],
    ]
    errors = ['failureScreenshot late result', 'failureScreenshot timer cutoff',
              'snapshot non-data or proxy value', 'ordinary settled diagnostic rejection']
    initial = ['integrity', 'create', 'listeners', 'fixed-time', 'weather', 'observers', 'navigate', 'tier', 'settle', 'capture']
    tail = ['close', 'release', 'finalize', 'integrity']
    for i, value in enumerate(values):
        pages = 2 if i == 3 else 1
        expected_counts = {k: pages for k in ['created', 'navigated', 'captured', 'closed', 'released', 'finalized']}
        expected_counts.update(domFinished=0, teardown=1)
        must(value['counts'] == expected_counts and value['status'] == 'FAIL_SOURCE_CONTROL', 'Synthetic failure/cleanup counters changed')
        must(value['operationError'] == original_error and value['teardown'] == teardown, 'Original error or teardown ceiling erased')
        must(value['fatalReasons'] == fatal[i] and value['canAdvance'] is (i == 3), 'Fatal/pending or advancement evidence differs')
        must(value['cleanupErrors'] == [{'operation': 'failureScreenshot', 'name': 'Error', 'message': errors[i]}], 'Original diagnostic error differs')
        if i < 3:
            expected_trace = initial + ['failure-screenshot'] + ([] if repaired else ['terminal-read']) + tail + ['teardown']
        else:
            expected_trace = initial + ['failure-screenshot', 'terminal-read'] + tail + initial + tail + ['teardown']
        must(value['trace'] == expected_trace, 'Actual diagnostic/cleanup request ordering differs')
        if i == 1:
            must(5000 <= value['elapsedMs'] < 60000, 'Original real pending cutoff not observed')
        else:
            must(value['elapsedMs'] is None, 'Unexpected elapsed claim')

def receive(root):
    raw_acq = (root / 'acquisition.json').read_bytes()
    must(sha(raw_acq) == ACQUISITION_SHA, 'Acquisition inventory changed')
    acq = parse(raw_acq)
    must(len(acq['files']) == len({x['path'] for x in acq['files']}) == 37, 'Acquired file census differs')
    for row in acq['files']:
        p = root / row['path']
        must(p.is_file() and not p.is_symlink(), 'Acquired input is not a regular file')
        actual = ident(p.read_bytes())
        must(all(actual[k] == row[k] for k in ['bytes', 'sha256']), 'Acquired bytes changed: ' + row['path'])
        if 'gitBlob' in row:
            must(actual['gitBlob'] == row['gitBlob'], 'Acquired Git blob differs')
    commit = parse((root / 'api/commit.json').read_bytes())
    base = parse((root / 'api/base-commit.json').read_bytes())
    comment = parse((root / 'api/comment.json').read_bytes())
    must(commit['sha'] == SUBJECT and commit['tree']['sha'] == TREE, 'Published subject differs')
    must(base['sha'] == BASE and base['tree']['sha'] == BASE_TREE, 'Canonical preimage origin differs')
    must(comment['id'] == 7256653959 and comment['issue_url'].endswith('/issues/140')
         and SUBJECT in comment['body'], 'Wrong commissioning comment')
    directory = parse((root / 'api/source-directory.json').read_bytes())
    for row in directory:
        p = root / 'source' / row['path']
        if p.is_file():
            actual = ident(p.read_bytes())
            must(row['type'] == 'file' and row['size'] == actual['bytes'] and row['sha'] == actual['gitBlob'], 'Published source/blob join differs')

    source = (root / 'source' / CALLER).read_bytes()
    old = (root / 'preimage' / CALLER).read_bytes()
    tests = (root / 'source' / TEST).read_bytes()
    old_tests = (root / 'preimage' / TEST).read_bytes()
    must(len(GUARD) == 64 and source.count(GUARD) == 1 and source.replace(GUARD, b'', 1) == old, 'Repair is not the sole 64-byte guard')
    must(len(old) == 44064 and len(source) == 44128 and len(old_tests) == 25302
         and tests[:len(old_tests)] == old_tests and len(tests) - len(old_tests) == 7025, 'Source/test preserved boundary differs')
    new_names = re.findall(r"^test\('([^']+)'", tests[len(old_tests):].decode(), re.M)
    must(len(new_names) == 4 and [n[:5] for n in new_names] == ['DG-01', 'DG-02', 'DG-03', 'DG-04'], 'Appended control census differs')
    guard_offset = source.index(GUARD)
    must(source[:guard_offset].endswith(b"for(const [name,limit] of [['failureScreenshot',5000],['terminalRead',2500]]){\n")
         and source[guard_offset + len(GUARD):].startswith(b'            try{await bounded(name,'), 'Guard is outside the intended diagnostic boundary')

    manifest = parse((root / 'source' / EP / 'transcription-manifest.json').read_bytes())
    must(manifest['filesCount'] == len(manifest['files']) == 24 and manifest['canonicalPreimageCommit'] == BASE, 'Wrong transcription inventory')
    mapping = {x['publicationPath']: x for x in manifest['files']}
    originals = {}
    transcriptions = []
    for relative in SELECTED:
        row = mapping[EP + relative]
        portable = (root / 'source' / row['publicationPath']).read_bytes()
        original = portable
        for substitution in reversed(row['substitutions']):
            a, b = substitution['to'].encode(), substitution['from'].encode()
            must(original.count(a) == substitution['occurrences'], 'Declared substitution count differs')
            original = original.replace(a, b)
        must(ident(portable) == row['portable'] and ident(original) == row['original'], 'Portable/original identity differs')
        must((root / 'originals' / row['originalLocator']).read_bytes() == original, 'Retained original reconstruction differs')
        originals[row['originalLocator'].removeprefix('intake/')] = original
        transcriptions.append({'publicationPath': row['publicationPath'], 'originalLocator': row['originalLocator'],
                               'portable': ident(portable), 'original': ident(original), 'byteIdentical': portable == original})
    must(sha(originals['firefox-diagnostic-source-review.md']) == 'a3645033ff71f59fddd010240515245f8f773984be0f6a86c74fb9addfcf45f8', 'Original independent review identity differs')

    identities = {path: {'path': path, **{k: v for k, v in ident((root / 'source' / path).read_bytes()).items() if k != 'gitBlob'}} for path in INPUTS}
    old_identities = {CALLER: {'path': CALLER, 'bytes': len(old), 'sha256': sha(old)},
                      TEST: {'path': TEST, 'bytes': len(old_tests), 'sha256': sha(old_tests)}}
    specs = [
        ('author-original70', 'firefox-diagnostic-author/evidence/smoke-a-original70', 70, 70, 0, False, False),
        ('author-red74', 'firefox-diagnostic-author/evidence/red-appended74-original-source', 74, 71, 3, False, True),
        ('author-green74', 'firefox-diagnostic-author/evidence/green-enlarged74-repaired-source', 74, 74, 0, True, True),
        ('reviewer-green74', 'firefox-diagnostic-source-review/green', 74, 74, 0, True, True),
        ('reviewer-red74', 'firefox-diagnostic-source-review/red', 74, 71, 3, False, True),
    ]
    runs = []
    baseline = None
    observations_by_stage = {}
    for name, prefix, count, passed, failed, repaired, enlarged in specs:
        raw = originals[prefix + '.tap']
        data = tap(raw)
        receipt = parse(originals[prefix + '.json'])
        must(data['counts'] == receipt['counts'] and data['cases'] == receipt['cases'], 'Recorded TAP/receipt census differs: ' + name)
        must((data['counts']['tests'], data['counts']['pass'], data['counts']['fail']) == (count, passed, failed), 'Wrong retained control counts')
        must(receipt['argv'] == ARGV and receipt['executionState'] == 'exited'
             and receipt['exitCode'] == (1 if failed else 0) and receipt['boundSeconds'] == 60
             and 0 < receipt['seconds'] < 60, 'Recorded command terminal/bound differs')
        must(receipt['logBytes'] == len(raw) and receipt['logSha256'] == sha(raw), 'Original command log hash differs')
        must(receipt['inputBefore'] == receipt['inputAfter'], 'Recorded execution inputs changed')
        expected_inputs = [old_identities[p] if (p == CALLER and not repaired) or (p == TEST and not enlarged) else identities[p] for p in INPUTS]
        projected = [{k: row[k] for k in ['path', 'bytes', 'sha256']} for row in receipt['inputBefore']]
        must(projected == expected_inputs, 'Recorded source identity differs from received bytes')
        if baseline is None:
            baseline = data['cases']
        else:
            must(data['cases'][:70] == baseline, 'Original70 names/outcomes changed')
            must([c['name'] for c in data['cases'][70:]] == new_names, 'Appended names differ')
            must([c['number'] for c in data['cases'] if c['verdict'] == 'not ok'] == ([] if repaired else [71, 72, 73]), 'Counterfactual failures differ')
            check_observations(data['observations'], repaired)
            observations_by_stage[name] = data['observations']
            if not repaired:
                text = raw.decode()
                for number in [71, 72, 73]:
                    block = re.search(r'^not ok ' + str(number) + r' - .*?(?=^(?:ok|not ok) \d+ - |\Z)', text, re.M | re.S).group()
                    must(re.search(r'^\s*expected: 0$', block, re.M) and re.search(r'^\s*actual: 1$', block, re.M), 'RED failure is not the retained terminal-read counterexample')
        if 'observations' in receipt:
            must(receipt['observations'] == data['observations'], 'Reviewer observation copy differs from actual TAP')
            must(receipt['stderrBytes'] == 0 and receipt['stderrSha256'] == sha(b''), 'Reviewer stderr declaration differs')
        runs.append({'stage': name, 'counts': data['counts'], 'exitCode': receipt['exitCode'],
                     'seconds': receipt['seconds'], 'argv': receipt['argv'], 'inputUnchanged': True,
                     'tap': ident(raw), 'commandReceipt': ident(originals[prefix + '.json']),
                     'failedCaseNumbers': [c['number'] for c in data['cases'] if c['verdict'] != 'ok'],
                     'observations': data['observations']})

    author_observations = parse(originals['firefox-diagnostic-author/evidence/diagnostic-observations.json'])
    must(author_observations == {'red': observations_by_stage['author-red74'], 'green': observations_by_stage['author-green74']}, 'Author observation archive differs from actual TAP')
    prior_raw = originals['firefox-diagnostic-boundary/published-source-red.tap']
    prior = parse(originals['firefox-diagnostic-boundary/published-source-red.json'])
    prior_tap = tap(prior_raw)
    must((prior_tap['counts']['tests'], prior_tap['counts']['pass'], prior_tap['counts']['fail']) == (2, 0, 2), 'Original root RED erased')
    must(prior['exitCode'] == 1 and prior['executionState'] == 'exited' and 0 < prior['seconds'] < prior['boundSeconds'] == 15
         and prior['logSha256'] == sha(prior_raw) and prior['sourceBefore'] == prior['sourceAfter'] == sha(old), 'Original RED origin/terminal differs')

    registered = parse(originals['firefox-diagnostic-canonical-registration/results.json'])
    must(registered['schema'] == 'salah-native-regressions/2' and registered['status'] == registered['verdict'] == 'PASS'
         and registered['sourceUnchanged'] is True and registered['setupErrors'] == [], 'Registered terminal differs')
    must(len(registered['commands']) == 1 and registered['plannedCommands'] == [{'name': 'r003f-firefox-caller', 'command': ARGV}], 'Selected registration census expanded')
    command = registered['commands'][0]
    must(command['name'] == 'r003f-firefox-caller' and command['command'] == ARGV
         and command['exitCode'] == 0 and command['execution'] == {'state': 'exited', 'returnCode': 0}
         and command['boundSeconds'] == 60 and 0 < command['seconds'] < 60, 'Selected command execution differs')
    must(command['lifecycle'] == ['selected', 'setup-checked', 'running', 'exited', 'output-classified', 'terminal'], 'Selected command lacks complete terminal lifecycle')
    must(command['explicitExclusions'] == command['caseExclusions'] == [] and all(v == [] for v in command['ledger'].values()), 'Selected source result masks cases')
    must(command['setup']['status'] == 'READY' and command['setup']['files'] == [
        {'path': p, 'available': True, 'sha256': identities[p]['sha256']}
        for p in [CALLER, INPUTS[2], TEST, INPUTS[3], INPUTS[4]]], 'Registered setup sources differ')
    source_identity = registered['identity']['source']
    must(source_identity['head'] == BASE and source_identity['tree'] == BASE_TREE
         and source_identity['kind'] == 'git-tree-with-working-overlay' and source_identity['available'] is True,
         'Historical registration head/tree misbound')
    must(source_identity['workingChanges'] == [{'path': p, 'available': True, 'sha256': identities[p]['sha256']} for p in [CALLER, TEST]], 'Registered overlay differs')
    registered_raw = originals['firefox-diagnostic-canonical-registration/r003f-firefox-caller.log']
    registered_tap = tap(registered_raw)
    must(registered_tap['cases'][:70] == baseline and [c['name'] for c in registered_tap['cases'][70:]] == new_names
         and registered_tap['counts']['tests'] == registered_tap['counts']['pass'] == 74
         and registered_tap['counts']['fail'] == 0, 'Registered actual74 TAP differs')
    expected_counts = {k: v for k, v in registered_tap['counts'].items() if k != 'suites'}
    must(command['counts'] == command['output']['counts'] == expected_counts
         and command['output']['status'] == 'PASS' and command['output']['executionProven'] is True, 'Registered output/actual TAP mismatch')
    must(command['log'] == 'r003f-firefox-caller.log' and any(
        x['originalLocator'] == 'intake/firefox-diagnostic-canonical-registration/' + command['log']
        and x['publicationPath'] == EP + 'firefox-diagnostic-canonical-registration/r003f-firefox-caller.tap'
        and x['contentChanged'] is False for x in manifest['filenameAliases']), 'Original log/.tap alias unbound')
    check_observations(registered_tap['observations'], True)

    code = source.decode()
    imports = re.findall(r"require\(['\"]([^'\"]+)['\"]\)", code)
    must(imports == ['node:fs', 'node:path', 'node:crypto', 'node:util', 'node:perf_hooks'], 'Caller dependency imports differ')
    must("module.exports={validatePlan,evaluateHealth,evaluatePage,runHealth,runPair};" in code, 'Caller public API differs')
    must("const SOURCE_KIND='synthetic-source-control';" in code
         and "sink.evidenceKind!=='synthetic-memory'" in code
         and "captured?.nativeQualified!==false||captured?.png!=='NOT_OBTAINED_SYNTHETIC'" in code,
         'Synthetic session/capture ceiling differs')
    must("wrapperProcessQualification:'NOT_ESTABLISHED',lockReleased:false,durableCustody:false" in code
         and "teardown.processExit!=='NOT_ESTABLISHED'||teardown.lockRelease!=='NOT_ESTABLISHED'" in code,
         'Cleanup request ceiling differs')
    must('initialWitness' not in code and 'caller-contract.cjs' not in code and 'pidfd-supervisor' not in code,
         'Unexpected canonical witness/contract integration requires source re-review')
    protocol = (root / 'source/tools/qa/r003f/r003f-firefox-protocol.cjs').read_text()
    must(re.findall(r"require\(['\"]([^'\"]+)['\"]\)", protocol) == ['node:crypto', 'node:util']
         and 'module.exports = Object.freeze({createCollector,project,SOURCE_IDENTITY,BOUNDS});' in protocol,
         'Recorder interface differs')
    bindings = parse((root / 'source/tools/qa/r003f/r003f-firefox-protocol-bindings.json').read_bytes())
    must(all(bindings[k] is False for k in ['nativeQualified', 'runtimeAdmitted', 'productionConstructor', 'canonicalCallerJoined']), 'Recorder admission ceiling differs')
    extracted = parse((root / 'source/tools/qa/r003f/original-source.manifest.json').read_bytes())
    helper = (root / 'source/tools/qa/r003f/original-page-functions.cjs').read_bytes()
    must(extracted['generated']['bytes'] == len(helper) and extracted['generated']['sha256'] == sha(helper)
         and all(x in extracted['exclusions'] for x in ['capture', 'captureContext', 'production caller', 'process/lock/lease witnesses', 'PNG decode']), 'Original helper scope differs')
    must(b'for (const response of heldAssets) response.destroy();' in helper, 'Original held-release effect differs')

    return {
        'schema': 'r003f-independent-bounded-source-receiving/1', 'verified': True,
        'disposition': 'PASS_FOR_64_BYTE_REPAIR_AND_RECORDED_SOURCE_CONTROLS',
        'reviewer': {'identity': '/root/review_caller', 'continuingContext': True, 'freshConversation': False,
                     'peerSourceOrTestAuthor': False, 'receivedCodeExecuted': False,
                     'priorHostedProcessEvidenceReused': False, 'acceptanceAuthority': False},
        'subject': {'commit': SUBJECT, 'tree': TREE, 'preimageCommit': BASE, 'preimageTree': BASE_TREE,
                    'commentId': 7256653959, 'issue': 140},
        'sourceDelta': {'guardBytes': len(GUARD), 'guard': GUARD.decode(), 'guardOccurrences': 1,
                        'guardLine': source[:guard_offset].count(b'\n') + 1, 'removingGuardRecoversFullPreimage': True,
                        'oldTestPrefixBytes': len(old_tests), 'oldTestPrefixSha256': sha(old_tests),
                        'oldTestPrefixUnchanged': True, 'testAppendBytes': len(tests) - len(old_tests),
                        'appendedControls': new_names, 'before': {CALLER: ident(old), TEST: ident(old_tests)},
                        'after': {CALLER: ident(source), TEST: ident(tests)}},
        'receivedInputs': acq['files'], 'selectedEvidenceFiles': 20, 'publishedTranscriptionFiles': 24,
        'transcriptions': transcriptions,
        'originalRootRed': {'counts': prior_tap['counts'], 'exitCode': 1, 'seconds': prior['seconds'], 'tap': ident(prior_raw)},
        'recordedRuns': runs,
        'registeredSelectedExecution': {'identity': registered['identity'], 'command': command,
                                        'tap': ident(registered_raw), 'actualCases': registered_tap['cases'],
                                        'actualObservations': registered_tap['observations'],
                                        'newPublishedHeadHostedExecutionClaimed': False},
        'dependencyBoundary': {
            'caller': 'Only synthetic-source-control sessions and synthetic-memory sinks; no production constructor.',
            'png': 'Caller and fixture require NOT_OBTAINED_SYNTHETIC; original helper explicitly excludes PNG decode/capture orchestration.',
            'recorder': 'Separate createCollector/project source; canonicalCallerJoined/runtimeAdmitted/productionConstructor false.',
            'canonicalR0040InitialWitness7acfAdapted': False,
            'canonicalR0040HeldCaller984Adapted': False,
            'basis': 'Exact caller imports/closed source binding and exported interface; no initial witness, supervisor or caller-contract integration; received recorder remains separately unjoined.',
            'held': 'Original helper returns response.destroy release effects; actual closure authority and canonical held lifecycle/response joins remain integration work.',
        },
        'limits': [
            'This receiver ran only its own offline byte/TAP reducer, no peer program, test, process or browser.',
            'Recorded command logs are historical source-control evidence, not new executions at the published head.',
            'Registered74 identifies the canonical preimage plus the exact repaired two-file overlay, not a new full hosted gate.',
            'Twenty necessary records are received from the 24-file portable manifest; this is not a receipt for all 29 publication files or commits.',
            'Eleven selected records are losslessly restored through declared path substitutions; nine are byte-identical originals.',
            'Original two-case probe/reviewer helper and empty stderr files were not republished; identities and retained command records preserve that limit.',
            'Cleanup traces prove synthetic requests and assertions, not process exit, actual held-socket retirement, lock release or durable custody.',
            'No raw product/media hydration, PNG/native qualification, current R0040 adapter admission, owner acceptance or lifecycle closure.',
        ],
    }

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--bundle', type=Path, default=Path(__file__).resolve().parent)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    try:
        result = receive(args.bundle.resolve())
    except Exception as error:
        result = {'schema': 'r003f-independent-bounded-source-receiving/1', 'verified': False,
                  'disposition': 'RECEIVING_NOT_VERIFIED', 'failure': {'type': type(error).__name__, 'message': str(error)[:1000]}}
    target = args.output or args.bundle / 'receipt.json'
    target.write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps({'verified': result['verified'], 'disposition': result['disposition'],
                      'receipt': str(target), 'failure': result.get('failure')}))
    return 0 if result['verified'] else 1

if __name__ == '__main__':
    sys.exit(main())
