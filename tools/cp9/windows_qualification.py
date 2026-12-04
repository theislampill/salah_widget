#!/usr/bin/env python3
"""Run the real registered population in a disposable hosted Windows worktree.

The control helper comes from the candidate checkout; the subject runner and all
its inputs come from the detached subject worktree. A baseline comparison never
qualifies its failing subject. No capability is overridden in the runner.
"""
import argparse
import ctypes
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import re
import stat
import struct
import subprocess
import sys
import threading
import time


BASELINE = 'f40a6f1cc7d9c837aed1b55abfd15e1398bbaca5'
# The historical failing subject and the integrated closure candidate are
# distinct, immutable profiles. Recovered history changes the candidate ledger's
# bytes without changing its 13 active debt predicates.
SUBJECT_PROFILES = {
    'baseline': {'commandCount': 91, 'ledgerBlob': '914d03fd9f32edec4184e8e2a1fdd2ea3721279f'},
    'candidate': {'commandCount': 92, 'ledgerBlob': '1769bbf05cc2faff981d37974db6908392b33309'},
}
R0035_POPULATION_BLOB = '4364cdf85844f9f7c10ccc6925025083036c9c49'
R0035_POPULATION_SHA256 = 'a306d167be0d3c0d6296021f9979c2ed802c099f85a7406a00ade8df5bba2a99'
INTEGRATED_CENSUS_SHA256 = '905ac6d5dedde5f2bfc7052efcb43729e9fb5e101fff8c4890f27e89cca5ab8c'
R0035_COMMANDS = ('real-sky-r0035-measurement', 'real-sky-r0035-joined-host',
                  'real-sky-r0035-mean', 'r0035-baseline-red', 'r0035-closure-campaign-controller')
BASELINE_FAILURES = frozenset({
    'r0009-date-mutations', 'py-test_regression_ledger', 'vendor-scientific',
    'py-test_r0028_outcome_model', 'py-test_r0028_scientific_binding',
})
DECLARED = 'PASS_WITH_DECLARED_FAILURES'
DECLARED_EXITS = {
    'native-test-glob': 0,
    'r0022-lunar-consumers': 0,
    'r001d-mutations': 1,
    'r0022-lunar-consumers-direct': 1,
    'py-test_r0007_native_request': 1,
    'vendor-scientific': 1,
}
RETENTION_KEYS = {
    'R0028_NODE_EVIDENCE_OUTPUT': 'node',
    'R0028_PYTHON_EVIDENCE_OUTPUT': 'python',
    'R0028_FIXTURE_EVIDENCE_OUTPUT': 'fixture',
    'R0028_INTERRUPTION_EVIDENCE_DIR': 'interruption',
    'R0028_SCIENTIFIC_EVIDENCE_DIR': 'scientific',
    'R0028_RUNNER_EVIDENCE_OUTPUT': 'runner',
}
# Only the Windows CI envelope is enlarged; registered command limits are unchanged.
# Preparation and the runner share 45 minutes, leaving three minutes for cleanup,
# the second raw-byte scan and final receipts inside this 48-minute helper budget.
HELPER_BUDGET_SECONDS = 48 * 60
MAX_RUNNER_SECONDS = 45 * 60
FINALIZATION_RESERVE_SECONDS = 180
POSTCHECK_RESERVE_SECONDS = 30
OPERATION_DEADLINE = None


def qualification_profile(mode, head, population_blob=None):
    if mode not in SUBJECT_PROFILES:
        raise ValueError('unknown qualification role')
    if (mode == 'baseline') != (head == BASELINE):
        raise ValueError('historical baseline head and qualification role disagree')
    profile = dict(SUBJECT_PROFILES[mode])
    if mode == 'candidate' and population_blob == R0035_POPULATION_BLOB:
        path = Path(__file__).resolve().parents[2] / 'docs/state-contracts/R0028-windows-integrated-expected.json'
        raw = path.read_bytes()
        if hashlib.sha256(raw).hexdigest() != INTEGRATED_CENSUS_SHA256:
            raise ValueError('historical 92-command census bytes differ')
        integrated = json.loads(raw)
        names = [row['name'] for row in integrated['commands']] + list(R0035_COMMANDS)
        if (integrated['commandCount'] != profile['commandCount'] or integrated['ledgerBlob'] != profile['ledgerBlob']
                or len(names) != 97 or len(set(names)) != 97):
            raise ValueError('invalid fixed R0035 Windows candidate census')
        profile.update(commandCount=97, populationSha256=R0035_POPULATION_SHA256, expectedCommands=names)
    return profile


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def write_json(path, value):
    Path(path).write_bytes((json.dumps(value, indent=2, ensure_ascii=True) + '\n').encode('utf-8'))


def remaining_timeout(maximum, reserve=FINALIZATION_RESERVE_SECONDS):
    if OPERATION_DEADLINE is None:
        return maximum
    remaining = OPERATION_DEADLINE - time.monotonic() - reserve
    if remaining <= 0:
        raise TimeoutError('qualification deadline reached before another process could start')
    return min(maximum, remaining)


def capture(argv, *, cwd=None, timeout=120, reserve=FINALIZATION_RESERVE_SECONDS):
    child = subprocess.run(argv, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                           timeout=remaining_timeout(timeout, reserve=reserve))
    if child.returncode:
        raise RuntimeError(f'{argv[0]} exited {child.returncode}: '
                           + child.stderr.decode('utf-8', 'replace')[-4000:])
    return child.stdout.decode('utf-8', 'strict').strip()


def git(root, *args, reserve=FINALIZATION_RESERVE_SECONDS):
    return capture(['git', '-C', str(root), *args], reserve=reserve)


