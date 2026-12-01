"""Independent read-only artifact checks for the c4 Linux qualification run."""
import collections
import hashlib
import json
from pathlib import Path, PurePosixPath
import subprocess

BASE = Path(__file__).resolve().parent
REPO = Path('/workspace/scratch/0cd4750fea45/salah_widget')
HEAD = 'c4a18fa5ff7d431742c7a6c2c37119bc0c3070ed'
TREE = 'dc844961f68e668658b3782e824ec059a4b2f92d'
RUN = '46721622198'
ISSUES = []


def check(condition, label):
    if not condition:
        ISSUES.append(label)
    return bool(condition)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read(path):
    return json.loads(path.read_bytes())


git_cache = {}


def git_bytes(relative):
    if relative not in git_cache:
        git_cache[relative] = subprocess.check_output(
            ['git', 'cat-file', 'blob', HEAD + ':' + relative], cwd=REPO)
    return git_cache[relative]


def identity(value, label):
    check(value.get('head') == HEAD, label + ': head')
    check(value.get('tree') == TREE, label + ': tree')
    check(str(value.get('runId')) == RUN, label + ': run')
    check(str(value.get('runAttempt')) == '1', label + ': attempt')


report = {
    'schema': 'salah-independent-linux-readback/1',
    'scope': 'Fresh c4 hosted artifacts inspected without rerunning tests or subject commands. Linux only; no Windows or closure claim.',
    'workflowRun': 'https://github.com/theislampill/salah_widget/actions/runs/' + RUN,
    'expectedHead': HEAD, 'expectedTree': TREE, 'artifacts': [], 'gates': {},
}
for role in ['v1', 'pins', 'parity', 'suites']:
    manifest_path = BASE / (role + '-artifact.json')
    if not manifest_path.exists():
        check(False, role + ': artifact not yet available')
        continue
    artifact = read(manifest_path)
    archive = BASE / (role + '.zip')
    check(sha(archive.read_bytes()) == artifact['digest'].removeprefix('sha256:'), role + ': ZIP digest')
    check(archive.stat().st_size == artifact['size_in_bytes'], role + ': ZIP size')
    check(artifact['workflow_run']['head_sha'] == HEAD, role + ': artifact head')
    check(str(artifact['workflow_run']['id']) == RUN, role + ': artifact run')
    for member in artifact['members']:
        path = BASE / role / member['path']
        check(path.is_file() and path.stat().st_size == member['bytes'] and sha(path.read_bytes()) == member['sha256'],
              role + ': member identity ' + member['path'])
    report['artifacts'].append({k: artifact[k] for k in ['id', 'name', 'zipSha256', 'zipBytes']}
                               | {'verifiedMembers': len(artifact['members'])})
    gate_path = BASE / role / role / (role + '.json')
    gate = read(gate_path)
    identity(gate['identity'], role)
    if role != 'suites':
        check(gate['status'] == gate['verdict'] == 'PASS', role + ': gate verdict')
    report['gates'][role] = {'receiptSha256': sha(gate_path.read_bytes()), 'receipt': gate}

if 'parity' in report['gates']:
    parity = report['gates']['parity']['receipt']
    check(len(parity['builds']) == 2, 'parity: two builds')
    check(parity['firstBuildWroteNothing'] and parity['secondBuildWroteNothing'], 'parity: no writes')
    check(parity['statusPorcelain'] == [] and parity['diffStat'] == [] and parity['diffExitCode'] == 0,
          'parity: clean tree')
    for build in parity['builds']:
        check(build['exitCode'] == 0 and build['report']['written'] == 0 and build['report']['removed'] == 0,
              'parity: clean successful build ' + str(build['run']))
        check(build['report']['inventorySha256'] == sha(git_bytes('GENERATED.json')), 'parity: inventory commit bytes')
        check(build['report']['indexSha256'] == sha(git_bytes('index.html')), 'parity: index commit bytes')
if 'pins' in report['gates']:
    pins = report['gates']['pins']['receipt']
    check(pins['docsReceipt']['errors'] == pins['installerPins']['errors'] == [], 'pins: no errors')
    check(pins['installerPins']['declaredDivergence'] == [], 'pins: no divergence')
    for row in pins['docsReceipt']['rows']:
        check(row['equal'] and row['pinned'] == row['actual'] == sha(git_bytes(row['path'])), 'pins: ' + row['path'])
    for row in pins['installerPins']['rows']:
        content = git_bytes(row['path'])
        blob = hashlib.sha1(b'blob ' + str(len(content)).encode() + b'\0' + content).hexdigest()
        check(row['state'] == 'equal' and row['pinnedBlob'] == row['currentBlob'] == blob,
              'pins: ' + row['path'])
