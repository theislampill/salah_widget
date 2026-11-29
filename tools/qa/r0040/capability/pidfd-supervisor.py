#!/usr/bin/env python3
"""Path-free Linux owned-process supervision for an explicit caller command.

The original extraction is recorded in extraction.json. This successor adds
descriptor custody repair and a prospective initial witness. Importing this
module launches nothing, and there is no acquisition CLI or Canvas policy.
"""
from __future__ import annotations

from contextlib import contextmanager
import ctypes
from fractions import Fraction
from hashlib import sha256
import json
import math
import os
from pathlib import Path
import re
import select
import signal
import stat
import subprocess
import sys
import tempfile
import time

LIVE_EXCLUDED = {'Z', 'X', 'x'}
LEASE_LIMIT = 64 * 1024
PROCESS_FIELDS = ('pid', 'ppid', 'pgid', 'sid', 'startTicks', 'bootId', 'executable')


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


class LeaseInputError(ValueError):
    pass


class IncompleteLease(LeaseInputError):
    pass


def _read_regular(path, limit):
    fd = os.open(path, os.O_RDONLY | os.O_NONBLOCK | os.O_CLOEXEC | os.O_NOFOLLOW)
    try:
        if not stat.S_ISREG(os.fstat(fd).st_mode):
            raise LeaseInputError('NonregularLease')
        raw = bytearray()
        while len(raw) <= limit:
            chunk = os.read(fd, limit + 1 - len(raw))
            if not chunk:
                return bytes(raw)
            raw.extend(chunk)
        raise LeaseInputError('OversizeLease')
    finally:
        os.close(fd)


def _complete_json_object(pairs):
    value = dict(pairs)
    if len(value) != len(pairs):
        raise LeaseInputError('DuplicateLeaseMember')
    return value


def _invalid_json_constant(_value):
    raise LeaseInputError('InvalidLeaseJsonConstant')


def _read_required_lease(path):
    raw = _read_regular(path, LEASE_LIMIT)
    try:
        text = raw.decode('utf-8')
    except UnicodeDecodeError as error:
        if error.reason == 'unexpected end of data' and error.end == len(raw):
            raise IncompleteLease('IncompleteLeaseUtf8') from error
        raise LeaseInputError('InvalidLeaseUtf8') from error
    try:
        value = json.loads(text, object_pairs_hook=_complete_json_object,
                           parse_constant=_invalid_json_constant)
    except json.JSONDecodeError as error:
        tail = text[error.pos:]
        truncated_literal = error.msg == 'Expecting value' and any(
            literal.startswith(tail) for literal in ('true', 'false', 'null'))
        truncated_escape = (error.msg == 'Invalid \\uXXXX escape'
                            and re.fullmatch(r'u[0-9a-fA-F]{0,3}', tail))
        if not tail.strip() or error.msg.startswith('Unterminated string') or truncated_literal or truncated_escape:
            raise IncompleteLease('IncompleteLeaseJson') from error
        raise LeaseInputError('InvalidLeaseJson') from error
    except LeaseInputError:
        raise
    except (RecursionError, ValueError) as error:
        raise LeaseInputError('InvalidLeaseJson') from error
    return value, raw


def _witness_request(request, command):
    if type(request) is not dict or request.keys() != {
            'runId', 'supervisorSha256', 'commonLock', 'expectedDriverExecutable'}:
        raise ValueError('Explicit initial witness identities required')
    run_id, source_hash = request['runId'], request['supervisorSha256']
    lock, driver = request['commonLock'], request['expectedDriverExecutable']
    if not (type(run_id) is str and 0 < len(run_id) <= 256 and run_id.isprintable() and run_id.strip()):
        raise ValueError('Invalid initial witness run identity')
    if source_hash != sha256(Path(__file__).read_bytes()).hexdigest():
        raise ValueError('Initial witness requires the exact supervisor source')
    if not (type(driver) is str and Path(driver).is_absolute() and str(Path(driver).resolve()) == driver
            and command and os.fspath(command[0]) == driver):
        raise ValueError('Initial witness requires the exact driver executable')
    if (type(lock) is not dict or lock.keys() != {'path', 'ownerFile', 'ownerSha256'}
            or any(type(value) is not str for value in lock.values())
            or not Path(lock['path']).is_absolute()
            or str(Path(lock['path']).resolve()) != lock['path']
            or str(Path(lock['path']) / 'owner.txt') != lock['ownerFile']
            or not re.fullmatch(r'[0-9a-f]{64}', lock['ownerSha256'])):
        raise ValueError('Initial witness requires an exact common-lock owner')
    return {**request, 'commonLock': dict(lock)}


