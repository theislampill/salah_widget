#!/usr/bin/env python3
"""Run source contracts with separate setup, execution, output and verdict state.

No provider/platform/pixel claim. See docs/state-contracts/R0017.md for schema
and compatibility. Each invocation requires a new receipt directory.
"""
from pathlib import Path
import argparse
import hashlib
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
SCIENTIFIC_INVENTORY_SCHEMA = 'salah-scientific-inventory/1'
SCIENTIFIC_EXPECT = ('run', 'skip', 'todo')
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
        specs.append((Path(filename).stem, argv, ('tests/' + filename, 'index.html', 'config.js'),
                      override.get('protocol', 'auto'), HISTORICAL.get(filename),
                      {key: override[key] for key in ('expectedCases',) if key in override}))
    if manifest:
        specs.extend(population_specs(manifest, out))
    if INSTRUMENT:
        specs.insert(0, (*INSTRUMENT, ('tests/test_native_regression_runner.py',
                      'tools/cp9/run_native_regressions.py'), 'unittest', None))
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
        # R0028 (owner decision 2026-12-01): every scientific command is compared with an
        # independent inventory; a population without one is a setup error, never discovery-relative.
        if (protocol == 'scientific' or 'scientificInventory' in entry) and (
                protocol != 'scientific' or not isinstance(entry.get('scientificInventory'), str)
                or entry['scientificInventory'] not in entry.get('inputs', [])):
            errors.append(str(name) + ': a scientific command requires scientificInventory, listed in its inputs')
        elif protocol == 'scientific':
            errors += [str(name) + ': ' + problem for problem in scientific_inventory_setup(root, entry['scientificInventory'])]
    for key in ('modules', 'exclusions'):
        for entry in manifest.get(key, []):
            if not isinstance(entry.get('path'), str) or not entry.get('reason') or (key == 'exclusions' and not entry.get('owner')):
                errors.append(key + ' entry needs path, reason' + (' and owner' if key == 'exclusions' else '') + ': ' + repr(entry))
    for name, override in manifest.get('protocols', {}).items():
        if (name.replace('.cjs', '') + '.cjs' not in NAMED or override.get('protocol') not in ('auto',) + EXTENDED_PROTOCOLS
                or override.get('protocol') == 'scientific'):
            errors.append('protocol override must name a NAMED command and a known protocol: ' + name)
        if override.get('protocol') == 'case-lines' and (type(override.get('expectedCases')) is not int or override['expectedCases'] < 1):
            errors.append(name + ': case-lines requires a positive declared expectedCases')
    return manifest, errors


def scientific_inventory_setup(root, relative):
    """Setup-time admission of an inventory: an existing, parseable file with nonempty member lists
    of well-formed identities. Membership itself is compared only with an actual run."""
    if not relative.strip() or Path(relative).is_absolute() or '..' in Path(relative).parts:
        return ['scientificInventory must be a nonblank repository-relative path']
    try:
        inventory = strict_json_text((root / relative).read_bytes().decode('utf-8'))
    except (OSError, UnicodeError, ValueError):
        return ['scientificInventory unreadable or not JSON: ' + relative]
    if not isinstance(inventory, dict) or inventory.get('schema') != SCIENTIFIC_INVENTORY_SCHEMA:
        return ['scientificInventory schema must be ' + SCIENTIFIC_INVENTORY_SCHEMA]
    problems = []
    if not isinstance(inventory.get('vendorTreeSha256'), str) or not re.fullmatch(r'[0-9a-f]{64}', inventory['vendorTreeSha256']):
        problems.append('scientificInventory lacks a vendor tree digest')
    for side in ('javascript', 'python'):
        entries = inventory.get(side)
        if not isinstance(entries, list) or not entries:
            problems.append('scientificInventory ' + side + ' list missing or empty')
        elif any(not isinstance(entry, dict) or scientific_inventory_key(side, entry) is None for entry in entries):
            problems.append('scientificInventory ' + side + ' has a malformed identity')
    return problems


def resolve(arg, out):
    replacements = {'{python}': sys.executable, '{receipt}': str(out) if out else '{receipt}'}
    for key, value in replacements.items():
        arg = arg.replace(key, value)
    return arg


def population_specs(manifest, out):
    specs = []
    for entry in manifest.get('commands', []):
        options = {key: entry[key] for key in ('env', 'timeout', 'expectedCases', 'resultsDir',
                                             'rowInventory', 'outOfPopulationCases', 'scientificInventory') if key in entry}
        if 'resultsDir' in options:
            options['resultsDir'] = resolve(options['resultsDir'], out)
        if entry.get('protocol') == 'scientific' and not entry.get('scientificInventory'):
            # A registered scientific command without its inventory is a setup error and is never launched.
            options['refusal'] = 'scientific command lacks the required independent inventory (setup error); not launched'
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
    directory.mkdir(parents=True, exist_ok=True)
    link, target = directory / 'symlink-probe', directory / 'symlink-target'
    target.write_text('probe', encoding='utf-8')
    try:
        link.symlink_to(target.name)
        available = True
    except OSError:
        available = False
    finally:
        for path in (link, target):
            try:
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


def _unittest_identity(line, continuation='', *, detail=False):
    """Decode the shared verbose identity form, independently of method prefix.

    TestCase, FunctionTestCase, DocTestCase and fixture holders all print a label
    followed by a parenthesized context. The optional suffix belongs to a
    subtest; descriptions and test diagnostics are separate stream material.
    """
    match = re.match(r'^[ \t]*([^\s()]+) \(([^\s()]*)\)(.*)$', line)
    if not match:
        return None
    label, context, rest = match.groups()
    # CPython emits identifiers, including dotted class/module paths and local
    # classes. FunctionTestCase can also display a lambda's __name__.
    if not all(part.isidentifier() or part in ('<locals>', '<lambda>')
               for name in (label, context) if name for part in name.split('.')):
        return None
    base = f'{label} ({context})'
    tail, suffix = None, ''
    if rest.startswith(' ... '):
        tail = rest[5:]
    elif rest == ' ...':
        tail = ''
    elif rest.startswith((' (', ' [')):
        suffix, separator, tail = rest.rpartition(' ... ')
        if not separator:
            suffix, tail = rest, None
    elif rest.strip():
        return None
    kind = 'fixture' if label in ('setUpClass', 'tearDownClass', 'setUpModule', 'tearDownModule') else 'case'
    if not (kind == 'fixture' or '.' in label or context.endswith('.' + label)):
        # Doctest prints the last component separately from the module path.
        # A bare "label (context)" needs a reporter continuation to identify it.
        description = 'Doctest: ' + '.'.join(filter(None, (context, label)))
        if tail is None and not detail and continuation.partition(' ... ')[0] != description:
            return None
    return {'name': base + suffix, 'base': base, 'parent': base if suffix else None,
            'kind': kind, 'tail': tail}


