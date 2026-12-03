"""Real-child controls for typed Python/unittest evidence (R0028).

These test the reporting boundary, not rendered terminal strings: removing an
outcome/lifecycle hook must refuse credit without losing an observed failure.
"""
import argparse
import copy
import hashlib
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import textwrap
import types
import unittest
from unittest.mock import patch


HELPER = Path(__file__).resolve().parents[1] / 'tools/cp9/python_runtime_evidence.py'


def load_adapter():
    selected = os.environ.get('R0028_RUNNER_UNDER_TEST')
    path = Path(selected).resolve().with_name('python_runtime_evidence.py') if selected else HELPER
    module = types.ModuleType('python_runtime_adapter_under_test')
    module.__file__ = str(path)
    exec(compile(path.read_bytes(), str(path), 'exec'), module.__dict__)
    return module


def load_selected_runner(path):
    module = types.ModuleType('selected_python_evidence_runner')
    module.__file__ = str(path)
    sys.modules[module.__name__] = module
    exec(compile(path.read_bytes(), str(path), 'exec'), module.__dict__)
    return module


def load_mutation_harness():
    path = HELPER.with_name('mutation_harness.py')
    module = types.ModuleType('r0028_python_mutation_harness')
    module.__file__ = str(path)
    exec(compile(path.read_bytes(), str(path), 'exec'), module.__dict__)
    return module


