#!/usr/bin/env python3
"""Bound Python runtime and unittest events, independent of human output.

The parent owns a fresh SALAH_EVIDENCE_DIR and SALAH_EVIDENCE_TOKEN. This
launcher writes one private JSONL stream and runs the original Python target.
It observes standard TestResult callbacks; it does not parse terminal text,
change assertions, wrap arbitrary subprocesses, or grant ledger credit.
"""
import atexit
import functools
import importlib.machinery
import itertools
import json
import os
from pathlib import Path
import runpy
import struct
import sys
import threading
import traceback
import types
import unittest
import uuid
import weakref


SCHEMA = 'salah-runtime-events/1'


def instrumented_python_argv(argv, helper_path=None):
    """Keep interpreter flags in the interpreter, and execute its target here.

    Interactive/version/help invocations have no bounded target and are refused.
    Registered script, module and command-string invocations retain their args.
    """
    argv = list(argv)
    if not argv:
        raise ValueError('Python invocation has no interpreter')
    flags = {'-B', '-b', '-bb', '-d', '-E', '-I', '-O', '-OO', '-P',
             '-q', '-s', '-S', '-u', '-v', '-vv'}
    index = 1
    while index < len(argv):
        value = argv[index]
        if value in ('-m', '-c') or not value.startswith('-') or value == '-':
            break
        if value == '--':
            index += 1
            break
        if value in ('-W', '-X'):
            if index + 1 >= len(argv):
                raise ValueError('Python runtime option lacks its argument: ' + value)
            index += 2
        elif value in flags or value.startswith(('-W', '-X')):
            index += 1
        else:
            raise ValueError('unsupported bounded Python runtime option: ' + value)
    if index >= len(argv):
        raise ValueError('Python invocation has no script, module or command target')
    return argv[:index] + [str(helper_path or Path(__file__).resolve()), '--'] + argv[index:]


def _exception_data(exc_type, exc_value, exc_traceback=None):
    """Keep the actual exception and its first reporter-compatible message."""
    try:
        formatted = ''.join(traceback.format_exception(exc_type, exc_value, exc_traceback))
        only = ''.join(traceback.format_exception_only(exc_type, exc_value))
        message = next((line for line in only.splitlines() if line and not line.startswith((' ', '\t'))),
                       exc_type.__name__)
    except BaseException:
        formatted = message = getattr(exc_type, '__name__', 'unrepresentable exception')
    return {'type': getattr(exc_type, '__qualname__', str(exc_type)),
            'message': message, 'traceback': formatted}


class _Writer:
    def __init__(self):
        directory = os.environ.get('SALAH_EVIDENCE_DIR')
        self.token = os.environ.get('SALAH_EVIDENCE_TOKEN')
        if not directory or not self.token:
            raise ValueError('Python evidence requires a private directory and invocation token')
        self.directory = Path(directory)
        self.stream = str(uuid.uuid4())
        self.pid = os.getpid()
        self.ppid = os.getppid()
        self.seq = 0
        self.lock = threading.RLock()
        self.fd = os.open(self.directory / (self.stream + '.jsonl'),
                          os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)

    def emit(self, event, data):
        with self.lock:
            record = {'schema': SCHEMA, 'token': self.token, 'runtime': 'python',
                      'stream': self.stream, 'pid': self.pid, 'ppid': self.ppid,
                      'seq': self.seq, 'event': event, 'data': data}
            encoded = (json.dumps(record, ensure_ascii=True, separators=(',', ':')) + '\n').encode('utf-8')
            while encoded:
                size = os.write(self.fd, encoded)
                if size <= 0:
                    raise OSError('Python evidence write made no progress')
                encoded = encoded[size:]
            self.seq += 1