def _witness_clock(boot_id, started, duration, term, kill):
    info = time.get_clock_info('monotonic')
    namespace = os.readlink('/proc/self/ns/time')
    if (sys.platform != 'linux' or info.implementation != 'clock_gettime(CLOCK_MONOTONIC)'
            or not info.monotonic or info.adjustable or not re.fullmatch(r'time:\[[1-9][0-9]*\]', namespace)
            or not re.fullmatch(r'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}', boot_id)):
        raise ValueError('Initial witness requires an observed Linux CLOCK_MONOTONIC identity')
    if not all(type(v) in (int, float) and math.isfinite(v) and v > 0 for v in (duration, term, kill)):
        raise ValueError('Initial witness requires finite positive timing bounds')
    raw_start = Fraction(started)
    start_ms = math.ceil(1000 * raw_start)
    deadline_ms = math.floor(1000 * (raw_start + Fraction(duration)))
    term_ms, kill_ms = Fraction(term) * 1000, Fraction(kill) * 1000
    if not 0 <= start_ms < deadline_ms < 2**53 or any(
            value.denominator != 1 or not 0 < value < 2**53 for value in (term_ms, kill_ms)):
        raise ValueError('Initial witness cannot project the original timing bounds')
    return ({'clockId': f'linux:CLOCK_MONOTONIC:{boot_id}:{namespace}',
             'startedMonotonicSeconds': started, 'budgetSeconds': duration,
             'startedMonotonicMs': start_ms, 'deadlineMonotonicMs': deadline_ms,
             'termGraceMs': int(term_ms), 'killVerificationMs': int(kill_ms)}, namespace)


def _in_witness_window(now, clock):
    return (0 <= now - clock['startedMonotonicSeconds'] < clock['budgetSeconds']
            and clock['startedMonotonicMs'] <= math.floor(1000 * Fraction(now)) < clock['deadlineMonotonicMs'])


def _file_identity(path, raw):
    return {'path': str(path), 'bytes': len(raw), 'sha256': sha256(raw).hexdigest()}


def _check_initial_artifact_integrity(report):
    for field, stage in (('initialWitness', 'initial-witness-integrity'),
                         ('initialLease', 'initial-lease-integrity')):
        expected = report[field]
        if expected is None:
            failure = 'MissingIssuanceIdentity'
        else:
            try:
                latest = _read_regular(expected['path'], expected['bytes'])
            except LeaseInputError as error:
                failure = 'NonregularArtifact' if str(error) == 'NonregularLease' else 'ContentMismatch'
            except OSError as error:
                failure = type(error).__name__
            else:
                if _file_identity(expected['path'], latest) == expected:
                    continue
                failure = 'ContentMismatch'
        report['failures'].append({'stage': stage, 'type': failure})


@contextmanager
def _prepared_snapshot(journal, raw):
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=journal, prefix='.initial-', delete=False) as stream:
            temporary = Path(stream.name)
            stream.write(raw)
            stream.flush()
            os.fsync(stream.fileno())
        yield temporary
    finally:
        if temporary is not None:
            temporary.unlink()


def _same_process_identity(left, right):
    return type(left) is dict and left.keys() == right.keys() and all(
        type(left[key]) is type(value) and left[key] == value for key, value in right.items())