def git_byte_policy(root):
    """Record effective and global policy, including the policy inherited by new repos."""
    expected = {'core.autocrlf': 'false', 'core.eol': 'lf'}
    observation = {'root': str(root), 'global': {}, 'effective': {}, 'issues': []}
    for scope in ('global', 'effective'):
        for key, value in expected.items():
            argv = ['git', '-C', str(root), 'config']
            if scope == 'global':
                argv.append('--global')
            child = subprocess.run([*argv, '--get', key], stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                   timeout=remaining_timeout(30))
            if child.returncode not in (0, 1):
                raise RuntimeError('could not read Git byte policy: ' + child.stderr.decode('utf-8', 'replace'))
            actual = child.stdout.decode('utf-8', 'strict').strip() if child.returncode == 0 else None
            observation[scope][key] = actual
            if actual is None or actual.lower() != value:
                observation['issues'].append(f'{scope} {key} must be {value}; observed {actual!r}')
    observation['status'] = 'verified' if not observation['issues'] else 'refused'
    return observation


def verify_worktree_bytes(root, *, revision='HEAD', paths=None, phase='before-launch',
                          reserve_seconds=FINALIZATION_RESERVE_SECONDS):
    """Compare raw regular-file bytes with immutable Git blob IDs, without filters.

    Git status may normalize CRLF and report a clean tree. This scan does not use
    the index, text decoding, clean/smudge filters or git hash-object's filters.
    Only mismatches are retained; the ordered digest binds all observed rows.
    """
    started = time.monotonic()
    inventory = hashlib.sha256()
    result = {'schema': 'salah-git-worktree-bytes/1', 'root': str(root), 'revision': revision,
              'selection': list(paths) if paths is not None else None,
              'phase': phase, 'status': 'refused', 'complete': False, 'regularFiles': 0,
              'checkedFiles': 0, 'bytes': 0, 'seconds': 0, 'inventorySha256': None,
              'inventoryAlgorithm': 'sha256 of ordered ASCII JSON rows plus LF; raw Git blob IDs use SHA1',
              'mismatches': [], 'errors': []}

    def record(row):
        inventory.update(json.dumps(row, sort_keys=True, ensure_ascii=True,
                                    separators=(',', ':')).encode('ascii') + b'\n')
        if not row['matched']:
            result['mismatches'].append(row)

    def identity(info):
        return (info.st_dev, info.st_ino, info.st_mode, info.st_size, info.st_mtime_ns, info.st_ctime_ns)

    try:
        argv = ['git', '-C', str(root), 'ls-tree', '-r', '-z', revision]
        if paths is not None:
            argv.extend(['--', *paths])
        child = subprocess.run(argv, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                               timeout=remaining_timeout(120, reserve=reserve_seconds))
        if child.returncode:
            raise RuntimeError('Git tree enumeration failed: ' + child.stderr.decode('utf-8', 'replace'))
        entries = []
        for raw in child.stdout.split(b'\0'):
            if not raw:
                continue
            metadata, name = raw.split(b'\t', 1)
            mode, kind, blob = metadata.decode('ascii').split(' ')
            entries.append((mode, kind, blob, os.fsdecode(name)))
        result['regularFiles'] = sum(mode in ('100644', '100755') and kind == 'blob'
                                     for mode, kind, _, _ in entries)
        for mode, kind, expected, name in entries:
            remaining_timeout(1, reserve=reserve_seconds)
            row = {'path': name, 'mode': mode, 'expectedBlob': expected, 'observedBlob': None,
                   'bytes': 0, 'matched': False}
            if mode not in ('100644', '100755') or kind != 'blob':
                row['error'] = 'tracked non-regular entry is unsupported by this symlink-unavailable profile'
                record(row)
                continue
            try:
                path = Path(root) / name
                before = path.lstat()
                if not stat.S_ISREG(before.st_mode):
                    raise ValueError('tracked regular file is not an ordinary file')
                with path.open('rb') as stream:
                    opened = os.fstat(stream.fileno())
                    if identity(opened) != identity(before):
                        raise ValueError('file identity changed before reading')
                    blob = hashlib.sha1(b'blob ' + str(opened.st_size).encode('ascii') + b'\0')
                    while True:
                        remaining_timeout(1, reserve=reserve_seconds)
                        chunk = stream.read(1024 * 1024)
                        if not chunk:
                            break
                        blob.update(chunk)
                        row['bytes'] += len(chunk)
                        result['bytes'] += len(chunk)
                    row['observedBlob'] = blob.hexdigest()
                    if identity(os.fstat(stream.fileno())) != identity(opened) or identity(path.lstat()) != identity(opened):
                        raise ValueError('file identity changed while reading')
                row['matched'] = row['observedBlob'] == expected
            except (OSError, ValueError, TimeoutError) as error:
                row['error'] = type(error).__name__ + ': ' + str(error)
                if isinstance(error, TimeoutError):
                    record(row)
                    raise
            result['checkedFiles'] += 1
            record(row)
        if not entries:
            raise ValueError('raw byte scan selected no tracked source files')
        result['complete'] = True
        result['status'] = 'verified' if not result['mismatches'] else 'refused'
    except (OSError, ValueError, RuntimeError, TimeoutError, subprocess.TimeoutExpired) as error:
        result['errors'].append(type(error).__name__ + ': ' + str(error))
    finally:
        result['inventorySha256'] = inventory.hexdigest()
        result['seconds'] = round(time.monotonic() - started, 3)
    return result


