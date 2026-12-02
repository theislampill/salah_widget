"""Independent scientific membership through real Node/Python runtime channels.

R0028_INVENTORY_UNDER_TEST selects an immutable source tree for the black-box
regression witnesses. They run before the typed inventory implementation exists;
a baseline failure is an observed verdict/identity defect, never an import error.
"""
from pathlib import Path
import copy
import hashlib
import importlib.util
import inspect
import json
import os
import runpy
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
SUBJECT = Path(os.environ.get('R0028_INVENTORY_UNDER_TEST', ROOT))
VERIFIER = SUBJECT / 'tools/cp9/scientific_inventory.py'
PRODUCER = SUBJECT / 'tools/cp9/run_scientific_regressions.py'
RUNNER = SUBJECT / 'tools/cp9/run_native_regressions.py'
JS = "import test from 'node:test';\ntest('alpha', () => {});\n"
PY = ("import unittest\nclass C(unittest.TestCase):\n"
      "    def test_one(self):\n        pass\n")


def clean_environment(directory):
    environment = {key: value for key, value in os.environ.items()
                   if not key.startswith('SALAH_EVIDENCE_') and key != 'NATIVE_REGRESSION_INVOCATION'}
    environment.update(PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1',
                       TMPDIR=str(directory), TMP=str(directory), TEMP=str(directory))
    return environment


def damage_failed_node_records(records, mutation):
    """Damage an actual failed reporter observation, preserving its failure fact."""
    failed = next(record for record in records if record['event'] == 'node.test.outcome'
                  and record['data'].get('name') == 'beta' and record['data'].get('outcome') == 'fail')
    start = next(record for record in records if record['event'] == 'node.test.start'
                 and record['data'].get('name') == 'beta')
    if mutation == 'missing-failed-start':
        records.remove(start)
    elif mutation == 'displaced-failure':
        records.remove(failed)
        records.insert(records.index(start), failed)
    elif mutation == 'changed-failure-identity':
        failed['data']['file'] = 'tests/different-definition.mjs'
    elif mutation == 'invalid-failure-nesting':
        failed['data']['nesting'] = ['invalid nesting']
    elif mutation == 'damaged-parent-identity':
        parent = next(record for record in records if record['event'] == 'node.test.start'
                      and record['data'].get('name') == 'parent')
        parent['data']['name'] = 'damaged ancestor'
    elif mutation == 'changed-then-valid-failure':
        invalid = dict(failed, data=dict(failed['data'], file='tests/different-definition.mjs'))
        records.insert(records.index(failed), invalid)
    else:
        raise AssertionError('unknown controlled damage: ' + mutation)
    for sequence, record in enumerate(records):
        record['seq'] = sequence


class InventoryFixture(unittest.TestCase):
    def setUp(self):
        retained = os.environ.get('R0028_INVENTORY_EVIDENCE_OUTPUT')
        if retained:
            self.base = Path(retained).resolve() / self.id().split('.')[-1]
            self.base.mkdir(parents=True, exist_ok=False)
        else:
            temporary = tempfile.TemporaryDirectory(prefix='r0028-inventory-')
            self.addCleanup(temporary.cleanup)
            self.base = Path(temporary.name)
        self.root = self.base / 'fixture'
        self.vendor = self.root / 'vendor/real-sky'
        (self.vendor / 'tests').mkdir(parents=True)
        (self.vendor / 'tools').mkdir()
        (self.vendor / 'tools/build_cp75_viewer.py').write_text("print('built')\n", encoding='utf-8')
        (self.vendor / 'tests/a.test.mjs').write_text(JS, encoding='utf-8')
        (self.vendor / 'tests/m_test.py').write_text(PY, encoding='utf-8')
        self.temp = self.base / 'tmp'
        self.temp.mkdir()
        self.inventory = self.base / 'inventory.json'
        self.serial = 0

    def write(self, name, source):
        (self.vendor / 'tests' / name).write_text(source, encoding='utf-8')

    def verify(self, *, write=False, results=None, inventory=None, reason='controlled inventory witness'):
        self.serial += 1
        output = self.base / ('receipt-' + str(self.serial))
        arguments = [sys.executable, '-B', str(VERIFIER), '--root', str(self.root),
                     '--inventory', str(inventory or self.inventory)]
        arguments += ['--results', str(results)] if results else ['--run', '--output', str(output)]
        if write:
            arguments += ['--write']
            if reason is not None:
                arguments += ['--reason', reason]
        child = subprocess.run(arguments, cwd=self.base, env=clean_environment(self.temp),
                               capture_output=True, text=True, encoding='utf-8', timeout=45)
        (self.base / ('cli-' + str(self.serial) + '.stdout')).write_text(child.stdout, encoding='utf-8')
        (self.base / ('cli-' + str(self.serial) + '.stderr')).write_text(child.stderr, encoding='utf-8')
        return child, results or output

    def successful_write(self):
        child, output = self.verify(write=True)
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)
        return json.loads(self.inventory.read_text(encoding='utf-8')), output

    def subject_module(self):
        path = VERIFIER
        namespace = {'__file__': str(path), '__name__': 'inventory_under_test'}
        exec(compile(path.read_bytes(), str(path), 'exec'), namespace)
        return namespace

    def runtime(self, output, name):
        receipt = json.loads((output / 'results.json').read_text(encoding='utf-8'))
        return next(row['runtime'] for row in receipt['commands'] if row['name'] == name)


