"""Private runtime channels: launch binding, byte capture, and pure validation.

This module never grants expected-failure credit. Human output is not an input
to its process-failure decisions. Each independently launched command owns a
fresh token and directory, including nested invocations of the evaluator.
"""
from pathlib import Path
import hashlib
import importlib.util
import json
import os
import re
import sys
import uuid
from collections import Counter

SCHEMA = 'salah-runtime-events/1'
HERE = Path(__file__).resolve().parent


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def strict_json(text):
    def pairs(items):
        result = {}
        for key, value in items:
            if key in result:
                raise ValueError('duplicate JSON key')
            result[key] = value
        return result
    return json.loads(text, object_pairs_hook=pairs,
                      parse_constant=lambda value: (_ for _ in ()).throw(ValueError('non-finite JSON')))


def runtime_kind(argv):
    if not argv:
        return None
    name = Path(argv[0]).name.lower()
    if name in ('node', 'node.exe', 'nodejs', 'nodejs.exe'):
        return 'node'
    if re.fullmatch(r'python(?:\d+(?:\.\d+)*)?(?:\.exe)?', name) or argv[0] == sys.executable:
        return 'python'
    return None


def load_python_adapter(path, expected):
    data = Path(path).read_bytes()
    if sha256(data) != expected:
        raise ValueError('Python runtime helper differs from bound bytes')
    spec = importlib.util.spec_from_file_location('salah_python_runtime_' + expected, path)
    module = importlib.util.module_from_spec(spec)
    exec(compile(data, str(path), 'exec'), module.__dict__)
    return module


def child_token(invocation, name):
    """Bind a nested scientific launch to its current outer invocation."""
    return sha256(('scientific-child\0' + invocation + '\0' + name).encode('utf-8'))


def prepare_runtime(argv, directory, environment, *, token=None, bound_inputs=None):
    """Return (actual argv, environment, private channel descriptor)."""
    runtime = runtime_kind(argv)
    env = dict(environment)
    previous = env.pop('SALAH_EVIDENCE_NODE_PRELOAD', None)
    if previous:
        option = '--require ' + json.dumps(previous, ensure_ascii=False)
        env['NODE_OPTIONS'] = env.get('NODE_OPTIONS', '').replace(option, '').strip()
    for key in tuple(env):
        if key.startswith('SALAH_EVIDENCE_'):
            del env[key]
    if runtime is None:
        return list(argv), env, None
    directory = Path(directory).resolve()
    directory.mkdir(parents=True, exist_ok=False, mode=0o700)
    events, code = directory / 'events', directory / 'code'
    events.mkdir(mode=0o700)
    code.mkdir(mode=0o700)
    helper_name = 'node_runtime_evidence.cjs' if runtime == 'node' else 'python_runtime_evidence.py'
    data = (HERE / helper_name).read_bytes()
    helper = code / helper_name
    helper.write_bytes(data)
    token = token or str(uuid.uuid4())
    env.update(SALAH_EVIDENCE_DIR=str(events), SALAH_EVIDENCE_TOKEN=token)
    descriptor = {'schema': 'salah-runtime-channel/1', 'runtime': runtime, 'token': token,
                  'directory': str(directory), 'eventsDirectory': str(events),
                  'parentPid': os.getpid(), 'helpers': [{'path': str(helper), 'sha256': sha256(data)}],
                  'boundInputs': dict(bound_inputs or {})}
    if runtime == 'node':
        env['SALAH_EVIDENCE_NODE_PRELOAD'] = str(helper)
        env['SALAH_EVIDENCE_INPUTS'] = json.dumps(descriptor['boundInputs'], ensure_ascii=False)
        env['NODE_OPTIONS'] = ('--require ' + json.dumps(str(helper), ensure_ascii=False)
                               + ' ' + env.get('NODE_OPTIONS', '')).strip()
        actual = list(argv)
    else:
        adapter = load_python_adapter(helper, sha256(data))
        actual = adapter.instrumented_python_argv(list(argv), helper_path=helper)
    descriptor['command'] = actual
    return actual, env, descriptor


