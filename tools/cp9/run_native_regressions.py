#!/usr/bin/env python3
"""Run source contracts with separate setup, execution, output and verdict state.

No provider/platform/pixel claim. See docs/state-contracts/R0017.md for schema
and compatibility. Each invocation requires a new receipt directory.
"""
from pathlib import Path
import argparse
import hashlib
import importlib.util
import json
import math
import os
import platform
import re
import subprocess
import sys
import time
import uuid
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[2]
_RUNTIME_PATH = Path(__file__).resolve().with_name('runtime_evidence.py')
_RUNTIME_SPEC = importlib.util.spec_from_file_location('salah_runtime_evidence', _RUNTIME_PATH)
runtime_evidence = importlib.util.module_from_spec(_RUNTIME_SPEC)
exec(compile(_RUNTIME_PATH.read_bytes(), str(_RUNTIME_PATH), 'exec'), runtime_evidence.__dict__)
SCIENTIFIC_INVENTORY_INPUT = 'tools/cp9/scientific_inventory.py'
_scientific_inventory_module = None


def scientific_inventory_module():
    """Load the typed inventory authority only for opted-in scientific commands."""
    global _scientific_inventory_module
    if _scientific_inventory_module is None:
        path = Path(__file__).resolve().with_name('scientific_inventory.py')
        spec = importlib.util.spec_from_file_location('salah_scientific_inventory', path)
        module = importlib.util.module_from_spec(spec)
        exec(compile(path.read_bytes(), str(path), 'exec'), module.__dict__)
        _scientific_inventory_module = module
    return _scientific_inventory_module


ROW_INVENTORY_INPUT = 'tools/cp9/row_inventory.cjs'
ROW_INVENTORY_HELPER = ROOT / ROW_INVENTORY_INPUT
NAMED = [
    'r0001-date-sinks.cjs', 'r0007-countdown.cjs', 'r0008-timezone.cjs', 'r0009-date-selection.cjs',
    'r000f-intent.cjs', 'r000f-reset.cjs', 'r0010-preferences.cjs', 'r0011-storage.cjs',
    'r0012-clipboard.cjs', 'r0012-effects.cjs', 'r0017-cloud-visibility.cjs', 'r0017-contract.cjs',
    'r0017-transport.cjs', 'r0017-weather.cjs', 'r0018-appearance.cjs', 'r0018-timetable-contrast.cjs',
    'r0019-date-disclosure.cjs', 'r001a-radio.cjs', 'r001d-lifecycle.cjs', 'r001f-deadline.cjs',
    'r0020-clock.cjs', 'r0021-reveal.cjs', 'r0022-baseline-balance.cjs', 'r0022-lunar-consumers.cjs',
    'r0023-metadata.cjs', 'r0025-continuity.cjs', 'r0025-lifecycle.cjs',
]
# Compatibility mapping: entries are dispositions, never a selection filter.
HISTORICAL = {}
# R0028 slice 2: r0021-reveal runs directly; its three R17-STAR-01..03 cases execute and pass
# against the shipped entry, so the snapshot skip only hid executable evidence.
SNAPSHOT_ONLY = {'r0022-lunar-consumers.cjs'}
INSTRUMENT = ('native-runner-contract', (sys.executable, '-m', 'unittest', 'discover',
              '-s', 'tests', '-p', 'test_native_regression_runner.py', '-v'))
HISTORY_INPUTS = {
    'r002f-closure-gas': ('6f33b547fb6447434920f65ed0b6433d39ed12b2:real-sky/native-display-engine.mjs',),
    'r002f-closure-baseline-model': ('5b84647686c28a3ce557fba2c2e6a801d0c0cb73:src/native/index.html',),
    'r0018-timetable-contrast': ('ed5e7afbd2fcf7a59050817e2a561bcdbfa9043d:index.html',),
    'r0021-reveal': ('18ff14860ff41c084b1db5f396bb62aa9c22b1be:index.html',),
    'r0022-baseline-balance': tuple(sha + ':index.html' for sha in (
        'fd2972ba64225fe9d6848e92497e6d0ed20ea624', '8b83df029966c203a503ab217d121c48b8ee6e8a',
        '18ff14860ff41c084b1db5f396bb62aa9c22b1be', 'f71fef6ccf7e4efcb57b5a26688d2360461a3253')),
    'r0023-metadata': tuple('fd2972ba64225fe9d6848e92497e6d0ed20ea624:' + path
                          for path in ('index.html', 'config.js')),
}
SCHEMA = 'salah-native-regressions/2'
FIELDS = ('tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo')
SETUP_MARKER = 'SETUP_INCOMPLETE: '
# These names are retained obligations, not a green waiver. See the contract map
# for observed partial replacement coverage and the exact residual per case.
CASE_RESIDUALS = {
    'ordinary held star positions remain stable across a healthy render':
        ('r0021-reveal', 'R17-STAR-01', 'actual ordinary host publication with accepted catalogue geometry'),
    'first accepted target cannot retain the unresolved-coordinate projection':
        ('r0021-reveal', 'R17-STAR-02', 'unavailable-to-first-valid target through real catalogue publication'),
    'same-day explicit preview anchor correction reprojects accepted stars':
        ('r0021-reveal', 'R17-STAR-03', 'explicit host anchor seek and stale-completion rejection with real catalogue output'),
    'glints release wash with held star projection':
        ('r0022-lunar-consumers', 'R17-STAR-04', 'physical lunar background reaches stellar contrast without stale wash'),
    'ordinary render refreshes star appearance while held projection stays fixed':
        ('r0022-lunar-consumers', 'R17-STAR-05', 'ordinary host propagates physical lunar-light changes into current stellar appearance'),
    'R0003 join: obsolete acquisition cannot install/persist or clear successor attempt':
        ('native-test-glob', 'R0003', 'retained TODO: obsolete acquisition join is not implemented by this evaluator repair'),
    'R000D join: unresolving JSON and image bodies settle within accepted deadline':
        ('native-test-glob', 'R000D', 'retained TODO: body deadline join remains unexecuted'),
    'R0024 join: fresh current model eligibility remains positive while final live strong-particle permission is withheld':
        ('native-test-glob', 'R0024', 'retained TODO: model eligibility and particle-permission join remains unexecuted'),
    'native/browser qualification: fixture chip/data-fx, zero-axis consumer, layout/moon/motion pixel evidence':
        ('native-test-glob', 'R0017-native', 'retained TODO: browser/pixel observations require their own qualified native run'),
}

# R0028: registered population beyond NAMED and the exact expected-failure ledger.
# Both are repository data reviewed like source (docs/state-contracts/R0028.md). A root
# that carries this runner (the repository) must carry the population manifest; isolated
# fixture roots without either file keep the R0017 behaviour unchanged.
POPULATION_FILE = 'tests/regression-population.json'
LEDGER_FILE = 'tests/expected-failures.json'
POPULATION_SCHEMA = 'salah-regression-population/1'
LEDGER_SCHEMA = 'salah-expected-failures/1'
DECLARED = 'PASS_WITH_DECLARED_FAILURES'
CAUSE_CLASSES = ('harness-gap', 'stale-pin', 'stale-expectation-vs-accepted-contract',
                 'unadopted-contract', 'undetermined')
ENTRY_KINDS = ('case-fail', 'case-not-executed', 'command-incomplete')
ENTRY_FIELDS = ('id', 'status', 'kind', 'command', 'case', 'messagePrefix', 'firstRed', 'causeClass',
                'evidence', 'owner', 'disposition', 'trigger')
CONDITIONS = ('symlink-unavailable',)
EXTENDED_PROTOCOLS = ('case-lines', 'json-lines', 'json-cases', 'unittest-cases', 'scientific')
UNITTEST_TOTAL = re.compile(r'^Ran (\d+) tests? in [\d.]+s$', re.M)
CENSUS_PATTERNS = ('tests/*.cjs', 'tests/*.js', 'tests/*.mjs', 'tests/*.py', 'tests/**/*.test.cjs',
                   'tests/**/*.test.mjs', 'tests/**/*_test.py', 'tests/**/*.cjs', 'moon/tests/*.test.cjs',
                   'moon/tests/*.py', 'tools/**/test_*.py')