class ScientificInventoryRegressionWitnesses(InventoryFixture):
    def test_lone_surrogate_title_keeps_exact_runtime_identity(self):
        self.write('a.test.mjs', JS + r"test('lone\ud800', () => {});" + '\n'
                   + "test('lone\ufffd', () => {});\n")
        inventory, _ = self.successful_write()
        paths = [entry['path'] for entry in inventory['javascript']]
        self.assertIn(['lone\ud800'], paths)
        self.assertIn(['lone\ufffd'], paths)
        self.assertNotEqual(paths[-2], paths[-1])
        child, _ = self.verify()
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)

    def test_title_path_follows_parent_across_defining_files(self):
        self.write('a.test.mjs', "import test from 'node:test';\nimport {child} from './helper.mjs';\n"
                   "test('parent', async t => { await child(t); });\n")
        self.write('helper.mjs', "export async function child(t) { await t.test('leaf', () => {}); }\n")
        inventory, _ = self.successful_write()
        self.assertIn({'file': 'tests/helper.mjs', 'path': ['parent', 'leaf'], 'expect': 'run'},
                      inventory['javascript'])
        child, _ = self.verify()
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)

    def test_skipped_python_subtest_is_distinct_from_its_executed_method(self):
        self.write('m_test.py', "import unittest\nclass C(unittest.TestCase):\n"
                   "    def test_one(self):\n"
                   "        with self.subTest(part='omitted'):\n"
                   "            self.skipTest('controlled omission')\n"
                   "        with self.subTest(part='executed'):\n"
                   "            self.assertEqual(1, 1)\n")
        inventory, _ = self.successful_write()
        method = [entry for entry in inventory['python'] if entry.get('method') == 'test_one'
                  and entry.get('observation', 'test') == 'test']
        self.assertEqual(len(method), 1)
        self.assertEqual(method[0]['expect'], 'run', 'a skipped subtest must not relabel its executed parent')
        children = [entry for entry in inventory['python'] if entry.get('observation') == 'subtest']
        self.assertEqual(len(children), 2, 'both successful and skipped subtest occurrences are independent members')
        self.assertEqual(sorted(entry['expect'] for entry in children), ['run', 'skip'])
        child, _ = self.verify()
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)


class PinnedScientificInventoryControls(InventoryFixture):
    def test_checked_in_inventory_covers_real_vendor_acquisition_subtests(self):
        # These independent expectations come from the pinned vendor method
        # bodies. They are never populated from discovery or the observed run.
        module_name, class_name = 'cp7_source_acquisition_test', 'SourceAcquisitionTests'
        families = (
            ('test_duplicate_or_out_of_order_index', 'index', ('0', '2', '-1')),
            ('test_invalid_radiance', 'x', ('nan', 'inf', '-1', 'bad')),
        )
        expected, parents = [], []
        for method, parameter, values in families:
            parent = '.'.join((module_name, class_name, method))
            parents.append(parent)
            expected.append({'module': module_name, 'class': class_name, 'method': method, 'expect': 'run'})
            expected += [{'testId': parent + f' ({parameter}={value!r})', 'observation': 'subtest',
                          'parentTestId': parent, 'parentOccurrence': 1, 'expect': 'run'} for value in values]

        vendor = ROOT / 'vendor/real-sky'
        sources = (vendor / 'tests/cp7_source_acquisition_test.py', vendor / 'tools/cp7_acquire_source.py')
        source_hashes = {str(path): hashlib.sha256(path.read_bytes()).hexdigest() for path in sources}
        subject = self.subject_module()
        runtime = subject['runtime_evidence']
        argv, environment, descriptor = runtime.prepare_runtime(
            [sys.executable, '-B', '-m', 'unittest', '-v', *parents],
            self.base / 'vendor-method-channel', clean_environment(self.temp), bound_inputs=source_hashes)
        child = subprocess.run(argv, cwd=vendor / 'tests', env=environment, capture_output=True,
                               text=True, encoding='utf-8', timeout=20)
        (self.base / 'vendor-methods.stdout').write_text(child.stdout, encoding='utf-8')
        (self.base / 'vendor-methods.stderr').write_text(child.stderr, encoding='utf-8')
        execution = {'state': 'exited', 'returnCode': child.returncode}
        channel = runtime.capture_runtime(descriptor, execution)
        members, problems = subject['python_membership'](channel)
        observed = [{**member['identity'], 'expect': member['status']} for member in members]
        inventory_bytes = (ROOT / 'tests/scientific-inventory.json').read_bytes()
        inventory = json.loads(inventory_bytes)
        selected = [entry for entry in inventory['python']
                    if (entry.get('module') == module_name and entry.get('class') == class_name
                        and entry.get('method') in {family[0] for family in families})
                    or entry.get('parentTestId') in parents
                    or any(entry.get('testId', '').startswith(parent + ' (') for parent in parents)]
        evidence = {'execution': execution, 'runtime': channel, 'sourceSha256': source_hashes,
                    'inventorySha256': hashlib.sha256(inventory_bytes).hexdigest(),
                    'expected': expected, 'observed': observed, 'checkedEntries': selected, 'problems': problems}
        (self.base / 'vendor-methods.json').write_text(json.dumps(evidence, indent=2) + '\n', encoding='utf-8')
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)
        self.assertTrue(channel['complete'], channel['issues'])
        self.assertEqual(problems, [])
        self.assertEqual({str(path): hashlib.sha256(path.read_bytes()).hexdigest() for path in sources}, source_hashes)
        self.assertCountEqual(observed, expected, 'the two actual vendor methods must report all seven subtests')
        self.assertCountEqual(selected, expected, 'the checked-in inventory must independently enumerate the seven subtests')


