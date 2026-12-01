"""R0028 scientific inventory: the tests that ran are compared with the tests that should exist.

Owner decision 2026-12-01 ("Yes, build both"). These controls run the real producer
(tools/cp9/run_scientific_regressions.py), the real verifier (tools/cp9/scientific_inventory.py)
and the real runner against a small disposable vendor fixture. Each seeded membership change
must be named; the healthy fixture must reconcile. They do not qualify the retained vendor tree.
"""
from pathlib import Path
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
PRODUCER = ROOT / 'tools/cp9/run_scientific_regressions.py'
VERIFIER = ROOT / 'tools/cp9/scientific_inventory.py'
RUNNER = ROOT / 'tools/cp9/run_native_regressions.py'
sys.dont_write_bytecode = True
sys.path.insert(0, str(RUNNER.parent))
import run_native_regressions as runner  # noqa: E402

A_TESTS = ("import test from 'node:test';\n"
           "test('alpha', () => {});\n"
           "test('beta', () => {});\n")
B_TESTS = "import test from 'node:test';\ntest('gamma', () => {});\n"
M_TESTS = ("import unittest\n"
           "class C(unittest.TestCase):\n"
           "    def test_one(self):\n        pass\n"
           "    def test_two(self):\n        pass\n")
N_TESTS = "import unittest\nclass D(unittest.TestCase):\n    def test_three(self):\n        pass\n"


def make_fixture(base, name, edit=None):
    root = base / name
    vendor = root / 'vendor/real-sky'
    (vendor / 'tools').mkdir(parents=True)
    (vendor / 'tests').mkdir()
    (vendor / 'tools/build_cp75_viewer.py').write_text("print('viewer-built')\n", encoding='utf-8')
    files = {'a.test.mjs': A_TESTS, 'b.test.mjs': B_TESTS, 'm_test.py': M_TESTS, 'n_test.py': N_TESTS}
    if edit:
        edit(files)
    for file, text in files.items():
        if text is not None:
            (vendor / 'tests' / file).write_text(text, encoding='utf-8')
    return root


def failing_beta(files):
    files['a.test.mjs'] = A_TESTS.replace("test('beta', () => {});",
                                          "test('beta', () => { throw new Error('controlled beta'); });")


def environment(temp):
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1', TMPDIR=str(temp), TMP=str(temp), TEMP=str(temp))
    env.pop('NATIVE_REGRESSION_INVOCATION', None)
    return env


