#!/usr/bin/env python3
"""Independent offline receiving reducer. Never imports or executes received code.

Reads API snapshots, the original artifact ZIP, retained decoded job logs and
exact source downloads. No network, subprocess, signalling or live /proc reads.
"""
import argparse
import ast
from datetime import datetime
from fractions import Fraction
import hashlib
import json
import math
from pathlib import Path, PurePosixPath
import re
import stat
import sys
import zipfile

COMMIT = '3285c0f35203e9ab55e6bf7506b39f8ecd471c23'
PARENT = 'ded80791c548ebd19c4e9700a90b656791887192'
TREE = 'e61cb9d5147d8c7058de1bb622df1f9413684d3f'
RUN = 46268504782
JOB = 141363838341
ARTIFACT = 15312384336
ZIP_SHA = '12588b8a6abed460158f49bd0596b7701a34f6cade257711f491bad84e25e818'
PINS = {
    '.github/workflows/r0040-process-controls.yml': (9973, 'ab3ac9093527eea58907b6d56f3f08f5d1dcb6049183767a5d27003b3aefb766'),
    'tools/qa/r0040/capability/pidfd-supervisor.py': (35749, '7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37'),
    'tools/qa/r0040/capability/test_pidfd_supervisor.py': (13365, '9a26b61600c01e7d348317a48fd2c044b2f91944fdf4fc317b9376499114dfce'),
}
API_HASHES = {
    'api/commit.json': 'c4ec48b01a2ea42ef8dcdeb6da708b6bce7616ece4633c57a7b83122242b4997',
    'api/run.json': '6f8677947a6e2319d9a516b52eefdd428cfb13845eda5549e04a53bd447f2c3d',
    'api/jobs-attempt1.json': '33c81474af4eb405d44a66ff1fdbf21a72853f13ba49bf2fa95d954455d68bcb',
    'api/artifacts.json': 'de539571dfd14ae02d2765709e7eaa1ad35754b93b80f6da21fe01c94ba71e2c',
    'raw/job-141363838341.connector-decoded.log': 'a25f334b7ea8cccdc3aa2b3f1a50895a1b4e5db81a33b70b25b6120cfdca25d5',
}
METHODS = [
    'test_detached_browser_group_killed_without_touching_existing_child',
    'test_initial_witness_binds_live_processes_and_original_files',
    'test_malformed_lease_does_not_interrupt_process_census',
    'test_reused_pid_start_identity_is_not_equal',
    'test_vanished_or_reused_group_cannot_trigger_numeric_signal',
]
MEMBERS = {
    'ARTIFACT-MANIFEST.json', 'invocation.json', 'receipt.json', 'unittest.stderr', 'unittest.stdout',
    *('source/' + p for p in PINS),
    'controls/detached-group/driver.py', 'controls/detached-group/grandchild-pid.txt',
    'controls/detached-group/lease.json', 'controls/detached-group/journal/driver.stderr.log',
    'controls/detached-group/journal/driver.stdout.log', 'controls/detached-group/journal/ownership-events.jsonl',
    'controls/detached-group/journal/supervision.json',
    'controls/initial-witness/driver.py', 'controls/initial-witness/driver-observed-witness.json',
    'controls/initial-witness/lease.json', 'controls/initial-witness/synthetic-lock/owner.txt',
    'controls/initial-witness/journal/driver.stderr.log', 'controls/initial-witness/journal/driver.stdout.log',
    'controls/initial-witness/journal/initial-lease.json', 'controls/initial-witness/journal/initial-witness.json',
    'controls/initial-witness/journal/ownership-events.jsonl', 'controls/initial-witness/journal/supervision.json',
    'controls/malformed-lease/lease.json', 'controls/malformed-lease/ownership-events.jsonl',
    'controls/stale-group-race/probe.json', 'controls/stale-group-race/ownership-events.jsonl',
}

def must(value, message):
    if not value:
        raise ValueError(message)

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def unique_object(pairs):
    result = {}
    for key, value in pairs:
        must(key not in result, 'Duplicate JSON key')
        result[key] = value
    return result

