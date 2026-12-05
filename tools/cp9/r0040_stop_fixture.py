"""Qualify the eight R0040 fault controls without treating a killed runtime as complete."""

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
HUNG = 'setInterval(()=>{},1000)'
PARTIAL = r'require("fs").writeFileSync(process.argv[1],"partial-original");process.stdout.write("frame=1\n");' + HUNG
CASES = {
    'campaign-interrupt': ('campaign', 'a real interrupted child leaves NOT RUN and the campaign cannot dispatch its next cell',
                           'operator interruption', 'owned-sleep.cjs'),
    'campaign-journal': ('campaign', 'controller recovers the bound observed failure after real child kill, crash or downgraded terminal',
                         'operator interruption', 'failure-child.cjs'),
    'process-deadline': ('lossless-acquisition', 'a real hung process is killed at its fixed deadline',
                         'PROCESS_TIMEOUT', None),
    'capture-cancel': ('lossless-acquisition', 'cancellation retains partial original bytes and cannot mint a manifest',
                       'CANCELLED', None),
    'capture-startup': ('lossless-acquisition', 'startup timeout persists an attempted capture rather than a resumable pass',
                        'STARTUP_TIMEOUT', None),
    'worker-journal': ('native-worker', 'actual worker failure survives parent kill during actual child cleanup',
                       'operator interruption', 'owned-failure-child.cjs'),
    'worker-connect': ('worker-boundaries', 'B3 real parent kill while CONNECT remains held recovers the exact observed journal',
                       'operator interruption', 'r0040-worker-boundaries.cjs'),
    'failure-journal': ('failure-provenance', 'F1 killed control isolation survives actual child kill, absent terminal and later resume',
                        'operator interruption', 'r0040-failure-provenance.cjs'),
    'windows-point-job': ('campaign', 'Windows point job proves normal exit and drains an inert surviving descendant',
                          'windows-job-object', 'inert-worker.cjs'),
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def system_taskkill():
    """Resolve the operating system utility independently of the producer's PATH."""
    from ctypes import WinDLL, create_unicode_buffer, wintypes

    get_directory = WinDLL('kernel32', use_last_error=True).GetSystemDirectoryW
    get_directory.argtypes = (wintypes.LPWSTR, wintypes.UINT)
    get_directory.restype = wintypes.UINT
    buffer = create_unicode_buffer(32768)
    require(0 < get_directory(buffer, len(buffer)) < len(buffer), 'Windows system directory unavailable')
    return (Path(buffer.value) / 'taskkill.exe').resolve(strict=True)


def check_child_arguments(case, argv, worker, owner, scratch):
    if not worker:
        if case == 'capture-cancel':
            require(len(argv) == 3 and argv[:2] == ['-e', PARTIAL],
                    'unexpected partial-media child command')
            output = Path(argv[2])
            require(output.name == 'window.nut' and output.parent.name == 'cancelled'
                    and output.is_relative_to(scratch), 'partial output is outside its owned fixture')
        else:
            require(argv == ['-e', HUNG], 'expected the exact intentionally stalled command')
        return
    require(len(argv) == 3 and argv[1] == '--request', 'unexpected campaign child command')
    script, request = Path(argv[0]), Path(argv[2])
    require(request.is_relative_to(scratch) and request.name == 'request.json'
            and script.name == worker, 'campaign launch differs from the named attempt')
    if worker.startswith('r0040-'):
        require(script == owner, 'self-spawned fixture came from another source')
    else:
        require(script.is_relative_to(scratch), 'generated test child escaped specimen scratch')


def verify_stop(case, runtime, witness, owner, scratch, taskkill):
    _, _, reason, worker = CASES[case]
    root = runtime['rootStream']
    records = runtime['records']
    streams = {}
    for record in records:
        streams.setdefault(record['stream'], []).append(record)
    require(root in streams and runtime['rootExit'] == 0, 'fixture root did not complete normally')
    parent = streams[root][0]
    require(parent['event'] == 'start' and Path(parent['data']['argv'][1]) == owner,
            'stop witness has a different parent script')

    if case == 'windows-point-job':
        require(os.name == 'nt', 'windows-point-job control is Windows-only')
        stopped = witness.get('stoppedPids')
        require(witness == dict(id=case, parentPid=parent['pid'], mode='windows-job-object',
                                stoppedPids=stopped, gone=True)
                and isinstance(stopped, list) and len(stopped) == 2
                and all(type(p) is int and p > 0 and p != parent['pid'] for p in stopped)
                and len(set(stopped)) == 2,
                'windows-point-job witness disagrees with the fault contract')
        missing = [items for items in streams.values()
                   if items[0]['event'] == 'start' and not any(e['event'] == 'exit' for e in items)]
        require(len(missing) == 2 and {items[0]['pid'] for items in missing} == set(stopped),
                'stopped Job Object processes do not match missing-exit streams')
        for items in missing:
            argv = items[0]['data'].get('argv') or []
            require(any(Path(arg).is_relative_to(scratch) for arg in argv[1:]),
                    'stopped Job Object child escaped specimen scratch')
        expected = Counter({'runtime-exit-missing': 2, 'runtime-child-unfinished': 1})
        actual = Counter(item['code'] for item in required_runtime_issues(runtime))
        require(actual == expected, f'raw runtime has an unrelated or missing obligation: {dict(actual)}')
        return

    windows_tree = worker is not None and taskkill is not None
    mode = 'system-taskkill' if windows_tree else 'group-sigkill' if worker else 'child-sigkill'
    code, signal = (1, None) if windows_tree else (None, 'SIGKILL')
    pid, stopper = witness['pid'], witness['stopperPid']
    require(witness == dict(id=case, parentPid=parent['pid'], pid=pid, reason=reason, mode=mode, stopperPid=stopper,
                           accepted=True, code=code, signal=signal, gone=True)
            and type(pid) is int and pid > 0 and pid != parent['pid']
            and witness['accepted'] is True and witness['gone'] is True
            and type(witness['parentPid']) is int and type(witness['code']) is type(code),
            'owned stop or teardown witness disagrees with the fault contract')
    ends = [event for event in streams[root] if event['event'] == 'child-end']
    matched = [event for event in ends if event['data'].get('pid') == pid]
    require(len(matched) == 1, 'stopped process has no unique parent completion')
    ending, = matched
    launch_id = ending['data']['launch']
    matched = [event for event in streams[root] if event['event'] == 'child-launch'
               and event['data']['launch'] == launch_id]
    require(len(matched) == 1, 'stopped process has no unique parent launch')
    launch, = matched
    birth, death = launch['data'], ending['data']
    require(launch['seq'] < ending['seq'] and birth['kind'] == death['kind'] == 'process'
            and birth['mode'] == death['mode'] == 'spawn' and birth['expectedRuntime'] == 'node'
            and Path(birth['executable']) == Path(parent['data']['argv'][0])
            and death['launched'] is True and death['code'] == code and death['signal'] == signal
            and type(death['code']) is type(code) and death['error'] is None and death['errorCode'] is None,
            'the real process launch and terminal do not match the stop witness')
    check_child_arguments(case, birth['argv'], worker, owner, scratch)

    starts = [items[0] for items in streams.values() if items[0]['event'] == 'start'
              and (items[0]['data'].get('parentStream'), items[0]['data'].get('launch')) == (root, launch_id)]
    require(len(starts) == 1, 'stopped process has no unique captured runtime')
    child, = starts
    require(child['pid'] == pid and child['ppid'] == parent['pid']
            and [event['event'] for event in streams[child['stream']]] == ['start']
            and not any(items[0]['data'].get('parentStream') == child['stream'] for items in streams.values()),
            'stopped synthetic child differs or has unrelated descendants')

    if windows_tree:
        stops = [event for event in ends if event['data'].get('pid') == stopper]
        require(type(stopper) is int and stopper > 0 and stopper not in (pid, parent['pid'])
                and len(stops) == 1, 'system termination process was not uniquely observed')
        stop_end, = stops
        matches = [event for event in streams[root] if event['event'] == 'child-launch'
                   and event['data']['launch'] == stop_end['data']['launch']]
        require(len(matches) == 1, 'system termination launch is absent or ambiguous')
        stop, = matches
        require(launch['seq'] < stop['seq'] < stop_end['seq'] < ending['seq']
                and Path(stop['data']['executable']).resolve() == taskkill
                and stop['data']['kind'] == stop_end['data']['kind'] == 'process'
                and stop['data']['mode'] == stop_end['data']['mode'] == 'spawnSync'
                and stop['data']['argv'] == ['/PID', str(pid), '/T', '/F']
                and stop['data']['expectedRuntime'] is None
                and stop_end['data']['launched'] is True
                and type(stop_end['data']['code']) is int and stop_end['data']['code'] == 0
                and all(stop_end['data'][field] is None for field in ('signal', 'errorCode', 'error')),
                'system taskkill did not successfully stop the exact child tree')
    else:
        require(stopper is None, 'unexpected second termination process')
    expected = Counter(['runtime-exit-missing'] + (['runtime-child-killed'] if signal else []))
    require(Counter(item['code'] for item in required_runtime_issues(runtime)) == expected,
            'raw runtime has an unrelated or missing obligation')


def observe(request, case, owner, title, directory, scratch, bound, taskkill):
    witness_path = directory / 'stop.json'
    os.environ.pop('NODE_TEST_CONTEXT', None)
    os.environ.update(TMP=str(scratch), TEMP=str(scratch), TMPDIR=str(scratch),
                      R0040_STOP_SPECIMEN=case, R0040_STOP_WITNESS=str(witness_path))
    scoped = {'argv': [request['node'], '--test-reporter=tap', '--test-name-pattern=^' + re.escape(title) + '$',
                       str(owner)], 'cwd': str(ROOT), 'directory': str(directory / 'runtime'),
              'boundInputs': bound, 'receiptPath': str(directory / 'runtime.json')}
    execution, runtime, stdout, stderr, facts = execute_child(scoped, timeout=12)
    data = witness_path.read_bytes() if witness_path.is_file() else b''
    saved = observation(dict(scoped, execution=execution), runtime,
                        stopWitnessSha256=runtime_evidence.sha256(data), **facts)
    try:
        require(execution == {'state':'exited', 'returnCode':0} and runtime is not None
                and runtime['complete'] is False, 'expected adverse specimen did not finish its outer case')
        require(all(runtime_evidence.sha256(Path(file).read_bytes()) == sha for file, sha in bound.items()),
                'fixture or system stopper changed during observation')
        current = runtime_evidence.capture_runtime(runtime, execution)
        require(all(current[key] == runtime[key] for key in ('records', 'issues', 'sources', 'rootStream', 'rootExit')),
                'retained raw runtime changed on readback')
        tap = classify_output(stdout.decode('utf-8'))
        require(tap['status'] == 'PASS' and [item['name'] for item in tap['cases']] == [title],
                'the exact fixture did not pass its original assertions')
        verify_stop(case, runtime, runtime_evidence.strict_json(data.decode()), owner, scratch, taskkill)
    except (OSError, ValueError, TypeError, KeyError, IndexError) as error:
        return {'id':case, 'observed':False, 'receipt':saved['receipt'], 'error':str(error),
                'tap':stdout.decode(errors='replace'), 'stderr':stderr.decode(errors='replace')}
    return {'id':case, 'observed':True, 'receipt':saved['receipt'],
            'rawIssues':[item['code'] for item in saved['runtimeIssues']]}


def run_control(request):
    case = request['id']
    file, title, _, worker = CASES[case]
    owner = ROOT / 'tests' / ('r0040-' + file + '.cjs')
    files = [owner, ROOT / 'tests/r0040-stop-fixture.cjs', ROOT / 'tools/qa/r0040/owned-process-stop.cjs',
             ROOT / 'tools/qa/r0040/campaign.cjs', ROOT / 'tools/qa/r0040/display-acquisition.cjs',
             Path(__file__).resolve(), Path(__file__).with_name('mutation_child_evidence.py')]
    taskkill = system_taskkill() if worker and case != 'windows-point-job' and os.name == 'nt' else None
    if taskkill:
        files.append(taskkill)
    bound = {str(file): runtime_evidence.sha256(file.read_bytes()) for file in files}
    require(request['ownerSha256'] == bound[str(owner)], 'test owner changed before specimen launch')
    directory = Path(tempfile.mkdtemp(prefix='r40-stop-', dir=os.environ['SALAH_REGRESSION_DIAGNOSTICS'])).resolve()
    temp = Path(os.environ['TMP']).resolve()
    anchor = runtime_evidence.inherited_temporary_root(directory, os.environ)
    require(anchor and temp != anchor[0] and temp.is_relative_to(anchor[0]),
            'specimen scratch must belong to the original command')
    scratch = Path(tempfile.mkdtemp(prefix='s-', dir=temp))
    identity = runtime_evidence._temporary_identity(scratch, directory=True)
    try:
        return observe(request, case, owner, title, directory, scratch, bound, taskkill)
    finally:
        require(runtime_evidence._temporary_identity(scratch, directory=True) == identity,
                'specimen scratch identity changed')
        runtime_evidence._remove_empty_directory(scratch, identity)


if __name__ == '__main__':
    result = run_control(runtime_evidence.strict_json(sys.stdin.read()))
    print(json.dumps(result, ensure_ascii=True))
    raise SystemExit(0 if result['observed'] else 1)
