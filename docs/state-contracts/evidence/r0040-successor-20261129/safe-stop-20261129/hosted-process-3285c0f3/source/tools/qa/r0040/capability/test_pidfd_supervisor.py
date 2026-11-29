#!/usr/bin/env python3
"""Synthetic PID-fd ownership controls; no browser or product is launched.

A short Python process tree stands in for the detached browser session.
The test output parent is explicit and must not contain prior control output.
"""
import importlib.util
import hashlib
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from unittest import mock

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('pidfd_supervisor', HERE / 'pidfd-supervisor.py')
supervisor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(supervisor)
OUTPUT = Path(os.environ.get('R0040_SUPERVISOR_TEST_OUTPUT', HERE / 'supervisor-control-output'))


class SupervisionControls(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        OUTPUT.mkdir()

    def folder(self, name):
        out = OUTPUT / name
        out.mkdir()
        return out


    def test_initial_witness_binds_live_processes_and_original_files(self):
        """Real Linux processes and PID fds, with Python in both synthetic roles."""
        out = self.folder('initial-witness')
        executable = str(Path(sys.executable).resolve())
        source_hash = hashlib.sha256((HERE / 'pidfd-supervisor.py').read_bytes()).hexdigest()
        lock = out / 'synthetic-lock'
        lock.mkdir()
        owner = f'R0040 synthetic-witness-control / PID {os.getpid()} / {supervisor.utc()}\n'.encode()
        (lock / 'owner.txt').write_bytes(owner)
        owner_hash = hashlib.sha256(owner).hexdigest()
        driver = '''import hashlib,json,os,pathlib,subprocess,sys,time
out = pathlib.Path.cwd()
browser = subprocess.Popen([sys.executable, '-c', 'import sys; sys.stdin.buffer.read()'], stdin=subprocess.PIPE)
def write_lease(value):
    temporary = out / 'lease.pending'
    temporary.write_text(json.dumps(value) + '\\n')
    os.replace(temporary, out / 'lease.json')
try:
    raw = pathlib.Path(f'/proc/{browser.pid}/stat').read_text()
    fields = raw[raw.rfind(')') + 2:].split()
    identity = {'pid': browser.pid, 'ppid': int(fields[1]), 'pgid': int(fields[2]),
                'sid': int(fields[3]), 'startTicks': fields[19],
                'bootId': pathlib.Path('/proc/sys/kernel/random/boot_id').read_text().strip(),
                'executable': os.readlink(f'/proc/{browser.pid}/exe')}
    lease = {'schema': 'r0040-portable-capability-lease/1', 'runId': 'synthetic-live-initial',
             'supervisorPid': os.getppid(), 'ownerSha256': sys.argv[1],
             'browserPid': browser.pid, 'browserProcessIdentity': identity, 'released': False}
    write_lease(lease)
    witness_path = out / 'journal' / 'initial-witness.json'
    until = time.monotonic() + 4
    while not witness_path.exists():
        if time.monotonic() >= until:
            raise RuntimeError('No initial witness observed within the synthetic driver wait')
        time.sleep(.01)
    witness_bytes = witness_path.read_bytes()
    witness = json.loads(witness_bytes)
    observed = {'readMonotonicSeconds': time.monotonic(), 'browserProcessIdentity': identity,
                'witnessSha256': hashlib.sha256(witness_bytes).hexdigest()}
    (out / 'driver-observed-witness.json').write_text(json.dumps(observed) + '\\n')
finally:
    browser.stdin.close()
    browser.wait(timeout=1)
lease['released'] = True
write_lease(lease)
'''
        (out / 'driver.py').write_text(driver)
        before = time.monotonic()
        result = supervisor.supervise(
            [executable, str(out / 'driver.py'), owner_hash], out, out / 'journal',
            out / 'lease.json', executable, deadline_seconds=8, term_seconds=5,
            kill_seconds=5, initial_witness={
                'runId': 'synthetic-live-initial', 'supervisorSha256': source_hash,
                'expectedDriverExecutable': executable,
                'commonLock': {'path': str(lock), 'ownerFile': str(lock / 'owner.txt'),
                               'ownerSha256': owner_hash}})
        after = time.monotonic()
        self.assertTrue(result['cleanTerminal'], result)
        self.assertEqual(result['failures'], [])
        self.assertFalse(result['cleanupIntervention'])
        self.assertEqual(result['initialWitnessStatus'], 'published-in-window')
        witness = json.loads((out / 'journal' / 'initial-witness.json').read_bytes())
        initial_lease = json.loads((out / 'journal' / 'initial-lease.json').read_bytes())
        final_lease = json.loads((out / 'lease.json').read_bytes())
        observed = json.loads((out / 'driver-observed-witness.json').read_bytes())
        for field in ('initialWitness', 'initialLease'):
            actual = Path(result[field]['path']).read_bytes()
            self.assertEqual(len(actual), result[field]['bytes'])
            self.assertEqual(hashlib.sha256(actual).hexdigest(), result[field]['sha256'])
        self.assertEqual(result['initialLease'], witness['initialLease'])
        self.assertEqual(result['initialWitness']['sha256'], observed['witnessSha256'])
        self.assertEqual(witness['supervisorSha256'], source_hash)
        self.assertEqual(witness['supervisorPid'], os.getpid())
        self.assertEqual(witness['driver']['ppid'], os.getpid())
        self.assertEqual(witness['browser']['ppid'], witness['driver']['pid'])
        self.assertNotEqual(witness['driver']['pid'], witness['browser']['pid'])
        self.assertEqual(witness['driver']['executable'], executable)
        self.assertEqual(witness['browser'], observed['browserProcessIdentity'])
        self.assertEqual(initial_lease['browserProcessIdentity'], final_lease['browserProcessIdentity'])
        self.assertFalse(initial_lease['released'])
        self.assertTrue(final_lease['released'])
        boot = Path('/proc/sys/kernel/random/boot_id').read_text().strip()
        namespace = os.readlink('/proc/self/ns/time')
        self.assertEqual(witness['clockId'], f'linux:CLOCK_MONOTONIC:{boot}:{namespace}')
        self.assertLessEqual(before, witness['startedMonotonicSeconds'])
        self.assertLessEqual(witness['startedMonotonicSeconds'], witness['witnessedMonotonicSeconds'])
        self.assertLessEqual(witness['witnessedMonotonicSeconds'], observed['readMonotonicSeconds'])
        self.assertLessEqual(observed['readMonotonicSeconds'], after)
        self.assertLess(after, witness['startedMonotonicSeconds'] + witness['budgetSeconds'])
        self.assertEqual(witness['budgetSeconds'], 8)
        self.assertEqual((witness['termGraceMs'], witness['killVerificationMs']), (5000, 5000))
        for role in ('driver', 'browser'):
            self.assertTrue(witness[role + 'Bound'])
            self.assertLessEqual(witness['startedMonotonicSeconds'], witness[role + 'RetainedMonotonicSeconds'])
            self.assertLessEqual(witness[role + 'RetainedMonotonicSeconds'], witness['witnessedMonotonicSeconds'])
            self.assertFalse(Path(f"/proc/{witness[role]['pid']}").exists())
        self.assertEqual(result['remainingOwnedProcesses'], [])
        self.assertEqual(result['remainingLiveOwnedProcesses'], [])
        self.assertEqual((lock / 'owner.txt').read_bytes(), owner)


    def test_detached_browser_group_killed_without_touching_existing_child(self):
        out = self.folder('detached-group')
        sentinel = subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(60)'])
        grandchild = 'import signal,time; signal.signal(signal.SIGTERM,signal.SIG_IGN); time.sleep(60)'
        browser = '\n'.join([
            'import signal,subprocess,sys,time,pathlib',
            'signal.signal(signal.SIGTERM,signal.SIG_IGN)',
            f'grandchild=subprocess.Popen([sys.executable,"-c",{grandchild!r}])',
            'pathlib.Path("grandchild-pid.txt").write_text(str(grandchild.pid))',
            'time.sleep(60)',
        ])
        driver = '\n'.join([
            'import subprocess,sys,time,pathlib,json',
            f'browser=subprocess.Popen([sys.executable,"-c",{browser!r}],start_new_session=True)',
            'while not pathlib.Path("grandchild-pid.txt").exists(): time.sleep(.01)',
            'pathlib.Path("lease.json").write_text(json.dumps({"browserPid":browser.pid}))',
            'time.sleep(60)',
        ])
        (out / 'driver.py').write_text(driver + '\n')
        try:
            result = supervisor.supervise([sys.executable, str(out / 'driver.py')], out, out / 'journal',
                                          out / 'lease.json', Path(sys.executable).resolve(),
                                          deadline_seconds=.8, term_seconds=.2, kill_seconds=1)
            self.assertTrue(result['deadlineExceeded'])
            self.assertTrue(result['cleanupIntervention'])
            self.assertFalse(result['cleanTerminal'])
            self.assertTrue(result['allObservedOwnedProcessesAbsent'])
            self.assertEqual(result['remainingOwnedProcesses'], [])
            self.assertEqual(result['remainingLiveOwnedProcesses'], [])
            browser_pid = result['browserLeaseIdentity']['pid']
            self.assertNotEqual(browser_pid, result['driverPid'])
            self.assertEqual(result['browserLeaseIdentity']['pgid'], browser_pid)
            self.assertEqual(result['browserLeaseIdentity']['sid'], browser_pid)
            self.assertIn(browser_pid, {g['pgid'] for g in result['ownedGroups']})
            grandchild_pid = int((out / 'grandchild-pid.txt').read_text())
            self.assertIn(grandchild_pid, {p['pid'] for p in result['ownedProcesses']})
            self.assertNotIn(sentinel.pid, {p['pid'] for p in result['ownedProcesses']})
            self.assertIsNone(sentinel.poll(), 'Unrelated preexisting child must remain alive')
            self.assertFalse(Path(f'/proc/{browser_pid}').exists())
            self.assertFalse(Path(f'/proc/{grandchild_pid}').exists())
            events = [json.loads(line) for line in (out / 'journal/ownership-events.jsonl').read_text().splitlines()]
            self.assertTrue(any(e['event'] == 'owned-process-signaled' and e['pid'] == browser_pid
                                and e['signal'] == 'SIGKILL' and e['pidfd'] is True for e in events))
            unexpected = [f for f in result['failures'] if f['stage'] != 'whole-instrument-deadline']
            self.assertEqual(unexpected, [])
        finally:
            sentinel.terminate()
            sentinel.wait(timeout=5)


    def test_reused_pid_start_identity_is_not_equal(self):
        self.assertFalse(supervisor.identity_matches({'pid': 4242, 'startTicks': 200},
                                                     {'pid': 4242, 'startTicks': 100}))
        self.assertFalse(supervisor.identity_matches(None, {'pid': 4242, 'startTicks': 100}))
        self.assertTrue(supervisor.identity_matches({'pid': 4242, 'startTicks': 100},
                                                    {'pid': 4242, 'startTicks': 100}))


    def test_malformed_lease_does_not_interrupt_process_census(self):
        out = self.folder('malformed-lease')
        (out / 'lease.json').write_text('[]\n')
        tracker = supervisor.OwnedProcesses(out, out / 'lease.json', sys.executable)
        try:
            rows = tracker.tick()
            self.assertIsInstance(rows, dict)
            self.assertEqual(tracker.lease_parse_error, 'MalformedLeaseObject')
            self.assertIsNone(tracker.browser)
        finally:
            tracker.close()


    def test_vanished_or_reused_group_cannot_trigger_numeric_signal(self):
        out = self.folder('stale-group-race')
        tracker = supervisor.OwnedProcesses(out, out / 'lease.json', sys.executable)
        row = {'pid': 918273, 'startTicks': 100, 'pgid': 918273, 'sid': 918273,
               'ppid': tracker.pid, 'state': 'S'}
        tracker.records[(918273, 100)] = dict(row)
        tracker.groups[918273] = {'pgid': 918273, 'sid': 918273, 'leaderStartTicks': 100}
        tracker.tick = lambda: {918273: dict(row)}
        observations = []
        try:
            for scenario in ('vanished', 'reused'):
                with self.subTest(scenario=scenario):
                    state = mock.patch.object(supervisor, 'process_stat', side_effect=FileNotFoundError()) if scenario == 'vanished' else \
                        mock.patch.object(supervisor, 'process_stat', return_value={**row, 'startTicks': 200})
                    with state, mock.patch.object(os, 'killpg') as numeric_group, \
                            mock.patch.object(os, 'kill') as numeric_pid, \
                            mock.patch.object(signal, 'pidfd_send_signal') as pidfd_signal:
                        tracker.signal_all(signal.SIGKILL)
                        numeric_group.assert_not_called()
                        numeric_pid.assert_not_called()
                        pidfd_signal.assert_not_called()
                        observations.append({'scenario': scenario, 'numericGroupSignals': 0,
                                             'numericPidSignals': 0, 'pidfdSignals': 0})
            (out / 'probe.json').write_text(json.dumps({'scope': 'Synthetic no-signal race regression',
                                                       'observations': observations}, indent=2) + '\n')
        finally:
            tracker.close()



if __name__ == '__main__':
    unittest.main(verbosity=2)