if 'v1' in report['gates']:
    v1 = report['gates']['v1']['receipt']
    check(len(v1['checks']) == 2 and all(row['exitCode'] == 0 for row in v1['checks']), 'v1: checks successful')
    check(any('--negative-control' in row['argv'] for row in v1['checks']), 'v1: negative control retained')
    check(any('--check-pages' in row['argv'] for row in v1['checks']), 'v1: Pages preflight retained')

if 'suites' in report['gates']:
    root = BASE / 'suites/suites/runner'
    results_path = root / 'results.json'
    results = read(results_path)
    gate = report['gates']['suites']['receipt']
    source = results['identity']['source']
    check(source['head'] == HEAD and source['tree'] == TREE, 'runner: source identity')
    check(source['workingChanges'] == [], 'runner: initial working changes')
    check(results['sourceUnchanged'] is True and gate['sourceUnchanged'] is True, 'runner: source unchanged')
    check(results['setupErrors'] == gate['setupErrors'] == [], 'runner: setup errors')
    check(results['verdict'] == gate['verdict'] == gate['runnerVerdict'] == 'PASS_WITH_DECLARED_FAILURES (10)',
          'runner: exact overall verdict')
    check(gate['runnerExitCode'] == 3, 'runner: process exit')
    rows = results['commands']
    plans = results['plannedCommands']
    check(len(rows) == len(plans) == 91, 'runner: full 91 population')
    check([r['name'] for r in rows] == [p['name'] for p in plans], 'runner: planned order/membership')
    check(len({r['name'] for r in rows}) == len(rows), 'runner: unique commands')
    ledger_bytes = git_bytes('tests/expected-failures.json')
    ledger_blob = hashlib.sha1(b'blob ' + str(len(ledger_bytes)).encode() + b'\0' + ledger_bytes).hexdigest()
    check(ledger_blob == '914d03fd9f32edec4184e8e2a1fdd2ea3721279f', 'ledger: exact Git blob')
    check(results['ledger']['sha256'] == sha(ledger_bytes), 'ledger: raw SHA-256')
    check(results['ledger']['active'] == 13 and len(results['ledger']['declared']) == 10, 'ledger: active/applicable counts')
    check(results['ledger']['capabilities'] == {'symlink-unavailable': False}, 'ledger: Linux capability')
    check(sorted(gate['declared']) == sorted(results['ledger']['declared']), 'ledger: gate declared agreement')
    check(gate['acceptedHistory']['missing'] == [], 'history: all registered objects available')
    scientific_path = root / 'scientific/results.json'
    scientific = read(scientific_path)
    host_root = PurePosixPath(scientific['outputDirectory']).parent
    hash_cache = {}
    bound_hash_checks = []
    setup_checks = []
    launch_checks = []

    def retained(path):
        p = PurePosixPath(path)
        relative = p.relative_to(host_root) if p.is_absolute() else p
        target = root.joinpath(*relative.parts)
        if not target.resolve().is_relative_to(root.resolve()):
            raise ValueError('uncontained retained evidence path ' + path)
        return target

    def retained_hash(path, expected, label):
        target = retained(path)
        if target not in hash_cache:
            hash_cache[target] = sha(target.read_bytes()) if target.is_file() else None
        matched = check(hash_cache[target] == expected, label + ': retained digest ' + str(path))
        bound_hash_checks.append({'path': target.relative_to(root).as_posix(), 'expectedSha256': expected,
                                  'observedSha256': hash_cache[target], 'matches': matched})

    def launch(value, label, scientific_child=False, wrapper=False):
        required = {'workingDirectory', 'temporaryRoot', 'temporaryDirectory', 'temporaryDirectory:TEMP',
                    'temporaryDirectory:TMPDIR', 'temporaryOwner', 'runtimeChannel', 'runtimeEvents',
                    'runtimeCode', 'runtimeHelper:0'}
        if scientific_child or wrapper:
            required.add('scientificResultsDirectory')
        if wrapper:
            required.add('scientificReservation')
        check(value.get('schema') == 'salah-launch-preparation/1', label + ': launch schema')
        check(value.get('status') == 'verified' and value.get('childAttempted') is True,
              label + ': launch verified/attempted')
        check(value.get('errors') == [], label + ': launch errors')
        paths = value.get('paths', [])
        check(required <= {p['role'] for p in paths}, label + ': required launch roles')
        for p in paths:
            check(p.get('existsAtLaunch') is True and p.get('identityMatches') is True,
                  label + ': launch identity ' + p['role'])
            if 'sha256' in p:
                check(p['sha256'] == p.get('observedSha256'), label + ': launch digest ' + p['role'])
        launch_checks.append({'command': label, 'pathCount': len(paths), 'status': value.get('status'),
                              'roles': sorted(p['role'] for p in paths)})

    def runtime(value, label, exit_code):
        check(isinstance(value, dict), label + ': runtime present')
        if not isinstance(value, dict):
            return
        check(value.get('complete') is True, label + ': runtime complete')
        check(value.get('rootExit') == exit_code, label + ': runtime/parent exit agreement')
        for item in value.get('sources', []):
            retained_hash(item['path'], item['sha256'], label)
        for item in value.get('helpers', []):
            retained_hash(item['path'], item['sha256'], label + ': helper')

    row_reports = []
    for row in rows:
        name = row['name']
        check(row['status'] in {'PASS', 'PASS_WITH_DECLARED_FAILURES'}, name + ': terminal row verdict')
        check(row['execution']['state'] == 'exited' and row['execution']['returnCode'] == row['exitCode'],
              name + ': actual terminal execution')
        check(row['setup']['status'] == 'READY' and row['lifecycle'][-1] == 'terminal', name + ': lifecycle')
        check(row['output'].get('complete') is True, name + ': complete output')
        for key in ['unexpectedFail', 'unexpectedNotExecuted', 'unexpectedPass', 'notExecuted', 'notAdjudicated']:
            check(row['ledger'].get(key) == [], name + ': ledger ' + key)
        retained_hash(row['log'], row['logSha256'], name)
        launch(row['launchPreparation'], name, wrapper=name == 'vendor-scientific')
        runtime(row['output'].get('runtime') or row['output'].get('evidence', {}).get('runtime'), name, row['exitCode'])
        for item in row['setup']['files']:
            observed = sha(git_bytes(item['path']))
            matched = check(item.get('available') is True and item['sha256'] == observed,
                            name + ': committed setup input ' + item['path'])
            setup_checks.append({'command': name, 'path': item['path'], 'receiptSha256': item['sha256'],
                                 'commitSha256': observed, 'matches': matched})
        row_reports.append({'name': name, 'status': row['status'], 'exitCode': row['exitCode'],
                            'counts': row['counts'], 'ledger': row['ledger'], 'logSha256': row['logSha256']})

    science_row = next(row for row in rows if row['name'] == 'vendor-scientific')
    science_output = science_row['output']
    check(scientific['complete'] is True and scientific['oracleUnchanged'] is True, 'science: complete/unchanged')
    check(scientific['vendorTreeSha256'] == scientific['oracleCopySha256'], 'science: oracle digest')
    check(scientific['invocation'] == science_output['evidence']['invocation'], 'science: invocation binding')
    check(science_output['scientificInventory']['problems'] == [], 'science: inventory problems')
    check(science_output['scientificInventory']['expected'] == science_output['scientificInventory']['observed'],
          'science: complete member inventory')
    retained_hash('scientific/results.json', next(item['sha256'] for item in science_output['sources']
                  if item['name'] == 'scientific/results.json'), 'science: journal binding')
    children = scientific['commands']
    vector = [row['exitCode'] for row in children]
    check([row['name'] for row in children] == ['viewer-build', 'scientific-js', 'scientific-python'],
          'science: ordered real children')
    check(vector == [0, 1, 0], 'science: actual exit vector')
    check(science_row['ledger']['expectedFail'] == [
        {'case': 'scientific-js: diffuse-off is bit-identical to all 12 captured CP6 cases', 'id': 'R28-L13'}],
        'science: exact L13 failure')
    child_reports = []
    for child in children:
        name = child['name']
        check(child['execution']['state'] == 'exited' and child['execution']['returnCode'] == child['exitCode'],
              name + ': actual scientific execution')
        launch(child['launchPreparation'], 'scientific/' + name, scientific_child=True)
        retained_hash('scientific/' + name + '.log', child['logSha256'], name)
        runtime(child['runtime'], name, child['exitCode'])
        child_reports.append({k: child[k] for k in ['name', 'exitCode', 'execution', 'logSha256']}
                             | {'runtimeComplete': child['runtime']['complete'],
                                'runtimeRecordCount': len(child['runtime']['records'])})
    check(len(launch_checks) == 94, 'launch: 91 outer and 3 scientific records')
    controller_names = ['native-runner-contract', 'py-test_regression_ledger', 'py-test_r0028_outcome_model',
                        'py-test_r0028_unittest_outcomes', 'py-test_r0028_scientific_binding', 'py-test_r0028_source_binding']
    controllers = []
    for name in controller_names + ['py-test_r002a_qualification', 'py-test_r0007_native_request']:
        row = next(r for r in rows if r['name'] == name)
        counts = row['counts']
        check(row['status'] == 'PASS' and row['exitCode'] == 0, name + ': positive controller')
        check(counts['tests'] == counts['startedTests'] == counts['passCases'], name + ': root tests all passed')
        check(counts['failCases'] == counts['notExecutedCases'] == counts['incompleteCases'] == 0,
              name + ': no missing/failed cases')
        item = {'name': name, 'status': row['status'], 'exitCode': row['exitCode'], 'counts': counts,
                'typedCaseCount': len(row['output']['cases'])}
        cases = row['output']['cases']
        check(len(cases) == counts['tests'] and all(case['state'] == 'pass' for case in cases),
              name + ': typed root case population')
        rt = row['output']['evidence']['runtime']
        raw_events = [json.loads(line) for source in rt['sources'] if source['path'].endswith('.jsonl')
                      for line in retained(source['path']).read_bytes().splitlines()]
        lifecycle_checks = []
        for case in cases:
            stream, occurrence = case['occurrenceId'].split(':', 1)
            events = [event for event in raw_events if event['stream'] == stream
                      and event.get('data', {}).get('occurrenceId') == occurrence
                      and event.get('data', {}).get('testId') == case['testId']]
            starts = [event for event in events if event['event'] == 'unittest.test.start']
            outcomes = [event for event in events if event['event'] == 'unittest.outcome']
            stops = [event for event in events if event['event'] == 'unittest.test.stop']
            matched = len(starts) == len(outcomes) == len(stops) == 1
            matched = matched and outcomes[0]['data']['outcome'] == 'success'
            matched = matched and starts[0]['seq'] < outcomes[0]['seq'] < stops[0]['seq']
            check(matched, name + ': raw typed lifecycle ' + case['testId'])
            lifecycle_checks.append({'testId': case['testId'], 'occurrenceId': case['occurrenceId'],
                                     'matchedRawLifecycle': bool(matched)})
        item['rawLifecycleChecks'] = len(lifecycle_checks)
        item['allRawLifecyclesMatch'] = all(value['matchedRawLifecycle'] for value in lifecycle_checks)
        report.setdefault('controllerLifecycleChecks', []).extend(
            {'command': name, **value} for value in lifecycle_checks)
        if name in controller_names:
            controllers.append(item)
        else:
            report.setdefault('newControlCounts', []).append(item)
    check(next(r['counts']['tests'] for r in rows if r['name'] == 'py-test_r002a_qualification') == 75,
          'R002A: actual 75 tests')
    check(next(r['counts']['tests'] for r in rows if r['name'] == 'py-test_r0007_native_request') == 25,
          'native request: actual 25 tests')
    report.update({
        'source': source, 'host': results['identity']['host'],
        'runner': {'verdict': results['verdict'], 'processExitCode': gate['runnerExitCode'],
                   'commandCount': len(rows), 'planCount': len(plans), 'sourceUnchanged': results['sourceUnchanged'],
                   'setupErrors': results['setupErrors'], 'statusCounts': dict(collections.Counter(r['status'] for r in rows)),
                   'seconds': gate['seconds'], 'receiptSha256': sha(results_path.read_bytes())},
        'ledger': results['ledger'] | {'gitBlob': ledger_blob}, 'allRows': row_reports,
        'controllers': {'rows': controllers, 'started': sum(r['counts']['startedTests'] for r in controllers),
                        'passed': sum(r['counts']['passCases'] for r in controllers)},
        'launchPreparation': {'records': launch_checks, 'count': len(launch_checks),
                              'totalRecordedPathObservations': sum(r['pathCount'] for r in launch_checks),
                              'scope': 'Retained prelaunch facts; disposable paths need not still exist after cleanup.'},
        'scientific': {'journalSha256': sha(scientific_path.read_bytes()), 'status': scientific['status'],
                       'complete': scientific['complete'], 'oracleUnchanged': scientific['oracleUnchanged'],
                       'vendorTreeSha256': scientific['vendorTreeSha256'], 'exitVector': vector, 'children': child_reports},
        'setupInputChecks': {'checks': len(setup_checks), 'uniquePaths': len({r['path'] for r in setup_checks}),
                            'allMatchCommitBytes': all(r['matches'] for r in setup_checks)},
        'retainedHashChecks': {'checks': len(bound_hash_checks), 'uniquePaths': len(hash_cache),
                              'allMatch': all(r['matches'] for r in bound_hash_checks)},
    })
    (BASE / 'setup-input-checks.json').write_bytes((json.dumps(setup_checks, indent=2) + '\n').encode())
    (BASE / 'retained-hash-checks.json').write_bytes((json.dumps(bound_hash_checks, indent=2) + '\n').encode())

report['issues'] = ISSUES
report['result'] = 'MATCHED' if not ISSUES else 'MISMATCH_OR_INCOMPLETE'
(BASE / 'linux-independent-readback.json').write_bytes((json.dumps(report, indent=2) + '\n').encode())
print(json.dumps({k: report[k] for k in ['result', 'issues', 'runner', 'controllers', 'newControlCounts',
                                      'setupInputChecks', 'retainedHashChecks'] if k in report}, indent=2))

