"""Outcome conservation controls: each example has a real command and a ledger boundary."""
import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

RUNNER_PATH = Path(__file__).resolve().parents[1] / 'tools/cp9/run_native_regressions.py'
spec = importlib.util.spec_from_file_location('outcome_runner_controls', RUNNER_PATH)
runner = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = runner
exec(compile(RUNNER_PATH.read_bytes(), str(RUNNER_PATH), 'exec'), runner.__dict__)


class OutcomeModelTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / 'tests').mkdir()
        self.serial = 0

    def declaration(self, case='beta', kind='case-fail', message='known failure'):
        return {'id': 'known', 'status': 'active', 'kind': kind, 'command': 'probe',
                'case': case, 'messagePrefix': message, 'firstRed': 'controlled real child',
                'causeClass': 'harness-gap', 'evidence': __file__, 'owner': 'R0028',
                'disposition': 'test only', 'trigger': 'test only'}

    def command(self, text='', *, protocol='auto', code=0, entries=(), python=None,
                node=None, node_flags=(), expected_cases=None, timeout=5):
        self.serial += 1
        if node is not None:
            filename, source = 'child.cjs', node
            argv = ['node', *node_flags, filename]
        else:
            filename = 'child.py'
            source = python if python is not None else f'import sys\nsys.stdout.write({text!r})\nsys.exit({code})\n'
            argv = [sys.executable, filename]
        (self.root / filename).write_text(source, encoding='utf-8')
        command = {'name': 'probe', 'argv': argv, 'protocol': protocol, 'inputs': [filename], 'covers': []}
        if expected_cases is not None:
            command['expectedCases'] = expected_cases
        manifest = {'schema': runner.POPULATION_SCHEMA, 'nativeTestGlob': [], 'modules': [],
                    'exclusions': [], 'commands': [command]}
        (self.root / runner.POPULATION_FILE).write_text(json.dumps(manifest), encoding='utf-8')
        (self.root / runner.LEDGER_FILE).write_text(json.dumps({'schema': runner.LEDGER_SCHEMA, 'entries': list(entries)}), encoding='utf-8')
        out = self.root / ('receipt-' + str(self.serial))
        with contextlib.redirect_stdout(io.StringIO()):
            result = runner.run(self.root, out, selected=['probe'], timeout=timeout)
        self.assertEqual(json.loads((out / 'results.json').read_text()), result)
        self.assertEqual(result['setupErrors'], [])
        return result, result['commands'][0]

    def tap(self, body):
        child = subprocess.run(['node', '--test-reporter=tap', '-e', body], capture_output=True, text=True, timeout=10)
        self.assertEqual(child.returncode, 1)
        return child.stdout

    def test_suite_hook_is_an_independent_failure_after_declared_leaf(self):
        log = self.tap("const {describe,it,after}=require('node:test'); describe('group',()=>{after(()=>{throw Error('cleanup broke')});it('beta',()=>{throw Error('known failure')});});")
        result, row = self.command(log, code=1, entries=[self.declaration()])
        self.assertEqual(result['status'], 'FAIL')
        self.assertTrue(any('cleanup broke' in item['message'] for item in row['ledger']['unexpectedFail']))

    def assert_process_failure(self, result, row, message):
        self.assertEqual(result['status'], 'FAIL')
        self.assertEqual(row['execution'], {'state': 'exited', 'returnCode': 1})
        self.assertEqual(result['ledger']['declared'], [])
        self.assertEqual(row['ledger']['notAdjudicated'], ['known'])
        self.assertTrue(any(issue['kind'] == 'failure' and issue['discharge'] is None
                            and message in issue['message'] for issue in row['output']['evidence']['issues']), row)
        self.assertTrue(any(message in failure['message'] for failure in row['ledger']['unexpectedFail']), row)

    def test_tap_async_errors_survive_the_exit_already_explained_by_a_leaf(self):
        base = ("require('node:test')('beta',()=>{console.log('Error: ordinary diagnostic');"
                "throw Error('known failure')});\n")
        options = dict(entries=[self.declaration()], node_flags=['--test-reporter=tap'])
        result, row = self.command(node=base, **options)
        self.assertEqual(result['status'], runner.DECLARED)
        self.assertEqual(row['ledger']['expectedFail'], [{'case': 'beta', 'id': 'known'}])
        for event, effect in (('uncaughtException', "throw Error('late async crash')"),
                              ('unhandledRejection', "Promise.reject(Error('late async crash'))")):
            with self.subTest(event=event):
                result, row = self.command(node=base + 'setTimeout(()=>{' + effect + '}, 20);', **options)
                self.assert_process_failure(result, row, 'late async crash')
                self.assertTrue(any(event in issue['message'] for issue in row['output']['evidence']['issues']))

    def test_tap_typed_exception_is_process_evidence_even_with_a_matching_title(self):
        source = ("require('node:test')('beta',async()=>{"
                  "setImmediate(()=>{throw Error('uncaught inside case')});"
                  "await new Promise(resolve=>setTimeout(resolve,25));});")
        result, row = self.command(node=source, node_flags=['--test-reporter=tap'],
                                   entries=[self.declaration(message='uncaught inside case')])
        self.assert_process_failure(result, row, 'uncaught inside case')
        case, = row['output']['cases']
        self.assertEqual((case['kind'], case['failureType']), ('process', 'uncaughtException'))

    def test_node_stack_cannot_share_a_declared_case_lines_exit(self):
        base = "console.log('PASS alpha\\nFAIL beta :: known failure');\n"
        options = dict(protocol='case-lines', expected_cases=2, entries=[self.declaration()])
        result, _ = self.command(node=base + 'process.exitCode = 1;', **options)
        self.assertEqual(result['status'], runner.DECLARED)
        result, row = self.command(node=base + "throw Error('wrapper crashed');", **options)
        self.assert_process_failure(result, row, 'wrapper crashed')

    def test_node_stack_cannot_share_a_declared_setup_exit(self):
        message = 'SETUP_INCOMPLETE: controlled missing capability'
        entry = self.declaration(None, 'command-incomplete', message)
        base = f'console.log({message!r});\n'
        result, row = self.command(node=base + 'process.exitCode = 1;', entries=[entry])
        self.assertEqual(result['status'], runner.DECLARED)
        self.assertEqual(row['ledger']['declaredIncomplete'], ['known'])
        result, row = self.command(node=base + "throw TypeError('setup wrapper crashed');", entries=[entry])
        self.assert_process_failure(result, row, 'setup wrapper crashed')

    def test_node_raw_reports_do_not_depend_on_the_error_class_name(self):
        base = "console.log('PASS alpha\\nFAIL beta :: known failure');\n"
        options = dict(protocol='case-lines', expected_cases=2, entries=[self.declaration()])
        for body, flags in (("const error = Error('wrapper crashed'); error.name = 'Crash'; throw error;", []),
                            ("Error.stackTraceLimit = 0; throw Error('wrapper crashed');", []),
                            ("process.exitCode = 1; Promise.reject('wrapper crashed');", ['--unhandled-rejections=warn'])):
            with self.subTest(body=body):
                result, row = self.command(node=base + body, node_flags=flags, **options)
                self.assert_process_failure(result, row, 'wrapper crashed')

    def test_python_exception_group_cannot_share_a_declared_setup_exit(self):
        message = 'SETUP_INCOMPLETE: controlled missing capability'
        entry = self.declaration(None, 'command-incomplete', message)
        program = f"print({message!r}, flush=True)\nraise ExceptionGroup('group crash', [ValueError('child')])\n"
        result, row = self.command(python=program, entries=[entry])
        self.assert_process_failure(result, row, 'ExceptionGroup: group crash')

    def test_logged_fatal_line_is_not_runtime_failure_with_json_lines(self):
        base = ("console.log(JSON.stringify({name:'beta', status:'FAIL', error:'known failure'}));\n"
                "console.log(JSON.stringify({summary:{cases:1, passed:0, failed:1}}));\n"
                "process.exitCode = 1;\n")
        options = dict(protocol='json-lines', entries=[self.declaration()])
        result, _ = self.command(node=base, **options)
        self.assertEqual(result['status'], runner.DECLARED)
        result, row = self.command(node=base + "console.error('FATAL: handled publication diagnostic');", **options)
        self.assertEqual(result['status'], runner.DECLARED)
        self.assertEqual(row['ledger']['unexpectedFail'], [])

    def test_tap_leaf_hook_is_not_the_declared_test_code_failure(self):
        base = ("const {describe,it,beforeEach}=require('node:test');\n"
                "const assert=require('node:assert/strict');\n")
        entry = self.declaration(message='Expected values to be strictly equal:')
        options = dict(entries=[entry], node_flags=['--test-reporter=tap'])
        result, _ = self.command(node=base + "describe('g',()=>{it('beta',()=>assert.strictEqual(3,4));});", **options)
        self.assertEqual(result['status'], runner.DECLARED)
        result, row = self.command(node=base + "describe('g',()=>{beforeEach(()=>assert.strictEqual(1,2));"
                                   "it('beta',()=>assert.strictEqual(3,4));});", **options)
        self.assertEqual(result['status'], 'FAIL')
        self.assertEqual(result['ledger']['declared'], [])
        self.assertEqual(row['ledger']['unexpectedFail'][0]['case'], 'beta')
        case, = row['output']['cases']
        self.assertEqual((case['name'], case['kind'], case['failureType']), ('beta', 'hook', 'hookFailed'))

    def test_every_wrapper_assertion_source_precedes_credit(self):
        log = self.tap("require('node:test')('beta',()=>{throw Error('known failure')});")
        named = json.dumps({'results': [{'name': 'beta', 'status': 'FAIL', 'error': 'known failure'}]})
        for body in ('FAIL wrapper :: new failure\n' + log, log + 'FAIL wrapper :: new failure\n',
                     'FAIL wrapper :: new failure\n' + named):
            with self.subTest(body=body[-80:]):
                result, row = self.command(body, code=1, entries=[self.declaration()])
                self.assertEqual(result['status'], 'FAIL')
                self.assertEqual(row['ledger']['expectedFail'], [])
                self.assertTrue(any(item['case'] == 'wrapper' for item in row['ledger']['unexpectedFail']))

    def test_tap_identity_is_exact_at_ledger_boundary(self):
        log = self.tap("require('node:test')('beta ',()=>{throw Error('known failure')});")
        result, row = self.command(log, code=1, entries=[self.declaration()])
        self.assertEqual(result['status'], 'FAIL')
        self.assertEqual(row['ledger']['expectedFail'], [])
        self.assertEqual(row['ledger']['unexpectedFail'][0]['case'], 'beta ')

    def test_repeated_tap_titles_are_valid_but_cannot_share_one_declaration(self):
        for failure in (False, True):
            with self.subTest(failure=failure):
                body = "throw Error('known failure')" if failure else ""
                source = f"const test=require('node:test');test('beta',()=>{{{body}}});test('beta',()=>{{{body}}});"
                child = subprocess.run(['node', '--test-reporter=tap', '-e', source], capture_output=True, text=True, timeout=10)
                self.assertEqual(child.returncode, int(failure))
                result, row = self.command(child.stdout, code=child.returncode,
                                           entries=[self.declaration()] if failure else [])
                self.assertEqual(result['status'], 'FAIL' if failure else 'PASS')
                self.assertTrue(row['output']['complete'])
                self.assertEqual(len(row['output']['cases']), 2)
                self.assertEqual(row['ledger']['expectedFail'], [])

    def test_json_line_population_cannot_erase_records(self):
        prefixes = [
            '{"name":"beta","status":"FAIL","status":"PASS"}\n',
            '{"name":"beta","status":"PASS"}\n{"name":"lost","status":"INCOMPLETE"}\n',
            '{"name":"beta","status":"PASS"}\n{"summary":{"cases":1,"failed":1}}\n',
        ]
        inputs = [prefix + '{"summary":{"cases":1,"failed":0}}\n' for prefix in prefixes]
        inputs += ['{"summary":{"cases":0,"failed":0}}\n']
        inputs += ['{"name":"beta","status":"PASS"}\n{"status":"INCOMPLETE","summary":{"cases":1,"failed":0}}\n']
        inputs += ['{"name":"beta","status":"PASS"}\n[{"name":"lost","status":"FAIL"}]\n{"summary":{"cases":1,"failed":0}}\n']
        for body in inputs:
            with self.subTest(body=body):
                result, row = self.command(body, protocol='json-lines')
                self.assertNotIn(result['status'], ('PASS', runner.DECLARED))
                self.assertFalse(row['output']['complete'])

    def test_json_case_summary_cannot_override_explicit_outer_state(self):
        for state in ('FAIL', 'INCOMPLETE'):
            with self.subTest(state=state):
                body = json.dumps({'status': state, 'allPassed': True, 'cases': [{'case': 'ok', 'passed': True}]})
                result, _ = self.command(body, protocol='json-cases')
                self.assertNotIn(result['status'], ('PASS', runner.DECLARED))

    def test_invalid_json_case_sibling_does_not_erase_a_valid_failure(self):
        for sibling in ({}, None):
            with self.subTest(sibling=sibling):
                body = {'allPassed': False, 'cases': [{'case': 'beta', 'passed': False, 'error': 'known failure'}, sibling]}
                result, row = self.command(json.dumps(body), protocol='json-cases', entries=[self.declaration()])
                self.assertEqual(result['status'], 'FAIL')
                self.assertFalse(row['output']['complete'])
                self.assertIn(('beta', 'fail'), [(case['name'], case['state']) for case in row['output']['cases']])
                self.assertEqual(result['ledger']['declared'], [])

    def test_contradictory_outer_success_cannot_credit_a_failed_case(self):
        bodies = [('auto', {'status': 'PASS', 'results': [{'name': 'beta', 'status': 'FAIL', 'error': 'known failure'}]}),
                  ('json-cases', {'status': 'PASS', 'allPassed': False, 'cases': [{'case': 'beta', 'passed': False, 'error': 'known failure'}]})]
        for protocol, body in bodies:
            with self.subTest(protocol=protocol):
                result, row = self.command(json.dumps(body), protocol=protocol, code=1, entries=[self.declaration()])
                self.assertEqual(result['status'], 'FAIL')
                self.assertFalse(row['output']['complete'])
                self.assertEqual(row['ledger']['expectedFail'], [])

    def test_unittest_wrapper_assertion_cannot_be_lost_after_footer(self):
        program = """import unittest
class C(unittest.TestCase):
 def test_beta(self): self.fail('known failure')
unittest.TextTestRunner(verbosity=2).run(unittest.TestSuite([C('test_beta')]))
raise AssertionError('new wrapper failure')
"""
        entry = self.declaration('test_beta (__main__.C.test_beta)', message='AssertionError: known failure')
        result, row = self.command(python=program, protocol='unittest-cases', entries=[entry])
        self.assertEqual(result['status'], 'FAIL')
        self.assertEqual(row['ledger']['expectedFail'], [])
        self.assertTrue(any('new wrapper failure' in case['message'] for case in row['ledger']['unexpectedFail']))

    def test_unowned_traceback_cannot_be_discharged_by_case_or_setup_entry(self):
        tap = self.tap("require('node:test')('beta',()=>{throw Error('known failure')});")
        programs = [(f"import sys\nsys.stdout.write({tap!r}); sys.stdout.flush()\nraise RuntimeError('publication crashed')\n", self.declaration()),
                    ("print('SETUP_INCOMPLETE: known capability', flush=True)\nraise RuntimeError('publication crashed')\n",
                     self.declaration(None, 'command-incomplete', 'SETUP_INCOMPLETE: known capability'))]
        for program, entry in programs:
            with self.subTest(kind=entry['kind']):
                result, row = self.command('', python=program, entries=[entry])
                self.assertEqual(result['status'], 'FAIL')
                self.assertEqual(result['ledger']['declared'], [])
                self.assertTrue(any(issue['kind'] == 'failure' and 'publication crashed' in issue['message']
                                    for issue in row['output']['evidence']['issues']))

    def test_unittest_owned_descriptions_and_diagnostics_are_not_wrapper_claims(self):
        program = """import unittest, traceback
class C(unittest.TestCase):
 def test_ok(self):
  '''FAIL inventory :: stale cache'''
  try: raise ValueError('expected diagnostic')
  except ValueError: traceback.print_exc()
unittest.main(verbosity=2)
"""
        result, row = self.command('', python=program, protocol='unittest-cases')
        self.assertEqual(result['status'], 'PASS')
        self.assertEqual([(case['name'], case['state']) for case in row['output']['cases']],
                         [('test_ok (__main__.C.test_ok)', 'pass')])
        program = "import unittest\nclass C(unittest.TestCase):\n def test_beta(self): self.fail('known failure\\nFAIL inventory :: message text')\nunittest.main(verbosity=2)\n"
        entry = self.declaration('test_beta (__main__.C.test_beta)', message='AssertionError: known failure')
        result, _ = self.command('', python=program, protocol='unittest-cases', entries=[entry])
        self.assertEqual(result['status'], runner.DECLARED)

    def test_unittest_parenthesized_diagnostics_do_not_create_observations(self):
        program = """import sys, unittest
class C(unittest.TestCase):
 def test_ok(self):
  print('step one', flush=True)
  print('Loaded (12 rows)', flush=True)
  print('Loaded (ready)', flush=True)
  print('step ... ok', flush=True)
  print('skipped unused cache entry', flush=True)
  print('retry (attempt 2)', file=sys.stderr, flush=True)
runner = unittest.TextTestRunner(verbosity=2)
assert runner.run(unittest.TestSuite([C('test_ok')])).wasSuccessful()
print('done (0.5s)')
"""
        for protocol in ('unittest', 'unittest-cases'):
            with self.subTest(protocol=protocol):
                result, row = self.command(python=program, protocol=protocol)
                self.assertEqual(result['status'], 'PASS')
                model = row['output']['evidence']
                self.assertEqual(model['summary']['startedTests'], 1)
                self.assertEqual([(case['name'], case['state']) for case in model['cases']],
                                 [('test_ok (__main__.C.test_ok)', 'pass')])

    def test_unittest_buffered_stdout_traceback_belongs_to_the_passing_test(self):
        program = """import traceback, unittest
class C(unittest.TestCase):
 def test_ok(self):
  try: raise ValueError('handled in passing test')
  except ValueError: print(traceback.format_exc())
runner = unittest.TextTestRunner(verbosity=2)
assert runner.run(unittest.TestSuite([C('test_ok')])).wasSuccessful()
"""
        for protocol in ('unittest', 'unittest-cases'):
            with self.subTest(protocol=protocol), patch.dict(os.environ, {'PYTHONUNBUFFERED': ''}):
                result, row = self.command(python=program, protocol=protocol)
                self.assertEqual(result['status'], 'PASS')
                self.assertEqual(row['output']['evidence']['issues'], [])
                result, row = self.command(python=program + "raise RuntimeError('after the footer')\n", protocol=protocol)
                self.assertEqual(result['status'], 'FAIL')
                issues = [item for item in row['output']['evidence']['issues'] if item['kind'] == 'failure']
                self.assertEqual([item['message'] for item in issues], ['RuntimeError: after the footer'])

    def test_unittest_pending_start_does_not_own_a_process_traceback_without_an_outcome(self):
        program = """import unittest
class BrokenReporter(unittest.TextTestResult):
 def startTest(self, test):
  super().startTest(test)
  raise RuntimeError('reporter crashed before outcome')
class C(unittest.TestCase):
 def test_ok(self): pass
unittest.TextTestRunner(verbosity=2, resultclass=BrokenReporter).run(unittest.TestSuite([C('test_ok')]))
"""
        result, row = self.command(python=program, protocol='unittest-cases')
        self.assertEqual(result['status'], 'FAIL')
        evidence = row['output']['evidence']
        self.assertTrue(any(issue['kind'] == 'failure' and issue['message'] == 'RuntimeError: reporter crashed before outcome'
                            for issue in evidence['issues']), evidence)

    def test_whole_command_declaration_does_not_discharge_timeout(self):
        entry = self.declaration(None, 'command-incomplete', 'SETUP_INCOMPLETE: known capability')
        body = "import time\nprint('SETUP_INCOMPLETE: known capability', flush=True)\ntime.sleep(3)\n"
        result, row = self.command('', python=body, timeout=.15, entries=[entry])
        self.assertEqual(row['execution']['state'], 'timed-out')
        self.assertNotIn(result['status'], ('PASS', runner.DECLARED))
        self.assertEqual(row['ledger']['declaredIncomplete'], [])


def load_tests(loader, tests, pattern):
    # The canonical command keeps one identity while executing the new imported
    # controls. Broad discovery already discovers these modules independently.
    if pattern in (None, 'test_r0028_outcome_model.py'):
        from importlib import import_module
        for name in ('test_r0028_node_runtime', 'test_r0028_structured_evidence',
                     'test_r0028_interruption_evidence', 'test_r0028_fixture_evaluations',
                     'test_r0028_mutation_sites', 'test_r0028_channel_scopes'):
            tests.addTests(loader.loadTestsFromModule(import_module(name)))
    return tests


if __name__ == '__main__':
    unittest.main()