class ScientificInventoryRuntimeControls(InventoryFixture):
    def test_title_forms_and_concurrent_nested_labels_keep_distinct_paths(self):
        self.write('a.test.mjs', r"""import {test,describe,it} from 'node:test';
test('newline\nname', () => {});
test('carriage\rreturn', () => {});
test('tab\tname # slash\\', () => {});
test('scope > leaf', () => {});
test('scope', async t => { await t.test('leaf', () => {}); });
test(' # ', () => {});
test('trailing spaces  ', () => {});
test.skip('explicit skip', () => {});
test.todo('explicit todo', () => { throw Error('deliberate todo body'); });
describe('concurrent', {concurrency:true}, () => {
  it('same', async t => { await new Promise(r => setTimeout(r, 25)); await t.test('leaf', () => {}); });
  it('same', async t => { await t.test('leaf', () => {}); });
});
""")
        self.write('b.test.mjs', "import test from 'node:test';\ntest('scope > leaf', () => {});\n")
        inventory, output = self.successful_write()
        paths = [entry['path'] for entry in inventory['javascript'] if entry['file'] == 'tests/a.test.mjs']
        for path in (['newline\nname'], ['carriage\rreturn'], ['tab\tname # slash\\'],
                     ['scope > leaf'], ['scope', 'leaf'], [' # '], ['trailing spaces  ']):
            self.assertIn(path, paths)
        repeated = [entry for entry in inventory['javascript'] if entry['path'] == ['concurrent', 'same', 'leaf']]
        self.assertEqual([entry.get('occurrence', 1) for entry in repeated], [1, 2])
        self.assertIn({'file': 'tests/b.test.mjs', 'path': ['scope > leaf'], 'expect': 'run'}, inventory['javascript'])
        self.assertEqual({entry['path'][0]: entry['expect'] for entry in inventory['javascript']
                          if entry['path'] in (['explicit skip'], ['explicit todo'])},
                         {'explicit skip': 'skip', 'explicit todo': 'todo'})
        members, problems = self.subject_module()['javascript_membership'](self.runtime(output, 'scientific-js'))
        self.assertEqual(problems, [])
        self.assertEqual(len({member['runtimeOccurrenceId'] for member in members}), len(members))
        child, _ = self.verify()
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)

    def test_repeated_python_ids_and_subtest_parameters_keep_occurrences(self):
        self.write('m_test.py', "import unittest\nclass C(unittest.TestCase):\n"
                   "    def test_one(self):\n"
                   "        for _ in range(2):\n"
                   "            with self.subTest(part='same'):\n"
                   "                self.assertEqual(1, 1)\n"
                   "def load_tests(loader, tests, pattern):\n"
                   "    return unittest.TestSuite([C('test_one'), C('test_one')])\n")
        inventory, output = self.successful_write()
        methods = [entry for entry in inventory['python'] if entry.get('observation', 'test') == 'test']
        subtests = [entry for entry in inventory['python'] if entry.get('observation') == 'subtest']
        self.assertEqual([entry.get('occurrence', 1) for entry in methods], [1, 2])
        self.assertEqual([(entry['parentOccurrence'], entry.get('occurrence', 1)) for entry in subtests],
                         [(1, 1), (1, 2), (2, 1), (2, 2)])
        members, problems = self.subject_module()['python_membership'](self.runtime(output, 'scientific-python'))
        self.assertEqual(problems, [])
        self.assertEqual(len(members), 6)
        self.assertEqual(len({member['runtimeOccurrenceId'] for member in members}), 6)
        child, _ = self.verify()
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)

    def test_method_display_does_not_supply_runtime_identity(self):
        self.write('m_test.py', "import unittest\nclass C(unittest.TestCase):\n"
                   "    def __str__(self):\n        return 'custom display > not a Python identity'\n"
                   "    def test_one(self):\n        pass\n")
        inventory, _ = self.successful_write()
        self.assertEqual(inventory['python'], [{'module': 'm_test', 'class': 'C', 'method': 'test_one', 'expect': 'run'}])

    def test_subtest_skip_change_fails_without_relabelling_the_parent(self):
        source = ("import unittest\nclass C(unittest.TestCase):\n"
                  "    def test_one(self):\n"
                  "        with self.subTest(part='one'):\n"
                  "            self.assertEqual(1, 1)\n")
        self.write('m_test.py', source)
        self.successful_write()
        self.write('m_test.py', source.replace('self.assertEqual(1, 1)', "self.skipTest('omission')"))
        child, output = self.verify()
        self.assertEqual(child.returncode, 1, child.stdout + child.stderr)
        self.assertIn('subtest of m_test.C.test_one', child.stdout)
        self.assertIn('expected run, observed skip', child.stdout)
        members, problems = self.subject_module()['python_membership'](self.runtime(output, 'scientific-python'))
        self.assertEqual(problems, [])
        self.assertEqual([member['status'] for member in members], ['run', 'skip'])

    def test_missing_extra_repeated_and_skip_members_fail_independently_of_tree_pin(self):
        self.write('a.test.mjs', JS + "test('beta', () => {});\n")
        original, _ = self.successful_write()
        variants = (
            ('missing', JS, 'missing expected test: tests/a.test.mjs :: ["beta"]'),
            ('extra', JS + "test('beta', () => {});\ntest('gamma', () => {});\n", 'unexpected extra test'),
            ('repeated', JS + "test('beta', () => {});\ntest('alpha', () => {});\n", 'unexpected repeated occurrence'),
            ('skip', JS + "test.skip('beta', () => {});\n", 'expected run, observed skip'),
        )
        for label, source, expected in variants:
            with self.subTest(variant=label):
                self.write('a.test.mjs', source)
                self.inventory.write_text(json.dumps(original), encoding='utf-8')
                _, output = self.verify()
                receipt = json.loads((output / 'results.json').read_text(encoding='utf-8'))
                current = copy.deepcopy(original)
                current['vendorTreeSha256'] = receipt['vendorTreeSha256']
                self.inventory.write_text(json.dumps(current), encoding='utf-8')
                child, _ = self.verify(results=output)
                self.assertEqual(child.returncode, 1, child.stdout + child.stderr)
                self.assertIn(expected, child.stdout)
                self.assertNotIn('inventory vendor tree differs', child.stdout)

    def test_incomplete_and_malformed_reporter_channels_conserve_failed_members(self):
        self.write('a.test.mjs', JS + "test('beta', () => { throw Error('known beta'); });\n")
        _, output = self.successful_write()
        channel = self.runtime(output, 'scientific-js')
        classify = self.subject_module()['javascript_membership']
        for mutation in ('missing-stop', 'missing-start', 'duplicate-outcome', 'malformed-data', 'changed-parent'):
            with self.subTest(mutation=mutation):
                changed = copy.deepcopy(channel)
                records = changed['records']
                outcomes = [record for record in records if record['event'] == 'node.test.outcome']
                if mutation == 'missing-stop':
                    records[:] = [record for record in records if record['event'] != 'node.test.run.stop']
                elif mutation == 'missing-start':
                    first = next(record for record in records if record['event'] == 'node.test.start')
                    records.remove(first)
                elif mutation == 'duplicate-outcome':
                    records.insert(records.index(outcomes[0]) + 1, copy.deepcopy(outcomes[0]))
                elif mutation == 'malformed-data':
                    malformed = copy.deepcopy(outcomes[0])
                    malformed['data'] = ['not', 'an', 'object']
                    records.insert(records.index(outcomes[0]) + 1, malformed)
                else:
                    first = next(record for record in records if record['event'] == 'node.test.start')
                    first['data']['parentId'] = 999
                members, problems = classify(changed)
                self.assertTrue(problems)
                failures = [member for member in members if member['outcome'] == 'fail']
                self.assertEqual([member['identity']['path'] for member in failures], [['beta']])
                self.assertEqual(failures[0]['message'], 'known beta')

    def test_changed_stream_or_producer_bytes_refuse_retained_results(self):
        _, output = self.successful_write()
        channel = self.runtime(output, 'scientific-js')
        helper = next(Path(item['path']) for item in channel['helpers'] if item['path'].endswith('node_test_reporter.cjs'))
        before = helper.read_bytes()
        helper.write_bytes(before + b'\n// stale producer\n')
        child, _ = self.verify(results=output)
        self.assertEqual(child.returncode, 1, child.stdout + child.stderr)
        self.assertIn('producer', child.stdout)
        helper.write_bytes(before)
        event = next(Path(item['path']) for item in channel['sources'] if item['path'].endswith('.jsonl'))
        records = [json.loads(line) for line in event.read_text(encoding='utf-8').splitlines()]
        records[0]['token'] = 'earlier-invocation'
        event.write_text(''.join(json.dumps(record) + '\n' for record in records), encoding='utf-8')
        child, _ = self.verify(results=output)
        self.assertEqual(child.returncode, 1, child.stdout + child.stderr)
        self.assertIn('captured bytes', child.stdout)

    def test_unbound_failed_outcomes_survive_identity_and_lifecycle_damage(self):
        self.write('a.test.mjs', "import {test,describe,it} from 'node:test';\n"
                   "test('alpha', () => {});\n"
                   "describe('parent', () => { it('beta', () => { throw Error('known beta'); }); });\n")
        _, output = self.successful_write()
        channel = self.runtime(output, 'scientific-js')
        classify = self.subject_module()['javascript_membership']
        for mutation in ('missing-failed-start', 'displaced-failure', 'changed-failure-identity',
                         'invalid-failure-nesting', 'damaged-parent-identity', 'changed-then-valid-failure'):
            with self.subTest(mutation=mutation):
                changed = copy.deepcopy(channel)
                damage_failed_node_records(changed['records'], mutation)
                members, problems = classify(changed)
                self.assertTrue(problems)
                unbound = [member for member in members if member.get('unboundFailure')
                           and member.get('name') == 'beta']
                self.assertEqual(len(unbound), 1, 'every retained failure must remain an independent obligation')
                self.assertIsNone(unbound[0]['identity'], 'damaged ancestry cannot supply an invented title path')
                self.assertEqual(unbound[0]['message'], 'known beta')
                self.assertEqual(unbound[0]['outcome'], 'fail')
                self.assertEqual(unbound[0]['status'], 'incomplete')
                bound = [member for member in members if member.get('identity')
                         and member['identity']['path'] == ['parent', 'beta']]
                self.assertEqual(len(bound), 1 if mutation == 'changed-then-valid-failure' else 0)

    def test_writer_requires_deliberate_update_and_preserves_existing_policy(self):
        original, output = self.successful_write()
        child, _ = self.verify(write=True, results=output, reason=None)
        self.assertEqual(child.returncode, 2, child.stdout + child.stderr)
        self.assertIn('vendor tree digest unchanged', child.stdout)
        self.assertEqual(json.loads(self.inventory.read_text(encoding='utf-8')), original)
        original['python'][0].update(skipWhen='symlink-unavailable', skipReason='host-conditioned explicit policy')
        self.inventory.write_text(json.dumps(original), encoding='utf-8')
        child, _ = self.verify(write=True, results=output)
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)
        updated = json.loads(self.inventory.read_text(encoding='utf-8'))
        self.assertEqual(updated['python'], original['python'])
        module = self.subject_module()
        observed = {
            'javascript': module['javascript_membership'](self.runtime(output, 'scientific-js'))[0],
            'python': module['python_membership'](self.runtime(output, 'scientific-python'))[0],
        }
        observed['python'][0]['status'] = 'skip'
        compare = module['compare_inventory']
        self.assertEqual(compare(updated, observed, updated['vendorTreeSha256'], {'symlink-unavailable': True}), [])
        self.assertTrue(any('expected run, observed skip' in problem for problem in
                            compare(updated, observed, updated['vendorTreeSha256'], {'symlink-unavailable': False})))
        self.assertTrue(any('host condition symlink-unavailable unknown' in problem for problem in
                            compare(updated, observed, updated['vendorTreeSha256'], {})))

    def test_inventory_schema_rejects_malformed_and_missing_parent_occurrences(self):
        inventory, _ = self.successful_write()
        validate = self.subject_module()['validate_inventory']
        for changed in (
            {**inventory, 'javascript': True},
            {**inventory, 'javascript': [False]},
            {**inventory, 'javascript': [{'file': 'tests/a.test.mjs', 'path': [False], 'expect': 'run'}]},
            {**inventory, 'python': [{'testId': 'm.C.test_x', 'occurrence': [], 'expect': 'run'}]},
            {**inventory, 'python': [{'testId': 'm.C.test_x (x=1)', 'observation': 'subtest',
                                     'parentTestId': 'm.C.test_x', 'parentOccurrence': 1, 'expect': 'run'}]},
        ):
            with self.subTest(changed=changed):
                self.assertTrue(validate(changed))

    def test_official_plan_and_summary_are_independent_completion_obligations(self):
        _, output = self.successful_write()
        channel = self.runtime(output, 'scientific-js')
        classify = self.subject_module()['javascript_membership']
        for mutation in ('changed-plan', 'changed-summary', 'missing-summary'):
            with self.subTest(mutation=mutation):
                changed = copy.deepcopy(channel)
                records = changed['records']
                if mutation == 'changed-plan':
                    next(record['data'] for record in records if record['event'] == 'node.test.plan'
                         and record['data']['nesting'] == 0)['count'] += 1
                else:
                    summary = next(record for record in records if record['event'] == 'node.test.summary'
                                   and record['data']['file'] is None)
                    if mutation == 'changed-summary':
                        summary['data']['counts']['tests'] += 1
                    else:
                        records.remove(summary)
                members, problems = classify(changed)
                self.assertEqual(len(members), 1)
                self.assertTrue(problems)

    def test_stale_disposable_copy_is_refused_before_any_child_launch(self):
        producer = runpy.run_path(str(PRODUCER))
        original = shutil.copytree

        def stale_copy(source, destination, *arguments, **options):
            result = original(source, destination, *arguments, **options)
            if Path(source) == self.vendor:
                copied = Path(destination) / 'tests/a.test.mjs'
                copied.write_text(copied.read_text(encoding='utf-8') + '// copied different source bytes\n', encoding='utf-8')
            return result

        with patch.object(producer['shutil'], 'copytree', stale_copy):
            receipt = producer['run'](self.root, self.base / 'stale-copy')
        self.assertEqual(receipt['status'], 'INCOMPLETE')
        self.assertFalse(receipt['complete'])
        self.assertEqual(receipt['commands'], [])
        self.assertTrue(receipt['oracleUnchanged'])
        self.assertNotEqual(receipt['oracleCopySha256'], receipt['vendorTreeSha256'])


