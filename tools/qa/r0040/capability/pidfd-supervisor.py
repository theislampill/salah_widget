#!/usr/bin/env python3
"""Path-free Linux owned-process supervision for an explicit caller command.

The retained helper definitions are byte-identical to the reviewed parent
artifact identified by extraction.json. Importing this module launches nothing.
There is no acquisition CLI and no Canvas-specific path or artifact policy here.
The caller supplies the command, working directory, journal, lease and executable.
"""
from __future__ import annotations

import ctypes
import json
import os
from pathlib import Path
import signal
import subprocess
import time

LIVE_EXCLUDED = {'Z', 'X', 'x'}


def utc():
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat()


def write_new(path, value):
    with Path(path).open('x', encoding='utf-8') as stream:
        json.dump(value, stream, indent=2, allow_nan=False)
        stream.write('\n')


def read_json(path, limit=16 * 1024 * 1024):
    path = Path(path)
    if path.stat().st_size > limit:
        raise ValueError('JSON member exceeds bounded size: ' + path.name)
    return json.loads(path.read_bytes())


def process_stat(pid):
    text = Path(f'/proc/{pid}/stat').read_text()
    fields = text[text.rfind(')') + 2:].split()
    return {'pid': int(pid), 'state': fields[0], 'ppid': int(fields[1]),
            'pgid': int(fields[2]), 'sid': int(fields[3]), 'startTicks': int(fields[19])}


def scan_processes():
    rows, errors = {}, []
    for entry in Path('/proc').iterdir():
        if not entry.name.isdecimal():
            continue
        try:
            row = process_stat(int(entry.name))
            rows[row['pid']] = row
        except (FileNotFoundError, ProcessLookupError):
            pass
        except (OSError, ValueError, IndexError) as error:
            errors.append({'pid': int(entry.name), 'type': type(error).__name__})
    return rows, errors


def identity_matches(row, recorded):
    return row is not None and row['pid'] == recorded['pid'] and row['startTicks'] == recorded['startTicks']


def become_subreaper():
    # Process-local Linux orphan adoption; no capabilities or host policy change.
    if not hasattr(os, 'pidfd_open') or not hasattr(signal, 'pidfd_send_signal'):
        raise RuntimeError('PID-fd identity-safe signaling is required')
    libc = ctypes.CDLL(None, use_errno=True)
    if libc.prctl(36, 1, 0, 0, 0) != 0:  # PR_SET_CHILD_SUBREAPER
        error = ctypes.get_errno()
        raise OSError(error, 'Cannot establish process-local child subreaper')