def issue(code, message, kind='incomplete'):
    return {'code': code, 'message': message, 'kind': kind,
            'source': 'runtime', 'discharge': None}


def descriptor_error(descriptor):
    """Validate receipt-provided paths before reading or executing anything."""
    if not isinstance(descriptor, dict) or descriptor.get('schema') != 'salah-runtime-channel/1':
        return 'runtime channel descriptor is missing or malformed'
    if (descriptor.get('runtime') not in ('node', 'python')
            or not isinstance(descriptor.get('token'), str) or not descriptor['token']
            or type(descriptor.get('parentPid')) is not int
            or not isinstance(descriptor.get('directory'), str)
            or not isinstance(descriptor.get('eventsDirectory'), str)):
        return 'runtime channel identity is invalid'
    directory = Path(descriptor['directory'])
    if not directory.is_absolute() or Path(descriptor['eventsDirectory']) != directory / 'events':
        return 'runtime event directory is outside its bound channel'
    name = 'node_runtime_evidence.cjs' if descriptor['runtime'] == 'node' else 'python_runtime_evidence.py'
    helpers = descriptor.get('helpers')
    if (not isinstance(helpers, list) or len(helpers) != 1 or not isinstance(helpers[0], dict)
            or helpers[0].get('path') != str(directory / 'code' / name)
            or not isinstance(helpers[0].get('sha256'), str)
            or re.fullmatch('[0-9a-f]{64}', helpers[0]['sha256']) is None):
        return 'runtime producer identity is invalid'
    try:
        if (directory / 'events').resolve().parent != directory.resolve():
            return 'runtime events escape their private directory'
        if (directory / 'code' / name).resolve().parent != (directory / 'code').resolve():
            return 'runtime producer escapes its private directory'
    except OSError:
        return 'runtime channel path is unavailable'
    return None