class ScientificInventoryControls(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temporary = tempfile.TemporaryDirectory(prefix='r0028-science-inventory-')
        cls.base = Path(cls.temporary.name)
        cls.child_temp = cls.base / 'child-temp'
        cls.child_temp.mkdir()
        cls.healthy = cls.fixture('healthy')
        cls.inventory = cls.base / 'inventory.json'
        child = cls.verify(cls.healthy, write=True)
        if child.returncode != 0:
            raise AssertionError('healthy inventory write failed: ' + child.stdout + child.stderr)

    @classmethod
    def tearDownClass(cls):
        cls.temporary.cleanup()

    @classmethod
    def fixture(cls, name, edit=None):
        return make_fixture(cls.base, name, edit)

    @classmethod
    def verify(cls, root, *, write=False, reason='controlled fixture inventory'):
        argv = [sys.executable, '-B', str(VERIFIER), '--root', str(root), '--inventory', str(cls.inventory),
                '--run', '--output', str(cls.base / ('receipt-' + root.name + ('-write' if write else '')))]
        if write:
            argv += ['--write', '--reason', reason]
        return subprocess.run(argv, cwd=cls.base, env=environment(cls.child_temp), capture_output=True,
                              text=True, encoding='utf-8', timeout=120)

    def control(self, name, edit):
        child = self.verify(self.fixture(name, edit))
        self.assertEqual(child.returncode, 1, child.stdout + child.stderr)
        failures = [line[5:] for line in child.stdout.splitlines() if line.startswith('FAIL ')]
        # Every copy differs from the inventoried tree; membership must still be named on its own.
        self.assertTrue(any('vendor tree' in line for line in failures), failures)
        return [line for line in failures if 'vendor tree' not in line]

    def test_healthy_fixture_reconciles(self):
        child = self.verify(self.healthy)
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)
        self.assertIn('PASS inventory reconciles with the observed run: javascript 3 python 3', child.stdout)
        inventory = json.loads(self.inventory.read_text(encoding='utf-8'))
        self.assertEqual(inventory['schema'], runner.SCIENTIFIC_INVENTORY_SCHEMA)
        self.assertEqual([entry['path'] for entry in inventory['javascript']], [['alpha'], ['beta'], ['gamma']])
        self.assertEqual({entry['file'] for entry in inventory['javascript']}, {'tests/a.test.mjs', 'tests/b.test.mjs'})

    def test_deleted_test_function_is_missing(self):
        def edit(files):
            files['a.test.mjs'] = A_TESTS.replace("test('beta', () => {});\n", '')
            files['m_test.py'] = M_TESTS.replace('    def test_two(self):\n        pass\n', '')
        self.assertEqual(self.control('deleted', edit),
                         ['javascript: missing expected test: tests/a.test.mjs :: ["beta"]',
                          'python: missing expected test: m_test.C.test_two'])

    def test_renamed_test_is_named_both_ways(self):
        def edit(files):
            files['a.test.mjs'] = A_TESTS.replace("'alpha'", "'alpha renamed'")
            files['m_test.py'] = M_TESTS.replace('test_one', 'test_first')
        self.assertEqual(self.control('renamed', edit), [
            'javascript: missing expected test: tests/a.test.mjs :: ["alpha"]',
            'javascript: unexpected extra test: tests/a.test.mjs :: ["alpha renamed"]',
            'javascript: renamed test? tests/a.test.mjs :: ["alpha"] -> tests/a.test.mjs :: ["alpha renamed"]',
            'python: missing expected test: m_test.C.test_one',
            'python: unexpected extra test: m_test.C.test_first',
            'python: renamed test? m_test.C.test_one -> m_test.C.test_first'])

    def test_added_test_is_unexpected(self):
        def edit(files):
            files['b.test.mjs'] = B_TESTS + "test('delta', () => {});\n"
            files['n_test.py'] = N_TESTS + '    def test_four(self):\n        pass\n'
        self.assertEqual(self.control('added', edit),
                         ['javascript: unexpected extra test: tests/b.test.mjs :: ["delta"]',
                          'python: unexpected extra test: n_test.D.test_four'])

    def test_duplicated_title_is_a_duplicate_identity(self):
        def edit(files):
            files['a.test.mjs'] = A_TESTS + "test('alpha', () => {});\n"
        self.assertEqual(self.control('duplicated', edit),
                         ['javascript: duplicated identity observed 2 times: tests/a.test.mjs :: ["alpha"]'])

    def test_skip_status_change_is_named(self):
        def edit(files):
            files['b.test.mjs'] = B_TESTS.replace("test('gamma', ", "test('gamma', {skip: 'controlled'}, ")
            files['n_test.py'] = N_TESTS.replace('        pass\n', "        self.skipTest('controlled')\n")
        self.assertEqual(self.control('skipped', edit),
                         ['javascript: skip status changed for tests/b.test.mjs :: ["gamma"]: expected run, observed skip',
                          'python: skip status changed for n_test.D.test_three: expected run, observed skip'])

    def test_truncated_discovery_with_consistent_footer_is_missing(self):
        # Fewer files discovered: every child exits 0 and every footer agrees with itself.
        def edit(files):
            files['b.test.mjs'] = None
            files['n_test.py'] = None
        root = self.fixture('truncated', edit)
        child = self.verify(root)
        receipt = json.loads((self.base / 'receipt-truncated/results.json').read_text(encoding='utf-8'))
        self.assertEqual(receipt['status'], 'PASS', 'the truncated run is self-consistent')
        failures = [line[5:] for line in child.stdout.splitlines() if line.startswith('FAIL ') and 'vendor tree' not in line]
        self.assertEqual(child.returncode, 1)
        self.assertEqual(failures, ['javascript: missing expected test: tests/b.test.mjs :: ["gamma"]',
                                    'python: missing expected test: n_test.D.test_three'])

    def test_every_node_title_form_reconciles_structurally(self):
        # Titles the Node TAP reporter escapes (LF, CR, tab, backslash, '#'), padding, and a title
        # containing ' > ' beside a genuinely nested path: each is one distinct structural identity.
        titles = (r"import test from 'node:test';" "\n"
                  r"test('newline\nname', () => {});" "\n"
                  r"test('carriage\rreturn', () => {});" "\n"
                  r"test('tab\tname # slash\\', () => {});" "\n"
                  r"test('scope > leaf', () => {});" "\n"
                  r"test('scope', async t => { await t.test('leaf', () => {}); });" "\n"
                  r"test(' # ', () => {});" "\n"
                  r"test('trailing spaces  ', () => {});" "\n")
        root = self.fixture('title-forms', lambda files: files.update({'b.test.mjs': titles}))
        inventory = self.base / 'title-forms-inventory.json'
        argv = [sys.executable, '-B', str(VERIFIER), '--root', str(root), '--inventory', str(inventory), '--run']
        writer = subprocess.run(argv + ['--output', str(self.base / 'receipt-title-forms-write'), '--write', '--reason', 'title forms'],
                                cwd=self.base, env=environment(self.child_temp), capture_output=True, text=True, encoding='utf-8', timeout=120)
        self.assertEqual(writer.returncode, 0, writer.stdout + writer.stderr)
        paths = [entry['path'] for entry in json.loads(inventory.read_text(encoding='utf-8'))['javascript']
                 if entry['file'] == 'tests/b.test.mjs']
        self.assertEqual(paths, [['newline\nname'], ['carriage\rreturn'], ['tab\tname # slash\\'], ['scope > leaf'],
                                 ['scope', 'leaf'], ['scope'], [' # '], ['trailing spaces  ']])
        verifier = subprocess.run(argv + ['--output', str(self.base / 'receipt-title-forms')], cwd=self.base,
                                  env=environment(self.child_temp), capture_output=True, text=True, encoding='utf-8', timeout=120)
        self.assertEqual(verifier.returncode, 0, verifier.stdout + verifier.stderr)
        self.assertIn('PASS inventory reconciles with the observed run: javascript 10 python 3', verifier.stdout)

    def test_write_refuses_an_unexplained_rewrite_and_prints_the_diff(self):
        before = self.inventory.read_bytes()
        child = subprocess.run([sys.executable, '-B', str(VERIFIER), '--inventory', str(self.inventory),
                                '--results', str(self.base / 'receipt-healthy-write'), '--write'],
                               cwd=self.base, env=environment(self.child_temp), capture_output=True,
                               text=True, encoding='utf-8', timeout=60)
        self.assertEqual(child.returncode, 2, child.stdout + child.stderr)
        self.assertIn('REFUSED vendor tree digest unchanged', child.stdout)
        self.assertEqual(self.inventory.read_bytes(), before)
        added = self.fixture('write-diff', lambda files: files.update({'b.test.mjs': B_TESTS + "test('delta', () => {});\n"}))
        copy = self.base / 'inventory-copy.json'
        shutil.copyfile(self.inventory, copy)
        child = subprocess.run([sys.executable, '-B', str(VERIFIER), '--root', str(added), '--inventory', str(copy),
                                '--run', '--output', str(self.base / 'receipt-write-diff'), '--write'],
                               cwd=self.base, env=environment(self.child_temp), capture_output=True,
                               text=True, encoding='utf-8', timeout=120)
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)
        self.assertIn('+    {"file": "tests/b.test.mjs", "path": ["delta"], "expect": "run"}', child.stdout)