def _install_unittest_observer(writer):
    """Observe the base methods used by standard TextTestResult, exactly once."""
    states = weakref.WeakKeyDictionary()
    run_ids, occurrence_ids = itertools.count(1), itertools.count(1)

    def state(result):
        if result not in states:
            states[result] = {'runId': 'run-' + str(next(run_ids)), 'tests': {}}
        return states[result]

    def identity(result, test, *, start=False):
        current = state(result)
        is_subtest = isinstance(test, unittest.case._SubTest)
        is_fixture = isinstance(test, unittest.suite._ErrorHolder)
        parent = current['tests'].get(id(test.test_case)) if is_subtest else None
        known = current['tests'].get(id(test))
        if start or known is None:
            known = {'runId': current['runId'], 'occurrenceId': 'observation-' + str(next(occurrence_ids)),
                     'name': str(test), 'kind': 'fixture' if is_fixture else 'case',
                     'observation': 'subtest' if is_subtest else 'fixture' if is_fixture else 'test',
                     'testId': test.id()}
            member = test.test_case if is_subtest else test
            if isinstance(member, unittest.TestCase):
                known.update(module=type(member).__module__, cls=type(member).__qualname__,
                             method=member._testMethodName)
            if is_subtest:
                known.update(parentOccurrenceId=parent['data']['occurrenceId'] if parent else None,
                             parent=str(test.test_case), parentTestId=test.test_case.id())
            # Retain the live object until its root stops so Python cannot reuse
            # a subtest's object id for a later subtest in that same occurrence.
            current['tests'][id(test)] = {'object': test, 'data': known}
        else:
            known = known['data']
        return dict(known)

    def wrap(name, observe, *, before=False):
        method = getattr(unittest.TestResult, name)

        @functools.wraps(method)
        def observed(result, *args, **kwargs):
            if before:
                observe(result, *args, **kwargs)
            value = method(result, *args, **kwargs)
            if not before:
                observe(result, *args, **kwargs)
            return value

        setattr(unittest.TestResult, name, observed)

    def run_start(result):
        states[result] = {'runId': 'run-' + str(next(run_ids)), 'tests': {}}
        writer.emit('unittest.run.start', {'runId': state(result)['runId']})

    def run_stop(result):
        writer.emit('unittest.run.stop', {
            'runId': state(result)['runId'], 'testsRun': result.testsRun,
            'failures': len(result.failures), 'errors': len(result.errors),
            'skipped': len(result.skipped), 'expectedFailures': len(result.expectedFailures),
            'unexpectedSuccesses': len(result.unexpectedSuccesses), 'successful': result.wasSuccessful()})

    def test_start(result, test):
        writer.emit('unittest.test.start', identity(result, test, start=True))

    def test_stop(result, test):
        data = identity(result, test)
        writer.emit('unittest.test.stop', data)
        current = state(result)
        current['tests'] = {key: value for key, value in current['tests'].items()
                            if value['data']['occurrenceId'] != data['occurrenceId']
                            and value['data'].get('parentOccurrenceId') != data['occurrenceId']}

    def outcome(result, test, value, err=None, reason=None):
        data = identity(result, test)
        data.update(outcome=value, message=repr(reason) if value == 'skip' else '')
        if err is not None:
            data.update(_exception_data(*err))
        writer.emit('unittest.outcome', data)

    wrap('startTestRun', run_start, before=True)
    wrap('stopTestRun', run_stop)
    wrap('startTest', test_start, before=True)
    wrap('stopTest', test_stop)
    wrap('addSuccess', lambda result, test: outcome(result, test, 'success'))
    wrap('addFailure', lambda result, test, err: outcome(result, test, 'failure', err))
    wrap('addError', lambda result, test, err: outcome(result, test, 'error', err))
    wrap('addSkip', lambda result, test, reason: outcome(result, test, 'skip', reason=reason))
    wrap('addExpectedFailure', lambda result, test, err: outcome(result, test, 'expected-failure', err))
    wrap('addUnexpectedSuccess', lambda result, test: outcome(result, test, 'unexpected-success'))

    def subtest(result, test, subtest, err):
        value = 'success' if err is None else 'failure' if issubclass(err[0], test.failureException) else 'error'
        outcome(result, subtest, value, err)

    wrap('addSubTest', subtest)