def compare_receipt(receipt, context, mode, exit_code, *, scientific_bytes=None, scientific_path=None):
    """Compare actual process/receipt facts; this does not re-adjudicate cases."""
    issues = []

    def require(condition, message):
        if not condition:
            issues.append(message)

    def prepared(row, name, *, scientific=False):
        preparation = row.get('launchPreparation', {})
        require(preparation.get('schema') == 'salah-launch-preparation/1'
                and preparation.get('status') == 'verified'
                and preparation.get('childAttempted') is True
                and preparation.get('errors') == [], name + ': launch preparation was not verified before attempting the child')
        paths = preparation.get('paths', [])
        roles = {item.get('role') for item in paths}
        required_roles = {'workingDirectory', 'temporaryRoot', 'temporaryDirectory',
                          'runtimeChannel', 'runtimeEvents', 'runtimeCode'}
        if scientific:
            required_roles.add('scientificResultsDirectory')
        require(required_roles.issubset(roles),
                name + ': mandatory launch directory records are missing')
        for item in paths:
            require(item.get('existsAtLaunch') is True and item.get('identityMatches') is True
                    and item.get('observedType') == item.get('expectedState'),
                    name + ': prepared path was absent, replaced or of the wrong type: ' + str(item.get('role')))
            if item.get('role') in required_roles:
                require(item.get('expectedState') == 'directory', name + ': required directory role has the wrong type')

    baseline = mode == 'baseline'
    try:
        profile = qualification_profile(mode, context.get('subjectHead'), context.get('populationBlob'))
    except ValueError as error:
        require(False, str(error))
        profile = {'commandCount': 0, 'ledgerBlob': None}
    expected_count = profile['commandCount']
    require(context.get('qualificationRole') == mode, 'inspected subject belongs to another qualification role')
    require(context.get('ledgerBlob') == profile['ledgerBlob'], 'subject ledger blob differs from its exact role profile')
    expected_failed = BASELINE_FAILURES if baseline else frozenset()
    expected_verdict = 'FAIL' if baseline else DECLARED + ' (13)'
    require(mode in ('candidate', 'baseline'), 'unknown comparison role')
    require(type(exit_code) is int and exit_code == (1 if baseline else 3),
            'runner process exit does not match the expected ordinary exit')
    require(receipt.get('schema') == 'salah-native-regressions/2', 'unexpected receipt schema')
    require(receipt.get('verdict') == expected_verdict, 'aggregate verdict differs')
    require(receipt.get('status') == ('FAIL' if baseline else DECLARED), 'aggregate state differs')
    require(receipt.get('setupErrors') == [], 'setup errors or missing setup record')
    require(receipt.get('sourceUnchanged') is True, 'source was changed or not rechecked')
    source = receipt.get('identity', {}).get('source', {})
    require(source.get('head') == context['subjectHead'], 'receipt names another commit')
    require(source.get('tree') == context['subjectTree'], 'receipt names another tree')
    require(source.get('available') is True and source.get('workingChanges') == []
            and source.get('kind') == 'git-tree-with-working-overlay', 'source identity is not a clean Git tree')
    require(receipt.get('identity', {}).get('runnerSha256') == context['runnerSha256'],
            'runner bytes differ from the worktree')
    require(receipt.get('population', {}).get('sha256') == context['populationSha256'],
            'population bytes differ from the worktree')
    if 'populationSha256' in profile:
        require(context['populationSha256'] == profile['populationSha256'],
                'subject population bytes differ from its exact qualification profile')
    ledger = receipt.get('ledger', {})
    require(ledger.get('sha256') == context['ledgerSha256'], 'ledger bytes differ from the worktree')
    require(ledger.get('capabilities', {}).get('symlink-unavailable') is True,
            'runner did not independently observe unavailable symlinks')
    host = receipt.get('identity', {}).get('host', {})
    require(str(host.get('platform', '')).startswith('Windows-'), 'subject was not run on Windows')
    require(str(host.get('python', '')).startswith('3.11.'), 'subject Python is not 3.11')
    require(host.get('node') == 'v24.14.0', 'subject Node is not 24.14.0')
    rows = receipt.get('commands', [])
    names = [row.get('name') for row in rows]
    planned = [row.get('name') for row in receipt.get('plannedCommands', [])]
    expected_names = context['expectedCommands']
    require(len(expected_names) == expected_count and len(set(expected_names)) == expected_count,
            'subject plan differs from its exact role population')
    if 'expectedCommands' in profile:
        require(expected_names == profile['expectedCommands'], 'subject plan differs from the fixed R0035 candidate census')
    require(names == expected_names and planned == expected_names, 'executed/planned population differs from the full source plan')
    require(len(rows) == expected_count and len(set(names)) == expected_count,
            'receipt is partial or repeats command identities')
    failed = {row.get('name') for row in rows if row.get('status') == 'FAIL'}
    require(failed == expected_failed, 'failed command set differs')
    entries = {entry['id']: entry for entry in context['activeEntries']}
    require(len(entries) == 13 and ledger.get('active') == 13, 'active ledger is not the unchanged 13-entry ledger')
    observed_ids = []
    for row in rows:
        name = row.get('name')
        execution = row.get('execution', {})
        require(execution.get('state') == 'exited' and type(row.get('exitCode')) is int
                and type(execution.get('returnCode')) is int
                and execution.get('returnCode') == row.get('exitCode'), f'{name}: command did not exit normally')
        status = row.get('status')
        row_ledger = row.get('ledger', {})
        if not baseline:
            prepared(row, name, scientific=name == 'vendor-scientific')
        if name in expected_failed:
            require(status == 'FAIL' and row.get('exitCode') == 1, f'{name}: expected baseline FAIL/1 is absent')
            require(not any(row_ledger.get(key) for key in ('expectedFail', 'declaredNotExecuted', 'declaredIncomplete')),
                    f'{name}: failed baseline command received partial declaration credit')
            continue
        require(status in ('PASS', DECLARED), f'{name}: row is not PASS or exactly declared')
        expected_status = DECLARED if name in DECLARED_EXITS else 'PASS'
        require(status == expected_status and row.get('exitCode') == DECLARED_EXITS.get(name, 0),
                f'{name}: status/exit differs from its exact ledger obligation')
        require(row.get('output', {}).get('complete') is True, f'{name}: output evidence is incomplete')
        for key in ('declaredIncomplete', 'unexpectedFail', 'unexpectedNotExecuted',
                    'unexpectedPass', 'notExecuted', 'notAdjudicated'):
            require(row_ledger.get(key) == [], f'{name}: {key} is nonempty or absent')
        hits = []
        for key, kind in (('expectedFail', 'case-fail'), ('declaredNotExecuted', 'case-not-executed')):
            for hit in row_ledger.get(key, []):
                entry = entries.get(hit.get('id'), {})
                require(entry.get('command') == name and entry.get('case') == hit.get('case')
                        and entry.get('kind') == kind, f'{name}: declaration does not match the exact ledger owner/case')
                hits.append(hit.get('id'))
        observed_ids.extend(hits)
        require(bool(hits) == (status == DECLARED), f'{name}: row status and declarations disagree')
        require(status != 'PASS' or row.get('exitCode') == 0, f'{name}: PASS has a nonzero process exit')
    wanted_ids = sorted(entry_id for entry_id, entry in entries.items()
                        if entry['command'] not in expected_failed)
    require(sorted(observed_ids) == wanted_ids, 'declarations are missing, duplicated or assigned to failed commands')
    require(ledger.get('declared') == wanted_ids, 'aggregate declarations differ from exact row declarations')
    if not baseline:
        scientific = {}
        try:
            if not isinstance(scientific_bytes, bytes) or scientific_path is None:
                raise ValueError('missing scientific receipt bytes or path')
            scientific = json.loads(scientific_bytes)
            if not isinstance(scientific, dict):
                raise ValueError('scientific receipt is not an object')
        except (ValueError, UnicodeError) as error:
            require(False, 'nested scientific journal is unreadable: ' + str(error))
            scientific = {}
        vendor = next((row for row in rows if row.get('name') == 'vendor-scientific'), {})
        output = vendor.get('output', {})
        expected_path = str(Path(scientific_path).resolve()) if scientific_path is not None else None
        bound = [item for item in output.get('boundEvidence', [])
                 if expected_path is not None and str(Path(item.get('path', '')).resolve()) == expected_path]
        consumed_sha = hashlib.sha256(scientific_bytes).hexdigest() if isinstance(scientific_bytes, bytes) else None
        require(len(bound) == 1 and bound[0].get('sha256') == consumed_sha,
                'consumed scientific journal is not bound to the outer command evidence')
        require(expected_path is not None and scientific.get('outputDirectory') == str(Path(expected_path).parent),
                'nested scientific journal names another output directory')
        invocation = output.get('evidence', {}).get('invocation')
        require(isinstance(invocation, str) and bool(invocation)
                and scientific.get('invocation') == invocation,
                'nested scientific journal names another command invocation')
        children = scientific.get('commands', [])
        require(scientific.get('status') == 'FAIL' and scientific.get('complete') is True
                and scientific.get('oracleUnchanged') is True,
                'nested scientific journal is missing, incomplete or changed its oracle')
        require([child.get('name') for child in children] == ['viewer-build', 'scientific-js', 'scientific-python'],
                'nested scientific child population differs')
        require([child.get('exitCode') for child in children] == [0, 1, 0],
                'nested scientific child exit vector is not the exact declared [0,1,0]')
        for child in children:
            prepared(child, 'vendor-scientific/' + str(child.get('name')), scientific=True)
            require(type(child.get('exitCode')) is int
                    and type(child.get('execution', {}).get('returnCode')) is int
                    and child.get('execution') == {'state': 'exited', 'returnCode': child.get('exitCode')},
                    'nested scientific child did not exit normally')
    return {'schema': 'salah-windows-qualification-comparison/1', 'role': mode,
            'subjectVerdict': receipt.get('verdict'), 'subjectExitCode': exit_code,
            'expectedVerdict': expected_verdict, 'expectedExitCode': 1 if baseline else 3,
            'expectedCommandCount': expected_count, 'observedCommandCount': len(rows),
            'expectedLedgerBlob': profile['ledgerBlob'], 'observedLedgerBlob': context.get('ledgerBlob'),
            'expectedFailedCommands': sorted(expected_failed), 'observedFailedCommands': sorted(failed),
            'expectedDeclaredIds': wanted_ids, 'observedDeclaredIds': ledger.get('declared'),
            'expectationMatched': not issues, 'subjectQualified': not baseline and not issues,
            'comparisonProcessExitCode': 1 if baseline or issues else 0,
            'scope': 'Full registered source-contract population only; no native rendering or acceptance claim.',
            'issues': issues}


