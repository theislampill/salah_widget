"""Outcome conservation controls: each example has a real command and a ledger boundary."""
import contextlib
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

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

    def command(self, text, *, protocol='auto', code=0, entries=(), python=None, timeout=5):
        self.serial += 1
        source = python if python is not None else 'import sys\nsys.stdout.write(' + repr(text) + ')\nsys.exit(' + str(code) + ')\n'
        (self.root / 'child.py').write_text(source, encoding='utf-8')
        manifest = {'schema': runner.POPULATION_SCHEMA, 'nativeTestGlob': [], 'modules': [],
                    'exclusions': [], 'commands': [{'name': 'probe', 'argv': [sys.executable, 'child.py'],
                    'protocol': protocol, 'inputs': ['child.py'], 'covers': []}]}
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
        program = "import unittest\nclass C(unittest.TestCase):\n def test_beta(self): self.fail('known failure')\nunittest.main(verbosity=2)\n"
        child = subprocess.run([sys.executable, '-B', '-c', program], capture_output=True, text=True, timeout=10)
        self.assertEqual(child.returncode, 1)
        entry = self.declaration('test_beta (__main__.C.test_beta)', message='AssertionError: known failure')
        result, row = self.command(child.stderr + 'FAIL wrapper :: new failure\n', protocol='unittest-cases', code=1, entries=[entry])
        self.assertEqual(result['status'], 'FAIL')
        self.assertEqual(row['ledger']['expectedFail'], [])
        self.assertTrue(any(case['case'] == 'wrapper' for case in row['ledger']['unexpectedFail']))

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

    def test_whole_command_declaration_does_not_discharge_timeout(self):
        entry = self.declaration(None, 'command-incomplete', 'SETUP_INCOMPLETE: known capability')
        body = "import time\nprint('SETUP_INCOMPLETE: known capability', flush=True)\ntime.sleep(3)\n"
        result, row = self.command('', python=body, timeout=.15, entries=[entry])
        self.assertEqual(row['execution']['state'], 'timed-out')
        self.assertNotIn(result['status'], ('PASS', runner.DECLARED))
        self.assertEqual(row['ledger']['declaredIncomplete'], [])


if __name__ == '__main__':
    unittest.main()
