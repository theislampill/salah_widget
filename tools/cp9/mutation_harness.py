"""Isolated behavioral mutation witnesses with explicit baseline diagnostics.

This is test tooling, not evidence or ledger authority. Each mutation first
runs the same witness against untouched copied source. An unavailable baseline
cannot kill a mutation, and an import/fixture error is not an assertion kill.
"""
from pathlib import Path
import hashlib
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile


# Orchestration uses the current process owner even when the witness selects an
# older evaluator. Compile its source bytes; do not pick up a cached helper.
_PROCESS_PATH = Path(__file__).with_name('runtime_evidence.py')
_PROCESS_SOURCE = _PROCESS_PATH.read_bytes()
_PROCESS_SPEC = importlib.util.spec_from_file_location('r0028_mutation_process_owner', _PROCESS_PATH)
_PROCESS_OWNER = importlib.util.module_from_spec(_PROCESS_SPEC)
exec(compile(_PROCESS_SOURCE, str(_PROCESS_PATH), 'exec'), _PROCESS_OWNER.__dict__)


def _error(error):
    return {'type': type(error).__name__, 'message': str(error),
            **{name: getattr(error, name) for name in ('errno', 'winerror', 'filename', 'filename2')
               if getattr(error, name, None) is not None}}


def _witness_summary(runtime, execution, witness):
    """Admit only the one requested test's real assertion callbacks."""
    classified = _PROCESS_OWNER.classify_python(runtime, 'unittest-cases')
    issues = _PROCESS_OWNER.runtime_issues(runtime)
    records = [record for record in runtime['records']
               if record['runtime'] == 'python' and record['stream'] == runtime.get('rootStream')]
    starts = [record['data'] for record in records if record['event'] == 'unittest.test.start']
    runs = [record for record in records if record['event'] == 'unittest.run.start']
    outcomes = [record['data'] for record in records if record['event'] == 'unittest.outcome']
    root = starts[0] if len(starts) == 1 else {}
    identity_matches = (isinstance(root.get('testId'), str)
                        and root['testId'].endswith('.' + witness))
    outcomes_owned = bool(outcomes) and all(
        outcome.get('kind') == 'case' and (
            outcome.get('observation') == 'test'
            and outcome.get('occurrenceId') == root.get('occurrenceId')
            and outcome.get('testId') == root.get('testId')
            or outcome.get('observation') == 'subtest'
            and outcome.get('parentOccurrenceId') == root.get('occurrenceId')
            and outcome.get('parentTestId') == root.get('testId'))
        for outcome in outcomes)
    failures = sum(outcome.get('outcome') == 'failure' for outcome in outcomes)
    errors = sum(outcome.get('outcome') == 'error' for outcome in outcomes)
    complete = (runtime['complete'] and not issues and classified['complete']
                and len(runs) == 1 and len(starts) == 1 and identity_matches and outcomes_owned)
    ordinary_exit = execution['state'] == 'exited'
    summary = {'expectedWitness': witness, 'testId': root.get('testId'),
               'runtimeComplete': runtime['complete'], 'unittestComplete': classified['complete'],
               'complete': complete, 'identityMatches': identity_matches, 'outcomesOwned': outcomes_owned,
               'runs': len(runs), 'startedTests': len(starts), 'failureCallbacks': failures,
               'errorCallbacks': errors, 'runtimeIssues': issues, 'status': classified['status']}
    summary['healthy'] = (complete and ordinary_exit and execution['returnCode'] == 0
                          and classified['status'] == 'PASS'
                          and all(outcome.get('outcome') == 'success' for outcome in outcomes))
    summary['assertionFailure'] = (complete and ordinary_exit and execution['returnCode'] == 1
                                   and classified['status'] == 'FAIL' and failures > 0 and errors == 0)
    return summary, classified


