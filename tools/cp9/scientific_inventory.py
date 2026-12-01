"""Compare runtime scientific membership with an independent versioned inventory.

The official Node TestsStream and unittest callback identities are authoritative;
human log spellings never establish membership. Verification does not change the
inventory. A deliberate --write preserves existing disposition policies and prints
the exact change; it is not an approval or a scientific qualification verdict.
"""
from collections import Counter
from pathlib import Path, PurePosixPath
import argparse
import difflib
import hashlib
import importlib.util
import json
import re
import runpy
import sys
import tempfile


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SCHEMA = 'salah-scientific-inventory/2'
INVENTORY = 'tests/scientific-inventory.json'
CONDITIONS = ('symlink-unavailable',)
EXPECT = ('run', 'skip', 'todo')
_runtime_path = HERE / 'runtime_evidence.py'
_runtime_spec = importlib.util.spec_from_file_location('inventory_runtime_evidence', _runtime_path)
runtime_evidence = importlib.util.module_from_spec(_runtime_spec)
exec(compile(_runtime_path.read_bytes(), str(_runtime_path), 'exec'), runtime_evidence.__dict__)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def _json(value):
    # JSON's ASCII representation retains every UTF-16 lone surrogate, and also
    # distinguishes it from a literal backslash-u sequence or replacement glyph.
    return json.dumps(value, ensure_ascii=True, separators=(',', ':'))


def _positive(value):
    return type(value) is int and value > 0


def _file(value):
    return (isinstance(value, str) and bool(value) and '\0' not in value
            and not PurePosixPath(value).is_absolute()
            and all(part not in ('', '.', '..') for part in value.split('/')))


def _python_id(entry):
    explicit = entry.get('testId')
    if 'testId' in entry:
        return explicit if isinstance(explicit, str) and explicit else None
    if all(isinstance(entry.get(key), str) and entry[key] for key in ('module', 'class', 'method')):
        return '.'.join(entry[key] for key in ('module', 'class', 'method'))
    return None


def inventory_key(side, entry):
    """Unambiguous machine key, separate from ledger and diagnostic display."""
    if not isinstance(entry, dict) or not _positive(entry.get('occurrence', 1)):
        return None
    if side == 'javascript':
        path = entry.get('path')
        if _file(entry.get('file')) and isinstance(path, list) and path and all(isinstance(p, str) for p in path):
            return _json([side, entry['file'], path, entry.get('occurrence', 1)])
    elif side == 'python':
        test_id, observation = _python_id(entry), entry.get('observation', 'test')
        if test_id is None or observation not in ('test', 'subtest', 'fixture'):
            return None
        parent = None
        if observation == 'subtest':
            if (not isinstance(entry.get('parentTestId'), str) or not entry['parentTestId']
                    or not _positive(entry.get('parentOccurrence'))):
                return None
            parent = [entry['parentTestId'], entry['parentOccurrence']]
        return _json([side, observation, test_id, parent, entry.get('occurrence', 1)])
    return None


def _label(side, entry):
    if side == 'javascript':
        label = entry['file'] + ' :: ' + json.dumps(entry['path'], ensure_ascii=True)
    else:
        label = _python_id(entry)
        if entry.get('observation') == 'subtest':
            label += ' [subtest of ' + entry['parentTestId'] + ', parent occurrence ' + str(entry['parentOccurrence']) + ']'
        elif entry.get('observation') == 'fixture':
            label += ' [fixture]'
    if entry.get('occurrence', 1) != 1:
        label += ' [occurrence ' + str(entry['occurrence']) + ']'
    return label.encode('utf-8', 'backslashreplace').decode('utf-8')