class InventoryComparisonUnits(unittest.TestCase):
    INVENTORY = {'schema': runner.SCIENTIFIC_INVENTORY_SCHEMA, 'vendorTreeSha256': 'v',
                 'javascript': [{'file': 'tests/a.test.mjs', 'path': ['alpha'], 'expect': 'run'}],
                 'python': [{'module': 'm', 'class': 'C', 'method': 'test_link', 'expect': 'run',
                             'skipWhen': 'symlink-unavailable'}]}

    def observed(self, python_status):
        return {'javascript': [{'id': 'tests/a.test.mjs :: ["alpha"]', 'container': 'tests/a.test.mjs', 'status': 'run'}],
                'python': [{'id': 'm.C.test_link', 'container': 'm.C', 'status': python_status}]}

    def test_host_conditional_skip_follows_the_probed_condition(self):
        compare = runner.compare_scientific_inventory
        self.assertEqual(compare(self.INVENTORY, self.observed('skip'), 'v', {'symlink-unavailable': True}), [])
        self.assertEqual(compare(self.INVENTORY, self.observed('run'), 'v', {'symlink-unavailable': False}), [])
        self.assertEqual(compare(self.INVENTORY, self.observed('skip'), 'v', {'symlink-unavailable': False}),
                         ['python: skip status changed for m.C.test_link: expected run, observed skip'])
        self.assertEqual(compare(self.INVENTORY, self.observed('run'), 'v', None),
                         ['python: host condition symlink-unavailable unknown for m.C.test_link'])

    def test_python_subtest_lines_belong_to_their_method(self):
        cases = [{'name': 'test_x (m.C.test_x) (case=1)', 'state': 'fail'},
                 {'name': 'test_x (m.C.test_x) (case=2)', 'state': 'fail'},
                 {'name': 'test_y (m.C.test_y)', 'state': 'pass'},
                 {'name': 'test_y (m.C.test_y)', 'state': 'pass'}]
        observed, problems = runner.scientific_python_membership(cases)
        self.assertEqual([item['id'] for item in observed], ['m.C.test_x', 'm.C.test_y', 'm.C.test_y'])

    def test_identity_records_must_mirror_the_same_tap_run(self):
        records = '{"file":"tests/a.test.mjs","nesting":0,"path":["alpha"],"type":"test","status":"pass","skip":false,"todo":false}\n'
        observed, problems = runner.scientific_js_membership(records, 'TAP version 13\nok 1 - alpha\n1..1\n')
        self.assertEqual((len(observed), problems), (1, []))
        _, problems = runner.scientific_js_membership(records, 'TAP version 13\nok 1 - alpha\nok 2 - beta\n1..2\n')
        self.assertEqual(problems, ['identity records (1) disagree with the TAP records of the same run (2)'])

    def test_population_schema_requires_an_inventory_for_every_scientific_command(self):
        with tempfile.TemporaryDirectory(prefix='r0028-schema-') as temp:
            root = Path(temp)
            (root / 'tests').mkdir()
            command = {'name': 'vendor-scientific', 'argv': ['{python}', 'x.py'], 'inputs': ['x.py'],
                       'protocol': 'scientific', 'resultsDir': '{receipt}/scientific'}
            valid = {'schema': runner.SCIENTIFIC_INVENTORY_SCHEMA, 'vendorTreeSha256': 'a' * 64,
                     'javascript': [{'file': 'tests/a.test.mjs', 'path': ['alpha'], 'expect': 'run'}],
                     'python': [{'module': 'm', 'class': 'C', 'method': 'test_one', 'expect': 'run'}]}
            contents = {'inv.json': valid, 'empty.json': {**valid, 'javascript': [], 'python': []},
                        'scalar.json': {**valid, 'javascript': True},
                        'malformed.json': {**valid, 'python': [{'module': 'm', 'class': 'C'}]}}
            for name, value in contents.items():
                (root / name).write_text(json.dumps(value), encoding='utf-8')
            bound = lambda path: {'scientificInventory': path, 'inputs': ['x.py', path]}
            for variant, expected in (({}, 'requires scientificInventory'),
                                      ({'scientificInventory': 'inv.json'}, 'requires scientificInventory'),
                                      (bound('inv.json'), None), (bound(' '), 'nonblank'),
                                      (bound('missing.json'), 'unreadable'), (bound('empty.json'), 'missing or empty'),
                                      (bound('scalar.json'), 'missing or empty'), (bound('malformed.json'), 'malformed identity')):
                manifest = {'schema': 'salah-regression-population/1', 'nativeTestGlob': [],
                            'commands': [{**command, **variant}], 'modules': [], 'exclusions': []}
                (root / 'tests/regression-population.json').write_text(json.dumps(manifest), encoding='utf-8')
                _, errors = runner.load_population(root)
                with self.subTest(variant=variant):
                    if expected is None:
                        self.assertEqual(errors, [])
                    else:
                        self.assertTrue(any(expected in error for error in errors), errors)
            manifest = {'schema': 'salah-regression-population/1', 'nativeTestGlob': [], 'commands': [],
                        'modules': [], 'exclusions': [], 'protocols': {'r0021-reveal': {'protocol': 'scientific'}}}
            (root / 'tests/regression-population.json').write_text(json.dumps(manifest), encoding='utf-8')
            self.assertTrue(any('protocol override' in error for error in runner.load_population(root)[1]))

    def test_population_binds_the_inventory_as_a_command_input(self):
        manifest = json.loads((ROOT / 'tests/regression-population.json').read_text(encoding='utf-8'))
        entry = next(command for command in manifest['commands'] if command['name'] == 'vendor-scientific')
        self.assertEqual(entry.get('scientificInventory'), 'tests/scientific-inventory.json')
        self.assertIn('tests/scientific-inventory.json', entry['inputs'])
        inventory = json.loads((ROOT / entry['scientificInventory']).read_text(encoding='utf-8'))
        self.assertEqual(inventory['schema'], runner.SCIENTIFIC_INVENTORY_SCHEMA)


