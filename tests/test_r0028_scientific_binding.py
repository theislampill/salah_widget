"""Scientific producer provenance through real small Node/Python children.

These controls exercise the producer and its public run(root, out) API in a
disposable vendor fixture. They do not qualify the retained scientific product.
Set R0028_SCIENTIFIC_EVIDENCE_DIR to retain named fixture receipts after the run.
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
from unittest.mock import patch


PRODUCER = Path(__file__).resolve().parents[1] / 'tools/cp9/run_scientific_regressions.py'
RUNNER = PRODUCER.with_name('run_native_regressions.py')
TOKEN = 'e3af4727-734c-4ebf-8320-55c545936580'


def execution_diagnostics(receipt):
    fields = ('name', 'execution', 'workingDirectory', 'launchedCommand', 'launchErrorDetails',
              'launchPreparation')
    return [{field: row.get(field) for field in fields} for row in receipt['commands']]


class ScientificBindingTests(unittest.TestCase):
    def setUp(self):
        retained = os.environ.get('R0028_SCIENTIFIC_EVIDENCE_DIR')
        if retained:
            Path(retained).mkdir(parents=True, exist_ok=True)
            self.base = Path(tempfile.mkdtemp(prefix='case-', dir=retained))
            # Retain receipts in the archive, while children inherit the runner's
            # managed temporary root through the actual per-command temp directory.
            self.child_temp = Path(tempfile.mkdtemp(prefix='sc-'))
            owner = self.runtime_owner()
            identity = owner._temporary_identity(self.child_temp, directory=True)
            self.addCleanup(self.retire_child_temp, owner, self.child_temp, identity)
            (self.base / 'test-name.json').write_text(
                json.dumps({'testId': self.id()}, indent=2) + '\n', encoding='utf-8')
        else:
            self.temporary = tempfile.TemporaryDirectory(prefix='r0028-science-binding-')
            self.addCleanup(self.temporary.cleanup)
            self.base = Path(self.temporary.name)
            self.child_temp = self.base / 'child-temp'
            self.child_temp.mkdir()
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

    @staticmethod
    def retire_child_temp(owner, path, identity):
        if owner._temporary_identity(path, directory=True) != identity:
            raise ValueError('scientific fixture scratch identity changed')
        owner._remove_empty_directory(path, identity)

    def invoke(self, out, *, token=TOKEN, direct=False, child_executable=None,
               reservation_environment=None, before_run=''):
        env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1',
                   TMPDIR=str(self.child_temp), TMP=str(self.child_temp), TEMP=str(self.child_temp))
        env.pop('NATIVE_REGRESSION_INVOCATION', None)
        for key in ('SALAH_SCIENTIFIC_RESULTS_DIR', 'SALAH_SCIENTIFIC_RESULTS_TOKEN'):
            env.pop(key, None)
        if token is not None:
            env['NATIVE_REGRESSION_INVOCATION'] = token
        if reservation_environment is not None:
            env.update(reservation_environment)
        if direct or child_executable is not None or before_run:
            program = ("from pathlib import Path\nimport runpy, sys\n"
                       f"producer = runpy.run_path({str(PRODUCER)!r})\n"
                       + (f"sys.executable = {str(child_executable)!r}\n" if child_executable else '') +
                       before_run +
                       f"result = producer['run'](Path({str(self.root)!r}), Path({str(out)!r}))\n"
                       "raise SystemExit(0 if result['status'] == 'PASS' else 1)\n")
            argv = [sys.executable, '-B', '-c', program]
        else:
            argv = [sys.executable, '-B', str(PRODUCER), '--root', str(self.root), '--output', str(out)]
        return subprocess.run(argv, cwd=self.base, env=env, capture_output=True,
                              text=True, encoding='utf-8', timeout=30)

    def runtime_owner(self):
        path = PRODUCER.with_name('runtime_evidence.py')
        spec = importlib.util.spec_from_file_location('r0028_scientific_reservation_owner', path)
        owner = importlib.util.module_from_spec(spec)
        exec(compile(path.read_bytes(), str(path), 'exec'), owner.__dict__)
        return owner

    def reserve(self, out, *, token=TOKEN):
        environment = {'NATIVE_REGRESSION_INVOCATION': token}
        self.runtime_owner().reserve_scientific_output(out, environment)
        return environment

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

    def test_parent_reserved_output_exists_before_producer_start(self):
        out = self.base / 'reserved'
        environment = self.reserve(out)
        self.assertTrue(out.is_dir())
        reservation_files = {path.name for path in out.iterdir()}
        self.assertEqual(len(reservation_files), 1)
        observed = self.base / 'before-producer.json'
        before = ("import json\n"
                  f"Path({str(observed)!r}).write_text(json.dumps({{'exists': Path({str(out)!r}).is_dir(), "
                  f"'members': sorted(path.name for path in Path({str(out)!r}).iterdir())}}))\n")
        result = self.read_success(out, self.invoke(out, reservation_environment=environment,
                                                   before_run=before))
        self.assertEqual(json.loads(observed.read_text()),
                         {'exists': True, 'members': sorted(reservation_files)})
        self.assertEqual(result['invocation'], TOKEN)
        self.assertTrue(all(not (out / name).exists() for name in reservation_files),
                        'the reservation is consumed, not a reusable output-directory waiver')
        for row in result['commands']:
            preparation = row.get('launchPreparation')
            self.assertIsInstance(preparation, dict, execution_diagnostics(result))
            self.assertEqual(preparation['status'], 'verified', preparation)
            self.assertTrue(preparation['childAttempted'], preparation)
            self.assertEqual(preparation['errors'], [], preparation)
            paths = {item['role']: item for item in preparation['paths']}
            self.assertEqual(paths['workingDirectory']['path'], row['workingDirectory'])
            self.assertEqual(paths['scientificResultsDirectory']['path'], str(out.resolve()))
            self.assertTrue(all(item['existsAtLaunch'] for item in paths.values()), preparation)

    def test_reserved_output_refuses_mismatched_or_contaminated_reservation(self):
        for mode in ('token', 'invocation', 'path', 'extra-content'):
            with self.subTest(mode=mode):
                out = self.base / mode
                environment = self.reserve(out)
                if mode == 'token':
                    environment['SALAH_SCIENTIFIC_RESULTS_TOKEN'] = 'wrong-current-reservation'
                elif mode == 'invocation':
                    environment['NATIVE_REGRESSION_INVOCATION'] = 'different-parent-invocation'
                elif mode == 'path':
                    environment['SALAH_SCIENTIFIC_RESULTS_DIR'] = str(self.base / 'different-output')
                else:
                    (out / 'stale.log').write_bytes(b'earlier retained evidence\n')
                before = {path.name: path.read_bytes() for path in out.iterdir()}
                child = self.invoke(out, reservation_environment=environment)
                self.assertNotEqual(child.returncode, 0, child.stdout + child.stderr)
                self.assertEqual(child.stdout, '', 'no scientific child may start after a failed claim')
                self.assertEqual({path.name: path.read_bytes() for path in out.iterdir()}, before)
                self.assertEqual(list(self.child_temp.iterdir()), [])

    def test_reservation_cannot_restamp_or_reuse_an_existing_output(self):
        out = self.base / 'reserved'
        environment = self.reserve(out)
        before = {path.name: path.read_bytes() for path in out.iterdir()}
        unowned = self.reserve(out)
        self.assertEqual(unowned['SALAH_SCIENTIFIC_RESULTS_DIR'], str(out.resolve()))
        self.assertNotIn('SALAH_SCIENTIFIC_RESULTS_TOKEN', unowned)
        self.assertEqual({path.name: path.read_bytes() for path in out.iterdir()}, before)
        refused = self.invoke(out, reservation_environment=unowned)
        self.assertNotEqual(refused.returncode, 0, refused.stdout + refused.stderr)
        self.assertEqual(refused.stdout, '')
        self.assertEqual({path.name: path.read_bytes() for path in out.iterdir()}, before)
        self.read_success(out, self.invoke(out, reservation_environment=environment))
        before = {path.relative_to(out).as_posix(): path.read_bytes()
                  for path in out.rglob('*') if path.is_file()}
        child = self.invoke(out, reservation_environment=environment)
        self.assertNotEqual(child.returncode, 0, child.stdout + child.stderr)
        self.assertEqual(child.stdout, '')
        self.assertEqual({path.relative_to(out).as_posix(): path.read_bytes()
                          for path in out.rglob('*') if path.is_file()}, before)

    def test_changed_prepared_reservation_prevents_producer_launch(self):
        owner = self.runtime_owner()
        for mode in ('marker-deleted', 'marker-tampered', 'nonce-changed', 'invocation-changed'):
            with self.subTest(mode=mode):
                out = self.base / mode
                environment = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1',
                                   NATIVE_REGRESSION_INVOCATION=TOKEN,
                                   TMPDIR=str(self.child_temp), TMP=str(self.child_temp),
                                   TEMP=str(self.child_temp))
                owner.reserve_scientific_output(out, environment)
                marker = out / owner.SCIENTIFIC_RESERVATION_FILE
                marker_bytes = marker.read_bytes()
                argv = [sys.executable, '-B', str(PRODUCER), '--root', str(self.root),
                        '--output', str(out)]
                actual, prepared_environment, channel = owner.prepare_runtime(
                    argv, self.base / (mode + '-channel'), environment, cwd=self.base)
                if mode == 'marker-deleted':
                    marker.unlink()
                elif mode == 'marker-tampered':
                    record = json.loads(marker_bytes)
                    record['invocation'] = 'changed-after-preparation'
                    marker.write_text(json.dumps(record), encoding='utf-8')
                elif mode == 'nonce-changed':
                    prepared_environment['SALAH_SCIENTIFIC_RESULTS_TOKEN'] = 'changed-after-preparation'
                else:
                    prepared_environment['NATIVE_REGRESSION_INVOCATION'] = 'changed-after-preparation'
                before = {path.name: path.read_bytes() for path in out.iterdir()}
                attempted = self.base / (mode + '-popen-attempted')
                original_popen = owner.subprocess.Popen

                def observe_popen(*args, **kwargs):
                    attempted.write_text('attempted', encoding='utf-8')
                    return original_popen(*args, **kwargs)

                with (self.base / (mode + '.log')).open('wb') as stream:
                    with patch.object(owner.subprocess, 'Popen', observe_popen):
                        with self.assertRaises(owner.LaunchPreparationError) as raised:
                            owner.run_process(actual, cwd=self.base, env=prepared_environment,
                                              stdout=stream, timeout=30, debug_stream=stream)
                preparation = raised.exception.launchPreparation
                (self.base / (mode + '-prelaunch.json')).write_text(
                    json.dumps(preparation, indent=2) + '\n', encoding='utf-8')
                self.assertEqual(preparation['status'], 'refused', preparation)
                self.assertFalse(preparation['childAttempted'], preparation)
                self.assertFalse(attempted.exists(), preparation)
                self.assertTrue(any(item.get('role') == 'scientificReservation'
                                    for item in preparation['errors']), preparation)
                reservation = next(item for item in preparation['paths']
                                   if item['role'] == 'scientificReservation')
                self.assertEqual(reservation['sha256'], hashlib.sha256(marker_bytes).hexdigest())
                self.assertEqual(reservation['existsAtLaunch'], mode != 'marker-deleted')
                self.assertEqual({path.name: path.read_bytes() for path in out.iterdir()}, before)
                self.assertFalse((out / 'results.json').exists())
                self.assertEqual(list(Path(channel['eventsDirectory']).iterdir()), [])
                self.assertEqual(list(self.child_temp.iterdir()), [])

    def test_content_added_during_reservation_claim_prevents_scientific_children(self):
        out = self.base / 'late-content'
        environment = self.reserve(out)
        before = {path.name: path.read_bytes() for path in out.iterdir()}
        claim = out / '.r0028-scientific-claim'
        contamination = out / 'late-stale.log'
        attempted = self.base / 'late-content-popen-attempted'
        before_run = (
            "runtime = producer['runtime_evidence']\n"
            "original_open = Path.open\n"
            "original_popen = runtime.subprocess.Popen\n"
            "def contaminate_after_claim(path, *args, **kwargs):\n"
            " stream = original_open(path, *args, **kwargs)\n"
            f" if path == Path({str(claim)!r}) and args and args[0] == 'x':\n"
            f"  Path({str(contamination)!r}).write_bytes(b'late earlier evidence\\n')\n"
            " return stream\n"
            "def observe_popen(*args, **kwargs):\n"
            f" Path({str(attempted)!r}).write_text('attempted')\n"
            " return original_popen(*args, **kwargs)\n"
            "Path.open = contaminate_after_claim\n"
            "runtime.subprocess.Popen = observe_popen\n")
        child = self.invoke(out, reservation_environment=environment, before_run=before_run)
        self.assertNotEqual(child.returncode, 0, child.stdout + child.stderr)
        self.assertEqual(contamination.read_bytes(), b'late earlier evidence\n',
                         'the filesystem change must occur after the exclusive claim opens')
        self.assertEqual(child.stdout, '', 'a rejected claim must precede every scientific child')
        self.assertFalse(attempted.exists(), child.stdout + child.stderr)
        self.assertFalse(claim.exists(), 'a failed claim must release its exclusive claim file')
        self.assertFalse((out / 'results.json').exists())
        self.assertEqual({path.name: path.read_bytes() for path in out.iterdir()},
                         dict(before, **{contamination.name: b'late earlier evidence\n'}))
        self.assertEqual(list(self.child_temp.iterdir()), [])

    def test_owned_reservation_cannot_create_output_outside_original_receipt(self):
        owner = self.runtime_owner()
        receipt = self.base / 'original-receipt'
        anchor, owner_token = owner.temporary_root(receipt, {})
        environment = {'NATIVE_REGRESSION_INVOCATION': TOKEN,
                       'SALAH_REGRESSION_TEMP_ROOT': str(anchor),
                       'SALAH_REGRESSION_TEMP_TOKEN': owner_token}
        outside = self.base / 'outside-receipt'
        out = outside / 'scientific'
        rejected = None
        try:
            owner.reserve_scientific_output(out, environment)
        except (OSError, ValueError) as error:
            rejected = error
        self.assertFalse(out.exists(), 'a bound parent may not create results outside its original receipt')
        self.assertFalse(outside.exists(), 'the guard must run before creating any outside parent directory')
        self.assertIsNotNone(rejected, 'the invalid selection must report its preparation refusal')
        self.assertNotIn('SALAH_SCIENTIFIC_RESULTS_TOKEN', environment)
        preparation = getattr(rejected, 'launchPreparation', None)
        self.assertIsInstance(preparation, dict)
        self.assertEqual(preparation['status'], 'refused', preparation)
        self.assertFalse(preparation['childAttempted'], preparation)
        selected = next(item for item in preparation['paths']
                        if item['role'] == 'scientificResultsDirectory')
        self.assertEqual(selected['path'], str(out.resolve()))
        self.assertFalse(selected['existsAtLaunch'], preparation)

    def test_owned_reservation_leaves_existing_outside_selection_untouched(self):
        owner = self.runtime_owner()
        anchor, owner_token = owner.temporary_root(self.base / 'original-receipt', {})
        environment = {'NATIVE_REGRESSION_INVOCATION': TOKEN,
                       'SALAH_REGRESSION_TEMP_ROOT': str(anchor),
                       'SALAH_REGRESSION_TEMP_TOKEN': owner_token,
                       'SALAH_SCIENTIFIC_RESULTS_TOKEN': 'unrelated-inherited-reservation'}
        out = self.base / 'prior-outside-receipt'
        out.mkdir()
        (out / 'prior.log').write_bytes(b'authentic retained prior evidence\n')
        before = {path.name: path.read_bytes() for path in out.iterdir()}
        owner.reserve_scientific_output(out, environment)
        self.assertEqual({path.name: path.read_bytes() for path in out.iterdir()}, before)
        self.assertEqual(environment['SALAH_SCIENTIFIC_RESULTS_DIR'], str(out.resolve()))
        self.assertNotIn('SALAH_SCIENTIFIC_RESULTS_TOKEN', environment)

    def test_standalone_reservation_can_create_a_fresh_selected_output(self):
        out = self.base / 'standalone-selected-output'
        environment = {}
        self.runtime_owner().reserve_scientific_output(out, environment)
        result = self.read_success(out, self.invoke(out, token=None,
                                                   reservation_environment=environment))
        self.assertIsNone(result['invocation'])

    def test_removed_prepared_directory_prevents_any_scientific_launch_attempt(self):
        for mode in ('cwd', 'events'):
            with self.subTest(mode=mode):
                out = self.base / mode
                attempted = self.base / (mode + '-popen-attempted')
                before = ("import shutil\n"
                          "runtime = producer['runtime_evidence']\n"
                          "original_run = runtime.run_process\n"
                          "original_popen = runtime.subprocess.Popen\n"
                          "def observe_popen(*args, **kwargs):\n"
                          f" Path({str(attempted)!r}).write_text('attempted')\n"
                          " return original_popen(*args, **kwargs)\n"
                          "runtime.subprocess.Popen = observe_popen\n"
                          "def remove_then_run(*args, **kwargs):\n"
                          + (" path = Path(kwargs['cwd'])\n" if mode == 'cwd' else
                             " path = Path(kwargs['env']['SALAH_EVIDENCE_DIR'])\n") +
                          " shutil.rmtree(path)\n"
                          " return original_run(*args, **kwargs)\n"
                          "runtime.run_process = remove_then_run\n")
                child = self.invoke(out, before_run=before)
                self.assertEqual(child.returncode, 1, child.stdout + child.stderr)
                result = json.loads((out / 'results.json').read_text(encoding='utf-8'))
                self.assertFalse(attempted.exists(), execution_diagnostics(result))
                self.assertEqual(len(result['commands']), 1, result)
                row = result['commands'][0]
                self.assertEqual(row['execution'], {'state': 'launch-failed', 'returnCode': None}, row)
                self.assertIsNone(row['exitCode'], row)
                preparation = row.get('launchPreparation')
                self.assertIsInstance(preparation, dict, row)
                self.assertEqual(preparation['status'], 'refused', preparation)
                self.assertFalse(preparation['childAttempted'], preparation)
                role = 'workingDirectory' if mode == 'cwd' else 'runtimeEvents'
                self.assertTrue(any(item.get('role') == role for item in preparation['errors']), preparation)
                path = next(item for item in preparation['paths'] if item['role'] == role)
                self.assertFalse(path['existsAtLaunch'], preparation)
                self.assertEqual(row['runtime']['records'], [], row)
                self.assertFalse(result['complete'], result)
                self.assertEqual(result['status'], 'INCOMPLETE', result)
                self.assertEqual(list(self.child_temp.iterdir()), [])

    def test_channel_preparation_failure_is_journaled_before_any_child_starts(self):
        out = self.base / 'channel-collision'
        before = ("runtime = producer['runtime_evidence']\n"
                  "original_prepare = runtime.prepare_runtime\n"
                  "def collide_with_fresh_channel(*args, **kwargs):\n"
                  " Path(args[1]).mkdir(parents=True)\n"
                  " return original_prepare(*args, **kwargs)\n"
                  "runtime.prepare_runtime = collide_with_fresh_channel\n")
        child = self.invoke(out, before_run=before)
        self.assertEqual(child.returncode, 1, child.stdout + child.stderr)
        result = json.loads((out / 'results.json').read_text(encoding='utf-8'))
        self.assertEqual(len(result['commands']), 1, result)
        row = result['commands'][0]
        self.assertEqual(row['execution'], {'state': 'launch-failed', 'returnCode': None}, row)
        self.assertIsNone(row['exitCode'], row)
        self.assertIsNone(row['runtime'], row)
        self.assertIsNone(row['launchedCommand'], row)
        self.assertEqual(row['launchErrorDetails']['type'], 'FileExistsError', row)
        log = (out / 'viewer-build.log').read_bytes()
        self.assertIn(row['launchError'].encode('utf-8'), log)
        self.assertEqual(row['logSha256'], hashlib.sha256(log).hexdigest())
        self.assertEqual(child.stdout.splitlines(), ['viewer-build None'])
        self.assertFalse(result['complete'])
        self.assertEqual(result['status'], 'INCOMPLETE')
        self.assertEqual(list(self.child_temp.iterdir()), [])

    def test_retained_fixture_mode_keeps_receipts_and_short_name_metadata(self):
        retained = self.base / 'retained'
        with patch.dict(os.environ, {'R0028_SCIENTIFIC_EVIDENCE_DIR': str(retained)}):
            fixture = ScientificBindingTests('test_standalone_run_api_does_not_invent_parent_provenance')
            fixture.setUp()
            try:
                out = fixture.base / 'receipt'
                result = fixture.read_success(out, fixture.invoke(out, token=None, direct=True))
            finally:
                fixture.doCleanups()
        self.assertTrue(fixture.child_temp.resolve().is_relative_to(Path(tempfile.gettempdir()).resolve()))
        self.assertFalse(fixture.child_temp.resolve().is_relative_to(fixture.base.resolve()))
        self.assertFalse(fixture.child_temp.exists(), 'empty nested scratch must retire')
        self.assertTrue(out.is_dir(), 'retained mode must preserve receipts after unittest cleanup')
        self.assertEqual(fixture.base.parent, retained)
        self.assertTrue(fixture.base.name.startswith('case-'))
        self.assertLess(len(fixture.base.name), 24)
        self.assertEqual(json.loads((fixture.base / 'test-name.json').read_text()),
                         {'testId': fixture.id()})
        self.assertEqual(json.loads((out / 'results.json').read_bytes()), result)
        for row in result['commands']:
            self.assertEqual(hashlib.sha256((out / (row['name'] + '.log')).read_bytes()).hexdigest(),
                             row['logSha256'])

    def test_retained_fixture_does_not_remove_unregistered_scratch_file(self):
        retained = self.base / 'retained-leak'
        with patch.dict(os.environ, {'R0028_SCIENTIFIC_EVIDENCE_DIR': str(retained)}):
            fixture = ScientificBindingTests('test_standalone_run_api_does_not_invent_parent_provenance')
            fixture.setUp()
        leftover = fixture.child_temp / 'unregistered'
        try:
            leftover.write_bytes(b'keep the diagnostic')
            owner = fixture.runtime_owner()
            identity = owner._temporary_identity(fixture.child_temp, directory=True)
            with self.assertRaises(OSError):
                fixture.retire_child_temp(owner, fixture.child_temp, identity)
            self.assertEqual(leftover.read_bytes(), b'keep the diagnostic')
        finally:
            if leftover.exists():
                leftover.unlink()
            fixture.doCleanups()
        self.assertFalse(fixture.child_temp.exists())
        self.assertTrue((fixture.base / 'test-name.json').is_file())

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
        ownership = owner.runtime_evidence.prepare_temporary_retirement(self.base / 'outer', {})
        temporary_root, token, *_ = ownership
        environment = {'SALAH_REGRESSION_TEMP_ROOT': str(temporary_root), 'SALAH_REGRESSION_TEMP_TOKEN': token}
        out = temporary_root.parent / 'e' / ('nested-' + 'x' * 70) / ('retained-' + 'y' * 70) / 'receipt'
        child, result, _ = self.invoke_registered(out, temporary_environment=environment)
        self.assertEqual(child.returncode, 3, child.stdout + child.stderr)
        cleanup = owner.runtime_evidence.cleanup_temporary_root(ownership)
        self.assertEqual(cleanup['status'], 'cleaned', cleanup)
        self.assertFalse(temporary_root.exists())
        science = json.loads((out / 'scientific/results.json').read_text(encoding='utf-8'))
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
            self.assertFalse(working_directory.exists(), diagnostic)
            log = (out / 'scientific' / (row['name'] + '.log')).read_bytes()
            self.assertEqual(hashlib.sha256(log).hexdigest(), row['logSha256'], diagnostic)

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
