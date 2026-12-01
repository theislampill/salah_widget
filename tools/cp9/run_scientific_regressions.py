"""Run retained scientific suites in a disposable copy with an atomic journal."""
import argparse
import hashlib
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
_runtime_path = Path(__file__).resolve().with_name('runtime_evidence.py')
_runtime_spec = importlib.util.spec_from_file_location('scientific_runtime_evidence', _runtime_path)
runtime_evidence = importlib.util.module_from_spec(_runtime_spec)
exec(compile(_runtime_path.read_bytes(), str(_runtime_path), 'exec'), runtime_evidence.__dict__)


def hashes(root):
    return {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in root.rglob('*') if p.is_file() and '__pycache__' not in p.parts
            and 'dist' not in p.relative_to(root).parts}


def tree_sha256(digests):
    """Canonical oracle identity, independent of the discovered test count."""
    return hashlib.sha256(''.join(path + '\0' + digests[path] + '\n'
                                  for path in sorted(digests)).encode('utf-8')).hexdigest()


def publish(out, result):
    # Readers see either the previous closed prefix or the next entire journal.
    temporary = out / 'results.json.tmp'
    temporary.write_text(json.dumps(result, indent=2), encoding='utf-8')
    os.replace(temporary, out / 'results.json')


def run(root, out):
    out = out.resolve()
    runtime_evidence.claim_scientific_output(out, os.environ)
    source = root / 'vendor/real-sky'
    before = hashes(source)
    invocation = os.environ.get('NATIVE_REGRESSION_INVOCATION')
    rows = []
    result = {'status': 'INCOMPLETE', 'complete': False, 'oracleUnchanged': None,
              'vendorTreeSha256': tree_sha256(before), 'oracleCopySha256': None,
              'invocation': invocation, 'outputDirectory': str(out), 'commands': rows,
              'python': sys.version,
              'scope': 'Retained scientific tests and builders in an isolated copy. '
                       'One documented seal test may skip when the historical checkpoint runtime is not supplied. '
                       'No scientific source or threshold edits.'}
    publish(out, result)
    with tempfile.TemporaryDirectory(prefix='cp9-science-') as temp:
        target = Path(temp) / 'science'
        shutil.copytree(source, target, ignore=shutil.ignore_patterns('__pycache__', 'dist'))
        copied = hashes(target)
        result['oracleCopySha256'] = tree_sha256(copied)
        if copied != before:
            result['oracleUnchanged'] = hashes(source) == before
            result['setupError'] = 'disposable scientific copy differs from the bound source oracle'
            publish(out, result)
            return result
        (target / 'dist').mkdir()
        commands = [('viewer-build', [sys.executable, 'tools/build_cp75_viewer.py']),
                    ('scientific-js', ['node', '--test', '--test-concurrency=1',
                                       *map(str, sorted((target / 'tests').glob('*.test.mjs')))]),
                    ('scientific-python', [sys.executable, '-m', 'unittest', 'discover', '-s', 'tests',
                                           '-p', '*_test.py', '-v'])]
        for name, command in commands:
            started = time.monotonic()
            log = out / (name + '.log')
            channel = None
            row = {'name': name, 'command': command, 'launchedCommand': None, 'exitCode': None,
                   'workingDirectory': str(target.resolve()),
                   'execution': {'state': 'not-started', 'returnCode': None}, 'runtime': None,
                   'seconds': 0.0, 'logSha256': None}
            rows.append(row)
            # Retain an attempted child even if preparing its private channel
            # fails before any process can start.
            publish(out, result)
            interrupted = False
            launch_observation = None
            with log.open('wb') as stream:
                try:
                    actual, environment, channel = runtime_evidence.prepare_runtime(
                        command, out / 'runtime' / name,
                        {**os.environ, 'PYTHONUTF8': '1', 'PYTHONDONTWRITEBYTECODE': '1'},
                        token=runtime_evidence.child_token(invocation, name) if invocation else None,
                        node_test_reporter=name == 'scientific-js', cwd=target)
                    row.update(launchedCommand=actual, runtime=channel)
                    row['execution']['state'] = 'running'
                    # Publish channel identity before execution. A killed outer
                    # wrapper cannot erase the completed child prefix.
                    publish(out, result)
                    child = runtime_evidence.run_process(
                        actual, cwd=target, stdout=stream, stderr=subprocess.STDOUT,
                        timeout=600, env=environment, debug_stream=stream)
                    launch_observation = child
                    row['exitCode'] = child.returncode
                    row['execution'] = {'state': 'exited', 'returnCode': child.returncode}
                except subprocess.TimeoutExpired as error:
                    launch_observation = error
                    row['execution']['state'] = 'timed-out'
                    if hasattr(error, 'termination'):
                        row['execution']['termination'] = error.termination
                except (OSError, ValueError) as error:
                    launch_observation = error
                    row['execution']['state'] = 'launch-failed'
                    row['launchError'] = str(error)
                    row['launchErrorDetails'] = {
                        'type': type(error).__name__, 'errno': getattr(error, 'errno', None),
                        'winerror': getattr(error, 'winerror', None), 'message': str(error)}
                    stream.write(('SCIENTIFIC launch-failed: ' + str(error) + '\n').encode(
                        'utf-8', errors='backslashreplace'))
                except KeyboardInterrupt as error:
                    launch_observation = error
                    row['execution']['state'] = 'cancelled'
                    if hasattr(error, 'termination'):
                        row['execution']['termination'] = error.termination
                    interrupted = True
            preparation = getattr(launch_observation, 'launchPreparation', None)
            if preparation is not None:
                row['launchPreparation'] = preparation
            row['runtime'] = runtime_evidence.capture_runtime(channel, row['execution'])
            row['seconds'] = time.monotonic() - started
            row['logSha256'] = hashlib.sha256(log.read_bytes()).hexdigest()
            publish(out, result)
            print(name, row['exitCode'], flush=True)
            if interrupted:
                raise KeyboardInterrupt
            if row['execution']['state'] != 'exited':
                break
    result['oracleUnchanged'] = hashes(source) == before
    result['complete'] = len(rows) == 3 and all(row['execution']['state'] == 'exited' for row in rows)
    if result['complete']:
        result['status'] = 'PASS' if result['oracleUnchanged'] and all(row['exitCode'] == 0 for row in rows) else 'FAIL'
    publish(out, result)
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--root', type=Path, default=ROOT)
    parser.add_argument('--output', type=Path, required=True)
    arguments = parser.parse_args()
    sys.exit(0 if run(arguments.root, arguments.output)['status'] == 'PASS' else 1)