def _dispatch(argv):
    if not argv:
        raise ValueError('Python evidence launcher requires a target after --')
    target, *arguments = argv
    # Replace the launcher's import-directory effect with the target's ordinary
    # script/cwd import path, respecting -I/-P safe_path behavior.
    if not sys.flags.safe_path:
        sys.path[0] = os.getcwd() if target in ('-m', '-c', '-') else str(Path(target).resolve().parent)
    module = types.ModuleType('__main__')
    module.__builtins__ = __builtins__
    sys.modules['__main__'] = module
    if target == '-m':
        if not arguments:
            raise ValueError('-m requires a module')
        sys.argv = arguments
        # This is CPython's -m entry implementation: unlike run_module's
        # temporary module, it retains __main__ for atexit and finalization.
        runpy._run_module_as_main(arguments[0], alter_argv=True)
    elif target in ('-c', '-'):
        if target == '-c' and not arguments:
            raise ValueError('-c requires a command string')
        source = arguments[0] if target == '-c' else sys.stdin.read()
        sys.argv = [target] + (arguments[1:] if target == '-c' else arguments)
        if target == '-':
            module.__file__ = '<stdin>'
        exec(compile(source, '<string>' if target == '-c' else '<stdin>', 'exec'), module.__dict__)
    else:
        sys.argv = argv
        path = Path(target).resolve()
        module.__file__ = str(path)
        module.__loader__ = importlib.machinery.SourceFileLoader('__main__', str(path))
        module.__cached__ = None
        exec(compile(path.read_bytes(), str(path), 'exec'), module.__dict__)


def _platform_exit_status(code):
    # CPython converts SystemExit's integer through C long before the platform
    # process boundary. The parent observes POSIX's low byte or Windows DWORD.
    bits = struct.calcsize('l') * 8
    if not -(1 << (bits - 1)) <= code < (1 << (bits - 1)):
        code = -1
    return code & (0xff if os.name == 'posix' else 0xffffffff)


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    if argv and argv[0] == '--':
        argv.pop(0)
    writer = _Writer()
    original_args = getattr(sys, 'orig_argv', [sys.executable, sys.argv[0]])
    helper_index = next((index for index, value in enumerate(original_args) if value == sys.argv[0]), 1)
    writer.emit('start', {'argv': original_args[:helper_index] + argv,
                          'parentStream': os.environ.get('SALAH_EVIDENCE_PARENT_STREAM')})
    _install_unittest_observer(writer)
    terminal = {'code': 0}
    # Registered before target callbacks, therefore runs after them (LIFO).
    # The OS closes the descriptor after shutdown; keeping it open also retains
    # any later unraisable event, which the consumer refuses after a terminal.
    atexit.register(lambda: writer.emit('exit', terminal))

    def exception_hook(exc_type, exc_value, exc_traceback):
        writer.emit('exception', dict(_exception_data(exc_type, exc_value, exc_traceback), origin='sys.excepthook'))
        sys.__excepthook__(exc_type, exc_value, exc_traceback)

    sys.excepthook = exception_hook
    original_thread_factory = threading._make_invoke_excepthook
    current_exception = sys.exc_info

    @functools.wraps(original_thread_factory)
    def thread_hook_factory():
        invoke = original_thread_factory()

        @functools.wraps(invoke)
        def observe_thread_exception(thread):
            # Observe the bootstrap's actual exception before its reporting
            # closure selects the application's replaceable excepthook. Keep
            # that closure intact, including its fallback and hook arguments.
            info = current_exception()
            if info[0] is not None and info[0] is not SystemExit:
                writer.emit('exception', dict(_exception_data(*info), origin='threading.excepthook'))
            return invoke(thread)

        return observe_thread_exception

    threading._make_invoke_excepthook = thread_hook_factory

    def observe_unraisable(event, args):
        # CPython emits this audit event before calling the selected public
        # hook. Replacing that hook changes presentation, not this observation.
        if event == 'sys.unraisablehook':
            _, exception = args
            writer.emit('exception', dict(_exception_data(
                exception.exc_type, exception.exc_value, exception.exc_traceback),
                origin='sys.unraisablehook'))

    sys.addaudithook(observe_unraisable)
    code = 0
    try:
        _dispatch(argv)
    except SystemExit as error:
        code = 0 if error.code is None else error.code if isinstance(error.code, int) else 1
        if error.code is not None and not isinstance(error.code, int):
            print(error.code, file=sys.stderr)
    except BaseException:
        info = sys.exc_info()
        writer.emit('exception', dict(_exception_data(*info), origin='launcher'))
        code = 130 if isinstance(info[1], KeyboardInterrupt) else 1
        # Preserve the program's selected human exception presentation. Its text
        # does not establish the failure and cannot erase the typed exception.
        hook = sys.excepthook
        (sys.__excepthook__ if hook is exception_hook else hook)(*info)
    finally:
        terminal['code'] = _platform_exit_status(int(code))
    return code