def validate_inventory(inventory):
    if not isinstance(inventory, dict) or inventory.get('schema') != SCHEMA:
        return ['scientific inventory schema must be ' + SCHEMA]
    problems = []
    if inventory.get('vendorTree') != 'vendor/real-sky':
        problems.append('scientific inventory must name vendor/real-sky as its oracle tree')
    if not isinstance(inventory.get('vendorTreeSha256'), str) or not re.fullmatch('[0-9a-f]{64}', inventory['vendorTreeSha256']):
        problems.append('scientific inventory lacks a valid oracle tree digest')
    for side in ('javascript', 'python'):
        entries = inventory.get(side)
        if not isinstance(entries, list) or not entries:
            problems.append(side + ': inventory list missing or empty')
            continue
        keys, populations, parents = set(), {}, set()
        for entry in entries:
            key = inventory_key(side, entry)
            allowed = {'expect', 'skipWhen', 'skipReason', 'occurrence'} | (
                {'file', 'path'} if side == 'javascript' else
                {'module', 'class', 'method', 'testId', 'observation', 'parentTestId', 'parentOccurrence'})
            policy = (key is not None and set(entry) <= allowed and entry.get('expect') in EXPECT
                      and (entry.get('skipWhen') is None or
                           entry['skipWhen'] in CONDITIONS and entry['expect'] == 'run')
                      and ('skipReason' not in entry or isinstance(entry['skipReason'], str)))
            if policy and side == 'python':
                components = [entry.get(field) for field in ('module', 'class', 'method')]
                if any(field in entry for field in ('module', 'class', 'method')):
                    policy = (all(isinstance(value, str) and value for value in components)
                              and _python_id(entry) == '.'.join(components))
                if entry.get('observation', 'test') != 'subtest' and any(
                        field in entry for field in ('parentTestId', 'parentOccurrence')):
                    policy = False
            if not policy:
                problems.append(side + ': malformed inventory entry ' + _json(entry)[:240])
                continue
            if key in keys:
                problems.append(side + ': inventory lists occurrence twice: ' + _label(side, entry))
            keys.add(key)
            base = inventory_key(side, dict(entry, occurrence=1))
            populations.setdefault(base, []).append(entry.get('occurrence', 1))
            if side == 'python' and entry.get('observation', 'test') == 'test':
                parents.add((_python_id(entry), entry.get('occurrence', 1)))
        for base, ordinals in populations.items():
            if sorted(ordinals) != list(range(1, len(ordinals) + 1)):
                problems.append(side + ': inventory occurrence ordinals must be unique and contiguous: ' + base)
        if side == 'python':
            for entry in entries:
                if (isinstance(entry, dict) and inventory_key(side, entry) is not None
                        and entry.get('observation') == 'subtest'
                        and (entry['parentTestId'], entry['parentOccurrence']) not in parents):
                    problems.append('python: inventory subtest has no explicit parent occurrence: ' + _label(side, entry))
    return problems


def _records(channel, runtime):
    problems = []
    if not isinstance(channel, dict) or channel.get('runtime') != runtime:
        return [], [runtime + ': required typed runtime channel is unavailable']
    if channel.get('complete') is not True:
        problems.append(runtime + ': typed runtime channel is incomplete')
    records = channel.get('records')
    if not isinstance(records, list):
        return [], problems + [runtime + ': runtime records are not a sequence']
    root = channel.get('rootStream')
    if not isinstance(root, str) or not root:
        problems.append(runtime + ': runtime root identity is missing')
    valid = []
    for record in records:
        if (not isinstance(record, dict) or record.get('runtime') != runtime
                or record.get('schema') != runtime_evidence.SCHEMA
                or not isinstance(record.get('stream'), str) or not record['stream']
                or type(record.get('seq')) is not int or record['seq'] < 0
                or not isinstance(record.get('event'), str) or not isinstance(record.get('data'), dict)):
            problems.append(runtime + ': malformed runtime record')
            continue
        prefix = 'node.test.' if runtime == 'node' else 'unittest.'
        if record['event'].startswith(prefix):
            if record.get('stream') != root:
                problems.append(runtime + ': test events lie outside the bound root process')
            valid.append(record)
    return valid, problems


def _member(side, identity, status, occurrence_id, **facts):
    return {'identity': identity, 'id': _label(side, identity), 'status': status,
            'runtimeOccurrenceId': occurrence_id, **facts}


def _unbound_node_failure(record):
    """A typed fail is an obligation even when no complete identity can bind it."""
    data = record['data']
    event_key = record['stream'] + ':' + str(record['seq'])
    text = lambda key: data.get(key) if isinstance(data.get(key), str) else None
    nesting = data.get('nesting')
    return {'identity': None, 'unboundFailure': True, 'name': text('name'), 'file': text('file'),
            'id': 'unbound Node failure ' + event_key, 'status': 'incomplete',
            'runtimeOccurrenceId': event_key, 'eventKey': event_key, 'outcome': 'fail',
            'type': data.get('type') if data.get('type') in ('test', 'suite') else None,
            'failureType': text('failureType'), 'errorCode': text('errorCode'),
            'message': text('message') or '', 'entryFile': text('entryFile'),
            'nesting': nesting if type(nesting) is int and nesting >= 0 else None,
            'rawIdentity': {key: data.get(key) for key in
                            ('file', 'entryFile', 'name', 'nesting', 'testId', 'parentId', 'line', 'column')}}


