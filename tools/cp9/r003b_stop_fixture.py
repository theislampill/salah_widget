"""Observe the named R003B synthetic process-stop controls in their own channel."""

from collections import Counter
import json
import os
from pathlib import Path
import re
import sys
import tempfile

from mutation_child_evidence import execute_child, observation, required_runtime_issues, runtime_evidence
from run_native_regressions import classify_output


ROOT = Path(__file__).resolve().parents[2]
OWNER = ROOT / 'tests/r003b-campaign-common.test.cjs'
INPUTS = (OWNER, ROOT / 'tests/r003b-campaign-fixture.cjs',
          ROOT / 'tools/qa/r003b_campaign_common.cjs', Path(__file__).resolve(),
          Path(__file__).with_name('mutation_child_evidence.py'))
# Each named test still checks its original controller/worker outcome. These
# counts specify which live descendants that test is allowed to stop.
WORKER_STOPS = {
    'worker-timeout': ('timeout, crash and missing captures are retained as unsuccessful attempts', 'TIMEOUT', 1),
    'resume-timeout': ('resume preserves prior timeout attempts and rejects changed source or tree binding', 'TIMEOUT', 1),
    'interrupt-worker': ('interruption leaves an explicit unfinished attempt and all unstarted cells visible', 'INTERRUPTED', 1),
    'campaign-deadline': ('campaign lifetime cuts off a live worker and preserves unstarted cells', 'CAMPAIGN_TIMEOUT', 1),
    'retain-worker-fail': ('recorded and returned FAIL survives timeout or crash; provisional PASS does not', 'TIMEOUT', 3),
    'interrupt-checkpoint': ('interruption preserves checkpointed FAIL while unobserved rows stay NOT RUN', 'INTERRUPTED', 1),
}
PARENT_STOPS = {
    'hard-parent': 'hard parent interruption recovers a bound failure checkpoint on resume',
    'orphan-deadline': 'worker fallback lifetime remains bounded after its parent is killed',
    'orphan-resume': 'quick resume waits for the orphan final checkpoint before a healthy retry',
    'busy-holder': 'busy unknown ownership stays nonterminal without killing its holder and resumes after release',
    'stale-checkpoint': 'resume refuses stale or corrupt failure checkpoints before altering prior report',
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def control_title(case):
    if case in PARENT_STOPS:
        return PARENT_STOPS[case]
    require(case in WORKER_STOPS, 'unknown R003B stop control')
    return WORKER_STOPS[case][0]


def stopped_descendants(case, runtime, orphan, worker_witnesses, scratch, *, windows):
    """Check exact launch edges and stops. A killed JS stream stays incomplete."""
    root = runtime['rootStream']
    records = runtime['records']
    stream_events = {}
    edges = {}
    for record in records:
        sid, event, data = record['stream'], record['event'], record['data']
        stream_events.setdefault(sid, []).append(record)
        if event in ('child-launch', 'child-end'):
            edge = edges.setdefault((sid, data['launch']), {})
            require(event not in edge, 'duplicate lifecycle event')
            edge[event] = record
    require(root in stream_events and runtime['rootExit'] == 0, 'fixture root did not exit normally')
    require(not any(event['event'] in ('exception', 'uncaught', 'rejection') for event in records),
            'unexpected fixture fault')
    starts = {sid: items[0] for sid, items in stream_events.items()}
    incomplete = {}
    for sid, events in stream_events.items():
        if events[-1]['event'] == 'exit':
            continue
        start = starts[sid]
        predecessor = (start['data']['parentStream'], start['data']['launch'])
        require(predecessor in edges and predecessor not in incomplete, 'unbound or duplicate incomplete child')
        incomplete[predecessor] = start

    open_or_signalled = {key for key, events in edges.items()
                         if 'child-end' not in events or events['child-end']['data'].get('signal')}
    require(open_or_signalled <= incomplete.keys(), 'unmatched stop or missing completion')
    kind_counts = Counter()
    observed_issues = Counter()
    matched_witnesses = set()
    for key, start in incomplete.items():
        events = edges[key]
        launch = events['child-launch']['data']
        end = events.get('child-end', {}).get('data')
        require(launch['kind'] == 'process' and launch['expectedRuntime'] == 'node'
                and start['ppid'] == starts[key[0]]['pid'], 'stop is not a bound Node process')
        if end is not None:
            require(end['pid'] == start['pid'] and end['launched'] is True and end['errorCode'] is None,
                    'stop has no matching process completion')
        argv = launch['argv']
        driver = Path(argv[0]).resolve() if argv else None
        require(driver and driver.name == 'driver.cjs' and driver.is_relative_to(scratch)
                and driver.parent.name == 'repo', 'stop affected an unrelated command')
        observed_issues['runtime-exit-missing'] += 1
        if end and end['signal']:
            observed_issues['runtime-child-killed'] += 1

        if key[0] == root:
            require(orphan is not None and end and end['signal'] == 'SIGKILL' and end['code'] is None
                    and start['pid'] == orphan['controller'] and orphan['signal'] == 'SIGKILL'
                    and '--cell=chromium-control' in argv and '--resume' not in argv,
                    'fixture did not observe the intended controller stop')
            kind_counts['controller'] += 1
            continue

        parent = starts[key[0]]
        parent_edge = (parent['data']['parentStream'], parent['data']['launch'])
        require(parent_edge[0] == root and parent_edge in edges
                and '--_r003b-worker' in argv and len(argv) == 3,
                'stop affected an unrelated worker')
        parent_argv = edges[parent_edge]['child-launch']['data']['argv']
        out = Path(parent_argv[parent_argv.index('--out') + 1]).resolve()
        manifest = Path(argv[2]).resolve()
        require(Path(parent_argv[0]).resolve() == driver and out.is_relative_to(scratch)
                and manifest.name == 'worker-input.json' and manifest.parents[2] == out
                and manifest.parents[1].name == 'attempts', 'worker launch disagrees with its controller output')

        if end is None:
            require(orphan is not None and parent_edge in incomplete and parent['pid'] == orphan['controller']
                    and start['pid'] == orphan['worker'] and out == Path(orphan['out']).resolve()
                    and orphan['workerStopped'] is True, 'missing worker completion lacks a verified orphan stop')
            observed_issues['runtime-child-unfinished'] += 1
            kind_counts['orphan'] += 1
        else:
            expected = (1, None) if windows else (None, 'SIGKILL')
            require(parent_edge not in incomplete and (end['code'], end['signal']) == expected,
                    'worker stop outcome or controller terminal differs from the fixture')
            require(case in WORKER_STOPS and worker_witnesses.get(manifest) == {
                'status': WORKER_STOPS[case][1], 'process': {'code': end['code'], 'signal': end['signal']}},
                'worker stop is not bound to the intended controller attempt')
            matched_witnesses.add(manifest)
            kind_counts['worker'] += 1

    expected_counts = {'controller': 1, 'orphan': 1} if case in PARENT_STOPS else {'worker': WORKER_STOPS[case][2]}
    require(kind_counts == expected_counts, 'fixture stop population differs: ' + str(kind_counts))
    require(matched_witnesses == worker_witnesses.keys(), 'unmatched controller stop witness')
    require(Counter(item['code'] for item in required_runtime_issues(runtime)) == observed_issues,
            'runtime refusal contains an unrelated issue')
    return dict(kind_counts)


def run_control(request):
    case = request['id']
    title = control_title(case)
    bound = {str(file): runtime_evidence.sha256(file.read_bytes()) for file in INPUTS}
    require(request['ownerSha256'] == bound[str(OWNER)], 'test owner changed before launching stop control')
    directory = Path(tempfile.mkdtemp(prefix='r003b-stop-' + case + '-',
                                     dir=os.environ.get('SALAH_REGRESSION_DIAGNOSTICS'))).resolve()
    # The recorder survives runner retirement under e/. Only the specimen's
    # temporary files belong under the inherited command scratch.
    command_temp = Path(os.environ.get('TMP') or tempfile.gettempdir()).resolve()
    if os.environ.get('SALAH_REGRESSION_TEMP_ROOT') or os.environ.get('SALAH_REGRESSION_TEMP_TOKEN'):
        owner = runtime_evidence.inherited_temporary_root(directory, os.environ)
        require(owner and command_temp != owner[0] and command_temp.is_relative_to(owner[0]),
                'R003B specimen scratch is outside the owned command temporary directory')
    scratch = Path(tempfile.mkdtemp(prefix='r3b-', dir=command_temp))
    identity = runtime_evidence._temporary_identity(scratch, directory=True)
    try:
        return observe_control(request['node'], case, title, bound, directory, scratch)
    finally:
        require(runtime_evidence._temporary_identity(scratch, directory=True) == identity,
                'R003B specimen scratch identity changed')
        runtime_evidence._remove_empty_directory(scratch, identity)


def observe_control(node, case, title, bound, directory, scratch):
    orphan_file = directory / 'orphan.json'
    workers_file = directory / 'workers.jsonl'
    os.environ.pop('NODE_TEST_CONTEXT', None)
    os.environ.update(TMP=str(scratch), TEMP=str(scratch), TMPDIR=str(scratch),
                      R003B_STOP_SPECIMEN=case, R003B_STOP_ORPHAN=str(orphan_file),
                      R003B_STOP_WORKERS=str(workers_file))
    scoped = {'argv': [node, '--test-reporter=tap', '--test-name-pattern=^' + re.escape(title) + '$',
                       str(OWNER), case],
              'cwd': str(ROOT), 'directory': str(directory / 'runtime'),
              'boundInputs': bound, 'receiptPath': str(directory / 'runtime.json')}
    execution, runtime, stdout, stderr, facts = execute_child(scoped, timeout=35)
    orphan_data = orphan_file.read_bytes() if orphan_file.is_file() else b''
    workers_data = workers_file.read_bytes() if workers_file.is_file() else b''
    saved = observation(dict(scoped, execution=execution), runtime,
                        orphanWitnessSha256=runtime_evidence.sha256(orphan_data),
                        workerWitnessSha256=runtime_evidence.sha256(workers_data), **facts)
    try:
        require(execution == {'state': 'exited', 'returnCode': 0} and runtime is not None,
                'specimen root did not complete')
        require(all(runtime_evidence.sha256(Path(file).read_bytes()) == digest for file, digest in bound.items()),
                'fixture inputs changed during the observation')
        require(runtime['complete'] is False and bool(orphan_data) == (case in PARENT_STOPS),
                'expected adverse evidence is missing')
        captured = runtime_evidence.capture_runtime(runtime, execution)
        require(all(captured[key] == runtime[key] for key in ('records', 'issues', 'sources', 'rootStream', 'rootExit')),
                'retained runtime evidence did not match readback')
        tap = classify_output(stdout.decode('utf-8'))
        require(tap['status'] == 'PASS' and [item['name'] for item in tap['cases']] == [title],
                'specimen lacks its exact passing test')
        orphan = runtime_evidence.strict_json(orphan_data.decode()) if orphan_data else None
        worker_witnesses = {}
        for line in workers_data.decode().splitlines():
            witness = runtime_evidence.strict_json(line)
            manifest = Path(witness.pop('manifest')).resolve()
            require(manifest not in worker_witnesses or worker_witnesses[manifest] == witness,
                    'controller rewrote a prior worker stop')
            worker_witnesses[manifest] = witness
        stops = stopped_descendants(case, runtime, orphan, worker_witnesses, scratch, windows=os.name == 'nt')
    except (ValueError, TypeError, KeyError, IndexError) as error:
        return {'id': case, 'observed': False, 'receipt': saved['receipt'],
                'error': str(error), 'tap': stdout.decode(errors='replace'), 'stderr': stderr.decode(errors='replace')}
    return {'id': case, 'observed': True, 'receipt': saved['receipt'], 'stops': stops,
            'rawIssues': [item['code'] for item in saved['runtimeIssues']]}


if __name__ == '__main__':
    result = run_control(runtime_evidence.strict_json(sys.stdin.read()))
    print(json.dumps(result, ensure_ascii=True))
    raise SystemExit(0 if result['observed'] else 1)