def capture_runtime(descriptor, execution):
    """Capture all available facts even when another stream is malformed."""
    if descriptor is None:
        return None
    invalid = descriptor_error(descriptor)
    if invalid:
        return {'schema': 'salah-runtime-channel/1', 'records': [], 'sources': [],
                'issues': [issue('runtime-descriptor-invalid', invalid)], 'complete': False,
                'rootStream': None, 'rootExit': None}
    errors, records, sources, streams = [], [], [], {}
    for helper in descriptor['helpers']:
        try:
            if sha256(Path(helper['path']).read_bytes()) != helper['sha256']:
                raise ValueError('runtime producer bytes changed')
            sources.append(dict(helper))
        except (OSError, ValueError) as error:
            errors.append(issue('runtime-helper-identity', str(error)))
    directory = Path(descriptor['eventsDirectory'])
    try:
        paths = sorted(directory.iterdir())
    except OSError:
        paths = []
        errors.append(issue('runtime-channel-missing', 'private runtime channel is unavailable'))
    for path in paths:
        if not path.is_file() or path.suffix != '.jsonl':
            errors.append(issue('runtime-channel-member', 'unexpected private channel member'))
            continue
        try:
            raw = path.read_bytes()
        except OSError:
            errors.append(issue('runtime-channel-unreadable', 'runtime stream cannot be read'))
            continue
        sources.append({'path': str(path), 'sha256': sha256(raw)})
        if not raw.endswith(b'\n'):
            errors.append(issue('runtime-channel-truncated', 'runtime stream lacks its final record boundary'))
        stream = []
        for ordinal, line in enumerate(raw.split(b'\n')[:-1] if raw.endswith(b'\n') else raw.split(b'\n')):
            try:
                record = strict_json(line.decode('utf-8'))
                if (not isinstance(record, dict) or record.get('schema') != SCHEMA
                        or record.get('token') != descriptor['token']
                        or record.get('stream') != path.stem
                        or record.get('runtime') not in ('node', 'python')
                        or type(record.get('pid')) is not int or record['pid'] <= 0
                        or type(record.get('ppid')) is not int
                        or type(record.get('seq')) is not int or record['seq'] != ordinal
                        or not isinstance(record.get('event'), str)
                        or not isinstance(record.get('data'), dict)):
                    raise ValueError('record identity, type or sequence does not match its channel')
                if stream and any(record[key] != stream[0][key] for key in ('runtime', 'pid', 'ppid')):
                    raise ValueError('runtime identity changes inside one stream')
            except (ValueError, UnicodeError) as error:
                errors.append(issue('runtime-record-invalid', str(error)))
                continue
            stream.append(record)
            records.append(record)
        streams[path.stem] = stream
    if not streams:
        errors.append(issue('runtime-channel-empty', 'required runtime preload/launcher produced no stream'))
    starts = {}
    for name, stream in streams.items():
        if not stream or stream[0]['event'] != 'start' or stream[0]['seq'] != 0:
            continue
        data = stream[0]['data']
        if any(data.get(field) is not None and not isinstance(data[field], str)
               for field in ('parentStream', 'launch')):
            errors.append(issue('runtime-start-identity', 'runtime parent and launch identities must be strings or null'))
            continue
        starts[name] = stream[0]
    roots = [record for record in starts.values()
             if not record['data'].get('parentStream') and record['runtime'] == descriptor['runtime']
             and record['ppid'] == descriptor['parentPid']]
    if len(roots) != 1:
        errors.append(issue('runtime-root-identity', 'one current runner child start is required'))
    launches, ends, terminations = {}, {}, {}
    allowed = {'start', 'exit', 'uncaught', 'rejection', 'exception', 'evaluation-open', 'evaluation-consumed',
               'child-launch', 'child-end', 'child-terminate'}
    for record in records:
        event, data = record['event'], record['data']
        if event not in allowed and not (record['runtime'] == 'python' and event.startswith('unittest.')):
            errors.append(issue('runtime-event-unknown', 'unknown runtime event'))
        if event not in ('child-launch', 'child-end', 'child-terminate'):
            continue
        if not isinstance(data.get('launch'), str) or not data['launch']:
            errors.append(issue('runtime-launch-identity', 'child event lacks a launch identity'))
            continue
        key = (record['stream'], data['launch'])
        if event == 'child-launch':
            if key in launches:
                errors.append(issue('runtime-launch-duplicate', 'child launch identity is repeated'))
            launches[key] = record
        elif event == 'child-end':
            if key in ends:
                errors.append(issue('runtime-end-duplicate', 'child completion identity is repeated'))
            ends[key] = record
        elif event == 'child-terminate':
            terminations[key] = record
    for key, launch in launches.items():
        end = ends.get(key)
        if end is None:
            errors.append(issue('runtime-child-unfinished', 'launched child has no observed completion'))
            continue
        if end['seq'] <= launch['seq']:
            errors.append(issue('runtime-child-order', 'child completion precedes launch'))
        terminate = terminations.get(key)
        if terminate is not None and not launch['seq'] < terminate['seq'] < end['seq']:
            errors.append(issue('runtime-termination-order', 'worker termination is outside its active lifetime'))
        if launch['data'].get('expectedRuntime') == 'node' and end['data'].get('launched'):
            matching = [start for start in starts.values()
                        if (start['data'].get('parentStream'), start['data'].get('launch')) == key]
            data = launch['data']
            metadata_complete = (data.get('runtimeIntent') == 'metadata' and data.get('kind') == 'process'
                                 and data.get('metadataOption') in ('--version', '-v', '--completion-bash', '--v8-options')
                                 and isinstance(data.get('argv'), list)
                                 and all(isinstance(arg, str) for arg in data['argv'])
                                 and data['metadataOption'] in data['argv']
                                 and type(end['data'].get('code')) is int and end['data']['code'] == 0
                                 and end['data'].get('signal') is None)
            if not matching and metadata_complete:
                # These native metadata paths exit before JS/preloads. The
                # parent's typed argv and normal completion bound the exception.
                pass
            elif len(matching) != 1:
                errors.append(issue('runtime-child-uninstrumented', 'required Node child has no unique preload start'))
            else:
                start = matching[0]
                for field in ('pid', 'threadId'):
                    observed = end['data'].get(field)
                    if observed is not None and (type(observed) is not int or observed != start.get(field)):
                        errors.append(issue('runtime-child-identity', 'parent completion disagrees with child ' + field))
                exits = [record for record in streams[start['stream']] if record['event'] == 'exit']
                if len(exits) == 1 and end['data'].get('code') != exits[0]['data'].get('code'):
                    errors.append(issue('runtime-child-exit-disagreement', 'parent and child exit observations disagree'))
        if end['data'].get('signal'):
            errors.append(issue('runtime-child-killed', 'child ended by a signal without proved completion'))
    for key in ends:
        if key not in launches:
            errors.append(issue('runtime-child-unowned', 'child completion has no corresponding launch'))
    for name, stream in streams.items():
        start = starts.get(name)
        if start is None or sum(r['event'] == 'start' for r in stream) != 1:
            errors.append(issue('runtime-start-missing', 'runtime stream has no unique first start'))
            continue
        exits = [record for record in stream if record['event'] == 'exit']
        parent_key = (start['data'].get('parentStream'), start['data'].get('launch'))
        parent_launch, parent_end = launches.get(parent_key), ends.get(parent_key)
        owned_worker_end = (not exits and parent_key in terminations and parent_launch is not None
                            and parent_launch['data'].get('kind') == 'worker' and parent_end is not None
                            and parent_end['data'].get('launched') is True
                            and parent_end['data'].get('signal') is None)
        if (not owned_worker_end and (len(exits) != 1 or stream[-1] is not exits[0]
                                     or type(exits[0]['data'].get('code')) is not int)):
            errors.append(issue('runtime-exit-missing', 'runtime stream has no unique final exit'))
        if start['data'].get('parentStream') and parent_launch is None:
            errors.append(issue('runtime-parent-missing', 'runtime child has no recorded parent launch'))
    root_exit = None
    if len(roots) == 1:
        exits = [record for record in streams[roots[0]['stream']] if record['event'] == 'exit']
        if len(exits) == 1:
            root_exit = exits[0]['data'].get('code')
            if execution.get('state') == 'exited' and root_exit != execution.get('returnCode'):
                errors.append(issue('runtime-exit-disagreement', 'runtime exit differs from the observed child exit'))
    if execution.get('state') != 'exited' or execution.get('returnCode', 0) is None or execution.get('returnCode', 0) < 0:
        errors.append(issue('runtime-execution-incomplete', 'runner child did not finish normally'))
    evaluations = capture_evaluations(descriptor, records, streams, starts, launches, ends, errors)
    return dict(descriptor, records=records, sources=sources, issues=errors, evaluations=evaluations,
                complete=not errors, rootStream=roots[0]['stream'] if len(roots) == 1 else None,
                rootExit=root_exit)