def _unittest_outcome(value):
    """An outcome is a reporter token, either inline or on its pending line."""
    if value is None:
        return None
    match = re.fullmatch(r'''(ok|FAIL|ERROR|expected failure|unexpected success|skipped ('.*'|".*"))[ \t]*''', value)
    if not match:
        return None
    token = match[1].rstrip(' \t')
    if token == 'ok':
        return 'pass', token, ''
    if token in ('FAIL', 'ERROR'):
        return 'fail', token, ''
    if token.startswith('skipped '):
        return 'not-executed', 'skipped', match[2].strip()
    if token == 'unexpected success':
        return 'pass', token, token
    return 'incomplete', token, token


def _unittest_exception_message(lines):
    """Keep the first exception line, not the last line of a multiline message."""
    traceback = [index for index, line in enumerate(lines)
                 if line.startswith('Traceback (most recent call last):')]
    candidates = lines[traceback[-1] + 1:] if traceback else lines
    for line in candidates:
        if line.strip() and not line.startswith((' ', '\t')) and not re.fullmatch(r'[-=]{60,}', line):
            return line
    return next((line.strip() for line in candidates if line.strip()
                 and not re.fullmatch(r'[-=]{60,}', line)), '')


def classify_unittest_output(text, protocol):
    """Observe verbose unittest events before reconciling one terminal run.

    A diagnostic may interrupt a pending reporter line. Only an observed result
    settles that start. The same identity/outcome grammar applies before and
    after the footer; neither a method-name whitelist nor a prior OK can settle
    a later observation. Failure facts survive an incomplete transcript.
    """
    lines = text.split('\n')
    records, issues, events = [], [], []
    issue_keys = set()

    def problem(code, kind, message):
        key = (code, message)
        if key not in issue_keys:
            issue_keys.add(key)
            issues.append({'code': code, 'kind': kind, 'message': message,
                           'source': 'unittest', 'discharge': None})

    totals, terminals = [], []
    for index, line in enumerate(lines):
        total = re.fullmatch(r'Ran (\d+) tests? in [\d.]+s', line)
        terminal = re.fullmatch(r'(OK|FAILED)(?: \(([^)]*)\))?[ \t]*', line)
        if total:
            totals.append((index, int(total[1])))
            events.append({'kind': 'total', 'line': index + 1, 'tests': int(total[1])})
        if terminal:
            detail = {}
            for part in filter(None, (terminal[2] or '').split(', ')):
                key, separator, value = part.partition('=')
                if not separator or not value.isdecimal() or key in detail:
                    problem('unittest.invalid_terminal_counts', 'integrity',
                            'unittest terminal has invalid or repeated counts')
                    continue
                detail[key] = int(value)
                if key not in ('failures', 'errors', 'skipped'):
                    problem('unittest.unsupported_terminal_count', 'incomplete',
                            'unittest terminal reports unsupported ' + key)
            terminals.append((index, terminal[1], detail))
            events.append({'kind': 'terminal', 'line': index + 1,
                           'status': terminal[1], 'counts': detail})
    if len(totals) != 1 or len(terminals) != 1:
        problem('unittest.terminal_population', 'incomplete',
                'expected one unittest count and terminal; observed ' + str(len(totals)) + ' and ' + str(len(terminals)))
    first_total = totals[0][0] if totals else None
    first_terminal = terminals[0][0] if terminals else None
    if len(totals) == len(terminals) == 1:
        if totals[0][0] >= terminals[0][0] or any(line.strip() for line in lines[totals[0][0] + 1:terminals[0][0]]):
            problem('unittest.footer_order', 'integrity', 'unittest count and result do not form one ordered footer')

    # Parse error blocks separately so stack/source lines cannot become starts or
    # outcomes. Their headers still use the very same identity decoder.
    blocks, covered = [], set()
    for index, line in enumerate(lines):
        if not re.fullmatch(r'={60,}', line) or index + 1 >= len(lines):
            continue
        header = re.match(r'^(FAIL|ERROR|UNEXPECTED SUCCESS): (.+)$', lines[index + 1])
        if not header:
            continue
        end = index + 2
        while end < len(lines) and not re.fullmatch(r'={60,}', lines[end]) and not re.fullmatch(r'Ran \d+ tests? in [\d.]+s', lines[end]):
            end += 1
        delimiter = next((position for position in range(index + 2, end)
                          if re.fullmatch(r'-{60,}', lines[position])), None)
        identity = _unittest_identity(header[2], detail=True)
        if identity is None or identity['tail'] is not None:
            identity = {'name': header[2], 'base': header[2], 'parent': None, 'kind': 'case', 'tail': None}
            problem('unittest.unrecognised_failure_identity', 'integrity',
                    'unittest failure identity is not a supported verbose record: ' + header[2])
        trace = lines[delimiter + 1:end] if delimiter is not None else []
        message = _unittest_exception_message(trace)
        if delimiter is None or (not message and header[1] != 'UNEXPECTED SUCCESS'):
            problem('unittest.incomplete_failure_detail', 'incomplete',
                    'unittest failure detail is incomplete for ' + identity['name'])
        blocks.append((index, header[1], identity, message))
        covered.update(range(index, end))
        events.append({'kind': 'failure-detail', 'line': index + 1, 'name': identity['name'],
                       'outcome': header[1], 'message': message})
        if first_total is not None and index > first_total:
            problem('unittest.observation_after_footer', 'incomplete',
                    'unittest failure detail follows the completed population: ' + identity['name'])

    active = pending = None

    def observe(identity, index):
        nonlocal active, pending
        owned.add(index)
        record = {key: identity[key] for key in ('name', 'base', 'parent', 'kind')}
        record.update(start=index, outcome=None, state=None, message='', detailed=False, children=[],
                      descriptionPending=identity['tail'] is None, diagnostics={})
        if identity['parent']:
            parent = active if active is not None and active['name'] == identity['parent'] else None
            if parent is None:
                problem('unittest.subtest_without_parent', 'integrity',
                        'unittest subtest lacks an active parent: ' + identity['name'])
            else:
                parent['children'].append(record)
        else:
            active = record
        records.append(record)
        pending = record
        event = {'kind': 'start', 'line': index + 1, 'name': record['name'], 'observationKind': record['kind']}
        if record['parent']:
            event['parent'] = record['parent']
        events.append(event)
        if first_total is not None and index > first_total:
            problem('unittest.observation_after_footer', 'incomplete',
                    'unittest observation follows the completed population: ' + record['name'])
        return record

    def settle(record, outcome, index):
        nonlocal pending
        owned.add(index)
        state, token, message = outcome
        if record is None:
            problem('unittest.outcome_without_start', 'integrity', 'unittest outcome has no pending start: ' + token)
            if state == 'fail':
                problem('unittest.unattributed_failure', 'failure', 'unittest reported unattributed ' + token)
            return
        if record['outcome'] is not None:
            problem('unittest.repeated_outcome', 'integrity', 'unittest observation has repeated outcomes: ' + record['name'])
            if state == 'fail' and record['state'] != 'fail':
                record.update(state='fail', outcome=token, message=message)
        else:
            record.update(state=state, outcome=token, message=message)
        events.append({'kind': 'outcome', 'line': index + 1, 'name': record['name'],
                       'outcome': token, 'state': state})
        if token == 'expected failure':
            problem('unittest.unsupported_outcome', 'incomplete',
                    'unittest reports expected failure without a failure detail for ' + record['name'])
        elif token == 'unexpected success':
            problem('unittest.unexpected_success', 'failure', 'unittest reports unexpected success for ' + record['name'])
        if first_terminal is not None and index > first_terminal:
            problem('unittest.observation_after_footer', 'incomplete',
                    'unittest outcome follows the terminal: ' + record['name'])
        pending = active if record['parent'] else None

    footer_lines = {index for index, _ in totals} | {index for index, _, _ in terminals}
    owned = set(covered) | footer_lines
    for index, line in enumerate(lines):
        if index in covered:
            continue
        if index in footer_lines:
            pending = None
            continue
        # getDescription writes the identity and its optional description as one
        # string separated by a newline. A description can itself look exactly
        # like an identity; the pending record owns that one continuation line.
        description = pending is not None and pending.pop('descriptionPending', False)
        if description:
            owned.add(index)
            events.append({'kind': 'description', 'line': index + 1, 'name': pending['name']})
        next_line = lines[index + 1] if index + 1 < len(lines) else ''
        identity = None if description else _unittest_identity(line, next_line)
        if identity is not None:
            record = observe(identity, index)
            outcome = _unittest_outcome(identity['tail'])
            if outcome:
                settle(record, outcome, index)
            elif identity['tail']:
                record['diagnostics'][index] = identity['tail']
                events.append({'kind': 'diagnostic', 'line': index + 1, 'name': record['name']})
            continue
        outcome = _unittest_outcome(line)
        if outcome is None and description and ' ... ' in line:
            outcome = _unittest_outcome(line.rsplit(' ... ', 1)[1])
        if outcome:
            settle(pending, outcome, index)
        elif pending is not None and not description and (first_total is None or index < first_total) and line.strip():
            pending['diagnostics'][index] = None  # Entire line, rather than the suffix of a start.
            events.append({'kind': 'diagnostic', 'line': index + 1, 'name': pending['name']})

    # Attach a detail to one actual observation. Do not replace an earlier pass
    # or invent a start when the verbose observation was absent.
    for index, token, identity, message in blocks:
        expected = 'unexpected success' if token == 'UNEXPECTED SUCCESS' else token
        candidates = [record for record in records if record['name'] == identity['name']
                      and record['outcome'] == expected and not record['detailed']]
        if candidates:
            record = candidates[0]
        else:
            record = {key: identity[key] for key in ('name', 'base', 'parent', 'kind')}
            record.update(start=None, outcome=expected, state='pass' if token == 'UNEXPECTED SUCCESS' else 'fail',
                          message='', detailed=False, children=[], diagnostics={})
            records.append(record)
            problem('unittest.failure_without_observation', 'integrity',
                    'unittest failure detail has no matching terminal observation: ' + identity['name'])
        record.update(message=message or record['message'], detailed=True)
        if token == 'UNEXPECTED SUCCESS':
            problem('unittest.unexpected_success', 'failure', 'unittest reports unexpected success for ' + record['name'])

    cases, residual_fragments = [], {}
    roots = [record for record in records if record['start'] is not None and record['parent'] is None
             and record['kind'] == 'case']
    for record in records:
        settled_by_children = record['children'] and all(child['state'] in ('fail', 'not-executed') for child in record['children'])
        if record['outcome'] is not None or settled_by_children:
            owned.update(record['diagnostics'])
        else:
            # An unfinished start cannot claim a traceback. A start and an
            # unowned traceback header can share one physical line.
            residual_fragments.update({index + 1: fragment for index, fragment in record['diagnostics'].items()
                                       if fragment is not None})
        if record['state'] is None:
            if settled_by_children:
                continue  # Child observations resolve the parent; they own the leaf outcomes.
            record.update(state='incomplete', message='unittest observation started without a terminal outcome')
            problem('unittest.unfinished_observation', 'incomplete', record['name'] + ': ' + record['message'])
        if record['state'] == 'fail' and not record['detailed']:
            record['message'] = record['message'] or 'unittest reported ' + str(record['outcome'])
            problem('unittest.missing_failure_detail', 'incomplete', 'unittest failure detail missing for ' + record['name'])
        case = {'name': record['name'], 'state': record['state'], 'message': record['message'],
                'kind': record['kind'], 'source': 'unittest'}
        if record['parent']:
            case['parent'] = record['parent']
        cases.append(case)

    observed = {field: sum(record['outcome'] == token for record in records)
                for field, token in (('failures', 'FAIL'), ('errors', 'ERROR'), ('skipped', 'skipped'))}
    if len(totals) == len(terminals) == 1:
        total, terminal = totals[0], terminals[0]
        if total[1] != len(roots):
            problem('unittest.test_count_mismatch', 'integrity',
                    'unittest Ran ' + str(total[1]) + ' tests but observed ' + str(len(roots)) + ' parent starts')
        for field, actual in observed.items():
            if terminal[2].get(field, 0) != actual:
                problem('unittest.outcome_count_mismatch', 'integrity',
                        'unittest terminal ' + field + ' disagrees with observed outcomes')
        if (terminal[1] == 'OK') != (not observed['failures'] and not observed['errors']):
            problem('unittest.terminal_state_mismatch', 'integrity', 'unittest terminal state disagrees with observed failures')
    if not records:
        problem('unittest.empty_population', 'incomplete', 'no named unittest observations were emitted')
    counts = {'tests': totals[0][1] if len(totals) == 1 else len(roots), 'startedTests': len(roots),
              'passCases': sum(case['state'] == 'pass' for case in cases),
              'failCases': sum(case['state'] == 'fail' for case in cases),
              'notExecutedCases': sum(case['state'] == 'not-executed' for case in cases),
              'incompleteCases': sum(case['state'] == 'incomplete' for case in cases),
              'cancelledCases': sum(case['state'] == 'cancelled' for case in cases), **observed}
    output = extended_result(protocol, cases, not issues,
                             'complete unittest terminal' if not issues else 'unittest completion not proved')
    if protocol == 'unittest' and not issues:
        output['counts'] = {'tests': counts['tests']}
    output['ownedLines'] = [index + 1 for index in owned]
    output['residualFragments'] = residual_fragments
    output = conserve_output(text, output, issues)
    output['evidence'].update(events=sorted(events, key=lambda event: event['line']), summary=counts)
    return output


