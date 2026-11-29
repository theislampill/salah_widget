"""Source controls with mocked process and PID-fd boundaries. No child is launched."""

from hashlib import sha256
import importlib.util
import json
import os
from pathlib import Path
import select
import signal
import stat
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest import mock


SOURCE = Path(__file__).resolve().with_name('pidfd-supervisor.py')
SPEC = importlib.util.spec_from_file_location('r0040_supervisor_unit_subject', SOURCE)
supervisor = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(supervisor)

BOOT = '12345678-1234-1234-1234-123456789abc'
NAMESPACE = 'time:[4321]'
NODE = '/synthetic/node'
BROWSER = '/synthetic/browser'
DRIVER_ROW = {'pid': 4242, 'ppid': 42, 'pgid': 4242, 'sid': 4242,
              'startTicks': 100, 'state': 'S'}
BROWSER_ROW = {'pid': 4243, 'ppid': 4242, 'pgid': 4243, 'sid': 4243,
               'startTicks': 200, 'state': 'S'}


class PidFdRetentionControls(unittest.TestCase):
    def check_retention(self, observed, should_retain):
        tracker = object.__new__(supervisor.OwnedProcesses)
        tracker.records, tracker.groups, tracker.pidfds, tracker.errors = {}, {}, {}, []
        tracker.pidfd_retained_at = {}
        tracker.pgid, tracker.boot_id = 42, BOOT
        tracker.event, tracker.events = mock.Mock(), mock.Mock()
        with (mock.patch.object(os, 'readlink', return_value=NODE),
              mock.patch.object(os, 'pidfd_open', return_value=413, create=True) as opened,
              mock.patch.object(supervisor, 'process_stat', **observed) as checked,
              mock.patch.object(os, 'close') as closed):
            tracker.record(DRIVER_ROW, 'spawned-driver')
            key = (4242, 100)
            tracker.event.assert_called_once_with('owned-process-observed', identity=tracker.records[key])
            opened.assert_called_once_with(4242)
            checked.assert_called_once_with(4242)
            self.assertEqual(tracker.pidfds, {key: 413} if should_retain else {})
            closed_before_teardown = closed.call_args_list.copy()
            tracker.close()
            closed.assert_called_once_with(413)
            self.assertEqual(closed_before_teardown, [] if should_retain else [mock.call(413)])

    def test_post_open_disappearance_closes_unretained_fd(self):
        self.check_retention({'side_effect': FileNotFoundError()}, False)

    def test_post_open_reused_identity_closes_unretained_fd_once(self):
        self.check_retention({'return_value': {**DRIVER_ROW, 'startTicks': 101}}, False)

    def test_matching_identity_retains_fd_until_teardown(self):
        self.check_retention({'return_value': DRIVER_ROW}, True)

    def test_close_failure_does_not_skip_another_retained_handle(self):
        tracker = object.__new__(supervisor.OwnedProcesses)
        tracker.pidfds, tracker.errors = {(4242, 100): 413, (4243, 200): 414}, []
        tracker.events = mock.Mock()
        with mock.patch.object(os, 'close', side_effect=[OSError('controlled close failure'), None]) as closed:
            tracker.close()
            self.assertEqual(closed.call_args_list, [mock.call(413), mock.call(414)])
        tracker.events.close.assert_called_once()
        self.assertEqual(tracker.errors, [{'stage': 'pidfd-close', 'pid': 4242, 'type': 'OSError'}])


