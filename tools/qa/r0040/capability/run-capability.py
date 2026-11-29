#!/usr/bin/env python3
"""Portable Linux wrapper for the exact reviewed, empty-page capability smoke.

All workspace paths are explicit arguments. The explicitly hash-bound supervisor
spawns Node directly, owns process cleanup, and supplies PID/start evidence.
This produces capability evidence only, not product, physical or human proof.
"""
from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import struct
import sys

REVIEWED_SUPERVISOR_SHA256 = '68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d'
NEGATIVE_URL = 'https://r0040-capability.invalid/blocked'


def digest(path):
    result = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            result.update(chunk)
    return result.hexdigest()


def arguments(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('node', 'supervisor', 'capability-script', 'playwright-root', 'executable', 'out', 'lock'):
        parser.add_argument('--' + name, type=Path, required=True)
    for name in ('supervisor', 'capability', 'executable'):
        parser.add_argument('--expected-' + name + '-sha256', required=True)
    parser.add_argument('--deadline-seconds', type=float, default=60)
    parser.add_argument('--check-only', action='store_true', help='Validate inputs without creating output, lock, or children')
    args = parser.parse_args(argv)
    for name in ('node', 'supervisor', 'capability_script', 'playwright_root', 'executable', 'out', 'lock'):
        path = getattr(args, name)
        if not path.is_absolute():
            parser.error('--' + name.replace('_', '-') + ' must be absolute')
        if name in ('out', 'lock') and path.is_symlink():
            parser.error('Output and common lock paths must not be symlinks')
        setattr(args, name, path.resolve())
    for name in ('supervisor', 'capability', 'executable'):
        if not re.fullmatch('[0-9a-f]{64}', getattr(args, 'expected_' + name + '_sha256')):
            parser.error('Expected SHA-256 arguments must be lowercase hexadecimal')
    if args.expected_supervisor_sha256 != REVIEWED_SUPERVISOR_SHA256:
        parser.error('Only the explicitly reviewed supervisor revision is admitted')
    if not 1 <= args.deadline_seconds <= 300:
        parser.error('Deadline must be finite and between 1 and 300 seconds')
    if args.out == args.lock or args.out.is_relative_to(args.lock) or args.lock.is_relative_to(args.out):
        parser.error('Fresh output and common shared lock must be separate paths')
    return args


def preflight(args):
    if sys.platform != 'linux':
        raise ValueError('The reviewed PID-fd/subreaper supervisor requires Linux')
    if args.out.exists() or args.lock.exists():
        raise FileExistsError('Output must be fresh and the common shared lock must be unheld')
    if not args.out.parent.is_dir() or not args.lock.parent.is_dir():
        raise FileNotFoundError('Output and lock parent directories must already exist')
    inputs = {}
    expected = {'supervisor': args.expected_supervisor_sha256,
                'capability_script': args.expected_capability_sha256,
                'executable': args.expected_executable_sha256}
    for name in ('node', 'supervisor', 'capability_script', 'executable'):
        path = getattr(args, name)
        if not path.is_file():
            raise ValueError('Input must be a regular file: ' + name)
        actual = digest(path)
        if name in expected and actual != expected[name]:
            raise ValueError('Pinned input hash differs: ' + name)
        inputs[name] = {'path': str(path), 'bytes': path.stat().st_size, 'sha256': actual}
    package_file = args.playwright_root / 'package.json'
    package = json.loads(package_file.read_bytes())
    if package.get('name') != 'playwright':
        raise ValueError('Explicit Playwright package root is required')
    inputs['playwright_package'] = {'path': str(package_file), 'sha256': digest(package_file), 'version': package.get('version')}
    return inputs


def validate_output(args, child_out, supervision, owner_sha, supervisor_pid):
    raw_file = child_out / 'capability-receipt.json'
    lease_file = child_out / 'lease.json'
    raw = json.loads(raw_file.read_bytes())
    lease = json.loads(lease_file.read_bytes())
    errors = []

    def require(condition, message):
        if not condition:
            errors.append(message)

    # Even an empty or null error/close field is rejected: field presence is
    # evidence of the source taking an error path, regardless of exit code.
    error_fields = [key for key in raw if re.search(r'error|close|failure', key, re.I)]
    require(not error_fields, 'Raw error/close/failure field present: ' + ', '.join(error_fields))
    require(raw.get('schema') == 'r0040-native-venue-capability/2', 'Capability schema differs')
    require(raw.get('completed') is True and raw.get('childExited') is True, 'Source did not complete with an exited browser')
    require(raw.get('scriptSha256') == args.expected_capability_sha256, 'Executed script identity differs')
    require(raw.get('executableSha256') == raw.get('expectedExecutableSha256') == args.expected_executable_sha256,
            'Source executable hash differs')
    require(raw.get('executable') == str(args.executable), 'Source executable path differs')
    require(raw.get('nodeExecutable') == str(args.node), 'Source Node path differs')
    require(raw.get('playwrightRoot') == str(args.playwright_root), 'Source Playwright root differs')
    package_file = args.playwright_root / 'package.json'
    require(raw.get('playwrightPackageSha256') == digest(package_file), 'Source Playwright package identity differs')
    require(raw.get('playwrightVersion') == json.loads(package_file.read_bytes()).get('version'), 'Source Playwright version differs')
    require(raw.get('ownerFile') == str(args.lock / 'owner.txt'), 'Source shared owner-file path differs')
    require(raw.get('ownerSha256') == lease.get('ownerSha256') == owner_sha, 'Source owner binding differs')
    require(raw.get('supervisorPid') == lease.get('supervisorPid') == supervisor_pid, 'Direct supervising parent differs')
    require(lease.get('released') is True, 'Source lease was not released')
    require(lease.get('schema') == 'r0040-portable-capability-lease/1', 'Source lease schema differs')
    require(raw.get('childExitCode') == lease.get('childExitCode') and raw.get('childSignal') == lease.get('childSignal'),
            'Source browser exit records differ')
    require(all(type(record.get('childExitCode')) is int and record['childExitCode'] == 0
                and 'childSignal' in record and record['childSignal'] is None for record in (raw, lease)),
            'Browser must exit normally with integer exit code 0 and null signal in both source records')
    observed = supervision.get('browserLeaseIdentity') or {}
    require(raw.get('browserPid') == lease.get('browserPid') == observed.get('pid'), 'Browser PID differs across source and supervisor')
    source_identity = raw.get('browserProcessIdentity') or {}
    require(source_identity == lease.get('browserProcessIdentity'), 'Source receipt/lease process identities differ')
    for key in ('pid', 'pgid', 'sid', 'bootId'):
        require(source_identity.get(key) == observed.get(key), 'Browser process identity differs: ' + key)
    require(str(source_identity.get('startTicks')) == str(observed.get('startTicks')), 'Browser start identity differs')
    require(source_identity.get('ppid') == supervision.get('driverPid'), 'Browser parent differs from actual Node driver')
    require(source_identity.get('executable') == str(args.executable), 'Observed browser executable differs')
    launch_argv = raw.get('launchArgv')
    require(isinstance(launch_argv, list) and bool(launch_argv) and launch_argv[0] == str(args.executable)
            and all(isinstance(value, str) for value in launch_argv), 'Actual browser launch argv is absent or differs')
    rgba_file, png_file = child_out / 'capability-canvas.rgba', child_out / 'capability-canvas.png'
    rgba, png = rgba_file.read_bytes(), png_file.read_bytes()
    canvas = raw.get('canvas') or {}
    require(len(rgba) == 128 * 128 * 4, 'Native RGBA population differs')
    require(canvas.get('rgbaSha256') == hashlib.sha256(rgba).hexdigest(), 'Native RGBA hash differs')
    require(canvas.get('pngSha256') == hashlib.sha256(png).hexdigest(), 'Native PNG hash differs')
    require(len(png) >= 33 and png[:8] == b'\x89PNG\r\n\x1a\n' and png[12:16] == b'IHDR'
            and struct.unpack('>II', png[16:24]) == (128, 128), 'Native PNG header/geometry differs')
    require((canvas.get('width'), canvas.get('height'), canvas.get('devicePixelRatio')) == (128, 128, 1),
            'Source Canvas dimensions/DPR differ')
    alpha = rgba[3::4]
    require(sum(alpha) == canvas.get('alphaByteSum') and sum(v > 0 for v in alpha) == canvas.get('nonzeroAlphaPixels')
            and sum(alpha) > 0, 'Native alpha statistics differ or are empty')
    require(raw.get('externalNegative') == 'blocked', 'External negative was not blocked')
    require(NEGATIVE_URL in raw.get('routeBlocked', []) and NEGATIVE_URL in raw.get('contentRequests', []),
            'Expected external negative was not observed by both page request and abort route')
    require(supervision.get('cleanTerminal') is True and supervision.get('allObservedOwnedProcessesAbsent') is True,
            'Reviewed supervisor did not report clean terminal and empty owned census')
    return {'schema': 'r0040-portable-capability-validation/1', 'pass': not errors, 'errors': errors,
            'rawReceiptSha256': digest(raw_file), 'sourceLeaseSha256': digest(lease_file),
            'browserProcessIdentity': source_identity, 'actualBrowserLaunchArgv': launch_argv,
            'browserExitCode': raw.get('childExitCode'), 'browserExitSignal': raw.get('childSignal'),
            'browserVersion': raw.get('browserVersion'), 'browserIdentity': raw.get('browserIdentity'),
            'rgbaSha256': digest(rgba_file), 'rgbaBytes': len(rgba), 'pngSha256': digest(png_file), 'pngBytes': len(png),
            'scope': 'Empty-page software Canvas and route-negative capability only; no product, physical-display or human qualification',
            'networkScope': 'Page request/route and rejecting proxy observations; no process-wide network claim'}


def main(argv=None):
    args = arguments(argv)
    before = preflight(args)
    if args.check_only:
        print(json.dumps({'status': 'PREFLIGHT_ONLY', 'inputs': before, 'browserLaunched': False}, indent=2))
        return 0
    spec = importlib.util.spec_from_file_location('reviewed_capability_supervisor', args.supervisor)
    supervisor = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(supervisor)
    args.out.mkdir()
    child_out, journal = args.out / 'capability', args.out / 'supervision'
    supervisor.write_new(args.out / 'inputs-before.json', before)
    owner = f'R0040 portable-capability / PID {os.getpid()} / {supervisor.utc()}\n'.encode()
    owner_sha = hashlib.sha256(owner).hexdigest()
    owner_file = args.lock / 'owner.txt'
    args.lock.mkdir(mode=0o700)  # Atomic acquisition of the genuine common lock.
    with owner_file.open('xb') as stream:
        stream.write(owner)
        stream.flush()
        os.fsync(stream.fileno())
    lock = {'path': str(args.lock), 'ownerFile': str(owner_file), 'ownerSha256': owner_sha,
            'supervisorPid': os.getpid(), 'acquiredUtc': supervisor.utc(), 'released': False}
    supervisor.write_new(args.out / 'lock-acquisition.json', lock)
    command = [str(args.node), str(args.capability_script), '--playwright-root', str(args.playwright_root),
               '--executable', str(args.executable), '--expected-executable-sha256', args.expected_executable_sha256,
               '--out', str(child_out), '--owner-file', str(owner_file)]
    supervisor.write_new(args.out / 'invocation.json', {'argv': command, 'cwd': str(args.capability_script.parent),
                         'supervisorPid': os.getpid(), 'deadlineSeconds': args.deadline_seconds,
                         'reviewedSupervisorSha256': args.expected_supervisor_sha256})
    terminal = None
    result = {'schema': 'r0040-portable-capability-wrapper/1', 'startedUtc': supervisor.utc(),
              'wrapperSha256': digest(Path(__file__)), 'capabilityValidated': False, 'failures': [],
              'scope': 'Capability only; no native-product, physical-display, human or process-wide network qualification'}
    try:
        terminal = supervisor.supervise(command, args.capability_script.parent, journal, child_out / 'lease.json',
                                        args.executable, deadline_seconds=args.deadline_seconds, term_seconds=5, kill_seconds=5)
        result['driverPid'] = terminal.get('driverPid')
        result['driverReturnCode'] = terminal.get('driverReturnCode')
        result['driverProcessIdentity'] = next((p for p in terminal.get('ownedProcesses', [])
                                               if p['pid'] == terminal.get('driverPid') and p['reason'] == 'spawned-driver'), None)
        validation = validate_output(args, child_out, terminal, owner_sha, os.getpid())
        supervisor.write_new(args.out / 'validation.json', validation)
        result['capabilityValidated'] = validation['pass']
        after = {name: {**item, 'sha256': digest(item['path'])} for name, item in before.items()}
        supervisor.write_new(args.out / 'inputs-after.json', after)
        if any(after[name]['sha256'] != item['sha256'] for name, item in before.items()):
            raise ValueError('An input changed during the capability run')
    except (Exception, KeyboardInterrupt) as error:
        result['capabilityValidated'] = False
        result['failures'].append({'stage': 'wrapper', 'type': type(error).__name__, 'message': str(error)})
    finally:
        absent = terminal is not None and terminal.get('allObservedOwnedProcessesAbsent') is True
        try:
            if absent and owner_file.read_bytes() == owner and sorted(p.name for p in args.lock.iterdir()) == ['owner.txt']:
                owner_file.unlink()
                args.lock.rmdir()
                lock['released'] = True
                lock['releasedUtc'] = supervisor.utc()
            else:
                result['failures'].append({'stage': 'lock-release', 'type': 'ProcessClosureOrOwnerIntegrityUnproved'})
        except OSError as error:
            result['failures'].append({'stage': 'lock-release', 'type': type(error).__name__, 'message': str(error)})
        lock['allObservedOwnedProcessesAbsent'] = absent
        supervisor.write_new(args.out / 'lock-terminal.json', lock)
    result['lockReleased'] = lock['released']
    result['capabilityValidated'] = result['capabilityValidated'] and lock['released'] and not result['failures']
    result['finishedUtc'] = supervisor.utc()
    supervisor.write_new(args.out / 'wrapper-receipt.json', result)
    manifest = [{'path': str(p.relative_to(args.out)), 'bytes': p.stat().st_size, 'sha256': digest(p)}
                for p in sorted(args.out.rglob('*')) if p.is_file()]
    supervisor.write_new(args.out / 'artifact-manifest.json', {'files': manifest})
    print(json.dumps({'capabilityValidated': result['capabilityValidated'], 'lockReleased': lock['released'],
                      'failures': result['failures'], 'output': str(args.out)}, indent=2))
    return 0 if result['capabilityValidated'] else 2


if __name__ == '__main__':
    raise SystemExit(main())