def unittest_evidence(text):
    evidence = classify_unittest_output(text, 'unittest-cases')['evidence']
    return dict(evidence, counts=evidence['summary'])


def unittest_cases(text):
    evidence = unittest_evidence(text)
    return evidence['cases'], evidence['complete']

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
        for line in text.splitlines():
            try:
                value = strict_json_text(line)
            except ValueError:
                if line.lstrip().startswith(('{', '[', '"')):
                    issues.append('invalid or duplicate-key JSON line')
                continue
            if not isinstance(value, dict):
                issues.append('JSON line is not an object')
                continue
            if isinstance(value.get('summary'), dict):
                summaries.append(value['summary'])
                claims += [{'source': 'json-lines', 'status': status}
                           for status in (value.get('status'), value['summary'].get('status')) if status is not None]
            elif isinstance(value.get('name'), str) and value['name'] and value.get('status') in ('PASS', 'FAIL', 'INCOMPLETE'):
                if summaries:
                    issues.append('case record follows JSON terminal summary')
                cases.append({'name': value['name'], 'state': {'PASS': 'pass', 'FAIL': 'fail', 'INCOMPLETE': 'incomplete'}[value['status']],
                              'message': first_line(value.get('error'))})
            else:
                issues.append('unknown JSON case record')
        names = [case['name'] for case in cases]
        summary = summaries[0] if len(summaries) == 1 else {}
        complete = (not issues and bool(cases) and len(summaries) == 1
                    and len(names) == len(set(names)) and type(summary.get('cases')) is int
                    and summary['cases'] == len(cases) and type(summary.get('failed')) is int
                    and summary['failed'] == sum(case['state'] == 'fail' for case in cases)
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
            return extended_result('scientific', [], False, 'scientific results.json not produced')
        if not isinstance(receipt, dict):
            return extended_result('scientific', [], False, 'invalid scientific receipt object')
        rows = receipt.get('commands')
        names = ['viewer-build', 'scientific-js', 'scientific-python']
        if not isinstance(rows, list) or len(rows) != len(names):
            return extended_result('scientific', [], False, 'invalid scientific receipt commands list')
        for index, (row, name) in enumerate(zip(rows, names)):
            if not isinstance(row, dict) or row.get('name') != name:
                return extended_result('scientific', [], False, f'invalid scientific receipt commands[{index}] for {name}')
            if type(row.get('exitCode')) is not int:
                return extended_result('scientific', [], False, f'invalid scientific receipt {name}.exitCode: expected an integer')
        cases, issues, child_issues = [], [], []
        sources = [{'name': 'scientific/results.json', 'sha256': hashlib.sha256(receipt_bytes).hexdigest()}]
        if options.get('invocation') is not None:
            if receipt.get('invocation') != options['invocation']:
                issues.append('scientific receipt does not belong to the current invocation')
            if receipt.get('outputDirectory') != str(directory.resolve()):
                issues.append('scientific receipt output directory disagrees with the consumed directory')
        oracle_unchanged = receipt.get('oracleUnchanged') is True
        expected_status = 'PASS' if oracle_unchanged and all(row['exitCode'] == 0 for row in rows) else 'FAIL'
        if not oracle_unchanged:
            issues.append('scientific receipt incomplete or oracle changed')
        if receipt.get('status') != expected_status:
            issues.append('scientific summary status disagrees with child exits or oracle check')
        expected_stdout = [f"{row['name']} {row['exitCode']}" for row in rows]
        if text.splitlines() != expected_stdout:
            issues.append('scientific wrapper stdout disagrees with receipt child exits')
        js_terminal = {'exitCode': rows[1]['exitCode'], 'counts': {}}
        python_terminal = {'exitCode': rows[2]['exitCode'], 'counts': {}}
        logs, python_cases = {}, None
        for row in rows:
            log_name = row['name'] + '.log'
            try:
                log_data = (directory / log_name).read_bytes()
                log = decode_command_log(log_data)
            except (OSError, UnicodeError):
                issues.append('scientific child log unavailable or not valid UTF-8: ' + log_name)
                continue
            log_sha256 = hashlib.sha256(log_data).hexdigest()
            logs[row['name']] = log
            sources.append({'name': 'scientific/' + log_name, 'sha256': log_sha256})
            if options.get('invocation') is not None and row.get('logSha256') != log_sha256:
                issues.append('scientific child log differs from the current receipt: ' + log_name)
            if row['name'] == 'viewer-build':
                cases.append({'name': 'viewer-build', 'state': 'pass' if row['exitCode'] == 0 else 'fail',
                              'message': 'exit ' + str(row['exitCode']), 'kind': 'process'})
                if row['exitCode'] != 0:
                    issues.append('scientific builder failed independently of test assertions')
                continue
            if row['name'] == 'scientific-js':
                tap = classify_output(log, 'auto')
                child_issues += [dict(issue, source='scientific-js') for issue in tap['evidence']['issues']]
                js_terminal['counts'] = tap['counts']
                if tap['counts'].get('cancelled'):
                    issues.append('scientific JavaScript TAP contains cancelled cases')
                    continue
                if tap.get('setupFailure'):
                    js_terminal['setupFailure'] = tap['setupFailure']
                    issues.append('scientific JavaScript TAP reports setup failure')
                    continue
                if not tap['complete']:
                    issues.append('scientific JavaScript TAP incomplete: ' + tap['reason'])
                if row['exitCode'] != (1 if tap['counts'].get('fail') else 0):
                    issues.append('scientific JavaScript TAP disagrees with child exit code ' + str(row['exitCode']))
                sub = extract_cases(log, tap)
            else:
                python_output = classify_extended(log, 'unittest-cases', {})
                child_issues += [dict(issue, source='scientific-python') for issue in python_output['evidence']['issues']]
                sub = python_cases = python_output['cases']
                python_terminal['counts'] = python_output['counts']
                if not python_output['complete']:
                    issues.append('scientific Python log incomplete')
                if row['exitCode'] != (1 if python_terminal['counts']['failCases'] else 0):
                    issues.append('scientific Python log disagrees with child exit code ' + str(row['exitCode']))
            cases += [dict(case, name=row['name'] + ': ' + case['name']) for case in sub]
        membership = None
        if options.get('scientificInventory') is not None:
            # R0028 (owner decision 2026-12-01): the run is compared with an independent, versioned
            # inventory of expected tests. A mismatch is an integrity issue with no discharge, so
            # reconcile_outcomes() withholds completion and no declaration can credit the command.
            membership = reconcile_scientific_inventory(directory, receipt, rows, logs, python_cases, options)
            sources += membership.pop('sources')
            for problem in membership['problems']:
                issues.append('scientific inventory: ' + problem)
                child_issues.append(evidence_issue('scientific-inventory-mismatch', problem, kind='integrity',
                                                   source='scientific-inventory'))
        reason = '; '.join(issues) if issues else 'complete scientific receipt and logs'
        return dict(extended_result('scientific', cases, not issues, reason),
                    scientificJs=js_terminal, scientificPython=python_terminal, sources=sources, issues=child_issues,
                    scientificInventory=membership)
    raise ValueError('unknown extended protocol ' + str(protocol))


def tap_title(name):
    """The Node TAP reporter's rendering of a test name.

    Node (lib/internal/test_runner/reporter/tap.js tapEscape) escapes \\b \\f \\t \\n \\r \\v,
    then doubles every backslash (including those it just wrote), then escapes '#'.
    """
    controls = str.maketrans(dict(zip('\b\f\t\n\r\v', (r'\b', r'\f', r'\t', r'\n', r'\r', r'\v'))))
    return name.translate(controls).replace('\\', '\\\\').replace('#', r'\#')


def scientific_js_key(file, path):
    """Structural JavaScript identity: the file and the exact title path, JSON-encoded so that a
    title containing ' > ' can never alias a nested path (review finding, R0028)."""
    return file + ' :: ' + json.dumps(list(path), ensure_ascii=False)


def scientific_js_membership(identities_text, tap_text):
    """Observed JavaScript membership: the identity reporter's records of the same TAP run."""
    problems, observed, mirror = [], [], []
    lines = identities_text.split('\n')
    if lines and lines[-1] == '':
        lines.pop()
    for number, line in enumerate(lines, 1):
        try:
            item = strict_json_text(line)
        except ValueError:
            problems.append(f'identity record {number} is not a JSON object')
            continue
        path = item.get('path') if isinstance(item, dict) else None
        if (not isinstance(item, dict) or not isinstance(item.get('file'), str) or not item['file']
                or not isinstance(path, list) or not path or not all(isinstance(part, str) for part in path)
                or type(item.get('nesting')) is not int or item['nesting'] != len(path) - 1
                or item.get('status') not in ('pass', 'fail')
                or any(type(item.get(key)) not in (bool, str) for key in ('skip', 'todo'))):
            problems.append(f'identity record {number} is malformed')
            continue
        status = 'skip' if item['skip'] is not False else 'todo' if item['todo'] is not False else 'run'
        observed.append({'id': scientific_js_key(item['file'], path), 'container': item['file'], 'status': status,
                         'file': item['file'], 'path': list(path)})
        mirror.append((item['nesting'], tap_title(path[-1]), item['status'] == 'pass'))
    record = re.compile(r'^( *)(ok|not ok) (\d+)(?: - )?([^\n]*)$')
    tap = [(len(match[1]) // 4, match[4].partition(' # ')[0], match[2] == 'ok')
           for match in map(record.fullmatch, tap_text.split('\n')) if match]
    if mirror != tap:
        problems.append(f'identity records ({len(mirror)}) disagree with the TAP records of the same run ({len(tap)})')
    return observed, problems


def scientific_python_membership(cases):
    """Observed Python membership from verbose unittest identities (module.Class.method).

    The verbose reporter prints a subTest only when it fails; a failing subTest
    line is attributed to its method, never counted as a separate member.
    """
    problems, observed, seen = [], [], {}
    for case in cases or []:
        match = re.fullmatch(r'([^\s()]+) \(([^\s()]+)\)( [(\[].*)?', case['name'])
        context = match[2] if match else ''
        if not match or not context.endswith('.' + match[1]) or context.count('.') < 2:
            observed.append({'id': '<unrecognised> ' + case['name'], 'container': '', 'status': 'run'})
            continue
        status = 'skip' if case['state'] == 'not-executed' else 'run'
        member = seen.get(context)
        if member is None:
            member = seen[context] = {'id': context, 'container': context.rpartition('.')[0], 'status': status}
            observed.append(member)
        if match[3]:
            continue  # A reported subTest belongs to its method.
        if member.get('reported'):
            observed.append({'id': context, 'container': member['container'], 'status': status})
            continue  # The same method reported twice is a duplicated identity.
        member.update(status=status, reported=True)
    return [{key: value for key, value in item.items() if key != 'reported'} for item in observed], problems


def scientific_inventory_key(side, entry):
    if side == 'javascript':
        if (isinstance(entry.get('file'), str) and entry['file'] and isinstance(entry.get('path'), list) and entry['path']
                and all(isinstance(part, str) for part in entry['path'])):
            return scientific_js_key(entry['file'], entry['path'])
    elif all(isinstance(entry.get(key), str) and entry[key] for key in ('module', 'class', 'method')):
        return '.'.join((entry['module'], entry['class'], entry['method']))
    return None


def compare_scientific_inventory(inventory, observed, vendor_sha256, capabilities):
    """Every difference between the inventory and the observed run, each naming the identity."""
    if not isinstance(inventory, dict) or inventory.get('schema') != SCIENTIFIC_INVENTORY_SCHEMA:
        return ['inventory schema must be ' + SCIENTIFIC_INVENTORY_SCHEMA]
    problems = []
    if inventory.get('vendorTreeSha256') != vendor_sha256:
        problems.append(f"inventory vendor tree {inventory.get('vendorTreeSha256')} differs from the run's {vendor_sha256}; "
                        'review and regenerate with tools/cp9/scientific_inventory.py --write')
    for side in ('javascript', 'python'):
        entries = inventory.get(side)
        if not isinstance(entries, list) or not entries:
            problems.append(side + ': inventory list missing or empty')
            continue
        expected = {}
        for entry in entries:
            key = scientific_inventory_key(side, entry) if isinstance(entry, dict) else None
            policy_ok = (key is not None and entry.get('expect') in SCIENTIFIC_EXPECT
                         and set(entry) <= {'file', 'path', 'module', 'class', 'method', 'expect', 'skipWhen', 'skipReason'}
                         and (entry.get('skipWhen') is None or (entry['skipWhen'] in CONDITIONS and entry['expect'] == 'run')))
            if not policy_ok:
                problems.append(side + ': malformed inventory entry ' + json.dumps(entry, sort_keys=True)[:200])
            elif key in expected:
                problems.append(side + ': inventory lists identity twice: ' + key)
            else:
                expected[key] = entry
        counts = {}
        for item in observed[side]:
            counts[item['id']] = counts.get(item['id'], 0) + 1
        problems += [f'{side}: duplicated identity observed {count} times: {key}' for key, count in counts.items() if count > 1]
        missing = [key for key in expected if key not in counts]
        extra = [item for item in observed[side] if item['id'] not in expected]
        problems += [side + ': missing expected test: ' + key for key in missing]
        problems += [side + ': unexpected extra test: ' + item['id'] for item in extra]
        for key in missing:
            container = key.split(' :: ')[0] if side == 'javascript' else key.rpartition('.')[0]
            problems += [f"{side}: renamed test? {key} -> {item['id']}" for item in extra if item['container'] == container]
        for item in observed[side]:
            entry = expected.get(item['id'])
            if entry is None:
                continue
            want = entry['expect']
            if entry.get('skipWhen') is not None:
                if not isinstance(capabilities, dict) or type(capabilities.get(entry['skipWhen'])) is not bool:
                    problems.append(f"{side}: host condition {entry['skipWhen']} unknown for {item['id']}")
                    continue
                want = 'skip' if capabilities[entry['skipWhen']] else 'run'
            if item['status'] != want:
                problems.append(f"{side}: skip status changed for {item['id']}: expected {want}, observed {item['status']}")
    return problems


def reconcile_scientific_inventory(directory, receipt, rows, logs, python_cases, options):
    """Observe membership from the actual run and compare it with the maintained inventory."""
    problems, sources = [], []
    path = Path(options.get('scientificInventoryPath') or options['scientificInventory'])
    try:
        data = path.read_bytes()
        inventory = strict_json_text(data.decode('utf-8'))
        sources.append({'name': options['scientificInventory'], 'sha256': hashlib.sha256(data).hexdigest()})
    except (OSError, UnicodeError, ValueError):
        inventory = None
    observed = {'javascript': [], 'python': []}
    identities_sha256 = rows[1].get('identitiesSha256')
    try:
        identities = (directory / 'scientific-js.identities.jsonl').read_bytes()
    except OSError:
        identities = None
    if identities is None or not isinstance(identities_sha256, str):
        problems.append('scientific-js identity records unavailable')
    elif hashlib.sha256(identities).hexdigest() != identities_sha256:
        problems.append('scientific-js identity records differ from the current receipt')
    elif 'scientific-js' not in logs:
        problems.append('scientific-js TAP log unavailable for identity reconciliation')
    else:
        sources.append({'name': 'scientific/scientific-js.identities.jsonl', 'sha256': identities_sha256})
        try:
            observed['javascript'], found = scientific_js_membership(identities.decode('utf-8'), logs['scientific-js'])
            problems += found
        except UnicodeError:
            problems.append('scientific-js identity records are not valid UTF-8')
    if python_cases is None:
        problems.append('scientific-python identities unavailable')
    else:
        observed['python'], found = scientific_python_membership(python_cases)
        problems += found
    vendor = receipt.get('vendorTreeSha256')
    if not isinstance(vendor, str) or not re.fullmatch(r'[0-9a-f]{64}', vendor):
        problems.append('scientific receipt lacks the vendor tree digest')
    if inventory is None:
        problems.append('scientific inventory unreadable: ' + options['scientificInventory'])
    else:
        problems += compare_scientific_inventory(inventory, observed, vendor, options.get('capabilities'))
    return {'inventory': options['scientificInventory'], 'vendorTreeSha256': vendor,
            'expected': {side: len(inventory[side]) if isinstance(inventory, dict) and isinstance(inventory.get(side), list)
                         else None for side in ('javascript', 'python')},
            'observed': {side: len(observed[side]) for side in observed},
            'problems': problems, 'sources': sources}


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


def process_failure_issues(lines, barriers):
    """Observe crash reports outside adapter-owned text, independently of exit codes."""
    node_event = re.compile(r'^ *# (?:Error|Warning): .* triggered (?:an? )?(?:uncaughtException|unhandledRejection) event\b')
    fatal = re.compile(r'^(?:UnhandledPromiseRejection:|\(node:\d+\) UnhandledPromiseRejectionWarning:|'
                       r'uncaughtException:|unhandledRejection:|Uncaught\b|'
                       r'(?:ERROR|FATAL(?: ERROR)?):|\(Use `node --trace-uncaught \.\.\.`)')
    js_frame = re.compile(r'^ {4}at .+(?::\d+:\d+\)?|<anonymous>)$')
    error_header = re.compile(r'^[\w.$]+(?: \[[A-Z0-9_]+\])?:')
    node_version = re.compile(r'^Node\.js v\d+\.\d+\.\d+\S*$')
    traceback = 'Traceback (most recent call last):'
    traceback_message, last_content = None, None
    for index, line in enumerate(lines):
        previous = last_content
        if line.strip():
            last_content = index
        if line in barriers or index == traceback_message:
            continue  # The line belongs to a setup barrier or a reported traceback.
        message, report_line, code = None, index, 'unowned-fatal-report'
        if line == traceback:
            end = index + 1
            while end < len(lines) and lines[end].startswith((' ', '\t')):
                end += 1
            detail = lines[end] if end < len(lines) else ''
            if detail in barriers:
                continue
            if error_header.match(detail):
                traceback_message = end  # The exception line belongs to this report.
            message, code = detail or line, 'unowned-traceback'
        elif line == '  + Exception Group ' + traceback:
            end = index + 1
            while end < len(lines) and lines[end].startswith('  |   '):
                end += 1
            detail = lines[end].removeprefix('  | ') if end < len(lines) else ''
            message, code = detail or line.strip(), 'unowned-traceback'
        elif node_event.match(line) or fatal.match(line):
            message = line.strip()
        elif js_frame.match(line) and index and not js_frame.match(lines[index - 1]):
            # An Error: line alone can be an ordinary diagnostic. Corroborate
            # it with the first JS frame, outside any owned diagnostic block.
            head = index - 1
            while head >= 0 and lines[head].strip() and not js_frame.match(lines[head]):
                if error_header.match(lines[head]):
                    if lines[head] not in barriers and not fatal.match(lines[head]):
                        message, report_line = lines[head], head
                    break
                head -= 1
        elif node_version.match(line) and previous is not None:
            # With stackTraceLimit=0 Node can print a bracketed error and the
            # runtime footer, with no frames after the error heading.
            detail = lines[previous].removeprefix('[')
            if detail.endswith(']') and error_header.match(detail):
                message, report_line = detail, previous
        if message:
            yield dict(evidence_issue(code, message, kind='failure', source='process'), line=report_line + 1)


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
        if case['state'] == 'fail' and case['kind'] not in ('hook', 'fixture', 'process') and SETUP_MARKER in case['message']:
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
    issues.extend(process_failure_issues(residual_lines, set(barriers)))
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
    if output['status'] == 'FAIL' and not any(case['state'] == 'fail' for case in cases):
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
                          'ambiguousTitles': sorted({name for name in names if names.count(name) > 1}),
                          'sources': [{'name': 'normalized-stdout', 'sha256': hashlib.sha256(text.encode('utf-8')).hexdigest()}]
                                     + output.get('sources', [])}
    return output


def classify_output(text, protocol='auto'):
    if protocol == 'unittest':
        return classify_unittest_output(text, protocol)
    return conserve_output(text, parse_standard_output(text, protocol))


def classify_extended(text, protocol, options):
    if protocol == 'unittest-cases':
        return classify_unittest_output(text, protocol)
    return conserve_output(text, parse_extended_output(text, protocol, options))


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
    setup_exit = bool(model.get('barriers')) and row['execution']['returnCode'] is not None and row['execution']['returnCode'] >= 0
    failure = (bool(row.get('rowPopulationError')) or any(case['state'] == 'fail' for case in cases)
               or any(issue['kind'] == 'failure' for issue in issues)
               or (row['execution']['state'] == 'exited' and row['execution']['returnCode'] != 0 and not setup_exit))
    status = 'FAIL' if failure else 'INCOMPLETE'
    ordinary_exit = row['execution']['state'] == 'exited' and row['execution']['returnCode'] in (0, 1)
    hard_stop = (not ordinary_exit or row.get('interrupted') or row.get('rowPopulationError')
                 or output.get('logReadError') or output.get('logEvidenceError'))
    complete = bool(model['complete'] and not issues)
    if hard_stop or not complete or row['setup']['status'] != 'READY':
        report['notAdjudicated'] = [entry['id'] for entry in applicable]
        report['unexpectedFail'] = [{'case': case['name'], 'message': case['message'][:300], 'entryMismatch': []}
                                    for case in cases if case['state'] == 'fail'
                                    and (case['source'] == 'wrapper' or case['kind'] != 'case')]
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
    status = 'FAIL' if row['status'] == 'FAIL' else 'INCOMPLETE'
    row.update(status=status, reason=reason)
    output = row['output']
    if output['status'] != 'FAIL':
        output.update(status='INCOMPLETE', executionProven=False)
    output.update(complete=False, reason=reason, logEvidenceError=reason)
    if 'outOfPopulationCases' in row:
        row.update(outOfPopulationCases=None, outOfPopulationCount=None, outOfPopulationReason=reason)
    report['notAdjudicated'] = [entry['id'] for entry in applicable]
    return row


def adjudicate(row, out, entries, capabilities):
    """Verify retained bytes, then commit exactly one reconciled ledger decision."""
    applicable = applicable_entries(row, entries, capabilities)
    report = ledger_report()
    row['ledger'] = report
    if row['status'] in ('HISTORICAL_EXCLUDED', 'NOT_APPLICABLE'):
        return row
    output = row['output']
    if output.get('logReadError'):
        report['notAdjudicated'] = [entry['id'] for entry in applicable]
        return row
    try:
        data = (out / row['log']).read_bytes()
    except OSError:
        return refuse_log_evidence(row, report, applicable, 'retained log unavailable during ledger adjudication')
    observed_sha256 = row.get('logSha256')
    if observed_sha256 is not None and hashlib.sha256(data).hexdigest() != observed_sha256:
        return refuse_log_evidence(row, report, applicable, 'retained log differs from classified evidence')
    # No parser is called here: identities, messages, starts, summaries and
    # independent errors all belong to the one captured evidence model.
    status, reason, report = reconcile_outcomes(row, applicable)
    row.update(status=status, reason=reason, ledger=report)
    return row


def command_env(out, name, options, protocol):
    """Children inherit the environment, with temporary files bound inside the receipt (R0028 G-17)."""
    temp = out / 'tmp' / name
    temp.mkdir(parents=True, exist_ok=True)
    environment = dict(os.environ, **options.get('env', {}), TMP=str(temp), TEMP=str(temp), TMPDIR=str(temp))
    if protocol in ('unittest', 'unittest-cases', 'scientific'):
        # Reporter and diagnostics share a log. Prevent buffered test stdout
        # from appearing after the reporter's outcome or footer.
        environment['PYTHONUNBUFFERED'] = '1'
    if options.get('invocation') is not None:
        environment['NATIVE_REGRESSION_INVOCATION'] = options['invocation']
    return environment


def execute_command(root, out, spec, timeout, stop_reason=None, capabilities=None):
    name, argv, _, protocol, disposition = spec[:5]
    options = dict(spec[5]) if len(spec) > 5 else {}
    if protocol == 'scientific':
        options['invocation'] = str(uuid.uuid4())
        if options.get('scientificInventory') is not None:
            options['scientificInventoryPath'] = str(Path(root) / options['scientificInventory'])
            options['capabilities'] = (capabilities if capabilities is not None
                                       else probe_capabilities(out / 'tmp' / ('capabilities-' + name)))
    scoped = scope_requested(options)
    omitted, scope_reason = None, None
    timeout = options.get('timeout', timeout)
    log = out / (name + '.log')
    row = {'name': name, 'command': list(argv), 'exitCode': None, 'seconds': 0.0, 'boundSeconds': timeout,
           'counts': {}, 'log': log.name, 'explicitExclusions': [], 'caseExclusions': [], 'status': 'INCOMPLETE',
           'execution': {'state': 'not-started', 'returnCode': None}, 'lifecycle': ['selected']}
    row['setup'] = check_setup(root, spec)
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
    elif stop_reason or options.get('refusal') or row['setup']['status'] != 'READY':
        row['reason'] = stop_reason or options.get('refusal') or row['setup']['reason']
    else:
        row['lifecycle'].append('running')
        started_elapsed = time.monotonic()
        with log.open('w', encoding='utf-8') as stream:
            try:
                child = subprocess.run(list(argv), cwd=root, stdout=stream, stderr=subprocess.STDOUT,
                                       timeout=timeout, env=command_env(out, name, options, protocol))
                row['exitCode'] = child.returncode
                row['execution'] = {'state': 'exited', 'returnCode': child.returncode}
            except subprocess.TimeoutExpired:
                row['exitCode'] = 124  # Compatibility sentinel, not an observed return code.
                row['execution']['state'] = 'timed-out'
                row['reason'] = 'child exceeded ' + str(timeout) + ' second bound; completion unproved'
            except OSError as error:
                row['exitCode'] = 127
                row['execution']['state'] = 'launch-failed'
                row['reason'] = str(error)
                stream.write('\nRUNNER launch-failed: ' + str(error) + '\n')
            except KeyboardInterrupt:
                row['exitCode'] = 130
                row['execution']['state'] = 'cancelled'
                row['reason'] = 'invocation cancelled; completion unproved'
        row['seconds'] = time.monotonic() - started_elapsed
        row['lifecycle'].append(row['execution']['state'])
        output = output_result('unparsed')
        try:
            try:
                data = log.read_bytes()
                row['logSha256'] = hashlib.sha256(data).hexdigest()
                text = decode_command_log(data)
            except UnicodeError:
                text = ''
                output = output_result('unparsed', reason='output is not valid UTF-8; raw log retained')
                output['logReadError'] = True
            except OSError:
                text = ''
                reason = 'retained log unavailable during output classification'
                output = output_result('unparsed', reason=reason)
                output.update(logReadError=True, logEvidenceError=reason)
            else:
                output = (classify_extended(text, protocol, options) if protocol in EXTENDED_PROTOCOLS
                          else classify_output(text, protocol))
                if 'evidence' in output:
                    output['evidence']['sources'][0] = {'name': log.name, 'sha256': row['logSha256']}
                    if options.get('invocation') is not None:
                        output['evidence']['invocation'] = options['invocation']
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


def run(root, out, *, selected=None, timeout=180):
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
    capabilities = probe_capabilities(out / 'tmp' / 'runner-capabilities')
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
        # R0028 review 2, finding 4: fail closed. A scientific command never launches while any
        # population/ledger setup error is present (no partially validated run, no KeyError).
        refusal = stop_reason or ('scientific command not launched: setup errors present' if spec[3] == 'scientific' and setup_errors else None)
        row = execute_command(root, out, spec, timeout, refusal, capabilities)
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
    args = parser.parse_args(argv)
    try:
        result = run(args.root, args.output, selected=args.select, timeout=args.timeout)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print('VERDICT', result.get('verdict', result['status']), flush=True)
    # 0 PASS; 3 PASS_WITH_DECLARED_FAILURES (never reported as PASS); 1 otherwise.
    return 0 if result['status'] == 'PASS' else 3 if result['status'] == DECLARED else 1


if __name__ == '__main__':
    sys.exit(main())
