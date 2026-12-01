"""Scientific producer provenance through real small Node/Python children.

These controls exercise the producer and its public run(root, out) API in a
disposable vendor fixture. They do not qualify the retained scientific product.
"""
from pathlib import Path
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import unittest


PRODUCER = Path(__file__).resolve().parents[1] / 'tools/cp9/run_scientific_regressions.py'
RUNNER = PRODUCER.with_name('run_native_regressions.py')
TOKEN = 'e3af4727-734c-4ebf-8320-55c545936580'


def uuid_hex():
    import uuid
    return uuid.uuid4().hex


class ScientificBindingTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='r0028-science-binding-')
        self.addCleanup(self.temporary.cleanup)
        self.base = Path(self.temporary.name)
        self.root = self.base / 'source'
        vendor = self.root / 'vendor/real-sky'
        (vendor / 'tools').mkdir(parents=True)
        (vendor / 'tests').mkdir()
        (vendor / 'tools/build_cp75_viewer.py').write_text(
            "from pathlib import Path\n"
            "Path('dist/viewer.txt').write_text('viewer-built', encoding='utf-8')\n"
            "print('viewer-built')\n", encoding='utf-8')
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

    def invoke(self, out, *, token=TOKEN, direct=False):
        env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1',
                   TMPDIR=str(self.child_temp), TMP=str(self.child_temp), TEMP=str(self.child_temp))
        env.pop('NATIVE_REGRESSION_INVOCATION', None)
        if token is not None:
            env['NATIVE_REGRESSION_INVOCATION'] = token
        if direct:
            program = ("from pathlib import Path\nimport runpy\n"
                       f"producer = runpy.run_path({str(PRODUCER)!r})\n"
                       f"result = producer['run'](Path({str(self.root)!r}), Path({str(out)!r}))\n"
                       "raise SystemExit(0 if result['status'] == 'PASS' else 1)\n")
            argv = [sys.executable, '-B', '-c', program]
        else:
            argv = [sys.executable, '-B', str(PRODUCER), '--root', str(self.root), '--output', str(out)]
        return subprocess.run(argv, cwd=self.base, env=env, capture_output=True,
                              text=True, encoding='utf-8', timeout=30)

    def read_success(self, out, child):
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)
        result = json.loads((out / 'results.json').read_text(encoding='utf-8'))
        self.assertEqual(result['status'], 'PASS')
        self.assertIs(result['oracleUnchanged'], True)
        self.assertEqual([(row['name'], row['exitCode']) for row in result['commands']],
                         [('viewer-build', 0), ('scientific-js', 0), ('scientific-python', 0)])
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
        (self.root / 'vendor/real-sky/tests/viewer.test.mjs').write_text(
            "import test from 'node:test';\nimport assert from 'node:assert/strict';\n"
            f"test({json.dumps(name)}, () => assert.fail({json.dumps('controlled ' + name)}));\n",
            encoding='utf-8')

    def register_scientific(self, *, results_dir='{receipt}/scientific', copy_log_from=None):
        tools = self.root / 'tools/cp9'
        tools.mkdir(parents=True, exist_ok=True)
        (tools / PRODUCER.name).write_bytes(PRODUCER.read_bytes())
        (self.root / 'tests').mkdir(exist_ok=True)
        inputs = ['tools/cp9/' + PRODUCER.name]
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
        # R0028: the population schema requires an independent inventory for every scientific
        # command. Generate one from a real run of this fixture so that only receipt binding varies.
        inventory = self.root / 'tests/scientific-inventory.json'
        if not inventory.exists():
            env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1', TMPDIR=str(self.child_temp),
                       TMP=str(self.child_temp), TEMP=str(self.child_temp))
            env.pop('NATIVE_REGRESSION_INVOCATION', None)
            writer = subprocess.run([sys.executable, '-B', str(PRODUCER.with_name('scientific_inventory.py')),
                                     '--root', str(self.root), '--inventory', str(inventory), '--run',
                                     '--output', str(self.base / ('inventory-' + uuid_hex())), '--write',
                                     '--reason', 'controlled binding fixture'],
                                    cwd=self.base, env=env, capture_output=True, text=True, encoding='utf-8', timeout=60)
            self.assertEqual(writer.returncode, 0, writer.stdout + writer.stderr)
        inputs.append('tests/scientific-inventory.json')
        manifest = {'schema': 'salah-regression-population/1', 'nativeTestGlob': [],
                    'commands': [{'name': 'vendor-scientific', 'argv': argv, 'inputs': inputs,
                                  'protocol': 'scientific', 'resultsDir': str(results_dir),
                                  'scientificInventory': 'tests/scientific-inventory.json'}],
                    'modules': [], 'exclusions': []}
        ledger = {'schema': 'salah-expected-failures/1', 'entries': [{
            'id': 'R28-CONTROL-BETA', 'status': 'active', 'kind': 'case-fail',
            'command': 'vendor-scientific', 'case': 'scientific-js: beta',
            'messagePrefix': 'controlled beta', 'firstRed': 'controlled real-child fixture',
            'causeClass': 'stale-pin', 'evidence': 'tests/test_r0028_scientific_binding.py',
            'owner': 'R0028', 'disposition': 'controlled declaration', 'trigger': 'repair beta'}]}
        (self.root / 'tests/regression-population.json').write_text(json.dumps(manifest), encoding='utf-8')
        (self.root / 'tests/expected-failures.json').write_text(json.dumps(ledger), encoding='utf-8')

    def invoke_registered(self, out):
        env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1',
                   TMPDIR=str(self.child_temp), TMP=str(self.child_temp), TEMP=str(self.child_temp))
        env.pop('NATIVE_REGRESSION_INVOCATION', None)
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

    def test_registered_prior_science_cannot_credit_a_new_failure(self):
        # Same child exit vector does not make prior beta evidence current gamma evidence.
        self.scientific_failure('beta')
        prior = self.base / 'authentic-prior'
        old_child = self.invoke(prior, token='earlier-scientific-invocation')
        self.assertEqual(old_child.returncode, 1, old_child.stdout + old_child.stderr)
        old = json.loads((prior / 'results.json').read_text(encoding='utf-8'))
        self.assertEqual([row['exitCode'] for row in old['commands']], [0, 1, 0])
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
                self.assertEqual([item['exitCode'] for item in fresh['commands']], [0, 1, 0])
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


if __name__ == '__main__':
    unittest.main()
