"""Real-child controls for structured role and runtime evidence boundaries."""
import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

RUNNER_PATH = Path(os.environ.get('R0028_RUNNER_UNDER_TEST',
    str(Path(__file__).resolve().parents[1] / 'tools/cp9/run_native_regressions.py')))
spec = importlib.util.spec_from_file_location('structured_evidence_runner', RUNNER_PATH)
runner = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = runner
exec(compile(RUNNER_PATH.read_bytes(), str(RUNNER_PATH), 'exec'), runner.__dict__)


class StructuredEvidenceTests(unittest.TestCase):
    def run_child(self, source, entries=(), *, protocol='json-lines', before_capture=None, before_credit=None):
        with tempfile.TemporaryDirectory(prefix='r0028-structured-') as temporary:
            root = Path(temporary)
            (root / 'tests').mkdir()
            (root / 'probe.cjs').write_text(source, encoding='utf-8')
            manifest = {'schema': runner.POPULATION_SCHEMA, 'nativeTestGlob': [],
                        'modules': [], 'exclusions': [], 'commands': [{
                            'name': 'probe', 'argv': ['node', 'probe.cjs'],
                            'protocol': protocol, 'inputs': ['probe.cjs'], 'covers': []}]}
            (root / runner.POPULATION_FILE).write_text(json.dumps(manifest))
            (root / runner.LEDGER_FILE).write_text(json.dumps({'schema': runner.LEDGER_SCHEMA,
                                                             'entries': list(entries)}))
            with contextlib.ExitStack() as stack:
                stack.enter_context(contextlib.redirect_stdout(io.StringIO()))
                if before_capture:
                    original = runner.runtime_evidence.capture_runtime
                    def capture(descriptor, execution):
                        before_capture(descriptor)
                        return original(descriptor, execution)
                    stack.enter_context(patch.object(runner.runtime_evidence, 'capture_runtime', side_effect=capture))
                if before_credit:
                    original_adjudicate = runner.adjudicate
                    def adjudicate(row, out, entries, capabilities):
                        before_credit(row)
                        return original_adjudicate(row, out, entries, capabilities)
                    stack.enter_context(patch.object(runner, 'adjudicate', side_effect=adjudicate))
                result = runner.run(root, root / 'receipt', selected=['probe'])
            self.assertEqual(result['setupErrors'], [])
            return result, result['commands'][0]

    @staticmethod
    def declaration():
        return {'id': 'old-beta', 'status': 'active', 'kind': 'case-fail',
                'command': 'probe', 'case': 'beta', 'messagePrefix': 'old failure',
                'firstRed': 'actual child assertion', 'causeClass': 'harness-gap',
                'evidence': __file__, 'owner': 'R0028', 'disposition': 'control', 'trigger': 'control'}

    def test_mixed_summary_keeps_real_publication_failure(self):
        source = """
const assert=require('node:assert/strict'),fs=require('node:fs');
try { assert.fail('old failure'); }
catch(error) { console.log(JSON.stringify({name:'beta',status:'FAIL',error:error.message})); }
const report={summary:{cases:1,passed:0,failed:1}};
try { fs.writeFileSync('missing-receipt-parent/result.json','{}'); }
catch(error) { Object.assign(report,{name:'publish-receipt',status:'FAIL',error:error.message}); }
console.log(JSON.stringify(report)); process.exitCode=1;
"""
        result, row = self.run_child(source, [self.declaration()])
        self.assertEqual(result['status'], 'FAIL')
        self.assertEqual(result['ledger']['declared'], [])
        self.assertFalse(row['output']['complete'])
        self.assertTrue(any(case['name'] == 'publish-receipt' and case['state'] == 'fail'
                            for case in row['output']['cases']))

    def test_every_summary_count_corroborates_cases(self):
        for summary in ({'cases': 1, 'passed': 0, 'failed': 0},
                        {'cases': 2, 'passed': 1, 'failed': 0},
                        {'cases': 1, 'passed': 1, 'failed': 1}):
            with self.subTest(summary=summary):
                source = "console.log(JSON.stringify({name:'alpha',status:'PASS'}));\n"
                source += 'console.log(' + json.dumps(json.dumps({'summary': summary})) + ');\n'
                result, row = self.run_child(source)
                self.assertNotIn(result['status'], ('PASS', runner.DECLARED))
                self.assertFalse(row['output']['complete'])

    def test_json_string_line_separators_are_not_record_delimiters(self):
        for separator in ('\u2028', '\u2029', '\u0085'):
            for status in ('PASS', 'FAIL'):
                with self.subTest(separator=repr(separator), status=status):
                    name = 'alpha' + separator + 'suffix'
                    case = {'name': name, 'status': status, 'error': 'first' + separator + 'second'}
                    summary = {'summary': {'cases': 1, 'passed': int(status == 'PASS'),
                                           'failed': int(status == 'FAIL')}}
                    source = 'console.log(JSON.stringify(' + json.dumps(case) + '));\n'
                    source += 'console.log(JSON.stringify(' + json.dumps(summary) + '));\n'
                    source += 'process.exitCode=' + str(int(status == 'FAIL')) + ';\n'
                    result, row = self.run_child(source)
                    self.assertEqual(result['status'], status)
                    self.assertTrue(row['output']['complete'])
                    self.assertEqual(row['output']['cases'][0]['name'], name)

    def test_role_diagnostic_is_not_a_case_or_process_failure(self):
        source = """
console.log(JSON.stringify({role:'diagnostic',message:'FATAL: handled sample'}));
console.error('ERROR: handled diagnostic');
console.log(JSON.stringify({name:'alpha',status:'PASS'}));
console.log(JSON.stringify({summary:{cases:1,passed:1,failed:0}}));
"""
        result, row = self.run_child(source)
        self.assertEqual(result['status'], 'PASS')
        self.assertEqual([case['name'] for case in row['output']['cases']], ['alpha'])

    def test_valid_summary_preserves_exact_declaration(self):
        source = """
console.log(JSON.stringify({name:'beta',status:'FAIL',error:'old failure'}));
console.log(JSON.stringify({summary:{cases:1,passed:0,failed:1}}));
process.exitCode=1;
"""
        result, row = self.run_child(source, [self.declaration()])
        self.assertEqual(result['status'], runner.DECLARED)
        self.assertEqual(result['ledger']['declared'], ['old-beta'])

    def test_missing_truncated_or_mismatched_channel_cannot_credit_success(self):
        source = "console.log(JSON.stringify({name:'alpha',status:'PASS'}));\n"
        source += "console.log(JSON.stringify({summary:{cases:1,passed:1,failed:0}}));\n"
        for variant in ('missing', 'truncated', 'wrong-token'):
            with self.subTest(channel=variant):
                def damage(descriptor):
                    stream, = Path(descriptor['eventsDirectory']).glob('*.jsonl')
                    data = stream.read_bytes()
                    if variant == 'missing':
                        stream.unlink()
                    elif variant == 'truncated':
                        stream.write_bytes(data[:-1])
                    else:
                        stream.write_bytes(data.replace(descriptor['token'].encode(), b'earlier-invocation'))
                result, row = self.run_child(source, before_capture=damage)
                self.assertEqual(result['status'], 'INCOMPLETE')
                self.assertFalse(row['output']['complete'])
                self.assertEqual(result['ledger']['declared'], [])

    def test_runtime_bytes_are_bound_through_atomic_credit(self):
        source = "console.log(JSON.stringify({name:'beta',status:'FAIL',error:'old failure'}));\n"
        source += "console.log(JSON.stringify({summary:{cases:1,passed:0,failed:1}}));process.exitCode=1;\n"
        def damage(row):
            stream, = Path(row['output']['evidence']['runtime']['eventsDirectory']).glob('*.jsonl')
            stream.write_bytes(stream.read_bytes() + b'{}\n')
        result, row = self.run_child(source, [self.declaration()], before_credit=damage)
        self.assertEqual(result['status'], 'FAIL')
        self.assertEqual(result['ledger']['declared'], [])
        self.assertEqual(row['ledger']['notAdjudicated'], ['old-beta'])
        self.assertTrue(any(case['name'] == 'beta' and case['state'] == 'fail' for case in row['output']['cases']))