def parse(raw):
    return json.loads(raw, object_pairs_hook=unique_object,
                      parse_constant=lambda value: (_ for _ in ()).throw(ValueError('Nonfinite JSON constant')))

def utc(value):
    return datetime.fromisoformat(value.replace('Z', '+00:00'))

def project_identity(value):
    return {key: str(value[key]) if key == 'startTicks' else value[key]
            for key in ['pid', 'ppid', 'pgid', 'sid', 'startTicks', 'bootId', 'executable']}

def receive(root):
    checks = []
    for name, expected in API_HASHES.items():
        must(sha((root / name).read_bytes()) == expected, 'Acquired API/log bytes changed: ' + name)
    commit = parse((root / 'api/commit.json').read_bytes())
    must(commit['sha'] == COMMIT and commit['tree']['sha'] == TREE and [p['sha'] for p in commit['parents']] == [PARENT], 'Commit/tree/parent identity mismatch')
    run = parse((root / 'api/run.json').read_bytes())
    jobs = parse((root / 'api/jobs-attempt1.json').read_bytes())
    artifacts = parse((root / 'api/artifacts.json').read_bytes())
    must(run['id'] == RUN and run['run_attempt'] == 1 and run['event'] == 'push', 'Run/attempt/event mismatch')
    must(run['head_sha'] == COMMIT and run['head_commit']['tree_id'] == TREE, 'Run source identity mismatch')
    must(run['name'] == 'R0040 Linux process controls' and run['path'] == '.github/workflows/r0040-process-controls.yml', 'Wrong workflow')
    must(run['head_branch'] == 'pro/successor-r0040-20261129', 'Wrong branch')
    must(jobs['total_count'] == len(jobs['jobs']) == 1, 'Incomplete originating-job census')
    job = jobs['jobs'][0]
    must(job['id'] == JOB and job['run_id'] == RUN and job['run_attempt'] == 1 and job['head_sha'] == COMMIT, 'Wrong originating job')
    must(job['name'] == 'Five Linux process controls (Python only)' and job['labels'] == ['ubuntu-24.04'], 'Wrong job/runner')
    must(run['status'] == job['status'] == 'completed', 'Unfinished origin metadata')
    must(all(step['status'] == 'completed' and step['conclusion'] == 'success' for step in job['steps']), 'Incomplete/failed origin step')
    must([s['number'] for s in job['steps']] == [1, 2, 3, 4, 5, 9, 10, 11], 'Origin step census differs')
    must(artifacts['total_count'] == len(artifacts['artifacts']) == 1, 'Incomplete artifact census')
    artifact = artifacts['artifacts'][0]
    must(artifact['id'] == ARTIFACT and artifact['name'] == 'r0040-process-' + COMMIT + '-1', 'Wrong artifact')
    must(not artifact['expired'] and artifact['workflow_run']['id'] == RUN
         and artifact['workflow_run']['head_sha'] == COMMIT, 'Artifact provenance mismatch')
    checks.append('Exact run, attempt, commit/tree, originating job and complete artifact census joined')

    raw_zip = (root / 'raw/15312384336.zip').read_bytes()
    must(len(raw_zip) == artifact['size_in_bytes'] == 30512, 'ZIP size mismatch')
    must(sha(raw_zip) == ZIP_SHA and artifact['digest'] == 'sha256:' + ZIP_SHA, 'ZIP/API digest mismatch')
    text = (root / 'raw/job-141363838341.connector-decoded.log').read_text()
    lines = [re.sub(r'^\d{4}-\d{2}-\d{2}T\S+Z ', '', line) for line in text.splitlines()]
    must([m.group(1) for line in lines if (m := re.fullmatch(r'SHA256 digest of uploaded artifact zip is ([0-9a-f]{64})', line))] == [ZIP_SHA], 'Origin upload digest missing/conflicting')
    final_upload = 'Artifact ' + artifact['name'] + ' has been successfully uploaded! Final size is 30512 bytes. Artifact ID is ' + str(ARTIFACT)
    must(lines.count(final_upload) == 1, 'Origin upload ID/size missing')
    must(lines.count('R0040_PROCESS_CONTROL_VERDICT PASS') == 1, 'Origin terminal line missing/conflicting')
    summary = '{"testMethods": 5, "exitCode": 0, "timedOut": false, "sourceUnchanged": true}'
    must(lines.count(summary) == 1, 'Origin execution-summary line missing')

    contents = {}
    with zipfile.ZipFile(root / 'raw/15312384336.zip') as archive:
        infos = archive.infolist()
        names = [info.filename for info in infos]
        must(len(names) == len(set(names)) == 29 and set(names) == MEMBERS, 'ZIP member census differs')
        must(archive.testzip() is None, 'ZIP CRC failure')
        for info in infos:
            path = PurePosixPath(info.filename)
            must(not path.is_absolute() and '..' not in path.parts and '\\' not in info.filename
                 and '\0' not in info.filename and not info.is_dir()
                 and not stat.S_ISLNK(info.external_attr >> 16), 'Unsafe/non-file archive member')
            contents[info.filename] = archive.read(info.filename)
            local = root / 'artifact' / info.filename
            must(local.is_file() and not local.is_symlink() and local.read_bytes() == contents[info.filename], 'Extracted bytes differ: ' + info.filename)
    must({p.relative_to(root / 'artifact').as_posix() for p in (root / 'artifact').rglob('*') if p.is_file()} == MEMBERS, 'Extracted population differs')
    manifest = parse(contents['ARTIFACT-MANIFEST.json'])
    must(set(manifest) == {'schema', 'subjectSha', 'files', 'selfManifestExcluded'}
         and manifest['schema'] == 'r0040-hosted-process-artifacts/1'
         and manifest['subjectSha'] == COMMIT and manifest['selfManifestExcluded'] is True, 'Wrong artifact manifest')
    listed = [row['path'] for row in manifest['files']]
    must(len(listed) == len(set(listed)) == 28 and set(listed) == MEMBERS - {'ARTIFACT-MANIFEST.json'}, 'Manifest member census differs')
    for row in manifest['files']:
        must(set(row) == {'path', 'bytes', 'sha256'}, 'Unexpected manifest member shape')
        raw = contents[row['path']]
        must(row['bytes'] == len(raw) and row['sha256'] == sha(raw), 'Manifest bytes differ: ' + row['path'])
    checks.append('Complete original ZIP/API/origin digest agreement, CRC and exact 29-member/28-entry manifest census; hidden workflow present')

    source_identity = {}
    for path, (size, digest) in PINS.items():
        raw = contents['source/' + path]
        must(len(raw) == size and sha(raw) == digest, 'Archived source pin mismatch: ' + path)
        must((root / 'source' / path).read_bytes() == raw, 'Exact-commit source download differs: ' + path)
        source_identity[path] = {'bytes': size, 'sha256': digest}
    invocation = parse(contents['invocation.json'])
    result = parse(contents['receipt.json'])
    for value in [invocation, result]:
        must(value['subjectSha'] == COMMIT and value['tree'] == TREE and value['runId'] == str(RUN)
             and value['runAttempt'] == '1' and value['job'] == 'process-controls', 'Invocation/receipt origin differs')
        must(value['sourceBefore'] == source_identity, 'Source-before differs')
    for key in ['schema', 'scope', 'subjectSha', 'runId', 'runAttempt', 'job', 'startedUtc', 'pythonVersion',
                'pythonExecutable', 'platform', 'argv', 'cwd', 'environment', 'outerTimeoutSeconds', 'tree', 'namespacePreflight']:
        must(invocation[key] == result[key], 'Invocation fact rewritten: ' + key)
    must(invocation['verdict'] == 'INCOMPLETE' and invocation['testExitCode'] is None
         and invocation['sourceAfter'] == {} and invocation['failures'] == [], 'Invocation was not initial')
    must(result['sourceAfter'] == source_identity and result['sourceUnchanged'] is True, 'Source-after differs')
    must(result['argv'][1:] == ['-B', 'tools/qa/r0040/capability/test_pidfd_supervisor.py'], 'Wrong executed command')
    must(result['argv'][0] == '/opt/hostedtoolcache/Python/3.11.18/x64/bin/python'
         and result['pythonExecutable'] == '/opt/hostedtoolcache/Python/3.11.18/x64/bin/python3.11', 'Recorded Python identity differs')
    must(result['cwd'] == '/home/runner/work/salah_widget/salah_widget', 'Wrong recorded cwd')
    host_controls = '/home/runner/work/_temp/r0040-process-controls/controls'
    must(result['environment'] == {'R0040_SUPERVISOR_TEST_OUTPUT': host_controls}, 'Wrong output environment')
    must(result['outerTimeoutSeconds'] == 55 and result['timedOut'] is False
         and result['testExitCode'] == 0 and result['failures'] == [], 'Nonzero/incomplete test execution')
    must(utc(job['started_at']) <= utc(result['startedUtc']) < utc(result['finishedUtc']) <= utc(job['completed_at']), 'Execution outside originating job')
    must(0 < result['elapsedSeconds'] < 55, 'Outer elapsed outside budget')

    stderr = contents['unittest.stderr'].decode('utf-8')
    must(contents['unittest.stdout'] == b'' and result['stdoutSha256'] == sha(b'')
         and result['stderrSha256'] == sha(contents['unittest.stderr']), 'Raw unittest stream hash mismatch')
    declared = re.findall(r'^(test_[a-z0-9_]+) \(__main__\.SupervisionControls\.(test_[a-z0-9_]+)\)', stderr, re.M)
    must(declared == [(name, name) for name in METHODS], 'Actual unittest named-method census differs')
    must(len(re.findall(r'\.\.\. ok$', stderr, re.M)) == 5, 'Not exactly five passing method terminals')
    summaries = re.findall(r'^Ran (\d+) tests in ([0-9.]+)s$', stderr, re.M)
    must(len(summaries) == 1 and summaries[0][0] == '5', 'No unique five-test terminal')
    must(re.search(r'^Ran 5 tests in [0-9.]+s\n\nOK\n\Z', stderr, re.M) is not None
         and len(re.findall(r'^OK$', stderr, re.M)) == 1, 'Missing/coherency failure in final unittest OK')
    must(re.search(r'^FAILED\b|^ERROR:|^FAIL:|skipped|expected failures|unexpected successes', stderr, re.M | re.I) is None, 'Negative/skipped unittest terminal')
    must(result['testMethods'] == 5 and result['verdict'] == 'PASS', 'Workflow classification does not agree with actual streams')
    tests_ast = ast.parse(contents['source/tools/qa/r0040/capability/test_pidfd_supervisor.py'])
    test_class = next(n for n in tests_ast.body if isinstance(n, ast.ClassDef) and n.name == 'SupervisionControls')
    functions = {n.name: n for n in test_class.body if isinstance(n, ast.FunctionDef)}
    must(sorted(n for n in functions if n.startswith('test_')) == METHODS, 'Pinned source methods differ')
    mkdir_calls = [n for n in ast.walk(functions['setUpClass']) if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and n.func.attr == 'mkdir']
    must(len(mkdir_calls) == 1 and not mkdir_calls[0].args and not mkdir_calls[0].keywords, 'Fresh output creation differs')
    checks.append('Exact source before/after, initial invocation, actual five named unittest terminals/exit/no skips, fresh-output source requirement')

    def record(path):
        return parse(contents[path])

    def events(path):
        values = [parse(line) for line in contents[path].splitlines()]
        must(all(values[i]['monotonic'] <= values[i+1]['monotonic'] for i in range(len(values)-1)), 'Event clock reversed')
        return values

    ip = 'controls/initial-witness/'
    witness = record(ip + 'journal/initial-witness.json')
    initial_lease = record(ip + 'journal/initial-lease.json')
    final_lease = record(ip + 'lease.json')
    observed = record(ip + 'driver-observed-witness.json')
    terminal = record(ip + 'journal/supervision.json')
    initial_events = events(ip + 'journal/ownership-events.jsonl')
    owner_bytes = contents[ip + 'synthetic-lock/owner.txt']
    must(witness['schema'] == 'r0040-supervisor-initial-witness/1'
         and witness['runId'] == 'synthetic-live-initial'
         and witness['supervisorSha256'] == PINS['tools/qa/r0040/capability/pidfd-supervisor.py'][1], 'Initial witness identity mismatch')
    must(terminal['initialWitnessStatus'] == 'published-in-window', 'Initial publication negative')
    for field, name in [('initialWitness', 'initial-witness.json'), ('initialLease', 'initial-lease.json')]:
        raw = contents[ip + 'journal/' + name]
        expected = {'path': host_controls + '/initial-witness/journal/' + name, 'bytes': len(raw), 'sha256': sha(raw)}
        must(terminal[field] == expected, 'Original artifact issuance identity mismatch: ' + field)
    must(witness['initialLease'] == terminal['initialLease'], 'Witness initial lease identity differs')
    must(observed['witnessSha256'] == terminal['initialWitness']['sha256'], 'Driver read a different witness')
    lock = {'path': host_controls + '/initial-witness/synthetic-lock',
            'ownerFile': host_controls + '/initial-witness/synthetic-lock/owner.txt', 'ownerSha256': sha(owner_bytes)}
    must(witness['commonLock'] == lock, 'Original owner-byte binding differs')
    owner = re.fullmatch(rb'R0040 synthetic-witness-control / PID ([0-9]+) / ([^\n]+)\n', owner_bytes)
    must(owner and int(owner.group(1)) == witness['supervisorPid'] == terminal['supervisorPid'], 'Synthetic owner/supervisor identity differs')
    must(initial_lease['schema'] == 'r0040-portable-capability-lease/1' and initial_lease['runId'] == witness['runId'], 'Initial lease schema/run differs')
    must(initial_lease['released'] is False and final_lease == {**initial_lease, 'released': True}, 'Lease transition is not only false-to-true')
    must(initial_lease['ownerSha256'] == lock['ownerSha256'] and initial_lease['supervisorPid'] == witness['supervisorPid'], 'Lease custody differs')
    driver, browser = witness['driver'], witness['browser']
    must(driver['pid'] != browser['pid'] and driver['ppid'] == witness['supervisorPid']
         and browser['ppid'] == driver['pid'], 'Roles are not distinct direct descendants')
    must(driver['pid'] == driver['pgid'] == driver['sid'] and browser['pgid'] == browser['sid'] == driver['pid'], 'Synthetic session relation differs')
    must(initial_lease['browserPid'] == browser['pid'] and initial_lease['browserProcessIdentity'] == browser
         and observed['browserProcessIdentity'] == browser, 'Browser identity does not join lease/driver observation')
    must(driver['executable'] == browser['executable'] == result['pythonExecutable'], 'Unexpected role executable')
    must(driver['bootId'] == browser['bootId'] == terminal['bootId']
         and int(browser['startTicks']) >= int(driver['startTicks']), 'Boot/start identity differs')
    owned = {row['pid']: row for row in terminal['ownedProcesses']}
    must(len(terminal['ownedProcesses']) == 2 and set(owned) == {driver['pid'], browser['pid']}, 'Initial owned population differs')
    for role in [driver, browser]:
        must(project_identity(owned[role['pid']]) == role, 'Owned/witness identity differs')
    must(project_identity(terminal['browserLeaseIdentity']) == browser, 'Terminal browser lease identity differs')
    owned_events = [e for e in initial_events if e['event'] == 'owned-process-observed']
    must([project_identity(e['identity']) for e in owned_events] == [driver, browser], 'Initial ownership events do not bind both roles')
    bound_events = [e for e in initial_events if e['event'] == 'browser-lease-bound']
    must(len(bound_events) == 1 and project_identity(bound_events[0]['identity']) == browser, 'Missing lease-binding event')
    must(not any(e['event'] == 'owned-process-signaled' for e in initial_events), 'Unexpected intervention in positive case')

    namespaces = result['namespacePreflight']
    must(set(namespaces) == {'time', 'time_for_children', 'pid', 'mnt', 'user', 'net'}
         and all(set(v) == {'target'} for v in namespaces.values()), 'Incomplete namespace preflight')
    must(re.fullmatch(r'time:\[[1-9][0-9]*\]', namespaces['time']['target']) is not None
         and namespaces['time_for_children'] == namespaces['time'], 'Time namespace absent or inconsistent')
    must(witness['clockId'] == 'linux:CLOCK_MONOTONIC:' + driver['bootId'] + ':' + namespaces['time']['target'], 'Original clock identity differs')
    start, budget = Fraction(witness['startedMonotonicSeconds']), Fraction(witness['budgetSeconds'])
    must(budget == 8 and witness['startedMonotonicMs'] == math.ceil(1000 * start)
         and witness['deadlineMonotonicMs'] == math.floor(1000 * (start + budget)), 'Original integer projection differs')
    for role in ['driver', 'browser']:
        must(witness[role + 'Bound'] is True
             and start <= Fraction(witness[role + 'RetainedMonotonicSeconds']) <= Fraction(witness['witnessedMonotonicSeconds']), 'Role descriptor retention/order differs')
    must(Fraction(witness['witnessedMonotonicSeconds']) <= Fraction(observed['readMonotonicSeconds']), 'Driver read precedes observed witness')
    for sample in [witness['witnessedMonotonicSeconds'], observed['readMonotonicSeconds']]:
        value = Fraction(sample)
        must(start <= value < start + budget
             and witness['startedMonotonicMs'] <= math.floor(1000 * value) < witness['deadlineMonotonicMs'], 'Evidence outside original window')
    must(witness['termGraceMs'] == witness['killVerificationMs'] == 5000, 'Grace changed')
    must(0 < terminal['elapsedSeconds'] < 8 and observed['readMonotonicSeconds'] < float(start) + terminal['elapsedSeconds'], 'Read/terminal not in original duration')
    must(terminal['instrumentDeadlineSeconds'] == 8 and terminal['termGraceSeconds'] == terminal['killVerificationSeconds'] == 5, 'Terminal timing configuration differs')
    must(terminal['driverPid'] == driver['pid'] and terminal['driverReturnCode'] == 0
         and terminal['deadlineExceeded'] is False and terminal['cleanupIntervention'] is False
         and terminal['signalsReceived'] == [] and terminal['failures'] == []
         and terminal['remainingOwnedProcesses'] == terminal['remainingLiveOwnedProcesses'] == []
         and terminal['allObservedOwnedProcessesAbsent'] is True and terminal['leaseParseError'] is None
         and terminal['cleanTerminal'] is True, 'Positive initial-witness cleanup does not agree')
    initial_function = functions[METHODS[1]]
    initial_driver = next(n.value.value for n in initial_function.body if isinstance(n, ast.Assign)
                          and any(isinstance(t, ast.Name) and t.id == 'driver' for t in n.targets))
    must(contents[ip + 'driver.py'] == initial_driver.encode(), 'Actual initial driver differs from pinned source literal')
    checks.append('Original witness/lease/owner bytes, two role identities and retention times, original clock window, driver read and normal terminal cleanup joined')

    dp = 'controls/detached-group/'
    detached = record(dp + 'journal/supervision.json')
    detached_events = events(dp + 'journal/ownership-events.jsonl')
    dlease = record(dp + 'lease.json')
    grandchild = int(contents[dp + 'grandchild-pid.txt'])
    ddriver, dbrowser = detached['driverPid'], detached['browserLeaseIdentity']['pid']
    must(len({ddriver, dbrowser, grandchild}) == 3 and {ddriver, dbrowser, grandchild}.isdisjoint(owned), 'Distinct fresh process populations missing')
    d_owned = {row['pid']: row for row in detached['ownedProcesses']}
    must(len(detached['ownedProcesses']) == 3 and set(d_owned) == {ddriver, dbrowser, grandchild}
         and dlease == {'browserPid': dbrowser}, 'Detached ownership/lease census differs')
    must(d_owned[ddriver]['ppid'] == detached['supervisorPid'] == witness['supervisorPid']
         and d_owned[dbrowser]['ppid'] == ddriver and d_owned[grandchild]['ppid'] == dbrowser, 'Detached parent chain differs')
    must(d_owned[dbrowser]['pgid'] == d_owned[dbrowser]['sid'] == dbrowser
         and d_owned[grandchild]['pgid'] == d_owned[grandchild]['sid'] == dbrowser, 'Detached browser session differs')
    must(detached['deadlineExceeded'] is True and detached['cleanupIntervention'] is True
         and detached['cleanTerminal'] is False and detached['driverReturnCode'] == -15, 'Expected deadline negative erased')
    must(detached['failures'] == [{'stage': 'whole-instrument-deadline', 'type': 'DeadlineExceeded'}]
         and detached['remainingOwnedProcesses'] == detached['remainingLiveOwnedProcesses'] == []
         and detached['allObservedOwnedProcessesAbsent'] is True, 'Detached cleanup failed or extra failure hidden')
    must((detached['instrumentDeadlineSeconds'], detached['termGraceSeconds'], detached['killVerificationSeconds']) == (.8, .2, 1), 'Detached test timing differs')
    signs = [e for e in detached_events if e['event'] == 'owned-process-signaled']
    must(len(signs) == 5 and {(e['pid'], e['signal']) for e in signs} == {(ddriver, 'SIGTERM'), (dbrowser, 'SIGTERM'), (grandchild, 'SIGTERM'), (dbrowser, 'SIGKILL'), (grandchild, 'SIGKILL')}, 'Detached signal census differs')
    must(all(e['pidfd'] is True and e['startTicks'] == d_owned[e['pid']]['startTicks'] for e in signs), 'Signal not bound to retained PID-fd identity')
    reaped = [e for e in detached_events if e['event'] == 'adopted-child-reaped']
    must(len(reaped) == 2 and {(e['pid'], e['waitStatus']) for e in reaped} == {(dbrowser, 9), (grandchild, 9)}, 'Detached children not reaped in evidence')
    must(utc(result['startedUtc']) <= utc(detached['startedUtc']) < utc(detached['finishedUtc'])
         <= utc(terminal['startedUtc']) < utc(terminal['finishedUtc']) <= utc(result['finishedUtc']), 'Real-process cases overlap or leave job window')
    for prefix in [ip, dp]:
        must(contents[prefix + 'journal/driver.stdout.log'] == contents[prefix + 'journal/driver.stderr.log'] == b'', 'Unexpected driver diagnostic bytes')
    checks.append('Detached-tree expected deadline/intervention negative, exact PID-fd signal/reap population and empty terminal censuses retained')

    must(contents['controls/malformed-lease/lease.json'] == b'[]\n'
         and contents['controls/malformed-lease/ownership-events.jsonl'] == b'', 'Malformed-lease source observation differs')
    race = record('controls/stale-group-race/probe.json')
    must(race == {'scope': 'Synthetic no-signal race regression', 'observations': [
        {'scenario': name, 'numericGroupSignals': 0, 'numericPidSignals': 0, 'pidfdSignals': 0}
        for name in ['vanished', 'reused']]}, 'Mocked race observation differs')
    must(contents['controls/stale-group-race/ownership-events.jsonl'] == b'', 'Unexpected mocked race event')
    checks.append('Malformed-input and mocked no-signal records match their executed methods; pure identity predicate has no invented process record')

    census = [{'path': name, 'bytes': len(contents[name]), 'sha256': sha(contents[name])} for name in sorted(contents)]
    return {
        'schema': 'r0040-independent-hosted-process-receiving/1', 'verified': True,
        'disposition': 'PASS_FOR_EXACT_FIVE_PYTHON_INSTRUMENT_CONTROLS',
        'reviewer': {'identity': '/root/review_caller', 'continuingContext': True, 'freshConversation': False,
            'workflowOrSupervisorOrTestAuthor': False, 'priorPublicationDraftAuthoringIsRuntimeReceiving': False,
            'reducerReuse': 'Same reviewer own prior offline reducer only; all current origin, source and runtime bytes independently acquired',
            'otherReceiverGuidance': 'Prior transport technique only; no new other-receiver verdict or report consumed'},
        'subject': {'commit': COMMIT, 'tree': TREE, 'parent': PARENT, 'runId': RUN, 'attempt': 1, 'jobId': JOB, 'event': 'push'},
        'artifact': {'id': ARTIFACT, 'name': artifact['name'], 'bytes': len(raw_zip), 'sha256': ZIP_SHA,
            'members': 29, 'manifestEntries': 28, 'manifestSelfExcluded': True, 'uncompressedBytes': sum(len(v) for v in contents.values()),
            'hiddenWorkflowReceived': True, 'crcVerified': True, 'originatingJobUploadDigestMatches': True},
        'sourcePins': source_identity,
        'execution': {'pythonVersion': result['pythonVersion'], 'pythonExecutable': result['pythonExecutable'],
            'platform': result['platform'], 'argv': result['argv'], 'cwd': result['cwd'],
            'startedUtc': result['startedUtc'], 'finishedUtc': result['finishedUtc'],
            'testMethods': METHODS, 'testCount': 5, 'methodPasses': 5, 'skips': 0, 'exitCode': 0,
            'unittestSeconds': float(summaries[0][1]), 'outerSeconds': result['elapsedSeconds'],
            'sourceUnchanged': True, 'namespacePreflight': namespaces},
        'cases': [
            {'method': METHODS[0], 'class': 'REAL_SYNTHETIC_PYTHON_TREE_EXPECTED_DEADLINE_NEGATIVE',
             'cleanTerminal': False, 'deadlineExceeded': True, 'cleanupIntervention': True,
             'ownedPids': sorted(d_owned), 'remainingOwnedProcesses': [],
             'sentinelEvidence': 'Pinned executed test asserts preexisting sentinel survives; sentinel PID is not separately retained'},
            {'method': METHODS[1], 'class': 'REAL_SYNTHETIC_PYTHON_ROLES_NORMAL_TERMINAL',
             'cleanTerminal': True, 'supervisorPid': witness['supervisorPid'], 'driver': driver, 'browserRole': browser,
             'initialWitness': terminal['initialWitness'], 'initialLease': terminal['initialLease'],
             'finalLease': {'bytes': len(contents[ip + 'lease.json']), 'sha256': sha(contents[ip + 'lease.json'])},
             'clockId': witness['clockId'], 'startedMonotonicSeconds': float(start), 'budgetSeconds': 8,
             'integerWindow': [witness['startedMonotonicMs'], witness['deadlineMonotonicMs']],
             'witnessSampleMonotonicSeconds': witness['witnessedMonotonicSeconds'],
             'driverReadMonotonicSeconds': observed['readMonotonicSeconds'], 'remainingOwnedProcesses': []},
            {'method': METHODS[2], 'class': 'MALFORMED_LEASE_CENSUS_CONTROL', 'rawLease': '[] followed by newline',
             'evidence': 'Pinned executed test asserts MalformedLeaseObject and continuing dictionary census; raw malformed lease and empty events retained'},
            {'method': METHODS[3], 'class': 'PURE_PROCESS_IDENTITY_PREDICATE',
             'evidence': 'Pinned executed assertions compare equal/reused start identity; no real PID reuse is claimed'},
            {'method': METHODS[4], 'class': 'MOCKED_VANISHED_OR_REUSED_IDENTITY_NO_SIGNAL',
             'observations': race['observations']},
        ],
        'checks': checks, 'memberCensus': census,
        'limits': [
            'Five executed instrument test methods are not five clean process acquisitions.',
            'Two scenarios used actual fresh Python process trees; the remaining cases are parser/predicate/mocked controls.',
            'Both initial-witness roles use Python; the owner directory is a synthetic fixture, not a genuine shared browser reservation.',
            'No browser, canonical caller admission, Node-clock equivalence, product, native, physical or human qualification.',
            'Job log hash binds connector-decoded UTF-8, not an original raw-log ZIP; original artifact and unittest streams are byte-retained.',
            'Receiver reads historical records offline, does not inspect now-dead descriptors/processes, and reruns no process or peer code.',
            'The prior ded80791 hosted result and local 4 PASS / 1 FAIL are separate observations; no result is transferred or rewritten.',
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
        result = {'schema': 'r0040-independent-hosted-process-receiving/1', 'verified': False,
                  'disposition': 'RECEIVING_NOT_VERIFIED', 'failure': {'type': type(error).__name__, 'message': str(error)[:1000]}}
    target = args.output or args.bundle / 'receipt.json'
    target.write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps({'verified': result['verified'], 'disposition': result['disposition'],
                      'receipt': str(target), 'failure': result.get('failure')}))
    return 0 if result['verified'] else 1

if __name__ == '__main__':
    sys.exit(main())