@unittest.skipUnless(sys.platform == 'linux', 'Linux lease and monotonic semantics')
class RequiredWitnessControls(unittest.TestCase):
    def setUp(self):
        root = tempfile.TemporaryDirectory(prefix='r0040-witness-unit-')
        self.addCleanup(root.cleanup)
        self.root = Path(root.name).resolve()
        self.journal = self.root / 'journal'
        self.lease_path = self.root / 'lease.json'
        owner_path = self.root / 'owner.txt'
        owner = b'R0040 unit / PID 42 / 2026-01-01T00:00:00Z\n'
        owner_path.write_bytes(owner)
        self.request = {
            'runId': 'fixture-run', 'supervisorSha256': sha256(SOURCE.read_bytes()).hexdigest(),
            'commonLock': {'path': str(self.root), 'ownerFile': str(owner_path),
                           'ownerSha256': sha256(owner).hexdigest()},
            'expectedDriverExecutable': NODE,
        }
        identity = {k: v for k, v in BROWSER_ROW.items() if k != 'state'}
        identity.update(startTicks='200', executable=BROWSER, bootId=BOOT)
        self.lease = {
            'schema': 'r0040-portable-capability-lease/1', 'browserPid': 4243,
            'browserProcessIdentity': identity, 'supervisorPid': 42,
            'ownerSha256': sha256(owner).hexdigest(), 'released': False,
        }
        self.initial_bytes = (json.dumps(self.lease, indent=2) + '\n').encode()
        self.now = 10.00025
        self.rows = {}
        self.closed = []
        self.signals = []
        self.browser_namespace = NAMESPACE
        self.role_fds = {4242: 413, 4243: 414}
        self.child = SimpleNamespace(pid=4242, returncode=None, poll=lambda: self.child.returncode)

    def run_supervisor(self, active=None, after=None, before=None, sampled=None, after_signal=None):
        real_close, real_readlink, real_read_text = os.close, os.readlink, Path.read_text

        def close(fd):
            if fd in (413, 414):
                self.closed.append(fd)
            else:
                real_close(fd)

        def readlink(path, *args, **kwargs):
            path = os.fspath(path)
            if path == '/proc/4243/ns/time':
                if sampled:
                    sampled()
                return self.browser_namespace
            if path.endswith('/ns/time'):
                return NAMESPACE
            if path == '/proc/4242/exe':
                return NODE
            if path == '/proc/4243/exe':
                return BROWSER
            return real_readlink(path, *args, **kwargs)

        def read_text(path, *args, **kwargs):
            if path == Path('/proc/sys/kernel/random/boot_id'):
                return BOOT + '\n'
            return real_read_text(path, *args, **kwargs)

        def process_stat(pid):
            if pid not in self.rows:
                raise FileNotFoundError()
            return dict(self.rows[pid])

        def spawn(*args, **kwargs):
            self.rows = {4242: DRIVER_ROW, 4243: BROWSER_ROW}
            self.now += .002
            self.lease_path.write_bytes(self.initial_bytes)
            if before:
                before()
            return self.child

        def sleep(seconds):
            if active and active():
                self.now += seconds
                return
            self.rows = {}
            self.child.returncode = 0
            if self.lease_path.is_dir():
                self.lease_path.rmdir()
            self.lease_path.write_bytes((json.dumps({**self.lease, 'released': True}) + '\n').encode())
            if after:
                after()

        def pidfd_open(pid):
            if pid not in self.role_fds:
                raise ProcessLookupError()
            return self.role_fds[pid]

        def send_signal(fd, sig):
            self.signals.append((fd, sig))
            if after_signal:
                after_signal()

        with (mock.patch.object(supervisor, 'become_subreaper'),
              mock.patch.object(supervisor, 'scan_processes', side_effect=lambda: (self.rows, [])),
              mock.patch.object(supervisor, 'process_stat', side_effect=process_stat),
              mock.patch.object(supervisor, 'read_json', side_effect=AssertionError('legacy lease reader')),
              mock.patch.object(supervisor.subprocess, 'Popen', side_effect=spawn),
              mock.patch.object(os, 'getpid', return_value=42), mock.patch.object(os, 'getpgrp', return_value=42),
              mock.patch.object(os, 'close', side_effect=close),
              mock.patch.object(os, 'readlink', side_effect=readlink),
              mock.patch.object(os, 'pidfd_open', side_effect=pidfd_open, create=True),
              mock.patch.object(os, 'waitpid', side_effect=ChildProcessError()),
              mock.patch.object(Path, 'read_text', new=read_text),
              mock.patch.object(select, 'poll', return_value=mock.Mock(poll=mock.Mock(return_value=[]))),
              mock.patch.object(signal, 'signal', return_value=signal.SIG_DFL),
              mock.patch.object(signal, 'pidfd_send_signal', side_effect=send_signal, create=True),
              mock.patch.object(supervisor.time, 'monotonic', side_effect=lambda: self.now),
              mock.patch.object(supervisor.time, 'sleep', side_effect=sleep)):
            report = supervisor.supervise([NODE], self.root, self.journal, self.lease_path,
                                          BROWSER, deadline_seconds=1.0005,
                                          initial_witness=self.request)
            if after_signal is None:
                self.assertEqual(self.signals, [])
            return report

    def test_publishes_exact_initial_snapshot_once_with_original_clock(self):
        first = []

        def capture_original():
            first.append((self.journal / 'initial-witness.json').read_bytes())
            return len(first) == 1

        report = self.run_supervisor(active=capture_original)
        self.assertTrue(report['cleanTerminal'], report['failures'])
        final_bytes = (self.journal / 'initial-witness.json').read_bytes()
        self.assertEqual(first, [final_bytes, final_bytes])
        witness = json.loads(final_bytes)
        self.assertEqual(witness['schema'], 'r0040-supervisor-initial-witness/1')
        self.assertEqual(witness['clockId'], f'linux:CLOCK_MONOTONIC:{BOOT}:{NAMESPACE}')
        self.assertEqual(witness['startedMonotonicSeconds'], 10.00025)
        self.assertEqual(witness['budgetSeconds'], 1.0005)
        self.assertEqual((witness['startedMonotonicMs'], witness['deadlineMonotonicMs']), (10001, 11000))
        self.assertAlmostEqual(witness['witnessedMonotonicSeconds'], 10.00225)
        self.assertIs(witness['driverBound'], True)
        self.assertIs(witness['browserBound'], True)
        self.assertEqual(witness['driver']['pid'], 4242)
        self.assertEqual(witness['browser']['startTicks'], '200')
        self.assertEqual((self.journal / 'initial-lease.json').read_bytes(), self.initial_bytes)
        self.assertEqual(witness['initialLease']['sha256'], sha256(self.initial_bytes).hexdigest())
        self.assertEqual(report['initialLease'], witness['initialLease'])
        self.assertEqual(report['initialWitness']['sha256'], sha256(final_bytes).hexdigest())
        self.assertEqual(report['initialWitnessStatus'], 'published-in-window')
        self.assertCountEqual(self.closed, [413, 414])

    def test_nonregular_lease_refused_in_active_and_final_censuses(self):
        def make_nonregular():
            self.lease_path.unlink()
            self.lease_path.mkdir()

        report = self.run_supervisor(before=make_nonregular, after=make_nonregular)
        self.assertFalse(report['cleanTerminal'])
        self.assertTrue(report['allObservedOwnedProcessesAbsent'])
        self.assertIn('NonregularLease', {failure['type'] for failure in report['failures']})
        self.assertFalse((self.journal / 'initial-witness.json').exists())
        self.assertCountEqual(self.closed, [413, 414])

    def test_short_reads_bound_growth_on_the_open_descriptor(self):
        self.lease_path.write_bytes(b'{}')
        ordinary_read, ordinary_fstat = os.read, os.fstat
        total = 0

        def grow_after_descriptor_check(fd):
            original = ordinary_fstat(fd)
            self.assertTrue(stat.S_ISREG(original.st_mode))
            self.lease_path.write_bytes(b' ' * (supervisor.LEASE_LIMIT + 8192))
            return original

        def short_read(fd, requested):
            nonlocal total
            self.assertLessEqual(total + requested, supervisor.LEASE_LIMIT + 1)
            raw = ordinary_read(fd, min(requested, 8192))
            total += len(raw)
            return raw

        with (mock.patch.object(os, 'fstat', side_effect=grow_after_descriptor_check),
              mock.patch.object(os, 'read', side_effect=short_read),
              mock.patch.object(os, 'close', wraps=os.close) as closed):
            with self.assertRaisesRegex(ValueError, 'OversizeLease'):
                supervisor._read_required_lease(self.lease_path)
            closed.assert_called_once()
        self.assertEqual(total, 65537)

    def test_fifo_is_opened_nonblocking_and_rejected_before_read(self):
        os.mkfifo(self.lease_path)
        ordinary_open = os.open

        def open_guard(path, flags):
            self.assertEqual(Path(path), self.lease_path)
            self.assertTrue(flags & os.O_NONBLOCK)
            self.assertTrue(flags & os.O_NOFOLLOW)
            self.assertTrue(flags & os.O_CLOEXEC)
            return ordinary_open(path, flags)

        with (mock.patch.object(os, 'open', side_effect=open_guard),
              mock.patch.object(os, 'read', side_effect=AssertionError('nonregular read')),
              mock.patch.object(os, 'close', wraps=os.close) as closed):
            with self.assertRaisesRegex(ValueError, 'NonregularLease'):
                supervisor._read_required_lease(self.lease_path)
            closed.assert_called_once()

    def test_witness_archives_parsed_bytes_even_if_mutable_lease_is_replaced(self):
        replacement = self.root / 'replacement.json'
        replacement.write_text(json.dumps({**self.lease, 'acquiredUtc': 'later-path-bytes'}))

        def replace_after_sample():
            replacement.replace(self.lease_path)

        report = self.run_supervisor(sampled=replace_after_sample)
        self.assertTrue(report['cleanTerminal'], report['failures'])
        self.assertEqual((self.journal / 'initial-lease.json').read_bytes(), self.initial_bytes)
        self.assertEqual(json.loads((self.journal / 'initial-witness.json').read_bytes())['initialLease']['sha256'],
                         sha256(self.initial_bytes).hexdigest())

    def test_truncated_json_completes_on_a_later_active_tick_with_the_same_start(self):
        attempts = []

        def restore_once():
            if attempts:
                return False
            self.assertFalse((self.journal / 'initial-witness.json').exists())
            attempts.append(True)
            self.lease_path.write_bytes(self.initial_bytes)
            return True

        report = self.run_supervisor(before=lambda: self.lease_path.write_bytes(b'{"released": fal'), active=restore_once)
        self.assertTrue(report['cleanTerminal'], report['failures'])
        witness = json.loads((self.journal / 'initial-witness.json').read_bytes())
        self.assertEqual(witness['startedMonotonicSeconds'], 10.00025)
        self.assertAlmostEqual(witness['witnessedMonotonicSeconds'], 10.10225)

    def test_valid_lease_cannot_erase_earlier_contradictory_binding(self):
        attempts = []

        def restore_once():
            if attempts:
                return False
            attempts.append(True)
            self.lease_path.write_bytes(self.initial_bytes)
            return True

        def wrong_owner():
            self.lease_path.write_text(json.dumps({**self.lease, 'ownerSha256': '0' * 64}))

        report = self.run_supervisor(before=wrong_owner, active=restore_once)
        self.assertFalse(report['cleanTerminal'])
        self.assertIn('InvalidWitnessLeaseBinding', {failure['type'] for failure in report['failures']})
        self.assertIsNone(report['initialWitness'])
        self.assertFalse((self.journal / 'initial-witness.json').exists())

    def test_already_published_witness_survives_nonregular_terminal_lease(self):
        initial = {}

        def save_then_close():
            for name in ('initial-witness.json', 'initial-lease.json'):
                initial[name] = (self.journal / name).read_bytes()
            return False

        def replace_terminal_lease():
            self.lease_path.unlink()
            self.lease_path.mkdir()

        report = self.run_supervisor(active=save_then_close, after=replace_terminal_lease)
        self.assertFalse(report['cleanTerminal'])
        self.assertTrue(report['allObservedOwnedProcessesAbsent'])
        self.assertIn('NonregularLease', {failure['type'] for failure in report['failures']})
        for name, raw in initial.items():
            self.assertEqual((self.journal / name).read_bytes(), raw)
        self.assertEqual(report['initialWitness']['sha256'], sha256(initial['initial-witness.json']).hexdigest())
        self.assertCountEqual(self.closed, [413, 414])

    def check_initial_artifact_damage(self, artifact, damage, expected_failure):
        files = {'initialWitness': self.journal / 'initial-witness.json',
                 'initialLease': self.journal / 'initial-lease.json'}
        original = {}
        damaged = files[artifact]

        def damage_after_issuance():
            for key, path in files.items():
                original[key] = path.read_bytes()
            damage(damaged)

        report = self.run_supervisor(after=damage_after_issuance)
        self.assertFalse(report['cleanTerminal'])
        self.assertEqual(report['initialWitnessStatus'], 'published-in-window')
        self.assertTrue(report['allObservedOwnedProcessesAbsent'])
        self.assertEqual(report['driverReturnCode'], 0)
        self.assertCountEqual(self.closed, [413, 414])
        stage = 'initial-witness-integrity' if artifact == 'initialWitness' else 'initial-lease-integrity'
        self.assertIn({'stage': stage, 'type': expected_failure}, report['failures'])
        for key, path in files.items():
            self.assertEqual(report[key], {'path': str(path), 'bytes': len(original[key]),
                                           'sha256': sha256(original[key]).hexdigest()})
            if key != artifact:
                self.assertEqual(path.read_bytes(), original[key])
        return damaged, original[artifact]

    def check_changed_artifact(self, artifact):
        def replace_same_length(path):
            path.write_bytes(b' ' * path.stat().st_size)

        path, original = self.check_initial_artifact_damage(artifact, replace_same_length, 'ContentMismatch')
        self.assertEqual(path.read_bytes(), b' ' * len(original))

    def check_deleted_artifact(self, artifact):
        path, _ = self.check_initial_artifact_damage(artifact, Path.unlink, 'FileNotFoundError')
        self.assertFalse(path.exists())

    def check_nonregular_artifact(self, artifact):
        def replace_with_directory(path):
            path.unlink()
            path.mkdir()

        path, _ = self.check_initial_artifact_damage(artifact, replace_with_directory, 'NonregularArtifact')
        self.assertTrue(path.is_dir())

    def check_unreadable_artifact(self, artifact):
        ordinary_open = os.open
        unavailable = set()

        def open_unless_unavailable(path, flags, *args, **kwargs):
            if Path(path) in unavailable:
                raise PermissionError('controlled terminal artifact read failure')
            return ordinary_open(path, flags, *args, **kwargs)

        with mock.patch.object(os, 'open', side_effect=open_unless_unavailable):
            path, original = self.check_initial_artifact_damage(artifact, unavailable.add, 'PermissionError')
        self.assertEqual(path.read_bytes(), original)

    def test_terminal_refuses_changed_initial_witness(self):
        self.check_changed_artifact('initialWitness')

    def test_terminal_refuses_changed_initial_lease(self):
        self.check_changed_artifact('initialLease')

    def test_terminal_refuses_deleted_initial_witness(self):
        self.check_deleted_artifact('initialWitness')

    def test_terminal_refuses_deleted_initial_lease(self):
        self.check_deleted_artifact('initialLease')

    def test_terminal_refuses_nonregular_initial_witness(self):
        self.check_nonregular_artifact('initialWitness')

    def test_terminal_refuses_nonregular_initial_lease(self):
        self.check_nonregular_artifact('initialLease')

    def test_terminal_refuses_unreadable_initial_witness(self):
        self.check_unreadable_artifact('initialWitness')

    def test_terminal_refuses_unreadable_initial_lease(self):
        self.check_unreadable_artifact('initialLease')

    def test_cleanup_signal_ticks_use_bounded_reader_and_never_issue(self):
        def cross_deadline():
            self.lease_path.unlink(missing_ok=True)
            if not self.lease_path.is_dir():
                self.lease_path.mkdir()
            self.now = 12
            return True

        def finish_after_controlled_signal():
            self.rows = {}
            self.child.returncode = -int(signal.SIGTERM)

        report = self.run_supervisor(before=self.lease_path.unlink, active=cross_deadline,
                                     after_signal=finish_after_controlled_signal)
        self.assertTrue(report['deadlineExceeded'])
        self.assertTrue(report['cleanupIntervention'])
        self.assertTrue(report['allObservedOwnedProcessesAbsent'])
        self.assertEqual(self.signals, [(413, signal.SIGTERM)])
        self.assertIn('NonregularLease', {failure['type'] for failure in report['failures']})
        self.assertFalse((self.journal / 'initial-witness.json').exists())
        self.assertCountEqual(self.closed, [413, 414])

    def test_missing_browser_descriptor_cannot_become_positive(self):
        del self.role_fds[4243]
        report = self.run_supervisor()
        self.assertFalse(report['cleanTerminal'])
        self.assertIsNone(report['initialWitness'])
        self.assertTrue(report['allObservedOwnedProcessesAbsent'])
        self.assertEqual(self.closed, [413])

    def test_requires_same_observed_role_time_namespace(self):
        self.browser_namespace = 'time:[9999]'
        report = self.run_supervisor()
        self.assertFalse(report['cleanTerminal'])
        self.assertIn('WitnessRoleClockNamespaceChanged', {failure['type'] for failure in report['failures']})
        self.assertIsNone(report['initialWitness'])

    def test_late_visibility_retains_exact_negative_witness_bytes(self):
        ordinary_link = os.link

        def link_and_cross_window(source, target, **kwargs):
            ordinary_link(source, target, **kwargs)
            if target == self.journal / 'initial-witness.json':
                self.now = 12

        def finish_at_cutoff():
            self.rows = {}
            self.child.returncode = -int(signal.SIGTERM)
            self.lease_path.write_text(json.dumps({**self.lease, 'released': True}))

        with mock.patch.object(os, 'link', side_effect=link_and_cross_window):
            report = self.run_supervisor(after_signal=finish_at_cutoff)
        raw = (self.journal / 'initial-witness.json').read_bytes()
        self.assertEqual(report['initialWitnessStatus'], 'late-published')
        self.assertEqual(report['initialWitness']['sha256'], sha256(raw).hexdigest())
        self.assertIn('WitnessPublishedAfterWindow', {failure['type'] for failure in report['failures']})
        self.assertTrue(report['deadlineExceeded'])
        self.assertFalse(report['cleanTerminal'])
        self.assertAlmostEqual(json.loads(raw)['witnessedMonotonicSeconds'], 10.00225)

    def test_witness_preparation_does_not_publish_after_original_cutoff(self):
        ordinary_fsync = os.fsync
        flushes = []

        def flush_and_cross_window(fd):
            ordinary_fsync(fd)
            flushes.append(True)
            if len(flushes) == 2:
                self.now = 12

        def finish_at_cutoff():
            self.rows = {}
            self.child.returncode = -int(signal.SIGTERM)
            self.lease_path.write_text(json.dumps({**self.lease, 'released': True}))

        with mock.patch.object(os, 'fsync', side_effect=flush_and_cross_window):
            report = self.run_supervisor(after_signal=finish_at_cutoff)
        self.assertTrue(report['deadlineExceeded'])
        self.assertFalse(report['cleanTerminal'])
        self.assertEqual(report['initialWitnessStatus'], 'not-published')
        self.assertIn('WitnessExpiredBeforePublication', {failure['type'] for failure in report['failures']})
        self.assertFalse((self.journal / 'initial-witness.json').exists())
        self.assertEqual((self.journal / 'initial-lease.json').read_bytes(), self.initial_bytes)

    def test_run_id_supplied_initially_must_remain_in_terminal_lease(self):
        self.lease['runId'] = self.request['runId']
        self.initial_bytes = json.dumps(self.lease).encode()

        def omit_run_id():
            terminal = {**self.lease, 'released': True}
            terminal.pop('runId')
            self.lease_path.write_text(json.dumps(terminal))

        report = self.run_supervisor(after=omit_run_id)
        self.assertIsNotNone(report['initialWitness'])
        self.assertFalse(report['cleanTerminal'])
        self.assertIn('WitnessLeaseRunIdChanged', {row['type'] for row in report['failures']})

    def test_collision_never_replaces_or_claims_existing_witness(self):
        final = self.journal / 'initial-witness.json'
        existing = b'pre-existing bytes\n'
        report = self.run_supervisor(before=lambda: final.write_bytes(existing))
        self.assertFalse(report['cleanTerminal'])
        self.assertIn('FileExistsError', {failure['type'] for failure in report['failures']})
        self.assertIsNone(report['initialWitness'])
        self.assertEqual(final.read_bytes(), existing)


if __name__ == '__main__':
    unittest.main(verbosity=2)