def remove_symlink_privilege():
    """Remove this process token's privilege, inherited by ordinary child processes.

    Microsoft: securitybaseapi/AdjustTokenPrivileges, SE_PRIVILEGE_REMOVED.
    Removal cannot be reversed by a child merely enabling its token privilege.
    """
    from ctypes import wintypes
    kernel = ctypes.WinDLL('kernel32', use_last_error=True)
    advapi = ctypes.WinDLL('advapi32', use_last_error=True)

    class Luid(ctypes.Structure):
        _fields_ = [('LowPart', wintypes.DWORD), ('HighPart', wintypes.LONG)]

    class Privilege(ctypes.Structure):
        _fields_ = [('Luid', Luid), ('Attributes', wintypes.DWORD)]

    class OnePrivilege(ctypes.Structure):
        _fields_ = [('PrivilegeCount', wintypes.DWORD), ('Privileges', Privilege * 1)]

    kernel.GetCurrentProcess.restype = wintypes.HANDLE
    kernel.CloseHandle.argtypes = [wintypes.HANDLE]
    kernel.CloseHandle.restype = wintypes.BOOL
    advapi.OpenProcessToken.argtypes = [wintypes.HANDLE, wintypes.DWORD, ctypes.POINTER(wintypes.HANDLE)]
    advapi.OpenProcessToken.restype = wintypes.BOOL
    advapi.LookupPrivilegeValueW.argtypes = [wintypes.LPCWSTR, wintypes.LPCWSTR, ctypes.POINTER(Luid)]
    advapi.LookupPrivilegeValueW.restype = wintypes.BOOL
    advapi.GetTokenInformation.argtypes = [wintypes.HANDLE, wintypes.DWORD, wintypes.LPVOID,
                                         wintypes.DWORD, ctypes.POINTER(wintypes.DWORD)]
    advapi.GetTokenInformation.restype = wintypes.BOOL
    advapi.AdjustTokenPrivileges.argtypes = [wintypes.HANDLE, wintypes.BOOL, ctypes.POINTER(OnePrivilege),
                                           wintypes.DWORD, wintypes.LPVOID, wintypes.LPVOID]
    advapi.AdjustTokenPrivileges.restype = wintypes.BOOL
    token = wintypes.HANDLE()
    if not advapi.OpenProcessToken(kernel.GetCurrentProcess(), 0x0020 | 0x0008, ctypes.byref(token)):
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        luid = Luid()
        if not advapi.LookupPrivilegeValueW(None, 'SeCreateSymbolicLinkPrivilege', ctypes.byref(luid)):
            raise ctypes.WinError(ctypes.get_last_error())

        def present():
            size = wintypes.DWORD()
            advapi.GetTokenInformation(token, 3, None, 0, ctypes.byref(size))
            if size.value < 4:
                raise ctypes.WinError(ctypes.get_last_error())
            buffer = ctypes.create_string_buffer(size.value)
            if not advapi.GetTokenInformation(token, 3, buffer, size, ctypes.byref(size)):
                raise ctypes.WinError(ctypes.get_last_error())
            count = wintypes.DWORD.from_buffer_copy(buffer).value
            for index in range(count):
                item = Privilege.from_buffer_copy(buffer, 4 + index * ctypes.sizeof(Privilege))
                if (item.Luid.LowPart, item.Luid.HighPart) == (luid.LowPart, luid.HighPart):
                    return True
            return False

        before = present()
        change = OnePrivilege(1, (Privilege(luid, 0x00000004),))  # SE_PRIVILEGE_REMOVED
        ctypes.set_last_error(0)
        if not advapi.AdjustTokenPrivileges(token, False, ctypes.byref(change), 0, None, None):
            raise ctypes.WinError(ctypes.get_last_error())
        error = ctypes.get_last_error()
        after = present()
        if after or error not in (0, 1300) or (before and error != 0):
            raise RuntimeError(f'symlink privilege removal not proved: before={before}, after={after}, error={error}')
        return {'name': 'SeCreateSymbolicLinkPrivilege', 'action': 'SE_PRIVILEGE_REMOVED',
                'presentBefore': before, 'presentAfter': after, 'adjustLastError': error,
                'processId': os.getpid()}
    finally:
        kernel.CloseHandle(token)