def _process_identity(row, boot_id, executable):
    return {**{key: row[key] for key in PROCESS_FIELDS[:4]}, 'startTicks': str(row['startTicks']),
            'bootId': boot_id, 'executable': executable}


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
    def __init__(self, journal, lease_path, expected_browser, *, initial_witness=None):
        self.pid = os.getpid()
        self.pgid = os.getpgrp()
        self.boot_id = Path('/proc/sys/kernel/random/boot_id').read_text().strip()
        self.lease_path = Path(lease_path)
        self.expected_browser = str(Path(expected_browser).resolve())
        self.records = {}
        self.groups = {}
        self.pidfds = {}
        self.pidfd_retained_at = {}
        self.signaled = set()
        self.errors = []
        self.browser = None
        self.lease_pid = None
        self.lease_parse_error = None
        self.driver_pid = None
        self.initial_witness = initial_witness
        self.lease_sample = None
        self.lease_identity = None
        self.lease_run_id = None
        self.lease_released = False
        self.lease_errors = set()
        self.lease_pending = set()
        self.witness_published = False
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
            fd = None
            try:
                fd = os.pidfd_open(row['pid'])
                if identity_matches(process_stat(row['pid']), record):
                    self.pidfds[key] = fd
                    self.pidfd_retained_at[key] = time.monotonic()
            except (FileNotFoundError, ProcessLookupError):
                pass
            except OSError as error:
                self.errors.append({'stage': 'pidfd-open', 'pid': row['pid'], 'type': type(error).__name__})
            finally:
                # Map membership decides ownership even if interrupted
                # immediately after insertion.
                if fd is not None and self.pidfds.get(key) != fd:
                    try:
                        os.close(fd)
                    except OSError as error:
                        self.errors.append({'stage': 'pidfd-close', 'pid': row['pid'], 'type': type(error).__name__})

    def owned(self, row):
        return (row['pid'], row['startTicks']) in self.records

    def tick(self, *, retry_lease=False):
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
        self.read_lease(rows, retry_lease=retry_lease)
        return rows

    def lease_problem(self, kind, *, pending=False):
        self.lease_parse_error = kind
        if self.initial_witness is None:
            return
        if pending:
            if kind not in self.lease_pending:
                self.lease_pending.add(kind)
                self.event('required-lease-pending', type=kind)
        elif kind not in self.lease_errors:
            self.lease_errors.add(kind)
            self.errors.append({'stage': 'browser-lease', 'type': kind})

    def check_required_lease(self, lease):
        request = self.initial_witness
        if (type(lease) is not dict or lease.get('schema') != 'r0040-portable-capability-lease/1'
                or type(lease.get('supervisorPid')) is not int or lease['supervisorPid'] != self.pid
                or lease.get('ownerSha256') != request['commonLock']['ownerSha256']
                or 'runId' in lease and lease['runId'] != request['runId']
                or type(lease.get('released')) is not bool):
            raise LeaseInputError('InvalidWitnessLeaseBinding')
        identity = lease.get('browserProcessIdentity')
        if (type(identity) is not dict or identity.keys() != set(PROCESS_FIELDS)
                or any(type(identity[key]) is not int or identity[key] <= 1 for key in PROCESS_FIELDS[:4])
                or type(lease.get('browserPid')) is not int or lease['browserPid'] != identity['pid']
                or identity['pid'] == self.driver_pid or identity['ppid'] != self.driver_pid
                or not (type(identity['startTicks']) is str and re.fullmatch(r'[1-9][0-9]*', identity['startTicks']))
                or identity['bootId'] != self.boot_id or identity['executable'] != self.expected_browser):
            raise LeaseInputError('InvalidWitnessLeaseIdentity')
        if self.lease_identity is not None:
            if not _same_process_identity(identity, self.lease_identity):
                raise LeaseInputError('WitnessLeaseIdentityChanged')
            if lease.get('runId') != self.lease_run_id:
                raise LeaseInputError('WitnessLeaseRunIdChanged')
        if not lease['released'] and self.lease_released:
            raise LeaseInputError('WitnessLeaseReleaseReversed')
        self.lease_identity = dict(identity)
        self.lease_run_id = lease.get('runId')
        self.lease_released = lease['released']
        if lease['released'] and not self.witness_published:
            raise LeaseInputError('ReleasedBeforeInitialWitness')

    def read_lease(self, rows, *, retry_lease=False):
        self.lease_sample = None
        raw = None
        if self.initial_witness is not None:
            try:
                lease, raw = _read_required_lease(self.lease_path)
                self.check_required_lease(lease)
            except FileNotFoundError:
                self.lease_problem('MissingWitnessLease', pending=retry_lease)
                return
            except IncompleteLease as error:
                self.lease_problem(str(error), pending=retry_lease)
                return
            except (OSError, LeaseInputError) as error:
                self.lease_problem(str(error) if isinstance(error, LeaseInputError) else type(error).__name__)
                return
        else:
            if not self.lease_path.exists():
                return
            try:
                lease = read_json(self.lease_path, LEASE_LIMIT)
            except (OSError, ValueError) as error:
                # The legacy instrument rewrites its lease non-atomically.
                self.lease_problem(type(error).__name__)
                return
        self.lease_parse_error = None
        if not isinstance(lease, dict):
            self.lease_problem('MalformedLeaseObject')
            return
        pid = lease.get('browserPid')
        if pid is None:
            return
        if type(pid) is not int or pid <= 1:
            self.lease_problem('InvalidBrowserPid')
            return
        if self.lease_pid is not None and self.lease_pid != pid:
            self.lease_problem('BrowserPidChanged')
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
            self.lease_problem('BrowserPidReused')
            return
        if raw is not None:
            self.lease_sample = (lease, raw)

    def witness_role(self, rows, pid, executable, namespace):
        observed = rows.get(pid)
        if not observed or observed['state'] in LIVE_EXCLUDED:
            return None
        key = (pid, observed['startTicks'])
        fd = self.pidfds.get(key)
        if fd is None or key not in self.pidfd_retained_at:
            return None
        try:
            pre = process_stat(pid)
            if not identity_matches(pre, observed):
                raise LeaseInputError('WitnessRoleIdentityChanged')
            ready = select.poll()
            ready.register(fd, select.POLLIN)
            if ready.poll(0):
                return None
            if os.readlink(f'/proc/{pid}/exe') != executable:
                raise LeaseInputError('WitnessRoleExecutableChanged')
            if os.readlink(f'/proc/{pid}/ns/time') != namespace:
                raise LeaseInputError('WitnessRoleClockNamespaceChanged')
            current = process_stat(pid)
            if not identity_matches(current, pre) or any(current[k] != pre[k] for k in ('ppid', 'pgid', 'sid')):
                raise LeaseInputError('WitnessRoleIdentityChanged')
            if pre['state'] in LIVE_EXCLUDED or current['state'] in LIVE_EXCLUDED:
                return None
            return _process_identity(current, self.boot_id, executable), self.pidfd_retained_at[key], fd
        except (FileNotFoundError, ProcessLookupError):
            return None

    def publish_initial_witness(self, journal, rows, clock, namespace, report):
        if self.witness_published or self.errors or report['failures'] or self.lease_sample is None:
            return
        lease, raw_lease = self.lease_sample
        if lease['released'] or not _in_witness_window(time.monotonic(), clock):
            return
        request = self.initial_witness
        driver = self.witness_role(rows, self.driver_pid, request['expectedDriverExecutable'], namespace)
        browser = self.witness_role(rows, lease['browserPid'], self.expected_browser, namespace)
        if driver is None or browser is None:
            return
        driver_id, driver_retained, driver_fd = driver
        browser_id, browser_retained, browser_fd = browser
        key = (driver_id['pid'], int(driver_id['startTicks']))
        if (self.records[key]['reason'] != 'spawned-driver' or driver_id['ppid'] != self.pid
                or driver_id['pid'] != driver_id['pgid'] or driver_id['pid'] != driver_id['sid']
                or driver_fd == browser_fd or browser_id['ppid'] != driver_id['pid']
                or int(browser_id['startTicks']) < int(driver_id['startTicks'])
                or not _same_process_identity(lease['browserProcessIdentity'], browser_id)):
            raise LeaseInputError('InitialWitnessRoleBindingChanged')
        lock = request['commonLock']
        owner = _read_regular(lock['ownerFile'], 4096)
        owner_pid = re.fullmatch(rb'R0040 [^\r\n]+ / PID ([1-9][0-9]*) / [^\r\n]+\n', owner)
        if not (owner_pid and int(owner_pid[1]) == self.pid and sha256(owner).hexdigest() == lock['ownerSha256']):
            raise LeaseInputError('InitialWitnessOwnerChanged')
        witnessed = time.monotonic()
        if not _in_witness_window(witnessed, clock):
            return
        if not all(clock['startedMonotonicSeconds'] <= at <= witnessed
                   for at in (driver_retained, browser_retained)):
            raise LeaseInputError('InitialWitnessRetainedClockInvalid')

        lease_snapshot = journal / 'initial-lease.json'
        witness_path = journal / 'initial-witness.json'
        witness = {'schema': 'r0040-supervisor-initial-witness/1', 'runId': request['runId'],
                   'supervisorSha256': request['supervisorSha256'], 'supervisorPid': self.pid,
                   'commonLock': lock, **clock, 'witnessedMonotonicSeconds': witnessed,
                   'driver': driver_id, 'browser': browser_id, 'driverBound': True, 'browserBound': True,
                   'driverRetainedMonotonicSeconds': driver_retained, 'browserRetainedMonotonicSeconds': browser_retained,
                   'initialLease': _file_identity(lease_snapshot, raw_lease)}
        raw_witness = (json.dumps(witness, indent=2, allow_nan=False) + '\n').encode('utf-8')
        witness_identity = _file_identity(witness_path, raw_witness)
        with _prepared_snapshot(journal, raw_lease) as temporary:
            os.link(temporary, lease_snapshot, follow_symlinks=False)
        with _prepared_snapshot(journal, raw_witness) as temporary:
            # File assembly/flush can consume the remaining window. The
            # sample in the file is a process observation, not link timing.
            if not _in_witness_window(time.monotonic(), clock):
                report['failures'].append({'stage': 'initial-witness', 'type': 'WitnessExpiredBeforePublication'})
                return
            os.link(temporary, witness_path, follow_symlinks=False)
            observed_after_link = time.monotonic()
            self.witness_published = True
            report.update(initialWitness=witness_identity, initialLease=witness['initialLease'])
            if _in_witness_window(observed_after_link, clock):
                report['initialWitnessStatus'] = 'published-in-window'
            else:
                report['initialWitnessStatus'] = 'late-published'
                report['failures'].append({'stage': 'initial-witness', 'type': 'WitnessPublishedAfterWindow'})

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
        for (pid, _), fd in self.pidfds.items():
            try:
                os.close(fd)
            except OSError as error:
                self.errors.append({'stage': 'pidfd-close', 'pid': pid, 'type': type(error).__name__})
        try:
            self.events.close()
        except OSError as error:
            self.errors.append({'stage': 'event-log-close', 'type': type(error).__name__})


