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


def observation(request, runtime, **extra):
    issues = runtime_evidence.runtime_issues(runtime)
    binding = runtime_evidence.verify_runtime_bytes(runtime)
    if binding:
        issues.append(runtime_evidence.issue('runtime-retained-identity', binding))
    try:
        assertions = assertion_evidence.classify_assertions(runtime)
    except (KeyError, TypeError, ValueError) as error:
        # A malformed assertion record cannot suppress already captured process
        # failures or make the raw child receipt disappear.
        assertions = {'complete': False, 'issues': ['assertion schema refused: ' + str(error)],
                      'start': None, 'summary': None, 'cases': [], 'pendingCases': [], 'sites': []}
    receipt = {'execution': request['execution'], 'scope': request.get('scope'),
               'runtime': runtime, 'runtimeIssues': issues, 'assertions': assertions, **extra}
    retained = publish(request['receiptPath'], receipt)
    return {'execution': request['execution'], 'scope': request.get('scope'),
            'runtimeComplete': runtime.get('complete') is True and not issues,
            'runtimeIssues': issues, 'assertions': assertions, 'receipt': retained,
            'runtimeFailures': [record for record in runtime.get('records', [])
                                if record['event'] in ('uncaught', 'rejection', 'exception')], **extra}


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
    argv, environment, descriptor = runtime_evidence.prepare_runtime(
        request['argv'], request['directory'], os.environ, bound_inputs=request['boundInputs'])
    child = subprocess.Popen(argv, cwd=request['cwd'], env=environment, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    state = 'exited'
    try:
        stdout, stderr = child.communicate(timeout=request['timeout'])
    except subprocess.TimeoutExpired:
        state = 'timed-out'
        child.kill()
        stdout, stderr = child.communicate()
    execution = {'state': state, 'returnCode': child.returncode}
    Path(request['receiptPath'] + '.stdout.log').write_bytes(stdout)
    Path(request['receiptPath'] + '.stderr.log').write_bytes(stderr)
    runtime = runtime_evidence.capture_runtime(descriptor, execution)
    return observation(dict(request, execution=execution), runtime,
                       negativeControl={'name': request['control'], 'specimen': specimen},
                       stdout=stdout.decode('utf-8', errors='replace'), stderr=stderr.decode('utf-8', errors='replace'))


def bootstrap(request):
    argv, environment, descriptor = runtime_evidence.prepare_runtime(
        request['argv'], request['directory'], os.environ,
        bound_inputs=request['boundInputs'])
    result = subprocess.run(argv, cwd=request['cwd'], env=environment, capture_output=True)
    execution = {'state': 'exited', 'returnCode': result.returncode}
    runtime = runtime_evidence.capture_runtime(descriptor, execution)
    issues = runtime_evidence.runtime_issues(runtime)
    binding = runtime_evidence.verify_runtime_bytes(runtime)
    if binding:
        issues.append(runtime_evidence.issue('runtime-retained-identity', binding))
    publish(request['receiptPath'], {'execution': execution, 'runtime': runtime, 'runtimeIssues': issues})
    sys.stdout.buffer.write(result.stdout)
    sys.stderr.buffer.write(result.stderr)
    if issues:
        sys.stderr.write('\nIndependent runtime evidence refused mutation completion: '+json.dumps(issues)+'\n')
    return result.returncode if result.returncode else 1 if issues else 0


def main():
    request = runtime_evidence.strict_json(sys.stdin.read())
    if sys.argv[1] == 'capture':
        print(json.dumps(capture(request), ensure_ascii=True))
        return 0
    if sys.argv[1] == 'bootstrap':
        return bootstrap(request)
    if sys.argv[1] == 'isolated-control':
        print(json.dumps(isolated_control(request), ensure_ascii=True))
        return 0
    raise ValueError('unsupported mutation evidence mode')


if __name__ == '__main__':
    raise SystemExit(main())