def disable_developer_mode():
    import winreg
    key_name = r'SOFTWARE\Microsoft\Windows\CurrentVersion\AppModelUnlock'
    access = winreg.KEY_QUERY_VALUE | winreg.KEY_SET_VALUE | winreg.KEY_WOW64_64KEY
    with winreg.CreateKeyEx(winreg.HKEY_LOCAL_MACHINE, key_name, 0, access) as key:
        try:
            before = winreg.QueryValueEx(key, 'AllowDevelopmentWithoutDevLicense')[0]
        except FileNotFoundError:
            before = None
        winreg.SetValueEx(key, 'AllowDevelopmentWithoutDevLicense', 0, winreg.REG_DWORD, 0)
        after = winreg.QueryValueEx(key, 'AllowDevelopmentWithoutDevLicense')[0]
    if after != 0:
        raise RuntimeError('Developer Mode was not disabled')
    return {'registryKey': 'HKLM\\' + key_name, 'value': 'AllowDevelopmentWithoutDevLicense',
            'before': before, 'after': after, 'scope': 'disposable GitHub-hosted Windows VM'}


def probe_symlinks(directory, receipt_parent):
    """Real file and directory attempts from this token and a child Node token."""
    directory.mkdir()
    target = directory / 'target.txt'
    expected_bytes = b'capability probe\n'
    target.write_bytes(expected_bytes)
    (directory / 'target-directory').mkdir()
    ordinary = {'file': str(target), 'targetContentSha256': digest(target),
                'targetReadbackMatches': target.read_bytes() == expected_bytes,
                'directory': str(directory / 'target-directory'),
                'ordinaryDirectoryExists': (directory / 'target-directory').is_dir()}
    observations = []
    for kind, source in [('file', target), ('directory', directory / 'target-directory')]:
        link = directory / ('python-' + kind)
        try:
            os.symlink(source, link, target_is_directory=kind == 'directory')
            observation = {'runtime': 'python', 'kind': kind, 'created': True}
            link.unlink() if kind == 'file' else link.rmdir()
        except OSError as error:
            observation = {'runtime': 'python', 'kind': kind, 'created': False,
                           'errno': error.errno, 'winerror': error.winerror, 'message': str(error)}
        observations.append(observation)
    script = r"""
const fs=require('node:fs'), path=require('node:path');
const dir=process.argv[1], rows=[];
for(const [kind,target] of [['file','target.txt'],['directory','target-directory']]) {
  const link=path.join(dir,'node-'+kind);
  try { fs.symlinkSync(path.join(dir,target),link,kind==='file'?'file':'dir');
    rows.push({runtime:'node',kind,created:true}); fs.unlinkSync(link);
  } catch(error) { rows.push({runtime:'node',kind,created:false,code:error.code,
                             errno:error.errno,message:error.message}); }
}
process.stdout.write(JSON.stringify(rows));
"""
    observations.extend(json.loads(capture(['node', '-e', script, str(directory)])))
    same_volume = directory.stat().st_dev == receipt_parent.stat().st_dev
    good = (same_volume and ordinary['targetReadbackMatches'] and ordinary['ordinaryDirectoryExists']
            and len(observations) == 4 and all(
        row.get('created') is False and (row.get('winerror') == 1314 if row['runtime'] == 'python'
                                        else row.get('code') == 'EPERM') for row in observations))
    return {'probeDirectory': str(directory), 'receiptParent': str(receipt_parent),
            'sameVolume': same_volume, 'ordinaryWrites': ordinary,
            'observations': observations, 'unavailableProved': good}