def capture_evaluations(descriptor, records, streams, starts, launches, ends, errors):
    """Bind explicit negative specimens without granting any ledger credit.

    Their failed runtime observations stay in the receipt. Only a source-bound
    owner's later successful assertion may account for the exact predeclared
    event multiset; no scope can excuse a whole subtree or a new sibling event.
    """
    opened, settled, result = {}, {}, []
    for record in records:
        if record['event'] not in ('evaluation-open', 'evaluation-consumed'):
            continue
        value = record['data'].get('id')
        if not isinstance(value, str) or not value:
            errors.append(issue('runtime-evaluation-identity', 'fixture evaluation lacks an identity'))
            continue
        key = record['stream'], value
        target = opened if record['event'] == 'evaluation-open' else settled
        if key in target:
            errors.append(issue('runtime-evaluation-duplicate', 'fixture evaluation identity is repeated'))
        target[key] = record
    for key in settled:
        if key not in opened:
            errors.append(issue('runtime-evaluation-unowned', 'fixture settlement has no prior owner'))
    for launch in launches.values():
        identifier = launch['data'].get('evaluation')
        if identifier is not None and (not isinstance(identifier, str) or (launch['stream'], identifier) not in opened):
            errors.append(issue('runtime-evaluation-unowned', 'fixture launch has no prior owner'))
    for key, opening in opened.items():
        data, settlement = opening['data'], settled.get(key)
        owner = data.get('owner')
        evaluation = {'id': key[1], 'parentStream': key[0], 'owner': owner,
                      'seed': data.get('seed'), 'accepted': False, 'eventKeys': []}
        result.append(evaluation)
        try:
            bound = descriptor.get('boundInputs', {})
            owner_start = starts.get(key[0])
            if (not isinstance(owner, dict) or not isinstance(owner.get('path'), str)
                    or not isinstance(owner.get('case'), str) or not owner['case']
                    or not isinstance(bound, dict) or bound.get(owner['path']) != owner.get('sha256')
                    or owner_start is None or not isinstance(owner_start['data'].get('argv'), list)
                    or len(owner_start['data']['argv']) < 2
                    or str(Path(owner_start['data']['argv'][1]).resolve()) != owner['path']
                    or sha256(Path(owner['path']).read_bytes()) != owner['sha256']):
                raise ValueError('fixture owner is not the bound executing instrument')
            if not isinstance(data.get('seed'), str) or not data['seed']:
                raise ValueError('fixture evaluation has no explicit specimen identity')
            matches = [launch for launch in launches.values()
                       if launch['stream'] == key[0] and launch['data'].get('evaluation') == key[1]]
            if len(matches) != 1 or settlement is None:
                raise ValueError('fixture evaluation needs one launch and one later settlement')
            launch = matches[0]
            end = ends.get((key[0], launch['data']['launch']))
            if (end is None or end['data'].get('launched') is not True
                    or launch['data'].get('kind') != 'process' or launch['data'].get('expectedRuntime') != 'node'
                    or type(end['data'].get('code')) is not int or end['data']['code'] not in (0, 1)
                    or end['data'].get('signal') is not None
                    or not opening['seq'] < launch['seq'] < end['seq'] < settlement['seq']
                    or settlement['data'].get('launch') != launch['data']['launch']):
                raise ValueError('fixture settlement is outside its completed child lifetime')
            if (not isinstance(data.get('argv'), list) or not all(isinstance(arg, str) for arg in data['argv'])
                    or launch['data'].get('argv') != data['argv']
                    or not isinstance(data.get('environment'), dict)
                    or not all(isinstance(k, str) and isinstance(v, str) for k, v in data['environment'].items())
                    or launch['data'].get('environment') != data['environment']):
                raise ValueError('fixture command or mutation selector differs from its predeclared contract')
            roots = [name for name, start in starts.items()
                     if (start['data'].get('parentStream'), start['data'].get('launch'))
                     == (key[0], launch['data']['launch'])]
            if len(roots) != 1:
                raise ValueError('fixture evaluation has no unique bound child start')
            owned = set(roots)
            while True:
                added = {name for name, start in starts.items() if start['data'].get('parentStream') in owned} - owned
                if not added:
                    break
                owned.update(added)
            observed = [record for record in records if record['stream'] in owned
                        and record['event'] in ('uncaught', 'rejection', 'exception')]
            fields = ('event', 'origin', 'type', 'name', 'message')
            expected = Counter()
            if not isinstance(data.get('expected'), list):
                raise ValueError('fixture expected runtime multiset is missing')
            for item in data['expected']:
                if (not isinstance(item, dict) or set(item) != set(fields) | {'count'}
                        or item['event'] not in ('uncaught', 'rejection', 'exception')
                        or type(item['count']) is not int or item['count'] <= 0
                        or any(not isinstance(item[field], str) for field in ('origin', 'type', 'message'))
                        or item['name'] is not None and not isinstance(item['name'], str)):
                    raise ValueError('fixture runtime expectation is malformed')
                expected[tuple(item[field] for field in fields)] += item['count']
            actual = Counter((record['event'], *(record['data'].get(field) for field in fields[1:]))
                             for record in observed)
            event_keys = [record['stream'] + ':' + str(record['seq']) for record in observed]
            claimed = settlement['data'].get('eventKeys')
            if (actual != expected or not isinstance(claimed, list) or not all(isinstance(item, str) for item in claimed)
                    or len(claimed) != len(set(claimed)) or set(claimed) != set(event_keys)):
                raise ValueError('fixture settlement does not account for its exact runtime observations')
            evaluation.update(accepted=True, eventKeys=event_keys, subjectStatus='FAIL' if observed else None,
                              launch=launch['data']['launch'], streams=sorted(owned))
        except (OSError, TypeError, ValueError, KeyError) as error:
            errors.append(issue('runtime-evaluation-invalid', str(error)))
    return result