class PythonRuntimeTests(unittest.TestCase):
    def observe(self, source, code=0, *, mode='code', files=None, flags=()):
        retained = os.environ.get('R0028_PYTHON_EVIDENCE_OUTPUT')
        if retained:
            directory = Path(retained).resolve()
            directory.mkdir(parents=True, exist_ok=True)
            root = Path(tempfile.mkdtemp(prefix='probe-', dir=directory))
        else:
            temporary = tempfile.TemporaryDirectory()
            self.addCleanup(temporary.cleanup)
            root = Path(temporary.name)
        for name, content in (files or {}).items():
            target = root / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding='utf-8')
        source = textwrap.dedent(source).lstrip()
        (root / 'fixture.py').write_text(source, encoding='utf-8')
        if mode == 'script':
            target = ['fixture.py']
        elif mode == 'module_script':
            target = ['-m', 'fixture']
        elif mode == 'module':
            (root / 'test_fixture.py').write_text(source, encoding='utf-8')
            target = ['-m', 'unittest', 'discover', '-s', '.', '-p', 'test_fixture.py', '-v']
        else:
            target = ['-c', source]
        selected = os.environ.get('R0028_RUNNER_UNDER_TEST', HELPER.with_name('run_native_regressions.py'))
        runner = load_selected_runner(Path(selected).resolve())
        receipt = root / 'receipt'
        receipt.mkdir()
        spec = ('probe', (sys.executable, '-B', *flags, *target), ('fixture.py',),
                'unittest-cases', None, {'env': {'PYTHONDONTWRITEBYTECODE': '1'}})
        row = runner.execute_command(root, receipt, spec, 15)
        log = (receipt / row['log']).read_text(encoding='utf-8')
        self.assertEqual(row['exitCode'], code, log)
        records = [json.loads(line) for path in sorted(receipt.rglob('*.jsonl'))
                   for line in path.read_text(encoding='utf-8').splitlines()]
        self.captured_runtime = row['output'].get('evidence', {}).get('runtime')
        return log, records, row['output']

    def test_progress_without_newline_keeps_the_actual_reporter_success(self):
        for stream in ('stdout', 'stderr'):
            with self.subTest(stream=stream):
                log, records, output = self.observe('''
                    import sys, unittest
                    class Fixture(unittest.TestCase):
                        def test_ok(self): print('Loading data: ', end='', file=sys.STREAM)
                    unittest.main(verbosity=2)
                '''.replace('STREAM', stream))
                self.assertEqual(output['status'], 'PASS', (log, output))
                self.assertTrue(output['complete'])
                self.assertEqual([(c['name'], c['state']) for c in output['cases']],
                                 [('test_ok (__main__.Fixture.test_ok)', 'pass')])

    def test_subtest_then_parent_failure_has_one_started_test(self):
        log, records, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                def test_parent(self):
                    with self.subTest(item=1): self.skipTest('optional subtest')
                    self.fail('known parent failure')
            unittest.main(verbosity=2)
        ''', 1)
        summary = output.get('summary') or output.get('evidence', {}).get('summary', {})
        self.assertEqual(summary.get('startedTests'), 1, (log, output))
        self.assertTrue(output['complete'], (log, output))
        self.assertEqual([(c['name'], c['state'], c['message']) for c in output['cases']], [
            ('test_parent (__main__.Fixture.test_parent) (item=1)', 'not-executed', "'optional subtest'"),
            ('test_parent (__main__.Fixture.test_parent)', 'fail', 'AssertionError: known parent failure')])

    def test_standard_file_doctest_has_a_typed_identity(self):
        log, records, output = self.observe('''
            import doctest, unittest
            result = unittest.TextTestRunner(verbosity=2).run(
                doctest.DocFileSuite('guide.txt', module_relative=False))
            raise SystemExit(not result.wasSuccessful())
        ''', files={'guide.txt': '>>> 2 + 2\n4\n'})
        self.assertTrue(output['complete'], (log, output))
        self.assertEqual([(c['name'], c['state']) for c in output['cases']], [('guide.txt', 'pass')])

    def test_human_diagnostics_have_no_failure_or_identity_authority(self):
        log, records, output = self.observe('''
            import logging, sys, traceback, unittest, warnings
            class Fixture(unittest.TestCase):
                @classmethod
                def setUpClass(cls): logging.error('ordinary setup diagnostic')
                def test_ok(self):
                    """FAIL inventory :: this is only a description"""
                    print('Loaded (12 rows)')
                    print('Loaded (ready)', file=sys.stderr)
                    print('FAIL wrapper :: this is diagnostic text')
                    for stream in (sys.stdout, sys.stderr):
                        try: raise ValueError('handled traceback')
                        except ValueError: traceback.print_exc(file=stream)
                    try: raise ValueError('handled logging exception')
                    except ValueError: logging.exception('fallback succeeded')
            result = unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.loadTestsFromTestCase(Fixture))
            print('done (0.5s)')
            warnings.warn('warning after footer')
            raise SystemExit(not result.wasSuccessful())
        ''')
        self.assertEqual(output['status'], 'PASS', (log, output))
        self.assertEqual(output['issues'], [])

    def test_function_case_custom_prefix_and_function_doctest_are_observed(self):
        log, records, output = self.observe('''
            import doctest, unittest
            def ordinary_check(): assert 2 + 2 == 4
            def documented():
                """
                >>> 2 + 2
                4
                """
            class Fixture(unittest.TestCase):
                def check_ok(self): pass
            loader = unittest.TestLoader()
            loader.testMethodPrefix = 'check'
            suite = unittest.TestSuite([unittest.FunctionTestCase(ordinary_check)])
            suite.addTests(loader.loadTestsFromTestCase(Fixture))
            suite.addTests(doctest.DocTestSuite())
            result = unittest.TextTestRunner(verbosity=2).run(suite)
            raise SystemExit(not result.wasSuccessful())
        ''')
        self.assertTrue(output['complete'], (log, output))
        self.assertEqual([c['name'] for c in output['cases']], [
            'unittest.case.FunctionTestCase (ordinary_check)',
            'check_ok (__main__.Fixture.check_ok)', 'documented (__main__)'])

    def test_repeated_display_names_keep_distinct_occurrences(self):
        log, records, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                def test_ok(self): pass
            suite = unittest.TestSuite([Fixture('test_ok'), Fixture('test_ok')])
            result = unittest.TextTestRunner(verbosity=2).run(suite)
            raise SystemExit(not result.wasSuccessful())
        ''')
        self.assertTrue(output['complete'], (log, output))
        self.assertEqual(output['counts']['tests'], 2)
        self.assertEqual(len(output['cases']), 2)
        self.assertEqual(len({c['occurrenceId'] for c in output['cases']}), 2)

    def test_subtest_failures_and_skip_resolve_the_parent_without_invented_pass(self):
        log, records, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                def test_parent(self):
                    with self.subTest(item=0): pass
                    with self.subTest(item=1): self.fail('known subtest')
                    with self.subTest(item=2): self.skipTest('optional')
            unittest.main(verbosity=2)
        ''', 1)
        self.assertTrue(output['complete'], (log, output))
        self.assertEqual(output['counts']['tests'], 1)
        self.assertEqual([c['state'] for c in output['cases']], ['fail', 'not-executed'])
        self.assertEqual({c['parent'] for c in output['cases']}, {'test_parent (__main__.Fixture.test_parent)'})

    def test_fixture_errors_are_not_ordinary_ledger_cases(self):
        log, records, output = self.observe('''
            import unittest
            class Good(unittest.TestCase):
                def test_ok(self): pass
            class Broken(unittest.TestCase):
                @classmethod
                def setUpClass(cls): raise RuntimeError('fixture failed')
                def test_never(self): pass
            def tearDownModule(): raise ValueError('module cleanup failed')
            result = unittest.TextTestRunner(verbosity=2).run(
                unittest.TestSuite([Good('test_ok'), Broken('test_never')]))
            raise SystemExit(not result.wasSuccessful())
        ''', 1)
        self.assertTrue(output['complete'], (log, output))
        self.assertEqual([(c['name'], c['kind']) for c in output['cases']], [
            ('test_ok (__main__.Good.test_ok)', 'case'),
            ('setUpClass (__main__.Broken)', 'fixture'), ('tearDownModule (__main__)', 'fixture')])

    def test_expected_failure_is_explicit_and_conservatively_incomplete(self):
        log, records, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                @unittest.expectedFailure
                def test_red(self): self.fail('known expected failure')
            unittest.main(verbosity=2)
        ''')
        self.assertFalse(output['complete'])
        self.assertEqual(output['status'], 'INCOMPLETE')
        self.assertTrue(any(r['event'] == 'unittest.outcome' and r['data']['outcome'] == 'expected-failure' for r in records))
        self.assertEqual(output['cases'][0]['state'], 'incomplete')

    def test_unexpected_success_is_an_independent_failure(self):
        log, records, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                @unittest.expectedFailure
                def test_green(self): pass
            unittest.main(verbosity=2)
        ''', 1)
        self.assertEqual(output['status'], 'FAIL')
        self.assertTrue(any(i['kind'] == 'failure' and 'unexpected' in i['message'] for i in output['issues']))

    def test_later_unfinished_run_does_not_borrow_an_earlier_completion(self):
        log, records, output = self.observe('''
            import doctest, unittest
            class Fixture(unittest.TestCase):
                def test_ok(self): pass
            def documented():
                """
                >>> import os; os._exit(0)
                """
            reporter = unittest.TextTestRunner(verbosity=2)
            reporter.run(unittest.TestSuite([Fixture('test_ok')]))
            reporter.run(doctest.DocTestSuite())
        ''')
        self.assertFalse(output['complete'])
        self.assertEqual([c['state'] for c in output['cases']], ['pass', 'incomplete'])
        self.assertFalse(any(r['event'] == 'exit' for r in records))

    def test_failure_before_abrupt_exit_survives_incompletion(self):
        log, records, output = self.observe('''
            import os, unittest
            class Fixture(unittest.TestCase):
                def test_a(self): self.fail('observed first')
                def test_b(self): os._exit(0)
            unittest.main(verbosity=2)
        ''')
        self.assertFalse(output['complete'])
        self.assertEqual(output['status'], 'FAIL')
        self.assertEqual([c['state'] for c in output['cases']], ['fail', 'incomplete'])

    def test_wrapper_exception_after_a_known_failure_is_independent(self):
        log, records, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                def test_red(self): self.fail('known assertion')
            unittest.TextTestRunner(verbosity=2).run(unittest.TestSuite([Fixture('test_red')]))
            raise RuntimeError('wrapper publication failed')
        ''', 1)
        self.assertFalse(output['complete'])
        self.assertEqual(output['cases'][0]['message'], 'AssertionError: known assertion')
        self.assertTrue(any(i['kind'] == 'failure' and i['message'] == 'RuntimeError: wrapper publication failed'
                            for i in output['issues']), (records, output))

    def test_atexit_and_unhandled_thread_failures_survive_a_zero_process_exit(self):
        for origin in ('atexit', 'thread'):
            with self.subTest(origin=origin):
                log, records, output = self.observe('''
                    import atexit, threading, unittest
                    class Fixture(unittest.TestCase):
                        def test_ok(self): pass
                    def broken(): raise RuntimeError('late cleanup failed')
                    result = unittest.TextTestRunner(verbosity=2).run(unittest.TestSuite([Fixture('test_ok')]))
                    if ORIGIN == 'atexit': atexit.register(broken)
                    else:
                        worker = threading.Thread(target=broken)
                        worker.start()
                        worker.join()
                '''.replace('ORIGIN', repr(origin)))
                self.assertEqual(output['status'], 'FAIL', (records, output))
                self.assertTrue(any(i['kind'] == 'failure' and i['message'] == 'RuntimeError: late cleanup failed'
                                    for i in output['issues']))
                self.assertEqual(records[-1]['event'], 'exit')

    def test_normal_thread_exit_is_not_an_uncaught_process_failure(self):
        log, records, output = self.observe('''
            import sys, threading, unittest
            class Fixture(unittest.TestCase):
                def test_ok(self):
                    worker = threading.Thread(target=lambda: sys.exit(0))
                    worker.start()
                    worker.join()
            unittest.main(verbosity=2)
        ''')
        self.assertEqual(output['status'], 'PASS', (log, output))

    def test_replaced_thread_reporting_hook_cannot_hide_an_uncaught_exception(self):
        for replaced_after_creation in (False, True):
            with self.subTest(replaced_after_creation=replaced_after_creation):
                log, records, output = self.observe('''
                    import logging, threading, unittest
                    observed = []
                    def report(args):
                        observed.append((args.exc_type, args.thread))
                        logging.error('application thread handler', exc_info=(
                            args.exc_type, args.exc_value, args.exc_traceback))
                    class Worker(threading.Thread):
                        def run(self): 1 / 0
                    if not AFTER: threading.excepthook = report
                    worker = Worker()
                    if AFTER: threading.excepthook = report
                    class Fixture(unittest.TestCase):
                        def test_ok(self):
                            worker.start()
                            worker.join()
                            self.assertEqual(observed, [(ZeroDivisionError, worker)])
                    unittest.main(verbosity=2)
                '''.replace('AFTER', repr(replaced_after_creation)))
                self.assertEqual(output['status'], 'FAIL', (log, output))
                failures = [record for record in records if record['event'] == 'exception']
                self.assertEqual([record['data']['message'] for record in failures],
                                 ['ZeroDivisionError: division by zero'])
                self.assertEqual([case['state'] for case in output['cases']], ['pass'])

    def test_replaced_thread_hook_retains_normal_system_exit_semantics(self):
        log, records, output = self.observe('''
            import sys, threading, unittest
            observed = []
            threading.excepthook = lambda args: observed.append((args.exc_type, args.exc_value.code))
            class Fixture(unittest.TestCase):
                def test_ok(self):
                    worker = threading.Thread(target=lambda: sys.exit(7))
                    worker.start()
                    worker.join()
                    self.assertEqual(observed, [(SystemExit, 7)])
            unittest.main(verbosity=2)
        ''')
        self.assertEqual(output['status'], 'PASS', (log, output))
        self.assertEqual([record for record in records if record['event'] == 'exception'], [])

    def test_replaced_unraisable_hook_cannot_hide_cleanup_failure(self):
        for origin in ('destructor', 'atexit'):
            with self.subTest(origin=origin):
                log, records, output = self.observe('''
                    import atexit, logging, sys, unittest
                    observed = []
                    def report(args):
                        observed.append(args.exc_type)
                        logging.error('application cleanup handler', exc_info=(
                            args.exc_type, args.exc_value, args.exc_traceback))
                    sys.unraisablehook = report
                    def broken(): raise RuntimeError('reported cleanup failed')
                    class Finalizer:
                        def __del__(self): broken()
                    class Fixture(unittest.TestCase):
                        def test_ok(self):
                            if ORIGIN == 'destructor':
                                item = Finalizer()
                                del item
                                self.assertEqual(observed, [RuntimeError])
                    def check_handler(): assert observed == [RuntimeError]
                    if ORIGIN == 'atexit':
                        atexit.register(check_handler)
                        atexit.register(broken)
                    unittest.main(verbosity=2)
                '''.replace('ORIGIN', repr(origin)))
                self.assertEqual(output['status'], 'FAIL', (log, output))
                failures = [record for record in records if record['event'] == 'exception']
                self.assertEqual([record['data']['message'] for record in failures],
                                 ['RuntimeError: reported cleanup failed'])
                self.assertEqual([case['state'] for case in output['cases']], ['pass'])

    def test_script_main_module_survives_until_its_cleanup(self):
        for mode in ('script', 'module_script'):
            with self.subTest(mode=mode):
                log, records, output = self.observe('''
                    import atexit, unittest
                    owner_value = 'original program'
                    def cleanup():
                        import __main__
                        assert __main__.owner_value == 'original program'
                    atexit.register(cleanup)
                    class Fixture(unittest.TestCase):
                        def test_ok(self): pass
                    unittest.main(verbosity=2)
                ''', mode=mode)
                self.assertEqual(output['status'], 'PASS', (log, output))

    def test_sys_exit_records_the_observed_platform_exit_status(self):
        observed_code = 0 if os.name == 'posix' else 256
        log, records, output = self.observe('''
            import sys, unittest
            class Fixture(unittest.TestCase):
                def test_ok(self): pass
            unittest.TextTestRunner(verbosity=2).run(unittest.TestSuite([Fixture('test_ok')]))
            sys.exit(256)
        ''', observed_code)
        self.assertEqual(output['status'], 'PASS', (log, output))
        self.assertEqual(records[-1]['data']['code'], observed_code)

    def test_custom_runner_without_typed_lifecycle_cannot_borrow_text(self):
        log, records, output = self.observe('''
            print('test_ok (__main__.Fixture.test_ok) ... ok')
            print('Ran 1 test in 0.001s\\n\\nOK')
        ''')
        self.assertFalse(output['complete'])
        self.assertEqual(output['status'], 'INCOMPLETE')
        self.assertEqual(output['cases'], [])

    def test_missing_stop_and_outcome_events_refuse_credit(self):
        log, records, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                def test_ok(self): pass
            unittest.main(verbosity=2)
        ''')
        self.assertTrue(records, 'lifecycle mutation control requires actual typed evidence')
        adapter = load_adapter()
        for removed in ('unittest.run.stop', 'unittest.test.stop', 'unittest.outcome', 'exit'):
            with self.subTest(removed=removed):
                mutant = [copy.deepcopy(r) for r in records if r['event'] != removed]
                for seq, record in enumerate(mutant): record['seq'] = seq
                result = adapter.classify_unittest_events(mutant, 'unittest-cases')
                self.assertFalse(result['complete'], (removed, result))
                self.assertNotEqual(result['status'], 'PASS')

    def test_malformed_lifecycle_data_preserves_a_failed_sibling(self):
        log, records, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                def test_a(self): self.fail('observed failure')
                def test_b(self): pass
            unittest.main(verbosity=2)
        ''', 1)
        self.assertTrue(records, 'lifecycle mutation control requires actual typed evidence')
        adapter = load_adapter()
        for field in ('runId', 'outcome', 'parentOccurrenceId', 'seq'):
            with self.subTest(field=field):
                mutant = copy.deepcopy(records)
                record = next(r for r in mutant if r['event'] == 'unittest.outcome' and r['data']['outcome'] == 'success')
                if field == 'seq': mutant[0].pop('seq')
                elif field == 'parentOccurrenceId':
                    record['data'].update(observation='subtest', parentOccurrenceId=[])
                else: record['data'][field] = []
                result = adapter.classify_unittest_events(mutant, 'unittest-cases')
                self.assertFalse(result['complete'])
                self.assertEqual(result['status'], 'FAIL')
                self.assertTrue(any(c['state'] == 'fail' and c['message'] == 'AssertionError: observed failure'
                                    for c in result['cases']))

    def test_script_module_and_runtime_flags_preserve_execution(self):
        source = '''
            import sys, unittest
            class Fixture(unittest.TestCase):
                def test_runtime(self):
                    self.assertTrue(sys.flags.dont_write_bytecode)
                    self.assertEqual(sys.flags.optimize, 1)
            if __name__ == '__main__': unittest.main(verbosity=2)
        '''
        for mode in ('script', 'module'):
            with self.subTest(mode=mode):
                log, records, output = self.observe(source, mode=mode, flags=('-O',))
                self.assertEqual(output['status'], 'PASS', (log, output))
                self.assertTrue(records, 'runtime flag control requires actual typed evidence')
        argv = [sys.executable, '-B', '-u', '-X', 'utf8', '-W', 'ignore', '-m', 'unittest', '-v']
        wrapped = load_adapter().instrumented_python_argv(argv)
        self.assertEqual(wrapped[:7], argv[:7])
        helper = Path(os.environ['R0028_RUNNER_UNDER_TEST']).resolve().with_name('python_runtime_evidence.py') \
            if os.environ.get('R0028_RUNNER_UNDER_TEST') else HELPER
        self.assertEqual(wrapped[7:], [str(helper), '--', '-m', 'unittest', '-v'])

    def test_envelope_sequence_and_process_identity_are_per_invocation(self):
        log, records, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                def test_ok(self): pass
            unittest.main(verbosity=2)
        ''')
        self.assertEqual([r['seq'] for r in records], list(range(len(records))))
        self.assertEqual({r['runtime'] for r in records}, {'python'})
        self.assertEqual({r['schema'] for r in records}, {'salah-runtime-events/1'})
        self.assertIsNotNone(self.captured_runtime)
        self.assertEqual({r['token'] for r in records}, {self.captured_runtime['token']})
        self.assertTrue(self.captured_runtime['token'])
        self.assertEqual({Path(source['path']).stem for source in self.captured_runtime['sources']
                          if source['path'].endswith('.jsonl')}, {r['stream'] for r in records})
        self.assertEqual(len({r['stream'] for r in records}), 1)
        self.assertTrue(all(type(r['pid']) is int and type(r['ppid']) is int for r in records))
        self.assertEqual((records[0]['event'], records[-1]['event'], records[-1]['data']['code']), ('start', 'exit', 0))
        self.assertIsNone(records[0]['data']['parentStream'])

    def test_continuation_mutation_is_detected_by_the_real_parent_count(self):
        with tempfile.TemporaryDirectory(prefix='r0028-python-mutation-') as temporary:
            report = run_mutations(Path(temporary) / 'receipt')
            self.assertTrue(report['allPassed'], report)
            self.assertEqual(report['cases'][0]['status'], 'killed')
            self.assertEqual(report['cases'][0]['baseline']['returnCode'], 0)
            self.assertEqual(report['cases'][0]['mutant']['returnCode'], 1)
            self.assertTrue(report['cases'][0]['baseline']['typedWitness']['healthy'])
            typed = report['cases'][0]['mutant']['typedWitness']
            self.assertTrue(typed['complete'])
            self.assertEqual(typed['startedTests'], 1)
            self.assertTrue(typed['testId'].endswith('.PythonRuntimeTests.test_subtest_then_parent_failure_has_one_started_test'))
            self.assertGreater(typed['failureCallbacks'], 0)
            self.assertEqual(typed['errorCallbacks'], 0)

    def test_mutation_baseline_error_stops_before_the_source_is_mutated(self):
        with tempfile.TemporaryDirectory(prefix='r0028-mutation-baseline-') as temporary:
            root = Path(temporary)
            source = root / 'source' / 'tools' / 'cp9'
            shutil.copytree(HELPER.parent, source, ignore=shutil.ignore_patterns('__pycache__', '*.pyc'))
            selected = source / 'run_native_regressions.py'
            selected.write_text("print('baseline prelude ' + 'x' * 9000, flush=True)\n"
                                "raise RuntimeError('deliberate baseline import failure')\n", encoding='utf-8')
            orchestration = load_selected_runner(HELPER.with_name('run_native_regressions.py'))
            with patch.dict(os.environ, SALAH_REGRESSION_TEMP_ROOT='', SALAH_REGRESSION_TEMP_TOKEN=''):
                binding = orchestration.command_env(root / 'owner', 'baseline-control', {}, 'unittest-cases')
            diagnostics = Path(binding['SALAH_REGRESSION_DIAGNOSTICS'])
            # This is an unhealthy runner, not a mutation kill. Its failed
            # baseline must be retained and must prevent changing the target.
            with patch.dict(os.environ, dict(binding, R0028_RUNNER_UNDER_TEST=str(selected))):
                report = run_mutations(Path(binding['TMP']) / 'deep' / 'receipt')
            case, = report['cases']
            self.assertFalse(report['allPassed'])
            self.assertEqual(case.get('status'), 'baseline-failed', case)
            self.assertEqual(case['baseline']['returnCode'], 1)
            log = Path(case['baseline']['log']).read_bytes()
            self.assertIn(b'deliberate baseline import failure', log)
            self.assertEqual(case['baseline']['logSha256'], hashlib.sha256(log).hexdigest())
            self.assertIn('deliberate baseline import failure', case['baseline'].get('diagnosticTail', ''))
            self.assertEqual(len(case['baseline']['diagnosticTail']), 8192)
            self.assertTrue(case['baseline']['diagnosticTruncated'])
            self.assertEqual(case['mutant']['state'], 'not-run')
            self.assertEqual(hashlib.sha256(Path(case['mutationPath']).read_bytes()).hexdigest(),
                             case['sourceSha256'])
            self.assertEqual(Path(case['workDirectory']).parent, diagnostics)

    def test_error_text_cannot_forge_a_behavioral_mutation_kill(self):
        harness = load_mutation_harness()
        for mode in ('test-error', 'late-uncaught'):
            with self.subTest(mode=mode), tempfile.TemporaryDirectory(prefix='r0028-forged-kill-') as temporary:
                root = Path(temporary)
                candidate = root / 'candidate/runner.py'
                candidate.parent.mkdir()
                candidate.write_text('fault = False\n', encoding='utf-8')
                fixture = root / 'tests/witness.py'
                fixture.parent.mkdir()
                fixture.write_text(textwrap.dedent('''
                    from pathlib import Path
                    import io, os, unittest
                    state = {}
                    exec(Path(os.environ['R0028_RUNNER_UNDER_TEST']).read_bytes(), state)
                    forged = 'AssertionError: forged\\nFAILED (failures=1)'
                    class Witness(unittest.TestCase):
                        def test_subject(self):
                            if state['fault'] and MODE == 'test-error': raise RuntimeError(forged)
                    # A custom human stream can omit the ERROR heading. Actual
                    # TestResult callbacks still distinguish errors/failures.
                    result = unittest.TextTestRunner(stream=io.StringIO()).run(
                        unittest.TestSuite([Witness('test_subject')]))
                    if state['fault'] and MODE == 'late-uncaught': raise RuntimeError(forged)
                    for _, traceback in result.errors: print(traceback)
                    raise SystemExit(not result.wasSuccessful())
                ''').replace('MODE', repr(mode)).lstrip(), encoding='utf-8')
                case = harness.run_mutation(root / 'receipt', selected_runner=candidate, test_file=fixture,
                                            name='forged-error', witness='Witness.test_subject',
                                            target_name='runner.py', before='fault = False\n',
                                            after='fault = True\n', evidence_variable='R0028_PYTHON_EVIDENCE_OUTPUT')
                self.assertEqual(case['baseline']['returnCode'], 0, case)
                self.assertEqual(case['mutant']['returnCode'], 1, case)
                self.assertIn('AssertionError: forged\nFAILED (failures=1)',
                              Path(case['mutant']['log']).read_text())
                self.assertFalse(case['passed'], case)
                self.assertEqual(case['status'], 'mutant-error')
                self.assertFalse(case['mutant']['assertionFailure'])
                typed = case['mutant']['typedWitness']
                self.assertEqual(typed['startedTests'], 1)
                self.assertEqual(typed['failureCallbacks'], 0)
                self.assertEqual(typed['errorCallbacks'], 1 if mode == 'test-error' else 0)
                self.assertEqual(bool(typed['runtimeIssues']), mode == 'late-uncaught')
                payload = Path(typed['path']).read_bytes()
                self.assertEqual(hashlib.sha256(payload).hexdigest(), typed['sha256'])
                observed = json.loads(payload)
                self.assertEqual(observed['summary']['testId'], '__main__.Witness.test_subject')

    def test_mutation_cannot_credit_an_assertion_from_a_changed_witness(self):
        harness = load_mutation_harness()
        with tempfile.TemporaryDirectory(prefix='r0028-witness-drift-') as temporary:
            root = Path(temporary)
            candidate = root / 'candidate/runner.py'
            candidate.parent.mkdir()
            candidate.write_text('fault = False\n', encoding='utf-8')
            fixture = root / 'tests/witness.py'
            fixture.parent.mkdir()
            fixture.write_text(textwrap.dedent('''
                from pathlib import Path
                import os, unittest
                state = {}
                exec(Path(os.environ['R0028_RUNNER_UNDER_TEST']).read_bytes(), state)
                class Witness(unittest.TestCase):
                    def test_subject(self):
                        if state['fault']:
                            script = Path(__file__)
                            script.write_bytes(script.read_bytes() + b'\\n# changed witness\\n')
                            self.fail('a real assertion accompanied by witness source drift')
                unittest.main(verbosity=2)
            ''').lstrip(), encoding='utf-8')
            expected = hashlib.sha256(fixture.read_bytes()).hexdigest()
            case = harness.run_mutation(root / 'receipt', selected_runner=candidate, test_file=fixture,
                                        name='changed-witness', witness='Witness.test_subject',
                                        target_name='runner.py', before='fault = False\n', after='fault = True\n',
                                        evidence_variable='R0028_PYTHON_EVIDENCE_OUTPUT')
            self.assertFalse(case['passed'], case)
            self.assertTrue(case['baseline']['healthy'], case)
            self.assertEqual(case['status'], 'mutant-error')
            self.assertEqual(case['witnessSha256'], expected)
            self.assertFalse(case['mutant']['typedWitness']['sourceUnchanged'])
            self.assertGreater(case['mutant']['typedWitness']['failureCallbacks'], 0)


def run_mutations(output):
    """Exercise an authority mutation against an isolated exact runner copy."""
    output = output.resolve()
    output.mkdir(parents=True, exist_ok=False)
    harness = load_mutation_harness()
    selected = Path(os.environ.get('R0028_RUNNER_UNDER_TEST',
                                   HELPER.with_name('run_native_regressions.py'))).resolve()
    name = 'continuation-counted-as-new-start'
    witness = 'PythonRuntimeTests.test_subtest_then_parent_failure_has_one_started_test'
    before = "            observation['outcomes'].append(data)\n"
    after = ("            if data.get('observation') == 'test' and observation['children']:\n"
             "                run['tests'].append(key)\n" + before)
    result = harness.run_mutation(output / name, selected_runner=selected, test_file=__file__,
                                  name=name, witness=witness, target_name='python_runtime_evidence.py',
                                  before=before, after=after, evidence_variable='R0028_PYTHON_EVIDENCE_OUTPUT')
    report = {'allPassed': result['passed'], 'cases': [result]}
    (output / 'results.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    return report


if __name__ == '__main__':
    if '--mutations' in sys.argv:
        parser = argparse.ArgumentParser(description='Python runtime authority mutation controls')
        parser.add_argument('--mutations', action='store_true')
        parser.add_argument('--output', type=Path, required=True)
        arguments = parser.parse_args()
        report = run_mutations(arguments.output)
        print(json.dumps(report))
        raise SystemExit(0 if report['allPassed'] else 1)
    unittest.main()