def javascript_membership(channel):
    """Reconcile official identities while conserving every typed fail obligation.

    Failure observation precedes lifecycle validation. Resolved observations carry
    exact membership identities; an unresolved fail keeps identity=None and can
    never establish executed membership or discharge a ledger declaration.
    """
    records, problems = _records(channel, 'node')
    observed, stack, ordinals, ids = [], [], Counter(), set()
    pending = []
    failure_obligations = {index: _unbound_node_failure(record) for index, record in enumerate(records)
                           if record['event'] == 'node.test.outcome' and record['data'].get('outcome') == 'fail'}
    run_id, started, stopped, root_plan, summary = None, False, False, None, None
    mode, root_plan_file = None, None
    top_level, summaries = 0, []
    for record_index, record in enumerate(records):
        event, data = record['event'], record['data']
        if event == 'node.test.run.start':
            if started or not isinstance(data.get('runId'), str) or not data['runId']:
                problems.append('javascript: reporter has no unique run start')
            run_id, started = data.get('runId'), True
            mode = data.get('mode')
            if mode not in ('direct', 'isolated'):
                problems.append('javascript: reporter execution mode is missing or invalid')
            continue
        if not started or stopped or data.get('runId') != run_id:
            problems.append('javascript: reporter event lies outside its bound run')
        if summary is not None and event != 'node.test.run.stop':
            problems.append('javascript: reporter event follows its global summary')
        inside_run = (started and not stopped and data.get('runId') == run_id and summary is None
                      and record.get('stream') == channel.get('rootStream'))
        if event == 'node.test.run.stop':
            stopped = True
            continue
        if event == 'node.test.summary':
            summaries.append(data)
            if mode == 'direct' or data.get('file') is None:
                if stack or root_plan is None:
                    problems.append('javascript: reporter global summary precedes completion')
                if summary is not None:
                    problems.append('javascript: reporter has repeated global summaries')
                summary = data
            continue
        nesting = data.get('nesting')
        if type(nesting) is not int or nesting < 0:
            problems.append('javascript: reporter nesting is malformed')
            continue
        if event == 'node.test.plan':
            count = data.get('count')
            if type(count) is not int or count < 0:
                problems.append('javascript: reporter plan count is malformed')
            elif nesting == 0:
                if root_plan is not None or stack or mode != 'direct' and data.get('file') is not None:
                    problems.append('javascript: reporter root plan is displaced or repeated')
                root_plan, root_plan_file = count, data.get('file')
            elif len(stack) != nesting or stack[-1]['plan'] is not None:
                problems.append('javascript: reporter parent plan is displaced or repeated')
            else:
                parent = stack[-1]
                if data.get('file') != parent['data']['file'] or count != parent['children']:
                    problems.append('javascript: reporter parent plan disagrees with observed children')
                parent['plan'] = count
            continue
        if (event not in ('node.test.start', 'node.test.outcome') or not _file(data.get('file'))
                or not isinstance(data.get('name'), str)
                or data.get('entryFile') is not None and not _file(data.get('entryFile'))
                or any(data.get(key) is not None and (type(data[key]) is not int or data[key] < 0)
                       for key in ('testId', 'parentId', 'line', 'column'))):
            problems.append('javascript: reporter identity or event is malformed')
            continue
        if event == 'node.test.start':
            identity_valid = inside_run
            if len(stack) != nesting:
                problems.append('javascript: reporter start has no exact active parent path')
                # Keep independently valid sibling observations after damage.
                stack = stack[:nesting]
                if len(stack) != nesting:
                    continue
            if root_plan is not None:
                problems.append('javascript: reporter start follows its root plan')
                identity_valid = False
            if nesting:
                parent = stack[-1]
                parent['children'] += 1
                if parent['plan'] is not None:
                    problems.append('javascript: reporter child follows its parent plan')
                if data.get('parentId') is not None and parent['data'].get('testId') is not None \
                        and data['parentId'] != parent['data']['testId']:
                    problems.append('javascript: official parent identity disagrees with nesting')
                    identity_valid = False
            else:
                top_level += 1
                if data.get('parentId') not in (None, 0):
                    problems.append('javascript: top-level reporter test has a non-root parent')
                    identity_valid = False
            if data.get('entryFile') is not None and data.get('testId') is not None:
                official_id = data['entryFile'], data['testId']
                if official_id in ids:
                    problems.append('javascript: official test identity was repeated')
                    identity_valid = False
                ids.add(official_id)
            path = [parent['data']['name'] for parent in stack] + [data['name']]
            identity = {'file': data['file'], 'path': path}
            base = inventory_key('javascript', identity)
            ordinals[base] += 1
            if ordinals[base] > 1:
                identity['occurrence'] = ordinals[base]
            stack.append({'data': data, 'identity': identity, 'children': 0, 'plan': None,
                          'runtimeId': record['stream'] + ':' + str(record['seq']),
                          'identityValid': identity_valid, 'outcomeValid': False,
                          'ancestors': tuple(stack)})
            continue
        if len(stack) != nesting + 1:
            problems.append('javascript: reporter outcome has no unique active start')
            continue
        current = stack[-1]
        if any(current['data'].get(key) != data.get(key)
               for key in ('file', 'entryFile', 'name', 'nesting', 'testId', 'parentId', 'line', 'column')):
            problems.append('javascript: reporter outcome changed its exact start identity')
            # An invalid outcome must not consume a start which a later valid
            # outcome can still complete. Its fail remains a separate obligation.
            continue
        if current['children'] and current['plan'] != current['children']:
            problems.append('javascript: reporter parent lacks its completed child plan')
        if (data.get('outcome') not in ('pass', 'fail') or data.get('type') not in ('test', 'suite')
                or type(data.get('skip')) not in (bool, str) or type(data.get('todo')) not in (bool, str)
                or not isinstance(data.get('message'), str)
                or data.get('failureType') is not None and not isinstance(data.get('failureType'), str)
                or data.get('errorCode') is not None and not isinstance(data.get('errorCode'), str)):
            problems.append('javascript: reporter outcome disposition is malformed')
            continue
        stack.pop()
        current['outcomeValid'] = inside_run
        status = 'skip' if data['skip'] is not False else 'todo' if data['todo'] is not False else 'run'
        member = _member('javascript', current['identity'], status, current['runtimeId'],
                         outcome=data['outcome'], type=data['type'], failureType=data['failureType'],
                         errorCode=data.get('errorCode'), message=data['message'], nesting=nesting,
                         entryFile=data.get('entryFile'), eventKey=record['stream'] + ':' + str(record['seq']))
        pending.append((member, current, record_index))
    bound_outcomes = set()
    for member, current, record_index in pending:
        if all(node['identityValid'] and node['outcomeValid'] for node in (*current['ancestors'], current)):
            observed.append(member)
            bound_outcomes.add(record_index)
        else:
            problems.append('javascript: reporter outcome lacks an intact ancestor identity binding')
    # Resolve by this exact record occurrence, never by the leaf spelling or
    # event identity alone: a damaged duplicate must not consume a valid outcome.
    unbound_failures = [failure for index, failure in failure_obligations.items() if index not in bound_outcomes]
    if not started or not stopped or stack:
        problems.append('javascript: reporter lifecycle is unfinished')
    if root_plan != top_level or not observed:
        problems.append('javascript: reporter root plan does not reconcile with the observed population')
    if summary is None:
        problems.append('javascript: reporter global summary is missing')
    elif mode == 'direct' and summary.get('file') != root_plan_file:
        problems.append('javascript: direct reporter summary does not match its root plan')
    entry_file_presence = {item['entryFile'] is not None for item in observed}
    if len(entry_file_presence) > 1:
        problems.append('javascript: reporter entry-file identities are inconsistent')
    for data in summaries:
        # Older supported TestsStream versions do not supply entryFile. Their
        # required global summary still corroborates every typed observation;
        # do not invent file attribution for imported test definitions.
        if data is not summary and data.get('file') is not None and entry_file_presence == {False}:
            continue
        members = observed if data is summary else [item for item in observed if item['entryFile'] == data['file']]
        counts = data.get('counts')
        tests = [item for item in members if item['type'] == 'test']
        cancelled = {'cancelledByParent', 'testTimeoutFailure', 'testAborted'}
        actual = {'tests': len(tests), 'suites': len(members) - len(tests),
                  'topLevel': sum(item['nesting'] == 0 for item in members),
                  'skipped': sum(item['status'] == 'skip' for item in tests),
                  'todo': sum(item['status'] == 'todo' for item in tests),
                  'cancelled': sum(item['status'] == 'run' and item['failureType'] in cancelled for item in tests),
                  'failed': sum(item['status'] == 'run' and item['outcome'] == 'fail'
                                and item['failureType'] not in cancelled for item in tests),
                  'passed': sum(item['status'] == 'run' and item['outcome'] == 'pass' for item in tests)}
        if (not isinstance(counts, dict) or any(type(counts.get(key)) is not int or counts[key] != value
                                               for key, value in actual.items())):
            problems.append('javascript: reporter summary disagrees with typed outcomes')
        successful = not any(item['status'] == 'run' and item['outcome'] == 'fail' for item in members)
        if type(data.get('success')) is not bool or data['success'] != successful:
            problems.append('javascript: reporter success summary disagrees with typed outcomes')
        if actual['cancelled']:
            problems.append('javascript: cancelled tests do not establish complete inventory execution')
    if unbound_failures:
        problems.append('javascript: typed failure lacks a bound test identity or ancestry')
    observed.extend(unbound_failures)
    return observed, list(dict.fromkeys(problems))