def runtime_issues(runtime, cases=()):
    """Pure conversion of runtime facts to non-dischargeable obligations."""
    if runtime is None:
        return []
    result = list(runtime['issues'])
    consumed = set()
    for evaluation in runtime.get('evaluations', []):
        if not evaluation['accepted'] or not runtime['complete']:
            continue
        owner = [case for case in cases if case['name'] == evaluation['owner']['case']]
        if (len(owner) == 1 and owner[0]['state'] == 'pass'
                and owner[0].get('kind') == 'case' and owner[0].get('source') == 'tap'):
            consumed.update(evaluation['eventKeys'])
        else:
            result.append(issue('runtime-evaluation-owner-incomplete', 'fixture owner has no unique passing TAP observation'))
    for record in runtime['records']:
        if (record['event'] in ('uncaught', 'rejection', 'exception')
                and record['stream'] + ':' + str(record['seq']) not in consumed):
            data = record['data']
            message = data.get('message') or data.get('name') or data.get('type') or 'uncaught value'
            origin = data.get('origin') or record['event']
            rendered = str(origin) + ': ' + str(message) if record['runtime'] == 'node' else str(message)
            result.append(dict(issue('runtime-process-failure', rendered, 'failure'),
                               eventKey=record['stream'] + ':' + str(record['seq'])))
    return result