class RegisteredInventoryWithholdsCredit(unittest.TestCase):
    """Through the real runner: a membership mismatch is never dischargeable by a declaration."""

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='r0028-science-inventory-runner-')
        self.addCleanup(self.temporary.cleanup)
        self.base = Path(self.temporary.name)
        self.child_temp = self.base / 'child-temp'
        self.child_temp.mkdir()

    def root(self, name, edit):
        root = make_fixture(self.base, name, edit)
        (root / 'tools/cp9').mkdir(parents=True)
        shutil.copyfile(PRODUCER, root / 'tools/cp9' / PRODUCER.name)
        (root / 'tests').mkdir(exist_ok=True)
        return root

    def register(self, root, inventory):
        (root / 'tests/scientific-inventory.json').write_bytes(inventory)
        inputs = ['tools/cp9/' + PRODUCER.name, 'tests/scientific-inventory.json']
        manifest = {'schema': 'salah-regression-population/1', 'nativeTestGlob': [],
                    'commands': [{'name': 'vendor-scientific', 'argv': ['{python}', '-B', inputs[0], '--output', '{receipt}/scientific'],
                                  'inputs': inputs, 'protocol': 'scientific', 'resultsDir': '{receipt}/scientific',
                                  'scientificInventory': 'tests/scientific-inventory.json'}],
                    'modules': [], 'exclusions': []}
        ledger = {'schema': 'salah-expected-failures/1', 'entries': [{
            'id': 'R28-CONTROL-BETA', 'status': 'active', 'kind': 'case-fail', 'command': 'vendor-scientific',
            'case': 'scientific-js: beta', 'messagePrefix': 'controlled beta', 'firstRed': 'controlled fixture',
            'causeClass': 'stale-pin', 'evidence': 'tests/test_r0028_scientific_inventory.py', 'owner': 'R0028',
            'disposition': 'controlled declaration', 'trigger': 'repair beta'}]}
        (root / 'tests/regression-population.json').write_text(json.dumps(manifest), encoding='utf-8')
        (root / 'tests/expected-failures.json').write_text(json.dumps(ledger), encoding='utf-8')

    def invoke(self, root, out):
        child = subprocess.run([sys.executable, '-B', str(RUNNER), '--root', str(root), '--output', str(out),
                                '--select', 'vendor-scientific', '--timeout', '60'],
                               cwd=self.base, env=environment(self.child_temp), capture_output=True,
                               text=True, encoding='utf-8', timeout=120)
        result = json.loads((out / 'results.json').read_text(encoding='utf-8'))
        self.assertEqual(result['setupErrors'], [], child.stdout + child.stderr)
        return child, result, result['commands'][0]

    def test_registered_scientific_command_without_inventory_is_never_launched(self):
        root = self.root('uninventoried', None)
        self.register(root, b'{}')
        manifest = json.loads((root / 'tests/regression-population.json').read_text(encoding='utf-8'))
        command = manifest['commands'][0]
        del command['scientificInventory']
        command['inputs'].remove('tests/scientific-inventory.json')
        (root / 'tests/regression-population.json').write_text(json.dumps(manifest), encoding='utf-8')
        out = self.base / 'run-uninventoried'
        subprocess.run([sys.executable, '-B', str(RUNNER), '--root', str(root), '--output', str(out),
                        '--select', 'vendor-scientific', '--timeout', '60'], cwd=self.base,
                       env=environment(self.child_temp), capture_output=True, text=True, encoding='utf-8', timeout=120)
        result = json.loads((out / 'results.json').read_text(encoding='utf-8'))
        self.assertTrue(any('requires scientificInventory' in error for error in result['setupErrors']))
        self.assertEqual(result['commands'][0]['execution']['state'], 'not-started')
        self.assertIn('not launched', result['commands'][0]['reason'])
        self.assertNotEqual(result['verdict'], 'PASS')

    def test_scientific_command_with_any_setup_error_is_never_launched(self):
        # Review 2, finding 4: a non-JSON listed inventory, an unlisted inventory and a scientific
        # protocol override each report a setup error and must not launch (and must not raise).
        for label in ('non-json', 'unlisted', 'override'):
            with self.subTest(label=label):
                root = self.root('setup-' + label, None)
                self.register(root, b'not json' if label == 'non-json' else b'{}')
                manifest = json.loads((root / 'tests/regression-population.json').read_text(encoding='utf-8'))
                select = 'vendor-scientific'
                if label == 'unlisted':
                    manifest['commands'][0]['inputs'].remove('tests/scientific-inventory.json')
                if label == 'override':
                    manifest['protocols'] = {'r0021-reveal': {'protocol': 'scientific'}}
                    select = 'r0021-reveal'
                (root / 'tests/regression-population.json').write_text(json.dumps(manifest), encoding='utf-8')
                out = self.base / ('run-setup-' + label)
                child = subprocess.run([sys.executable, '-B', str(RUNNER), '--root', str(root), '--output', str(out),
                                        '--select', select, '--timeout', '60'], cwd=self.base,
                                       env=environment(self.child_temp), capture_output=True, text=True, encoding='utf-8', timeout=120)
                self.assertNotIn('Traceback', child.stderr)
                result = json.loads((out / 'results.json').read_text(encoding='utf-8'))
                self.assertTrue(result['setupErrors'])
                self.assertEqual(result['commands'][0]['execution']['state'], 'not-started')
                self.assertNotEqual(result['verdict'], 'PASS')

    def test_declared_failure_is_credited_only_when_membership_reconciles(self):
        healthy = self.root('declared', failing_beta)
        writer = subprocess.run([sys.executable, '-B', str(VERIFIER), '--root', str(healthy), '--inventory',
                                 str(self.base / 'inventory.json'), '--run', '--output', str(self.base / 'write'),
                                 '--write', '--reason', 'controlled fixture inventory'],
                                cwd=self.base, env=environment(self.child_temp), capture_output=True,
                                text=True, encoding='utf-8', timeout=120)
        self.assertEqual(writer.returncode, 0, writer.stdout + writer.stderr)
        inventory = (self.base / 'inventory.json').read_bytes()
        self.register(healthy, inventory)
        child, result, row = self.invoke(healthy, self.base / 'run-healthy')
        self.assertEqual(result['verdict'], 'PASS_WITH_DECLARED_FAILURES (1)', child.stdout + child.stderr)
        self.assertEqual(row['output']['scientificInventory']['problems'], [])
        self.assertEqual(row['output']['scientificInventory']['observed'], {'javascript': 3, 'python': 3})

        def truncate(files):
            failing_beta(files)
            files['n_test.py'] = None
        truncated = self.root('truncated', truncate)
        self.register(truncated, inventory)
        child, result, row = self.invoke(truncated, self.base / 'run-truncated')
        self.assertEqual(row['status'], 'FAIL', child.stdout + child.stderr)
        self.assertEqual(result['ledger']['declared'], [])
        self.assertEqual(row['ledger']['expectedFail'], [])
        self.assertIn('R28-CONTROL-BETA', row['ledger']['notAdjudicated'])
        problems = row['output']['scientificInventory']['problems']
        self.assertIn('python: missing expected test: n_test.D.test_three', problems)
        codes = {issue['code'] for issue in row['output']['evidence']['issues']}
        self.assertIn('scientific-inventory-mismatch', codes)


if __name__ == '__main__':
    unittest.main()