def python_membership(channel):
    """Every method occurrence and subtest callback keeps its own disposition."""
    records, problems = _records(channel, 'python')
    if isinstance(channel, dict):
        classification = runtime_evidence.classify_python(channel, 'unittest-cases')
        if classification.get('complete') is not True:
            problems.append('python: typed unittest lifecycle is incomplete')
            problems += ['python: ' + str(item.get('message')) for item in classification.get('issues', [])]
    observations, ordinals = {}, Counter()
    for record in records:
        event, data = record['event'], record['data']
        if event in ('unittest.run.start', 'unittest.run.stop'):
            continue
        if event not in ('unittest.test.start', 'unittest.test.stop', 'unittest.outcome'):
            problems.append('python: unsupported typed unittest event')
            continue
        if (not isinstance(data.get('occurrenceId'), str) or not data['occurrenceId']
                or not isinstance(data.get('testId'), str) or not data['testId']
                or data.get('observation') not in ('test', 'subtest', 'fixture')):
            problems.append('python: exact runtime test identity is malformed')
            continue
        key = record['stream'], data['occurrenceId']
        known = observations.get(key)
        if known is None:
            identity = {'testId': data['testId'], 'observation': data['observation']}
            fields = (data.get('module'), data.get('cls'), data.get('method'))
            if (data['observation'] == 'test' and all(isinstance(value, str) and value for value in fields)
                    and '.'.join(fields) == data['testId']):
                identity = dict(zip(('module', 'class', 'method'), fields))
            if data['observation'] == 'subtest':
                parent_id = data.get('parentOccurrenceId')
                parent = observations.get((record['stream'], parent_id)) if isinstance(parent_id, str) else None
                if (parent is None or parent['data']['observation'] != 'test'
                        or data.get('parentTestId') != parent['data']['testId']):
                    problems.append('python: subtest lacks its exact parent occurrence identity')
                    continue
                identity.update(parentTestId=data['parentTestId'],
                                parentOccurrence=parent['identity'].get('occurrence', 1))
                parent['children'].append(key)
            base = inventory_key('python', identity)
            ordinals[base] += 1
            if ordinals[base] > 1:
                identity['occurrence'] = ordinals[base]
            known = observations[key] = {'data': data, 'identity': identity, 'outcomes': [],
                                         'started': False, 'stopped': False, 'children': [], 'key': key}
        elif any(known['data'].get(field) != data.get(field) for field in
                 ('testId', 'observation', 'parentOccurrenceId', 'parentTestId', 'runId')):
            problems.append('python: occurrence changed its exact identity')
        if event == 'unittest.test.start':
            known['started'] = True
        elif event == 'unittest.test.stop':
            known['stopped'] = True
        else:
            value = data.get('outcome')
            if value not in ('success', 'failure', 'error', 'skip', 'expected-failure', 'unexpected-success'):
                problems.append('python: runtime outcome disposition is malformed')
                continue
            known['outcomes'].append(value)
    observed = []
    for known in observations.values():
        values, data = known['outcomes'], known['data']
        if len(values) > 1:
            problems.append('python: one runtime occurrence has repeated terminal outcomes')
        if values == ['skip']:
            status = 'skip'
        elif values and all(value in ('success', 'failure', 'error', 'unexpected-success') for value in values):
            status = 'run'
        elif not values and data['observation'] == 'test' and known['started'] and known['stopped'] and known['children']:
            # unittest suppresses a separate parent result after skipped/failed
            # subtests. Its start/stop still proves the method ran; each child
            # disposition is retained as an additional expected member.
            status = 'run'
        else:
            status = 'incomplete'
            problems.append('python: occurrence lacks a supported completed disposition')
        observed.append(_member('python', known['identity'], status, ':'.join(known['key']), outcomes=list(values)))
    return observed, list(dict.fromkeys(problems))