def inspect_subject(control, subject, expected_head, *, mode='candidate', byte_audit_path=None):
    if not (subject / '.git').is_file():
        raise RuntimeError('subject must have a Git worktree .git file')
    head = git(subject, 'rev-parse', '--verify', 'HEAD')
    tree = git(subject, 'rev-parse', '--verify', 'HEAD^{tree}')
    common = git(subject, 'rev-parse', '--path-format=absolute', '--git-common-dir')
    if head != expected_head or Path(common).resolve() != Path(git(control, 'rev-parse', '--path-format=absolute', '--git-common-dir')).resolve():
        raise RuntimeError('worktree source/common-directory identity differs')
    if git(subject, 'status', '--porcelain', '--untracked-files=all'):
        raise RuntimeError('subject worktree is not clean before launch')
    detached = subprocess.run(['git', '-C', str(subject), 'symbolic-ref', '-q', 'HEAD'],
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=remaining_timeout(30))
    if detached.returncode != 1:
        raise RuntimeError('subject worktree is not detached')
    byte_policy = git_byte_policy(subject)
    if byte_policy['status'] != 'verified':
        raise RuntimeError('subject Git byte policy differs: ' + json.dumps(byte_policy))
    byte_identity = verify_worktree_bytes(subject, revision=head, phase='before-launch')
    if byte_audit_path is not None:
        write_json(byte_audit_path, byte_identity)
    if byte_identity['status'] != 'verified':
        raise RuntimeError('subject raw bytes differ from Git before launch; see subject-byte-identity-before.json')
    population_blob = git(subject, 'rev-parse', 'HEAD:tests/regression-population.json')
    population_sha = digest(subject / 'tests/regression-population.json')
    profile = qualification_profile(mode, head, population_blob)
    if 'populationSha256' in profile and population_sha != profile['populationSha256']:
        raise RuntimeError('the subject population differs from its exact qualification profile')
    ledger = subject / 'tests/expected-failures.json'
    ledger_blob = git(subject, 'rev-parse', 'HEAD:tests/expected-failures.json')
    if ledger_blob != profile['ledgerBlob']:
        raise RuntimeError('the subject ledger differs from its exact qualification profile')
    # Inspect the source plan in a fresh process; do not run selected substitute fixtures.
    program = ("import json,runpy,sys; from pathlib import Path; root=Path(sys.argv[1]); "
               "sys.path.insert(0,str(root/'tools/cp9')); "
               "m=runpy.run_path(str(root/'tools/cp9/run_native_regressions.py')); "
               "manifest,errors=m['load_population'](root); "
               "print(json.dumps({'errors':errors,'names':[s[0] for s in m['build_plan'](root,manifest=manifest)]}))")
    plan = json.loads(capture([sys.executable, '-B', '-c', program, str(subject)], cwd=subject))
    expected_count = profile['commandCount']
    if (plan['errors'] or len(plan['names']) != expected_count or len(set(plan['names'])) != expected_count
            or 'expectedCommands' in profile and plan['names'] != profile['expectedCommands']):
        raise RuntimeError('subject does not have its exact error-free role population: ' + json.dumps(plan))
    return {'subjectHead': head, 'subjectTree': tree, 'gitFile': str(subject / '.git'),
            'gitDirectory': git(subject, 'rev-parse', '--absolute-git-dir'), 'gitCommonDirectory': common,
            'gitBytePolicy': byte_policy, 'sourceByteIdentityBefore': byte_identity,
            'detached': True, 'runnerSha256': digest(subject / 'tools/cp9/run_native_regressions.py'),
            'populationSha256': population_sha, 'populationBlob': population_blob,
            'ledgerSha256': digest(ledger), 'ledgerBlob': ledger_blob, 'qualificationRole': mode,
            'expectedCommands': plan['names'],
            'activeEntries': [entry for entry in json.loads(ledger.read_bytes())['entries'] if entry['status'] == 'active']}


