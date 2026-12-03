"""Conserve observed failures across damaged logs and scientific interruption.

Every healthy channel is produced by a real child through the current runtime
collector. Corruption controls change only the named persisted fact afterward.
Set R0028_INTERRUPTION_EVIDENCE_DIR to retain the disposable fixture receipts.
"""
from pathlib import Path
import copy
import hashlib
import importlib.util
import json
import os
import signal
import sys
import tempfile
import textwrap
import time
import unittest
from unittest.mock import patch


TOOLS = Path(__file__).resolve().parents[1] / 'tools/cp9'
RUNNER = TOOLS / 'run_native_regressions.py'
PRODUCER = TOOLS / 'run_scientific_regressions.py'
spec = importlib.util.spec_from_file_location('r0028_interruption_runner', RUNNER)
runner = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = runner
exec(compile(RUNNER.read_bytes(), str(RUNNER), 'exec'), runner.__dict__)


class InterruptionEvidenceTests(unittest.TestCase):
    def setUp(self):
        retained = os.environ.get('R0028_INTERRUPTION_EVIDENCE_DIR')
        if retained:
            Path(retained).mkdir(parents=True, exist_ok=True)
            self.base = Path(tempfile.mkdtemp(prefix=self._testMethodName + '-', dir=retained))
        else:
            temporary = tempfile.TemporaryDirectory(prefix='r0028-interruption-')
            self.addCleanup(temporary.cleanup)
            self.base = Path(temporary.name)

    def declaration(self, case, message, *, identifier='L-observed'):
        return {'id': identifier, 'status': 'active', 'kind': 'case-fail', 'command': 'probe',
                'case': case, 'messagePrefix': message, 'firstRed': 'real child control',
                'causeClass': 'stale-pin', 'evidence': 'tests/test_r0028_interruption_evidence.py',
                'owner': 'R0028', 'disposition': 'controlled declaration', 'trigger': 'repair observed case'}

    def execute(self, name, source, *, protocol='unittest-cases', declarations=(), timeout=10,
                prepare=None):
        root = self.base / name
        root.mkdir()
        out = root / 'receipt'
        out.mkdir()
        if prepare is not None:
            prepare(root, out)
        fixture = root / 'fixture.py'
        fixture.write_text(textwrap.dedent(source).lstrip(), encoding='utf-8')
        options = {'env': {'PYTHONDONTWRITEBYTECODE': '1', 'PYTHONUTF8': '1'}}
        inputs = ('fixture.py',)
        if protocol == 'scientific':
            options['resultsDir'] = str(out / 'scientific')
            options['scientificInventory'] = 'tests/scientific-inventory.json'
            inputs += ('tests/scientific-inventory.json', 'tools/cp9/scientific_inventory.py')
        command = ('probe', (sys.executable, '-B', str(fixture)), inputs, protocol, None, options)
        row = runner.execute_command(root, out, command, timeout)
        before = copy.deepcopy(row)
        row = runner.adjudicate(row, out, list(declarations), {})
        (root / 'observed.json').write_text(json.dumps({'before': before, 'after': row}, indent=2) + '\n')
        return root, out, row

    def assert_failed_case_without_credit(self, row, name, message, identifier='L-observed'):
        self.assertEqual(row['status'], 'FAIL', row)
        self.assertFalse(row['output']['complete'], row['output'])
        failed = [case for case in row['output']['cases'] if case['state'] == 'fail']
        self.assertTrue(any(case['name'] == name and case['message'].startswith(message) for case in failed),
                        {'cases': row['output']['cases'], 'issues': row['output']['evidence']['issues']})
        self.assertEqual(row['ledger']['expectedFail'], [])
        self.assertEqual(row['ledger']['notAdjudicated'], [identifier])

    def test_unreadable_unittest_log_preserves_typed_failure_on_both_routes(self):
        name = 'test_alpha (__main__.Fixture.test_alpha)'
        message = 'AssertionError: typed failure with unreadable human log'
        source = '''
            import os, unittest
            class Fixture(unittest.TestCase):
                def test_alpha(self):
                    os.write(1, bytes([255]))
                    self.fail('typed failure with unreadable human log')
            unittest.main(verbosity=2, exit=False)
        '''
        for protocol in ('unittest', 'unittest-cases'):
            with self.subTest(protocol=protocol):
                _, out, row = self.execute(protocol, source, protocol=protocol,
                                          declarations=[self.declaration(name, message)])
                self.assertEqual(row['execution'], {'state': 'exited', 'returnCode': 0})
                self.assertIn(bytes([255]), (out / 'probe.log').read_bytes())
                self.assert_failed_case_without_credit(row, name, message)

    def test_missing_unittest_log_preserves_failure_before_an_unfinished_test(self):
        name = 'test_alpha (__main__.Fixture.test_alpha)'
        message = 'AssertionError: typed failure before interruption'
        source = '''
            import os, unittest
            class Fixture(unittest.TestCase):
                def test_alpha(self): self.fail('typed failure before interruption')
                def test_beta(self): os._exit(0)
            unittest.main(verbosity=2)
        '''
        for protocol in ('unittest', 'unittest-cases'):
            with self.subTest(protocol=protocol):
                original = Path.read_bytes
                removed = False
                expected_log = self.base / protocol / 'receipt/probe.log'

                def remove_closed_log(path):
                    nonlocal removed
                    if path == expected_log and not removed:
                        # execute_command reaches this read only after closing
                        # its writer. Windows cannot unlink an open log handle;
                        # damage the same persisted fact at this common boundary.
                        raw = original(path)
                        (path.parent.parent / 'removed-human-log.txt').write_bytes(raw)
                        path.unlink()
                        removed = True
                    return original(path)

                with patch.object(Path, 'read_bytes', remove_closed_log):
                    _, out, row = self.execute(protocol, source, protocol=protocol,
                                              declarations=[self.declaration(name, message)])
                self.assertTrue(removed)
                self.assertFalse((out / 'probe.log').exists())
                self.assertEqual(row['execution'], {'state': 'exited', 'returnCode': 0})
                records = row['output']['evidence']['runtime']['records']
                unfinished = [record for record in records
                              if record['data'].get('name') == 'test_beta (__main__.Fixture.test_beta)']
                self.assertEqual([record['event'] for record in unfinished], ['unittest.test.start'])
                self.assert_failed_case_without_credit(row, name, message)

    def test_parent_sigint_during_log_read_preserves_already_captured_failure(self):
        name = 'test_alpha (__main__.Fixture.test_alpha)'
        message = 'AssertionError: typed failure before parent interrupt'
        source = '''
            import unittest
            class Fixture(unittest.TestCase):
                def test_alpha(self): self.fail('typed failure before parent interrupt')
            unittest.main(verbosity=2, exit=False)
        '''
        original = Path.read_bytes
        delivered = False
        def interrupt_log_read(path):
            nonlocal delivered
            if path.name == 'probe.log' and not delivered:
                delivered = True
                signal.raise_signal(signal.SIGINT)
            return original(path)
        with patch.object(Path, 'read_bytes', interrupt_log_read):
            _, _, row = self.execute('parent-interrupt', source,
                                      declarations=[self.declaration(name, message)])
        self.assertTrue(delivered)
        self.assertTrue(row['interrupted'])
        self.assertEqual(row['execution'], {'state': 'exited', 'returnCode': 0})
        self.assert_failed_case_without_credit(row, name, message)

    def vendor(self, root, *, viewer="print('built')\n", javascript=None, python=None,
               js_name='ordinary green', python_method='test_ok'):
        vendor = root / 'vendor/real-sky'
        (vendor / 'tools').mkdir(parents=True)
        (vendor / 'tests').mkdir()
        (vendor / 'tools/build_cp75_viewer.py').write_text(viewer, encoding='utf-8')
        (vendor / 'tests/probe.test.mjs').write_text(javascript or
            "import test from 'node:test';test('ordinary green',()=>{});\n", encoding='utf-8')
        (vendor / 'tests/probe_test.py').write_text(python or
            'import unittest\nclass Fixture(unittest.TestCase):\n def test_ok(self): pass\n', encoding='utf-8')
        # These expected identities are fixture declarations, not discoveries
        # from a possibly interrupted or damaged scientific run.
        digests = {path.relative_to(vendor).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
                   for path in vendor.rglob('*') if path.is_file()}
        vendor_digest = hashlib.sha256(''.join(path + '\0' + digests[path] + '\n'
                                              for path in sorted(digests)).encode()).hexdigest()
        inventory = {'schema': 'salah-scientific-inventory/2', 'vendorTree': 'vendor/real-sky',
                     'vendorTreeSha256': vendor_digest,
                     'javascript': [{'file': 'tests/probe.test.mjs', 'path': [js_name], 'expect': 'run'}],
                     'python': [{'module': 'probe_test', 'class': 'Fixture', 'method': python_method, 'expect': 'run'}]}
        (root / 'tests').mkdir()
        (root / 'tests/scientific-inventory.json').write_text(json.dumps(inventory), encoding='utf-8')
        helper = root / 'tools/cp9/scientific_inventory.py'
        helper.parent.mkdir(parents=True)
        helper.write_bytes((TOOLS / 'scientific_inventory.py').read_bytes())

    def scientific_wrapper(self, after=''):
        return ("from pathlib import Path\nimport contextlib, io, json, runpy\n"
                "root = Path(__file__).parent\nout = root / 'receipt/scientific'\n"
                f"producer = runpy.run_path({str(PRODUCER)!r})\n"
                "with contextlib.redirect_stdout(io.StringIO()):\n"
                " result = producer['run'](root, out)\n"
                "(root / 'actual-scientific-receipt.json').write_text(json.dumps(result, indent=2))\n"
                + after +
                "for row in result['commands']: print(row['name'], row['exitCode'])\n"
                "raise SystemExit(0 if result['status'] == 'PASS' else 1)\n")

    def test_damaged_scientific_python_log_preserves_its_typed_failure(self):
        name = 'scientific-python: test_beta (probe_test.Fixture.test_beta)'
        message = 'AssertionError: nested typed failure'
        for damage in ('missing', 'nonutf8'):
            with self.subTest(damage=damage):
                program = ("import os, unittest\nclass Fixture(unittest.TestCase):\n def test_beta(self):\n"
                           + ("  os.write(1, bytes([255]))\n" if damage == 'nonutf8' else '')
                           + "  self.fail('nested typed failure')\n")
                def prepare(root, out):
                    self.vendor(root, python=program, python_method='test_beta')
                after = ("(root / 'removed-scientific-log.txt').write_bytes((out / 'scientific-python.log').read_bytes())\n"
                         "(out / 'scientific-python.log').unlink()\n") if damage == 'missing' else ''
                _, out, row = self.execute(damage, self.scientific_wrapper(after), protocol='scientific',
                                          declarations=[self.declaration(name, message)], prepare=prepare)
                self.assertEqual(row['execution'], {'state': 'exited', 'returnCode': 1})
                if damage == 'missing':
                    self.assertFalse((out / 'scientific/scientific-python.log').exists())
                else:
                    self.assertIn(bytes([255]), (out / 'scientific/scientific-python.log').read_bytes())
                self.assert_failed_case_without_credit(row, name, message)

    def test_scientific_timeout_retains_a_completed_viewer_failure(self):
        marker = 'completed viewer failure before outer timeout'
        ready_path = self.base / 'waiting-js.ready'
        def prepare(root, out):
            javascript = ("import test from 'node:test';import fs from 'node:fs';\n"
                          "test('waiting after failed builder', async()=>{\n"
                          f" fs.writeFileSync({json.dumps(str(ready_path))}, 'ready');\n"
                          " await new Promise(()=>{setInterval(()=>{},1000);});\n});\n")
            self.vendor(root, viewer=f"raise RuntimeError({marker!r})\n", javascript=javascript,
                        js_name='waiting after failed builder')
        original_wait = runner.subprocess.Popen.wait
        fixture_path = self.base / 'timeout/fixture.py'
        ready = False

        def wait_after_child_ready(child, timeout=None):
            nonlocal ready
            if timeout is not None and str(fixture_path) in child.args and not ready:
                # The intended boundary is a completed failing viewer followed
                # by an active JS test. Startup speed is not the assertion.
                # A separate bounded watchdog still catches failure to start.
                deadline = time.monotonic() + 30
                while not ready_path.exists() and child.poll() is None and time.monotonic() < deadline:
                    time.sleep(0.01)
                ready = ready_path.exists()
            return original_wait(child, timeout=timeout)

        # This negative fixture deliberately kills the producer before its
        # TemporaryDirectory cleanup runs. Keep that copy in this fixture's
        # own teardown boundary, outside the enclosing runner's allocations.
        with (patch.object(runner.subprocess.Popen, 'wait', wait_after_child_ready),
              patch.dict(os.environ, SALAH_REGRESSION_TEMP_ROOT='', SALAH_REGRESSION_TEMP_TOKEN='')):
            root, out, row = self.execute('timeout', self.scientific_wrapper(), protocol='scientific',
                                          declarations=[self.declaration('viewer-build', 'exit 1')],
                                          prepare=prepare, timeout=0.2)
        self.assertTrue(Path(row['temporaryDirectory']).is_relative_to(self.base))
        self.assertTrue(ready, 'the timeout must be armed only after the intended JS child is ready')
        self.assertTrue(ready_path.exists(), 'the subsequent scientific JS child must have started')
        self.assertEqual(row['execution']['state'], 'timed-out')
        # The runner owns the process tree and has already terminated it. Do
        # not signal a PID from an old marker after that ownership has ended.
        termination = row['execution']['termination']
        self.assertTrue(termination['rootReaped'], termination)
        self.assertEqual(termination['errors'], [], termination)
        self.assertIn(marker, (out / 'scientific/viewer-build.log').read_text())
        failures = [case['message'] for case in row['output']['cases'] if case['state'] == 'fail']
        failures += [issue['message'] for issue in row['output']['evidence']['issues'] if issue['kind'] == 'failure']
        self.assertEqual(row['status'], 'FAIL', row)
        self.assertTrue(any(marker in message for message in failures), failures)
        self.assertFalse(row['output']['complete'])
        self.assertEqual(row['ledger']['expectedFail'], [])
        self.assertEqual(row['ledger']['notAdjudicated'], ['L-observed'])

    def test_scientific_viewer_exit_contradiction_cannot_invent_a_passing_builder(self):
        def prepare(root, out):
            self.vendor(root, viewer='raise SystemExit(1)\n')
        after = ("result['commands'][0]['exitCode'] = 0\nresult['status'] = 'PASS'\n"
                 "(out / 'results.json').write_text(json.dumps(result, indent=2))\n")
        root, _, row = self.execute('exit-disagreement', self.scientific_wrapper(after), protocol='scientific',
                                    prepare=prepare)
        actual = json.loads((root / 'actual-scientific-receipt.json').read_text())
        self.assertEqual([child['exitCode'] for child in actual['commands']], [1, 0, 0])
        self.assertEqual(actual['commands'][0]['runtime']['rootExit'], 1)
        self.assertEqual(row['execution'], {'state': 'exited', 'returnCode': 0})
        self.assertEqual(row['status'], 'FAIL', row)
        self.assertFalse(row['output']['complete'])
        viewer = [case for case in row['output']['cases'] if case['name'] == 'viewer-build']
        self.assertTrue(viewer, row['output'])
        self.assertEqual([case['state'] for case in viewer], ['fail'])
        self.assertEqual(row['ledger']['expectedFail'], [])

    def test_malformed_root_parent_identity_is_bounded_and_keeps_failure_siblings(self):
        source = '''
            import unittest
            class Fixture(unittest.TestCase):
                def test_alpha(self): self.fail('valid first failure sibling')
                def test_beta(self): self.fail('valid second failure sibling')
            unittest.main(verbosity=2)
        '''
        root, out, original = self.execute('parent-identity', source)
        runtime = original['output']['evidence']['runtime']
        stream = Path(runtime['eventsDirectory']) / (runtime['rootStream'] + '.jsonl')
        (root / 'original-runtime.jsonl').write_bytes(stream.read_bytes())
        records = [json.loads(line) for line in stream.read_text().splitlines()]
        start = next(record for record in records if record['event'] == 'start')
        start['data']['parentStream'] = ['malformed-parent']
        stream.write_text(''.join(json.dumps(record) + '\n' for record in records), encoding='utf-8')
        try:
            captured = runner.runtime_evidence.capture_runtime(runtime, original['execution'])
        except (TypeError, ValueError, KeyError) as error:
            (root / 'recapture-error.json').write_text(json.dumps({'type': type(error).__name__, 'message': str(error)}))
            self.fail(f'malformed parent identity escaped as {type(error).__name__}: {error}')
        (root / 'recaptured.json').write_text(json.dumps(captured, indent=2))
        self.assertFalse(captured['complete'])
        self.assertTrue(captured['issues'])
        self.assertEqual(sum(record['event'] == 'unittest.outcome' and record['data'].get('outcome') == 'failure'
                             for record in captured['records']), 2)
        output = runner.classify_extended('', 'unittest-cases', {}, captured)
        output = runner.conserve_runtime(output, captured)
        self.assertEqual(output['status'], 'FAIL')
        self.assertFalse(output['complete'])
        self.assertEqual([case['name'] for case in output['cases'] if case['state'] == 'fail'],
                         ['test_alpha (__main__.Fixture.test_alpha)', 'test_beta (__main__.Fixture.test_beta)'])
        row = copy.deepcopy(original)
        row['output'], row['counts'] = output, output['counts']
        declarations = [self.declaration('test_alpha (__main__.Fixture.test_alpha)',
                                        'AssertionError: valid first failure sibling')]
        row = runner.adjudicate(row, out, declarations, {})
        (root / 'after-malformed-identity.json').write_text(json.dumps(row, indent=2))
        self.assertEqual(row['status'], 'FAIL')
        self.assertEqual(row['ledger']['expectedFail'], [])
        self.assertEqual(row['ledger']['notAdjudicated'], ['L-observed'])


if __name__ == '__main__':
    unittest.main()