def _run_witness(command, environment, log, cwd, timeout, *, witness, runtime_directory, test_file,
                 expected_source_sha256):
    result = {'state': 'not-started', 'returnCode': None, 'log': str(log),
              'command': command, 'healthy': False, 'assertionFailure': False}
    descriptor = None
    try:
        # Keep the bytes the child wrote, including startup/encoding failures.
        # Human output supplies diagnostics only, never assertion authority.
        with log.open('wb') as stream:
            try:
                source_hash = hashlib.sha256(test_file.read_bytes()).hexdigest()
                result['witnessSourceBeforeSha256'] = source_hash
                if source_hash != expected_source_sha256:
                    raise ValueError('witness source changed before launch')
                actual, observed_environment, descriptor = _PROCESS_OWNER.prepare_runtime(
                    command, runtime_directory, environment, bound_inputs={str(test_file): expected_source_sha256},
                    cwd=cwd)
                result['launchedCommand'] = actual
                child = _PROCESS_OWNER.run_process(actual, cwd=cwd, env=observed_environment, stdout=stream,
                                                   stderr=subprocess.STDOUT, timeout=timeout,
                                                   debug_stream=stream)
                result.update(state='exited', returnCode=child.returncode)
                result['launchPreparation'] = child.launchPreparation
            except (subprocess.TimeoutExpired, KeyboardInterrupt) as error:
                result.update(state='cancelled' if isinstance(error, KeyboardInterrupt) else 'timed-out',
                              error=_error(error), termination=getattr(error, 'termination', None))
                result['launchPreparation'] = getattr(error, 'launchPreparation', None)
            except (OSError, ValueError) as error:
                result.update(state='launch-failed', error=_error(error))
                result['launchPreparation'] = getattr(error, 'launchPreparation', None)
        if descriptor is not None:
            execution = {key: result[key] for key in ('state', 'returnCode')}
            runtime = _PROCESS_OWNER.capture_runtime(descriptor, execution)
            summary, classified = _witness_summary(runtime, execution, witness)
            try:
                observed_source = hashlib.sha256(test_file.read_bytes()).hexdigest()
            except OSError as error:
                observed_source = None
                summary['sourceError'] = _error(error)
            source_unchanged = observed_source == expected_source_sha256
            summary.update(sourcePath=str(test_file), expectedSourceSha256=expected_source_sha256,
                           observedSourceSha256=observed_source, sourceUnchanged=source_unchanged)
            for admission in ('complete', 'healthy', 'assertionFailure'):
                summary[admission] = summary[admission] and source_unchanged
            receipt = {'schema': 'salah-mutation-witness/1', 'execution': execution,
                       'summary': summary, 'runtime': runtime, 'unittest': classified,
                       'launchPreparation': result.get('launchPreparation')}
            payload = (json.dumps(receipt, indent=2) + '\n').encode('utf-8')
            evidence = runtime_directory / 'witness.json'
            evidence.write_bytes(payload)
            result.update(healthy=summary['healthy'], assertionFailure=summary['assertionFailure'],
                          typedWitness=dict(summary, path=str(evidence),
                                            sha256=hashlib.sha256(payload).hexdigest()))
        raw = log.read_bytes()
        result['logSha256'] = hashlib.sha256(raw).hexdigest()
        text = raw.decode('utf-8', errors='replace')
        if result['state'] != 'exited' or result['returnCode'] != 0:
            result.update(diagnosticTail=text[-8192:], diagnosticTruncated=len(text) > 8192)
    except OSError as error:
        result.update(state='evidence-failed', error=_error(error), healthy=False, assertionFailure=False)
    return result


