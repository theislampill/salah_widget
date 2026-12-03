"""R002A (issue 91) qualification gate and delivery-identity controls. Headless, offline, stdlib only.

Fixture Git repositories are created in the temporary directory; no network, no real Pages host, no provider.
G-02 (parity), G-03 (suite verdict partition), G-05 (pin coherence), G-06 (least privilege, static) and
G-09 (readback discrimination) at the unit level; the hosted rows are in docs/state-contracts/R002A.md.
"""
import ast
import copy
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import re
import runpy
import subprocess
import sys
import tempfile
import unittest
from unittest import mock
from contextlib import redirect_stdout

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools' / 'qualification'))
sys.path.insert(0, str(ROOT / 'tools'))
import qualification_gate as gate  # noqa: E402
import delivery_identity as di  # noqa: E402

WORKFLOWS = ('.github/workflows/qualification.yml', '.github/workflows/delivery-identity.yml',
             '.github/workflows/r0028-windows-controllers.yml')


def git(root, *args):
    return subprocess.run(['git', '-c', 'user.name=fixture', '-c', 'user.email=fixture@invalid', '-c',
                           'commit.gpgsign=false', '-c', 'core.autocrlf=false', *args], cwd=root, check=True,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout.decode().strip()


def write(root, name, data):
    path = Path(root) / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data if isinstance(data, bytes) else data.encode())


def quiet(fn, *args, **kwargs):
    with redirect_stdout(io.StringIO()):
        return fn(*args, **kwargs)


