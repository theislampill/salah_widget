"""Real-child controls for completed subtrees in a still-active channel."""
import copy
import importlib.util
import json
import os
from pathlib import Path
import queue
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
import uuid


ROOT = Path(__file__).resolve().parents[1]
MODULE_PATH = Path(os.environ.get('R0028_RUNTIME_UNDER_TEST',
                                 ROOT / 'tools/cp9/runtime_evidence.py'))
spec = importlib.util.spec_from_file_location('r0028_channel_runtime', MODULE_PATH)
runtime = importlib.util.module_from_spec(spec)
exec(compile(MODULE_PATH.read_bytes(), str(MODULE_PATH), 'exec'), runtime.__dict__)


class ChannelScopeTests(unittest.TestCase):
    def setUp(self):
        retained = os.environ.get('R0028_SCOPE_EVIDENCE_OUTPUT')
        if retained:
            self.root = Path(retained).resolve() / self.id().split('.')[-1]
            self.root.mkdir(parents=True, exist_ok=False)
        else:
            temporary = tempfile.TemporaryDirectory(prefix='r0028-channel-scope-')
            self.addCleanup(temporary.cleanup)
            self.root = Path(temporary.name)
        self.serial = 0
        self.capture_serial = 0

    def active_parent(self, child_source='void 0;'):
        """A real spawnSync scope beside a ready, intentionally active worker."""
        self.serial += 1
        case = self.root / str(self.serial)
        case.mkdir()
        parent = case / 'parent.cjs'
        parent.write_text("""const {spawnSync}=require('node:child_process');
const {Worker}=require('node:worker_threads');
const sibling=new Worker(`const {parentPort}=require('node:worker_threads');
parentPort.once('message',()=>{});parentPort.postMessage('ready');`,{eval:true});
sibling.once('message',()=>{
  const result=spawnSync(process.execPath,['-e',CHILD_SOURCE]);
  const request=process[Symbol.for('salah-runtime-evidence.children/1')].completed(result);
  console.log(JSON.stringify(request));
  process.stdin.once('data',()=>{
    spawnSync(process.execPath,['-e','void 0']);
    sibling.postMessage('finish');process.stdin.destroy();
  });
});
""".replace('CHILD_SOURCE', json.dumps(child_source)), encoding='utf-8')
        argv, env, descriptor = runtime.prepare_runtime(
            ['node', str(parent)], case / 'channel', os.environ,
            bound_inputs={str(parent): runtime.sha256(parent.read_bytes())})
        process = subprocess.Popen(argv, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                   stderr=subprocess.PIPE, text=True)

        def cleanup():
            if process.poll() is None:
                process.kill()
            process.communicate(timeout=10)
        self.addCleanup(cleanup)
        output = queue.Queue()
        threading.Thread(target=lambda: output.put(process.stdout.readline()), daemon=True).start()
        line = output.get(timeout=15)
        self.assertTrue(line, 'parent did not publish a completed child scope')
        request = json.loads(line)
        self.assertEqual(request['descriptor'], descriptor)
        self.assertIsNone(process.poll(), 'scope must be read while its parent is active')
        return process, request

    def capture_scope(self, request):
        self.assertTrue(callable(getattr(runtime, 'capture_runtime_scope', None)),
                        'completed child scope collector is unavailable')
        captured = runtime.capture_runtime_scope(request['descriptor'], request['execution'], request['scope'])
        self.capture_serial += 1
        (self.root / ('scope-capture-' + str(self.capture_serial) + '.json')).write_text(
            json.dumps(captured, indent=2, ensure_ascii=True) + '\n', encoding='utf-8')
        return captured

    def finish_parent(self, process, descriptor):
        stdout, stderr = process.communicate('finish\n', timeout=10)
        self.assertEqual(process.returncode, 0, stderr + stdout)
        return runtime.capture_runtime(descriptor, {'state': 'exited', 'returnCode': 0})

    @staticmethod
    def stream_records(descriptor):
        return {path: [json.loads(line) for line in path.read_bytes().splitlines()]
                for path in Path(descriptor['eventsDirectory']).glob('*.jsonl')}

    @staticmethod
    def write_records(path, records):
        for seq, record in enumerate(records):
            record['seq'] = seq
        path.write_text(''.join(json.dumps(record) + '\n' for record in records), encoding='utf-8')

    def test_node_reporter_opt_in_freezes_both_helpers_and_preserves_test_args(self):
        argv = ['node', '--test', '--test-concurrency=1', 'literal.test.cjs']
        try:
            actual, env, descriptor = runtime.prepare_runtime(
                argv, self.root / 'channel', os.environ, node_test_reporter=True)
        except TypeError as error:
            self.fail('Node reporter opt-in is unavailable: ' + str(error))
        self.assertEqual([Path(item['path']).name for item in descriptor['helpers']],
                         ['node_runtime_evidence.cjs', 'node_test_reporter.cjs'])
        self.assertEqual([arg for arg in actual if not arg.startswith('--test-reporter')], argv)
        self.assertIn('--test-reporter=tap', actual)
        self.assertEqual(actual.count('--test-reporter-destination=stdout'), 2)
        reporter = descriptor['helpers'][1]
        self.assertIn('--test-reporter=' + Path(reporter['path']).as_uri(), actual)
        self.assertEqual(env['SALAH_EVIDENCE_NODE_REPORTER'], reporter['path'])
        self.assertEqual(env['SALAH_EVIDENCE_NODE_REPORTER_SHA256'], reporter['sha256'])
        self.assertEqual(Path(reporter['path']).read_bytes(),
                         (ROOT / 'tools/cp9/node_test_reporter.cjs').read_bytes())
        self.assertIsNone(runtime.descriptor_error(descriptor))

    def test_non_opt_in_descriptor_rejects_an_extra_reporter(self):
        _, env, descriptor = runtime.prepare_runtime(
            ['node', '-e', '0'], self.root / 'channel', os.environ)
        self.assertNotIn('nodeTestReporter', descriptor)
        self.assertNotIn('SALAH_EVIDENCE_NODE_REPORTER', env)
        descriptor['helpers'].append({'path': str(self.root / 'channel/code/node_test_reporter.cjs'),
                                      'sha256': '0' * 64})
        self.assertIsNotNone(runtime.descriptor_error(descriptor))

    def test_node_reporter_typed_events_complete_with_tap_diagnostics(self):
        script = self.root / 'literal.test.cjs'
        script.write_text("require('node:test')('literal test',()=>{});\n", encoding='utf-8')
        actual, env, descriptor = runtime.prepare_runtime(
            ['node', '--test', str(script)], self.root / 'channel with spaces # ü', os.environ,
            node_test_reporter=True)
        result = subprocess.run(actual, env=env, capture_output=True, timeout=10)
        self.assertEqual(result.returncode, 0, result.stderr.decode())
        captured = runtime.capture_runtime(descriptor, {'state': 'exited', 'returnCode': 0})
        self.assertTrue(captured['complete'], captured['issues'])
        typed = [record for record in captured['records'] if record['event'].startswith('node.test.')]
        self.assertTrue(any(record['event'] == 'node.test.outcome'
                            and record['data'].get('name') == 'literal test' for record in typed))
        self.assertIn(b'ok 1 - literal test', result.stdout)
        self.assertIsNone(runtime.verify_runtime_bytes(captured))

    def test_assertion_issue_is_independent_of_case_credit(self):
        record = {'runtime': 'node', 'stream': 'typed-stream', 'seq': 2,
                  'event': 'assertion.issue', 'data': {'message': 'unregistered call'}}
        evidence = {'issues': [], 'records': [record], 'complete': True}
        issues = runtime.runtime_issues(evidence, [{'name': 'known', 'state': 'fail'}])
        self.assertEqual(len(issues), 1)
        self.assertEqual(issues[0]['kind'], 'incomplete')
        self.assertIsNone(issues[0]['discharge'])

    def test_completed_scope_survives_active_sibling_and_parent_suffix(self):
        process, request = self.active_parent()
        captured = self.capture_scope(request)
        self.assertTrue(captured['complete'], captured['issues'])
        self.assertEqual(captured['rootExit'], 0)
        self.assertNotEqual(captured['rootStream'], request['scope']['parentStream'])
        self.assertEqual({record['pid'] for record in captured['records']}, {request['scope']['pid']})
        self.assertIsNone(runtime.verify_runtime_bytes(captured))
        outer = self.finish_parent(process, request['descriptor'])
        self.assertTrue(outer['complete'], outer['issues'])
        self.assertIsNone(runtime.verify_runtime_bytes(captured), 'unrelated suffix must not invalidate a completed child')
        self.assertTrue(all(record in outer['records'] for record in captured['records']))

    def test_spawn_result_owns_one_scope_even_when_the_os_pid_repeats(self):
        # Emulate Windows PID reuse at the native return boundary. This checks selection,
        # while the real-child tests above prove the independent subprocess lifecycle.
        shim = self.root / 'reuse.cjs'
        shim.write_text("""const cp = require('node:child_process');
cp.spawnSync = () => ({pid: 42117, status: 0, signal: null});
globalThis.unobservedResult = cp.spawnSync();
""", encoding='utf-8')
        parent = self.root / 'parent.cjs'
        parent.write_text("""const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const observer = process[Symbol.for('salah-runtime-evidence.children/1')];
const bridge = spawnSync('python', ['capture']);
const old = spawnSync(process.execPath, ['-e', 'void 1']);
const current = spawnSync(process.execPath, ['-e', 'void 2']);
assert.equal(bridge.pid, current.pid);
assert.equal(old.pid, current.pid);
for (const other of [bridge, old, current.pid, {...current}, globalThis.unobservedResult]) {
  assert.throws(() => observer.completed(other), /completed Node child identity/);
}
current.status = 1;
assert.throws(() => observer.completed(current), /completed Node child identity/);
current.status = 0;
const request = observer.completed(current);
assert.throws(() => observer.completed(current), /completed Node child identity/);
console.log(JSON.stringify(request));
""", encoding='utf-8')
        argv, env, descriptor = runtime.prepare_runtime(
            ['node', str(parent)], self.root / 'channel', os.environ,
            bound_inputs={str(parent): runtime.sha256(parent.read_bytes()),
                          str(shim): runtime.sha256(shim.read_bytes())})
        env['NODE_OPTIONS'] = '--require "' + shim.as_posix() + '" ' + env['NODE_OPTIONS']
        result = subprocess.run(argv, env=env, capture_output=True, text=True, timeout=10)
        self.assertEqual(result.returncode, 0, result.stderr)
        request = json.loads(result.stdout)
        records = next(iter(self.stream_records(descriptor).values()))
        launches = [record['data'] for record in records if record['event'] == 'child-launch']
        ends = [record['data'] for record in records if record['event'] == 'child-end']
        self.assertEqual([end['pid'] for end in ends], [42117] * 3)
        self.assertEqual(len({end['launch'] for end in ends}), 3)
        self.assertEqual(launches[-1]['argv'], ['-e', 'void 2'])
        self.assertEqual(request['scope'], {'parentStream': records[0]['stream'],
                                           'launch': launches[-1]['launch'], 'pid': 42117})
        self.assertFalse(self.capture_scope(request)['complete'], 'emulated child must earn no raw runtime credit')

    def test_unrelated_partially_appended_stream_does_not_invalidate_completed_scope(self):
        _, request = self.active_parent()
        for path, records in self.stream_records(request['descriptor']).items():
            if records[0].get('threadId', 0) > 0:
                with path.open('ab') as handle:
                    handle.write(b'{"stillWriting":')
        captured = self.capture_scope(request)
        self.assertTrue(captured['complete'], captured['issues'])
        self.assertIsNone(runtime.verify_runtime_bytes(captured))

    def test_late_child_crash_survives_scope_incompletion_and_outer_capture(self):
        for truncated in (False, True):
            with self.subTest(truncated=truncated):
                process, request = self.active_parent("console.log('PASS facade');setImmediate(()=>{throw Error('late child crash')});")
                if truncated:
                    for path, records in self.stream_records(request['descriptor']).items():
                        if records[0]['pid'] == request['scope']['pid']:
                            path.write_bytes(path.read_bytes()[:-1])
                captured = self.capture_scope(request)
                self.assertEqual(captured['complete'], not truncated, captured['issues'])
                failures = [item for item in runtime.runtime_issues(captured) if item['kind'] == 'failure']
                self.assertTrue(any('late child crash' in item['message'] for item in failures))
                outer = self.finish_parent(process, request['descriptor'])
                outer_failures = [item for item in runtime.runtime_issues(outer) if item['kind'] == 'failure']
                self.assertTrue(any(item['eventKey'] == failures[0]['eventKey'] for item in outer_failures))

    def test_parent_boundary_corruption_refuses_child_credit(self):
        variants = ('missing-launch', 'duplicate-launch', 'missing-end', 'duplicate-end',
                    'end-pid', 'scope-pid', 'end-code', 'execution-code', 'signal', 'reordered-end')
        for variant in variants:
            with self.subTest(variant=variant):
                process, request = self.active_parent()
                parent_path = Path(request['descriptor']['eventsDirectory']) / (request['scope']['parentStream'] + '.jsonl')
                records = self.stream_records(request['descriptor'])[parent_path]
                launch = next(record for record in records if record['event'] == 'child-launch'
                              and record['data']['launch'] == request['scope']['launch'])
                end = next(record for record in records if record['event'] == 'child-end'
                           and record['data']['launch'] == request['scope']['launch'])
                if variant == 'missing-launch':
                    records.remove(launch)
                elif variant == 'duplicate-launch':
                    records.insert(records.index(launch), copy.deepcopy(launch))
                elif variant == 'missing-end':
                    records.remove(end)
                elif variant == 'duplicate-end':
                    records.append(copy.deepcopy(end))
                elif variant == 'end-pid':
                    end['data']['pid'] += 1
                elif variant == 'scope-pid':
                    request['scope']['pid'] += 1
                elif variant == 'end-code':
                    end['data']['code'] = 1
                elif variant == 'execution-code':
                    request['execution']['returnCode'] = 1
                elif variant == 'signal':
                    end['data']['signal'] = 'SIGTERM'
                elif variant == 'reordered-end':
                    records.remove(end)
                    records.insert(records.index(launch), end)
                self.write_records(parent_path, records)
                captured = self.capture_scope(request)
                self.assertFalse(captured['complete'], variant)
                self.finish_parent(process, request['descriptor'])

    def test_missing_child_start_retains_captured_failure(self):
        process, request = self.active_parent("throw Error('failure before damaged start');")
        for path, records in self.stream_records(request['descriptor']).items():
            if records[0]['pid'] == request['scope']['pid']:
                self.write_records(path, records[1:])
        captured = self.capture_scope(request)
        self.assertFalse(captured['complete'])
        self.assertTrue(any(item['kind'] == 'failure' and 'failure before damaged start' in item['message']
                            for item in runtime.runtime_issues(captured)))
        self.finish_parent(process, request['descriptor'])

    def test_completed_scope_requires_every_descendant(self):
        child = "require('node:child_process').spawnSync(process.execPath,['-e','void 0']);"
        for variant in ('missing', 'truncated', 'parent-pid'):
            with self.subTest(variant=variant):
                process, request = self.active_parent(child)
                pristine = self.capture_scope(request)
                self.assertTrue(pristine['complete'], pristine['issues'])
                descendant = next(path for path, records in self.stream_records(request['descriptor']).items()
                                  if records[0]['data'].get('parentStream') == pristine['rootStream'])
                if variant == 'missing':
                    descendant.unlink()
                elif variant == 'truncated':
                    descendant.write_bytes(descendant.read_bytes()[:-1])
                else:
                    records = self.stream_records(request['descriptor'])[descendant]
                    for record in records:
                        record['ppid'] += 1
                    self.write_records(descendant, records)
                captured = self.capture_scope(request)
                self.assertFalse(captured['complete'], variant)
                self.finish_parent(process, request['descriptor'])

    def test_late_descendant_crash_cannot_be_waived_by_parent_pass(self):
        child = "require('node:child_process').spawnSync(process.execPath,['-e',`setImmediate(()=>{throw Error('descendant late crash')})`]);console.log('PASS wrapper');"
        process, request = self.active_parent(child)
        captured = self.capture_scope(request)
        self.assertTrue(captured['complete'], captured['issues'])
        self.assertEqual(captured['rootExit'], 0)
        failure, = [item for item in runtime.runtime_issues(captured) if item['kind'] == 'failure']
        self.assertIn('descendant late crash', failure['message'])
        outer = self.finish_parent(process, request['descriptor'])
        self.assertTrue(any(item.get('eventKey') == failure['eventKey'] for item in runtime.runtime_issues(outer)))

    def test_scoped_retained_bytes_refuse_prefix_subtree_or_helper_change(self):
        for variant in ('prefix-truncated', 'prefix-changed', 'prefix-argv', 'child-truncated', 'child-appended', 'helper'):
            with self.subTest(variant=variant):
                process, request = self.active_parent()
                captured = self.capture_scope(request)
                self.assertTrue(captured['complete'], captured['issues'])
                # Preserve the scope captured beside a live sibling, then let
                # the parent's final child launch finish before corrupting
                # retained bytes. Helper tampering must reach re-verification.
                outer = self.finish_parent(process, request['descriptor'])
                self.assertTrue(outer['complete'], outer['issues'])
                self.assertIsNone(runtime.verify_runtime_bytes(captured))
                parent = Path(captured['parentPrefix']['path'])
                child = Path(captured['eventsDirectory']) / (captured['rootStream'] + '.jsonl')
                if variant == 'prefix-truncated':
                    parent.write_bytes(parent.read_bytes()[:captured['parentPrefix']['prefixBytes'] - 1])
                elif variant == 'prefix-changed':
                    parent.write_bytes(parent.read_bytes().replace(b'"spawnSync"', b'"execFileSync"', 1))
                elif variant == 'prefix-argv':
                    parent.write_bytes(parent.read_bytes().replace(b'parent.cjs', b'parenz.cjs', 1))
                elif variant == 'child-truncated':
                    child.write_bytes(child.read_bytes()[:-1])
                elif variant == 'child-appended':
                    with child.open('ab') as handle:
                        handle.write(b'{}\n')
                else:
                    helper = Path(captured['helpers'][0]['path'])
                    helper.write_bytes(helper.read_bytes() + b'\n// altered after capture\n')
                self.assertIsNotNone(runtime.verify_runtime_bytes(captured), variant)

    def test_new_descendant_or_duplicate_child_refuses_retained_scope(self):
        for duplicate_root in (False, True):
            with self.subTest(duplicate_root=duplicate_root):
                process, request = self.active_parent()
                captured = self.capture_scope(request)
                child = Path(captured['eventsDirectory']) / (captured['rootStream'] + '.jsonl')
                records = self.stream_records(request['descriptor'])[child]
                stream = str(uuid.uuid4())
                for record in records:
                    record['stream'] = stream
                if not duplicate_root:
                    records[0]['data']['parentStream'] = captured['rootStream']
                    records[0]['data']['launch'] = 'unexpected-descendant'
                self.write_records(child.with_name(stream + '.jsonl'), records)
                self.assertIsNotNone(runtime.verify_runtime_bytes(captured))
                self.assertFalse(self.capture_scope(request)['complete'])
                self.finish_parent(process, request['descriptor'])

    def test_missing_or_stale_reporter_helper_cannot_complete(self):
        for variant in ('missing', 'stale', 'unlisted'):
            with self.subTest(variant=variant):
                self.serial += 1
                actual, env, descriptor = runtime.prepare_runtime(
                    ['node', '-e', 'void 0'], self.root / str(self.serial), os.environ,
                    node_test_reporter=True)
                # This helper-binding control does not invoke the Node test
                # runner; it exercises the channel's mandatory producer set.
                result = subprocess.run(actual, env=env, capture_output=True, timeout=10)
                execution = {'state': 'exited', 'returnCode': result.returncode}
                frozen = runtime.capture_runtime(descriptor, execution)
                self.assertTrue(frozen['complete'], frozen['issues'])
                helper = Path(descriptor['helpers'][1]['path'])
                if variant == 'missing':
                    helper.unlink()
                elif variant == 'stale':
                    helper.write_bytes(helper.read_bytes() + b'\n// changed\n')
                else:
                    descriptor['helpers'].pop()
                self.assertFalse(runtime.capture_runtime(descriptor, execution)['complete'])
                self.assertIsNotNone(runtime.verify_runtime_bytes(frozen))

    def test_invalid_scope_or_execution_never_raises_or_grants_credit(self):
        process, request = self.active_parent("throw Error('still observed');")
        for scope in (None, {}, dict(request['scope'], pid=True), dict(request['scope'], parentStream='../other')):
            with self.subTest(scope=scope):
                malformed = dict(request, scope=scope)
                self.assertFalse(self.capture_scope(malformed)['complete'])
        for execution in (None, {}, {'state': 'exited', 'returnCode': '1'},
                          {'state': 'exited', 'returnCode': True}):
            with self.subTest(execution=execution):
                malformed = dict(request, execution=execution)
                captured = self.capture_scope(malformed)
                self.assertFalse(captured['complete'])
                self.assertTrue(any(item['kind'] == 'failure' for item in runtime.runtime_issues(captured)))
        self.finish_parent(process, request['descriptor'])

    def test_invalid_lineage_and_unknown_typed_events_refuse_but_preserve_failures(self):
        for variant in ('lineage-list', 'unknown-node', 'unknown-assertion', 'parent-unknown', 'thread-change'):
            with self.subTest(variant=variant):
                process, request = self.active_parent("throw Error('retained original failure');")
                streams = self.stream_records(request['descriptor'])
                child = next(path for path, records in streams.items() if records[0]['pid'] == request['scope']['pid'])
                records = streams[child]
                if variant == 'lineage-list':
                    records[0]['data']['parentStream'] = ['malformed']
                elif variant == 'thread-change':
                    records[-1]['threadId'] += 1
                else:
                    target = child
                    if variant == 'parent-unknown':
                        target = next(path for path, values in streams.items()
                                      if values[0]['stream'] == request['scope']['parentStream'])
                        records = streams[target]
                    invented = copy.deepcopy(records[-1])
                    invented['event'] = 'node.test.unknown' if variant == 'unknown-node' else 'assertion.unknown'
                    invented['data'] = {}
                    records.insert(len(records) - 1, invented)
                    child = target
                self.write_records(child, records)
                captured = self.capture_scope(request)
                self.assertFalse(captured['complete'], variant)
                self.assertTrue(any(item['kind'] == 'failure' for item in runtime.runtime_issues(captured)), variant)
                self.finish_parent(process, request['descriptor'])

    def test_retained_record_identity_must_still_match_child_bytes(self):
        process, request = self.active_parent()
        captured = self.capture_scope(request)
        self.assertTrue(captured['complete'])
        captured['records'][0]['seq'] += 1
        self.assertIsNotNone(runtime.verify_runtime_bytes(captured))
        self.finish_parent(process, request['descriptor'])