def verify_runtime_bytes(runtime):
    if runtime is None:
        return None
    invalid = descriptor_error(runtime)
    if invalid:
        return invalid
    try:
        current = {str(path) for path in Path(runtime['eventsDirectory']).iterdir()}
        expected = {source['path'] for source in runtime['sources']
                    if Path(source['path']).parent == Path(runtime['eventsDirectory'])}
        if current != expected:
            return 'runtime channel membership changed after capture'
        for source in runtime.get('sources', []):
            if (not isinstance(source, dict) or not isinstance(source.get('path'), str)
                    or Path(source['path']).parent not in
                    (Path(runtime['eventsDirectory']), Path(runtime['directory']) / 'code')):
                return 'retained runtime source is outside its private channel'
            if sha256(Path(source['path']).read_bytes()) != source['sha256']:
                return 'runtime channel or producer differs from captured bytes'
        for evaluation in runtime.get('evaluations', []):
            if evaluation['accepted']:
                owner = evaluation['owner']
                if sha256(Path(owner['path']).read_bytes()) != owner['sha256']:
                    return 'fixture owner differs from its captured source bytes'
    except (OSError, KeyError, TypeError, ValueError):
        return 'retained runtime evidence is unavailable'
    return None


def classify_python(runtime, protocol):
    try:
        invalid = descriptor_error(runtime)
        if invalid:
            raise ValueError(invalid)
        helper = next(item for item in runtime['helpers'] if item['path'].endswith('python_runtime_evidence.py'))
        if helper['sha256'] != sha256((HERE / 'python_runtime_evidence.py').read_bytes()):
            raise ValueError('unittest adapter is not the current trusted implementation')
        adapter = load_python_adapter(helper['path'], helper['sha256'])
        root = runtime.get('rootStream')
        # A malformed root identity withholds credit, but valid callback siblings
        # in the current token-bound channel remain observed failures.
        records = [record for record in runtime['records'] if record['runtime'] == 'python'
                   and (root is None or record['stream'] == root)]
        return adapter.classify_unittest_events(records, protocol)
    except (OSError, ValueError, StopIteration) as error:
        return {'format': protocol, 'status': 'INCOMPLETE', 'counts': {'passCases': 0, 'failCases': 0, 'notExecutedCases': 0},
                'reason': 'typed unittest evidence unavailable: ' + str(error), 'complete': False,
                'executionProven': False, 'exclusions': [], 'cases': []}
