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
    raise ValueError('unsupported mutation evidence mode')


if __name__ == '__main__':
    raise SystemExit(main())
