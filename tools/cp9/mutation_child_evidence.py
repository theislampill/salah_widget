"""Use the canonical runtime collector for the R0025 mutation wrapper.

Capture mode observes a completed child subtree in the existing outer channel.
Bootstrap mode supplies that same observer when the wrapper is run standalone.
There is deliberately no diagnostic-text exception or lifecycle classifier here.
"""
from pathlib import Path
import json
import os
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent


def captured_module(name):
    import types
    path = HERE / (name + '.py')
    module = types.ModuleType(name)
    module.__file__ = str(path)
    exec(compile(path.read_bytes(), str(path), 'exec'), module.__dict__)
    return module


runtime_evidence = captured_module('runtime_evidence')
assertion_evidence = captured_module('assertion_evidence')


def publish(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    data = (json.dumps(value, indent=2, ensure_ascii=True) + '\n').encode()
    with path.open('xb') as handle:
        handle.write(data)
    return {'path': str(path.resolve()), 'sha256': runtime_evidence.sha256(data)}


def capture(request):
    runtime = runtime_evidence.capture_runtime_scope(request['descriptor'], request['execution'], request['scope'])
    return observation(request, runtime)


def required_runtime_issues(runtime):
    if runtime is None:
        return [runtime_evidence.issue('runtime-channel-unprepared',
                                       'mutation child runtime channel was not prepared')]
    issues = runtime_evidence.runtime_issues(runtime)
    binding = runtime_evidence.verify_runtime_bytes(runtime)
    if binding:
        issues.append(runtime_evidence.issue('runtime-retained-identity', binding))
    return issues


def observation(request, runtime, **extra):
    issues = required_runtime_issues(runtime)
    try:
        assertions = assertion_evidence.classify_assertions(runtime or {})
    except (KeyError, TypeError, ValueError) as error:
        # A malformed assertion record cannot suppress already captured process
        # failures or make the raw child receipt disappear.
        assertions = {'complete': False, 'issues': ['assertion schema refused: ' + str(error)],
                      'start': None, 'summary': None, 'cases': [], 'pendingCases': [], 'sites': []}
    receipt = {'execution': request['execution'], 'scope': request.get('scope'),
               'runtime': runtime, 'runtimeIssues': issues, 'assertions': assertions, **extra}
    retained = publish(request['receiptPath'], receipt)
    return {'execution': request['execution'], 'scope': request.get('scope'),
            'runtimeComplete': runtime is not None and runtime.get('complete') is True and not issues,
            'runtimeIssues': issues, 'assertions': assertions, 'receipt': retained,
            'runtimeFailures': [record for record in (runtime or {}).get('records', [])
                                if record['event'] in ('uncaught', 'rejection', 'exception')], **extra}


def execute_child(request, *, timeout=None):
    """Retain launch refusal separately from an observed child return code."""
    descriptor, preparation = None, None
    stdout, stderr = b'', b''
    facts = {}
    try:
        argv, environment, descriptor = runtime_evidence.prepare_runtime(
            request['argv'], request['directory'], os.environ,
            bound_inputs=request['boundInputs'], cwd=request['cwd'])
        # This bridge requires separate byte streams, while sharing the same
        # final prelaunch decision and owned-tree cleanup as the other owners.
        preparation = runtime_evidence.validate_launch_paths(environment, cwd=request['cwd'])
        runtime_evidence.runtime_debug('launch', environment, cwd=request['cwd'],
                                       launchPreparation=preparation)
        preparation['childAttempted'] = True
        child = subprocess.Popen(argv, cwd=request['cwd'], env=environment,
                                 stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                 start_new_session=os.name == 'posix')
    except (OSError, ValueError) as error:
        preparation = getattr(error, 'launchPreparation', preparation)
        execution = {'state': 'launch-failed', 'returnCode': None}
        facts['launchError'] = {'type': type(error).__name__, 'message': str(error),
                                'errno': getattr(error, 'errno', None),
                                'winerror': getattr(error, 'winerror', None)}
    else:
        state = 'exited'
        try:
            stdout, stderr = child.communicate(timeout=timeout)
        except (subprocess.TimeoutExpired, KeyboardInterrupt) as error:
            state = 'cancelled' if isinstance(error, KeyboardInterrupt) else 'timed-out'
            facts['termination'] = runtime_evidence._terminate_process_tree(child)
            stdout, stderr = child.communicate()
        execution = {'state': state, 'returnCode': child.returncode}
    facts['launchPreparation'] = preparation
    Path(request['receiptPath']).parent.mkdir(parents=True, exist_ok=True)
    logs = {}
    for name, data in (('stdout', stdout), ('stderr', stderr)):
        path = Path(request['receiptPath'] + '.' + name + '.log')
        path.write_bytes(data)
        logs[name] = {'path': str(path), 'sha256': runtime_evidence.sha256(data)}
    facts['logs'] = logs
    runtime = runtime_evidence.capture_runtime(descriptor, execution)
    return execution, runtime, stdout, stderr, facts


def isolated_control(request):
    # Only these evaluator rejection controls have independent specimen channels.
    # Actual product mutants use capture(), preserving the main runner lineage.
    if request['control'] not in ('fixture-throws-in-capture', 'fixture-throws-assertion-error',
                                  'unrelated-assertion-same-case', 'fixture-timeout', 'fixture-load-error'):
        raise ValueError('isolation is reserved for the five declared harness controls')
    specimen = request['specimen']
    if (str(Path(request['argv'][-1]).resolve()) != specimen['path']
            or request['boundInputs'].get(specimen['path']) != specimen['sha256']
            or runtime_evidence.sha256(Path(specimen['path']).read_bytes()) != specimen['sha256']):
        raise ValueError('negative control source differs from its fixed launch identity')
    execution, runtime, stdout, stderr, facts = execute_child(request, timeout=request['timeout'])
    return observation(dict(request, execution=execution), runtime, **facts,
                       negativeControl={'name': request['control'], 'specimen': specimen},
                       stdout=stdout.decode('utf-8', errors='replace'), stderr=stderr.decode('utf-8', errors='replace'))


def windows_taskkill():
    from ctypes import WinDLL, create_unicode_buffer, wintypes

    system_directory = WinDLL('kernel32', use_last_error=True).GetSystemDirectoryW
    system_directory.argtypes = (wintypes.LPWSTR, wintypes.UINT)
    system_directory.restype = wintypes.UINT
    buffer = create_unicode_buffer(32768)
    if not 0 < system_directory(buffer, len(buffer)) < len(buffer):
        raise OSError('Windows system directory is unavailable')
    return (Path(buffer.value) / 'taskkill.exe').resolve(strict=True)


def r0035_timeout_inputs(owner, stopper):
    paths = [owner, Path(__file__).resolve()]
    if stopper is not None:
        paths.append(stopper)
    return {str(path): runtime_evidence.sha256(path.read_bytes()) for path in paths}


def r0035_timeout_matches(runtime, execution, issues, witness, ready, node, owner, stopper):
    expected_issues = ['runtime-exit-missing'] if stopper else ['runtime-child-killed', 'runtime-exit-missing']
    if (execution != {'state': 'exited', 'returnCode': 0} or runtime is None or runtime.get('rootExit') != 0
            or sorted(issue['code'] for issue in issues) != expected_issues
            or runtime.get('boundInputs') != r0035_timeout_inputs(owner, stopper)):
        return False
    root = runtime['rootStream']
    records = runtime['records']
    starts = [event for event in records if event['event'] == 'start']
    events = [event for event in records if event['event'] in ('child-launch', 'child-end')]
    if len(starts) != 2 or len(events) != (4 if stopper else 2):
        return False
    if any(event['stream'] != root for event in events) or any(
            a['seq'] >= b['seq'] for a, b in zip(events, events[1:])):
        return False
    parent = next((event for event in starts if event['stream'] == root), None)
    child = next((event for event in starts if event['stream'] != root), None)
    if parent is None or child is None:
        return False
    pid = child['pid']
    if (type(pid) is not int or pid <= 0 or pid == parent['pid'] or ready != {'pid': pid}
            or witness != {'case': 'r0035-managed-timeout', 'pid': pid, 'status': 'NOT RUN', 'reason': 'cell timeout'}):
        return False
    launch, ended = events[0]['data'], events[-1]['data']
    if (events[0]['event'] != 'child-launch' or events[-1]['event'] != 'child-end'
            or launch['kind'] != 'process' or launch['mode'] != 'spawn' or launch['expectedRuntime'] != 'node'
            or Path(launch['executable']) != node or launch['argv'] != [str(owner), '--internal-timeout-worker']
            or ended['launch'] != launch['launch'] or ended['kind'] != 'process' or ended['mode'] != 'spawn'
            or ended['launched'] is not True or ended['pid'] != pid or ended['errorCode'] is not None
            or ended['error'] is not None or ended['code'] != (1 if stopper else None)
            or ended['signal'] != (None if stopper else 'SIGKILL')):
        return False
    if (child['ppid'] != parent['pid'] or child['data']['parentStream'] != root
            or child['data']['launch'] != launch['launch']
            or [event['event'] for event in records if event['stream'] == child['stream']] != ['start']):
        return False
    if stopper is None:
        return True
    stop, stop_end = events[1]['data'], events[2]['data']
    return (events[1]['event'] == 'child-launch' and events[2]['event'] == 'child-end'
            and stop['kind'] == 'process' and stop['mode'] == 'spawnSync' and stop['expectedRuntime'] is None
            and Path(stop['executable']) == stopper and stop['argv'] == ['/PID', str(pid), '/T', '/F']
            and stop_end['launch'] == stop['launch'] and stop_end['kind'] == 'process' and stop_end['mode'] == 'spawnSync'
            and stop_end['launched'] is True and stop_end['code'] == 0
            and type(stop_end['pid']) is int and stop_end['pid'] > 0 and stop_end['pid'] not in (pid, parent['pid'])
            and all(stop_end[field] is None for field in ('signal', 'errorCode', 'error')))


def r0035_timeout(request):
    root = HERE.parents[1]
    owner = root / 'tools/qa/r0035_closure_campaign.cjs'
    node = Path(request['node']).resolve(strict=True)
    stopper = windows_taskkill() if os.name == 'nt' else None
    inputs = r0035_timeout_inputs(owner, stopper)
    if request['ownerSha256'] != inputs[str(owner)] or node.name.lower() not in ('node', 'node.exe'):
        raise ValueError('invalid fixed R0035 timeout-control owner or Node executable')
    directory = Path(tempfile.mkdtemp(prefix='r0035-managed-timeout-',
                                     dir=os.environ.get('SALAH_REGRESSION_DIAGNOSTICS') or request['standaloneRoot'])).resolve()
    argv = [str(node), str(owner), '--internal-timeout-control', str(directory)]
    if stopper is not None:
        argv.append(str(stopper))
    scoped = {'argv': argv, 'cwd': str(root), 'directory': str(directory / 'runtime'), 'boundInputs': inputs,
              'receiptPath': str(directory / 'runtime.json')}
    execution, runtime, stdout, stderr, facts = execute_child(scoped, timeout=12)
    try:
        witness = runtime_evidence.strict_json(stdout.decode('utf-8'))
        ready = runtime_evidence.strict_json((directory / 'timeout-worker-ready.json').read_text(encoding='utf-8'))
        matched = r0035_timeout_matches(runtime, execution, required_runtime_issues(runtime), witness, ready,
                                        node, owner, stopper)
    except (OSError, ValueError, TypeError, KeyError):
        witness, ready, matched = None, None, False
    return observation(dict(scoped, execution=execution), runtime, **facts, managedStopVerified=matched,
                       stopWitness=witness, workerReady=ready)


def bootstrap(request):
    execution, runtime, stdout, stderr, facts = execute_child(request)
    issues = required_runtime_issues(runtime)
    publish(request['receiptPath'], {'execution': execution, 'runtime': runtime, 'runtimeIssues': issues, **facts})
    sys.stdout.buffer.write(stdout)
    sys.stderr.buffer.write(stderr)
    if 'launchError' in facts:
        sys.stderr.write('\nMutation bridge launch-failed: ' + facts['launchError']['message'] + '\n')
    if issues:
        sys.stderr.write('\nIndependent runtime evidence refused mutation completion: '+json.dumps(issues)+'\n')
    if execution['state'] != 'exited':
        return 1
    return execution['returnCode'] if execution['returnCode'] else 1 if issues else 0


def main():
    request = runtime_evidence.strict_json(sys.stdin.read())
    if sys.argv[1] == 'capture':
        print(json.dumps(capture(request), ensure_ascii=True))
        return 0
    if sys.argv[1] == 'bootstrap':
        return bootstrap(request)
    if sys.argv[1] == 'isolated-control':
        observed = isolated_control(request)
        print(json.dumps(observed, ensure_ascii=True))
        if observed['execution']['state'] == 'launch-failed':
            sys.stderr.write('Mutation bridge launch-failed: ' + observed['launchError']['message'] + '\n')
            return 1
        return 0
    if sys.argv[1] == 'r0035-timeout':
        observed = r0035_timeout(request)
        print(json.dumps(observed, ensure_ascii=True))
        if not observed['managedStopVerified']:
            sys.stderr.write('The exact R0035 managed stop was not observed: ' + observed['receipt']['path'] + '\n')
            return 1
        return 0
    raise ValueError('unsupported mutation evidence mode')


if __name__ == '__main__':
    raise SystemExit(main())