class StructuredRoleMutationTests(unittest.TestCase):
    def test_summary_precedence_mutation_is_killed_by_real_lost_failure(self):
        import shutil
        import subprocess
        source = RUNNER_PATH.read_text()
        changes = [
            ("            has_case = 'name' in value or 'error' in value or role == 'case'",
             "            has_case = not has_summary and ('name' in value or 'error' in value or role == 'case')"),
            ('            if named:\n', '            if named and not has_summary:\n'),
        ]
        changed = source
        for before, after in changes:
            self.assertEqual(changed.count(before), 1)
            changed = changed.replace(before, after)
        with tempfile.TemporaryDirectory(prefix='r0028-role-mutation-') as temporary:
            root = Path(temporary)
            tool = root / 'tools/cp9';tool.mkdir(parents=True)
            tests = root / 'tests';tests.mkdir()
            script = tests / Path(__file__).name
            shutil.copyfile(__file__, script)
            for name in ('runtime_evidence.py', 'python_runtime_evidence.py', 'node_runtime_evidence.cjs'):
                shutil.copyfile(RUNNER_PATH.with_name(name), tool / name)
            candidate = tool / RUNNER_PATH.name
            command = [sys.executable, '-B', str(script),
                       'StructuredEvidenceTests.test_mixed_summary_keeps_real_publication_failure', '-v']
            environment = dict(os.environ, R0028_RUNNER_UNDER_TEST=str(candidate))
            candidate.write_text(source)
            healthy = subprocess.run(command, cwd=root, env=environment, capture_output=True, text=True, timeout=30)
            self.assertEqual(healthy.returncode, 0, healthy.stdout + healthy.stderr)
            candidate.write_text(changed)
            mutant = subprocess.run(command, cwd=root, env=environment, capture_output=True, text=True, timeout=30)
            self.assertEqual(mutant.returncode, 1, mutant.stdout + mutant.stderr)
            self.assertIn('FAIL: test_mixed_summary_keeps_real_publication_failure', mutant.stderr)
            self.assertNotIn('ERROR:', mutant.stderr)


if __name__ == '__main__':
    unittest.main()