def compare_inventory(inventory, observed, vendor_sha256, capabilities=None):
    problems = validate_inventory(inventory)
    if not isinstance(inventory, dict):
        return problems
    if inventory.get('vendorTreeSha256') != vendor_sha256:
        problems.append('inventory vendor tree differs from the run; review the source and update the inventory deliberately')
    for side in ('javascript', 'python'):
        entries = inventory.get(side)
        members = observed.get(side) if isinstance(observed, dict) else None
        if not isinstance(entries, list) or not isinstance(members, list):
            problems.append(side + ': expected or observed membership is unavailable')
            continue
        expected = {inventory_key(side, entry): entry for entry in entries if inventory_key(side, entry) is not None}
        found = {}
        for member in members:
            if isinstance(member, dict) and member.get('unboundFailure') is True:
                problems.append(side + ': unbound failure cannot establish inventory membership')
                continue
            entry = member.get('identity') if isinstance(member, dict) else None
            key = inventory_key(side, entry)
            if key is None or member.get('status') not in (*EXPECT, 'incomplete'):
                problems.append(side + ': malformed observed membership')
                continue
            if key in found:
                problems.append(side + ': duplicated runtime occurrence: ' + _label(side, entry))
            found[key] = member
        for key, entry in expected.items():
            if key not in found:
                problems.append(side + ': missing expected test: ' + _label(side, entry))
        for key, member in found.items():
            entry = expected.get(key)
            if entry is None:
                adjective = 'unexpected repeated occurrence' if member['identity'].get('occurrence', 1) > 1 else 'unexpected extra test'
                problems.append(side + ': ' + adjective + ': ' + _label(side, member['identity']))
                continue
            want = entry.get('expect')
            condition = entry.get('skipWhen')
            if condition is not None:
                if (not isinstance(condition, str) or condition not in CONDITIONS
                        or not isinstance(capabilities, dict) or type(capabilities.get(condition)) is not bool):
                    problems.append(side + ': host condition ' + str(condition) + ' unknown for ' + _label(side, entry))
                    continue
                want = 'skip' if capabilities[condition] else 'run'
            if member['status'] != want:
                problems.append(side + ': disposition changed for ' + _label(side, entry) +
                                ': expected ' + str(want) + ', observed ' + member['status'])
    return list(dict.fromkeys(problems))