class ScientificInventoryMutationControls(unittest.TestCase):
    def test_typed_identity_and_membership_mutations_are_behaviorally_killed(self):
        retained = os.environ.get('R0028_INVENTORY_MUTATION_OUTPUT')
        if retained:
            base = Path(retained).resolve()
            base.mkdir(parents=True, exist_ok=False)
        else:
            temporary = tempfile.TemporaryDirectory(prefix='r0028-inventory-mutations-')
            self.addCleanup(temporary.cleanup)
            base = Path(temporary.name)
        tools = base / 'source/tools/cp9'
        tests = base / 'source/tests'
        tools.mkdir(parents=True)
        tests.mkdir()
        test_path = tests / Path(__file__).name
        shutil.copyfile(__file__, test_path)
        for name in ('scientific_inventory.py', 'run_scientific_regressions.py', 'runtime_evidence.py',
                     'python_runtime_evidence.py', 'node_runtime_evidence.cjs', 'node_test_reporter.cjs'):
            shutil.copyfile(ROOT / 'tools/cp9' / name, tools / name)
        inventory_source = (tools / 'scientific_inventory.py').read_text(encoding='utf-8')
        reporter_source = (tools / 'node_test_reporter.cjs').read_text(encoding='utf-8')
        producer_source = (tools / 'run_scientific_regressions.py').read_text(encoding='utf-8')
        witnesses = 'ScientificInventoryRegressionWitnesses.'
        controls = 'ScientificInventoryRuntimeControls.'
        mutations = [
            ('title-wellformed', 'node_test_reporter.cjs',
             "name: typeof data.name === 'string' ? data.name : null,",
             "name: typeof data.name === 'string' ? data.name.toWellFormed() : null,",
             witnesses + 'test_lone_surrogate_title_keeps_exact_runtime_identity'),
            ('defining-file-path', 'scientific_inventory.py',
             "path = [parent['data']['name'] for parent in stack] + [data['name']]",
             "path = [parent['data']['name'] for parent in stack if parent['data']['file'] == data['file']] + [data['name']]",
             witnesses + 'test_title_path_follows_parent_across_defining_files'),
            ('subtest-folded-into-parent', 'scientific_inventory.py',
             "            status = 'run'\n        else:\n            status = 'incomplete'",
             "            status = 'skip'\n        else:\n            status = 'incomplete'",
             witnesses + 'test_skipped_python_subtest_is_distinct_from_its_executed_method'),
            ('repeated-python-id-merged', 'scientific_inventory.py',
             "key = record['stream'], data['occurrenceId']",
             "key = record['stream'], data['testId']",
             controls + 'test_repeated_python_ids_and_subtest_parameters_keep_occurrences'),
            ('successful-subtest-omitted', 'scientific_inventory.py',
             "        if event in ('unittest.run.start', 'unittest.run.stop'):",
             "        if data.get('observation') == 'subtest' and data.get('outcome') == 'success':\n            continue\n"
             "        if event in ('unittest.run.start', 'unittest.run.stop'):",
             controls + 'test_repeated_python_ids_and_subtest_parameters_keep_occurrences'),
            ('missing-member-ignored', 'scientific_inventory.py',
             "            if key not in found:", "            if False:",
             controls + 'test_missing_extra_repeated_and_skip_members_fail_independently_of_tree_pin'),
            ('skip-disposition-ignored', 'scientific_inventory.py',
             "            if member['status'] != want:", "            if False:",
             controls + 'test_missing_extra_repeated_and_skip_members_fail_independently_of_tree_pin'),
            ('reporter-stop-ignored', 'scientific_inventory.py',
             "    if not started or not stopped or stack:", "    if False:",
             controls + 'test_incomplete_and_malformed_reporter_channels_conserve_failed_members'),
            ('root-plan-ignored', 'scientific_inventory.py',
             "    if root_plan != top_level or not observed:", "    if False:",
             controls + 'test_official_plan_and_summary_are_independent_completion_obligations'),
            ('copied-source-binding-ignored', 'run_scientific_regressions.py',
             "        if copied != before:", "        if False:",
             controls + 'test_stale_disposable_copy_is_refused_before_any_child_launch'),
            ('unbound-failure-discarded', 'scientific_inventory.py',
             "    observed.extend(unbound_failures)", "    observed.extend([])",
             controls + 'test_unbound_failed_outcomes_survive_identity_and_lifecycle_damage'),
        ]
        sources = {'scientific_inventory.py': inventory_source, 'node_test_reporter.cjs': reporter_source,
                   'run_scientific_regressions.py': producer_source}
        environment = dict(os.environ, R0028_INVENTORY_UNDER_TEST=str(base / 'source'), PYTHONDONTWRITEBYTECODE='1')
        environment.pop('R0028_INVENTORY_EVIDENCE_OUTPUT', None)
        environment.pop('R0028_INVENTORY_MUTATION_OUTPUT', None)

        def run(label, names):
            result = subprocess.run([sys.executable, '-B', str(test_path), '-v', *names],
                                    cwd=base, env=environment, capture_output=True, text=True,
                                    encoding='utf-8', timeout=90)
            (base / (label + '.log')).write_text(result.stdout + result.stderr, encoding='utf-8')
            return result

        healthy = run('healthy', list(dict.fromkeys(item[-1] for item in mutations)))
        self.assertEqual(healthy.returncode, 0, healthy.stdout + healthy.stderr)
        outcomes = []
        for label, file, before, after, selected in mutations:
            with self.subTest(seed=label):
                original = sources[file]
                self.assertEqual(original.count(before), 1, 'one behavioral mutation anchor: ' + label)
                (tools / file).write_text(original.replace(before, after), encoding='utf-8')
                result = run(label, [selected])
                (tools / file).write_text(original, encoding='utf-8')
                output = result.stdout + result.stderr
                self.assertEqual(result.returncode, 1, output)
                self.assertIn('FAIL:', output)
                self.assertNotIn('ERROR:', output)
                self.assertNotIn('SyntaxError', output)
                self.assertNotIn('ImportError', output)
                self.assertNotIn('ModuleNotFoundError', output)
                outcomes.append({'seed': label, 'test': selected, 'exitCode': result.returncode, 'result': 'KILLED'})
        (base / 'mutations.json').write_text(json.dumps(outcomes, indent=2) + '\n', encoding='utf-8')