class OwnedProcesses:
    def __init__(self, journal, lease_path, expected_browser):
        self.pid = os.getpid()
        self.pgid = os.getpgrp()
        self.boot_id = Path('/proc/sys/kernel/random/boot_id').read_text().strip()
        self.lease_path = Path(lease_path)
        self.expected_browser = str(Path(expected_browser).resolve())
        self.records = {}
        self.groups = {}
        self.pidfds = {}
        self.signaled = set()
        self.errors = []
        self.browser = None
        self.lease_pid = None
        self.lease_parse_error = None
        self.driver_pid = None
        baseline, baseline_errors = scan_processes()
        if baseline_errors:
            raise RuntimeError('Cannot establish the initial process census')
        self.preexisting_children = {(r['pid'], r['startTicks']) for r in baseline.values() if r['ppid'] == self.pid}
        self.events = (Path(journal) / 'ownership-events.jsonl').open('x', encoding='utf-8')

    def event(self, kind, **values):
        try:
            self.events.write(json.dumps({'utc': utc(), 'monotonic': time.monotonic(), 'event': kind, **values}) + '\n')
            self.events.flush()
        except OSError as error:
            # Logging failure cannot interrupt owned-process cleanup.
            self.errors.append({'stage': 'event-log', 'type': type(error).__name__})

    def record(self, row, reason):
        key = (row['pid'], row['startTicks'])
        if key in self.records:
            self.records[key]['lastState'] = row['state']
            return
        try:
            executable = os.readlink(f"/proc/{row['pid']}/exe")
        except (FileNotFoundError, ProcessLookupError, PermissionError):
            executable = None
        record = {**row, 'bootId': self.boot_id, 'executable': executable,
                  'firstSeenUtc': utc(), 'reason': reason, 'lastState': row['state']}
        self.records[key] = record
        self.event('owned-process-observed', identity=record)
        if row['pid'] == row['pgid'] == row['sid'] and row['pgid'] != self.pgid:
            self.groups[row['pgid']] = {'pgid': row['pgid'], 'sid': row['sid'],
                                       'leaderStartTicks': row['startTicks']}
        if hasattr(os, 'pidfd_open') and row['state'] not in LIVE_EXCLUDED:
            try:
                fd = os.pidfd_open(row['pid'])
                if identity_matches(process_stat(row['pid']), record):
                    self.pidfds[key] = fd
                else:
                    os.close(fd)
            except (FileNotFoundError, ProcessLookupError):
                pass
            except OSError as error:
                self.errors.append({'stage': 'pidfd-open', 'pid': row['pid'], 'type': type(error).__name__})

    def owned(self, row):
        return (row['pid'], row['startTicks']) in self.records

    def tick(self):
        rows, errors = scan_processes()
        if errors:
            self.errors.extend({'stage': 'process-census', **error} for error in errors)
        # A live parent chain or reparenting to this subreaper establishes
        # ownership. Names and a reused process-group number never do.
        changed = True
        while changed:
            changed = False
            for row in rows.values():
                if row['pid'] == self.pid or self.owned(row):
                    continue
                parent = rows.get(row['ppid'])
                reason = None
                if row['ppid'] == self.pid and (row['pid'], row['startTicks']) not in self.preexisting_children:
                    reason = 'direct-child-or-adopted-descendant'
                elif parent and self.owned(parent) and row['startTicks'] >= parent['startTicks']:
                    reason = 'observed-owned-parent'
                if reason:
                    self.record(row, reason)
                    changed = True
        for row in rows.values():
            if self.owned(row):
                self.records[(row['pid'], row['startTicks'])]['lastState'] = row['state']
        self.read_lease(rows)
        return rows

    def read_lease(self, rows):
        if not self.lease_path.exists():
            return
        try:
            lease = read_json(self.lease_path, 64 * 1024)
            self.lease_parse_error = None
        except (OSError, ValueError, json.JSONDecodeError) as error:
            # The unchanged instrument writes this file non-atomically. Retry
            # on the next census, but never ignore a terminal parse failure.
            self.lease_parse_error = type(error).__name__
            return
        if not isinstance(lease, dict):
            self.lease_parse_error = 'MalformedLeaseObject'
            return
        pid = lease.get('browserPid')
        if pid is None:
            return
        if type(pid) is not int or pid <= 1:
            self.lease_parse_error = 'InvalidBrowserPid'
            return
        if self.lease_pid is not None and self.lease_pid != pid:
            self.lease_parse_error = 'BrowserPidChanged'
            return
        self.lease_pid = pid
        live = rows.get(pid)
        if live and self.owned(live):
            try:
                executable = os.readlink(f'/proc/{pid}/exe')
                if executable == self.expected_browser:
                    record = self.records[(pid, live['startTicks'])]
                    record['executableAtLease'] = executable
            except (FileNotFoundError, ProcessLookupError, PermissionError):
                pass
        candidates = [r for (p, _), r in self.records.items() if p == pid
                      and r.get('executableAtLease', r['executable']) == self.expected_browser]
        if self.browser is None and len(candidates) == 1:
            self.browser = dict(candidates[0])
            self.event('browser-lease-bound', identity=self.browser)
        if self.browser is not None and pid in rows and not identity_matches(rows[pid], self.browser):
            self.lease_parse_error = 'BrowserPidReused'

    def current(self, rows, include_zombies=False):
        return [row for row in rows.values() if self.owned(row) and
                (include_zombies or row['state'] not in LIVE_EXCLUDED)]

    def reap_adopted(self):
        for key in list(self.records):
            pid, _ = key
            if pid == self.driver_pid:
                continue  # Popen owns the direct driver's wait status.
            try:
                if not identity_matches(process_stat(pid), self.records[key]):
                    continue
                result, status = os.waitpid(pid, os.WNOHANG)
                if result:
                    self.records[key]['waitStatus'] = status
                    self.event('adopted-child-reaped', pid=pid, startTicks=key[1], waitStatus=status)
            except (ChildProcessError, ProcessLookupError, FileNotFoundError):
                pass

    def signal_all(self, sig):
        # PGID/SID remain evidence, never signal targets. A checked numeric
        # group can disappear and be reused between its census and killpg.
        # Held PID fds bind every signal to its originally observed process.
        for row in self.current(self.tick()):
            key = (row['pid'], row['startTicks'])
            if (key, sig) in self.signaled:
                continue
            try:
                now = process_stat(row['pid'])
                if not identity_matches(now, row):
                    self.errors.append({'stage': 'pid-identity', 'pid': row['pid'], 'type': 'IdentityChanged'})
                    continue
                fd = self.pidfds.get(key)
                if fd is not None:
                    signal.pidfd_send_signal(fd, sig)
                else:
                    self.errors.append({'stage': 'pid-signal', 'pid': row['pid'], 'type': 'NoPinnedPidFd'})
                    continue
                self.signaled.add((key, sig))
                self.event('owned-process-signaled', pid=row['pid'], startTicks=row['startTicks'],
                           signal=signal.Signals(sig).name, pidfd=fd is not None)
            except (FileNotFoundError, ProcessLookupError):
                pass
            except OSError as error:
                self.errors.append({'stage': 'pid-signal', 'pid': row['pid'], 'type': type(error).__name__})

    def close(self):
        for fd in self.pidfds.values():
            os.close(fd)
        self.events.close()


