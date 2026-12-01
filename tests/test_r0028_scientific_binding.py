"""Scientific producer provenance through real small Node/Python children.

These controls exercise the producer and its public run(root, out) API in a
disposable vendor fixture. They do not qualify the retained scientific product.
"""
from pathlib import Path
import hashlib
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unittest


PRODUCER = Path(__file__).resolve().parents[1] / 'tools/cp9/run_scientific_regressions.py'
RUNNER = PRODUCER.with_name('run_native_regressions.py')
TOKEN = 'e3af4727-734c-4ebf-8320-55c545936580'


def execution_diagnostics(receipt):
    fields = ('name', 'execution', 'workingDirectory', 'launchedCommand', 'launchErrorDetails')
    return [{field: row.get(field) for field in fields} for row in receipt['commands']]


class ScientificBindingTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='r0028-science-binding-')
        self.addCleanup(self.temporary.cleanup)
        self.base = Path(self.temporary.name)
        self.root = self.base / 'source'
        self.javascript_name = 'built viewer is available'
        vendor = self.root / 'vendor/real-sky'
        (vendor / 'tools').mkdir(parents=True)
        (vendor / 'tests').mkdir()
        (vendor / 'tools/build_cp75_viewer.py').write_text(
            "from pathlib import Path\n"
            "Path('dist/viewer.txt').write_text('viewer-built', encoding='utf-8')\n"
            "print('viewer-built')\n"
            "print('viewer-cwd=' + str(Path.cwd().resolve()))\n", encoding='utf-8')
        (vendor / 'tests/viewer.test.mjs').write_text(
            "import test from 'node:test';\n"
            "import assert from 'node:assert/strict';\n"
            "import {readFileSync} from 'node:fs';\n"
            "test('built viewer is available', () => {\n"
            "  assert.equal(readFileSync(new URL('../dist/viewer.txt', import.meta.url), 'utf8'), 'viewer-built');\n"
            "});\n", encoding='utf-8')
        (vendor / 'tests/viewer_test.py').write_text(
            "from pathlib import Path\n"
            "import unittest\n"
            "class ViewerTests(unittest.TestCase):\n"
            "    def test_built_viewer_is_available(self):\n"
            "        self.assertEqual(Path('dist/viewer.txt').read_text(encoding='utf-8'), 'viewer-built')\n",
            encoding='utf-8')
        self.child_temp = self.base / 'child-temp'
        self.child_temp.mkdir()

    def invoke(self, out, *, token=TOKEN, direct=False, child_executable=None):
        env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1',
                   TMPDIR=str(self.child_temp), TMP=str(self.child_temp), TEMP=str(self.child_temp))
        env.pop('NATIVE_REGRESSION_INVOCATION', None)
        if token is not None:
            env['NATIVE_REGRESSION_INVOCATION'] = token
        if direct or child_executable is not None:
            program = ("from pathlib import Path\nimport runpy, sys\n"
                       f"producer = runpy.run_path({str(PRODUCER)!r})\n"
                       + (f"sys.executable = {str(child_executable)!r}\n" if child_executable else '') +
                       f"result = producer['run'](Path({str(self.root)!r}), Path({str(out)!r}))\n"
                       "raise SystemExit(0 if result['status'] == 'PASS' else 1)\n")
            argv = [sys.executable, '-B', '-c', program]
        else:
            argv = [sys.executable, '-B', str(PRODUCER), '--root', str(self.root), '--output', str(out)]
        return subprocess.run(argv, cwd=self.base, env=env, capture_output=True,
                              text=True, encoding='utf-8', timeout=30)

    def read_success(self, out, child):
        self.assertTrue((out / 'results.json').is_file(), child.stdout + child.stderr)
        result = json.loads((out / 'results.json').read_text(encoding='utf-8'))
        self.assertEqual(child.returncode, 0,
                         (child.stdout + child.stderr, execution_diagnostics(result)))
        self.assertEqual(result['status'], 'PASS')
        self.assertIs(result['oracleUnchanged'], True)
        self.assertEqual([(row['name'], row['exitCode']) for row in result['commands']],
                         [('viewer-build', 0), ('scientific-js', 0), ('scientific-python', 0)],
                         execution_diagnostics(result))
        self.assertEqual(child.stdout.splitlines(),
                         ['viewer-build 0', 'scientific-js 0', 'scientific-python 0'])
        self.assertEqual(list(self.child_temp.iterdir()), [], 'producer must clean its disposable copy')
        return result

    def test_receipt_binds_invocation_and_canonical_output_directory(self):
        # Missing/wrong parent token or a noncanonical path lets an old receipt be mistaken for this run.
        (self.base / 'alias-parent').mkdir()
        out = self.base / 'alias-parent' / '..' / 'receipt'
        result = self.read_success(out, self.invoke(out))
        self.assertEqual(result.get('invocation'), TOKEN)
        self.assertEqual(result.get('outputDirectory'), str((self.base / 'receipt').resolve()))
        actual_cwd = next(line.removeprefix('viewer-cwd=')
                          for line in (out / 'viewer-build.log').read_text(encoding='utf-8').splitlines()
                          if line.startswith('viewer-cwd='))
        self.assertEqual([row.get('workingDirectory') for row in result['commands']], [actual_cwd] * 3)

    def test_launch_failure_receipt_identifies_working_directory_and_os_error(self):
        # A real failed process launch must diagnose its boundary without
        # inventing an exit or attempting the later scientific children.
        out = self.base / 'launch-failure'
        missing = self.base / 'absent-python.exe'
        child = self.invoke(out, child_executable=missing)
        self.assertEqual(child.returncode, 1, child.stdout + child.stderr)
        result = json.loads((out / 'results.json').read_text(encoding='utf-8'))
        self.assertEqual(result['status'], 'INCOMPLETE', result)
        self.assertFalse(result['complete'], result)
        self.assertEqual(len(result['commands']), 1, result)
        row = result['commands'][0]
        self.assertEqual(row['execution'], {'state': 'launch-failed', 'returnCode': None}, row)
        self.assertIsNone(row['exitCode'], row)
        self.assertEqual(Path(row.get('workingDirectory', '')).parent.parent, self.child_temp.resolve(), row)
        details = row.get('launchErrorDetails', {})
        self.assertEqual(details.get('type'), 'FileNotFoundError', row)
        self.assertEqual(details.get('errno'), 2, row)
        self.assertEqual(details.get('winerror'), 2 if os.name == 'nt' else None, row)
        self.assertEqual(details.get('message'), row['launchError'], row)
        self.assertIn(row['launchError'], (out / 'viewer-build.log').read_text(encoding='utf-8'))
        self.assertEqual(list(self.child_temp.iterdir()), [], 'producer must clean its disposable copy')

    def test_receipt_hashes_every_closed_child_log(self):
        # An omitted digest or a digest of pre-flush bytes cannot bind the consumer's retained log.
        out = self.base / 'receipt'
        result = self.read_success(out, self.invoke(out))
        for row in result['commands']:
            with self.subTest(child=row['name']):
                data = (out / (row['name'] + '.log')).read_bytes()
                self.assertTrue(data)
                self.assertEqual(row.get('logSha256'), hashlib.sha256(data).hexdigest())

    def test_existing_receipt_directory_is_refused_without_overwrite(self):
        # Reusing an output directory must not turn stale bytes into a current-looking receipt.
        out = self.base / 'receipt'
        out.mkdir()
        retained = {'results.json': b'{"invocation":"earlier-run"}\n',
                    'scientific-js.log': b'earlier retained output\n'}
        for name, data in retained.items():
            (out / name).write_bytes(data)
        child = self.invoke(out)
        self.assertNotEqual(child.returncode, 0, child.stdout + child.stderr)
        self.assertEqual({p.name: p.read_bytes() for p in out.iterdir()}, retained)
        self.assertEqual(child.stdout, '', 'no scientific child should start for a reused output directory')

    def test_standalone_run_api_does_not_invent_parent_provenance(self):
        # Standalone use remains available, but cannot fabricate a qualification invocation token.
        out = self.base / 'standalone'
        result = self.read_success(out, self.invoke(out, token=None, direct=True))
        self.assertIn('invocation', result)
        self.assertIsNone(result['invocation'])
        self.assertEqual(result.get('outputDirectory'), str(out.resolve()))

    def scientific_failure(self, name):
        self.javascript_name = name
        (self.root / 'vendor/real-sky/tests/viewer.test.mjs').write_text(
            "import test from 'node:test';\nimport assert from 'node:assert/strict';\n"
            f"test({json.dumps(name)}, () => assert.fail({json.dumps('controlled ' + name)}));\n",
            encoding='utf-8')

    def register_scientific(self, *, results_dir='{receipt}/scientific', copy_log_from=None):
        tools = self.root / 'tools/cp9'
        tools.mkdir(parents=True, exist_ok=True)
        (tools / PRODUCER.name).write_bytes(PRODUCER.read_bytes())
        helpers = ('runtime_evidence.py', 'python_runtime_evidence.py', 'node_runtime_evidence.cjs',
                   'node_test_reporter.cjs', 'scientific_inventory.py')
        for helper in helpers:
            (tools / helper).write_bytes(PRODUCER.with_name(helper).read_bytes())
        (self.root / 'tests').mkdir(exist_ok=True)
        inputs = ['tools/cp9/' + PRODUCER.name, *['tools/cp9/' + helper for helper in helpers],
                  'tests/scientific-inventory.json']
        argv = ['{python}', '-B', inputs[0], '--output', '{receipt}/scientific']
        if copy_log_from is not None:
            # A real producer runs first. Then a plausible stale-log copy replaces
            # only its child log, preserving its fresh receipt and process facts.
            wrapper = tools / 'copy_scientific_log.py'
            wrapper.write_text(
                "from pathlib import Path\nimport runpy, shutil, sys\n"
                "root = Path(__file__).resolve().parents[2]\n"
                "producer = runpy.run_path(str(root / 'tools/cp9/run_scientific_regressions.py'))\n"
                "out = Path(sys.argv[1])\n"
                "result = producer['run'](root, out)\n"
                "shutil.copyfile(out / 'scientific-js.log', out / 'scientific-js.before-copy.log')\n"
                f"shutil.copyfile({str(copy_log_from)!r}, out / 'scientific-js.log')\n"
                "raise SystemExit(0 if result['status'] == 'PASS' else 1)\n", encoding='utf-8')
            inputs.append('tools/cp9/' + wrapper.name)
            argv = ['{python}', '-B', inputs[-1], '{receipt}/scientific']
        manifest = {'schema': 'salah-regression-population/1', 'nativeTestGlob': [],
                    'commands': [{'name': 'vendor-scientific', 'argv': argv, 'inputs': inputs,
                                  'protocol': 'scientific', 'resultsDir': str(results_dir),
                                  'scientificInventory': 'tests/scientific-inventory.json'}],
                    'modules': [], 'exclusions': []}
        vendor = self.root / 'vendor/real-sky'
        files = {path.relative_to(vendor).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
                 for path in vendor.rglob('*') if path.is_file()}
        vendor_digest = hashlib.sha256(''.join(path + '\0' + files[path] + '\n'
                                              for path in sorted(files)).encode('utf-8')).hexdigest()
        inventory = {'schema': 'salah-scientific-inventory/2', 'vendorTree': 'vendor/real-sky',
                     'vendorTreeSha256': vendor_digest,
                     'javascript': [{'file': 'tests/viewer.test.mjs', 'path': [self.javascript_name], 'expect': 'run'}],
                     'python': [{'module': 'viewer_test', 'class': 'ViewerTests',
                                 'method': 'test_built_viewer_is_available', 'expect': 'run'}]}
        (self.root / 'tests/scientific-inventory.json').write_text(json.dumps(inventory), encoding='utf-8')
        ledger = {'schema': 'salah-expected-failures/1', 'entries': [{
            'id': 'R28-CONTROL-BETA', 'status': 'active', 'kind': 'case-fail',
            'command': 'vendor-scientific', 'case': 'scientific-js: beta',
            'messagePrefix': 'controlled beta', 'firstRed': 'controlled real-child fixture',
            'causeClass': 'stale-pin', 'evidence': 'tests/test_r0028_scientific_binding.py',
            'owner': 'R0028', 'disposition': 'controlled declaration', 'trigger': 'repair beta'}]}
        (self.root / 'tests/regression-population.json').write_text(json.dumps(manifest), encoding='utf-8')
        (self.root / 'tests/expected-failures.json').write_text(json.dumps(ledger), encoding='utf-8')

    def invoke_registered(self, out, *, temporary_environment=None):
        env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1',
                   TMPDIR=str(self.child_temp), TMP=str(self.child_temp), TEMP=str(self.child_temp))
        env.pop('NATIVE_REGRESSION_INVOCATION', None)
        if temporary_environment is not None:
            env.update(temporary_environment)
        child = subprocess.run(
            [sys.executable, '-B', str(RUNNER), '--root', str(self.root), '--output', str(out),
             '--select', 'vendor-scientific', '--timeout', '30'],
            cwd=self.base, env=env, capture_output=True, text=True, encoding='utf-8', timeout=45)
        self.assertTrue((out / 'results.json').is_file(), child.stdout + child.stderr)
        result = json.loads((out / 'results.json').read_text(encoding='utf-8'))
        self.assertEqual(result['setupErrors'], [], child.stdout + child.stderr)
        self.assertIs(result['sourceUnchanged'], True)
        self.assertEqual(len(result['commands']), 1)
        return child, result, result['commands'][0]

    def test_registered_fresh_science_earns_only_its_exact_declaration(self):
        # A binding guard must admit real fresh evidence, not make all scientific runs red.
        self.scientific_failure('beta')
        self.register_scientific()
        out = self.base / 'registered-fresh'
        child, result, row = self.invoke_registered(out)
        self.assertEqual(child.returncode, 3, child.stdout + child.stderr)
        self.assertEqual(result['verdict'], 'PASS_WITH_DECLARED_FAILURES (1)')
        self.assertEqual(row['ledger']['expectedFail'],
                         [{'case': 'scientific-js: beta', 'id': 'R28-CONTROL-BETA'}])
        self.assertEqual(row['ledger']['unexpectedFail'], [])
        self.assertEqual(row['execution'], {'state': 'exited', 'returnCode': 1})
        science = json.loads((out / 'scientific/results.json').read_text(encoding='utf-8'))
        self.assertIsInstance(science.get('invocation'), str)
        self.assertTrue(science['invocation'])
        self.assertEqual(science['outputDirectory'], str((out / 'scientific').resolve()))

    def test_nested_scientific_receipt_uses_the_original_temporary_root(self):
        # A long retained-receipt path must not become the scientific cwd.
        # This launches the actual children on every host, including Windows;
        # it neither mocks CreateProcess nor requires a symlink capability.
        self.scientific_failure('beta')
        self.register_scientific()
        spec = importlib.util.spec_from_file_location('r0028_temp_root_owner', RUNNER)
        owner = importlib.util.module_from_spec(spec)
        exec(compile(RUNNER.read_bytes(), str(RUNNER), 'exec'), owner.__dict__)
        environment = owner.command_env(self.base / 'outer', 'outer', {}, 'unittest')
        temporary_root = Path(environment['SALAH_REGRESSION_TEMP_ROOT'])
        out = temporary_root / ('nested-' + 'x' * 70) / ('retained-' + 'y' * 70) / 'receipt'
        child, result, _ = self.invoke_registered(out, temporary_environment=environment)
        science = json.loads((out / 'scientific/results.json').read_text(encoding='utf-8'))
        self.assertEqual(child.returncode, 3,
                         (child.stdout + child.stderr, execution_diagnostics(science)))
        self.assertEqual(result['verdict'], 'PASS_WITH_DECLARED_FAILURES (1)')
        self.assertEqual([row['exitCode'] for row in science['commands']], [0, 1, 0],
                         execution_diagnostics(science))
        observed_cwd = next(line.removeprefix('viewer-cwd=')
                            for line in (out / 'scientific/viewer-build.log').read_text(encoding='utf-8').splitlines()
                            if line.startswith('viewer-cwd='))
        for row in science['commands']:
            diagnostic = (row['name'], row['workingDirectory'])
            self.assertEqual(row['workingDirectory'], observed_cwd, diagnostic)
            working_directory = Path(row['workingDirectory'])
            self.assertTrue(working_directory.is_relative_to(temporary_root.resolve()), diagnostic)
            self.assertFalse(working_directory.is_relative_to(out.resolve()), diagnostic)

    def test_registered_prior_science_cannot_credit_a_new_failure(self):
        # Same child exit vector does not make prior beta evidence current gamma evidence.
        self.scientific_failure('beta')
        prior = self.base / 'authentic-prior'
        old_child = self.invoke(prior, token='earlier-scientific-invocation')
        self.assertEqual(old_child.returncode, 1, old_child.stdout + old_child.stderr)
        old = json.loads((prior / 'results.json').read_text(encoding='utf-8'))
        self.assertEqual([row['exitCode'] for row in old['commands']], [0, 1, 0], execution_diagnostics(old))
        self.assertIn('not ok 1 - beta', (prior / 'scientific-js.log').read_text(encoding='utf-8'))
        self.scientific_failure('gamma')
        for mode in ('stale-results-dir', 'replaced-child-log'):
            with self.subTest(mode=mode):
                if mode == 'stale-results-dir':
                    self.register_scientific(results_dir=prior)
                else:
                    self.register_scientific(copy_log_from=prior / 'scientific-js.log')
                out = self.base / mode
                child, result, row = self.invoke_registered(out)
                fresh = json.loads((out / 'scientific/results.json').read_text(encoding='utf-8'))
                self.assertEqual([item['exitCode'] for item in fresh['commands']], [0, 1, 0],
                                 execution_diagnostics(fresh))
                gamma_log = 'scientific-js.before-copy.log' if mode == 'replaced-child-log' else 'scientific-js.log'
                self.assertIn('not ok 1 - gamma', (out / 'scientific' / gamma_log).read_text(encoding='utf-8'))
                if mode == 'replaced-child-log':
                    actual = hashlib.sha256((out / 'scientific/scientific-js.log').read_bytes()).hexdigest()
                    self.assertNotEqual(fresh['commands'][1]['logSha256'], actual)
                self.assertEqual(child.returncode, 1, child.stdout + child.stderr)
                self.assertEqual(result['verdict'], 'FAIL')
                self.assertEqual(row['status'], 'FAIL')
                self.assertEqual(row['exitCode'], 1)
                self.assertEqual(result['ledger']['declared'], [])
                self.assertEqual(row['ledger']['expectedFail'], [])
                self.assertIn('R28-CONTROL-BETA', row['ledger']['notAdjudicated'])


def load_tests(loader, tests, pattern):
    # Keep the established canonical command while extending its independent
    # real-child controls. The population manifest registers this module as an
    # imported instrument and binds its producer/helper dependencies explicitly.
    path = Path(__file__).with_name('test_r0028_scientific_inventory.py')
    spec = importlib.util.spec_from_file_location('r0028_scientific_inventory_controls', path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    exec(compile(path.read_bytes(), str(path), 'exec'), module.__dict__)
    tests.addTests(loader.loadTestsFromModule(module))
    return tests


if __name__ == '__main__':
    unittest.main()