def run_mutation(output, *, selected_runner, test_file, name, witness, target_name,
                 before, after, evidence_variable, timeout=60):
    """Run one untouched baseline and, only if healthy, its behavioral seed."""
    output = Path(output).resolve()
    selected_runner, test_file = Path(selected_runner).resolve(), Path(test_file).resolve()
    result = {'case': name, 'passed': False, 'status': 'setup-failed', 'witness': witness,
              'python': sys.version, 'platform': sys.platform, 'outputDirectory': str(output),
              'processOwnerSha256': hashlib.sha256(_PROCESS_SOURCE).hexdigest(),
              'baseline': {'state': 'not-run', 'returnCode': None},
              'mutant': {'state': 'not-run', 'returnCode': None, 'reason': 'baseline has not passed'}}
    try:
        output.mkdir(parents=True, exist_ok=False)
        witness_sha256 = hashlib.sha256(test_file.read_bytes()).hexdigest()
        result['witnessSha256'] = witness_sha256
        # G-17 keeps work under the original receipt. Reuse that containing
        # root for nested witnesses instead of appending receipt/seed/source
        # and another receipt/tmp chain at every evaluator level.
        inherited = _PROCESS_OWNER.inherited_temporary_root(output, os.environ)
        anchor = inherited[0] if inherited else output
        anchor.mkdir(parents=True, exist_ok=True)
        work = Path(tempfile.mkdtemp(prefix='m-', dir=anchor))
        copied = work / 'tools' / 'cp9'
        if copied.is_relative_to(selected_runner.parent):
            raise ValueError('mutation workspace lies inside its source tools directory')
        result.update(workDirectory=str(work), sourceDirectory=str(copied),
                      mutationPath=str(copied / target_name))
        result['pathLengths'] = {key: len(str(path)) for key, path in (
            ('outputDirectory', output), ('workDirectory', work),
            ('sourceDirectory', copied), ('runner', copied / selected_runner.name),
            ('mutationPath', copied / target_name))}
        shutil.copytree(selected_runner.parent, copied,
                        ignore=shutil.ignore_patterns('__pycache__', '*.pyc'))
        target = copied / target_name
        source = target.read_bytes()
        result['sourceSha256'] = hashlib.sha256(source).hexdigest()
        result['runnerSha256'] = hashlib.sha256((copied / selected_runner.name).read_bytes()).hexdigest()
        # Preserve checkout line endings and all unmutated source bytes.
        old, new = before.encode('utf-8'), after.encode('utf-8')
        if old not in source:
            old, new = old.replace(b'\n', b'\r\n'), new.replace(b'\n', b'\r\n')
        if source.count(old) != 1:
            result.update(status='anchor-mismatch', reason='mutation target is not unique')
            return result
        command = [sys.executable, '-B', str(test_file), witness, '-v']
        environment = dict(os.environ, R0028_RUNNER_UNDER_TEST=str(copied / selected_runner.name),
                           PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1')
        for phase, leaf in (('baseline', 'b'), ('mutant', 'm')):
            if phase == 'mutant':
                target.write_bytes(source.replace(old, new, 1))
                result['mutantSha256'] = hashlib.sha256(target.read_bytes()).hexdigest()
            fixtures = work / leaf
            environment[evidence_variable] = str(fixtures)
            outcome = _run_witness(command, environment, output / (phase + '.log'),
                                   test_file.parent.parent, timeout, witness=witness,
                                   runtime_directory=work / ('r' + leaf), test_file=test_file,
                                   expected_source_sha256=witness_sha256)
            outcome['fixturesDirectory'] = str(fixtures)
            outcome['fixturesPathLength'] = len(str(fixtures))
            result[phase] = outcome
            if phase == 'baseline' and not outcome['healthy']:
                result.update(status='baseline-failed',
                              reason='untouched baseline did not pass; mutation was not attempted')
                result['mutant']['reason'] = result['reason']
                return result
        mutant = result['mutant']
        result['passed'] = (mutant['state'] == 'exited' and mutant['returnCode'] == 1
                            and mutant['assertionFailure'])
        if result['passed']:
            result['status'] = 'killed'
        elif mutant['healthy']:
            result.update(status='survived', reason='healthy witness still passed with the mutation')
        else:
            result.update(status='mutant-error',
                          reason='mutant did not produce a completed behavioral assertion failure')
    except (OSError, ValueError, shutil.Error) as error:
        result.update(status='setup-failed', error=_error(error))
    return result