def classify_unittest_events(records, protocol='unittest-cases'):
    """Pure reconciliation of typed lifecycle facts; human text is not an input."""
    issues, cases, runs, observations, streams = [], [], {}, {}, {}
    issue_keys = set()

    def issue(code, message, kind='incomplete', source='unittest', **facts):
        key = code, message, facts.get('eventKey')
        if key not in issue_keys:
            issues.append({'code': code, 'kind': kind, 'message': message, 'source': source, 'discharge': None, **facts})
            issue_keys.add(key)

    def run_for(stream, data):
        run_id = data.get('runId')
        if not isinstance(run_id, str) or not run_id:
            issue('unittest.invalid_run', 'typed unittest observation lacks a run identity', 'integrity')
            run_id = '<invalid-run>'
        return runs.setdefault((stream, run_id), {'started': False, 'stopped': False, 'tests': [], 'outcomes': []})

    if not isinstance(records, (list, tuple)):
        issue('runtime.invalid_records', 'typed Python evidence is not a record sequence', 'integrity', 'process')
        records = []
    valid_outcomes = {'success', 'failure', 'error', 'skip', 'expected-failure', 'unexpected-success'}
    for record in records:
        if not isinstance(record, dict) or record.get('schema') != SCHEMA or record.get('runtime') != 'python':
            issue('runtime.invalid_record', 'invalid typed Python evidence record', 'integrity', 'process')
            continue
        stream = record.get('stream')
        if not isinstance(stream, str) or not stream:
            issue('runtime.invalid_stream', 'typed Python record lacks a stream identity', 'integrity', 'process')
            continue
        process = streams.setdefault(stream, {'seq': 0, 'started': False, 'stopped': False,
                                              'identity': (record.get('token'), record.get('pid'), record.get('ppid'))})
        if record.get('seq') != process['seq'] or type(record.get('seq')) is not int:
            issue('runtime.sequence', 'Python event sequence is incomplete or repeated', 'integrity', 'process')
        process['seq'] += 1
        if process['identity'] != (record.get('token'), record.get('pid'), record.get('ppid')):
            issue('runtime.identity', 'Python stream identity changed', 'integrity', 'process')
        data, event = record.get('data'), record.get('event')
        if not isinstance(data, dict):
            issue('runtime.invalid_data', 'typed Python event data is not an object', 'integrity', 'process')
            continue
        if process['stopped']:
            issue('runtime.after_exit', 'Python event follows its process terminal', 'integrity', 'process')
        if event == 'start':
            if process['started'] or record.get('seq') != 0:
                issue('runtime.repeated_start', 'Python stream has a repeated or displaced start', 'integrity', 'process')
            process['started'] = True
            continue
        if not process['started']:
            issue('runtime.missing_start', 'Python stream has no process start', source='process')
        if event == 'exit':
            process['stopped'] = True
            if type(data.get('code')) is not int:
                issue('runtime.invalid_exit', 'Python exit lacks an integer code', 'integrity', 'process')
            continue
        if event == 'exception':
            issue('runtime.exception', str(data.get('message') or 'unhandled Python exception'), 'failure', 'process',
                  eventKey=stream + ':' + str(record.get('seq')))
            continue
        if event not in ('unittest.run.start', 'unittest.run.stop', 'unittest.test.start',
                         'unittest.test.stop', 'unittest.outcome'):
            issue('runtime.unknown_event', 'unsupported Python runtime event: ' + str(event), 'integrity', 'process')
            continue
        run = run_for(stream, data)
        if event == 'unittest.run.start':
            if run['started']:
                issue('unittest.repeated_run', 'unittest run identity was reused', 'integrity')
            run['started'] = True
            continue
        if not run['started'] or run['stopped']:
            issue('unittest.outside_run', 'unittest observation lies outside its started run', 'integrity')
        if event == 'unittest.run.stop':
            run['stopped'] = True
            run['summary'] = data
            continue
        occurrence, name = data.get('occurrenceId'), data.get('name')
        if not isinstance(occurrence, str) or not occurrence or not isinstance(name, str) or not name:
            issue('unittest.invalid_identity', 'typed unittest observation lacks an exact identity', 'integrity')
            continue
        key = stream, occurrence
        observation = observations.setdefault(key, {'data': data, 'stream': stream, 'started': False, 'stopped': False,
                                                    'outcomes': [], 'children': []})
        if any(observation['data'].get(field) != data.get(field)
               for field in ('runId', 'name', 'kind', 'observation', 'parentOccurrenceId',
                             'testId', 'parentTestId', 'module', 'cls', 'method')):
            issue('unittest.changed_identity', 'unittest occurrence identity changed: ' + name, 'integrity')
        if event == 'unittest.test.start':
            if observation['started']:
                issue('unittest.repeated_start', 'unittest occurrence started twice: ' + name, 'integrity')
            observation['started'] = True
            run['tests'].append(key)
        elif event == 'unittest.test.stop':
            if not observation['started'] or observation['stopped']:
                issue('unittest.invalid_stop', 'unittest occurrence has no unique start/stop: ' + name, 'integrity')
            observation['stopped'] = True
        else:
            value = data.get('outcome')
            if not isinstance(value, str) or value not in valid_outcomes or not isinstance(data.get('message'), str):
                issue('unittest.invalid_outcome', 'invalid typed unittest outcome for ' + name, 'integrity')
                continue
            observation['outcomes'].append(data)
            run['outcomes'].append(data)
            if data.get('observation') == 'subtest':
                parent_id = data.get('parentOccurrenceId')
                parent = observations.get((stream, parent_id)) if isinstance(parent_id, str) else None
                if parent is None or not parent['started'] or parent['stopped']:
                    issue('unittest.invalid_parent', 'subtest has no active parent: ' + name, 'integrity')
                else:
                    parent['children'].append(key)
            elif data.get('kind') != 'fixture' and (not observation['started'] or observation['stopped']):
                issue('unittest.outcome_without_start', 'unittest outcome has no active occurrence: ' + name, 'integrity')

    for process in streams.values():
        if not process['started'] or not process['stopped']:
            issue('runtime.unfinished', 'Python process lifecycle is incomplete', source='process')
    if not streams:
        issue('runtime.missing', 'no typed Python process evidence was captured', source='process')

    event_order = {id(record.get('data')): index for index, record in enumerate(records) if isinstance(record, dict)}
    case_order = []

    def add_case(data, state, message, stream, suffix=''):
        case = {'name': data['name'], 'state': state, 'message': message,
                'kind': data.get('kind', 'case'), 'source': 'unittest',
                'occurrenceId': stream + ':' + data['occurrenceId'] + suffix}
        # Identity and display serve separate consumers. Keep the established
        # ledger title byte-for-byte while exposing the actual object's id().
        for field in ('testId', 'observation', 'module', 'cls', 'method', 'parentTestId'):
            if field in data:
                case[field] = data[field]
        if data.get('parent') is not None:
            case['parent'] = data['parent']
            case['parentOccurrenceId'] = stream + ':' + str(data.get('parentOccurrenceId'))
        case_order.append((event_order.get(id(data), len(records)), case))

    # Observation order is start order, while a parent's final outcome follows
    # its subtest outcomes. Sort leaves by their actual outcome event order.
    ordered = []
    for key, observation in observations.items():
        data = observation['data']
        if data.get('kind') not in ('case', 'fixture') or data.get('observation') not in ('test', 'subtest', 'fixture'):
            issue('unittest.invalid_kind', 'unittest observation kind is invalid', 'integrity')
        if data.get('observation') == 'test' and (not observation['started'] or not observation['stopped']):
            issue('unittest.unfinished', 'unittest occurrence did not stop: ' + data['name'])
        for index, outcome in enumerate(observation['outcomes']):
            value = outcome['outcome']
            if data.get('observation') == 'subtest' and value == 'success':
                continue  # Standard unittest exposes the successful parent once.
            state = {'success': 'pass', 'failure': 'fail', 'error': 'fail', 'skip': 'not-executed',
                     'expected-failure': 'incomplete', 'unexpected-success': 'pass'}[value]
            if value == 'expected-failure':
                issue('unittest.expected_failure', 'unittest expected failure requires explicit policy: ' + data['name'])
            elif value == 'unexpected-success':
                issue('unittest.unexpected_success', 'unittest reports unexpected success for ' + data['name'], 'failure')
            ordered.append((outcome, state, index, observation))
        if not observation['outcomes'] and data.get('observation') == 'test':
            if observation['stopped'] and observation['children']:
                continue
            issue('unittest.missing_outcome', 'unittest occurrence has no result: ' + data['name'])
            add_case(data, 'incomplete', 'unittest observation started without a terminal outcome', observation['stream'])
    for outcome, state, index, observation in sorted(ordered, key=lambda item: event_order.get(id(item[0]), -1)):
        add_case(outcome, state, outcome['message'], observation['stream'],
                 '/' + str(index + 1) if len(observation['outcomes']) > 1 else '')
    cases = [case for _, case in sorted(case_order, key=lambda item: item[0])]

    fields = {'failures': 'failure', 'errors': 'error', 'skipped': 'skip',
              'expectedFailures': 'expected-failure', 'unexpectedSuccesses': 'unexpected-success'}
    for run in runs.values():
        if not run['started'] or not run['stopped']:
            issue('unittest.unfinished_run', 'unittest run has no complete start/stop lifecycle')
            continue
        summary = run['summary']
        counts = {'testsRun': len(run['tests']), **{field: sum(item['outcome'] == value for item in run['outcomes'])
                                                   for field, value in fields.items()}}
        for field, actual in counts.items():
            if type(summary.get(field)) is not int or summary[field] != actual:
                issue('unittest.summary_mismatch', 'unittest typed summary disagrees on ' + field, 'integrity')
        expected = not any(item['outcome'] in ('failure', 'error', 'unexpected-success') for item in run['outcomes'])
        if type(summary.get('successful')) is not bool or summary['successful'] != expected:
            issue('unittest.summary_mismatch', 'unittest typed summary disagrees on success', 'integrity')
    if not runs or not cases:
        issue('unittest.empty_population', 'no completed typed unittest population was captured')
    counts = {'tests': sum(len(run['tests']) for run in runs.values()),
              'startedTests': sum(len(run['tests']) for run in runs.values()),
              'passCases': sum(case['state'] == 'pass' for case in cases),
              'failCases': sum(case['state'] == 'fail' for case in cases),
              'notExecutedCases': sum(case['state'] == 'not-executed' for case in cases),
              'incompleteCases': sum(case['state'] == 'incomplete' for case in cases)}
    complete = not issues
    failure = any(case['state'] == 'fail' for case in cases) or any(item['kind'] == 'failure' for item in issues)
    status = 'FAIL' if failure else 'INCOMPLETE' if not complete or any(case['state'] != 'pass' for case in cases) else 'PASS'
    return {'format': protocol, 'status': status, 'counts': counts, 'summary': counts,
            'reason': 'complete typed unittest lifecycle' if complete else 'typed unittest completion not proved',
            'exclusions': [], 'executionProven': complete, 'complete': complete,
            'cases': cases, 'issues': issues, 'events': list(records)}


if __name__ == '__main__':
    raise SystemExit(main())