class Fixture(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory(prefix='r002a-')
        self.root = Path(self._tmp.name) / 'repo'
        self.root.mkdir()
        self.n = 0
        os.environ.pop('GITHUB_STEP_SUMMARY', None)
        os.environ.pop('GITHUB_ACTIONS', None)

    def tearDown(self):
        self._tmp.cleanup()

    def out(self):
        self.n += 1
        path = Path(self._tmp.name) / ('out' + str(self.n))
        path.mkdir()
        return path

    def commit(self, message='c'):
        git(self.root, 'add', '-A')
        git(self.root, 'commit', '-q', '-m', message)
        return git(self.root, 'rev-parse', 'HEAD')


class PinCoherence(Fixture):
    """G-05: J5(a) strict docs-receipt pins; J5(b) README installer pins with declared divergence."""

    def setUp(self):
        super().setUp()
        git(self.root, 'init', '-q')
        write(self.root, 'install.sh', '#!/bin/sh\necho v1\n')
        write(self.root, 'install.ps1', 'Write-Output v1\n')
        self.pinned = self.commit('installers')
        write(self.root, 'src/native/builder.html', '<p>builder</p>\n')
        write(self.root, 'src/native/config.js', 'config\n')
        self.readme(self.pinned)
        self.divergence([])
        self.repin()
        self.commit('docs')

    def readme(self, commit, ps1=None):
        write(self.root, 'README.md', "# r\n\nINSTALL_COMMIT='" + commit + "'\n$InstallCommit = '" + (ps1 or commit) + "'\n")

    def repin(self):
        digest = lambda name: hashlib.sha256((self.root / name).read_bytes()).hexdigest()
        write(self.root, gate.DOCS_PINS_FILE, ''.join(
            " if(bindings['" + name + "'].sha256!=='" + digest(name) + "')throw Error('x');\n"
            for name in gate.DOCS_PINNED))

    def divergence(self, records):
        write(self.root, gate.DIVERGENCE_FILE, json.dumps({'schema': gate.DIVERGENCE_SCHEMA, 'records': records}))

    def run_pins(self):
        out = self.out()
        code = quiet(gate.pins, self.root, out)
        return code, json.loads((out / 'pins.json').read_text())

    def record(self, **overrides):
        current = gate.git_blob_id((self.root / 'install.sh').read_bytes())
        record = {'pinnedCommit': self.pinned, 'path': 'install.sh',
                  'pinnedBlob': git(self.root, 'rev-parse', self.pinned + ':install.sh'), 'currentBlob': current,
                  'reason': 'fixture', 'owner': 'R002A', 'date': '2026-11-13', 'trigger': 'README re-pinned'}
        record.update(overrides)
        return record

    def test_clean_tree_passes(self):
        code, receipt = self.run_pins()
        self.assertEqual((code, receipt['verdict']), (0, 'PASS'))
        self.assertEqual([r['state'] for r in receipt['installerPins']['rows']], ['equal', 'equal'])

    def test_a_readme_change_without_repin_fails(self):
        write(self.root, 'README.md', (self.root / 'README.md').read_text() + 'more\n')
        code, receipt = self.run_pins()
        self.assertEqual((code, receipt['verdict']), (1, 'FAIL'))
        self.assertTrue(any('README.md SHA-256' in e for e in receipt['docsReceipt']['errors']))

    def test_a_builder_or_config_change_without_repin_fails(self):
        for name in ('src/native/builder.html', 'src/native/config.js'):
            original = (self.root / name).read_bytes()
            write(self.root, name, original + b'x')
            code, receipt = self.run_pins()
            self.assertEqual(code, 1, name)
            self.assertTrue(any(e.startswith(name) for e in receipt['docsReceipt']['errors']), name)
            write(self.root, name, original)

    def test_a_has_no_divergence_path(self):
        write(self.root, 'README.md', (self.root / 'README.md').read_text() + 'more\n')
        self.divergence([self.record(path='install.sh')])  # an installer record cannot excuse a docs pin
        code, _ = self.run_pins()
        self.assertEqual(code, 1)

    def test_a_missing_or_duplicated_pin_fails_closed(self):
        text = (self.root / gate.DOCS_PINS_FILE).read_text()
        write(self.root, gate.DOCS_PINS_FILE, text.splitlines(True)[0])
        self.assertEqual(self.run_pins()[0], 1)
        write(self.root, gate.DOCS_PINS_FILE, text + text.splitlines(True)[0])
        self.assertEqual(self.run_pins()[0], 1)

    def test_b_installer_change_without_repin_or_record_fails(self):
        write(self.root, 'install.sh', '#!/bin/sh\necho v2\n')
        code, receipt = self.run_pins()
        self.assertEqual(code, 1)
        self.assertEqual(receipt['installerPins']['rows'][0]['state'], 'diverged')

    def test_b_valid_record_is_declared_not_plain_pass(self):
        write(self.root, 'install.sh', '#!/bin/sh\necho v2\n')
        self.divergence([self.record()])
        code, receipt = self.run_pins()
        self.assertEqual((code, receipt['verdict']), (0, 'PASS_WITH_DECLARED_DIVERGENCE (1)'))

    def test_b_stale_record_fails(self):
        write(self.root, 'install.sh', '#!/bin/sh\necho v2\n')
        self.divergence([self.record(currentBlob='0' * 40)])
        code, receipt = self.run_pins()
        self.assertEqual(code, 1)
        self.assertEqual(receipt['installerPins']['rows'][0]['state'], 'stale-record')

    def test_b_record_outliving_its_trigger_fails(self):
        self.divergence([self.record()])  # installers equal the pin: nothing left to declare
        self.assertEqual(self.run_pins()[0], 1)

    def test_b_record_with_wrong_pinned_commit_fails(self):
        write(self.root, 'install.sh', '#!/bin/sh\necho v2\n')
        self.divergence([self.record(pinnedCommit='1' * 40)])
        self.assertEqual(self.run_pins()[0], 1)

    def test_b_malformed_divergence_file_fails(self):
        write(self.root, gate.DIVERGENCE_FILE, '{}')
        self.assertEqual(self.run_pins()[0], 1)
        (self.root / gate.DIVERGENCE_FILE).unlink()
        self.assertEqual(self.run_pins()[0], 1)
        self.divergence([{'path': 'install.sh'}])
        self.assertEqual(self.run_pins()[0], 1)

    def test_b_duplicate_record_fails(self):
        write(self.root, 'install.sh', '#!/bin/sh\necho v2\n')
        self.divergence([self.record(), self.record(reason='again')])
        code, receipt = self.run_pins()
        self.assertEqual(code, 1)
        self.assertTrue(any('duplicate record' in e for e in receipt['installerPins']['errors']))

    def test_b_unresolvable_pin_fails(self):
        self.readme('2' * 40)
        self.repin()
        code, receipt = self.run_pins()
        self.assertEqual(code, 1)
        self.assertEqual({r['state'] for r in receipt['installerPins']['rows']}, {'unresolved'})

    def test_b_repinned_readme_passes(self):
        write(self.root, 'install.sh', '#!/bin/sh\necho v2\n')
        new = self.commit('installer change')
        self.readme(new)
        self.repin()
        self.assertEqual(self.run_pins()[0], 0)


FAKE_BUILDER = '''import json, pathlib, sys
root = pathlib.Path(__file__).resolve().parents[1]
mode = (root / "mode").read_text().strip()
count = root / "count"
n = int(count.read_text()) if count.exists() else 0
count.write_text(str(n + 1))
written = 0
if mode == "dirty":
    (root / "index.html").write_text("hand edit undone by the builder? no: changed\\n"); written = 1
if mode == "second-writes" and n == 1:
    written = 1
if mode == "crash":
    sys.exit(7)
print(json.dumps({"stage": "complete", "phase": "published", "written": written, "unchanged": 3, "removed": 0}, indent=2))
'''


class Parity(Fixture):
    """G-02 at the unit level: build twice, clean tree, the second build writes nothing."""

    def setUp(self):
        super().setUp()
        git(self.root, 'init', '-q')
        write(self.root, 'tools/build_native.py', FAKE_BUILDER)
        write(self.root, 'index.html', 'generated\n')
        write(self.root, '.gitignore', 'count\nmode\n')
        self.commit()

    def run_parity(self, mode):
        write(self.root, 'mode', mode)
        (self.root / 'count').unlink(missing_ok=True)
        out = self.out()
        code = quiet(gate.parity, self.root, out)
        return code, json.loads((out / 'parity.json').read_text())

    def test_clean_builds_pass(self):
        code, receipt = self.run_parity('clean')
        self.assertEqual((code, receipt['verdict']), (0, 'PASS'))
        self.assertTrue(receipt['secondBuildWroteNothing'] and receipt['firstBuildWroteNothing'])

    def test_dirty_tree_fails_naming_the_file(self):
        code, receipt = self.run_parity('dirty')
        self.assertEqual(code, 1)
        self.assertTrue(any('index.html' in line for line in receipt['statusPorcelain']))
        self.assertEqual(receipt['diffExitCode'], 1)

    def test_second_build_writing_fails(self):
        code, receipt = self.run_parity('second-writes')
        self.assertEqual(code, 1)
        self.assertFalse(receipt['secondBuildWroteNothing'])

    def test_builder_failure_fails(self):
        code, receipt = self.run_parity('crash')
        self.assertEqual(code, 1)
        self.assertEqual(len(receipt['builds']), 1)

    def test_untracked_output_fails(self):
        write(self.root, 'stray.js', 'x')
        code, receipt = self.run_parity('clean')
        self.assertEqual(code, 1)
        self.assertTrue(any('stray.js' in line for line in receipt['statusPorcelain']))


def row(name, status, python=False, ledger=None):
    return {'name': name, 'status': status, 'command': [sys.executable if python else 'node', 'x'],
            'ledger': ledger or {}}


class SuitesVerdict(unittest.TestCase):
    """G-03 at the unit level: the gate partitions one runner receipt and never upgrades it."""

    def results(self, rows, status, verdict=None, setup=()):
        return {'commands': rows, 'status': status, 'verdict': verdict or status, 'setupErrors': list(setup),
                'ledger': {'capabilities': {'symlink-unavailable': False}, 'declared': []}}

    def test_declared_is_reported_verbatim(self):
        rows = [row('docs', gate.DECLARED, ledger={'expectedFail': [{'id': 'D1', 'case': 'c'}]}),
                row('py', 'PASS', python=True)]
        s = gate.summarize_suites(self.results(rows, gate.DECLARED, gate.DECLARED + ' (1)'), sys.executable)
        self.assertEqual(s['status'], 'DECLARED')
        self.assertEqual(s['runnerVerdict'], gate.DECLARED + ' (1)')
        self.assertEqual((s['jobs']['J2']['verdict'], s['jobs']['J3']['verdict']), (gate.DECLARED + ' (1)', 'PASS'))

    def test_unexpected_failure_and_incomplete_are_red(self):
        rows = [row('docs', 'FAIL', ledger={'unexpectedPass': ['D1']}), row('py', 'INCOMPLETE', python=True)]
        s = gate.summarize_suites(self.results(rows, 'FAIL'), sys.executable)
        self.assertEqual((s['status'], s['jobs']['J2']['status'], s['jobs']['J3']['status']), ('FAIL', 'FAIL', 'INCOMPLETE'))
        self.assertEqual(s['jobs']['J2']['notPass'][0]['unexpected'], {'unexpectedPass': ['D1']})

    def test_setup_errors_make_both_partitions_incomplete(self):
        rows = [row('docs', 'PASS'), row('py', 'PASS', python=True)]
        s = gate.summarize_suites(self.results(rows, 'INCOMPLETE', setup=['unregistered instrument']), sys.executable)
        self.assertEqual((s['status'], s['jobs']['J2']['status'], s['jobs']['J3']['status']),
                         ('INCOMPLETE', 'INCOMPLETE', 'INCOMPLETE'))

    def test_unknown_runner_status_is_never_a_pass(self):
        s = gate.summarize_suites(self.results([row('docs', 'PASS')], 'RUNNING'), sys.executable)
        self.assertEqual(s['status'], 'INCOMPLETE')

    def test_condition_gated_entry_observation(self):
        entry = {'id': 'L12', 'status': 'active', 'kind': 'case-fail', 'command': 'py', 'case': 'symlink case',
                 'condition': 'symlink-unavailable'}
        s = gate.summarize_suites(self.results([row('py', 'PASS', python=True)], 'PASS'), sys.executable, [entry])
        self.assertEqual(s['conditionalEntries'][0]['observed'], 'case passed (entry inert on this host)')
        bad = row('py', 'FAIL', python=True, ledger={'unexpectedFail': [{'case': 'symlink case', 'message': 'boom'}]})
        s = gate.summarize_suites(self.results([bad], 'FAIL'), sys.executable, [entry])
        self.assertTrue(s['conditionalEntries'][0]['observed'].startswith('case did not pass'))

    def suites_with(self, status, verdict, exit_code):
        """Run gate.suites against a fake runner (a Git root with no history inputs) and return (code, receipt)."""
        with tempfile.TemporaryDirectory(prefix='r002a-suites-') as tmp:
            root = Path(tmp)
            git(root, 'init', '-q')
            results = self.results([row('docs', status if status != 'DECLARED' else gate.DECLARED,
                                        ledger={'expectedFail': [{'id': 'D1', 'case': 'c'}]} if status == 'DECLARED' else None)],
                                   gate.DECLARED if status == 'DECLARED' else status, verdict)
            write(root, 'tools/cp9/run_native_regressions.py',
                  'import json, pathlib, sys\nHISTORY_INPUTS = {}\nif __name__ == "__main__":\n'
                  '    out = pathlib.Path(sys.argv[sys.argv.index("--output") + 1]); out.mkdir()\n'
                  '    (out / "results.json").write_text(' + repr(json.dumps(results)) + ')\n'
                  '    sys.exit(' + str(exit_code) + ')\n')
            write(root, 'tests/expected-failures.json', '{"entries": []}')
            git(root, 'add', '-A')
            git(root, 'commit', '-q', '-m', 'fixture')
            out = root / 'out'
            out.mkdir()
            code = quiet(gate.suites, root, out)
            return code, json.loads((out / 'suites.json').read_text())

    def test_agreeing_runner_exit_passes(self):
        """Positive controls: the exit-code agreement check alone decides the two disagreement cases below."""
        code, receipt = self.suites_with('PASS', 'PASS', 0)
        self.assertEqual((code, receipt['verdict']), (0, 'PASS'))
        code, receipt = self.suites_with('DECLARED', gate.DECLARED + ' (1)', 3)
        self.assertEqual((code, receipt['verdict']), (0, gate.DECLARED + ' (1)'))
        self.assertEqual(receipt['acceptedHistory'], {'objects': [], 'missing': []})

    def test_runner_exit_disagreement_is_not_a_pass(self):
        code, receipt = self.suites_with('PASS', 'PASS', 1)
        self.assertEqual((code, receipt['verdict']), (1, 'INCOMPLETE'))
        self.assertIn('disagrees with verdict', receipt['reason'])
        code, receipt = self.suites_with('DECLARED', gate.DECLARED + ' (1)', 0)
        self.assertEqual((code, receipt['verdict']), (1, 'INCOMPLETE'))
        self.assertIn('runner exit 0 disagrees', receipt['reason'])


class V1Job(Fixture):
    """J4: either verify_v1 mode failing makes the job FAIL; both passing is PASS."""

    def run_v1(self, failing_flag):
        write(self.root, 'tools/verify_v1.py',
              'import sys\nflag = sys.argv[1] if len(sys.argv) > 1 else ""\n'
              'print(("FAIL: fixture " if flag == ' + repr(failing_flag) + ' else "PASS: fixture ") + flag)\n'
              'sys.exit(1 if flag == ' + repr(failing_flag) + ' else 0)\n')
        out = self.out()
        code = quiet(gate.v1, self.root, out)
        return code, json.loads((out / 'v1.json').read_text())

    def test_both_modes_pass(self):
        code, receipt = self.run_v1('--none')
        self.assertEqual((code, receipt['verdict']), (0, 'PASS'))
        self.assertEqual([c['argv'][1] for c in receipt['checks']], ['--negative-control', '--check-pages'])

    def test_either_mode_failing_fails(self):
        for flag in ('--negative-control', '--check-pages'):
            code, receipt = self.run_v1(flag)
            self.assertEqual((code, receipt['verdict']), (1, 'FAIL'), flag)
            self.assertTrue(any(c['exitCode'] == 1 for c in receipt['checks']), flag)


class AcceptedHistory(Fixture):
    """Precondition control: a missing accepted-history object makes suites INCOMPLETE, naming it."""

    def run_suites(self, locators):
        git(self.root, 'init', '-q')
        write(self.root, 'index.html', 'accepted\n')
        head = self.commit()
        results = {'commands': [row('docs', 'PASS')], 'status': 'PASS', 'verdict': 'PASS', 'setupErrors': [],
                   'ledger': {'capabilities': {}, 'declared': []}}
        write(self.root, 'tools/cp9/run_native_regressions.py',
              'import json, pathlib, sys\nHISTORY_INPUTS = ' + repr({'r0022-baseline-balance': tuple(
                  loc.replace('HEAD', head) for loc in locators)}) + '\n'
              'if __name__ == "__main__":\n    out = pathlib.Path(sys.argv[sys.argv.index("--output") + 1]); out.mkdir()\n'
              '    (out / "results.json").write_text(' + repr(json.dumps(results)) + ')\n    sys.exit(0)\n')
        write(self.root, 'tests/expected-failures.json', '{"entries": []}')
        out = self.out()
        code = quiet(gate.suites, self.root, out)
        return code, json.loads((out / 'suites.json').read_text())

    def test_present_objects_pass(self):
        code, receipt = self.run_suites(['HEAD:index.html'])
        self.assertEqual((code, receipt['verdict']), (0, 'PASS'))
        self.assertEqual(receipt['acceptedHistory']['missing'], [])

    def test_missing_object_is_incomplete_and_named(self):
        missing = '8b83df029966c203a503ab217d121c48b8ee6e8a:index.html'
        code, receipt = self.run_suites(['HEAD:index.html', missing])
        self.assertEqual((code, receipt['verdict']), (1, 'INCOMPLETE'))
        self.assertIn(missing, receipt['reason'])
        self.assertEqual([o['available'] for o in receipt['acceptedHistory']['objects']], [True, False])

    def test_repository_runner_inputs_are_present_here(self):
        rows, missing = gate.accepted_history(ROOT)
        self.assertEqual(missing, [])
        self.assertGreaterEqual(len(rows), 7)


class Delivery(Fixture):
    """G-09 at the unit level: no identical without a built status for the exact commit."""

    def setUp(self):
        super().setUp()
        git(self.root, 'init', '-q')
        self.files = {'index.html': b'<p>i</p>', 'offline.html': b'o', 'config.js': b'c', 'builder.html': b'b',
                      'install.sh': b'#!/bin/sh\n', 'install.ps1': b'ps', 'presets/p.json': b'{}',
                      'v1/index.html': b'v1', 'v1/.gitattributes': b'* -text\n', 'real-sky/native-sky.js': b'sky',
                      'docs/rlgwo-execution/x/evidence.json': b'{}',
                      '_config.yml': b'exclude:\n  - docs/rlgwo-execution\n'}
        inventory = {'files': {p: {} for p in ('index.html', 'offline.html', 'config.js', 'builder.html',
                                                'real-sky/native-sky.js')}}
        self.files['GENERATED.json'] = json.dumps(inventory).encode()
        for name, data in self.files.items():
            write(self.root, name, data)
        self.first = self.commit('first')
        self.files['README.md'] = ("INSTALL_COMMIT='" + self.first + "'\n"
                                   'curl "https://raw.githubusercontent.com/theislampill/salah_widget/$INSTALL_COMMIT/install.sh"\n'
                                   'curl https://raw.githubusercontent.com/theislampill/salah_widget/main/install.sh\n').encode()
        write(self.root, 'README.md', self.files['README.md'])
        self.commit_sha = self.commit('readme')
        self.served = {}
        for name, data in self.files.items():
            self.served[di.SITE + name] = data
        self.served[di.RAW + self.first + '/install.sh'] = self.files['install.sh']
        self.served[di.RAW + 'main/install.sh'] = self.files['install.sh']
        self.builds = [{'status': 'built', 'commit': self.commit_sha}]
        self.main = self.commit_sha
        self.fetched = []
        self.clock = [0.0]

    def api(self, path):
        if path.endswith('/commits/main'):
            return {'sha': self.main}, None
        build = self.builds.pop(0) if len(self.builds) > 1 else self.builds[0]
        return (dict(build) if build else None), (None if build else 'gh unavailable')

    def fetch(self, url, timeout, max_bytes):
        self.fetched.append(url)
        base = url.split('?')[0]
        value = self.served.get(base)
        if callable(value):
            return value(url)
        if value is None:
            return 404, None, 'HTTP 404'
        return 200, value, None

    def sleep(self, seconds):
        self.clock[0] += seconds

    def run_di(self, commit=None, **kwargs):
        return di.run(self.root, commit or self.commit_sha, api=self.api, fetch=self.fetch, sleep=self.sleep,
                      clock=lambda: self.clock[0], **kwargs)

    def test_identical(self):
        receipt = self.run_di()
        self.assertEqual(receipt['verdict'], 'identical')
        self.assertEqual(receipt['states'], ['awaiting-build', 'built', 'reading-back', 'identical'])
        paths = {r['path'] for r in receipt['rows']}
        self.assertTrue({'GENERATED.json', 'real-sky/native-sky.js', 'presets/p.json', 'v1/index.html'} <= paths)
        self.assertEqual({r['kind'] for r in receipt['rows']}, {'pages', 'raw-pinned', 'raw-main'})
        self.assertIn('v1/.gitattributes', {r['path'] for r in receipt['notPublished']})

    def test_excluded_path_is_not_published_and_stays_identical(self):
        receipt = self.run_di(extra=['docs/rlgwo-execution/x/evidence.json', 'tests/_private.json'])
        self.assertEqual(receipt['verdict'], 'identical')
        reasons = {r['path']: r['reason'] for r in receipt['notPublished']}
        self.assertEqual(reasons['docs/rlgwo-execution/x/evidence.json'], '_config.yml exclude prefix')
        self.assertIn('tests/_private.json', reasons)
        self.assertNotIn(di.SITE + 'docs/rlgwo-execution/x/evidence.json', self.fetched)

    def test_changed_byte_is_a_named_mismatch(self):
        self.served[di.SITE + 'config.js'] = b'C'
        receipt = self.run_di()
        self.assertEqual(receipt['verdict'], 'mismatch')
        self.assertIn('config.js', receipt['reason'])

    def test_missing_published_file_is_a_mismatch(self):
        del self.served[di.SITE + 'v1/index.html']
        receipt = self.run_di()
        self.assertEqual(receipt['verdict'], 'mismatch')
        self.assertIn('v1/index.html (pages, absent)', receipt['reason'])

    def test_pinned_raw_route_mismatch(self):
        self.served[di.RAW + self.first + '/install.sh'] = b'other'
        self.assertEqual(self.run_di()['verdict'], 'mismatch')

    def test_http_error_is_inconclusive(self):
        self.served[di.SITE + 'index.html'] = lambda url: (503, None, 'HTTP 503')
        self.assertEqual(self.run_di()['verdict'], 'inconclusive')

    def test_build_in_progress_is_inconclusive_and_reads_nothing(self):
        self.builds = [{'status': 'building', 'commit': self.commit_sha}]
        receipt = self.run_di()
        self.assertEqual(receipt['verdict'], 'inconclusive')
        self.assertEqual(self.fetched, [])
        self.assertEqual({r['state'] for r in receipt['rows']} - {'skipped'}, {'not-read'})

    def test_wrong_commit_is_inconclusive_never_identical(self):
        receipt = self.run_di(commit=self.first)
        self.assertEqual(receipt['verdict'], 'inconclusive')
        self.assertIn('latest Pages build is for', receipt['reason'])

    def test_errored_build_is_inconclusive(self):
        self.builds = [{'status': 'errored', 'commit': self.commit_sha}]
        receipt = self.run_di()
        self.assertEqual((receipt['verdict'], receipt['states'][-1]), ('inconclusive', 'errored'))

    def test_no_api_is_inconclusive(self):
        self.builds = [None]
        self.assertEqual(self.run_di()['verdict'], 'inconclusive')

    def test_bounded_wait_reaches_the_build(self):
        self.builds = [{'status': 'building', 'commit': self.commit_sha}, {'status': 'built', 'commit': self.commit_sha}]
        self.assertEqual(self.run_di(wait_build=120)['verdict'], 'identical')

    def test_cdn_retry_window_recovers_and_records_attempts(self):
        calls = []

        def stale(url):
            calls.append(url)
            return (200, b'old', None) if len(calls) == 1 else (200, self.files['index.html'], None)
        self.served[di.SITE + 'index.html'] = stale
        receipt = self.run_di(retry_window=60)
        self.assertEqual(receipt['verdict'], 'identical')
        row = next(r for r in receipt['rows'] if r['path'] == 'index.html')
        self.assertEqual(len(row['attempts']), 2)
        self.assertIn('?delivery-identity=', row['attempts'][1]['url'])
        self.served[di.SITE + 'index.html'] = lambda url: (200, b'old', None)
        self.assertEqual(self.run_di(retry_window=60)['verdict'], 'mismatch')

    def test_build_changing_during_readback_is_inconclusive(self):
        self.builds = [{'status': 'built', 'commit': self.commit_sha}, {'status': 'building', 'commit': '3' * 40}]
        self.assertEqual(self.run_di()['verdict'], 'inconclusive')

    def test_unpinned_main_route_skipped_when_main_advanced(self):
        self.main = '4' * 40
        receipt = self.run_di()
        self.assertEqual(receipt['verdict'], 'identical')
        self.assertEqual(next(r for r in receipt['rows'] if r['kind'] == 'raw-main')['state'], 'skipped')

    def test_bad_input_is_an_instrument_error(self):
        with self.assertRaises(di.InstrumentError):
            self.run_di(commit=self.commit_sha[:8])
        with self.assertRaises(di.InstrumentError):
            self.run_di(site='https://example.com/')
        with self.assertRaises(di.InstrumentError):
            di.http_get('https://api.open-meteo.com/v1/forecast', 1, 10)

    def test_redirects_stay_inside_the_requested_origin(self):
        import urllib.request
        handler = di.SameOriginRedirect()
        site = urllib.request.Request(di.SITE + 'index.html')
        same = handler.redirect_request(site, None, 301, 'Moved', {}, di.SITE + 'index2.html')
        self.assertEqual(same.full_url, di.SITE + 'index2.html')
        relative = handler.redirect_request(site, None, 302, 'Found', {}, '/salah_widget/x.js')
        self.assertEqual(relative.full_url, 'https://theislampill.github.io/salah_widget/x.js')
        for target in ('https://example.com/index.html', 'http://theislampill.github.io/salah_widget/index.html',
                       'https://raw.githubusercontent.com/theislampill/salah_widget/main/install.sh',
                       'https://theislampill.github.io:8443/salah_widget/index.html'):
            with self.assertRaises(di.RedirectRefused, msg=target):
                handler.redirect_request(site, None, 302, 'Found', {}, target)
        raw = urllib.request.Request(di.RAW + 'main/install.sh')
        with self.assertRaises(di.RedirectRefused):
            handler.redirect_request(raw, None, 302, 'Found', {}, di.SITE + 'install.sh')

    def test_refused_redirect_is_inconclusive(self):
        class Opener:
            def open(self, request, timeout):
                raise di.RedirectRefused('redirect from ' + request.full_url + ' to https://example.com/x')
        status, data, error = di.http_get(di.SITE + 'index.html', 5, 100, opener=Opener())
        self.assertEqual((status, data), (None, None))
        self.assertTrue(error.startswith('redirect refused'))
        self.served[di.SITE + 'index.html'] = lambda url: (None, None, 'redirect refused: fixture')
        receipt = self.run_di()
        self.assertEqual(receipt['verdict'], 'inconclusive')
        self.assertEqual(next(r for r in receipt['rows'] if r['path'] == 'index.html')['state'], 'http-error')

    def test_final_url_off_origin_is_refused(self):
        class Response:
            status = 200
            def __enter__(self): return self
            def __exit__(self, *a): return False
            def geturl(self): return 'https://example.com/index.html'
            def read(self, n): return b''

        class Opener:
            def open(self, request, timeout): return Response()
        status, data, error = di.http_get(di.SITE + 'index.html', 5, 100, opener=Opener())
        self.assertEqual((status, data), (None, None))
        self.assertIn('leaves the requested origin', error)

    def test_bounds_are_enforced(self):
        with self.assertRaises(di.InstrumentError):
            self.run_di(limits={'maxFiles': 3})
        with self.assertRaises(di.InstrumentError):
            self.run_di(limits={'maxTotalBytes': 5})


class WorkflowGuards(unittest.TestCase):
    """G-06 static: least privilege, pinned actions, bounded steps, trigger semantics."""

    def text(self, name):
        return (ROOT / name).read_text(encoding='utf-8')

    def steps(self, text):
        jobs = text.split('\njobs:\n', 1)[1]
        return [block for block in re.split(r'\n(?=      - )', jobs) if block.lstrip().startswith('- ')]

    def job_blocks(self, text):
        jobs = text.split('\njobs:\n', 1)[1]
        return {match.group(1): match.group(2) for match in re.finditer(
            r'^  ([\w-]+):\n(.*?)(?=^  [\w-]+:\n|\Z)', jobs, re.M | re.S)}

    def job_runs(self, block, event, number):
        condition = re.search(r'^    if:\s*(.*?)\s*$', block, re.M)
        if condition is None:
            return True  # GitHub admits a job without an explicit condition.
        expression = condition.group(1)
        if expression.startswith('${{') and expression.endswith('}}'):
            expression = expression[3:-2].strip()
        for key, value in (('github.event_name', event), ('github.event.number', number)):
            expression = expression.replace(key, repr(value))
        expression = expression.replace('&&', ' and ').replace('||', ' or ')
        expression = re.sub(r'!(?!=)', ' not ', expression).strip()
        expression = re.sub(r'\btrue\b', 'True', expression)
        expression = re.sub(r'\bfalse\b', 'False', expression)
        parsed = ast.parse(expression, mode='eval')
        allowed = (ast.Expression, ast.BoolOp, ast.And, ast.Or, ast.Compare,
                   ast.Eq, ast.NotEq, ast.Constant, ast.UnaryOp, ast.Not)
        self.assertTrue(all(isinstance(node, allowed) for node in ast.walk(parsed)),
                        'unsupported workflow condition in the bounded trigger evaluator')
        return bool(eval(compile(parsed, '<workflow-condition>', 'eval'), {'__builtins__': {}}))

    def assert_windows_job_scope(self, text):
        jobs = self.job_blocks(text)
        self.assertIn('population', jobs)
        self.assertIn('controllers', jobs)
        for event, number, full, subset in (
                ('pull_request', 189, False, True),
                ('pull_request', 188, True, False),
                ('pull_request', 191, True, False),
                ('workflow_dispatch', None, True, False)):
            self.assertEqual(self.job_runs(jobs['population'], event, number), full,
                             (event, number, 'population'))
            self.assertEqual(self.job_runs(jobs['controllers'], event, number), subset,
                             (event, number, 'controllers'))

    def test_pr189_runs_only_the_commissioned_six_controller_job(self):
        self.assert_windows_job_scope(self.text(WORKFLOWS[2]))

    def test_wrong_or_missing_windows_job_gates_are_detected(self):
        original = self.text(WORKFLOWS[2])
        jobs = self.job_blocks(original)
        self.assertIn('controllers', jobs)
        for name, edit in (
                ('full gate removed', lambda text: re.sub(
                    r'(  population:\n)    if:[^\n]*\n', r'\1', text)),
                ('full gate reversed', lambda text: text.replace(
                    'github.event.number != 189', 'github.event.number == 189')),
                ('subset gate removed', lambda text: re.sub(
                    r'(  controllers:\n)    if:[^\n]*\n', r'\1', text)),
                ('wrong subset PR', lambda text: text.replace(
                    'github.event.number == 189', 'github.event.number == 188'))):
            with self.subTest(mutation=name):
                mutated = edit(original)
                self.assertNotEqual(mutated, original)
                with self.assertRaises(AssertionError):
                    self.assert_windows_job_scope(mutated)

    def test_guards(self):
        for name in WORKFLOWS:
            text = self.text(name)
            uses = re.findall(r'uses:\s*(\S+)', text)
            self.assertTrue(uses, name)
            for ref in uses:
                self.assertRegex(ref, r'^[\w.-]+/[\w.-]+@[0-9a-f]{40}$', name)
            self.assertNotIn('secrets.', text, name)
            self.assertNotRegex(text, r':\s*write\b', name)
            triggers = text.split('\non:', 1)[1].split('\npermissions:', 1)[0]
            self.assertNotRegex(triggers, r'\n  schedule:', name)
            self.assertEqual(text.count('actions/checkout@'), text.count('persist-credentials: false'), name)
            jobs = re.findall(r'\n  ([\w-]+):\n    (?:name|if|runs-on)', text)
            self.assertEqual(text.count('\n    timeout-minutes:'), len(jobs), name)
            for block in self.steps(text):
                self.assertIn('timeout-minutes:', block, name + ': ' + block.strip().splitlines()[0])
        self.assertIn('permissions:\n  contents: read\n\n', self.text(WORKFLOWS[0]))
        self.assertIn('permissions:\n  contents: read\n  pages: read\n\n', self.text(WORKFLOWS[1]))

    def test_gate_triggers_and_concurrency(self):
        text = self.text(WORKFLOWS[0])
        pull_request = text.split('\n  pull_request:\n', 1)[1].split('\n  push:', 1)[0]
        branches = re.search(r'^    branches: \[([^\]]+)\]$', pull_request, re.M)
        self.assertIsNotNone(branches)
        self.assertEqual({branch.strip().strip("'\"") for branch in branches.group(1).split(',')},
                         {'main', 'pro/r0028-coverage-checks-structured-20261201'})
        self.assertIn("branches: [main, 'claude/r002a-*']", text)
        self.assertIn('workflow_dispatch:', text)
        self.assertIn("cancel-in-progress: ${{ github.event_name == 'pull_request' }}", text)
        self.assertIn("github.event_name == 'pull_request' && 'pr' || github.sha", text)
        self.assertIn('github.event.pull_request.head.sha', text)
        for job in ('parity', 'suites', 'v1', 'pins'):
            self.assertIn('qualification_gate.py ' + job + ' ', text)
        self.assertNotIn('deploy', text.split('\njobs:\n', 1)[1].lower())

    def test_event_record_is_json_encoded(self):
        text = self.text(WORKFLOWS[1])
        step = text.split('- name: Record the triggering event', 1)[1].split('- uses:', 1)[0]
        self.assertIn('json.dump(', step)
        self.assertNotIn("printf '{", step)  # no shell-built JSON
        self.assertNotIn('${{', step.split('run: |', 1)[1])  # event fields only through env

    def test_readback_triggers(self):
        text = self.text(WORKFLOWS[1])
        self.assertIn('  page_build:\n', text)
        self.assertIn('  workflow_dispatch:\n', text)
        self.assertIn('git show "$GITHUB_SHA:tools/qualification/delivery_identity.py"', text)

    def test_windows_checkout_policy_precedes_every_checkout(self):
        text = self.text(WORKFLOWS[2])
        for name, job in self.job_blocks(text).items():
            with self.subTest(job=name):
                steps = self.steps('\njobs:\n  fixture:\n' + job)
                policy = next((block for block in steps if 'git config --global core.autocrlf false' in block), None)
                self.assertIsNotNone(policy, 'Each Windows VM needs canonical bytes before checkout')
                self.assertIn('git config --global core.eol lf', policy)
                self.assertIn('working-directory: ${{ github.workspace }}', policy)
                for checkout in re.finditer('uses: actions/checkout@', job):
                    self.assertLess(job.index(policy), checkout.start())

    def test_windows_outer_budget_does_not_relax_linux(self):
        windows = self.text(WORKFLOWS[2])
        self.assertIn('\n    timeout-minutes: 60\n', windows)
        population = next(block for block in self.steps(windows) if 'windows_qualification.ps1' in block)
        self.assertIn('timeout-minutes: 50', population)
        linux = self.text(WORKFLOWS[0]).split('\n  suites:\n', 1)[1].split('\n  v1:\n', 1)[0]
        self.assertIn('\n    timeout-minutes: 45\n', linux)
        self.assertIn('timeout-minutes: 35', linux)

    def test_windows_subset_retains_debug_outside_managed_temp(self):
        windows = self.text(WORKFLOWS[2])
        controllers = windows.split('\n  controllers:\n', 1)[1]
        destinations = dict(re.findall(r"\$env:(R0028_\w+) = Join-Path \$out '([^']+)'", controllers))
        self.assertEqual(destinations, {
            'R0028_NODE_EVIDENCE_OUTPUT': 'e/debug/node',
            'R0028_PYTHON_EVIDENCE_OUTPUT': 'e/debug/python',
            'R0028_FIXTURE_EVIDENCE_OUTPUT': 'e/debug/fixture',
        })
        self.assertIn('path: ${{ runner.temp }}/r28/', controllers)


_WINDOWS_COMPARISON_HELPER = ROOT / 'tools/cp9/windows_qualification.py'
_WINDOWS_COMPARISON_BASELINE_FAILURES = ['r0009-date-mutations', 'py-test_regression_ledger', 'vendor-scientific',
            'py-test_r0028_outcome_model', 'py-test_r0028_scientific_binding']


def _windows_comparison_prepared():
    return {'schema': 'salah-launch-preparation/1', 'status': 'verified', 'childAttempted': True, 'errors': [], 'paths': [
        {'role': role, 'expectedState': 'directory', 'observedType': 'directory',
         'existsAtLaunch': True, 'identityMatches': True}
        for role in ('workingDirectory', 'temporaryRoot', 'temporaryDirectory',
                     'runtimeChannel', 'runtimeEvents', 'runtimeCode', 'scientificResultsDirectory')]}


class WindowsPopulationComparisonTests(unittest.TestCase):
    """Synthetic CI admission controls; these receipts do not qualify a product population."""

    def setUp(self):
        if not _WINDOWS_COMPARISON_HELPER.is_file():
            self.fail('the Windows CI receipt comparison is not implemented')
        spec = importlib.util.spec_from_file_location('r002a_windows_population_comparison', _WINDOWS_COMPARISON_HELPER)
        self.module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.module)
        entries = [e for e in json.loads((ROOT / 'tests/expected-failures.json').read_bytes())['entries']
                   if e['status'] == 'active']
        names = sorted({e['command'] for e in entries} | set(_WINDOWS_COMPARISON_BASELINE_FAILURES))
        names += ['synthetic-command-' + str(i) for i in range(92 - len(names))]
        self.context = {'subjectHead': 'a' * 40, 'subjectTree': 'b' * 40,
                        'runnerSha256': 'c' * 64, 'populationSha256': 'd' * 64,
                        'ledgerSha256': 'e' * 64, 'expectedCommands': names,
                        'activeEntries': entries, 'qualificationRole': 'candidate',
                        'ledgerBlob': '1769bbf05cc2faff981d37974db6908392b33309'}
        rows = []
        for name in names:
            ledger = {k: [] for k in ('expectedFail', 'declaredNotExecuted', 'declaredIncomplete',
                      'unexpectedFail', 'unexpectedNotExecuted', 'unexpectedPass',
                      'notExecuted', 'notAdjudicated')}
            for e in entries:
                if e['command'] == name:
                    ledger['expectedFail' if e['kind'] == 'case-fail' else 'declaredNotExecuted'].append(
                        {'id': e['id'], 'case': e['case']})
            declared = bool(ledger['expectedFail'] or ledger['declaredNotExecuted'])
            rows.append({'name': name, 'status': 'PASS_WITH_DECLARED_FAILURES' if declared else 'PASS',
                         'exitCode': int(bool(ledger['expectedFail'])),
                         'execution': {'state': 'exited', 'returnCode': int(bool(ledger['expectedFail']))},
                         'output': {'complete': True}, 'ledger': ledger, 'launchPreparation': _windows_comparison_prepared()})
        self.scientific_path = (Path(tempfile.gettempdir()) / 'r002a-windows-comparison'
                                / 'receipt/scientific/results.json').resolve()
        self.scientific = {'complete': True, 'oracleUnchanged': True, 'status': 'FAIL',
                           'invocation': 'c34e7f5e-6788-4656-aa40-188a5a05e2d8',
                           'outputDirectory': str(self.scientific_path.parent), 'commands': [
            {'name': name, 'exitCode': code, 'execution': {'state': 'exited', 'returnCode': code},
             'launchPreparation': _windows_comparison_prepared()}
            for name, code in [('viewer-build', 0), ('scientific-js', 1), ('scientific-python', 0)]]}
        self.receipt = {'schema': 'salah-native-regressions/2', 'status': 'PASS_WITH_DECLARED_FAILURES',
                        'verdict': 'PASS_WITH_DECLARED_FAILURES (13)', 'sourceUnchanged': True,
                        'setupErrors': [], 'identity': {
                            'source': {'head': 'a' * 40, 'tree': 'b' * 40, 'available': True,
                                       'workingChanges': [], 'kind': 'git-tree-with-working-overlay'},
                            'runnerSha256': 'c' * 64,
                            'host': {'platform': 'Windows-10', 'python': '3.11.9', 'node': 'v24.14.0'}},
                        'population': {'sha256': 'd' * 64},
                        'ledger': {'sha256': 'e' * 64, 'active': 13,
                                   'capabilities': {'symlink-unavailable': True},
                                   'declared': sorted(e['id'] for e in entries)},
                        'plannedCommands': [{'name': name} for name in names], 'commands': rows}
        self.rebind_scientific()
        vendor = next(row for row in self.receipt['commands'] if row['name'] == 'vendor-scientific')
        vendor['output']['evidence'] = {'invocation': self.scientific['invocation']}

    def rebind_scientific(self):
        data = json.dumps(self.scientific).encode('utf-8')
        vendor = next(row for row in self.receipt['commands'] if row['name'] == 'vendor-scientific')
        vendor['output']['boundEvidence'] = [{'path': str(self.scientific_path),
                                             'sha256': hashlib.sha256(data).hexdigest()}]

    def compare(self, mode='candidate', code=3):
        return self.module.compare_receipt(self.receipt, self.context, mode, code,
                                           scientific_bytes=json.dumps(self.scientific).encode('utf-8'),
                                           scientific_path=self.scientific_path)

    def test_complete_candidate_is_admitted(self):
        result = self.compare()
        self.assertTrue(result['expectationMatched'], result)
        self.assertEqual(result['expectedCommandCount'], 92)
        self.assertEqual(result['subjectVerdict'], 'PASS_WITH_DECLARED_FAILURES (13)')
        self.assertEqual(result['comparisonProcessExitCode'], 0)

    @staticmethod
    def r0035_order(integrated):
        return integrated + ['real-sky-r0035-measurement', 'real-sky-r0035-joined-host',
                             'real-sky-r0035-mean', 'r0035-baseline-red', 'r0035-closure-campaign-controller']

    def use_r0035_population(self):
        expected = json.loads((ROOT / 'docs/state-contracts/R0028-windows-integrated-expected.json').read_bytes())
        integrated = [row['name'] for row in expected['commands']]
        names = self.r0035_order(integrated)
        existing = {row['name']: row for row in self.receipt['commands']}
        ordinary = existing['synthetic-command-0']
        self.context.update(expectedCommands=names, populationBlob='4364cdf85844f9f7c10ccc6925025083036c9c49',
                            populationSha256='a306d167be0d3c0d6296021f9979c2ed802c099f85a7406a00ade8df5bba2a99')
        self.receipt['population']['sha256'] = self.context['populationSha256']
        self.receipt['plannedCommands'] = [{'name': name} for name in names]
        self.receipt['commands'] = [existing[name] if name in existing else
                                    {**copy.deepcopy(ordinary), 'name': name} for name in names]

    def test_r0035_exact_order_and_manifest_are_admitted(self):
        self.use_r0035_population()
        result = self.compare()
        self.assertTrue(result['expectationMatched'], result)
        self.assertEqual(result['expectedCommandCount'], 97)

    def test_r0035_changed_order_or_manifest_is_refused(self):
        self.use_r0035_population()
        original_context, original_receipt = copy.deepcopy(self.context), copy.deepcopy(self.receipt)
        for change in ('substitution', 'reorder', 'truncation', 'other blob', 'other SHA-256'):
            with self.subTest(change=change):
                self.context, self.receipt = copy.deepcopy(original_context), copy.deepcopy(original_receipt)
                plan = self.context['expectedCommands']
                names = self.receipt['plannedCommands']
                rows = self.receipt['commands']
                if change == 'substitution':
                    plan[-1] = names[-1]['name'] = rows[-1]['name'] = 'unregistered-command'
                elif change == 'reorder':
                    for sequence in (plan, names, rows):
                        sequence[-2], sequence[-1] = sequence[-1], sequence[-2]
                elif change == 'truncation':
                    for sequence in (plan, names, rows):
                        sequence.pop()
                elif change == 'other blob':
                    self.context['populationBlob'] = '0' * 40
                else:
                    self.context['populationSha256'] = self.receipt['population']['sha256'] = '0' * 64
                self.assertFalse(self.compare()['expectationMatched'])

    def test_substituted_scientific_journal_is_refused(self):
        self.scientific['invocation'] = 'a34e7f5e-6788-4656-aa40-188a5a05e2d8'
        self.assertFalse(self.compare()['expectationMatched'])

    def test_required_runtime_and_scientific_roles_cannot_disappear(self):
        for role in ('runtimeChannel', 'runtimeEvents', 'runtimeCode', 'scientificResultsDirectory'):
            with self.subTest(role=role):
                prep = self.scientific['commands'][0]['launchPreparation']
                before = copy.deepcopy(prep['paths'])
                prep['paths'] = [p for p in prep['paths'] if p['role'] != role]
                self.rebind_scientific()
                self.assertFalse(self.compare()['expectationMatched'])
                prep['paths'] = before
        self.rebind_scientific()
        for name, role in [('synthetic-command-0', 'runtimeEvents'),
                           ('vendor-scientific', 'scientificResultsDirectory')]:
            row = next(row for row in self.receipt['commands'] if row['name'] == name)
            before = copy.deepcopy(row['launchPreparation']['paths'])
            row['launchPreparation']['paths'] = [p for p in before if p['role'] != role]
            self.assertFalse(self.compare()['expectationMatched'])
            row['launchPreparation']['paths'] = before

    def test_scientific_binding_path_hash_and_invocation_are_required(self):
        original = copy.deepcopy(self.scientific)
        for field, wrong in [('invocation', 'other'), ('outputDirectory', '/other/output')]:
            with self.subTest(field=field):
                self.scientific[field] = wrong
                self.rebind_scientific()
                self.assertFalse(self.compare()['expectationMatched'])
                self.scientific = copy.deepcopy(original)
        self.rebind_scientific()
        vendor = next(row for row in self.receipt['commands'] if row['name'] == 'vendor-scientific')
        vendor['output']['boundEvidence'][0]['path'] = '/other/results.json'
        self.assertFalse(self.compare()['expectationMatched'])

    def test_baseline_remains_a_failed_subject(self):
        self.context['subjectHead'] = 'f40a6f1cc7d9c837aed1b55abfd15e1398bbaca5'
        self.context['qualificationRole'] = 'baseline'
        self.context['ledgerBlob'] = '914d03fd9f32edec4184e8e2a1fdd2ea3721279f'
        self.receipt['identity']['source']['head'] = self.context['subjectHead']
        self.context['expectedCommands'].pop()
        self.receipt['plannedCommands'].pop()
        self.receipt['commands'].pop()
        self.receipt.update(status='FAIL', verdict='FAIL')
        for row in self.receipt['commands']:
            if row['name'] in _WINDOWS_COMPARISON_BASELINE_FAILURES:
                row.update(status='FAIL', exitCode=1, execution={'state': 'exited', 'returnCode': 1},
                           output={'complete': False})
                row['ledger'] = {k: [] for k in row['ledger']}
        hits = [h['id'] for row in self.receipt['commands'] for k in ('expectedFail', 'declaredNotExecuted')
                for h in row['ledger'][k]]
        self.receipt['ledger']['declared'] = sorted(hits)
        result = self.compare('baseline', 1)
        self.assertTrue(result['expectationMatched'], result)
        self.assertFalse(result['subjectQualified'])
        self.assertEqual(result['subjectVerdict'], 'FAIL')
        self.assertEqual(result['comparisonProcessExitCode'], 1)
        self.assertEqual(result['expectedCommandCount'], 91)
        self.receipt['commands'][-1]['status'] = 'FAIL'
        self.assertFalse(self.compare('baseline', 1)['expectationMatched'])

    def test_candidate_profile_cannot_borrow_the_baseline_count_or_ledger(self):
        original_context, original_receipt = copy.deepcopy(self.context), copy.deepcopy(self.receipt)
        for field, value in (
                ('qualificationRole', 'baseline'),
                ('ledgerBlob', '914d03fd9f32edec4184e8e2a1fdd2ea3721279f'),
                ('ledgerBlob', '0' * 40),
                ('subjectHead', 'f40a6f1cc7d9c837aed1b55abfd15e1398bbaca5')):
            with self.subTest(field=field, value=value):
                self.context = copy.deepcopy(original_context)
                self.receipt = copy.deepcopy(original_receipt)
                self.context[field] = value
                self.receipt['identity']['source']['head'] = self.context['subjectHead']
                self.assertFalse(self.compare()['expectationMatched'])
        self.context, self.receipt = original_context, original_receipt
        self.context['expectedCommands'].pop()
        self.receipt['plannedCommands'].pop()
        self.receipt['commands'].pop()
        self.assertFalse(self.compare()['expectationMatched'], 'a coordinated 91-row candidate is incomplete')

    def test_integrated_owner_expectations_match_the_actual_union(self):
        path = ROOT / 'docs/state-contracts/R0028-windows-integrated-expected.json'
        self.assertTrue(path.is_file(), 'integrated 92-command owner expectations are missing')
        expected = json.loads(path.read_bytes())
        manifest = json.loads((ROOT / 'tests/regression-population.json').read_bytes())
        with mock.patch.object(sys, 'path', [str(ROOT / 'tools/cp9'), *sys.path]):
            runner = runpy.run_path(str(ROOT / 'tools/cp9/run_native_regressions.py'))
        names = [row[0] for row in runner['build_plan'](ROOT, manifest=manifest)]
        integrated = [row['name'] for row in expected['commands']]
        self.assertEqual(len(integrated), expected['commandCount'])
        self.assertEqual(expected['commandCount'], 92)
        self.assertEqual(self.r0035_order(integrated), names)
        self.assertEqual(len(names), 97)
        self.assertEqual(len(set(names)), 97)
        self.assertEqual(expected['ledgerBlob'], '1769bbf05cc2faff981d37974db6908392b33309')
        aureole = next(row for row in expected['commands'] if row['name'] == 'real-sky-r0022-aureole-diagnostic')
        self.assertEqual((aureole['status'], aureole['exitCode'], aureole['declaredIds']), ('PASS', 0, []))
        self.assertEqual(expected['aggregateVerdict'], 'PASS_WITH_DECLARED_FAILURES (13)')
        self.assertEqual(expected['historicalBaseline']['commandCount'], 91)
        self.assertEqual(expected['historicalBaseline']['ledgerBlob'], '914d03fd9f32edec4184e8e2a1fdd2ea3721279f')

    def test_invalid_candidate_facts_are_refused(self):
        original = copy.deepcopy(self.receipt)
        edits = {
            'partial population': lambda r: r['commands'].pop(),
            'duplicate name': lambda r: r['commands'][-1].update(name=r['commands'][0]['name']),
            'wrong selected command': lambda r: r['commands'][-1].update(name='not-registered'),
            'unfinished command': lambda r: r['commands'][-1]['execution'].update(state='timed-out'),
            'incomplete evidence': lambda r: r['commands'][-1]['output'].update(complete=False),
            'setup error': lambda r: r['setupErrors'].append('missing prerequisite'),
            'source changed': lambda r: r.update(sourceUnchanged=False),
            'wrong head': lambda r: r['identity']['source'].update(head='f' * 40),
            'working overlay': lambda r: r['identity']['source']['workingChanges'].append({'path': 'changed'}),
            'wrong runner': lambda r: r['identity'].update(runnerSha256='f' * 64),
            'wrong manifest': lambda r: r['population'].update(sha256='f' * 64),
            'wrong ledger bytes': lambda r: r['ledger'].update(sha256='f' * 64),
            'symlinks available': lambda r: r['ledger']['capabilities'].update({'symlink-unavailable': False}),
            'unexpected failure': lambda r: r['commands'][-1]['ledger']['unexpectedFail'].append({'case': 'x'}),
            'missing declaration': lambda r: r['ledger']['declared'].pop(),
            'wrong declaration owner': lambda r: r['commands'][0]['ledger']['declaredNotExecuted'][0].update(case='other'),
            'nonterminal row status': lambda r: r['commands'][-1].update(status='NOT_APPLICABLE'),
        }
        for label, edit in edits.items():
            with self.subTest(label=label):
                self.receipt = copy.deepcopy(original)
                edit(self.receipt)
                self.assertFalse(self.compare()['expectationMatched'], label)
        self.receipt = original
        self.assertFalse(self.compare(code=0)['expectationMatched'])

    def test_missing_launch_preparation_is_refused(self):
        self.receipt['commands'][-1].pop('launchPreparation')
        self.assertFalse(self.compare()['expectationMatched'])

    def test_bad_launch_records_and_scientific_children_are_refused(self):
        for target in ('outer', 'scientific'):
            for field, value in [('status', 'refused'), ('childAttempted', False), ('errors', ['bad'])]:
                with self.subTest(target=target, field=field):
                    row = self.receipt['commands'][-1] if target == 'outer' else self.scientific['commands'][0]
                    original = copy.deepcopy(row['launchPreparation'])
                    row['launchPreparation'][field] = value
                    self.rebind_scientific()
                    self.assertFalse(self.compare()['expectationMatched'])
                    row['launchPreparation'] = original
            for field, value in [('existsAtLaunch', False), ('identityMatches', False), ('observedType', 'file')]:
                with self.subTest(target=target, field=field):
                    row = self.receipt['commands'][-1] if target == 'outer' else self.scientific['commands'][0]
                    original = copy.deepcopy(row['launchPreparation'])
                    row['launchPreparation']['paths'][0][field] = value
                    self.rebind_scientific()
                    self.assertFalse(self.compare()['expectationMatched'])
                    row['launchPreparation'] = original
        self.scientific['commands'][1]['exitCode'] = 7
        self.rebind_scientific()
        self.assertFalse(self.compare()['expectationMatched'])
        self.scientific['commands'][1]['exitCode'] = 1
        self.scientific['commands'].pop()
        self.rebind_scientific()
        self.assertFalse(self.compare()['expectationMatched'])

    def test_declared_row_exit_is_bound_to_its_exact_obligation(self):
        for name, wrong in [('native-test-glob', 1), ('r001d-mutations', 0)]:
            with self.subTest(name=name):
                row = next(row for row in self.receipt['commands'] if row['name'] == name)
                before = row['exitCode']
                row['exitCode'] = row['execution']['returnCode'] = wrong
                self.assertFalse(self.compare()['expectationMatched'])
                row['exitCode'] = row['execution']['returnCode'] = before

    def test_boolean_execution_codes_are_not_integer_exits(self):
        for target in ('outer', 'scientific'):
            with self.subTest(target=target):
                row = (next(row for row in self.receipt['commands'] if row['name'] == 'vendor-scientific')
                       if target == 'outer' else self.scientific['commands'][1])
                row['execution']['returnCode'] = True
                self.rebind_scientific()
                self.assertFalse(self.compare()['expectationMatched'])
                row['execution']['returnCode'] = 1

    def test_preparation_spends_from_the_runner_deadline(self):
        self.assertEqual(self.module.HELPER_BUDGET_SECONDS, 48 * 60)
        self.assertEqual(self.module.MAX_RUNNER_SECONDS, 45 * 60)
        self.assertEqual(self.module.FINALIZATION_RESERVE_SECONDS, 180)
        self.module.OPERATION_DEADLINE = 48 * 60
        with mock.patch.object(self.module.time, 'monotonic', return_value=300):
            self.assertEqual(self.module.remaining_timeout(45 * 60), 2400)
        with mock.patch.object(self.module.time, 'monotonic', return_value=2701):
            with self.assertRaises(TimeoutError):
                self.module.remaining_timeout(45 * 60)
            self.assertEqual(self.module.remaining_timeout(120, reserve=30), 120)

    def test_real_child_console_and_process_journal_are_preserved(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            script = root / 'tools/cp9/run_native_regressions.py'
            script.parent.mkdir(parents=True)
            script.write_text("import sys\nsys.stdout.buffer.write(b'actual child\\r\\n')\nsys.exit(3)\n")
            process = self.module.run_subject(root, root / 'receipt with spaces', root / 'console.log')
            self.assertEqual(process['returnCode'], 3)
            self.assertEqual(process['state'], 'finished')
            self.assertEqual(process['consoleErrors'], [])
            self.assertEqual((root / 'console.log').read_bytes(), b'actual child\r\n')
            self.assertEqual(json.loads((root / 'runner-process.json').read_bytes()), process)
            self.assertEqual(len(process['retentionDirectories']), 6)

    def test_real_debug_evidence_survives_managed_temp_retirement(self):
        from cp9 import runtime_evidence

        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            script = root / 'tools/cp9/run_native_regressions.py'
            script.parent.mkdir(parents=True)
            script.write_text(
                'import os\n'
                'from pathlib import Path\n'
                f'for key in {list(self.module.RETENTION_KEYS)!r}:\n'
                '    path = Path(os.environ[key])\n'
                '    path.mkdir(parents=True)\n'
                '    (path / "witness").write_bytes(key.encode("ascii"))\n',
                encoding='utf-8',
            )
            for leave_leak in (False, True):
                with self.subTest(leave_leak=leave_leak):
                    attempt = root / ('leak' if leave_leak else 'ordinary')
                    out = attempt / 'receipt with spaces'
                    out.mkdir(parents=True)
                    ownership = runtime_evidence.prepare_temporary_retirement(out, {})
                    process = self.module.run_subject(root, out, attempt / 'console.log')
                    self.assertEqual(process['returnCode'], 0)
                    leak = out / 'tmp' / 'unregistered'
                    if leave_leak:
                        leak.write_bytes(b'unknown data')
                    cleanup = runtime_evidence.cleanup_temporary_root(ownership)
                    self.assertEqual(cleanup['status'], 'refused' if leave_leak else 'cleaned', cleanup)
                    self.assertEqual(cleanup['residuals'], ['unregistered'] if leave_leak else [])
                    self.assertEqual((out / 'tmp').exists(), leave_leak)
                    if leave_leak:
                        self.assertEqual(leak.read_bytes(), b'unknown data')
                    for key, child in self.module.RETENTION_KEYS.items():
                        expected = out / 'e/debug' / child
                        self.assertEqual(Path(process['retentionDirectories'][key]), expected)
                        self.assertEqual((expected / 'witness').read_bytes(), key.encode('ascii'))


class WindowsCheckoutByteIdentityTests(unittest.TestCase):
    """Real Git checkouts, including normalization invisible to git status."""

    def setUp(self):
        spec = importlib.util.spec_from_file_location('r002a_windows_checkout_bytes', _WINDOWS_COMPARISON_HELPER)
        self.module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.module)
        self.temporary = tempfile.TemporaryDirectory(prefix='r002a-windows-bytes-')
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.control = self.root / 'control'
        self.control.mkdir()
        self.subject = self.root / 'subject with spaces'
        self.git(self.control, 'init')
        self.git(self.control, 'config', 'user.name', 'fixture')
        self.git(self.control, 'config', 'user.email', 'fixture@invalid')
        self.git(self.control, 'config', 'commit.gpgsign', 'false')
        self.git(self.control, 'config', 'core.autocrlf', 'false')
        self.git(self.control, 'config', 'core.eol', 'lf')
        self.original = b'first line\nsecond line\n'
        (self.control / 'source.txt').write_bytes(self.original)
        (self.control / 'empty.txt').write_bytes(b'')
        self.git(self.control, 'add', '--', 'source.txt', 'empty.txt')
        self.git(self.control, 'commit', '-m', 'fixture')
        self.head = self.git(self.control, 'rev-parse', 'HEAD').strip()
        self.git(self.control, 'worktree', 'add', '--detach', str(self.subject), self.head)

    def git(self, root, *args):
        # Deliberately do not use the module-level fixture helper, which forces
        # autocrlf=false and would conceal this Git-clean checkout counterexample.
        child = subprocess.run(['git', '-C', str(root), *args], check=True,
                               stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        return child.stdout.decode('utf-8')

    def scan(self, phase):
        scanner = getattr(self.module, 'verify_worktree_bytes', None)
        self.assertTrue(callable(scanner), 'raw Git-blob identity gate is missing')
        return scanner(self.subject, revision=self.head, phase=phase)

    def crlf_checkout(self):
        self.git(self.subject, 'config', 'core.autocrlf', 'true')
        (self.subject / 'source.txt').unlink()
        self.git(self.subject, 'checkout', 'HEAD', '--', 'source.txt')
        self.assertEqual((self.subject / 'source.txt').read_bytes(), self.original.replace(b'\n', b'\r\n'))
        self.assertEqual(self.git(self.subject, 'status', '--porcelain', '--untracked-files=all'), '')

    def test_canonical_linked_worktree_has_stable_pre_and_post_byte_identity(self):
        self.assertTrue((self.subject / '.git').is_file())
        before = self.scan('before-launch')
        after = self.scan('after-population')
        for observed in (before, after):
            self.assertEqual(observed['status'], 'verified')
            self.assertTrue(observed['complete'])
            self.assertEqual(observed['mismatches'], [])
            self.assertEqual(observed['regularFiles'], 2)
            self.assertEqual(observed['checkedFiles'], 2)
            self.assertEqual(observed['bytes'], len(self.original))
            self.assertGreaterEqual(observed['seconds'], 0)
        self.assertEqual(before['inventorySha256'], after['inventorySha256'])

    def test_git_clean_crlf_checkout_is_refused_before_launch(self):
        self.crlf_checkout()
        observed = self.scan('before-launch')
        self.assertEqual(observed['status'], 'refused')
        self.assertTrue(observed['complete'])
        self.assertEqual([row['path'] for row in observed['mismatches']], ['source.txt'])
        mismatch = observed['mismatches'][0]
        self.assertEqual(mismatch['expectedBlob'], self.git(self.subject, 'rev-parse', 'HEAD:source.txt').strip())
        actual = self.original.replace(b'\n', b'\r\n')
        self.assertEqual(mismatch['observedBlob'], hashlib.sha1(b'blob ' + str(len(actual)).encode() + b'\0' + actual).hexdigest())
        self.assertNotEqual(mismatch['expectedBlob'], mismatch['observedBlob'])

    def test_git_clean_crlf_refusal_precedes_subject_python_and_is_retained(self):
        self.crlf_checkout()
        audit_path = self.root / 'before.json'
        with mock.patch.object(self.module, 'git_byte_policy', return_value={'status': 'verified'}), \
                mock.patch.object(self.module, 'capture', wraps=self.module.capture) as captured:
            with self.assertRaisesRegex(RuntimeError, 'raw bytes differ from Git before launch'):
                self.module.inspect_subject(self.control, self.subject, self.head, byte_audit_path=audit_path)
        self.assertEqual(json.loads(audit_path.read_bytes())['status'], 'refused')
        self.assertFalse(any(call.args[0][0] == sys.executable for call in captured.call_args_list),
                         'subject Python must not execute before raw source bytes have been admitted')

    def test_git_clean_crlf_tampering_is_refused_after_population(self):
        before = self.scan('before-launch')
        self.assertEqual(before['status'], 'verified')
        self.crlf_checkout()
        after = self.scan('after-population')
        self.assertEqual(after['status'], 'refused')
        self.assertEqual(after['phase'], 'after-population')
        self.assertNotEqual(before['inventorySha256'], after['inventorySha256'])

    def test_missing_regular_source_is_a_source_refusal(self):
        (self.subject / 'source.txt').unlink()
        observed = self.scan('before-launch')
        self.assertEqual(observed['status'], 'refused')
        self.assertEqual(observed['mismatches'][0]['path'], 'source.txt')
        self.assertIn('FileNotFoundError', observed['mismatches'][0]['error'])

    def test_byte_scan_deadline_retains_a_refusal_receipt(self):
        self.module.OPERATION_DEADLINE = 100
        with mock.patch.object(self.module.time, 'monotonic', return_value=100):
            observed = self.scan('after-population')
        self.assertEqual(observed['status'], 'refused')
        self.assertFalse(observed['complete'])
        self.assertEqual(observed['checkedFiles'], 0)
        self.assertIn('TimeoutError', observed['errors'][0])

    def test_global_and_effective_git_policy_are_both_observed_and_required(self):
        with mock.patch.dict(os.environ, {'GIT_CONFIG_GLOBAL': str(self.root / 'global.gitconfig'),
                                          'GIT_CONFIG_NOSYSTEM': '1'}):
            self.git(self.control, 'config', '--global', 'core.autocrlf', 'false')
            self.git(self.control, 'config', '--global', 'core.eol', 'lf')
            policy = self.module.git_byte_policy(self.subject)
            self.assertEqual(policy['status'], 'verified')
            self.assertEqual(policy['global'], {'core.autocrlf': 'false', 'core.eol': 'lf'})
            self.assertEqual(policy['effective'], policy['global'])
            self.git(self.subject, 'config', 'core.autocrlf', 'true')
            policy = self.module.git_byte_policy(self.subject)
            self.assertEqual(policy['status'], 'refused')
            self.assertEqual(policy['global']['core.autocrlf'], 'false')
            self.assertEqual(policy['effective']['core.autocrlf'], 'true')
            self.git(self.subject, 'config', 'core.autocrlf', 'false')
            self.git(self.control, 'config', '--global', 'core.eol', 'crlf')
            policy = self.module.git_byte_policy(self.subject)
            self.assertEqual(policy['status'], 'refused')
            self.assertEqual(policy['global']['core.eol'], 'crlf')
            self.assertEqual(policy['effective']['core.eol'], 'lf')


if __name__ == '__main__':
    unittest.main()