def reconcile(inventory_path, receipt, channels_by_name, capabilities=None, *, expected_inventory_sha256=None):
    path = Path(inventory_path)
    problems, sources = [], []
    try:
        raw = path.read_bytes()
        sources.append({'path': str(path.resolve()), 'sha256': digest(raw)})
        inventory = runtime_evidence.strict_json(raw.decode('utf-8'))
        if expected_inventory_sha256 is not None and digest(raw) != expected_inventory_sha256:
            problems.append('scientific inventory differs from its pre-launch source binding')
    except (OSError, UnicodeError, ValueError):
        inventory = None
        problems.append('scientific inventory is unavailable or malformed')
    observed = {}
    channels_by_name = channels_by_name if isinstance(channels_by_name, dict) else {}
    for side, name, adapter in (('javascript', 'scientific-js', javascript_membership),
                                ('python', 'scientific-python', python_membership)):
        observed[side], issues = adapter(channels_by_name.get(name))
        problems += issues
    vendor = receipt.get('vendorTreeSha256') if isinstance(receipt, dict) else None
    if not isinstance(vendor, str) or re.fullmatch('[0-9a-f]{64}', vendor) is None:
        problems.append('scientific receipt lacks its source oracle digest')
    if not isinstance(receipt, dict) or receipt.get('oracleUnchanged') is not True:
        problems.append('scientific source oracle was not preserved throughout the run')
    if not isinstance(receipt, dict) or receipt.get('oracleCopySha256') != vendor:
        problems.append('scientific disposable copy is not bound to the source oracle')
    problems += compare_inventory(inventory, observed, vendor, capabilities)
    return {'inventory': str(path), 'vendorTreeSha256': vendor,
            'expected': {side: len(inventory[side]) if isinstance(inventory, dict)
                         and isinstance(inventory.get(side), list) else None for side in observed},
            'observed': {side: sum(not member.get('unboundFailure') for member in members)
                         for side, members in observed.items()},
            'members': observed, 'problems': list(dict.fromkeys(problems)),
            'sources': sources, 'boundEvidence': list(sources)}