class RegisteredScientificInventoryControls(InventoryFixture):
    def register(self, *, missing_method=False, mutation=None):
        self.write('a.test.mjs', JS + "test('beta', () => { throw Error('known beta'); });\n")
        if not missing_method:
            self.write('m_test.py', PY + '    def test_two(self):\n        pass\n')
        tools = self.root / 'tools/cp9'
        tools.mkdir(parents=True, exist_ok=True)
        names = ('scientific_inventory.py', 'run_scientific_regressions.py', 'runtime_evidence.py',
                 'python_runtime_evidence.py', 'node_runtime_evidence.cjs', 'node_test_reporter.cjs')
        for name in names:
            shutil.copyfile(SUBJECT / 'tools/cp9' / name, tools / name)
        tests = self.root / 'tests'
        tests.mkdir(exist_ok=True)
        digests = {path.relative_to(self.vendor).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
                   for path in self.vendor.rglob('*') if path.is_file()}
        vendor_digest = hashlib.sha256(''.join(path + '\0' + digests[path] + '\n'
                                              for path in sorted(digests)).encode('utf-8')).hexdigest()
        inventory = {'schema': 'salah-scientific-inventory/2', 'vendorTree': 'vendor/real-sky',
                     'vendorTreeSha256': vendor_digest,
                     'javascript': [{'file': 'tests/a.test.mjs', 'path': [name], 'expect': 'run'} for name in ('alpha', 'beta')],
                     'python': [{'module': 'm_test', 'class': 'C', 'method': method, 'expect': 'run'}
                                for method in ('test_one', 'test_two')]}
        # The expected test_two remains independently required in the missing
        # variant even though its source digest is deliberately current.
        (tests / 'scientific-inventory.json').write_text(json.dumps(inventory), encoding='utf-8')
        inputs = ['tools/cp9/' + name for name in names] + ['tests/scientific-inventory.json']
        argv = ['{python}', 'tools/cp9/run_scientific_regressions.py', '--output', '{receipt}/scientific']
        if mutation:
            extra = ("(root / 'tests/scientific-inventory.json').write_text((root / 'tests/scientific-inventory.json').read_text() + '\\n')\n"
                     if mutation == 'inventory-bytes' else
                     "import json\nreceipt = json.loads((out / 'results.json').read_text())\n"
                     "channel = receipt['commands'][1]['runtime']\n"
                     "source = Path(channel['eventsDirectory']) / (channel['rootStream'] + '.jsonl')\n"
                     "with source.open('ab') as damaged: damaged.write(b'{\\\"truncated\\\":')\n")
            if mutation in ('missing-failed-start', 'displaced-failure', 'changed-failure-identity'):
                extra = (inspect.getsource(damage_failed_node_records) +
                         "\nimport json\nreceipt = json.loads((out / 'results.json').read_text())\n"
                         "channel = receipt['commands'][1]['runtime']\n"
                         "source = Path(channel['eventsDirectory']) / (channel['rootStream'] + '.jsonl')\n"
                         "records = [json.loads(line) for line in source.read_text().splitlines()]\n"
                         "damage_failed_node_records(records, " + repr(mutation) + ")\n"
                         "source.write_text(''.join(json.dumps(record) + '\\n' for record in records))\n")
            wrapper = tools / 'alter_scientific.py'
            wrapper.write_text("from pathlib import Path\nimport runpy, sys\n"
                               "root = Path(__file__).resolve().parents[2]\nout = Path(sys.argv[1])\n"
                               "producer = runpy.run_path(str(root / 'tools/cp9/run_scientific_regressions.py'))\n"
                               "result = producer['run'](root, out)\n" + extra +
                               "raise SystemExit(0 if result['status'] == 'PASS' else 1)\n", encoding='utf-8')
            inputs.append('tools/cp9/alter_scientific.py')
            argv = ['{python}', 'tools/cp9/alter_scientific.py', '{receipt}/scientific']
        command = {'name': 'vendor-scientific', 'argv': argv, 'inputs': inputs,
                   'protocol': 'scientific', 'resultsDir': '{receipt}/scientific',
                   'scientificInventory': 'tests/scientific-inventory.json', 'covers': []}
        manifest = {'schema': 'salah-regression-population/1', 'nativeTestGlob': [],
                    'commands': [command], 'modules': [], 'exclusions': []}
        (tests / 'regression-population.json').write_text(json.dumps(manifest), encoding='utf-8')
        ledger = {'schema': 'salah-expected-failures/1', 'entries': [{
            'id': 'R28-INVENTORY-BETA', 'status': 'active', 'kind': 'case-fail',
            'command': 'vendor-scientific', 'case': 'scientific-js: beta', 'messagePrefix': 'known beta',
            'firstRed': 'controlled real-child inventory fixture', 'causeClass': 'harness-gap',
            'evidence': 'tests/test_r0028_scientific_inventory.py', 'owner': 'R0028',
            'disposition': 'exact fixture declaration', 'trigger': 'repair beta'}]}
        (tests / 'expected-failures.json').write_text(json.dumps(ledger), encoding='utf-8')
        return manifest

    def run_registered(self):
        output = self.base / 'registered'
        child = subprocess.run([sys.executable, '-B', str(RUNNER), '--root', str(self.root),
                                '--output', str(output), '--select', 'vendor-scientific', '--timeout', '30'],
                               cwd=self.base, env=clean_environment(self.temp), capture_output=True,
                               text=True, encoding='utf-8', timeout=45)
        (self.base / 'registered.stdout').write_text(child.stdout, encoding='utf-8')
        (self.base / 'registered.stderr').write_text(child.stderr, encoding='utf-8')
        self.assertTrue((output / 'results.json').is_file(), child.stdout + child.stderr)
        receipt = json.loads((output / 'results.json').read_text(encoding='utf-8'))
        return child, receipt, receipt['commands'][0]

    def assert_failure_conserved(self, result, row):
        self.assertEqual(result['setupErrors'], [])
        self.assertEqual(result['verdict'], 'FAIL')
        self.assertEqual(row['ledger']['expectedFail'], [])
        self.assertIn('R28-INVENTORY-BETA', row['ledger']['notAdjudicated'])
        self.assertTrue(any(case['name'] == 'scientific-js: beta' and case['state'] == 'fail'
                            for case in row['output']['evidence']['cases']))

    def test_current_complete_inventory_keeps_the_exact_declared_failure_name(self):
        self.register()
        child, result, row = self.run_registered()
        self.assertEqual(child.returncode, 3, child.stdout + child.stderr)
        self.assertEqual(result['setupErrors'], [])
        self.assertEqual(result['verdict'], 'PASS_WITH_DECLARED_FAILURES (1)')
        self.assertEqual(row['ledger']['expectedFail'], [{'case': 'scientific-js: beta', 'id': 'R28-INVENTORY-BETA'}])
        self.assertEqual(row['output']['scientificInventory']['problems'], [])
        self.assertEqual(row['output']['scientificInventory']['observed'], {'javascript': 2, 'python': 2})

    def test_removed_method_with_current_tree_pin_withholds_all_case_credit(self):
        self.register(missing_method=True)
        _, result, row = self.run_registered()
        self.assert_failure_conserved(result, row)
        self.assertIn('python: missing expected test: m_test.C.test_two', row['output']['scientificInventory']['problems'])

    def test_missing_inventory_is_a_setup_error_and_is_not_launched(self):
        manifest = self.register()
        del manifest['commands'][0]['scientificInventory']
        (self.root / 'tests/regression-population.json').write_text(json.dumps(manifest), encoding='utf-8')
        _, result, row = self.run_registered()
        self.assertTrue(result['setupErrors'])
        self.assertEqual(row['execution']['state'], 'not-started')

    def test_changed_inventory_bytes_withhold_credit_and_conserve_beta(self):
        self.register(mutation='inventory-bytes')
        _, result, row = self.run_registered()
        self.assert_failure_conserved(result, row)

    def test_malformed_required_channel_withholds_credit_and_conserves_beta(self):
        self.register(mutation='channel-record')
        _, result, row = self.run_registered()
        self.assert_failure_conserved(result, row)

    def assert_unbound_failure(self, mutation):
        self.register(mutation=mutation)
        _, result, row = self.run_registered()
        self.assert_failure_conserved(result, row)
        beta = next(case for case in row['output']['evidence']['cases'] if case['name'] == 'scientific-js: beta')
        self.assertEqual(beta['kind'], 'unbound-failure')
        self.assertIsNone(beta['identity'])
        self.assertEqual(beta['message'], 'known beta')
        self.assertEqual(row['output']['scientificInventory']['observed']['javascript'], 1)
        self.assertTrue(row['ledger']['unexpectedFail'])

    def test_missing_failed_start_conserves_an_unbound_non_dischargeable_failure(self):
        self.assert_unbound_failure('missing-failed-start')

    def test_displaced_failed_outcome_conserves_an_unbound_non_dischargeable_failure(self):
        self.assert_unbound_failure('displaced-failure')

    def test_changed_failed_identity_conserves_an_unbound_non_dischargeable_failure(self):
        self.assert_unbound_failure('changed-failure-identity')


if __name__ == '__main__':
    unittest.main()