class ChannelScopeMutationTests(unittest.TestCase):
    def test_scope_binding_and_membership_mutations_are_killed(self):
        retained = os.environ.get('R0028_SCOPE_MUTATION_OUTPUT')
        if retained:
            root = Path(retained).resolve()
            root.mkdir(parents=True, exist_ok=False)
        else:
            temporary = tempfile.TemporaryDirectory(prefix='r0028-scope-mutants-')
            self.addCleanup(temporary.cleanup)
            root = Path(temporary.name)
        source = MODULE_PATH.read_text(encoding='utf-8')
        selection = "    current = _capture_runtime_scope(runtime, runtime['scopeExecution'], scope, _read_runtime_channel(runtime))"
        seeds = [
            ('ignore-parent-prefix-digest', 'test_scoped_retained_bytes_refuse_prefix_subtree_or_helper_change',
             "    if current['parentPrefix'] != runtime['parentPrefix']:",
             "    current['parentPrefix']['sha256'] = runtime['parentPrefix']['sha256']\n"
             "    if current['parentPrefix'] != runtime['parentPrefix']:"),
            ('freeze-membership-before-reselection', 'test_new_descendant_or_duplicate_child_refuses_retained_scope',
             selection,
             "    snapshot = _read_runtime_channel(runtime)\n"
             "    snapshot['entries'] = {name: entry for name, entry in snapshot['entries'].items()\n"
             "                           if name in set(members) | {scope['parentStream']}}\n"
             "    current = _capture_runtime_scope(runtime, runtime['scopeExecution'], scope, snapshot)"),
            ('omit-descendant-parent-pid', 'test_completed_scope_requires_every_descendant',
             "data.get('kind') == 'process' and start['ppid'] != launch['pid']",
             "data.get('kind') == 'process' and False"),
        ]
        results = []
        for name, target, before, after in seeds:
            with self.subTest(seed=name):
                self.assertEqual(source.count(before), 1, name)
                code = root / name
                code.mkdir()
                for helper in ('node_runtime_evidence.cjs', 'node_test_reporter.cjs'):
                    shutil.copyfile(MODULE_PATH.with_name(helper), code / helper)
                module = code / 'runtime_evidence.py'
                env = dict(os.environ, R0028_RUNTIME_UNDER_TEST=str(module))
                env.pop('R0028_SCOPE_EVIDENCE_OUTPUT', None)
                env.pop('R0028_SCOPE_MUTATION_OUTPUT', None)
                argv = [sys.executable, '-B', str(Path(__file__).resolve()), 'ChannelScopeTests.' + target, '-v']
                module.write_text(source, encoding='utf-8')
                healthy = subprocess.run(argv, env=env, capture_output=True, timeout=30)
                (code / 'healthy.log').write_bytes(healthy.stdout + healthy.stderr)
                self.assertEqual(healthy.returncode, 0, (healthy.stdout + healthy.stderr).decode())
                mutated = source.replace(before, after)
                compile(mutated, str(module), 'exec')
                module.write_text(mutated, encoding='utf-8')
                mutant = subprocess.run(argv, env=env, capture_output=True, timeout=30)
                output = mutant.stdout + mutant.stderr
                (code / 'mutant.log').write_bytes(output)
                self.assertEqual(mutant.returncode, 1, output.decode())
                self.assertIn(b'AssertionError', output)
                self.assertIn(b'FAILED (failures=', output)
                for inadmissible in (b'ERROR:', b'SyntaxError', b'ImportError', b'ModuleNotFoundError', b'NameError'):
                    self.assertNotIn(inadmissible, output)
                results.append({'seed': name, 'target': target, 'healthyExit': healthy.returncode,
                                'mutantExit': mutant.returncode, 'status': 'KILLED',
                                'healthyLog': str(code / 'healthy.log'), 'mutantLog': str(code / 'mutant.log'),
                                'mutantSha256': runtime.sha256(mutated.encode())})
        (root / 'mutations.json').write_text(json.dumps(results, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    unittest.main(verbosity=2)