def run_subject(subject, out, console_log):
    environment = dict(os.environ, PYTHONUTF8='1', PYTHONDONTWRITEBYTECODE='1')
    # Debug evidence is uploaded with the receipt. The runner retires out/tmp.
    for key, child in RETENTION_KEYS.items():
        environment[key] = str(out / 'e' / 'debug' / child)
    argv = [sys.executable, '-B', str(subject / 'tools/cp9/run_native_regressions.py'),
            '--root', str(subject), '--output', str(out), '--debug-runtime']
    started = time.monotonic()
    wait_seconds = remaining_timeout(MAX_RUNNER_SECONDS)
    process_path = console_log.with_name('runner-process.json')
    record = {'schema': 'salah-windows-runner-process/1', 'argv': argv,
              'workingDirectory': str(subject), 'state': 'starting', 'processId': None,
              'returnCode': None, 'timedOut': False, 'cleanup': None, 'consoleErrors': [],
              'watchdogSeconds': wait_seconds,
              'retentionDirectories': {key: environment[key] for key in RETENTION_KEYS}}
    write_json(process_path, record)
    with console_log.open('wb') as log:
        child = None
        reader = None
        errors = []

        def pump():
            try:
                while chunk := child.stdout.read1(65536):
                    log.write(chunk)
                    log.flush()
                    sys.stdout.buffer.write(chunk)
                    sys.stdout.buffer.flush()
            except (OSError, ValueError) as error:
                errors.append(str(error))

        try:
            child = subprocess.Popen(argv, cwd=subject, env=environment, stdout=subprocess.PIPE,
                                     stderr=subprocess.STDOUT)
            record.update(state='running', processId=child.pid)
            write_json(process_path, record)
            reader = threading.Thread(target=pump, daemon=True)
            reader.start()
            child.wait(timeout=wait_seconds)
        except subprocess.TimeoutExpired:
            record['timedOut'] = True
        except Exception as error:
            errors.append(type(error).__name__ + ': ' + str(error))
        finally:
            # Only address the PID while this retained process handle proves it is live.
            if child is not None and child.poll() is None:
                cleanup = {'method': 'taskkill-tree', 'returnCode': None}
                try:
                    killed = subprocess.run(['taskkill', '/PID', str(child.pid), '/T', '/F'],
                                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=20)
                    cleanup.update(returnCode=killed.returncode, output=killed.stdout.decode('utf-8', 'replace'))
                except (OSError, subprocess.TimeoutExpired) as error:
                    cleanup['error'] = str(error)
                if child.poll() is None:
                    try:
                        child.kill()  # Retained process handle; bounded fallback for the root.
                    except OSError as error:
                        cleanup['rootKillError'] = str(error)
                try:
                    child.wait(timeout=15)
                except subprocess.TimeoutExpired:
                    errors.append('runner root did not exit after termination')
                record['cleanup'] = cleanup
            if reader is not None:
                reader.join(timeout=15)
                if reader.is_alive():
                    errors.append('runner output pipe did not close after the root exited')
                elif child is not None:
                    child.stdout.close()
            record.update(state='finished', returnCode=child.returncode if child is not None else None,
                          consoleErrors=list(errors), seconds=round(time.monotonic() - started, 3))
            write_json(process_path, record)
    return record


