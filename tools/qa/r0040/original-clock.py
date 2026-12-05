#!/usr/bin/env python3
"""Live CLOCK_MONOTONIC reader for the unchanged PR167 initial witness.

This process samples its kernel clock on every call. A file snapshot, Node
hrtime, page performance.now and an OS clock with a different namespace are not
substitutes. --probe is diagnostic only and never joins a witness.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import select
import stat
import sys
import time
from fractions import Fraction

SUPERVISOR_SHA256 = '7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37'
MAX_FILE = 1024 * 1024


class Refusal(Exception):
    def __init__(self, code):
        super().__init__(code)
        self.code = code


def require(condition, code):
    if not condition:
        raise Refusal(code)


def regular_bytes(path, limit=MAX_FILE):
    flags = os.O_RDONLY | getattr(os, 'O_NONBLOCK', 0) | getattr(os, 'O_CLOEXEC', 0) | getattr(os, 'O_NOFOLLOW', 0)
    fd = os.open(path, flags)
    try:
        before = os.fstat(fd)
        require(stat.S_ISREG(before.st_mode) and before.st_size <= limit, 'NOT_BOUNDED_REGULAR_FILE')
        data = bytearray()
        while len(data) <= limit:
            chunk = os.read(fd, min(65536, limit + 1 - len(data)))
            if not chunk:
                break
            data.extend(chunk)
        after = os.fstat(fd)
        require(len(data) <= limit, 'FILE_TOO_LARGE')
        require((before.st_dev, before.st_ino, before.st_size, before.st_mtime_ns, before.st_ctime_ns) ==
                (after.st_dev, after.st_ino, after.st_size, after.st_mtime_ns, after.st_ctime_ns), 'FILE_CHANGED_WHILE_READING')
        return bytes(data)
    finally:
        os.close(fd)


def json_object(data):
    def pairs(values):
        out = dict(values)
        require(len(out) == len(values), 'DUPLICATE_JSON_KEY')
        return out
    def constant(_):
        raise Refusal('NONFINITE_JSON_NUMBER')
    value = json.loads(data.decode('utf-8'), object_pairs_hook=pairs, parse_constant=constant)
    require(type(value) is dict, 'JSON_OBJECT_REQUIRED')
    return value


def positive_integer(value):
    return type(value) is int and 0 < value < 2**53


def number(value):
    return type(value) in (int, float) and math.isfinite(value)


def facts():
    info = time.get_clock_info('monotonic')
    before = time.monotonic_ns()
    try:
        namespace = os.readlink('/proc/self/ns/time')
    except OSError:
        namespace = None
    try:
        boot = Path('/proc/sys/kernel/random/boot_id').read_text('ascii').strip()
    except OSError:
        boot = None
    after = time.monotonic_ns()
    supported = (sys.platform == 'linux' and info.implementation == 'clock_gettime(CLOCK_MONOTONIC)'
                 and info.monotonic and not info.adjustable
                 and type(namespace) is str and re.fullmatch(r'time:\[[1-9][0-9]*\]', namespace)
                 and type(boot) is str and re.fullmatch(r'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}', boot))
    return {'schema': 'r0040-clock-facts/1', 'scope': 'clock-facts-only',
            'status': 'OBSERVED' if supported else 'UNSUPPORTED', 'legacyWitnessJoined': False,
            'platform': sys.platform, 'clockImplementation': info.implementation,
            'monotonic': info.monotonic, 'adjustable': info.adjustable,
            'resolutionSeconds': info.resolution, 'bootId': boot, 'timeNamespace': namespace,
            'beforeMonotonicNs': str(before), 'sampledMonotonicNs': str(after),
            'clockId': f'linux:CLOCK_MONOTONIC:{boot}:{namespace}' if supported else None}


def process_identity(pid):
    raw = Path(f'/proc/{pid}/stat').read_text('ascii')
    fields = raw[raw.rfind(')') + 2:].split()
    return {'pid': pid, 'state': fields[0], 'ppid': int(fields[1]), 'pgid': int(fields[2]),
            'sid': int(fields[3]), 'startTicks': fields[19],
            'executable': os.readlink(f'/proc/{pid}/exe'),
            'timeNamespace': os.readlink(f'/proc/{pid}/ns/time')}


def read_original(args):
    observed = facts()
    require(observed['status'] == 'OBSERVED', 'UNSUPPORTED_ORIGINAL_CLOCK_NAMESPACE')
    raw = regular_bytes(args.witness)
    require(hashlib.sha256(raw).hexdigest() == args.witness_sha256, 'WITNESS_DIGEST_MISMATCH')
    witness = json_object(raw)
    require(witness.get('schema') == 'r0040-supervisor-initial-witness/1', 'WITNESS_SCHEMA_MISMATCH')
    require(witness.get('supervisorSha256') == SUPERVISOR_SHA256 == args.supervisor_sha256,
            'SUPERVISOR_SOURCE_NOT_PINNED')
    require(hashlib.sha256(regular_bytes(args.supervisor)).hexdigest() == SUPERVISOR_SHA256,
            'SUPERVISOR_SOURCE_DIGEST_MISMATCH')
    require(witness.get('clockId') == observed['clockId'], 'ORIGINAL_CLOCK_IDENTITY_MISMATCH')
    require(witness.get('driverBound') is True and witness.get('browserBound') is True,
            'INITIAL_ROLES_NOT_BOUND')
    require(type(witness.get('runId')) is str and 0 < len(witness['runId']) <= 256,
            'ORIGINAL_RUN_ID_MISSING')
    start, budget = witness.get('startedMonotonicSeconds'), witness.get('budgetSeconds')
    require(number(start) and start >= 0 and type(budget) in (int, float) and budget in (90, 390),
            'ORIGINAL_BUDGET_INVALID')
    start_ms, end_ms = witness.get('startedMonotonicMs'), witness.get('deadlineMonotonicMs')
    require(type(start_ms) is int and 0 <= start_ms < 2**53 and positive_integer(end_ms),
            'ORIGINAL_WINDOW_INVALID')
    require(start_ms == math.ceil(Fraction(start) * 1000) and
            end_ms == math.floor((Fraction(start) + Fraction(budget)) * 1000), 'ORIGINAL_WINDOW_RESTARTED')
    require(type(witness.get('termGraceMs')) is int and witness['termGraceMs'] == 5000 and
            type(witness.get('killVerificationMs')) is int and witness['killVerificationMs'] == 5000,
            'ORIGINAL_CLEANUP_BOUNDS_INVALID')
    witnessed = witness.get('witnessedMonotonicSeconds')
    require(number(witnessed) and Fraction(start) <= Fraction(witnessed) < Fraction(start) + Fraction(budget)
            and start_ms <= math.floor(1000 * Fraction(witnessed)) < end_ms, 'INITIAL_WITNESS_OUTSIDE_WINDOW')
    for name in ('driverRetainedMonotonicSeconds', 'browserRetainedMonotonicSeconds'):
        require(number(witness.get(name)) and start <= witness[name] <= witnessed, 'INITIAL_RETENTION_INVALID')

    lock = witness.get('commonLock', {})
    require(type(lock) is dict and set(lock) == {'path', 'ownerFile', 'ownerSha256'}, 'ORIGINAL_LOCK_INVALID')
    require(type(lock['path']) is str and Path(lock['path']).is_absolute() and
            str(Path(lock['path']) / 'owner.txt') == lock['ownerFile'], 'ORIGINAL_LOCK_PATH_INVALID')
    owner = regular_bytes(lock['ownerFile'], 4096)
    owner_pid = re.fullmatch(rb'R0040 [^\r\n]+ / PID ([1-9][0-9]*) / [^\r\n]+\n', owner)
    require(owner_pid is not None and int(owner_pid[1]) == witness.get('supervisorPid') and
            hashlib.sha256(owner).hexdigest() == lock['ownerSha256'], 'ORIGINAL_OWNER_CHANGED')
    initial = witness.get('initialLease', {})
    require(type(initial) is dict and set(initial) == {'path', 'bytes', 'sha256'}, 'INITIAL_LEASE_IDENTITY_INVALID')
    initial_raw = regular_bytes(initial['path'])
    require(len(initial_raw) == initial['bytes'] and hashlib.sha256(initial_raw).hexdigest() == initial['sha256'],
            'INITIAL_LEASE_CHANGED')
    lease = json_object(initial_raw)
    driver, browser = witness.get('driver', {}), witness.get('browser', {})
    require(type(driver) is dict and type(browser) is dict and positive_integer(driver.get('pid')) and
            positive_integer(browser.get('pid')), 'INITIAL_PROCESS_IDENTITY_INVALID')
    require(lease.get('schema') == 'r0040-portable-capability-lease/1' and lease.get('released') is False and
            lease.get('supervisorPid') == witness['supervisorPid'] and lease.get('ownerSha256') == lock['ownerSha256']
            and lease.get('browserPid') == browser['pid'] and lease.get('browserProcessIdentity') == browser,
            'INITIAL_LEASE_ROLE_MISMATCH')
    require(driver['pid'] == os.getppid() and driver.get('ppid') == witness['supervisorPid'] and
            driver.get('pgid') == driver['pid'] == driver.get('sid') and browser.get('ppid') == driver['pid'],
            'READER_NOT_ORIGINAL_DRIVER_CHILD')
    require(driver.get('bootId') == browser.get('bootId') == observed['bootId'], 'ORIGINAL_BOOT_CHANGED')

    # Pin the live original driver while sampling. The browser may already have
    # closed; requiring it alive here would erase legitimate cleanup chronology.
    require(hasattr(os, 'pidfd_open'), 'LIVE_DRIVER_PIDFD_UNAVAILABLE')
    fd = os.pidfd_open(driver['pid'], 0)
    try:
        live_before = process_identity(driver['pid'])
        poller = select.poll()
        poller.register(fd, select.POLLIN)
        require(not poller.poll(0), 'ORIGINAL_DRIVER_NOT_LIVE')
        for key in ('pid', 'ppid', 'pgid', 'sid', 'startTicks', 'executable'):
            require(live_before.get(key) == driver.get(key), 'ORIGINAL_DRIVER_IDENTITY_CHANGED')
        require(live_before['state'] not in ('Z', 'X', 'x') and
                live_before['timeNamespace'] == observed['timeNamespace'], 'ORIGINAL_DRIVER_CLOCK_CHANGED')
        require(os.readlink(f"/proc/{witness['supervisorPid']}/ns/time") == observed['timeNamespace'],
                'ORIGINAL_SUPERVISOR_CLOCK_CHANGED')
        before_ns = time.monotonic_ns()
        sampled_ns = time.monotonic_ns()
        after_ns = time.monotonic_ns()
        live_after = process_identity(driver['pid'])
        require(all(live_before[k] == live_after[k] for k in ('pid', 'ppid', 'pgid', 'sid', 'startTicks', 'executable', 'timeNamespace'))
                and live_after['state'] not in ('Z', 'X', 'x') and not poller.poll(0), 'ORIGINAL_DRIVER_CHANGED_DURING_SAMPLE')
    finally:
        os.close(fd)
    lower_ms = before_ns // 1000000
    upper_ms = (after_ns + 999999) // 1000000
    in_raw = Fraction(start) <= Fraction(before_ns, 1000000000) and Fraction(after_ns, 1000000000) < Fraction(start) + Fraction(budget)
    within = in_raw and start_ms <= lower_ms and upper_ms < end_ms
    return {'schema': 'r0040-original-clock-sample/1', 'scope': 'legacy-linux-original',
            'status': 'OBSERVED' if within else 'EXPIRED', 'legacyWitnessJoined': True,
            'clockId': witness['clockId'], 'runId': witness['runId'],
            'monotonicMs': sampled_ns // 1000000, 'lowerMonotonicMs': lower_ms, 'upperMonotonicMs': upper_ms,
            'sampledMonotonicNs': str(sampled_ns), 'uncertaintyMs': upper_ms - lower_ms,
            'withinWindow': within, 'bootId': observed['bootId'], 'timeNamespace': observed['timeNamespace'],
            'clockImplementation': observed['clockImplementation'], 'resolutionSeconds': observed['resolutionSeconds'],
            'witnessSha256': args.witness_sha256, 'supervisorSha256': SUPERVISOR_SHA256,
            'original': {key: witness[key] for key in ('clockId', 'runId', 'startedMonotonicSeconds', 'budgetSeconds',
                                                     'startedMonotonicMs', 'deadlineMonotonicMs', 'termGraceMs', 'killVerificationMs')}}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--probe', action='store_true')
    parser.add_argument('--witness')
    parser.add_argument('--witness-sha256')
    parser.add_argument('--supervisor')
    parser.add_argument('--supervisor-sha256', default=SUPERVISOR_SHA256)
    args = parser.parse_args(argv)
    if args.probe:
        value = facts()
        print(json.dumps(value, allow_nan=False))
        return 0 if value['status'] == 'OBSERVED' else 2
    try:
        require(all((args.witness, args.witness_sha256, args.supervisor)), 'EXPLICIT_ORIGINAL_INPUTS_REQUIRED')
        value = read_original(args)
        print(json.dumps(value, allow_nan=False))
        return 0 if value['withinWindow'] else 2
    except (Refusal, OSError, ValueError, KeyError, TypeError, OverflowError) as error:
        value = {'schema': 'r0040-original-clock-refusal/1', 'status': 'NOT_OBTAINED',
                 'scope': 'legacy-linux-original', 'legacyWitnessJoined': False,
                 'code': error.code if isinstance(error, Refusal) else type(error).__name__,
                 'facts': facts()}
        print(json.dumps(value, allow_nan=False))
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
