#!/usr/bin/env python3
"""Argument/hash/freshness controls only: no browser or child process is run."""
import contextlib
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
import struct
import zlib

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('run_capability', HERE / 'run-capability.py')
wrapper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(wrapper)


class AdmissionControls(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='wrapper-admission-', dir=HERE)
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        # These inert files exercise admission only. Nothing is imported or run.
        for name in ('node', 'smoke.cjs', 'browser'):
            (self.root / name).write_bytes(('inert control: ' + name).encode())
        self.supervisor = HERE / 'pidfd-supervisor.py'
        self.pw = self.root / 'playwright'
        self.pw.mkdir()
        (self.pw / 'package.json').write_text(json.dumps({'name': 'playwright', 'version': 'control-only'}))
        self.argv = ['--node', str(self.root / 'node'), '--supervisor', str(self.supervisor),
                     '--expected-supervisor-sha256', wrapper.REVIEWED_SUPERVISOR_SHA256,
                     '--capability-script', str(self.root / 'smoke.cjs'),
                     '--expected-capability-sha256', wrapper.digest(self.root / 'smoke.cjs'),
                     '--playwright-root', str(self.pw), '--executable', str(self.root / 'browser'),
                     '--expected-executable-sha256', wrapper.digest(self.root / 'browser'),
                     '--out', str(self.root / 'new-output'), '--lock', str(self.root / 'common.lock')]

    def changed(self, flag, value):
        result = self.argv.copy()
        result[result.index(flag) + 1] = value
        return result

    def test_valid_admission_is_read_only(self):
        args = wrapper.arguments(self.argv)
        inputs = wrapper.preflight(args)
        self.assertEqual(inputs['executable']['sha256'], wrapper.digest(self.root / 'browser'))
        self.assertFalse(args.out.exists())
        self.assertFalse(args.lock.exists())

    def test_changed_binary_refused_before_output(self):
        args = wrapper.arguments(self.argv)
        args.executable.write_bytes(b'changed inert bytes')
        with self.assertRaisesRegex(ValueError, 'Pinned input hash differs: executable'):
            wrapper.preflight(args)
        self.assertFalse(args.out.exists())
        self.assertFalse(args.lock.exists())

    def test_existing_output_and_lock_refused(self):
        args = wrapper.arguments(self.argv)
        args.out.mkdir()
        sentinel = args.out / 'kept.txt'
        sentinel.write_bytes(b'unchanged\r\n')
        with self.assertRaises(FileExistsError):
            wrapper.preflight(args)
        self.assertEqual(sentinel.read_bytes(), b'unchanged\r\n')
        sentinel.unlink()
        args.out.rmdir()
        args.lock.mkdir()
        with self.assertRaises(FileExistsError):
            wrapper.preflight(args)
        self.assertFalse(args.out.exists())

    def test_relative_path_and_unreviewed_supervisor_refused(self):
        for flag, value in [('--node', 'relative-node'), ('--expected-supervisor-sha256', '0' * 64)]:
            with self.subTest(flag=flag), contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                wrapper.arguments(self.changed(flag, value))

    def test_output_symlink_and_nonfinite_deadline_refused(self):
        output = self.root / 'new-output'
        output.symlink_to(self.root / 'nonexistent-target', target_is_directory=True)
        with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            wrapper.arguments(self.argv)
        output.unlink()
        with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            wrapper.arguments(self.argv + ['--deadline-seconds', 'nan'])

    def receipt_fixture(self):
        args = wrapper.arguments(self.argv)
        child = self.root / 'synthetic-receipts'
        child.mkdir()
        rgba = bytearray(128 * 128 * 4)
        rgba[3] = 1
        rgba = bytes(rgba)
        def chunk(kind, data):
            return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
        scanlines = b''.join(b'\0' + rgba[y*512:(y+1)*512] for y in range(128))
        png = (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB',128,128,8,6,0,0,0))
               + chunk(b'IDAT', zlib.compress(scanlines)) + chunk(b'IEND', b''))
        (child / 'capability-canvas.rgba').write_bytes(rgba)
        (child / 'capability-canvas.png').write_bytes(png)
        owner_sha = 'a' * 64
        identity = {'pid': 44, 'ppid': 33, 'pgid': 44, 'sid': 44, 'startTicks': '100',
                    'bootId': 'synthetic-control-only', 'executable': str(args.executable)}
        raw = {'schema': 'r0040-native-venue-capability/2', 'completed': True, 'childExited': True,
               'scriptSha256': args.expected_capability_sha256,
               'executableSha256': args.expected_executable_sha256,
               'expectedExecutableSha256': args.expected_executable_sha256,
               'executable': str(args.executable), 'nodeExecutable': str(args.node),
               'playwrightRoot': str(args.playwright_root),
               'playwrightPackageSha256': wrapper.digest(self.pw / 'package.json'),
               'playwrightVersion': 'control-only', 'ownerFile': str(args.lock / 'owner.txt'),
               'ownerSha256': owner_sha, 'supervisorPid': 22, 'browserPid': 44,
               'browserProcessIdentity': identity, 'childExitCode': 0, 'childSignal': None,
               'launchArgv': [str(args.executable), '--synthetic-control-only'],
               'canvas': {'width': 128, 'height': 128, 'devicePixelRatio': 1,
                          'rgbaSha256': hashlib.sha256(rgba).hexdigest(),
                          'pngSha256': hashlib.sha256(png).hexdigest(), 'alphaByteSum': 1, 'nonzeroAlphaPixels': 1},
               'externalNegative': 'blocked', 'routeBlocked': [wrapper.NEGATIVE_URL],
               'contentRequests': [wrapper.NEGATIVE_URL]}
        lease = {'schema': 'r0040-portable-capability-lease/1', 'released': True,
                 'ownerSha256': owner_sha, 'supervisorPid': 22, 'browserPid': 44,
                 'browserProcessIdentity': identity, 'childExitCode': 0, 'childSignal': None}
        supervision = {'cleanTerminal': True, 'allObservedOwnedProcessesAbsent': True, 'driverPid': 33,
                       'browserLeaseIdentity': {**identity, 'startTicks': 100}}
        def inspect(exit_code=0, exit_signal=None):
            for record, name in [(raw, 'capability-receipt.json'), (lease, 'lease.json')]:
                record.update(childExitCode=exit_code, childSignal=exit_signal)
                (child / name).write_text(json.dumps(record))
            return wrapper.validate_output(args, child, supervision, owner_sha, 22)
        return inspect

    def test_normal_browser_terminal_control_passes(self):
        result = self.receipt_fixture()()
        self.assertTrue(result['pass'], result['errors'])

    def test_matching_exit7_or_noninteger_zero_is_rejected(self):
        inspect = self.receipt_fixture()
        for exit_code in (7, False, None):
            with self.subTest(exit_code=exit_code):
                result = inspect(exit_code=exit_code)
                self.assertFalse(result['pass'])
                self.assertTrue(any('exit normally' in error for error in result['errors']))

    def test_matching_sigkill_browser_terminal_is_rejected(self):
        result = self.receipt_fixture()(exit_code=None, exit_signal='SIGKILL')
        self.assertFalse(result['pass'])
        self.assertTrue(any('exit normally' in error for error in result['errors']))


if __name__ == '__main__':
    unittest.main(verbosity=2)