def main(argv=None):
    global OPERATION_DEADLINE
    OPERATION_DEADLINE = time.monotonic() + HELPER_BUDGET_SECONDS
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--mode', choices=['candidate', 'baseline'], required=True)
    parser.add_argument('--subject', required=True)
    parser.add_argument('--control-root', type=Path, required=True)
    parser.add_argument('--job-root', type=Path, required=True)
    args = parser.parse_args(argv)
    evidence = args.job_root.resolve() / 'evidence'
    evidence.mkdir(parents=True, exist_ok=False)
    profile = {'schema': 'salah-windows-worktree-environment/1', 'role': args.mode,
               'requestedSubject': args.subject, 'platform': platform.platform(),
               'python': platform.python_version(), 'pythonExecutable': sys.executable,
               'imageOS': os.environ.get('ImageOS'), 'imageVersion': os.environ.get('ImageVersion'),
               'githubRunId': os.environ.get('GITHUB_RUN_ID'), 'githubRunAttempt': os.environ.get('GITHUB_RUN_ATTEMPT'),
               'helperBudgetSeconds': HELPER_BUDGET_SECONDS,
               'maximumRunnerSeconds': MAX_RUNNER_SECONDS,
               'finalizationReserveSeconds': FINALIZATION_RESERVE_SECONDS,
               'postcheckReserveSeconds': POSTCHECK_RESERVE_SECONDS,
               'scope': 'Disposable hosted Windows Server; worktree and symlink-capability reproduction, not Windows 11.'}
    comparison = {'schema': 'salah-windows-qualification-comparison/1', 'role': args.mode,
                  'expectationMatched': False, 'subjectQualified': False, 'issues': []}
    phase = 'host-profile'
    try:
        if os.name != 'nt' or os.environ.get('GITHUB_ACTIONS') != 'true' or os.environ.get('RUNNER_ENVIRONMENT') != 'github-hosted':
            raise RuntimeError('privilege/Developer Mode changes are restricted to disposable GitHub-hosted Windows jobs')
        if sys.version_info[:2] != (3, 11) or struct.calcsize('P') != 8:
            raise RuntimeError('requires CPython 3.11 x64')
        profile['node'] = capture(['node', '--version'])
        profile['nodeArchitecture'] = capture(['node', '-p', 'process.arch'])
        profile['dependencies'] = {name: importlib.metadata.version(name) for name in ('numpy', 'scipy')}
        if profile['node'] != 'v24.14.0' or profile['nodeArchitecture'] != 'x64' or profile['dependencies'] != {'numpy': '2.3.5', 'scipy': '1.17.1'}:
            raise RuntimeError('runtime or scientific dependencies do not match the pinned profile')
        if not re.fullmatch(r'[0-9a-f]{40}', args.subject) or (args.mode == 'baseline' and args.subject != BASELINE):
            raise RuntimeError('subject must be an exact permitted commit')
        control = args.control_root.resolve()
        profile['controlHead'] = git(control, 'rev-parse', 'HEAD')
        profile['controlTree'] = git(control, 'rev-parse', 'HEAD^{tree}')
        if profile['controlHead'] != os.environ.get('GATE_SHA'):
            raise RuntimeError('control helper checkout differs from requested candidate head')
        if args.mode == 'candidate' and args.subject != profile['controlHead']:
            raise RuntimeError('candidate subject differs from the control head')
        phase = 'control-git-configuration'
        profile['gitBytePolicy'] = git_byte_policy(control)
        if profile['gitBytePolicy']['status'] != 'verified':
            raise RuntimeError('global/effective Git byte policy does not preserve source bytes')
        phase = 'control-helper-bytes'
        if Path(__file__).resolve() != (control / 'tools/cp9/windows_qualification.py').resolve():
            raise RuntimeError('executed helper is outside the candidate control checkout')
        helper_identity = verify_worktree_bytes(
            control, revision=profile['controlHead'], phase=phase,
            paths=['tools/cp9/windows_qualification.py', 'tools/cp9/windows_qualification.ps1'])
        profile['controlHelperByteIdentity'] = helper_identity
        write_json(evidence / 'control-helper-byte-identity.json', helper_identity)
        if helper_identity['status'] != 'verified' or helper_identity['checkedFiles'] != 2:
            raise RuntimeError('executed control helpers differ from their immutable Git blobs')
        profile['helperSha256'] = digest(__file__)
        phase = 'host-capabilities'
        profile['developerMode'] = disable_developer_mode()
        profile['tokenPrivilege'] = remove_symlink_privilege()
        profile['symlinks'] = probe_symlinks(evidence / 'capability-probe', evidence)
        write_json(evidence / 'environment.json', profile)
        if not profile['symlinks']['unavailableProved']:
            raise RuntimeError('real Python/Node symlink refusal was not proved on the receipt volume')
        phase = 'subject-preparation'
        subject = args.job_root.resolve() / 'subject'
        if args.mode == 'baseline':
            available = subprocess.run(['git', '-C', str(control), 'cat-file', '-e', BASELINE + '^{commit}'],
                                       stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=remaining_timeout(30))
            if available.returncode:
                capture(['git', '-C', str(control), 'fetch', '--no-tags', 'origin', BASELINE], timeout=300)
        capture(['git', '-C', str(control), 'worktree', 'add', '--detach', str(subject), args.subject], timeout=300)
        phase = 'subject-prelaunch-source'
        context = inspect_subject(control, subject, args.subject, mode=args.mode,
                                  byte_audit_path=evidence / 'subject-byte-identity-before.json')
        profile['subject'] = context
        write_json(evidence / 'environment.json', profile)
        out = evidence / 'receipt with spaces'
        phase = 'population'
        process = run_subject(subject, out, evidence / 'runner-console.log')
        comparison['subjectExitCode'] = process['returnCode']
        phase = 'subject-postrun-source'
        after = verify_worktree_bytes(subject, revision=context['subjectHead'], phase='after-population',
                                      reserve_seconds=POSTCHECK_RESERVE_SECONDS)
        profile['sourceByteIdentityAfter'] = after
        write_json(evidence / 'subject-byte-identity-after.json', after)
        byte_comparison = {'before': context['sourceByteIdentityBefore']['inventorySha256'],
                           'after': after['inventorySha256'],
                           'bothMatchHead': (context['sourceByteIdentityBefore']['status'] == 'verified'
                                             and after['status'] == 'verified'),
                           'sameInventory': context['sourceByteIdentityBefore']['inventorySha256'] == after['inventorySha256']}
        phase = 'receipt-comparison'
        receipt_bytes = (out / 'results.json').read_bytes()
        receipt = json.loads(receipt_bytes)
        # Preserve known subject facts even if a required nested journal is unreadable.
        comparison.update(subjectVerdict=receipt.get('verdict'), subjectExitCode=process['returnCode'])
        scientific_path = out / 'scientific/results.json'
        scientific_bytes = (scientific_path.read_bytes()
                            if args.mode == 'candidate' and scientific_path.is_file() else None)
        comparison = compare_receipt(receipt, context, args.mode, process['returnCode'],
                                     scientific_bytes=scientific_bytes, scientific_path=scientific_path)
        comparison['sourceByteIdentity'] = byte_comparison
        if not byte_comparison['bothMatchHead'] or not byte_comparison['sameInventory']:
            comparison['issues'].append('subject raw source bytes no longer match the immutable Git tree and prelaunch inventory')
            comparison['failurePhase'] = 'subject-postrun-source'
        if process['timedOut'] or process['consoleErrors']:
            comparison['issues'].append('runner timed out or console capture failed')
        if git(subject, 'status', '--porcelain', '--untracked-files=all', reserve=POSTCHECK_RESERVE_SECONDS):
            comparison['issues'].append('subject worktree changed after invocation')
        comparison['expectationMatched'] = not comparison['issues']
        comparison['subjectQualified'] = args.mode == 'candidate' and comparison['expectationMatched']
        comparison['receiptSha256'] = hashlib.sha256(receipt_bytes).hexdigest()
        if scientific_bytes is not None:
            comparison['scientificReceiptSha256'] = hashlib.sha256(scientific_bytes).hexdigest()
        comparison['subjectHead'] = context['subjectHead']
        comparison['subjectTree'] = context['subjectTree']
        comparison['controlHead'] = profile['controlHead']
    except Exception as error:
        comparison['expectationMatched'] = False
        comparison['subjectQualified'] = False
        comparison.setdefault('failurePhase', phase)
        comparison['issues'].append(type(error).__name__ + ': ' + str(error))
    finally:
        comparison['comparisonProcessExitCode'] = (0 if args.mode == 'candidate'
                                                  and comparison['expectationMatched'] else 1)
        write_json(evidence / 'environment.json', profile)
        write_json(evidence / 'expected-comparison.json', comparison)
    print(json.dumps(comparison, indent=2), flush=True)
    subject_result = f"{comparison.get('subjectVerdict', 'UNAVAILABLE')} / exit {comparison.get('subjectExitCode', 'UNAVAILABLE')}"
    headline = f"{args.mode}: Subject {subject_result}; expectation matched={comparison['expectationMatched']}"
    if args.mode == 'baseline':
        headline += '; NOT QUALIFIED'
    summary = '# R0028 Windows full population\n\n' + headline + '\n\n'
    if args.mode == 'baseline':
        summary += ('This is an expected-negative comparison. The baseline remains FAIL and is not qualified. '
                    'The helper exits 1 and the job permits this expected failure; inspect expectationMatched '
                    'and the retained issues to distinguish a reproduced baseline from a comparison error.\n\n')
    summary += '\n'.join('- ' + issue for issue in comparison['issues']) + '\n'
    (evidence / 'summary.md').write_bytes(summary.encode('utf-8'))
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as stream:
            stream.write(summary)
    return comparison['comparisonProcessExitCode']


if __name__ == '__main__':
    raise SystemExit(main())