def supervise(command, cwd, journal, lease_path, expected_browser, deadline_seconds=300,
              term_seconds=5, kill_seconds=5, env=None):
    journal = Path(journal)
    journal.mkdir()  # Exclusive directory; existing journal is never reused.
    become_subreaper()
    tracker = OwnedProcesses(journal, lease_path, expected_browser)
    started = time.monotonic()
    report = {'schema': 'r0040-canvas-process-supervision/1', 'startedUtc': utc(),
              'supervisorPid': os.getpid(), 'supervisorPgid': os.getpgrp(),
              'bootId': tracker.boot_id, 'instrumentDeadlineSeconds': deadline_seconds,
              'termGraceSeconds': term_seconds, 'killVerificationSeconds': kill_seconds,
              'subreaper': True, 'newDriverSession': True, 'deadlineExceeded': False,
              'cleanupIntervention': False, 'signalsReceived': [], 'failures': []}
    child = None
    cleaning = False
    previous = {}

    def interrupted(sig, _frame):
        report['signalsReceived'].append(signal.Signals(sig).name)
        if not cleaning:
            raise InterruptedError('Supervisor received ' + signal.Signals(sig).name)

    for sig in (signal.SIGTERM, signal.SIGINT):
        previous[sig] = signal.signal(sig, interrupted)
    try:
        with (journal / 'driver.stdout.log').open('xb') as stdout, (journal / 'driver.stderr.log').open('xb') as stderr:
            child = subprocess.Popen(command, cwd=cwd, env=env, stdin=subprocess.DEVNULL,
                                     stdout=stdout, stderr=stderr, start_new_session=True)
            tracker.driver_pid = child.pid
            report['driverPid'] = child.pid
            try:
                tracker.record(process_stat(child.pid), 'spawned-driver')
            except (FileNotFoundError, ProcessLookupError):
                report['failures'].append({'stage': 'driver-identity', 'type': 'ExitedBeforeIdentityObserved'})
            while child.poll() is None:
                tracker.tick()
                tracker.reap_adopted()
                if time.monotonic() - started >= deadline_seconds:
                    report['deadlineExceeded'] = True
                    report['failures'].append({'stage': 'whole-instrument-deadline', 'type': 'DeadlineExceeded'})
                    break
                time.sleep(0.1)
    except (Exception, KeyboardInterrupt) as error:
        report['failures'].append({'stage': 'supervisor', 'type': type(error).__name__, 'message': str(error)})
    finally:
        cleaning = True
        try:
            rows = tracker.tick()
            if tracker.current(rows) or (child is not None and child.poll() is None):
                report['cleanupIntervention'] = True
                for sig, grace in ((signal.SIGTERM, term_seconds), (signal.SIGKILL, kill_seconds)):
                    tracker.signal_all(sig)
                    until = time.monotonic() + grace
                    while time.monotonic() < until:
                        # Capture and signal newly discovered/adopted children
                        # throughout each bounded grace window, including any
                        # child created while its parent was being terminated.
                        tracker.signal_all(sig)
                        if child is not None:
                            child.poll()
                        tracker.reap_adopted()
                        rows = tracker.tick()
                        if not tracker.current(rows, include_zombies=True):
                            break
                        time.sleep(0.05)
                    if not tracker.current(rows, include_zombies=True):
                        break
            if child is not None:
                report['driverReturnCode'] = child.poll()
            tracker.reap_adopted()
            final_rows = tracker.tick()
            report['remainingOwnedProcesses'] = tracker.current(final_rows, include_zombies=True)
            report['remainingLiveOwnedProcesses'] = tracker.current(final_rows)
            report['browserLeaseIdentity'] = tracker.browser
            report['leaseBrowserPid'] = tracker.lease_pid
            report['leaseParseError'] = tracker.lease_parse_error
            report['ownedGroups'] = list(tracker.groups.values())
            report['ownedProcesses'] = list(tracker.records.values())
            report['failures'].extend(tracker.errors)
            report['allObservedOwnedProcessesAbsent'] = not report['remainingOwnedProcesses']
            if tracker.lease_parse_error:
                report['failures'].append({'stage': 'browser-lease', 'type': tracker.lease_parse_error})
            if tracker.browser is None:
                report['failures'].append({'stage': 'browser-lease', 'type': 'NoVerifiedBrowserStartIdentity'})
            if report['remainingOwnedProcesses']:
                report['failures'].append({'stage': 'cleanup', 'type': 'OwnedProcessesRemain'})
        except (Exception, KeyboardInterrupt) as error:
            report['failures'].append({'stage': 'cleanup-supervisor', 'type': type(error).__name__, 'message': str(error)})
            report['allObservedOwnedProcessesAbsent'] = False
        finally:
            for sig, handler in previous.items():
                signal.signal(sig, handler)
            tracker.close()
    report['elapsedSeconds'] = time.monotonic() - started
    report['finishedUtc'] = utc()
    report['cleanTerminal'] = (report.get('driverReturnCode') == 0 and not report['failures']
                               and not report['cleanupIntervention'] and report['allObservedOwnedProcessesAbsent'])
    write_new(journal / 'supervision.json', report)
    return report