def digest(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def capture(command, root=None):
    """Bounded metadata read. No credential prompts, lazy fetch or mutation."""
    try:
        result = subprocess.run(command, cwd=root, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, timeout=10, check=False,
                                env=dict(os.environ, GIT_NO_LAZY_FETCH='1', GIT_TERMINAL_PROMPT='0'))
        if result.returncode == 0:
            return result.stdout.decode('utf-8').strip()
    except (OSError, UnicodeError, subprocess.TimeoutExpired):
        pass
    return None


def file_input(root, name):
    try:
        return {'path': name, 'available': True, 'sha256': digest(root / name)}
    except OSError as error:
        return {'path': name, 'available': False, 'reason': str(error)}


def source_identity(root, excluded=()):
    """Git tree plus actual modified/untracked bytes, or an unversioned snapshot.

    Unmaterialized unchanged paths retain Git identity; required command inputs
    are independently checked on disk. Output directories are not source.
    """
    head = capture(['git', 'rev-parse', '--verify', 'HEAD'], root)
    tree = capture(['git', 'rev-parse', '--verify', 'HEAD^{tree}'], root) if head else None
    if head:
        changed = capture(['git', 'diff', '--name-only', '-z', 'HEAD'], root)
        untracked = capture(['git', 'ls-files', '--others', '--exclude-standard', '-z'], root)
        if changed is None or untracked is None:
            return {'head': head, 'tree': tree, 'available': False,
                    'reason': 'working source census unavailable'}
        paths = sorted(set(filter(None, (changed + '\0' + untracked).split('\0'))))
    else:
        paths = sorted(str(path.relative_to(root)) for path in root.rglob('*') if path.is_file())
    excluded = tuple(Path(path).resolve() for path in excluded)
    paths = [name for name in paths
             if not any((root / name).resolve().is_relative_to(path) for path in excluded)]
    return {'head': head, 'tree': tree, 'available': True,
            'kind': 'git-tree-with-working-overlay' if head else 'unversioned-file-snapshot',
            'workingChanges': [file_input(root, name) for name in paths]}


def host_identity():
    return {'platform': platform.platform(), 'python': platform.python_version(),
            'pythonExecutable': sys.executable, 'node': capture(['node', '--version'])}


def history_input(root, locator):
    # Exact acquisition is a separate action. Current source is never a fallback.
    kind = capture(['git', 'cat-file', '-t', locator], root)
    blob = capture(['git', 'rev-parse', '--verify', locator], root) if kind == 'blob' else None
    return {'locator': locator, 'available': kind == 'blob' and blob is not None,
            'blob': blob, 'reason': None if blob else 'exact Git object/path unavailable'}


def build_plan(root, selected=None, out=None, manifest=None):
    glob = tuple(str(path.relative_to(root)) for path in sorted((root / 'tests').glob('*.test.cjs')))
    # The glob is one command whose population grows with the suite; its bound is declared in the
    # population manifest (nativeTestGlobTimeoutSeconds), not inherited from the 180 s default.
    glob_options = {}
    if manifest and 'nativeTestGlobTimeoutSeconds' in manifest:
        glob_options['timeout'] = manifest['nativeTestGlobTimeoutSeconds']
    specs = [('native-test-glob', ('node', '--test', '--test-reporter=tap',
              '--test-concurrency=1', *glob), glob, 'auto', None, glob_options)]
    overrides = (manifest or {}).get('protocols', {})
    for filename in NAMED:
        argv = ('node', '--test-reporter=tap', 'tests/' + filename)
        if filename in SNAPSHOT_ONLY:
            argv += ('--cp8-snapshot-only',)
        override = overrides.get(Path(filename).stem, {})
        inputs = ('tests/' + filename, 'index.html', 'config.js', *override.get('inputs', []))
        specs.append((Path(filename).stem, argv, inputs,
                      override.get('protocol', 'auto'), HISTORICAL.get(filename),
                      {key: override[key] for key in ('expectedCases',) if key in override}))
    if manifest:
        specs.extend(population_specs(manifest, out))
    if INSTRUMENT:
        instrument_inputs = ('tests/test_native_regression_runner.py', 'tools/cp9/run_native_regressions.py',
                             SCIENTIFIC_INVENTORY_INPUT, 'tools/cp9/mutation_child_evidence.py',
                             'tools/cp9/assertion_evidence.py')
        # The public CLI control runs this registered source guard. Bind its
        # declared dependencies without requiring it in synthetic manifests.
        date_inputs = next((spec[2] for spec in specs if spec[0] == 'r0009-date-mutations'), ())
        if date_inputs:
            instrument_inputs += (POPULATION_FILE, *date_inputs)
        specs.insert(0, (*INSTRUMENT, instrument_inputs, 'unittest', None))
    names = [spec[0] for spec in specs]
    if len(names) != len(set(names)):
        raise ValueError('duplicate command identity in selected population')
    if selected is not None:
        if not selected or len(selected) != len(set(selected)) or set(selected) - set(names):
            raise ValueError('selection must contain distinct known command names')
        specs = [spec for spec in specs if spec[0] in set(selected)]
    # Freeze selection before setup, execution or outcomes can influence it.
    return tuple(specs)


def output_result(format_name, status='INCOMPLETE', counts=None,
                  reason='unparsed or incomplete output', exclusions=()):
    return {'format': format_name, 'status': status, 'executionProven': status in ('PASS', 'FAIL'),
            'counts': counts or {}, 'reason': reason, 'exclusions': list(exclusions), 'complete': False}


def terminal_json(text):
    """Admit a complete final object. JSON offsets never own elapsed timing."""
    # Never salvage a nested success object from a truncated outer envelope,
    # including an indented envelope after a textual prefix.
    offsets = [m.end() - 1 for m in re.finditer(r'(?m)^[ \t]*\{', text)]
    if text.lstrip().startswith('{'):
        offsets = sorted(set([len(text) - len(text.lstrip()), *offsets]))
    def unique_object(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError('duplicate JSON property')
            result[key] = value
        return result

    def diagnostic(value):
        # These two existing callers print non-verdict metadata before their
        # terminal summary. Admit their exact shapes, never an earlier result.
        if set(value) == {'realElapsedMs', 'instrument'}:
            elapsed = value['realElapsedMs']
            return type(elapsed) in (int, float) and math.isfinite(elapsed) and elapsed >= 0 and isinstance(value['instrument'], str)
        return (set(value) == {'consumer', 'storedSource', 'storedOrigin', 'title', 'bytesUnchanged', 'native'}
                and type(value['bytesUnchanged']) is bool and value['native'] == 'NOT_RUN'
                and all(isinstance(value[key], str) for key in ('consumer', 'storedSource', 'storedOrigin', 'title')))

    decoder = json.JSONDecoder(object_pairs_hook=unique_object)
    consumed = 0
    for json_offset in offsets:
        if json_offset < consumed:
            continue
        try:
            value, consumed = decoder.raw_decode(text, json_offset)
        except (ValueError, TypeError, RecursionError):
            return None
        if not isinstance(value, dict):
            return None
        if not text[consumed:].strip():
            return value
        if not diagnostic(value) or text[consumed:].split('\n', 1)[0].strip():
            return None
    return None


def apply_outer_incompletion(result, payload):
    if payload is not None and payload.get('status') == 'INCOMPLETE':
        if result['status'] != 'FAIL':
            result.update(status='INCOMPLETE', executionProven=False)
        result.update(complete=False, reason='outer JSON result reports incomplete execution')
    return result


def parse_standard_output(text, protocol='auto'):
    exclusions = re.findall(r'^SKIP_(?:HISTORICAL|SUPERSEDED|EXPLICIT) .+$', text, re.M)
    exclusions += re.findall(r'^\s*(?:ok|not ok) .+ # (?:SKIP|TODO)\b.*$', text, re.M | re.I)

    tap = {field: list(re.finditer(r'^# ' + field + r' (\d+)$', text, re.M)) for field in FIELDS}
    if any(tap.values()):
        if any(len(values) != 1 for values in tap.values()):
            return output_result('tap', reason='missing/ambiguous TAP totals', exclusions=exclusions)
        counts = {field: int(values[0][1]) for field, values in tap.items()}
        plan = re.findall(r'^1\.\.(\d+)\s*$', text, re.M)
        cases = list(re.finditer(r'^( *)(ok|not ok) (\d+)\b[^\n]*', text, re.M))
        top = [int(case[3]) for case in cases if not case[1]]
        suites = re.findall(r'^# suites (\d+)$', text, re.M)
        suite_count = int(suites[0]) if len(suites) == 1 else 0
        leaves = []
        setup_failures = []
        observed_suites = 0
        for index, case in enumerate(cases):
            end = cases[index + 1].start() if index + 1 < len(cases) else len(text)
            diagnostic = text[case.end():end]
            if re.search(r'^' + case[1] + r"  type: ['\"]suite['\"]$", diagnostic, re.M):
                observed_suites += 1
            else:
                leaves.append(case)
                if case[2] == 'not ok' and re.search(r'^' + case[1] + r"  code: ['\"]SETUP_INCOMPLETE['\"]$", diagnostic, re.M):
                    error = re.search(r'^' + case[1] + r'  error: (.+)$', diagnostic, re.M)
                    setup_failures.append(case[0] + ': ' + (error[1] if error else SETUP_MARKER + 'adapter setup failed'))
        directives = [re.search(r' # (TODO|SKIP)\b', case[0], re.I) for case in leaves]
        ordinary = [case for case, directive in zip(leaves, directives) if not directive]
        observed = {field: sum(bool(directive and directive[1].lower() == field)
                               for directive in directives) for field in ('skip', 'todo')}
        if (len(plan) != 1 or not top or top != list(range(1, int(plan[0]) + 1))
                or len(suites) > 1 or observed_suites != suite_count
                or len(leaves) != counts['tests'] or counts['tests'] < 1
                or sum(counts[field] for field in FIELDS[1:]) != counts['tests']
                or observed['skip'] != counts['skipped'] or observed['todo'] != counts['todo']
                or sum(case[2] == 'ok' for case in ordinary) != counts['pass']
                or sum(case[2] == 'not ok' for case in ordinary) != counts['fail'] + counts['cancelled']):
            return output_result('tap', counts=counts, reason='TAP population/completion mismatch',
                                 exclusions=exclusions)
        status = 'FAIL' if counts['fail'] > len(setup_failures) else 'INCOMPLETE' if setup_failures or counts['cancelled'] or not counts['pass'] else 'PASS'
        result = output_result('tap', status, counts, 'complete TAP terminal', exclusions)
        result['complete'] = True
        if setup_failures:
            result['setupFailure'] = '; '.join(setup_failures)
        # Inspect the wrapper's terminal after the TAP totals, outside TAP diagnostics.
        after_totals = max(values[0].end() for values in tap.values())
        return reconcile_tap_terminal(text, text[after_totals:], result)

    return classify_json_output(text, terminal_json(text), exclusions)


def reconcile_tap_terminal(text, suffix, result):
    payload = terminal_json(suffix)
    assertions = [(match[2], 'pass' if match[1] == 'PASS' else 'fail', (match[3] or '').strip())
                  for match in re.finditer(r'^(PASS|FAIL)[ \t]+(.+?)(?: :: (.*))?$', suffix, re.M)]
    fields = {'status', 'results', 'pass', 'passed', 'fail', 'failed', 'cases',
              'terminal', 'declared', 'executed', 'missing'}
    verdict_bearing = payload is not None and not fields.isdisjoint(payload)
    invalid_json = payload is None and re.search(r'(?m)^[ \t]*\{', suffix)
    if not verdict_bearing and not assertions and not invalid_json:
        return result  # No outer verdict or assertion population.
    inner_cases = extract_cases(text[:len(text) - len(suffix)], result, exact_tap_names=True)
    inner = [(case['name'], case['state'], case['message']) for case in inner_cases]
    outer_population = []
    if not verdict_bearing:
        if assertions:
            reason = 'outer assertion lines lack a verdict-bearing JSON terminal after TAP'
        else:
            reason = 'invalid outer JSON after TAP'
    else:
        outer = classify_json_output(suffix, payload, ())
        if not outer['complete'] or outer.get('setupFailure'):
            reason = outer['reason']
        else:
            outer_population = [(case['name'], case['state'], case['message'])
                                for case in extract_cases(suffix, outer)]
            outer_states = {(name, state) for name, state, _ in outer_population}
            outer_records = set(outer_population)
            if (len({name for name, _, _ in assertions}) != len(assertions)
                    or any((name, state) not in outer_states or (message and (name, state, message) not in outer_records)
                           for name, state, message in assertions)):
                reason = 'outer assertion lines disagree with the JSON result population after TAP'
            elif (result['status'] == outer['status'] == payload.get('status', outer['status'])
                    and sorted(inner) == sorted(outer_population)):
                return result
            else:
                reason = 'outer JSON and inner TAP disagree'
    inner_failures = {(name, message) for name, state, message in inner if state == 'fail'}
    inner_failed_names = {name for name, _ in inner_failures}
    extra_failures = {(name, message) for name, state, message in assertions + outer_population
                      if state == 'fail' and (name, message) not in inner_failures
                      and (message or name not in inner_failed_names)}
    if extra_failures:
        result.update(status='FAIL', executionProven=True)
    elif result['status'] != 'FAIL':
        result.update(status='INCOMPLETE', executionProven=False)
    return dict(result, complete=False, reason=reason, wrapperReconciled=False,
                outerUnexpectedFailures=[{'case': name, 'message': message[:300], 'entryMismatch': []}
                                         for name, message in sorted(extra_failures)])


def classify_json_output(text, payload, exclusions):
    pass_lines = re.findall(r'^PASS\s+(.+)$', text, re.M)
    fail_lines = re.findall(r'^FAIL\s+(.+)$', text, re.M)
    if payload is None:
        return output_result('unparsed', counts={'passLines': len(pass_lines),
                             'failLines': len(fail_lines), 'unparsedOutput': True}, exclusions=exclusions)
    if payload.get('status') not in (None, 'PASS', 'FAIL', 'INCOMPLETE'):
        return output_result('json', reason='unknown outer result status', exclusions=exclusions)
    if any(first in payload and second in payload and payload[first] != payload[second]
           for first, second in (('pass', 'passed'), ('fail', 'failed'))):
        return output_result('json', reason='conflicting summary aliases', exclusions=exclusions)
    if isinstance(payload.get('results'), list):
        items = payload['results']
        if not items or any(not isinstance(item, dict) for item in items):
            return output_result('json-results', reason='empty/invalid case population', exclusions=exclusions)
        names = [item.get('name') for item in items]
        states = [item.get('status', item.get('result')) for item in items]
        if (any(not isinstance(name, str) or not name for name in names) or len(set(names)) != len(names)
                or any(state not in ('PASS', 'FAIL', 'INCOMPLETE') for state in states)
                or any('status' in item and 'result' in item and item['status'] != item['result'] for item in items)):
            return output_result('json-results', reason='invalid/duplicate case identities or states',
                                 exclusions=exclusions)
        supplied_counts = {'pass': states.count('PASS'), 'passed': states.count('PASS'),
                           'fail': states.count('FAIL'), 'failed': states.count('FAIL'), 'cases': len(states)}
        if any(field in payload and (type(payload[field]) is not int or payload[field] != expected)
               for field, expected in supplied_counts.items()):
            return output_result('json-results', reason='supplied counts contradict named case population',
                                 exclusions=exclusions)
        setup_failures = [item for item, state in zip(items, states)
                          if state != 'PASS' and SETUP_MARKER in str(item.get('error', ''))]
        failures = states.count('FAIL') - sum(item.get('status', item.get('result')) == 'FAIL'
                                              for item in setup_failures)
        counts = {'passCases': states.count('PASS'), 'failCases': states.count('FAIL')}
        status = 'FAIL' if failures or fail_lines else 'INCOMPLETE' if setup_failures or 'INCOMPLETE' in states else 'PASS'
        reason = ('named result array contains incomplete observations' if 'INCOMPLETE' in states
                  else 'complete named result array')
        result = output_result('json-results', status, counts, reason, exclusions)
        result['complete'] = 'INCOMPLETE' not in states
        if setup_failures:
            result['setupFailure'] = '; '.join(str(item['error']) for item in setup_failures)
    else:
        passed, failed = payload.get('pass', payload.get('passed')), payload.get('fail', payload.get('failed'))
        integer = lambda value: type(value) is int and value >= 0
        if not integer(passed) or not integer(failed) or passed + failed == 0:
            return output_result('json-summary', reason='no completed assertion population', exclusions=exclusions)
        if (passed != len(pass_lines) or failed != len(fail_lines)
                or len(set(pass_lines + fail_lines)) != passed + failed):
            return output_result('json-summary', reason='case lines disagree with terminal counts', exclusions=exclusions)
        if 'cases' in payload and (not integer(payload['cases']) or payload['cases'] != passed + failed):
            return output_result('json-summary', reason='declared case count mismatch', exclusions=exclusions)
        counts = {'passLines': passed, 'failLines': failed}
        setup_lines = [line for line in fail_lines if SETUP_MARKER in line]
        status = 'FAIL' if failed > len(setup_lines) else 'INCOMPLETE' if setup_lines else 'PASS'
        result = output_result('json-summary', status, counts, 'complete case lines and matching JSON terminal', exclusions)
        result['complete'] = True
        if setup_lines:
            result['setupFailure'] = '; '.join(setup_lines)
    result = apply_outer_incompletion(result, payload)
    if result.get('complete') is False:
        return result
    if any(field in payload for field in ('terminal', 'declared', 'executed', 'missing')):
        total = sum(result['counts'].values())
        if (payload.get('terminal') is not True or type(payload.get('declared')) is not int
                or payload['declared'] != total or type(payload.get('executed')) is not int or payload['executed'] != total
                or type(payload.get('missing')) is not int or payload['missing'] != 0):
            return output_result(result['format'], counts=result['counts'],
                                 reason='declared execution is incomplete/inconsistent', exclusions=exclusions)
    if payload.get('status') == 'FAIL':
        result.update(status='FAIL', executionProven=True)
    return result


def check_setup(root, spec):
    name, _, inputs, _, _ = spec[:5]
    files = [file_input(root, path) for path in inputs]
    history = [history_input(root, locator) for locator in HISTORY_INPUTS.get(name, ())]
    ready = bool(inputs) and all(row['available'] for row in files + history)
    reason = None if ready else 'required source/test or exact historical input unavailable'
    if len(spec) > 5 and scope_requested(spec[5]):
        helper = next((row for row in files if row['path'] == ROW_INVENTORY_INPUT), None)
        if helper is None:
            reason = 'row inventory parser must be declared as a bound input'
        elif helper['available']:
            try:
                if helper['sha256'] != digest(ROW_INVENTORY_HELPER):
                    reason = 'bound row inventory parser does not match the runner-side parser'
            except OSError:
                reason = 'runner-side row inventory parser unavailable'
    if spec[3] == 'scientific':
        options = spec[5] if len(spec) > 5 else {}
        inventory = options.get('scientificInventory')
        bound = next((row for row in files if row['path'] == inventory), None)
        helper = next((row for row in files if row['path'] == SCIENTIFIC_INVENTORY_INPUT), None)
        if not isinstance(inventory, str) or bound is None or helper is None:
            reason = 'scientific inventory and typed inventory helper must be declared as bound inputs'
        elif bound['available'] and helper['available']:
            try:
                module = scientific_inventory_module()
                if helper['sha256'] != digest(Path(__file__).resolve().with_name('scientific_inventory.py')):
                    reason = 'bound scientific inventory helper does not match the runner-side helper'
                problems = module.validate_inventory(strict_json(root / inventory))
                if problems:
                    reason = '; '.join(problems)
            except (OSError, ValueError, UnicodeError) as error:
                reason = 'scientific inventory unavailable or invalid: ' + str(error)
    return {'status': 'READY' if reason is None else 'INCOMPLETE', 'files': files,
            'history': history, 'reason': reason}


def case_dispositions(command, exclusions):
    records = []
    for line in exclusions:
        if line.lstrip().startswith(('ok ', 'not ok ')):
            name = re.sub(r'^\s*(?:not )?ok \d+\s*-?\s*', '', line).split(' # ', 1)[0]
        else:
            name = line.split(' ', 1)[1].split(' — ', 1)[0]
        known = CASE_RESIDUALS.get(name)
        scoped = known and known[0] == command
        records.append({'name': name, 'scope': command, 'status': 'INCOMPLETE',
                        'reason': 'retained unexecuted observation' if scoped else 'unregistered exclusion',
                        'residual': known[2] if scoped else 'required observation has no admitted replacement evidence',
                        'reference': 'docs/state-contracts/R0017.md#' + known[1].lower() if scoped else None,
                        'reported': line})
    return records


def strict_json_text(text):
    def unique(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError('duplicate JSON property ' + key)
            result[key] = value
        return result
    return json.loads(text, object_pairs_hook=unique)


def strict_json(path):
    return strict_json_text(Path(path).read_text(encoding='utf-8'))


def load_population(root):
    """Return (manifest or None, setup errors). Never selects by outcome."""
    path = root / POPULATION_FILE
    if not path.exists():
        required = (root / 'tools/cp9/run_native_regressions.py').exists()
        return None, ['population manifest missing: ' + POPULATION_FILE] if required else []
    try:
        manifest = strict_json(path)
    except (OSError, ValueError) as error:
        return None, ['population manifest unreadable: ' + str(error)]
    errors = []
    if manifest.get('schema') != POPULATION_SCHEMA:
        errors.append('population schema must be ' + POPULATION_SCHEMA)
    seen = set()
    for entry in manifest.get('commands', []):
        name = entry.get('name')
        if not isinstance(name, str) or not name or name in seen:
            errors.append('population command name missing or duplicated: ' + repr(name))
        seen.add(name)
        if (not isinstance(entry.get('argv'), list) or not entry['argv']
                or not all(isinstance(arg, str) and arg for arg in entry['argv'])):
            errors.append(str(name) + ': argv must be a nonempty string list')
        protocol = entry.get('protocol')
        if protocol not in ('auto', 'unittest') + EXTENDED_PROTOCOLS:
            errors.append(str(name) + ': unknown terminal protocol ' + repr(protocol))
        if protocol == 'case-lines' and (type(entry.get('expectedCases')) is not int or entry['expectedCases'] < 1):
            errors.append(str(name) + ': case-lines requires a positive declared expectedCases')
        if not isinstance(entry.get('covers', []), list) or not isinstance(entry.get('inputs', []), list):
            errors.append(str(name) + ': covers/inputs must be lists')
        if protocol == 'scientific':
            inventory = entry.get('scientificInventory')
            if (not isinstance(inventory, str) or not re.fullmatch(r'tests/[\w.-]+\.json', inventory)
                    or inventory not in entry.get('inputs', [])
                    or SCIENTIFIC_INVENTORY_INPUT not in entry.get('inputs', [])):
                errors.append(str(name) + ': scientific requires a bound scientificInventory and typed inventory helper')
    for key in ('modules', 'exclusions'):
        for entry in manifest.get(key, []):
            if not isinstance(entry.get('path'), str) or not entry.get('reason') or (key == 'exclusions' and not entry.get('owner')):
                errors.append(key + ' entry needs path, reason' + (' and owner' if key == 'exclusions' else '') + ': ' + repr(entry))
    for name, override in manifest.get('protocols', {}).items():
        if name.replace('.cjs', '') + '.cjs' not in NAMED or override.get('protocol') not in ('auto',) + EXTENDED_PROTOCOLS:
            errors.append('protocol override must name a NAMED command and a known protocol: ' + name)
        if override.get('protocol') == 'case-lines' and (type(override.get('expectedCases')) is not int or override['expectedCases'] < 1):
            errors.append(name + ': case-lines requires a positive declared expectedCases')
        if (not isinstance(override.get('inputs', []), list)
                or any(not isinstance(path, str) or not path for path in override.get('inputs', []))):
            errors.append(name + ': protocol override inputs must be a list of nonempty paths')
    return manifest, errors


def resolve(arg, out):
    replacements = {'{python}': sys.executable, '{receipt}': str(out) if out else '{receipt}'}
    for key, value in replacements.items():
        arg = arg.replace(key, value)
    return arg


def resolve_temporary_arguments(argv, environment):
    """Bind launch-only placeholders to the already allocated workspace."""
    actual = []
    for argument in argv:
        if '{temporary}' in argument:
            temporary = environment.get('TMP')
            if not temporary or not Path(temporary).is_absolute():
                raise ValueError('temporary command placeholder requires an allocated absolute TMP')
            argument = argument.replace('{temporary}', temporary)
        # Only the runner's reserved names are placeholders. Other braces may
        # be literal arguments, including JavaScript object expressions.
        unknown = re.findall(r'\{(?:temporary(?::[^{}]*)?|python|receipt)\}', argument)
        if unknown:
            raise ValueError('unbound command placeholder: ' + ', '.join(unknown))
        actual.append(argument)
    return actual


def population_specs(manifest, out):
    specs = []
    for entry in manifest.get('commands', []):
        options = {key: entry[key] for key in ('env', 'timeout', 'expectedCases', 'resultsDir',
                                             'rowInventory', 'outOfPopulationCases', 'scientificInventory') if key in entry}
        if 'resultsDir' in options:
            options['resultsDir'] = resolve(options['resultsDir'], out)
        argv = tuple(resolve(arg, out) for arg in entry['argv'])
        specs.append((entry['name'], argv, tuple(entry.get('inputs', [])), entry['protocol'], None, options))
    return specs


def census(root, plan, manifest):
    """Every instrument-shaped file is selected, a declared module, or a registered exclusion."""
    covered = set()
    for command in plan:
        covered.update(arg.replace('\\', '/') for arg in command[1] if not str(arg).startswith('-'))
        covered.update(command[2])
    for entry in manifest.get('commands', []):
        covered.update(entry.get('covers', []))
    declared = {entry['path'] for key in ('modules', 'exclusions') for entry in manifest.get(key, [])}
    found = sorted({path.relative_to(root).as_posix() for pattern in CENSUS_PATTERNS
                    for path in root.glob(pattern) if path.is_file()})
    errors = ['unregistered instrument (neither selected, module nor exclusion): ' + path
              for path in found if path not in covered and path not in declared]
    errors += ['registered module/exclusion path does not exist: ' + path
               for path in sorted(declared) if not (root / path).is_file()]
    errors += ['path is both selected and declared module/exclusion: ' + path
               for path in sorted(declared & covered)]
    # The glob command is derived from disk; the manifest pins its expected members so a
    # deleted (or silently added) glob file is a setup error, not a smaller green population.
    expected = manifest.get('nativeTestGlob')
    glob = sorted(path.relative_to(root).as_posix() for path in (root / 'tests').glob('*.test.cjs'))
    if not isinstance(expected, list):
        errors.append('population manifest must list nativeTestGlob members')
    else:
        errors += ['registered glob member missing: ' + path for path in sorted(set(expected) - set(glob))]
        errors += ['glob member not registered in nativeTestGlob: ' + path for path in sorted(set(glob) - set(expected))]
    bound = manifest.get('nativeTestGlobTimeoutSeconds')
    if 'nativeTestGlobTimeoutSeconds' in manifest and (
            type(bound) not in (int, float) or not math.isfinite(bound) or bound <= 0):
        errors.append('nativeTestGlobTimeoutSeconds must be a finite positive number of seconds')
    return errors


def load_ledger(root, known, excluded):
    """Exact per-case expected-failure entries. Malformed input is a setup error, never a pass."""
    path = root / LEDGER_FILE
    if not path.exists():
        return [], [], []
    try:
        ledger = strict_json(path)
    except (OSError, ValueError) as error:
        return [], [], ['ledger unreadable: ' + str(error)]
    errors, active, retired, ids, keys = [], [], [], set(), set()
    if ledger.get('schema') != LEDGER_SCHEMA:
        errors.append('ledger schema must be ' + LEDGER_SCHEMA)
    for entry in ledger.get('entries', []):
        label = repr(entry.get('id'))
        missing = [field for field in ENTRY_FIELDS if field not in entry or (field != 'case' and not entry[field])]
        if missing:
            errors.append(label + ': missing field(s) ' + ', '.join(missing))
            continue
        if set(entry) - set(ENTRY_FIELDS) - {'condition', 'notes', 'discriminator', 'retiredBy'}:
            errors.append(label + ': unknown field(s) ' + ', '.join(sorted(set(entry) - set(ENTRY_FIELDS))))
        if entry['id'] in ids:
            errors.append(label + ': duplicate id')
        ids.add(entry['id'])
        if entry['status'] not in ('active', 'retired') or entry['kind'] not in ENTRY_KINDS:
            errors.append(label + ': status must be active|retired and kind one of ' + '|'.join(ENTRY_KINDS))
        if entry['causeClass'] not in CAUSE_CLASSES:
            errors.append(label + ': unknown causeClass ' + repr(entry['causeClass']))
        if not re.fullmatch(r'R[0-9A-Z]{4}|pending-owner-decision', str(entry['owner'])):
            errors.append(label + ': owner must be Rxxxx or pending-owner-decision')
        if entry['causeClass'] == 'undetermined' and not entry.get('discriminator'):
            errors.append(label + ': undetermined entry needs a named discriminator')
        if entry.get('condition') is not None and entry['condition'] not in CONDITIONS:
            errors.append(label + ': unknown condition ' + repr(entry['condition']))
        case, prefix = entry['case'], entry['messagePrefix']
        if entry['kind'] == 'command-incomplete':
            if case is not None:
                errors.append(label + ': command-incomplete entries name no case')
        elif not isinstance(case, str) or not case:
            errors.append(label + ': exact case name required')
        for value in (case, prefix):
            if isinstance(value, str) and '*' in value:
                errors.append(label + ': wildcards are not exact identities')
        if isinstance(prefix, str) and prefix != prefix.strip():
            errors.append(label + ': message prefix must match the extracted first error line')
        if not isinstance(prefix, str) or not prefix:
            errors.append(label + ': exact first-failure message prefix required')
        if entry['status'] == 'retired':
            retired.append(entry)
            continue
        key = (entry['command'], case, entry.get('condition'))
        if key in keys:
            errors.append(label + ': duplicate active entry for one command/case')
        keys.add(key)
        if entry['command'] in excluded:
            errors.append(label + ': command is a registered exclusion, not an executed instrument')
        elif entry['command'] not in known:
            errors.append(label + ': command is outside the registered population')
        active.append(entry)
    return active, retired, errors


def probe_capabilities(directory):
    """Host facts a conditional entry may depend on; probed, never assumed."""
    link, target = directory / 'symlink-probe', directory / 'symlink-target'
    with target.open('x', encoding='utf-8') as stream:
        stream.write('probe')
    for_cleanup = {target: target.lstat()}
    try:
        link.symlink_to(target.name)
        for_cleanup[link] = link.lstat()
        available = True
    except OSError:
        available = False
    finally:
        for path, original in for_cleanup.items():
            try:
                current = path.lstat()
                if (current.st_dev, current.st_ino, current.st_mode) == (
                    original.st_dev, original.st_ino, original.st_mode
                ):
                    path.unlink()
            except OSError:
                pass
    return {'symlink-unavailable': not available}


def first_line(text):
    return next((line.strip() for line in str(text or '').splitlines() if line.strip()), '')


def extended_result(format_name, cases, complete, reason, exclusions=()):
    counts = {'passCases': sum(case['state'] == 'pass' for case in cases),
              'failCases': sum(case['state'] == 'fail' for case in cases),
              'notExecutedCases': sum(case['state'] == 'not-executed' for case in cases)}
    status = 'FAIL' if counts['failCases'] else 'INCOMPLETE' if not complete or counts['notExecutedCases'] else 'PASS'
    result = output_result(format_name, status, counts, reason, exclusions)
    result['complete'] = bool(complete)
    result['cases'] = cases
    return result


def scientific_javascript_outcomes(members):
    """Keep typed failures separate from inventory identities and ledger labels.

    Official reporter outcomes arrive after their children. Only a suite's proven
    child-failure rollup is derived; a cleanup hook remains its own obligation.
    The exact leaf title remains the existing ledger display name.
    """
    cases, suites = [], []
    for index, member in enumerate(members):
        if member.get('unboundFailure'):
            # A missing start or damaged ancestry denies inventory identity, not
            # the independently recorded failure. Never invent a title path or
            # let an ordinary case declaration discharge this obligation.
            name = member.get('name')
            if not isinstance(name, str):
                name = '<unbound Node failure ' + member['eventKey'] + '>'
            cases.append({'name': name, 'state': 'fail', 'message': first_line(member['message']),
                          'kind': 'unbound-failure', 'source': 'node-test-events',
                          'failureType': member.get('failureType'), 'failureCode': member.get('errorCode'),
                          'identity': None, 'eventKey': member['eventKey']})
            continue
        failure = member['outcome'] == 'fail'
        failure_type = member['failureType']
        suite = member['type'] == 'suite'
        children = []
        previous = index - 1
        while (previous >= 0 and not members[previous].get('unboundFailure')
               and members[previous]['nesting'] > member['nesting']):
            children.append(members[previous])
            previous -= 1
        derived = (suite and failure_type == 'subtestsFailed'
                   and any(child['outcome'] == 'fail' for child in children))
        name = member['identity']['path'][-1]
        if suite:
            suites.append({'name': name, 'state': 'fail' if failure else 'pass',
                           'failureType': failure_type, 'derivedFromChildren': derived,
                           'identity': member['identity']})
            if not failure or derived:
                continue
        kind = 'case'
        if failure_type in ('uncaughtException', 'unhandledRejection'):
            kind = 'process'
        elif suite or failure_type == 'hookFailed':
            kind = 'hook'
        elif failure and failure_type != 'testCodeFailure':
            kind = 'tap-failure'
        state = 'fail' if failure else 'pass'
        if kind == 'case' and member['status'] in ('skip', 'todo'):
            state = 'not-executed'
        elif failure_type in ('cancelledByParent', 'testTimeoutFailure', 'testAborted'):
            state = 'cancelled'
        message = first_line(member['message'])
        if kind not in ('hook', 'process') and failure and (
                member.get('errorCode') == 'SETUP_INCOMPLETE' or SETUP_MARKER in message):
            state = 'incomplete'
        cases.append({'name': name, 'state': state, 'message': message, 'kind': kind,
                      'failureType': failure_type, 'source': 'node-test-events',
                      'failureCode': member.get('errorCode'),
                      'identity': member['identity'], 'eventKey': member['eventKey']})
    tests = [member for member in members if not member.get('unboundFailure') and member['type'] == 'test']
    cancelled = {'cancelledByParent', 'testTimeoutFailure', 'testAborted'}
    counts = {'tests': len(tests),
              'pass': sum(member['status'] == 'run' and member['outcome'] == 'pass' for member in tests),
              'fail': sum(member['status'] == 'run' and member['outcome'] == 'fail'
                          and member['failureType'] not in cancelled for member in tests),
              'cancelled': sum(member['status'] == 'run' and member['failureType'] in cancelled for member in tests),
              'skipped': sum(member['status'] == 'skip' for member in tests),
              'todo': sum(member['status'] == 'todo' for member in tests)}
    return cases, suites, counts


def classify_unittest_output(text, protocol, runtime=None):
    """Unittest authority comes only from its launched result callbacks."""
    if runtime is None:
        output = extended_result(protocol, [], False, 'typed unittest runtime evidence is required')
    else:
        output = runtime_evidence.classify_python(runtime, protocol)
    # Even reporter-looking diagnostics are not lifecycle records.
    return conserve_output('', output)


def unittest_evidence(text):
    return classify_unittest_output(text, 'unittest')


def unittest_cases(text):
    output = classify_unittest_output(text, 'unittest-cases')
    return output['cases'], output['complete']


def parse_extended_output(text, protocol, options):
    exclusions = re.findall(r'^SKIP_(?:HISTORICAL|SUPERSEDED|EXPLICIT) .+$', text, re.M)
    if protocol == 'case-lines':
        cases = []
        for match in re.finditer(r'^(PASS|DETECTED|FAIL)(?::\s*|\s+)(.+?)(?: :: (.*))?$', text, re.M):
            cases.append({'name': match[2], 'state': 'fail' if match[1] == 'FAIL' else 'pass',
                          'message': (match[3] or '').strip()})
        for line in exclusions:
            name, _, why = line.split(' ', 1)[1].partition(' — ')
            cases.append({'name': name.strip(), 'state': 'not-executed', 'message': why.strip()})
        names = [case['name'] for case in cases]
        complete = len(names) == len(set(names)) and len(names) == options.get('expectedCases')
        return extended_result('case-lines', cases, complete,
                               'complete declared case lines' if complete else 'case lines do not match the declared population')
    if protocol == 'json-lines':
        cases, summaries, issues, claims = [], [], [], []
        # JSON strings may contain U+0085/U+2028/U+2029 literally. The wire
        # delimiter is LF, not Python's broader notion of a display line.
        for line in text.split('\n'):
            try:
                value = strict_json_text(line)
            except ValueError:
                if line.lstrip().startswith(('{', '[', '"')):
                    issues.append('invalid or duplicate-key JSON line')
                continue
            if not isinstance(value, dict):
                issues.append('JSON line is not an object')
                continue
            role = value.get('role')
            has_summary = 'summary' in value
            has_case = 'name' in value or 'error' in value or role == 'case'
            diagnostic = role == 'diagnostic'
            named = (isinstance(value.get('name'), str) and value['name']
                     and value.get('status') in ('PASS', 'FAIL', 'INCOMPLETE'))
            # Conserve named observations even when a record mixes incompatible
            # roles. A summary must never win precedence over its failed sibling.
            if named:
                if summaries:
                    issues.append('case record follows JSON terminal summary')
                cases.append({'name': value['name'],
                              'state': {'PASS': 'pass', 'FAIL': 'fail', 'INCOMPLETE': 'incomplete'}[value['status']],
                              'message': first_line(value.get('error'))})
            roles = int(has_summary) + int(has_case) + int(diagnostic)
            if roles != 1 or role not in (None, 'case', 'summary', 'diagnostic'):
                issues.append('JSON record does not have exactly one role')
            elif has_summary:
                if not isinstance(value['summary'], dict) or role not in (None, 'summary'):
                    issues.append('invalid JSON summary record')
                else:
                    summaries.append(value['summary'])
                    claims += [{'source': 'json-lines', 'status': status}
                               for status in (value.get('status'), value['summary'].get('status')) if status is not None]
            elif has_case:
                if not named or role not in (None, 'case'):
                    issues.append('invalid JSON case record')
            elif not isinstance(value.get('message'), str) or 'status' in value:
                issues.append('invalid JSON diagnostic record')
        names = [case['name'] for case in cases]
        summary = summaries[0] if len(summaries) == 1 else {}
        observed = {'cases': len(cases), 'passed': sum(case['state'] == 'pass' for case in cases),
                    'failed': sum(case['state'] == 'fail' for case in cases)}
        counts_match = all(type(summary.get(key)) is int and summary[key] == count
                           for key, count in observed.items())
        complete = (not issues and bool(cases) and len(summaries) == 1
                    and len(names) == len(set(names)) and counts_match
                    and all(case['state'] != 'incomplete' for case in cases))
        return dict(extended_result('json-lines', cases, complete,
                                    'complete JSON case lines and summary' if complete else '; '.join(issues) or 'JSON case lines disagree with summary'), claims=claims)
    if protocol == 'json-cases':
        try:
            value = strict_json_text(text)
            if not isinstance(value, dict) or not isinstance(value.get('cases'), list):
                raise ValueError('case object/list required')
            cases, invalid = [], False
            for item in value['cases']:
                if (not isinstance(item, dict) or not isinstance(item.get('case'), str) or not item['case']
                        or type(item.get('passed')) is not bool):
                    invalid = True
                    continue
                cases.append({'name': item['case'], 'state': 'pass' if item['passed'] else 'fail',
                              'message': first_line(item.get('error'))})
            complete = (not invalid and bool(cases) and type(value.get('allPassed')) is bool
                        and value['allPassed'] == all(case['state'] == 'pass' for case in cases)
                        and len({case['name'] for case in cases}) == len(cases))
        except (ValueError, KeyError, TypeError):
            return extended_result('json-cases', [], False, 'JSON case object not proved')
        result = extended_result('json-cases', cases, complete,
                                 'complete JSON case object' if complete else 'JSON case object inconsistent')
        if value.get('status') == 'FAIL':
            result['status'] = 'FAIL'
        elif value.get('status') not in (None, 'PASS'):
            result.update(complete=False, reason='outer JSON result reports incomplete or unknown state')
        return result
    if protocol == 'scientific':
        directory = Path(options['resultsDir'])
        try:
            receipt_bytes = (directory / 'results.json').read_bytes()
            receipt = strict_json_text(receipt_bytes.decode('utf-8'))
        except (OSError, ValueError):
            return extended_result('scientific', [], False, 'scientific receipt unavailable')
        if not isinstance(receipt, dict) or not isinstance(receipt.get('commands'), list):
            return extended_result('scientific', [], False, 'invalid scientific receipt commands list')
        names = ['viewer-build', 'scientific-js', 'scientific-python']
        rows = receipt['commands']
        cases, issues, child_issues, runtime_children = [], [], [], []
        channels, suite_outcomes = {}, []
        bound_files = [{'path': str(directory / 'results.json'), 'sha256': hashlib.sha256(receipt_bytes).hexdigest()}]
        sources = [{'name': 'scientific/results.json', 'sha256': hashlib.sha256(receipt_bytes).hexdigest()}]
        invocation = options.get('invocation')
        if invocation is not None:
            if receipt.get('invocation') != invocation:
                issues.append('scientific receipt does not belong to the current invocation')
            if receipt.get('outputDirectory') != str(directory.resolve()):
                issues.append('scientific receipt output directory disagrees with the consumed directory')
        closed = (receipt.get('complete') is True and len(rows) == len(names)
                  and all(isinstance(row, dict) and row.get('name') == name
                          and type(row.get('exitCode')) is int for row, name in zip(rows, names)))
        if not closed:
            issues.append('scientific receipt has no complete ordered child population')
        oracle_unchanged = receipt.get('oracleUnchanged') is True
        if not oracle_unchanged:
            issues.append('scientific receipt incomplete or oracle changed')
        expected_status = ('PASS' if oracle_unchanged and all(row['exitCode'] == 0 for row in rows)
                           else 'FAIL') if closed else 'INCOMPLETE'
        if receipt.get('status') != expected_status:
            issues.append('scientific summary status disagrees with child exits or oracle check')
        expected_stdout = [f"{row['name']} {row['exitCode']}" for row in rows
                           if isinstance(row, dict) and type(row.get('exitCode')) is int and row.get('name') in names]
        if text.splitlines() != expected_stdout:
            issues.append('scientific wrapper stdout disagrees with receipt child exits')
        js_terminal, python_terminal = {'exitCode': None, 'counts': {}}, {'exitCode': None, 'counts': {}}
        seen = set()
        for index, row in enumerate(rows):
            if (not isinstance(row, dict) or row.get('name') not in names or row['name'] in seen
                    or index >= len(names) or row['name'] != names[index]):
                issues.append('invalid scientific receipt child identity or order')
                continue
            name = row['name']
            row = dict(row, exitCode=row.get('exitCode'))
            seen.add(name)
            execution = row.get('execution')
            if (not isinstance(execution, dict) or execution.get('state') not in
                    ('running', 'exited', 'timed-out', 'launch-failed', 'cancelled')):
                issues.append('scientific child execution evidence is missing or invalid: ' + name)
                execution = {'state': 'unknown', 'returnCode': None}
            child_runtime = row.get('runtime')
            if not isinstance(child_runtime, dict):
                issues.append('scientific child has no typed runtime channel: ' + name)
                child_runtime = None
            elif child_runtime.get('directory') != str((directory / 'runtime' / name).resolve()):
                issues.append('scientific child runtime directory is not bound to this receipt')
                child_runtime = None
            else:
                if invocation is not None and child_runtime.get('token') != runtime_evidence.child_token(invocation, name):
                    issues.append('scientific child channel does not belong to this invocation: ' + name)
                if 'sources' in child_runtime:
                    runtime_error = runtime_evidence.verify_runtime_bytes(child_runtime)
                    if runtime_error:
                        issues.append(runtime_error)
                child_runtime = runtime_evidence.capture_runtime(child_runtime, execution)
                sources += [{'name': source['path'], 'sha256': source['sha256']}
                            for source in child_runtime['sources']]
                runtime_children.append(child_runtime)
                child_issues += runtime_evidence.runtime_issues(child_runtime)
            channels[name] = child_runtime
            observed_exit = child_runtime.get('rootExit') if child_runtime else None
            if type(observed_exit) is not int and execution.get('state') == 'exited':
                observed_exit = execution.get('returnCode')
            if (type(row.get('exitCode')) is not int or execution.get('state') != 'exited'
                    or type(execution.get('returnCode')) is not int
                    or row['exitCode'] != execution['returnCode'] or row['exitCode'] != observed_exit):
                issues.append('scientific child exit code ' + str(row.get('exitCode')) +
                              ' disagrees with execution or runtime terminal: ' + name)
            log_name = name + '.log'
            log = ''
            try:
                log_data = (directory / log_name).read_bytes()
                log_sha256 = hashlib.sha256(log_data).hexdigest()
                bound_files.append({'path': str(directory / log_name), 'sha256': log_sha256})
                sources.append({'name': 'scientific/' + log_name, 'sha256': log_sha256})
                if invocation is not None and row.get('logSha256') != log_sha256:
                    issues.append('scientific child log differs from the current receipt: ' + log_name)
                log = decode_command_log(log_data)
            except (OSError, UnicodeError):
                issues.append('scientific child log unavailable or not valid UTF-8: ' + log_name)
            if name == 'viewer-build':
                state = 'fail' if type(observed_exit) is int and observed_exit != 0 else (
                    'pass' if observed_exit == 0 and child_runtime and child_runtime['complete'] else 'incomplete')
                cases.append({'name': 'viewer-build', 'state': state,
                              'message': 'exit ' + str(observed_exit), 'kind': 'process'})
                if state == 'fail':
                    issues.append('scientific builder failed independently of test assertions')
                continue
            if name == 'scientific-js':
                js_terminal['exitCode'] = row.get('exitCode')
                members, membership_issues = scientific_inventory_module().javascript_membership(child_runtime)
                issues += membership_issues
                sub, suites, js_terminal['counts'] = scientific_javascript_outcomes(members)
                suite_outcomes += suites
                setup_cases = [case for case in sub if case['state'] == 'incomplete']
                if setup_cases:
                    js_terminal['setupFailure'] = setup_cases[0]['message']
                    issues.append('scientific JavaScript reports setup failure')
                if row['exitCode'] != (1 if any(member['outcome'] == 'fail' and member['status'] == 'run'
                                              for member in members) else 0):
                    issues.append('scientific JavaScript typed outcomes disagree with child exit code ' + str(row['exitCode']))
            else:
                python_terminal['exitCode'] = row.get('exitCode')
                # Callback evidence remains available when the human log is
                # unreadable, missing, or unfinished after an outer timeout.
                python_output = classify_extended(log, 'unittest-cases', {}, child_runtime)
                child_issues += [dict(issue, source='scientific-python') for issue in python_output['evidence']['issues']]
                sub = python_output['cases']
                python_terminal['counts'] = python_output['counts']
                if not python_output['complete']:
                    issues.append('scientific Python lifecycle incomplete')
                if row['exitCode'] != (1 if python_terminal['counts']['failCases'] else 0):
                    issues.append('scientific Python typed outcomes disagree with child exit code ' + str(row['exitCode']))
            cases += [dict(case, name=name + ': ' + case['name']) for case in sub]
        inventory = None
        if options.get('scientificInventory'):
            inventory = scientific_inventory_module().reconcile(
                options['scientificInventory'], receipt, channels, options.get('capabilities'),
                expected_inventory_sha256=options.get('scientificInventorySha256'))
            issues += inventory['problems']
            bound_files += inventory['boundEvidence']
            sources += [{'name': source['path'], 'sha256': source['sha256']} for source in inventory['sources']]
        else:
            issues.append('scientific inventory is not bound to this command')
        reason = '; '.join(dict.fromkeys(issues)) if issues else 'complete scientific receipt, typed membership and runtime evidence'
        return dict(extended_result('scientific', cases, not issues, reason),
                    scientificJs=js_terminal, scientificPython=python_terminal, sources=sources, issues=child_issues,
                    scientificInventory=inventory, suiteOutcomes=suite_outcomes,
                    runtimeChildren=runtime_children, boundEvidence=bound_files)
    raise ValueError('unknown extended protocol ' + str(protocol))


def extract_cases(text, output, *, exact_tap_names=True):
    """Per-case identities for the R0017 protocols."""
    if output.get('cases') is not None:
        return output['cases']
    cases = []
    if output['format'] == 'tap':
        suites, owned = [], []
        lines = text.split('\n')
        record = re.compile(r'^( *)(ok|not ok) (\d+)(?: - )?([^\n]*)$')
        records = [(index, match) for index, line in enumerate(lines) if (match := record.fullmatch(line))]
        for index, (start, match) in enumerate(records):
            end = records[index + 1][0] if index + 1 < len(records) else len(lines)
            block = ''
            if start + 1 < end and lines[start + 1] == match[1] + '  ---':
                marker = match[1] + '  ...'
                stop = next((line for line in range(start + 2, end) if lines[line] == marker), None)
                if stop is not None:
                    block = '\n'.join(lines[start + 2:stop])
                    owned.extend(range(start + 2, stop + 2))  # Receipt line numbers are one-based.
            field = re.search(r'^' + match[1] + r"  failureType: ['\"]([^'\"]+)['\"]$", block, re.M)
            failure_type = field[1] if field else None
            suite = re.search(r'^' + match[1] + r"  type: ['\"]suite['\"]$", block, re.M)
            if suite:
                previous = index - 1
                children = []
                while previous >= 0 and len(records[previous][1][1]) > len(match[1]):
                    children.append(records[previous][1])
                    previous -= 1
                derived = failure_type == 'subtestsFailed' and any(child[2] == 'not ok' for child in children)
                suites.append({'name': match[4], 'state': 'pass' if match[2] == 'ok' else 'fail',
                               'failureType': failure_type, 'derivedFromChildren': derived})
                if match[2] == 'ok' or derived:
                    continue  # Only a proven child-failure rollup is not an independent obligation.
            state = 'pass' if match[2] == 'ok' else 'fail'
            kind = 'case'
            if failure_type in ('uncaughtException', 'unhandledRejection'):
                kind = 'process'
            elif suite or failure_type == 'hookFailed':
                kind = 'hook'
            elif state == 'fail' and failure_type != 'testCodeFailure':
                kind = 'tap-failure'
            name, _, directive = match[4].partition(' # ')
            if kind == 'case' and directive and re.match(r'(TODO|SKIP)\b', directive, re.I):
                cases.append({'name': name, 'state': 'not-executed', 'message': '# ' + directive.strip()})
                continue
            message = ''
            error = re.search(r'^' + match[1] + r"  error: (.*)$", block, re.M)
            if error:
                value = error[1].strip()
                if value in ('|-', '|', '>-', '>'):
                    rest = block[error.end():].splitlines()
                    value = next((line.strip() for line in rest if line.strip()), '')
                message = value.strip('\'"')
            if failure_type in ('cancelledByParent', 'testTimeoutFailure', 'testAborted'):
                state = 'cancelled'
            if kind not in ('hook', 'process') and (SETUP_MARKER in message or re.search(
                    r'^' + match[1] + r"  code: ['\"]SETUP_INCOMPLETE['\"]$", block, re.M)):
                state = 'incomplete'
            cases.append({'name': name, 'state': state, 'message': message, 'kind': kind, 'failureType': failure_type})
        output['suiteOutcomes'] = suites
        output['ownedLines'] = owned
    elif output['format'] in ('json-results', 'json'):
        payload = terminal_json(text) or {}
        for item in payload.get('results', []):
            if not isinstance(item, dict) or not isinstance(item.get('name'), str):
                continue
            state = item.get('status', item.get('result'))
            if state not in ('PASS', 'FAIL', 'INCOMPLETE'):
                continue
            cases.append({'name': item['name'], 'state': {'PASS': 'pass', 'FAIL': 'fail', 'INCOMPLETE': 'incomplete'}[state],
                          'message': first_line(item.get('error'))})
    elif output['format'] == 'json-summary':
        for match in re.finditer(r'^(PASS|FAIL)\s+(.+?)(?: :: (.*))?$', text, re.M):
            cases.append({'name': match[2], 'state': 'pass' if match[1] == 'PASS' else 'fail',
                          'message': (match[3] or '').strip()})
    for line in re.findall(r'^SKIP_(?:HISTORICAL|SUPERSEDED|EXPLICIT) .+$', text, re.M):
        name, _, why = line.split(' ', 1)[1].partition(' — ')
        cases.append({'name': name.strip(), 'state': 'not-executed', 'message': why.strip()})
    return cases


def read_row_registrations(path, expected_sha256, expected_helper_sha256):
    """Run the Node source parser without loading or evaluating the instrument."""
    source = path.read_bytes()
    if hashlib.sha256(source).hexdigest() != expected_sha256:
        raise ValueError(f'{path.name}: row inventory source changed since setup')
    source.decode('utf-8')  # Validate, then preserve the original bytes through stdin.
    helper = ROW_INVENTORY_HELPER.read_bytes()
    if hashlib.sha256(helper).hexdigest() != expected_helper_sha256:
        raise ValueError('row inventory parser changed since setup')
    try:
        # Invoke the checked bytes. Opening the path again would allow a later edit
        # to select a different parser from the one identified by the receipt.
        parsed = subprocess.run(['node', '--expose-internals', '--eval', helper.decode('utf-8')],
                                input=source, capture_output=True, timeout=10)
    except subprocess.TimeoutExpired as error:
        raise ValueError('row inventory parser exceeded its 10 second bound') from error
    if parsed.returncode != 0:
        message = parsed.stderr.decode('utf-8', errors='replace').strip()
        raise ValueError(f'{path.name}: {message or "row inventory parser failed"}')
    rows = json.loads(parsed.stdout)
    if not isinstance(rows, list) or any(
        not isinstance(pair, list) or len(pair) != 2 or any(not isinstance(value, str) for value in pair)
        for pair in rows
    ):
        raise ValueError('invalid row inventory parser output')
    return rows


def scope_requested(options):
    return 'rowInventory' in options or 'outOfPopulationCases' in options


def reconcile_row_population(root, spec, text, output, setup):
    """Check an opted-in instrument's literal row registrations against terminal TAP."""
    _, argv, inputs, _, _, options = spec
    path = options.get('rowInventory')
    if (not isinstance(path, str) or not re.fullmatch(r'tests/[\w-]+\.cjs', path)
            or path not in argv or path not in inputs):
        raise ValueError('rowInventory must name a tests/*.cjs instrument bound in argv and inputs')
    declared = options.get('outOfPopulationCases')
    if not isinstance(declared, list):
        raise ValueError('rowInventory requires an outOfPopulationCases list')
    omitted = set()
    for case in declared:
        if (not isinstance(case, dict) or set(case) != {'row', 'reason', 'owner', 'phase'}
                or any(not isinstance(value, str) or not value.strip() for value in case.values())):
            raise ValueError('outOfPopulationCases requires nonempty row, reason, owner and phase strings')
        if case['row'] in omitted:
            raise ValueError('duplicate out-of-population row ' + case['row'])
        omitted.add(case['row'])

    # Match the Node TAP reporter's case names. It escapes controls before
    # doubling backslashes, then escapes hashes so they cannot start directives.
    tap_controls = str.maketrans(dict(zip('\b\f\t\v', (r'\b', r'\f', r'\t', r'\v'))))
    registrations = {}
    inventory = set()
    input_digests = {row['path']: row['sha256'] for row in setup['files']}
    for name, row in read_row_registrations(root / path, input_digests[path], input_digests[ROW_INVENTORY_INPUT]):
        if row in inventory:
            raise ValueError('duplicate instrument row ' + row)
        inventory.add(row)
        tap_name = name.translate(tap_controls).replace('\\', '\\\\').replace('#', r'\#')
        registrations[tap_name] = row
    missing = omitted - inventory
    if missing:
        raise ValueError('declared row ' + ', '.join(sorted(missing)) + ' is absent from instrument')
    if not registrations:
        raise ValueError('no literal row registrations in ' + path)

    if output['format'] == 'tap' and output['counts'].get('cancelled'):
        return None, 'TAP terminal contains cancelled cases'
    if output['format'] != 'tap' or not output['complete']:
        if output['status'] == 'PASS':
            raise ValueError('rowInventory requires a complete TAP terminal')
        return None, 'complete TAP terminal unavailable: ' + output['reason']
    if output['counts']['cancelled']:
        return None, 'TAP terminal contains cancelled cases'
    reported = set()
    executed = set()
    for case in extract_cases(text, output, exact_tap_names=True):
        row = registrations.get(case['name'])
        if row is None:
            raise ValueError('TAP case absent from instrument inventory: ' + case['name'])
        if row in reported:
            raise ValueError('duplicate TAP row ' + row)
        if row in omitted:
            raise ValueError('reported out-of-population row ' + row)
        reported.add(row)
        if case['state'] != 'not-executed':
            executed.add(row)
    absent = inventory - executed - omitted
    if absent:
        raise ValueError('undeclared row ' + ', '.join(sorted(absent)) + ' absent from executed TAP')
    return declared, None


def applicable_entries(row, entries, capabilities):
    return [entry for entry in entries if entry['command'] == row['name']
            and (entry.get('condition') is None or capabilities.get(entry['condition']))]


def ledger_report():
    return {'expectedFail': [], 'declaredNotExecuted': [], 'declaredIncomplete': [], 'unexpectedFail': [],
            'unexpectedNotExecuted': [], 'unexpectedPass': [], 'notExecuted': [], 'notAdjudicated': []}


def decode_command_log(data):
    return data.decode('utf-8').replace('\r\n', '\n').replace('\r', '\n')


def evidence_issue(code, message, *, kind='incomplete', source='protocol', discharge=None):
    return {'code': code, 'kind': kind, 'message': message, 'source': source, 'discharge': discharge}


def conserve_output(text, output, extra_issues=()):
    """Freeze protocol observations before process/ledger reconciliation.

    Adapters report facts. No adapter may grant ledger credit, normalize an identity,
    or discard a failure because another source supplied a terminal population.
    This model is JSON data so the receipt retains the facts used for the decision.
    """
    try:
        cases = [dict(case, kind=case.get('kind', 'case'), source=case.get('source', output['format']))
                 for case in extract_cases(text, output)]
    except (AttributeError, KeyError, TypeError, ValueError):
        cases = []
        output.update(complete=False, reason='invalid named observations')
    issues = list(extra_issues) + output.get('issues', [])
    owned = set(output.get('ownedLines', []))
    fragments = output.pop('residualFragments', {})
    residual_lines = [fragments.get(number, '') if number in owned else line
                      for number, line in enumerate(text.split('\n'), 1)]
    residual = '\n'.join(residual_lines)
    barriers = re.findall(r'^(?:SetupError: )?SETUP_INCOMPLETE: .+$', residual, re.M)
    if output.get('setupFailure') and not barriers:
        barriers = [output['setupFailure']]
    for case in cases:
        if case['state'] == 'fail' and case['kind'] == 'process' and case.get('failureType'):
            issues.append(evidence_issue('reported-process-failure', f"{case['name']}: {case['message'] or case['failureType']}",
                                         kind='failure', source=case['source']))
        if case['state'] == 'fail' and case['kind'] not in ('hook', 'fixture', 'process', 'unbound-failure') and SETUP_MARKER in case['message']:
            case['state'] = 'incomplete'
        if output['format'] == 'tap' and output['counts'].get('cancelled') and not output['counts'].get('fail') and case['state'] == 'fail' and case.get('failureType') is None:
            case['state'] = 'cancelled'
    if not output['complete']:
        issues.append(evidence_issue('population-incomplete', output['reason'],
                                     discharge='command-incomplete' if barriers and output['format'] == 'unparsed' else None))
    if barriers:
        issues += [evidence_issue('setup-barrier', message, source='setup', discharge='command-incomplete')
                   for message in barriers]
    if output.get('wrapperReconciled') is False:
        issues.append(evidence_issue('source-disagreement', output['reason'], kind='integrity'))
    if output['counts'].get('cancelled') or any(case['state'] == 'cancelled' for case in cases):
        issues.append(evidence_issue('cancelled-case', 'a selected case was cancelled', source=output['format']))
    if any(case['state'] == 'incomplete' for case in cases):
        issues.append(evidence_issue('unfinished-case', 'a selected case has no completed outcome', source=output['format']))

    # Top-level assertions may precede or follow TAP/JSON. TAP diagnostic bodies
    # are indented and therefore cannot supply these wrapper records.
    assertions = [{'name': m[2], 'state': 'pass' if m[1] == 'PASS' else 'fail',
                   'message': (m[3] or '').strip(), 'kind': 'case', 'source': 'wrapper'}
                  for m in re.finditer(r'^(PASS|FAIL)[ \t]+(.+?)(?: :: (.*))?$', residual, re.M)]
    if output['format'] not in ('case-lines', 'json-summary', 'unparsed'):
        if len({item['name'] for item in assertions}) != len(assertions):
            issues.append(evidence_issue('duplicate-wrapper-case', 'wrapper repeats an assertion identity', kind='integrity', source='wrapper'))
        for assertion in assertions:
            matches = [case for case in cases if case['name'] == assertion['name']
                       and case['state'] == assertion['state']
                       and (not assertion['message'] or case['message'] == assertion['message'])]
            if len(matches) != 1:
                if assertion['state'] == 'fail':
                    cases.append(assertion)
                issues.append(evidence_issue('wrapper-population-disagreement',
                                             'wrapper assertion disagrees with named population: ' + assertion['name'],
                                             kind='integrity', source='wrapper'))
    elif output['format'] == 'unparsed':
        cases += assertions
    for extra in output.get('outerUnexpectedFailures', []):
        if not any(case['name'] == extra['case'] and case['state'] == 'fail' and case['message'] == extra['message'] for case in cases):
            cases.append({'name': extra['case'], 'state': 'fail', 'message': extra['message'], 'kind': 'case', 'source': 'wrapper'})
    names = [case['name'] for case in cases]
    # TAP/unittest can report distinct observations with the same display title.
    # Their ordinals preserve occurrence identity; a flat ledger title still
    # requires exactly one occurrence. Named JSON adapters enforce unique keys.
    for occurrence, case in enumerate(cases, 1):
        case['occurrence'] = occurrence
    if re.search(r'^Bail out!', residual, re.M):
        issues.append(evidence_issue('tap-bailout', 'TAP reports a bailout', source='tap'))
    claims = list(output.get('claims', []))
    if output['format'] in ('json-results', 'json-summary', 'json-cases'):
        payload = terminal_json(text)
        if payload is not None and payload.get('status') is not None:
            claim = payload['status']
            claims.append({'source': output['format'], 'status': claim})
    for claim in claims:
        if claim['status'] == 'PASS' and (any(case['state'] != 'pass' for case in cases) or not output['complete']):
            issues.append(evidence_issue('contradictory-success', 'outer success contradicts observed outcomes or completion', kind='integrity'))
        elif claim['status'] == 'FAIL' and not any(case['state'] == 'fail' for case in cases):
            issues.append(evidence_issue('outer-failure', 'outer JSON reports failure independently of completed cases', kind='failure'))
        elif claim['status'] == 'INCOMPLETE':
            issues.append(evidence_issue('explicit-incompletion', 'outer JSON reports incomplete execution'))
        elif claim['status'] not in ('PASS', 'FAIL'):
            issues.append(evidence_issue('unknown-outer-state', 'outer JSON state is not supported', kind='integrity'))
    # A standalone aggregate failure remains a failure even with no failed leaf.
    if output['status'] == 'FAIL' and not any(case['state'] == 'fail' for case in cases) and not any(issue['kind'] == 'failure' for issue in issues):
        issues.append(evidence_issue('aggregate-failure', 'reported failure has no completed matching case', kind='failure'))
    complete = output['complete'] and not issues
    output['cases'] = cases
    output['complete'] = complete
    observed_failure = any(case['state'] == 'fail' for case in cases) or any(issue['kind'] == 'failure' for issue in issues)
    output['status'] = 'FAIL' if observed_failure else 'INCOMPLETE' if not complete or any(case['state'] != 'pass' for case in cases) else 'PASS'
    output['executionProven'] = complete
    output['evidence'] = {'schema': 'salah-command-outcomes/1', 'protocol': output['format'],
                          'cases': cases, 'complete': complete, 'issues': issues, 'barriers': barriers,
                          'suiteOutcomes': output.get('suiteOutcomes', []), 'claims': claims, 'ownedLines': sorted(owned),
                          'summary': output.get('summary'), 'events': output.get('events', []),
                          'runtimeChildren': output.get('runtimeChildren', []), 'boundEvidence': output.get('boundEvidence', []),
                          'ambiguousTitles': sorted({name for name in names if names.count(name) > 1}),
                          'sources': [{'name': 'normalized-stdout', 'sha256': hashlib.sha256(text.encode('utf-8')).hexdigest()}]
                                     + output.get('sources', [])}
    return output


def classify_output(text, protocol='auto', runtime=None):
    if protocol == 'unittest':
        return classify_unittest_output(text, protocol, runtime)
    return conserve_output(text, parse_standard_output(text, protocol))


def classify_extended(text, protocol, options, runtime=None):
    if protocol == 'unittest-cases':
        return classify_unittest_output(text, protocol, runtime)
    return conserve_output(text, parse_extended_output(text, protocol, options))


def conserve_runtime(output, runtime):
    """Compose captured runtime facts with the adapter, before credit."""
    if runtime is None:
        return output
    model = output['evidence']
    model['runtime'] = runtime
    observed_events = {item.get('eventKey') for item in model['issues'] if item.get('eventKey')}
    model['issues'].extend(item for item in runtime_evidence.runtime_issues(runtime, model['cases'])
                           if not item.get('eventKey') or item['eventKey'] not in observed_events)
    model['complete'] = bool(model['complete'] and runtime['complete'] and not model['issues'])
    model['sources'].extend({'name': source['path'], 'sha256': source['sha256']}
                            for source in runtime['sources'])
    output['complete'] = output['executionProven'] = model['complete']
    failure = any(case['state'] == 'fail' for case in model['cases']) or any(issue['kind'] == 'failure' for issue in model['issues'])
    output['status'] = 'FAIL' if failure else 'INCOMPLETE' if not model['complete'] else output['status']
    if not runtime['complete']:
        output['reason'] = 'runtime evidence is incomplete; no declaration credit'
    return output


def reconcile_outcomes(row, applicable):
    """The only ledger-credit transition: a pure decision over captured facts.

    Return a complete report; the caller commits it once. Contradictions, identity
    failures, cancellations and unfinished populations are not dischargeable by a
    declaration for an ordinary assertion or skip.
    """
    report = ledger_report()
    output = row['output']
    model = output.get('evidence', {'cases': [], 'issues': [], 'complete': False, 'barriers': []})
    cases, issues = model['cases'], model['issues']
    runtime = model.get('runtime')
    runtime_complete = runtime is None or runtime['complete']
    setup_exit = bool(model.get('barriers')) and row['execution']['returnCode'] is not None and row['execution']['returnCode'] >= 0
    failure = (bool(row.get('rowPopulationError')) or any(case['state'] == 'fail' for case in cases)
               or any(issue['kind'] == 'failure' for issue in issues)
               or (runtime_complete and row['execution']['state'] == 'exited' and row['execution']['returnCode'] > 0 and not setup_exit))
    status = 'FAIL' if failure else 'INCOMPLETE'
    ordinary_exit = row['execution']['state'] == 'exited' and row['execution']['returnCode'] in (0, 1)
    hard_stop = (not ordinary_exit or row.get('interrupted') or row.get('rowPopulationError')
                 or output.get('logReadError') or output.get('logEvidenceError'))
    complete = bool(model['complete'] and not issues)
    if hard_stop or not complete or row['setup']['status'] != 'READY':
        report['notAdjudicated'] = [entry['id'] for entry in applicable]
        report['unexpectedFail'] = [{'case': case['name'], 'message': case['message'][:300], 'entryMismatch': []}
                                    for case in cases if case['state'] == 'fail']
        report['unexpectedFail'] += [{'case': '<' + issue['source'] + '>', 'message': issue['message'][:300], 'entryMismatch': []}
                                     for issue in issues if issue['kind'] == 'failure']
        # An ordinary, explicit setup barrier is the only whole-command debt.
        # The declaration cannot explain a crash or arbitrary missing terminal.
        coverable = (not hard_stop and bool(model['barriers']) and bool(issues)
                     and all(issue['discharge'] == 'command-incomplete' for issue in issues)
                     and not any(case['state'] in ('fail', 'cancelled') for case in cases))
        hits = [entry for entry in applicable if entry['kind'] == 'command-incomplete'
                and entry['messagePrefix'] in model['barriers']]
        if coverable and hits and len(hits) == len(applicable) and set(model['barriers']) == {entry['messagePrefix'] for entry in hits}:
            report['declaredIncomplete'] = [entry['id'] for entry in hits]
            report['notAdjudicated'] = []
            return DECLARED, 'declared explicit whole-command setup barrier', report
        return status, row.get('reason', output['reason']), report

    # Exit 1 corroborates a complete failure population only after independent
    # obligations have been conserved. It cannot determine which failure ran.
    expected_exit = 1 if any(case['state'] == 'fail' for case in cases) else 0
    if row['execution']['returnCode'] != expected_exit:
        report['notAdjudicated'] = [entry['id'] for entry in applicable]
        return 'FAIL', 'child exit disagrees with completed outcomes', report

    by_name = {}
    for case in cases:
        by_name.setdefault(case['name'], []).append(case)
    matched = set()
    for name, group in by_name.items():
        for case in group:
            if case['state'] == 'pass':
                continue
            kind = 'case-fail' if case['state'] == 'fail' else 'case-not-executed'
            hits = [entry for entry in applicable if entry['kind'] == kind and entry['case'] == name and case['kind'] == 'case']
            hit = hits[0] if len(hits) == 1 and len(group) == 1 and case['message'].startswith(hits[0]['messagePrefix']) else None
            if hit:
                matched.add(hit['id'])
                (report['expectedFail'] if kind == 'case-fail' else report['declaredNotExecuted']).append({'case': name, 'id': hit['id']})
            else:
                key = 'unexpectedFail' if kind == 'case-fail' else 'unexpectedNotExecuted'
                report[key].append({'case': name, 'message': case['message'][:300], 'entryMismatch': [entry['id'] for entry in hits]})
    for entry in applicable:
        if entry['id'] in matched:
            continue
        group = by_name.get(entry['case']) if entry['case'] is not None else None
        if entry['kind'] == 'command-incomplete' or (group and any(case['state'] == 'pass' for case in group)):
            report['unexpectedPass'].append(entry['id'])
        elif not group:
            report['notExecuted'].append(entry['id'])
    if report['unexpectedFail'] or report['unexpectedPass'] or report['notExecuted']:
        return 'FAIL', 'ledger: unexpected failure, unexpected pass or absent ledgered case', report
    if report['unexpectedNotExecuted']:
        return 'INCOMPLETE', 'selected observations remain unexecuted without a ledger entry', report
    if report['expectedFail'] or report['declaredNotExecuted']:
        return DECLARED, 'every failure/unexecuted case is an exact ledger entry', report
    return 'PASS', output['reason'], report


def refuse_log_evidence(row, report, applicable, reason):
    output = row['output']
    output.update(complete=False, executionProven=False, reason=reason, logEvidenceError=reason)
    if 'evidence' in output:
        model = output['evidence']
        model['complete'] = False
        runtime = model.get('runtime')
        if runtime is not None and runtime.get('evaluations'):
            # Source/receipt identity is the authority for fixture consumption.
            # Once it is lost, retain every originally observed runtime failure;
            # a cached successful owner cannot keep those facts discharged.
            model['fixtureEvidenceRefused'] = True
            observed = {item.get('eventKey') for item in model['issues'] if item.get('eventKey')}
            model['issues'].extend(item for item in runtime_evidence.runtime_issues(dict(runtime, complete=False))
                                   if item.get('eventKey') and item['eventKey'] not in observed)
    if 'outOfPopulationCases' in row:
        row.update(outOfPopulationCases=None, outOfPopulationCount=None, outOfPopulationReason=reason)
    # A missing human log withholds credit; it cannot erase a typed failure.
    status, _, report = reconcile_outcomes(row, applicable)
    row.update(status=status, reason=reason, ledger=report)
    return row


def adjudicate(row, out, entries, capabilities):
    """Verify retained bytes, then commit exactly one reconciled ledger decision."""
    applicable = applicable_entries(row, entries, capabilities)
    report = ledger_report()
    row['ledger'] = report
    if row['status'] in ('HISTORICAL_EXCLUDED', 'NOT_APPLICABLE'):
        return row
    output = row['output']
    try:
        data = (out / row['log']).read_bytes()
    except OSError:
        return refuse_log_evidence(row, report, applicable, 'retained log unavailable during ledger adjudication')
    observed_sha256 = row.get('logSha256')
    if observed_sha256 is not None and hashlib.sha256(data).hexdigest() != observed_sha256:
        return refuse_log_evidence(row, report, applicable, 'retained log differs from classified evidence')
    runtime_error = runtime_evidence.verify_runtime_bytes(output.get('evidence', {}).get('runtime'))
    if runtime_error:
        return refuse_log_evidence(row, report, applicable, runtime_error)
    for runtime in output.get('evidence', {}).get('runtimeChildren', []):
        runtime_error = runtime_evidence.verify_runtime_bytes(runtime)
        if runtime_error:
            return refuse_log_evidence(row, report, applicable, runtime_error)
    for source in output.get('evidence', {}).get('boundEvidence', []):
        try:
            if digest(source['path']) != source['sha256']:
                return refuse_log_evidence(row, report, applicable, 'nested evidence differs from captured bytes')
        except OSError:
            return refuse_log_evidence(row, report, applicable, 'nested evidence unavailable during adjudication')
    # No parser is called here: identities, messages, starts, summaries and
    # independent errors all belong to the one captured evidence model.
    status, reason, report = reconcile_outcomes(row, applicable)
    row.update(status=status, reason=reason, ledger=report)
    return row


def command_env(out, name, options, protocol):
    """Keep temporary effects in the original receipt without nesting cwd paths."""
    anchor, token, temp = runtime_evidence.allocate_temporary_directory(out, os.environ)
    environment = dict(os.environ, **options.get('env', {}), TMP=str(temp), TEMP=str(temp), TMPDIR=str(temp),
                       SALAH_REGRESSION_TEMP_ROOT=str(anchor), SALAH_REGRESSION_TEMP_TOKEN=token,
                       SALAH_REGRESSION_DIAGNOSTICS=str(runtime_evidence.durable_output(out, os.environ)))
    if options.get('debugRuntime'):
        environment['SALAH_REGRESSION_DEBUG_RUNTIME'] = '1'
    if protocol in ('unittest', 'unittest-cases', 'scientific'):
        # Reporter and diagnostics share a log. Prevent buffered test stdout
        # from appearing after the reporter's outcome or footer.
        environment['PYTHONUNBUFFERED'] = '1'
    if options.get('invocation') is not None:
        environment['NATIVE_REGRESSION_INVOCATION'] = options['invocation']
    return environment


def execute_command(root, out, spec, timeout, stop_reason=None):
    name, argv, _, protocol, disposition = spec[:5]
    options = dict(spec[5]) if len(spec) > 5 else {}
    if protocol == 'scientific':
        options['invocation'] = str(uuid.uuid4())
    scoped = scope_requested(options)
    omitted, scope_reason = None, None
    timeout = options.get('timeout', timeout)
    log = out / (name + '.log')
    row = {'name': name, 'command': list(argv), 'exitCode': None, 'seconds': 0.0, 'boundSeconds': timeout,
           'counts': {}, 'log': log.name, 'explicitExclusions': [], 'caseExclusions': [], 'status': 'INCOMPLETE',
           'execution': {'state': 'not-started', 'returnCode': None}, 'lifecycle': ['selected']}
    row['setup'] = check_setup(root, spec)
    if protocol == 'scientific' and row['setup']['status'] == 'READY':
        inventory = options['scientificInventory']
        options['scientificInventorySha256'] = next(item['sha256'] for item in row['setup']['files']
                                                   if item['path'] == inventory)
        options['scientificInventory'] = str((root / inventory).resolve())
        _, _, workspace = runtime_evidence.allocate_temporary_directory(out, os.environ)
        options['capabilities'] = probe_capabilities(workspace)
    row['lifecycle'].append('setup-checked')
    if disposition:
        if (not isinstance(disposition, dict) or not disposition.get('reason')
                or not (disposition.get('replacement') or disposition.get('residual'))):
            row['reason'] = 'exclusion lacks reason and replacement/residual'
        else:
            row['status'] = 'HISTORICAL_EXCLUDED'
            row['reason'] = disposition['reason']
            row['applicability'] = disposition
            row['explicitExclusions'] = [disposition['reason']]
    elif stop_reason or row['setup']['status'] != 'READY':
        row['reason'] = stop_reason or row['setup']['reason']
    else:
        row['lifecycle'].append('running')
        started_elapsed = time.monotonic()
        descriptor = None
        with log.open('w', encoding='utf-8') as stream:
            try:
                environment = command_env(out, name, options, protocol)
                row['temporaryDirectory'] = environment.get('TMP')
                row['temporaryRoot'] = environment.get('SALAH_REGRESSION_TEMP_ROOT')
                actual_argv = resolve_temporary_arguments(argv, environment)
                if protocol == 'scientific':
                    if not isinstance(options.get('resultsDir'), str):
                        raise ValueError('scientific protocol requires a selected resultsDir')
                    runtime_evidence.reserve_scientific_output(Path(options['resultsDir']), environment)
                actual_argv, environment, descriptor = runtime_evidence.prepare_runtime(
                    actual_argv, out / 'runtime' / name, environment, cwd=root,
                    bound_inputs={str((root / item['path']).resolve()): item['sha256']
                                  for item in row['setup']['files'] if item['available']})
                row['launchedCommand'] = actual_argv
                child = runtime_evidence.run_process(actual_argv, cwd=root, stdout=stream, stderr=subprocess.STDOUT,
                                                     timeout=timeout, env=environment)
                if getattr(child, 'launchPreparation', None) is not None:
                    row['launchPreparation'] = child.launchPreparation
                row['exitCode'] = child.returncode
                row['execution'] = {'state': 'exited', 'returnCode': child.returncode}
            except subprocess.TimeoutExpired as error:
                if getattr(error, 'launchPreparation', None) is not None:
                    row['launchPreparation'] = error.launchPreparation
                row['exitCode'] = 124  # Compatibility sentinel, not an observed return code.
                row['execution']['state'] = 'timed-out'
                if hasattr(error, 'termination'):
                    row['execution']['termination'] = error.termination
                row['reason'] = 'child exceeded ' + str(timeout) + ' second bound; completion unproved'
            except (OSError, ValueError) as error:
                if getattr(error, 'launchPreparation', None) is not None:
                    row['launchPreparation'] = error.launchPreparation
                row['exitCode'] = 127
                row['execution']['state'] = 'launch-failed'
                row['reason'] = str(error)
                stream.write('\nRUNNER launch-failed: ' + str(error) + '\n')
            except KeyboardInterrupt as error:
                if getattr(error, 'launchPreparation', None) is not None:
                    row['launchPreparation'] = error.launchPreparation
                row['exitCode'] = 130
                row['execution']['state'] = 'cancelled'
                if hasattr(error, 'termination'):
                    row['execution']['termination'] = error.termination
                row['reason'] = 'invocation cancelled; completion unproved'
        row['seconds'] = time.monotonic() - started_elapsed
        row['lifecycle'].append(row['execution']['state'])
        output = output_result('unparsed')
        runtime = None
        setup_failure = None
        try:
            runtime = runtime_evidence.capture_runtime(descriptor, row['execution'])
            log_error = None
            try:
                data = log.read_bytes()
                row['logSha256'] = hashlib.sha256(data).hexdigest()
                text = decode_command_log(data)
            except UnicodeError:
                text = ''
                log_error = 'output is not valid UTF-8; raw log retained'
            except OSError:
                text = ''
                log_error = 'retained log unavailable during output classification'
            # Typed unittest/scientific facts do not depend on a readable human
            # log. A damaged log still blocks credit after conserving those facts.
            if log_error is None or protocol in ('unittest', 'unittest-cases', 'scientific'):
                output = (classify_extended(text, protocol, options, runtime) if protocol in EXTENDED_PROTOCOLS
                          else classify_output(text, protocol, runtime))
                if 'evidence' in output:
                    if options.get('invocation') is not None:
                        output['evidence']['invocation'] = options['invocation']
            else:
                output = output_result('unparsed', reason=log_error)
            if 'evidence' not in output:
                output = conserve_output('', output)
            if log_error:
                output.update(logReadError=True, logEvidenceError=log_error, complete=False,
                              executionProven=False, reason=log_error)
                output['evidence']['complete'] = False
            output = conserve_runtime(output, runtime)
            if row.get('logSha256'):
                output['evidence']['sources'][0] = {'name': log.name, 'sha256': row['logSha256']}
            if row['execution']['state'] == 'exited':
                barriers = output.get('evidence', {}).get('barriers', [])
                setup_failure = output.get('setupFailure') or next(iter(barriers), None)
                if scoped and not setup_failure and not output.get('logReadError'):
                    try:
                        omitted, scope_reason = reconcile_row_population(root, spec, text, output, row['setup'])
                    except (ValueError, OSError) as error:
                        scope_reason = row['rowPopulationError'] = str(error)
        except KeyboardInterrupt:
            text = ''
            row['interrupted'] = True
            # One bounded local recovery read retains available typed failures;
            # interruption still prevents all credit and every later launch.
            if runtime is None and descriptor is not None:
                try:
                    runtime = runtime_evidence.capture_runtime(descriptor, row['execution'])
                except KeyboardInterrupt:
                    runtime = None
            if output['format'] == 'unparsed' and protocol in ('unittest', 'unittest-cases', 'scientific'):
                try:
                    output = (classify_extended('', protocol, options, runtime) if protocol in EXTENDED_PROTOCOLS
                              else classify_output('', protocol, runtime))
                except KeyboardInterrupt:
                    pass
            if 'evidence' not in output:
                output = conserve_output('', output)
            if 'runtime' not in output['evidence']:
                output = conserve_runtime(output, runtime)
            output.update(complete=False, reason='classification cancelled; observed process exit and raw log retained')
            if output['status'] != 'FAIL':
                output.update(status='INCOMPLETE', executionProven=False)
            if 'evidence' in output:
                output['evidence']['complete'] = False
                output['evidence']['issues'].append(evidence_issue('interrupted', output['reason']))
        row['output'] = output
        row['counts'] = output['counts']
        row['explicitExclusions'] = output['exclusions']
        row['caseExclusions'] = case_dispositions(name, output['exclusions'])
        if row.get('interrupted'):
            row['reason'] = output['reason']
        elif row['execution']['state'] == 'exited':
            if setup_failure:
                row['setup']['status'] = 'INCOMPLETE'
                row['setup']['reason'] = setup_failure
                row['reason'] = setup_failure
                row['status'] = 'FAIL' if output['status'] == 'FAIL' else 'INCOMPLETE'
            else:
                row['status'] = 'FAIL' if row['exitCode'] != 0 else output['status']
                row['reason'] = 'nonzero child exit' if row['exitCode'] != 0 else output['reason']
        if row['caseExclusions'] and row['status'] == 'PASS':
            row['status'] = 'INCOMPLETE'
            row['reason'] = 'selected observations remain unexecuted; see caseExclusions'
    if scoped:
        if row.get('rowPopulationError'):
            row.update(status='FAIL', reason=scope_reason)
        if omitted is None and scope_reason is None:
            scope_reason = row['reason']
        row['outOfPopulationCases'] = omitted
        row['outOfPopulationCount'] = len(omitted) if omitted is not None else None
        if scope_reason is not None:
            row['outOfPopulationReason'] = scope_reason
    if row['execution']['state'] == 'not-started' and not log.exists():
        log.write_text(row['reason'] + '\n', encoding='utf-8')
    if 'output' not in row:
        row['output'] = output_result('not-run', reason=row['reason'])
    row['lifecycle'].extend(['output-classified', 'terminal'])
    return row


def summarize(plan, records):
    if [(spec[0], list(spec[1])) for spec in plan] != [(row['name'], row['command']) for row in records]:
        raise ValueError('selected population does not have exactly one ordered terminal record')
    if any(row['lifecycle'].count('terminal') != 1 or row['lifecycle'][-1] != 'terminal' for row in records):
        raise ValueError('invalid command terminal lifecycle')
    statuses = [row['status'] for row in records]
    if 'FAIL' in statuses:
        return 'FAIL'
    if 'INCOMPLETE' in statuses or not ('PASS' in statuses or DECLARED in statuses):
        return 'INCOMPLETE'
    if any(status not in ('PASS', DECLARED, 'HISTORICAL_EXCLUDED', 'NOT_APPLICABLE') for status in statuses):
        raise ValueError('unknown terminal status')
    return DECLARED if DECLARED in statuses else 'PASS'


def run(root, out, *, selected=None, timeout=180, debug_runtime=False):
    root, out = Path(root).resolve(), Path(out).resolve()
    if not math.isfinite(timeout) or timeout <= 0:
        raise ValueError('timeout must be finite and positive')
    manifest, setup_errors = load_population(root)
    plan = build_plan(root, selected, out, manifest)
    full = build_plan(root, None, out, manifest)
    if manifest is not None:
        setup_errors += census(root, full, manifest)
    excluded = {Path(entry['path']).stem for entry in (manifest or {}).get('exclusions', [])}
    entries, retired, ledger_errors = load_ledger(root, {spec[0] for spec in full}, excluded)
    setup_errors += ledger_errors
    selected_names = {spec[0] for spec in plan}
    entries = [entry for entry in entries if entry['command'] in selected_names]
    # Existing receipts are immutable input, never an output slot to overwrite.
    out.mkdir(parents=True, exist_ok=False)
    # Selected and inherited invocations leave scratch custody with their caller.
    temp_ownership = (runtime_evidence.prepare_temporary_retirement(out, os.environ)
                      if selected is None else None)
    _, _, capability_workspace = runtime_evidence.allocate_temporary_directory(out, os.environ)
    capabilities = probe_capabilities(capability_workspace)
    source = source_identity(root, excluded=(out,))
    records = []
    result = {'schema': SCHEMA, 'status': 'RUNNING', 'commands': records,
              'plannedCommands': [{'name': spec[0], 'command': list(spec[1])} for spec in plan],
              'identity': {'invocation': str(uuid.uuid4()), 'startedAt': datetime.now(timezone.utc).isoformat(),
                           'source': source, 'runnerSha256': digest(__file__), 'host': host_identity()},
              'continuationPolicy': 'continue after terminal fixture results; stop later launches after timeout, launch failure or cancellation',
              'notRunHistorical': HISTORICAL,
              'population': {'manifest': POPULATION_FILE if manifest is not None else None,
                             'sha256': digest(root / POPULATION_FILE) if manifest is not None else None,
                             'exclusions': (manifest or {}).get('exclusions', []),
                             'modules': len((manifest or {}).get('modules', []))},
              'ledger': {'file': LEDGER_FILE, 'sha256': digest(root / LEDGER_FILE) if (root / LEDGER_FILE).exists() else None,
                         'active': len(entries), 'retired': [entry['id'] for entry in retired],
                         'capabilities': capabilities},
              'setupErrors': setup_errors,
              'scope': 'Only explicitly selected source-contract commands. Counts are descriptive; exclusions are not passes. No native pixels, live provider, platform, performance or delivery certification.'}

    def save():
        temporary = out / 'results.json.tmp'
        temporary.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
        temporary.replace(out / 'results.json')

    save()
    stop_reason = None
    for spec in plan:
        if debug_runtime:
            spec = (*spec[:5], dict(spec[5] if len(spec) > 5 else {}, debugRuntime=True))
        row = execute_command(root, out, spec, timeout, stop_reason)
        records.append(row)
        try:
            adjudicate(row, out, entries, capabilities)
        except KeyboardInterrupt:
            reason = 'ledger classification cancelled; observed process exit and raw log retained'
            observed_failure = row['output']['status'] == 'FAIL' or (row['execution']['state'] == 'exited' and row['exitCode'] != 0)
            row.update(status='FAIL' if observed_failure else 'INCOMPLETE', reason=reason, interrupted=True)
            row['output'].update(reason=reason, complete=False, executionProven=False)
            if row['output']['status'] != 'FAIL':
                row['output']['status'] = 'INCOMPLETE'
            if 'evidence' in row['output']:
                row['output']['evidence']['complete'] = False
                row['output']['evidence']['issues'].append(evidence_issue('interrupted', reason))
            if 'outOfPopulationCases' in row:
                row.update(outOfPopulationCases=None, outOfPopulationCount=None, outOfPopulationReason=reason)
            row['ledger'] = ledger_report()
            row['ledger']['notAdjudicated'] = [entry['id'] for entry in applicable_entries(row, entries, capabilities)]
        if row['execution']['state'] in ('timed-out', 'launch-failed', 'cancelled') or row.get('interrupted'):
            stop_reason = 'not launched after ' + row['name'] + ': ' + row.get('reason', row['execution']['state'])
        save()
        print(row['name'], row['exitCode'], row['status'], row['counts'], flush=True)
    result['status'] = summarize(plan, records)
    if setup_errors and result['status'] != 'FAIL':
        result['status'] = 'INCOMPLETE'  # A malformed ledger/population is never a pass.
    declared = sorted({hit['id'] for row in records for key in ('expectedFail', 'declaredNotExecuted')
                       for hit in row.get('ledger', {}).get(key, [])}
                      | {hit for row in records for hit in row.get('ledger', {}).get('declaredIncomplete', [])})
    result['ledger']['declared'] = declared
    result['sourceUnchanged'] = source == source_identity(root, excluded=(out,))
    if not result['sourceUnchanged'] or source.get('available') is False:
        if result['status'] != 'FAIL':
            result['status'] = 'INCOMPLETE'
        result['identityError'] = 'source identity changed or was unavailable during invocation'
    if temp_ownership is not None:
        temp_evidence = {'sourceRoot': str(temp_ownership[0]), 'status': 'preserved'}
        result['temporaryEvidence'] = temp_evidence
        if (result['status'] in ('PASS', DECLARED)
                and all(row['execution']['state'] == 'exited' for row in records)):
            # A killed launcher can recover the planned source and destination
            # from the last receipt without promoting that attempt to PASS.
            temp_evidence.update(status='pending', ownershipLog=str(out / 'temp-ownership'))
            terminal_status = result['status']
            result['status'] = 'RUNNING'
            save()
            result['status'] = terminal_status
            temp_evidence.update(runtime_evidence.cleanup_temporary_root(temp_ownership))
            if temp_evidence['status'] != 'cleaned':
                result['status'] = 'INCOMPLETE'
        else:
            temp_evidence['reason'] = 'command verdict or termination did not establish the cleanup boundary'
    result['verdict'] = result['status'] + (' (' + str(len(declared)) + ')' if result['status'] == DECLARED else '')
    save()
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=ROOT)
    parser.add_argument('--output', type=Path, required=True,
                        help='new receipt directory; existing directories are refused')
    parser.add_argument('--select', nargs='+',
                        help='explicit names; default is retained population plus evaluator controls')
    parser.add_argument('--timeout', type=float, default=180, help='per-command seconds, default 180')
    parser.add_argument('--debug-runtime', action='store_true',
                        help='print runtime channel/preload paths and child environment key names (not values)')
    args = parser.parse_args(argv)
    try:
        result = run(args.root, args.output, selected=args.select, timeout=args.timeout,
                     debug_runtime=args.debug_runtime)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print('VERDICT', result.get('verdict', result['status']), flush=True)
    # 0 PASS; 3 PASS_WITH_DECLARED_FAILURES (never reported as PASS); 1 otherwise.
    return 0 if result['status'] == 'PASS' else 3 if result['status'] == DECLARED else 1


if __name__ == '__main__':
    sys.exit(main())