def observe(results):
    """Re-read each retained channel; cached membership never replaces bytes."""
    directory = Path(results).resolve()
    problems, channels = [], {}
    try:
        receipt = runtime_evidence.strict_json((directory / 'results.json').read_text(encoding='utf-8'))
    except (OSError, UnicodeError, ValueError):
        return {}, {}, ['scientific receipt unavailable or malformed']
    if not isinstance(receipt, dict) or not isinstance(receipt.get('commands'), list):
        return {}, {}, ['scientific receipt commands are malformed']
    names = ['viewer-build', 'scientific-js', 'scientific-python']
    rows = receipt['commands']
    if receipt.get('oracleCopySha256') != receipt.get('vendorTreeSha256'):
        problems.append('scientific disposable copy is not bound to the source oracle')
    if receipt.get('complete') is not True or len(rows) != len(names) or receipt.get('outputDirectory') != str(directory):
        problems.append('scientific receipt is not a complete bound journal')
    for index, row in enumerate(rows):
        if not isinstance(row, dict) or index >= len(names) or row.get('name') != names[index]:
            problems.append('scientific receipt child population is malformed')
            continue
        name = row['name']
        runtime, execution = row.get('runtime'), row.get('execution')
        if (not isinstance(runtime, dict) or runtime.get('directory') != str(directory / 'runtime' / name)
                or not isinstance(execution, dict)):
            problems.append(name + ': runtime channel is not bound to this journal')
            continue
        if receipt.get('invocation') is not None and (not isinstance(receipt['invocation'], str)
                or runtime.get('token') != runtime_evidence.child_token(receipt['invocation'], name)):
            problems.append(name + ': runtime token does not belong to the journal invocation')
        error = runtime_evidence.verify_runtime_bytes(runtime)
        if error:
            problems.append(name + ': ' + error)
        channel = runtime_evidence.capture_runtime(runtime, execution)
        channels[name] = channel
        problems += [name + ': ' + issue['message'] for issue in runtime_evidence.runtime_issues(channel)]
        if (execution.get('state') != 'exited' or type(row.get('exitCode')) is not int
                or row['exitCode'] != execution.get('returnCode') or row['exitCode'] != channel.get('rootExit')):
            problems.append(name + ': process exit does not reconcile with the runtime channel')
        for helper in channel.get('helpers', []):
            trusted = HERE / Path(helper['path']).name
            if not trusted.is_file() or digest(trusted.read_bytes()) != helper.get('sha256'):
                problems.append(name + ': producer differs from the current trusted source')
        try:
            raw = (directory / (name + '.log')).read_bytes()
            raw.decode('utf-8')
            if digest(raw) != row.get('logSha256'):
                problems.append(name + ': diagnostic log differs from the journal binding')
        except (OSError, UnicodeError):
            problems.append(name + ': diagnostic log is unavailable or not UTF-8')
        if name == 'viewer-build' and row.get('exitCode') != 0:
            problems.append('viewer-build did not complete successfully')
    expected_status = ('PASS' if receipt.get('oracleUnchanged') is True and len(rows) == 3
                       and all(isinstance(row, dict) and row.get('exitCode') == 0 for row in rows) else 'FAIL')
    if receipt.get('complete') is True and receipt.get('status') != expected_status:
        problems.append('scientific journal status contradicts its child outcomes')
    return receipt, channels, list(dict.fromkeys(problems))


def _capabilities(directory):
    target, link = directory / 'target', directory / 'link'
    target.write_text('probe', encoding='utf-8')
    try:
        link.symlink_to(target.name)
        available = True
    except OSError:
        available = False
    return {'symlink-unavailable': not available}