def supervise(command, cwd, journal, lease_path, expected_browser, deadline_seconds=300,
              term_seconds=5, kill_seconds=5, env=None, *, initial_witness=None):
    """Supervise one attempt, optionally requiring a positive initial witness."""
    journal = Path(journal)
    if initial_witness is not None:
        initial_witness = _witness_request(initial_witness, command)
        journal = journal.resolve()
    journal.mkdir()  # Exclusive directory; existing journal is never reused.
    become_subreaper()
    tracker = OwnedProcesses(journal, lease_path, expected_browser, initial_witness=initial_witness)
    started = time.monotonic()
    report = {'schema': 'r0040-canvas-process-supervision/1', 'startedUtc': utc(),
              'supervisorPid': os.getpid(), 'supervisorPgid': os.getpgrp(),
              'bootId': tracker.boot_id, 'instrumentDeadlineSeconds': deadline_seconds,
              'termGraceSeconds': term_seconds, 'killVerificationSeconds': kill_seconds,
              'subreaper': True, 'newDriverSession': True, 'deadlineExceeded': False,
              'cleanupIntervention': False, 'signalsReceived': [], 'failures': []}
    if initial_witness is not None:
        report.update(initialWitness=None, initialLease=None, initialWitnessStatus='not-published')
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
        if initial_witness is not None:
            clock, namespace = _witness_clock(tracker.boot_id, started, deadline_seconds, term_seconds, kill_seconds)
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
                if initial_witness is None:
                    rows = tracker.tick()
                else:
                    rows = tracker.tick(retry_lease=time.monotonic() - started < deadline_seconds)
                tracker.reap_adopted()
                if initial_witness is not None and child.poll() is None:
                    try:
                        tracker.publish_initial_witness(journal, rows, clock, namespace, report)
                    except (OSError, LeaseInputError) as error:
                        report['failures'].append({'stage': 'initial-witness', 'type': str(error)
                                                   if isinstance(error, LeaseInputError) else type(error).__name__})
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
            report['allObservedOwnedProcessesAbsent'] = not report['remainingOwnedProcesses']
            if tracker.lease_parse_error and tracker.lease_parse_error not in tracker.lease_errors:
                report['failures'].append({'stage': 'browser-lease', 'type': tracker.lease_parse_error})
            if initial_witness is not None:
                if report['initialWitness'] is None:
                    report['failures'].append({'stage': 'initial-witness', 'type': 'NoVerifiedInitialWitness'})
                if tracker.lease_sample is not None and not tracker.lease_sample[0]['released']:
                    report['failures'].append({'stage': 'browser-lease', 'type': 'FinalWitnessLeaseNotReleased'})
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
    report['failures'].extend(tracker.errors)
    if initial_witness is not None and report['initialWitness'] is not None:
        _check_initial_artifact_integrity(report)
    report['elapsedSeconds'] = time.monotonic() - started
    report['finishedUtc'] = utc()
    report['cleanTerminal'] = (report.get('driverReturnCode') == 0 and not report['failures']
                               and not report['cleanupIntervention'] and report['allObservedOwnedProcessesAbsent'])
    write_new(journal / 'supervision.json', report)
    return report
