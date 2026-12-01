"""R0028 real-child controls for unittest observations and terminal ownership.

The parser may not turn an observation start into a pass, discard a real failure,
or reject completed standard unittest records just because their labels differ.
"""
import os
from pathlib import Path
import subprocess
import sys
import textwrap
import types
import unittest


RUNNER_PATH = Path(__file__).resolve().parents[1] / 'tools/cp9/run_native_regressions.py'
runner = types.ModuleType('r0028_unittest_outcome_runner')
runner.__file__ = str(RUNNER_PATH)
sys.modules[runner.__name__] = runner
exec(compile(RUNNER_PATH.read_bytes(), str(RUNNER_PATH), 'exec'), runner.__dict__)
class UnittestOutcomeTests(unittest.TestCase):
    def observe(self, source, exit_code=0):
        child = subprocess.run([sys.executable, '-B', '-c', textwrap.dedent(source)],
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                               encoding='utf-8', timeout=10,
                               env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
        self.assertEqual(child.returncode, exit_code, child.stdout)
        output = runner.classify_extended(child.stdout, 'unittest-cases', {})
        return child.stdout, output

    def evidence(self, log):
        function = getattr(runner, 'unittest_evidence', None)
        self.assertTrue(callable(function), 'the adapter must expose its observed facts and unresolved issues')
        return function(log)

    def test_function_case_completed_outcome_is_accepted(self):
        log, output = self.observe('''
            import unittest
            def ordinary_check():
                assert 1 + 1 == 2
            result = unittest.TextTestRunner(verbosity=2).run(
                unittest.TestSuite([unittest.FunctionTestCase(ordinary_check)]))
            raise SystemExit(not result.wasSuccessful())
        ''')
        self.assertTrue(output['complete'], log)
        self.assertEqual([(case['name'], case['state']) for case in output['cases']],
                         [('unittest.case.FunctionTestCase (ordinary_check)', 'pass')])

    def test_custom_loader_completed_outcome_is_accepted(self):
        log, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                def check_ok(self):
                    self.assertEqual(2 + 2, 4)
            loader = unittest.TestLoader()
            loader.testMethodPrefix = 'check'
            result = unittest.TextTestRunner(verbosity=2).run(loader.loadTestsFromTestCase(Fixture))
            raise SystemExit(not result.wasSuccessful())
        ''')
        self.assertTrue(output['complete'], log)
        self.assertEqual([(case['name'], case['state']) for case in output['cases']],
                         [('check_ok (__main__.Fixture.check_ok)', 'pass')])

    def test_completed_doctest_is_accepted(self):
        log, output = self.observe('''
            import doctest
            import unittest
            def documented():
                """
                >>> 1 + 1
                2
                """
            result = unittest.TextTestRunner(verbosity=2).run(doctest.DocTestSuite())
            raise SystemExit(not result.wasSuccessful())
        ''')
        self.assertTrue(output['complete'], log)
        self.assertEqual([(case['name'], case['state']) for case in output['cases']],
                         [('documented (__main__)', 'pass')])

    def test_description_and_benign_trailing_diagnostic_preserve_completion(self):
        log, output = self.observe('''
            import sys
            import unittest
            class Fixture(unittest.TestCase):
                def test_ok(self):
                    """A documented successful observation."""
                    self.assertTrue(True)
            result = unittest.TextTestRunner(verbosity=2).run(
                unittest.defaultTestLoader.loadTestsFromTestCase(Fixture))
            print('DIAGNOSTIC archive published', file=sys.stderr)
            raise SystemExit(not result.wasSuccessful())
        ''')
        self.assertTrue(output['complete'], log)
        self.assertEqual(output['status'], 'PASS')
        self.assertEqual([case['name'] for case in output['cases']], ['test_ok (__main__.Fixture.test_ok)'])

    def test_interleaved_diagnostics_do_not_lose_standalone_success(self):
        # Characterizes the real native_spectral_cache_build_test receipt: the
        # first result follows MUTANT diagnostics on a separate line, then seven
        # ordinary named outcomes. Losing that first outcome makes a valid Ran 8
        # transcript spuriously incomplete.
        log, output = self.observe('''
            import sys
            import unittest
            class Fixture(unittest.TestCase):
                def test_00_diagnostics(self):
                    for index in range(5):
                        print('MUTANT', index, 'killed by assertion', file=sys.stderr)
                def test_01(self): pass
                def test_02(self): pass
                def test_03(self): pass
                def test_04(self): pass
                def test_05(self): pass
                def test_06(self): pass
                def test_07(self): pass
            unittest.main(verbosity=2)
        ''')
        self.assertIn('\nok\n', log)
        self.assertTrue(output['complete'], log)
        self.assertEqual(output['counts']['passCases'], 8)
        self.assertEqual(len(output['cases']), 8)

    def test_identity_shaped_description_does_not_become_a_second_start(self):
        log, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                def test_ok(self):
                    """helper (descriptive text)"""
                    self.assertTrue(True)
            unittest.main(verbosity=2)
        ''')
        self.assertTrue(output['complete'], log)
        self.assertEqual([(case['name'], case['state']) for case in output['cases']],
                         [('test_ok (__main__.Fixture.test_ok)', 'pass')])

    def test_failing_subtests_retain_exact_child_and_parent_identities(self):
        log, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                def test_parent(self):
                    for part in range(2):
                        with self.subTest(part=part):
                            self.fail('controlled red')
            unittest.main(verbosity=2)
        ''', 1)
        self.assertTrue(output['complete'], log)
        self.assertEqual(output['counts']['failCases'], 2)
        self.assertEqual([(case['name'], case['state'], case['message']) for case in output['cases']], [
            ('test_parent (__main__.Fixture.test_parent) (part=0)', 'fail', 'AssertionError: controlled red'),
            ('test_parent (__main__.Fixture.test_parent) (part=1)', 'fail', 'AssertionError: controlled red')])
        evidence = self.evidence(log)
        self.assertEqual({case.get('parent') for case in evidence['cases']},
                         {'test_parent (__main__.Fixture.test_parent)'})
        self.assertEqual(evidence['counts']['tests'], 1)

    def test_skipped_subtest_has_an_observed_disposition(self):
        log, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                def test_parent(self):
                    with self.subTest(part=0):
                        self.skipTest('optional capability')
            unittest.main(verbosity=2)
        ''')
        self.assertTrue(output['complete'], log)
        self.assertEqual([(case['name'], case['state']) for case in output['cases']], [
            ('test_parent (__main__.Fixture.test_parent) (part=0)', 'not-executed')])

    def test_fixture_failure_is_retained_outside_the_parent_test_denominator(self):
        log, output = self.observe('''
            import unittest
            class Good(unittest.TestCase):
                def test_ok(self): pass
            class Broken(unittest.TestCase):
                @classmethod
                def setUpClass(cls):
                    raise RuntimeError('fixture unavailable')
                def test_never_started(self): pass
            suite = unittest.TestSuite([Good('test_ok'), Broken('test_never_started')])
            result = unittest.TextTestRunner(verbosity=2).run(suite)
            raise SystemExit(not result.wasSuccessful())
        ''', 1)
        self.assertTrue(output['complete'], log)
        cases = {case['name']: case for case in output['cases']}
        self.assertEqual(cases['test_ok (__main__.Good.test_ok)']['state'], 'pass')
        self.assertEqual(cases['setUpClass (__main__.Broken)']['state'], 'fail')
        evidence = self.evidence(log)
        fixture = next(case for case in evidence['cases'] if case['name'] == 'setUpClass (__main__.Broken)')
        self.assertEqual((fixture['kind'], fixture['source'], fixture['message']),
                         ('fixture', 'unittest', 'RuntimeError: fixture unavailable'))
        self.assertEqual(evidence['counts']['tests'], 1)

    def test_ordinary_late_start_remains_an_incomplete_observation(self):
        log, output = self.observe('''
            import os
            import unittest
            class Good(unittest.TestCase):
                def test_ok(self): pass
            class Interrupted(unittest.TestCase):
                def test_pending(self): os._exit(0)
            runner = unittest.TextTestRunner(verbosity=2)
            runner.run(unittest.TestSuite([Good('test_ok')]))
            runner.run(unittest.TestSuite([Interrupted('test_pending')]))
        ''')
        self.assertFalse(output['complete'], log)
        self.assertNotEqual(output['status'], 'PASS')
        self.assertIn(('test_pending (__main__.Interrupted.test_pending)', 'incomplete'),
                      [(case['name'], case['state']) for case in output['cases']])

    def test_doctest_late_start_cannot_borrow_an_earlier_footer(self):
        log, output = self.observe('''
            import doctest
            import unittest
            class Good(unittest.TestCase):
                def test_ok(self): pass
            def documented():
                """
                >>> import os; os._exit(0)
                """
            runner = unittest.TextTestRunner(verbosity=2)
            runner.run(unittest.TestSuite([Good('test_ok')]))
            runner.run(doctest.DocTestSuite())
        ''')
        self.assertFalse(output['complete'], log)
        self.assertNotEqual(output['status'], 'PASS')
        self.assertIn(('documented (__main__)', 'incomplete'),
                      [(case['name'], case['state']) for case in output['cases']])

    def test_post_footer_traceback_is_an_independent_failure(self):
        log, output = self.observe('''
            import unittest
            class Fixture(unittest.TestCase):
                def test_beta(self): self.fail('Expected values')
            unittest.TextTestRunner(verbosity=2).run(unittest.TestSuite([Fixture('test_beta')]))
            raise RuntimeError('artifact publication failed after tests')
        ''', 1)
        self.assertFalse(output['complete'], log)
        self.assertNotEqual(output['status'], 'PASS')
        self.assertIn(('test_beta (__main__.Fixture.test_beta)', 'fail'),
                      [(case['name'], case['state']) for case in output['cases']])
        evidence = self.evidence(log)
        self.assertTrue(any(issue['kind'] == 'failure' and
                            'artifact publication failed' in issue['message']
                            for issue in evidence['issues']), evidence)
        self.assertTrue(all(issue['discharge'] is None for issue in evidence['issues']))

    def test_failure_before_an_aborted_run_is_not_discarded_with_the_footer(self):
        log, output = self.observe('''
            import os
            import unittest
            class Fixture(unittest.TestCase):
                def test_a_red(self): self.fail('observed before abort')
                def test_b_abort(self): os._exit(0)
            unittest.main(verbosity=2)
        ''')
        self.assertFalse(output['complete'], log)
        self.assertIn(('test_a_red (__main__.Fixture.test_a_red)', 'fail'),
                      [(case['name'], case['state']) for case in output['cases']])
        self.assertIn(('test_b_abort (__main__.Fixture.test_b_abort)', 'incomplete'),
                      [(case['name'], case['state']) for case in output['cases']])


if __name__ == '__main__':
    unittest.main()