def dump(inventory):
    head = {key: value for key, value in inventory.items() if key not in ('javascript', 'python')}
    lines = ['{'] + ['  ' + json.dumps(key) + ': ' + json.dumps(value, ensure_ascii=True) + ',' for key, value in head.items()]
    for number, side in enumerate(('javascript', 'python')):
        entries = inventory[side]
        lines.append('  ' + json.dumps(side) + ': [')
        lines += ['    ' + json.dumps(entry, ensure_ascii=True) + (',' if index < len(entries) - 1 else '')
                  for index, entry in enumerate(entries)]
        lines.append('  ]' + (',' if number == 0 else ''))
    return '\n'.join(lines + ['}']) + '\n'


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=ROOT)
    parser.add_argument('--inventory', type=Path, default=ROOT / INVENTORY)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--results', type=Path)
    source.add_argument('--run', action='store_true')
    parser.add_argument('--output', type=Path)
    parser.add_argument('--write', action='store_true')
    parser.add_argument('--reason')
    args = parser.parse_args(argv)
    results = args.results
    producer = runpy.run_path(str(HERE / 'run_scientific_regressions.py'))
    if args.run:
        results = args.output or Path(tempfile.mkdtemp(prefix='scientific-inventory-')) / 'scientific'
        producer['run'](args.root.resolve(), results)
        print('RESULTS', results.resolve(), flush=True)
    receipt, channels, problems = observe(results)
    oracle = args.root.resolve() / 'vendor/real-sky'
    if not oracle.is_dir() or producer['tree_sha256'](producer['hashes'](oracle)) != receipt.get('vendorTreeSha256'):
        problems.append('current source oracle differs from the retained scientific run')
    observed = {}
    for side, name, adapter in (('javascript', 'scientific-js', javascript_membership),
                                ('python', 'scientific-python', python_membership)):
        observed[side], issues = adapter(channels.get(name))
        problems += issues
    with tempfile.TemporaryDirectory(prefix='scientific-capabilities-') as temporary:
        capabilities = _capabilities(Path(temporary))
    try:
        current = runtime_evidence.strict_json(args.inventory.read_text(encoding='utf-8'))
    except (OSError, UnicodeError, ValueError):
        current = None
    vendor = receipt.get('vendorTreeSha256')
    counts = {side: sum(not member.get('unboundFailure') for member in members)
              for side, members in observed.items()}
    print('OBSERVED javascript', counts['javascript'], 'python', counts['python'],
          'capabilities', json.dumps(capabilities, sort_keys=True))
    if args.write:
        refusals = list(problems)
        if receipt.get('oracleUnchanged') is not True:
            refusals.append('scientific source oracle was not preserved throughout the run')
        if isinstance(current, dict) and current.get('vendorTreeSha256') == vendor and not args.reason:
            refusals.append('vendor tree digest unchanged: pass --reason to rewrite the inventory deliberately')
        if not isinstance(vendor, str) or not re.fullmatch('[0-9a-f]{64}', vendor):
            refusals.append('scientific receipt lacks a valid oracle tree digest')
        previous = {}
        if isinstance(current, dict):
            for side in observed:
                entries = current.get(side)
                if isinstance(entries, list):
                    previous[side] = {inventory_key(side, entry): entry for entry in entries
                                      if inventory_key(side, entry) is not None}
        inventory = {'schema': SCHEMA, 'vendorTree': 'vendor/real-sky', 'vendorTreeSha256': vendor,
                     'producer': 'tools/cp9/run_scientific_regressions.py',
                     'reason': args.reason or 'reviewed source oracle change',
                     'policy': 'Exact typed identity and occurrence. expect: run|skip|todo; skipWhen follows the probed host condition.'}
        for side, members in observed.items():
            entries = []
            for member in members:
                if member.get('unboundFailure'):
                    continue
                entry = member['identity']
                old = previous.get(side, {}).get(inventory_key(side, entry))
                policy = {key: old[key] for key in ('expect', 'skipWhen', 'skipReason') if key in old} if old else {'expect': member['status']}
                entries.append({**entry, **policy})
            inventory[side] = entries
        refusals += validate_inventory(inventory)
        if refusals:
            for problem in dict.fromkeys(refusals):
                print('REFUSED', problem)
            return 2
        old_text = dump(current) if isinstance(current, dict) and all(isinstance(current.get(side), list) for side in observed) else ''
        new_text = dump(inventory)
        sys.stdout.writelines(difflib.unified_diff(old_text.splitlines(True), new_text.splitlines(True),
                                               str(args.inventory) + ' (before)', str(args.inventory) + ' (after)'))
        args.inventory.parent.mkdir(parents=True, exist_ok=True)
        args.inventory.write_text(new_text, encoding='utf-8')
        print('WROTE', args.inventory)
        return 0
    problems += compare_inventory(current, observed, vendor, capabilities)
    for problem in dict.fromkeys(problems):
        print('FAIL', problem)
    if problems:
        return 1
    print('PASS inventory reconciles with the observed run: javascript', counts['javascript'],
          'python', counts['python'])
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
