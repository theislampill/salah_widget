"""Private runtime channels: launch binding, byte capture, and pure validation.

This module never grants expected-failure credit. Human output is not an input
to its process-failure decisions. Each independently launched command owns a
fresh token and directory, including nested invocations of the evaluator.
"""
from pathlib import Path
import hashlib
import importlib.util
import json
import os
import re
import shutil
import signal
import stat
import subprocess
import sys
import uuid
from collections import Counter
from functools import cache

SCHEMA = 'salah-runtime-events/1'
HERE = Path(__file__).resolve().parent
NODE_EVENTS = frozenset({
    'node.test.run.start', 'node.test.start', 'node.test.outcome',
    'node.test.plan', 'node.test.summary', 'node.test.run.stop',
    'assertion.suite.start', 'assertion.site.register', 'assertion.site.members',
    'assertion.case.start', 'assertion.site.start', 'assertion.site.outcome',
    'assertion.case.outcome', 'assertion.suite.stop', 'assertion.issue',
})
RUNTIME_EVENTS = frozenset({
    'start', 'exit', 'uncaught', 'rejection', 'exception',
    'evaluation-open', 'evaluation-consumed', 'child-launch', 'child-end', 'child-terminate',
})
TEMPORARY_ROOT_SCHEMA = 'salah-regression-temporary-root/1'
LAUNCH_PREPARATION_SCHEMA = 'salah-launch-preparation/1'
SCIENTIFIC_RESERVATION_SCHEMA = 'salah-scientific-reservation/1'
SCIENTIFIC_RESERVATION_FILE = '.r0028-scientific-reservation.json'


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def strict_json(text):
    def pairs(items):
        result = {}
        for key, value in items:
            if key in result:
                raise ValueError('duplicate JSON key')
            result[key] = value
        return result
    return json.loads(text, object_pairs_hook=pairs,
                      parse_constant=lambda value: (_ for _ in ()).throw(ValueError('non-finite JSON')))


def _temporary_identity(path, *, directory):
    info = path.lstat()
    reparse = getattr(info, 'st_file_attributes', 0) & getattr(stat, 'FILE_ATTRIBUTE_REPARSE_POINT', 0)
    expected = stat.S_ISDIR if directory else stat.S_ISREG
    if reparse or not expected(info.st_mode):
        raise ValueError('temporary owner object has unexpected type: ' + str(path))
    return [info.st_dev, info.st_ino]


def _temporary_owner_path(anchor):
    sidecar = anchor.parent / 'temp-ownership'
    return sidecar / 'owner.json' if os.path.lexists(sidecar) else anchor / '.owner.json'


def _temporary_binding(anchor):
    """Read the receipt marker; an ambient path alone is not an owner binding."""
    try:
        marker = _temporary_owner_path(anchor)
        if marker.parent != anchor:
            _temporary_identity(marker.parent, directory=True)
        _temporary_identity(marker, directory=False)
        binding = strict_json(marker.read_text(encoding='utf-8'))
        if (not isinstance(binding, dict) or binding.get('schema') != TEMPORARY_ROOT_SCHEMA
                or anchor.name != 'tmp' or binding.get('receipt') != str(anchor.parent)
                or not isinstance(binding.get('token'), str)
                or re.fullmatch(r'[0-9a-f]{32}', binding['token']) is None):
            return None
        if marker.parent != anchor and binding.get('rootIdentity') != _temporary_identity(anchor, directory=True):
            return None
        return binding
    except (OSError, ValueError):
        return None


def inherited_temporary_root(out, environment):
    """Reuse the live containing receipt's explicitly inherited marker."""
    inherited, token = (environment.get(key) for key in
                        ('SALAH_REGRESSION_TEMP_ROOT', 'SALAH_REGRESSION_TEMP_TOKEN'))
    if not inherited or not token:
        return None
    anchor = Path(inherited).resolve()
    out = Path(out).resolve()
    diagnostics = anchor.parent / 'e'
    in_temporary = out.is_relative_to(anchor)
    if not in_temporary and not out.is_relative_to(diagnostics):
        return None
    binding = _temporary_binding(anchor)
    if not binding or binding['token'] != token:
        return None
    # The short diagnostics sibling retains nested witnesses. Their TMPs
    # remain under the original temporary root.
    if in_temporary or binding.get('diagnostics') == str(diagnostics):
        return anchor, token
    return None


def temporary_root(out, environment, *, track=False):
    inherited = inherited_temporary_root(out, environment)
    if inherited is not None:
        return inherited
    anchor = Path(out).resolve() / 'tmp'
    anchor.mkdir(parents=True, exist_ok=not track)
    if track:
        (anchor.parent / 'temp-ownership').mkdir()
        (anchor.parent / 'e').mkdir()
    marker = _temporary_owner_path(anchor)
    if os.path.lexists(marker):
        binding = _temporary_binding(anchor)
        if binding is None:
            raise ValueError('temporary root has an invalid receipt binding: ' + str(anchor))
    else:
        binding = {'schema': TEMPORARY_ROOT_SCHEMA, 'receipt': str(anchor.parent),
                   'token': uuid.uuid4().hex, 'diagnostics': str(anchor.parent / 'e')}
        if track:
            binding['rootIdentity'] = _temporary_identity(anchor, directory=True)
        with marker.open('x', encoding='utf-8') as stream:
            json.dump(binding, stream, sort_keys=True)
            stream.write('\n')
    return anchor, binding['token']


def durable_output(out, environment):
    """Resolve the receipt's application-facing diagnostic path before launch."""
    inherited = inherited_temporary_root(out, environment)
    anchor = inherited[0] if inherited is not None else Path(out).resolve() / 'tmp'
    base = anchor.parent / 'e'
    base.mkdir(exist_ok=True)
    _temporary_identity(base, directory=True)
    return base


def allocate_temporary_directory(out, environment):
    anchor, token = temporary_root(out, environment)
    leaf = anchor / ('c-' + uuid.uuid4().hex[:12])
    leaf.mkdir()
    if _temporary_owner_path(anchor).parent != anchor:
        with (anchor.parent / 'temp-ownership' / (leaf.name + '.json')).open('x', encoding='utf-8') as stream:
            json.dump({'token': token, 'identity': _temporary_identity(leaf, directory=True)}, stream)
    return anchor, token, leaf


def prepare_temporary_retirement(out, environment):
    if inherited_temporary_root(out, environment) is not None:
        return None
    anchor, token = temporary_root(out, environment, track=True)
    owner = _temporary_owner_path(anchor)
    return (anchor, token, _temporary_identity(anchor, directory=True),
            _temporary_identity(anchor.parent, directory=True),
            _temporary_identity(owner.parent, directory=True))


def _temporary_residuals(anchor, identity, allocations):
    """Name remaining entries, without descending into an unproved directory."""
    if not os.path.lexists(anchor):
        return []
    if _temporary_identity(anchor, directory=True) != identity:
        return [str(anchor)]
    names = []
    for path in anchor.iterdir():
        names.append(path.name)
        if path.name not in allocations:
            continue
        try:
            if _temporary_identity(path, directory=True) == allocations[path.name]:
                names.extend(str(entry.relative_to(anchor)) for entry in path.iterdir())
        except (OSError, ValueError):
            continue
    return sorted(names)


@cache
def _windows_directory_api():
    from ctypes import WinDLL, c_int
    from ctypes.wintypes import BOOL, DWORD, HANDLE, LPCWSTR, LPDWORD, LPVOID, LPWSTR

    kernel = WinDLL('kernel32', use_last_error=True)
    kernel.CreateFileW.argtypes = (LPCWSTR, DWORD, DWORD, LPVOID, DWORD, DWORD, HANDLE)
    kernel.CreateFileW.restype = HANDLE
    kernel.GetVolumeInformationByHandleW.argtypes = (
        HANDLE, LPWSTR, DWORD, LPDWORD, LPDWORD, LPDWORD, LPWSTR, DWORD)
    kernel.GetVolumeInformationByHandleW.restype = BOOL
    kernel.SetFileInformationByHandle.argtypes = (HANDLE, c_int, LPVOID, DWORD)
    kernel.SetFileInformationByHandle.restype = BOOL
    kernel.CloseHandle.argtypes = (HANDLE,)
    kernel.CloseHandle.restype = BOOL
    return kernel


def _remove_empty_directory(path, identity):
    if os.name != 'nt':
        path.rmdir()
        return

    import ctypes
    import msvcrt

    # Grant only read sharing. Existing conflicting handles refuse this open;
    # new delete/rename handles cannot displace the opened directory.
    delete, read_attributes, share_read, open_existing = 0x10000, 0x80, 1, 3
    backup_semantics, open_reparse = 0x02000000, 0x00200000
    file_disposition_info = 4
    if not path.is_absolute() or re.fullmatch(r'[A-Za-z]:', path.drive) is None:
        raise ValueError('temporary removal requires a local NTFS path')
    try:
        kernel = _windows_directory_api()
    except (AttributeError, ImportError, OSError) as error:
        raise OSError('Windows directory disposition is unavailable') from error
    handle = kernel.CreateFileW('\\\\?\\' + str(path), delete | read_attributes, share_read,
                                None, open_existing, backup_semantics | open_reparse, None)
    if handle == ctypes.c_void_p(-1).value:
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        descriptor = msvcrt.open_osfhandle(handle, os.O_RDONLY | os.O_BINARY | os.O_NOINHERIT)
    except OSError:
        kernel.CloseHandle(handle)
        raise
    try:
        opened = os.fstat(descriptor)
        attributes = opened.st_file_attributes
        if (not stat.S_ISDIR(opened.st_mode) or attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT
                or not opened.st_dev or not opened.st_ino
                or [opened.st_dev, opened.st_ino] != identity):
            raise ValueError('opened temporary directory identity or type changed: ' + str(path))
        filesystem = ctypes.create_unicode_buffer(32)
        if not kernel.GetVolumeInformationByHandleW(
                handle, None, 0, None, None, None, filesystem, len(filesystem)):
            raise ctypes.WinError(ctypes.get_last_error())
        if filesystem.value != 'NTFS':
            raise ValueError('temporary removal requires NTFS, found ' + filesystem.value)
        # FILE_DISPOSITION_INFO contains one BOOLEAN. NTFS rejects a nonempty
        # directory and performs any successful disposition on this same handle.
        delete_file = ctypes.c_ubyte(1)
        if not kernel.SetFileInformationByHandle(
                handle, file_disposition_info, ctypes.byref(delete_file), ctypes.sizeof(delete_file)):
            raise ctypes.WinError(ctypes.get_last_error())
    finally:
        os.close(descriptor)


def cleanup_temporary_root(ownership):
    """Remove only the original allocated directories, and only when empty."""
    anchor, token, identity, parent_identity, journal_identity = ownership
    journal = anchor.parent / 'temp-ownership'

    def verify_owner():
        if (_temporary_identity(anchor.parent, directory=True) != parent_identity
                or _temporary_identity(journal, directory=True) != journal_identity
                or _temporary_identity(anchor, directory=True) != identity
                or (_temporary_binding(anchor) or {}).get('token') != token):
            raise ValueError('temporary owner binding changed')

    errors, allocations = [], {}
    try:
        verify_owner()
        for record in sorted(journal.iterdir()):
            if re.fullmatch(r'c-[0-9a-f]{12}\.json', record.name) is None:
                continue
            verify_owner()
            leaf = anchor / record.stem
            try:
                _temporary_identity(record, directory=False)
                allocation = strict_json(record.read_text(encoding='utf-8'))
                if (not isinstance(allocation, dict) or allocation.get('token') != token
                        or allocation.get('identity') != _temporary_identity(leaf, directory=True)):
                    raise ValueError('allocated directory identity or token changed')
                allocations[leaf.name] = allocation['identity']
                _remove_empty_directory(leaf, allocation['identity'])
            except (OSError, ValueError) as error:
                errors.append(leaf.name + ': ' + str(error))
        verify_owner()
        if not errors:
            _remove_empty_directory(anchor, identity)
    except (OSError, ValueError) as error:
        errors.append(str(error))
    try:
        residuals = _temporary_residuals(anchor, identity, allocations)
    except (OSError, ValueError) as error:
        residuals = [str(anchor)]
        errors.append(str(error))
    if errors or residuals or os.path.lexists(anchor):
        return {'status': 'refused', 'residuals': residuals, 'reason': '; '.join(errors)
                or 'the owned temporary root still exists'}
    return {'status': 'cleaned', 'residuals': []}


def reserve_scientific_output(out, environment):
    try:
        return _reserve_scientific_output(out, environment)
    except (OSError, ValueError) as error:
        _record_preparation_error(error, environment, extra_paths=[('scientificResultsDirectory', out)])
        raise


def _reserve_scientific_output(out, environment):
    """Prepare a fresh result directory without granting ownership of old data.

    An existing selected directory is retained for the scientific adjudicator's
    stale-evidence controls. It receives no reservation token and cannot be
    claimed by the producer. No inherited reservation is transferable.
    """
    directory = Path(out).resolve()
    environment['SALAH_SCIENTIFIC_RESULTS_DIR'] = str(directory)
    environment.pop('SALAH_SCIENTIFIC_RESULTS_TOKEN', None)
    if directory.exists():
        return
    anchor = environment.get('SALAH_REGRESSION_TEMP_ROOT')
    if anchor:
        root = Path(anchor).resolve()
        binding = _temporary_binding(root)
        if not binding or binding['token'] != environment.get('SALAH_REGRESSION_TEMP_TOKEN'):
            raise ValueError('fresh scientific output requires the current temporary owner binding')
        if not directory.is_relative_to(root.parent):
            raise ValueError('fresh scientific output is outside the original receipt: ' + str(directory))
    try:
        directory.mkdir(parents=True, exist_ok=False)
    except FileExistsError:
        return
    token = uuid.uuid4().hex
    reservation = {'schema': SCIENTIFIC_RESERVATION_SCHEMA, 'directory': str(directory),
                   'invocation': environment.get('NATIVE_REGRESSION_INVOCATION'), 'token': token}
    with (directory / SCIENTIFIC_RESERVATION_FILE).open('x', encoding='utf-8') as stream:
        json.dump(reservation, stream, sort_keys=True)
        stream.write('\n')
    environment['SALAH_SCIENTIFIC_RESULTS_TOKEN'] = token


def claim_scientific_output(out, environment):
    """Consume one current parent reservation, or create a standalone output."""
    directory = Path(out).resolve()
    selected = environment.get('SALAH_SCIENTIFIC_RESULTS_DIR')
    token = environment.get('SALAH_SCIENTIFIC_RESULTS_TOKEN')
    if selected == str(directory) and token:
        marker = directory / SCIENTIFIC_RESERVATION_FILE
        expected = {'schema': SCIENTIFIC_RESERVATION_SCHEMA, 'directory': str(directory),
                    'invocation': environment.get('NATIVE_REGRESSION_INVOCATION'), 'token': token}
        if (strict_json(marker.read_text(encoding='utf-8')) != expected
                or {path.name for path in directory.iterdir()} != {marker.name}):
            raise ValueError('scientific output reservation is stale, mismatched, or contaminated')
        # The exclusive claim file prevents two producers from consuming the
        # same reservation. Recheck after acquiring it, and close handles before
        # unlinking so the protocol also works with Windows delete semantics.
        claim = directory / '.r0028-scientific-claim'
        with claim.open('x', encoding='utf-8') as stream:
            stream.write(token)
        try:
            if (strict_json(marker.read_text(encoding='utf-8')) != expected
                    or {path.name for path in directory.iterdir()} != {marker.name, claim.name}):
                raise ValueError('scientific output reservation changed or was contaminated during claim')
            marker.unlink()
        finally:
            claim.unlink()
    else:
        # A prior directory, including an empty one, is never made current by
        # an environment path alone. A different genuinely fresh target remains
        # usable by the current-evidence/stale-selection adversarial control.
        directory.mkdir(parents=True, exist_ok=False)
    environment['SALAH_SCIENTIFIC_RESULTS_DIR'] = str(directory)
    environment.pop('SALAH_SCIENTIFIC_RESULTS_TOKEN', None)


class LaunchPreparationError(OSError):
    """A failed precondition, before any child process creation was attempted."""

    def __init__(self, preparation):
        self.launchPreparation = preparation
        detail = '; '.join(item['message'] for item in preparation['errors'])
        super().__init__('launch preparation refused: ' + detail)


def _record_preparation_error(error, environment, *, cwd=None, extra_paths=()):
    if not hasattr(error, 'launchPreparation'):
        selected = [('workingDirectory', cwd),
                    ('temporaryRoot', environment.get('SALAH_REGRESSION_TEMP_ROOT')),
                    ('temporaryDirectory', environment.get('TMP')), *extra_paths]
        error.launchPreparation = {
            'schema': LAUNCH_PREPARATION_SCHEMA, 'status': 'refused', 'childAttempted': False,
            'paths': [{'role': role, 'path': str(Path(path).absolute()), 'expectedState': 'directory',
                       **_path_state(path)} for role, path in selected if path is not None],
            'errors': [{'code': 'preparation-failed', 'message': str(error),
                        'type': type(error).__name__, 'errno': getattr(error, 'errno', None),
                        'winerror': getattr(error, 'winerror', None)}]}
    debug_environment = dict(environment)
    if debug_environment.get('SALAH_REGRESSION_DEBUG_RUNTIME') == '1':
        debug_environment['SALAH_EVIDENCE_DEBUG'] = '1'
    runtime_debug('preparation-error', debug_environment, cwd=cwd,
                  launchPreparation=error.launchPreparation)


def _path_state(path):
    try:
        observed = Path(path).lstat()
    except FileNotFoundError:
        return {'existsAtLaunch': False, 'observedType': 'missing', 'observedIdentity': None}
    except OSError as error:
        return {'existsAtLaunch': False, 'observedType': 'unavailable', 'observedIdentity': None,
                'observationError': {'type': type(error).__name__, 'errno': error.errno,
                                     'winerror': getattr(error, 'winerror', None), 'message': str(error)}}
    kind = ('directory' if stat.S_ISDIR(observed.st_mode) else 'file' if stat.S_ISREG(observed.st_mode)
            else 'link' if stat.S_ISLNK(observed.st_mode) else 'other')
    # Directory timestamps change when legitimate children are added. Device
    # and inode/file-index identify the prepared object without that false alarm.
    return {'existsAtLaunch': True, 'observedType': kind,
            'observedIdentity': {'device': observed.st_dev, 'inode': observed.st_ino}}


def prepare_launch_paths(environment, *, cwd=None, descriptor=None):
    """Snapshot explicit launch roles; final verification never recreates them."""
    roles = []
    bindings = {}

    def add(role, path, expected='directory', digest=None):
        if path is None:
            return
        path = str(Path(path).absolute())
        observed = _path_state(path)
        roles.append({'role': role, 'path': path, 'expectedState': expected,
                      'preparedIdentity': observed['observedIdentity'],
                      **({'sha256': digest} if digest is not None else {})})

    add('workingDirectory', cwd)
    for key, role in (('SALAH_REGRESSION_TEMP_ROOT', 'temporaryRoot'),
                      ('TMP', 'temporaryDirectory'), ('TEMP', 'temporaryDirectory:TEMP'),
                      ('TMPDIR', 'temporaryDirectory:TMPDIR'),
                      ('SALAH_SCIENTIFIC_RESULTS_DIR', 'scientificResultsDirectory')):
        value = environment.get(key)
        if value:
            bindings[key] = value
            add(role, value)
    anchor = environment.get('SALAH_REGRESSION_TEMP_ROOT')
    if anchor:
        marker = _temporary_owner_path(Path(anchor))
        try:
            marker_digest = sha256(marker.read_bytes())
        except OSError:
            marker_digest = None
        add('temporaryOwner', marker, 'file', marker_digest)
    if environment.get('SALAH_SCIENTIFIC_RESULTS_TOKEN'):
        marker = Path(environment['SALAH_SCIENTIFIC_RESULTS_DIR']) / SCIENTIFIC_RESERVATION_FILE
        try:
            marker_digest = sha256(marker.read_bytes())
        except OSError:
            marker_digest = None
        add('scientificReservation', marker, 'file', marker_digest)
    if descriptor is not None:
        add('runtimeChannel', descriptor['directory'])
        add('runtimeEvents', descriptor['eventsDirectory'])
        add('runtimeCode', Path(descriptor['directory']) / 'code')
        add('runtimeDiagnostics', descriptor.get('debugDirectory'))
        for number, helper in enumerate(descriptor['helpers']):
            add('runtimeHelper:' + str(number), helper['path'], 'file', helper['sha256'])
        for key in ('SALAH_EVIDENCE_DIR', 'SALAH_EVIDENCE_NODE_PRELOAD',
                    'SALAH_EVIDENCE_NODE_REPORTER', 'SALAH_EVIDENCE_DEBUG_DIR'):
            if environment.get(key):
                bindings[key] = environment[key]
    preparation = {'schema': LAUNCH_PREPARATION_SCHEMA, 'paths': roles,
                   'environmentBindings': bindings}
    environment['SALAH_EVIDENCE_LAUNCH_PREPARATION'] = json.dumps(preparation, ensure_ascii=True)
    # Preparation errors get the same typed record as later deletion/substitution.
    return validate_launch_paths(environment, cwd=cwd)


def validate_launch_paths(environment, *, cwd=None):
    """Check the prepared filesystem objects immediately before Popen."""
    encoded = environment.get('SALAH_EVIDENCE_LAUNCH_PREPARATION')
    if not encoded:
        return prepare_launch_paths(environment, cwd=cwd)
    try:
        prepared = strict_json(encoded)
        if prepared.get('schema') != LAUNCH_PREPARATION_SCHEMA:
            raise ValueError('unsupported launch preparation schema')
        paths = prepared['paths']
        bindings = prepared['environmentBindings']
        if (not isinstance(paths, list) or not isinstance(bindings, dict)
                or not all(isinstance(key, str) and isinstance(value, str) for key, value in bindings.items())
                or not all(isinstance(item, dict) and isinstance(item.get('role'), str)
                           and isinstance(item.get('path'), str)
                           and item.get('expectedState') in ('directory', 'file')
                           and (item.get('preparedIdentity') is None
                                or isinstance(item.get('preparedIdentity'), dict)) for item in paths)):
            raise ValueError('malformed launch preparation')
    except (ValueError, TypeError, KeyError, AttributeError) as error:
        raise LaunchPreparationError({'schema': LAUNCH_PREPARATION_SCHEMA, 'status': 'refused',
                                      'childAttempted': False, 'paths': [], 'errors': [
                                          {'code': 'invalid-preparation', 'message': str(error)}]}) from error
    errors, observed_paths = [], []

    def refuse(code, message, role=None, path=None):
        errors.append({'code': code, 'message': message,
                       **({'role': role, 'path': path} if role is not None else {})})

    if cwd is not None:
        current_cwd = str(Path(cwd).absolute())
        selected = next((item for item in paths if item['role'] == 'workingDirectory'), None)
        if selected is None:
            # Compatibility for direct callers of prepare_runtime without cwd;
            # orchestration owners bind cwd at preparation, before their seam.
            state = _path_state(current_cwd)
            paths = [*paths, {'role': 'workingDirectory', 'path': current_cwd,
                             'expectedState': 'directory', 'preparedIdentity': state['observedIdentity']}]
        elif selected['path'] != current_cwd:
            refuse('working-directory-changed', 'working directory differs from its prepared path',
                   'workingDirectory', current_cwd)
    for item in paths:
        current = dict(item, **_path_state(item['path']))
        current['identityMatches'] = (current['observedIdentity'] is not None
                                      and current['observedIdentity'] == item['preparedIdentity'])
        observed_paths.append(current)
        if not current['existsAtLaunch']:
            refuse('missing-path', item['role'] + ' is unavailable: ' + item['path'], item['role'], item['path'])
        elif current['observedType'] != item['expectedState']:
            refuse('wrong-path-type', item['role'] + ' is not a ' + item['expectedState'] + ': ' + item['path'],
                   item['role'], item['path'])
        elif not current['identityMatches']:
            refuse('path-identity-changed', item['role'] + ' was replaced after preparation: ' + item['path'],
                   item['role'], item['path'])
        elif 'sha256' in item:
            try:
                current['observedSha256'] = sha256(Path(item['path']).read_bytes())
            except OSError:
                current['observedSha256'] = None
            if current['observedSha256'] != item['sha256']:
                refuse('bound-file-changed', item['role'] + ' differs from prepared bytes: ' + item['path'],
                       item['role'], item['path'])
    for key, value in bindings.items():
        if environment.get(key) != value:
            refuse('environment-path-changed', key + ' differs from its prepared path')
    anchor = environment.get('SALAH_REGRESSION_TEMP_ROOT')
    if anchor:
        root = Path(anchor).resolve()
        binding = _temporary_binding(root)
        if not binding or binding['token'] != environment.get('SALAH_REGRESSION_TEMP_TOKEN'):
            refuse('temporary-owner-mismatch', 'temporary root owner binding is missing or changed',
                   'temporaryRoot', str(root))
        for key in ('TMP', 'TEMP', 'TMPDIR'):
            if environment.get(key) and not Path(environment[key]).resolve().is_relative_to(root):
                refuse('temporary-containment', key + ' is outside the owned temporary root', key, environment[key])
    if any(item['role'] == 'scientificReservation' for item in paths):
        selected = environment.get('SALAH_SCIENTIFIC_RESULTS_DIR')
        token = environment.get('SALAH_SCIENTIFIC_RESULTS_TOKEN')
        try:
            reservation = strict_json((Path(selected) / SCIENTIFIC_RESERVATION_FILE).read_text(encoding='utf-8'))
        except (OSError, ValueError, TypeError):
            reservation = None
        expected = {'schema': SCIENTIFIC_RESERVATION_SCHEMA, 'directory': selected,
                    'invocation': environment.get('NATIVE_REGRESSION_INVOCATION'), 'token': token}
        if not token or reservation != expected:
            refuse('scientific-reservation-mismatch', 'scientific output reservation no longer matches this launch',
                   'scientificReservation', selected)
    result = {'schema': LAUNCH_PREPARATION_SCHEMA, 'status': 'refused' if errors else 'verified',
              'childAttempted': False, 'paths': observed_paths, 'errors': errors}
    if errors:
        raise LaunchPreparationError(result)
    return result


def runtime_kind(argv):
    if not argv:
        return None
    name = Path(argv[0]).name.lower()
    if name in ('node', 'node.exe', 'nodejs', 'nodejs.exe'):
        return 'node'
    if re.fullmatch(r'python(?:\d+(?:\.\d+)*)?(?:\.exe)?', name) or argv[0] == sys.executable:
        return 'python'
    return None


def load_python_adapter(path, expected):
    data = Path(path).read_bytes()
    if sha256(data) != expected:
        raise ValueError('Python runtime helper differs from bound bytes')
    spec = importlib.util.spec_from_file_location('salah_python_runtime_' + expected, path)
    module = importlib.util.module_from_spec(spec)
    exec(compile(data, str(path), 'exec'), module.__dict__)
    return module


def child_token(invocation, name):
    """Bind a nested scientific launch to its current outer invocation."""
    return sha256(('scientific-child\0' + invocation + '\0' + name).encode('utf-8'))


def quote_node_option(value):
    """Quote for NODE_OPTIONS' token grammar, which is not JSON or a shell."""
    return '"' + str(value).replace('\\', '\\\\').replace('"', '\\"') + '"'


def runtime_debug(phase, environment, *, cwd=None, output=None, **facts):
    """Optional launch diagnostics; never print tokens or environment values."""
    if environment.get('SALAH_EVIDENCE_DEBUG') != '1':
        return
    preload = environment.get('SALAH_EVIDENCE_NODE_PRELOAD')
    record = {'phase': phase, 'channelPath': environment.get('SALAH_EVIDENCE_DIR'),
              'preloadArgument': '--require ' + quote_node_option(preload) if preload else None,
              'diagnosticsDirectory': environment.get('SALAH_EVIDENCE_DEBUG_DIR'),
              'environmentKeys': sorted(environment),
              'workingDirectory': str(cwd) if cwd is not None else None,
              'workingDirectoryLength': len(str(cwd)) if cwd is not None else None,
              'temporaryRoot': environment.get('SALAH_REGRESSION_TEMP_ROOT'),
              'temporaryDirectory': environment.get('TMP'),
              'temporaryRootExistsAtLaunch': (Path(environment['SALAH_REGRESSION_TEMP_ROOT']).is_dir()
                                               if environment.get('SALAH_REGRESSION_TEMP_ROOT') else None),
              'temporaryDirectoryExistsAtLaunch': (Path(environment['TMP']).is_dir()
                                                    if environment.get('TMP') else None), **facts}
    text = '[r0028-runtime] ' + json.dumps(record, ensure_ascii=True, sort_keys=True) + '\n'
    stream = output if output is not None else sys.stderr
    try:
        stream.write(text)
    except TypeError:  # Scientific logs are binary; ordinary CLI stderr is text.
        stream.write(text.encode('utf-8'))
    stream.flush()


def _terminate_process_tree(child):
    """Stop the owned tree before reaping its root; retain cleanup failures."""
    result = {'method': 'taskkill-tree' if os.name == 'nt' else 'posix-process-groups',
              'rootPid': child.pid, 'rootReaped': False, 'errors': []}
    if os.name == 'nt':
        # subprocess.run's default timeout kills only its direct child. Run /T
        # while that root still exists so taskkill can discover its descendants.
        executable = shutil.which('taskkill.exe') or shutil.which('taskkill')
        if executable is None:
            result['errors'].append('taskkill unavailable; descendant termination unproved')
        else:
            try:
                killed = subprocess.run([executable, '/PID', str(child.pid), '/T', '/F'],
                                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=10)
                result['returnCode'] = killed.returncode
                if killed.returncode:
                    result['errors'].append(killed.stdout.decode('utf-8', errors='replace').strip())
            except (OSError, subprocess.TimeoutExpired) as error:
                result['errors'].append(str(error))
    else:
        # Each managed launch starts a new session. A scientific wrapper may
        # contain another managed session, so discover those descendant groups
        # too rather than killing only the outer group.
        groups, selected = {child.pid}, {child.pid}
        try:
            listing = subprocess.run(['ps', '-eo', 'pid=,ppid=,pgid='],
                                     capture_output=True, text=True, timeout=5, check=True)
            table = [tuple(map(int, line.split())) for line in listing.stdout.splitlines() if line.strip()]
            changed = True
            while changed:
                before = len(selected)
                selected.update(pid for pid, parent, _ in table if parent in selected)
                changed = len(selected) != before
            groups.update(group for pid, _, group in table if pid in selected and group in selected)
            result['observedPids'] = sorted(selected)
            for pid, _, group in reversed(table):
                if pid in selected and group not in groups:
                    try:
                        os.kill(pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            result['errors'].append('descendant discovery: ' + str(error))
        for group in sorted(groups - {child.pid}, reverse=True) + [child.pid]:
            try:
                os.killpg(group, signal.SIGKILL)
            except ProcessLookupError:
                pass
            except OSError as error:
                result['errors'].append(str(error))
    try:
        # Fallback still closes the root if tree termination failed; the errors
        # above remain explicit, so this does not claim descendant completion.
        if child.poll() is None:
            child.kill()
        child.wait(timeout=5)
        result['rootReaped'] = True
    except (OSError, subprocess.TimeoutExpired) as error:
        result['errors'].append(str(error))
    return result


def run_process(argv, *, cwd, env, stdout, stderr=subprocess.STDOUT, timeout, debug_stream=None):
    """Run one owned process and terminate its descendants on timeout/cancel."""
    try:
        preparation = validate_launch_paths(env, cwd=cwd)
    except LaunchPreparationError as error:
        runtime_debug('launch-preparation-refused', env, cwd=cwd, output=debug_stream,
                      launchPreparation=error.launchPreparation)
        raise
    runtime_debug('launch', env, cwd=cwd, output=debug_stream, executable=str(argv[0]),
                  launchPreparation=preparation)
    preparation['childAttempted'] = True
    try:
        child = subprocess.Popen(argv, cwd=cwd, env=env, stdout=stdout, stderr=stderr,
                                 start_new_session=os.name == 'posix')
    except (OSError, ValueError) as error:
        error.launchPreparation = preparation
        runtime_debug('launch-error', env, cwd=cwd, output=debug_stream,
                      errorType=type(error).__name__, errno=getattr(error, 'errno', None),
                      winerror=getattr(error, 'winerror', None), message=str(error))
        raise
    try:
        code = child.wait(timeout=timeout)
    except (subprocess.TimeoutExpired, KeyboardInterrupt) as error:
        error.launchPreparation = preparation
        error.termination = _terminate_process_tree(child)
        runtime_debug('terminated', env, cwd=cwd, output=debug_stream, termination=error.termination)
        raise
    runtime_debug('exit', env, cwd=cwd, output=debug_stream, returnCode=code, pid=child.pid)
    result = subprocess.CompletedProcess(argv, code)
    result.launchPreparation = preparation
    return result


def prepare_runtime(argv, directory, environment, *, token=None, bound_inputs=None,
                    node_test_reporter=False, cwd=None):
    try:
        return _prepare_runtime(argv, directory, environment, token=token, bound_inputs=bound_inputs,
                                node_test_reporter=node_test_reporter, cwd=cwd)
    except (OSError, ValueError) as error:
        _record_preparation_error(error, environment, cwd=cwd, extra_paths=[('runtimeChannel', directory)])
        raise


def _prepare_runtime(argv, directory, environment, *, token=None, bound_inputs=None,
                     node_test_reporter=False, cwd=None):
    """Return (actual argv, environment, private channel descriptor)."""
    runtime = runtime_kind(argv)
    if node_test_reporter and runtime != 'node':
        raise ValueError('typed Node test reporter requires a Node command')
    env = dict(environment)
    debug = (env.get('SALAH_REGRESSION_DEBUG_RUNTIME') == '1'
             or env.get('SALAH_EVIDENCE_DEBUG') == '1')
    previous = env.pop('SALAH_EVIDENCE_NODE_PRELOAD', None)
    if previous:
        option = '--require ' + quote_node_option(previous)
        options = env.get('NODE_OPTIONS', '')
        if options == option or options.startswith(option + ' '):
            env['NODE_OPTIONS'] = options[len(option):].lstrip()
    for key in tuple(env):
        if key.startswith('SALAH_EVIDENCE_'):
            del env[key]
    if runtime is None:
        prepare_launch_paths(env, cwd=cwd)
        return list(argv), env, None
    directory = Path(directory).resolve()
    directory.mkdir(parents=True, exist_ok=False, mode=0o700)
    events, code = directory / 'events', directory / 'code'
    events.mkdir(mode=0o700)
    code.mkdir(mode=0o700)
    helper_name = 'node_runtime_evidence.cjs' if runtime == 'node' else 'python_runtime_evidence.py'
    data = (HERE / helper_name).read_bytes()
    helper = code / helper_name
    helper.write_bytes(data)
    token = token or str(uuid.uuid4())
    env.update(SALAH_EVIDENCE_DIR=str(events), SALAH_EVIDENCE_TOKEN=token)
    if debug:
        env['SALAH_EVIDENCE_DEBUG'] = '1'
        diagnostics = directory / 'diagnostics'
        diagnostics.mkdir(mode=0o700)
        env['SALAH_EVIDENCE_DEBUG_DIR'] = str(diagnostics)
    descriptor = {'schema': 'salah-runtime-channel/1', 'runtime': runtime, 'token': token,
                  'directory': str(directory), 'eventsDirectory': str(events),
                  'parentPid': os.getpid(), 'helpers': [{'path': str(helper), 'sha256': sha256(data)}],
                  'boundInputs': dict(bound_inputs or {})}
    if debug:
        descriptor['debugDirectory'] = str(diagnostics)
    if runtime == 'node':
        env['SALAH_EVIDENCE_NODE_PRELOAD'] = str(helper)
        env['SALAH_EVIDENCE_INPUTS'] = json.dumps(descriptor['boundInputs'], ensure_ascii=False)
        env['NODE_OPTIONS'] = ('--require ' + quote_node_option(helper)
                               + ' ' + env.get('NODE_OPTIONS', '')).strip()
        actual = list(argv)
        if node_test_reporter:
            reporter = code / 'node_test_reporter.cjs'
            reporter_data = (HERE / reporter.name).read_bytes()
            reporter.write_bytes(reporter_data)
            reporter_hash = sha256(reporter_data)
            descriptor['nodeTestReporter'] = True
            descriptor['helpers'].append({'path': str(reporter), 'sha256': reporter_hash})
            env['SALAH_EVIDENCE_NODE_REPORTER'] = str(reporter)
            env['SALAH_EVIDENCE_NODE_REPORTER_SHA256'] = reporter_hash
            # Node loads custom reporters through import(), including .cjs.
            # Native drive paths are URL schemes on Windows; # and % are URL
            # syntax on every host. Keep filesystem identities native in the
            # descriptor/environment and pass a properly encoded file URL here.
            actual[1:1] = ['--test-reporter=tap', '--test-reporter-destination=stdout',
                           '--test-reporter=' + reporter.as_uri(), '--test-reporter-destination=stdout']
    else:
        adapter = load_python_adapter(helper, sha256(data))
        actual = adapter.instrumented_python_argv(list(argv), helper_path=helper)
    descriptor['command'] = actual
    if runtime == 'node':
        env['SALAH_EVIDENCE_CHANNEL'] = json.dumps(
            {key: value for key, value in descriptor.items() if key != 'boundInputs'},
            ensure_ascii=True)
    prepare_launch_paths(env, cwd=cwd, descriptor=descriptor)
    return actual, env, descriptor


def issue(code, message, kind='incomplete'):
    return {'code': code, 'message': message, 'kind': kind,
            'source': 'runtime', 'discharge': None}


def descriptor_error(descriptor):
    """Validate receipt-provided paths before reading or executing anything."""
    if not isinstance(descriptor, dict) or descriptor.get('schema') != 'salah-runtime-channel/1':
        return 'runtime channel descriptor is missing or malformed'
    if (descriptor.get('runtime') not in ('node', 'python')
            or not isinstance(descriptor.get('token'), str) or not descriptor['token']
            or type(descriptor.get('parentPid')) is not int
            or not isinstance(descriptor.get('directory'), str)
            or not isinstance(descriptor.get('eventsDirectory'), str)):
        return 'runtime channel identity is invalid'
    directory = Path(descriptor['directory'])
    if not directory.is_absolute() or Path(descriptor['eventsDirectory']) != directory / 'events':
        return 'runtime event directory is outside its bound channel'
    name = 'node_runtime_evidence.cjs' if descriptor['runtime'] == 'node' else 'python_runtime_evidence.py'
    names = [name]
    if 'nodeTestReporter' in descriptor:
        if descriptor['runtime'] != 'node' or descriptor['nodeTestReporter'] is not True:
            return 'runtime Node test reporter opt-in is invalid'
        names.append('node_test_reporter.cjs')
    helpers = descriptor.get('helpers')
    if (not isinstance(helpers, list) or len(helpers) != len(names)
            or any(not isinstance(helper, dict)
                   or helper.get('path') != str(directory / 'code' / helper_name)
                   or not isinstance(helper.get('sha256'), str)
                   or re.fullmatch('[0-9a-f]{64}', helper['sha256']) is None
                   for helper, helper_name in zip(helpers, names))):
        return 'runtime producer identity is invalid'
    try:
        if (directory / 'events').resolve().parent != directory.resolve():
            return 'runtime events escape their private directory'
        if any((directory / 'code' / helper_name).resolve().parent != (directory / 'code').resolve()
               for helper_name in names):
            return 'runtime producer escapes its private directory'
    except OSError:
        return 'runtime channel path is unavailable'
    return None


def _invalid_capture(message):
    return {'schema': 'salah-runtime-channel/1', 'records': [], 'sources': [],
            'issues': [issue('runtime-descriptor-invalid', message)], 'complete': False,
            'rootStream': None, 'rootExit': None}


def _read_runtime_channel(descriptor):
    """One strict parser for full captures and completed-subtree reads.

    Record errors remain attached to their stream and physical ordinal. A live
    unrelated worker may be between writes; that cannot invalidate another
    child's already completed bytes. Helper and directory errors stay global.
    """
    errors, sources, entries = [], [], {}
    for helper in descriptor['helpers']:
        try:
            if sha256(Path(helper['path']).read_bytes()) != helper['sha256']:
                raise ValueError('runtime producer bytes changed')
            sources.append(dict(helper))
        except (OSError, ValueError) as error:
            errors.append(issue('runtime-helper-identity', str(error)))
    directory = Path(descriptor['eventsDirectory'])
    try:
        paths = sorted(directory.iterdir())
    except OSError:
        paths = []
        errors.append(issue('runtime-channel-missing', 'private runtime channel is unavailable'))
    for path in paths:
        if (not path.is_file() or path.suffix != '.jsonl'
                or path.resolve().parent != directory.resolve()):
            errors.append(issue('runtime-channel-member', 'unexpected private channel member'))
            continue
        entry = {'path': str(path), 'records': [], 'errors': [], 'raw': None, 'ends': []}
        entries[path.stem] = entry
        try:
            raw = path.read_bytes()
        except OSError:
            entry['errors'].append((None, issue('runtime-channel-unreadable', 'runtime stream cannot be read')))
            continue
        entry['raw'] = raw
        entry['source'] = {'path': str(path), 'sha256': sha256(raw)}
        lines = raw.split(b'\n')[:-1] if raw.endswith(b'\n') else raw.split(b'\n')
        if not raw.endswith(b'\n'):
            entry['errors'].append((len(lines) - 1, issue(
                'runtime-channel-truncated', 'runtime stream lacks its final record boundary')))
        stream, offset = entry['records'], 0
        for ordinal, line in enumerate(lines):
            offset += len(line) + (1 if offset + len(line) < len(raw) else 0)
            entry['ends'].append(offset)
            try:
                record = strict_json(line.decode('utf-8'))
                if (not isinstance(record, dict) or record.get('schema') != SCHEMA
                        or record.get('token') != descriptor['token']
                        or record.get('stream') != path.stem
                        or record.get('runtime') not in ('node', 'python')
                        or type(record.get('pid')) is not int or record['pid'] <= 0
                        or type(record.get('ppid')) is not int
                        or record.get('runtime') == 'node' and
                        (type(record.get('threadId')) is not int or record['threadId'] < 0)
                        or type(record.get('seq')) is not int or record['seq'] != ordinal
                        or not isinstance(record.get('event'), str)
                        or not isinstance(record.get('data'), dict)):
                    raise ValueError('record identity, type or sequence does not match its channel')
                if stream and any(record.get(key) != stream[0].get(key)
                                  for key in ('runtime', 'pid', 'ppid', 'threadId')):
                    raise ValueError('runtime identity changes inside one stream')
            except (ValueError, UnicodeError) as error:
                entry['errors'].append((ordinal, issue('runtime-record-invalid', str(error))))
                continue
            stream.append(record)
    return {'issues': errors, 'sources': sources, 'entries': entries}


def _validate_runtime(descriptor, execution, streams, errors, *, boundary=None):
    """Pure lifecycle validation shared by complete channels and child scopes."""
    execution = execution if isinstance(execution, dict) else {}
    records = [record for stream in streams.values() for record in stream]
    if not streams:
        errors.append(issue('runtime-channel-empty', 'required runtime preload/launcher produced no stream'))
    starts = {}
    for name, stream in streams.items():
        if not stream or stream[0]['event'] != 'start' or stream[0]['seq'] != 0:
            continue
        if not _valid_start_lineage(stream[0]):
            errors.append(issue('runtime-start-identity', 'runtime parent and launch identities must be strings or null'))
            continue
        starts[name] = stream[0]
    if boundary is None:
        roots = [record for record in starts.values()
                 if not record['data'].get('parentStream') and record['runtime'] == descriptor['runtime']
                 and record['ppid'] == descriptor['parentPid']]
    else:
        key = boundary['scope']['parentStream'], boundary['scope']['launch']
        roots = [record for record in starts.values()
                 if (record['data'].get('parentStream'), record['data'].get('launch')) == key]
    if len(roots) != 1:
        errors.append(issue('runtime-root-identity', 'one current runner child start is required'))
    launches, ends, terminations = {}, {}, {}
    if boundary is not None:
        key = boundary['scope']['parentStream'], boundary['scope']['launch']
        if boundary['launch'] is not None:
            launches[key] = boundary['launch']
        if boundary['end'] is not None:
            ends[key] = boundary['end']
    for record in records:
        event, data = record['event'], record['data']
        if not _known_runtime_event(record):
            errors.append(issue('runtime-event-unknown', 'unknown runtime event'))
        if event not in ('child-launch', 'child-end', 'child-terminate'):
            continue
        if not isinstance(data.get('launch'), str) or not data['launch']:
            errors.append(issue('runtime-launch-identity', 'child event lacks a launch identity'))
            continue
        key = (record['stream'], data['launch'])
        if event == 'child-launch':
            if key in launches:
                errors.append(issue('runtime-launch-duplicate', 'child launch identity is repeated'))
            launches[key] = record
        elif event == 'child-end':
            if key in ends:
                errors.append(issue('runtime-end-duplicate', 'child completion identity is repeated'))
            ends[key] = record
        elif event == 'child-terminate':
            if key in terminations:
                errors.append(issue('runtime-termination-duplicate', 'child termination identity is repeated'))
            terminations[key] = record
    for key, launch in launches.items():
        end = ends.get(key)
        if end is None:
            errors.append(issue('runtime-child-unfinished', 'launched child has no observed completion'))
            continue
        if end['seq'] <= launch['seq']:
            errors.append(issue('runtime-child-order', 'child completion precedes launch'))
        if end['data'].get('errorCode') == 'R0028_LAUNCH_PREPARATION':
            errors.append(issue('runtime-launch-preparation',
                                end['data'].get('error') or 'prepared runtime path refused a descendant launch'))
        terminate = terminations.get(key)
        if terminate is not None and not launch['seq'] < terminate['seq'] < end['seq']:
            errors.append(issue('runtime-termination-order', 'worker termination is outside its active lifetime'))
        if launch['data'].get('expectedRuntime') == 'node' and end['data'].get('launched'):
            matching = [start for start in starts.values()
                        if (start['data'].get('parentStream'), start['data'].get('launch')) == key]
            data = launch['data']
            metadata_complete = (data.get('runtimeIntent') == 'metadata' and data.get('kind') == 'process'
                                 and data.get('metadataOption') in ('--version', '-v', '--completion-bash', '--v8-options')
                                 and isinstance(data.get('argv'), list)
                                 and all(isinstance(arg, str) for arg in data['argv'])
                                 and data['metadataOption'] in data['argv']
                                 and type(end['data'].get('code')) is int and end['data']['code'] == 0
                                 and end['data'].get('signal') is None)
            if not matching and metadata_complete:
                # These native metadata paths exit before JS/preloads. The
                # parent's typed argv and normal completion bound the exception.
                pass
            elif len(matching) != 1:
                errors.append(issue('runtime-child-uninstrumented', 'required Node child has no unique preload start'))
            else:
                start = matching[0]
                if (data.get('kind') == 'process' and start['ppid'] != launch['pid']
                        or data.get('kind') == 'worker' and
                        (start['pid'] != launch['pid'] or start['ppid'] != launch['ppid'])):
                    errors.append(issue('runtime-child-parent-identity', 'child runtime disagrees with its parent process'))
                for field in ('pid', 'threadId'):
                    observed = end['data'].get(field)
                    if observed is not None and (type(observed) is not int or observed != start.get(field)):
                        errors.append(issue('runtime-child-identity', 'parent completion disagrees with child ' + field))
                exits = [record for record in streams[start['stream']] if record['event'] == 'exit']
                if len(exits) == 1 and end['data'].get('code') != exits[0]['data'].get('code'):
                    errors.append(issue('runtime-child-exit-disagreement', 'parent and child exit observations disagree'))
        if end['data'].get('signal'):
            errors.append(issue('runtime-child-killed', 'child ended by a signal without proved completion'))
    for key in ends:
        if key not in launches:
            errors.append(issue('runtime-child-unowned', 'child completion has no corresponding launch'))
    for name, stream in streams.items():
        start = starts.get(name)
        if start is None or sum(r['event'] == 'start' for r in stream) != 1:
            errors.append(issue('runtime-start-missing', 'runtime stream has no unique first start'))
            continue
        exits = [record for record in stream if record['event'] == 'exit']
        parent_key = (start['data'].get('parentStream'), start['data'].get('launch'))
        parent_launch, parent_end = launches.get(parent_key), ends.get(parent_key)
        owned_worker_end = (not exits and parent_key in terminations and parent_launch is not None
                            and parent_launch['data'].get('kind') == 'worker' and parent_end is not None
                            and parent_end['data'].get('launched') is True
                            and parent_end['data'].get('signal') is None)
        if (not owned_worker_end and (len(exits) != 1 or stream[-1] is not exits[0]
                                     or type(exits[0]['data'].get('code')) is not int)):
            errors.append(issue('runtime-exit-missing', 'runtime stream has no unique final exit'))
        if start['data'].get('parentStream') and parent_launch is None:
            errors.append(issue('runtime-parent-missing', 'runtime child has no recorded parent launch'))
    root_exit = None
    if len(roots) == 1:
        exits = [record for record in streams[roots[0]['stream']] if record['event'] == 'exit']
        if len(exits) == 1:
            root_exit = exits[0]['data'].get('code')
            if execution.get('state') == 'exited' and root_exit != execution.get('returnCode'):
                errors.append(issue('runtime-exit-disagreement', 'runtime exit differs from the observed child exit'))
    if (execution.get('state') != 'exited' or type(execution.get('returnCode')) is not int
            or execution['returnCode'] < 0):
        errors.append(issue('runtime-execution-incomplete', 'runner child did not finish normally'))
    evaluations = capture_evaluations(descriptor, records, streams, starts, launches, ends, errors)
    return {'records': records, 'issues': errors, 'evaluations': evaluations,
            'complete': not errors, 'rootStream': roots[0]['stream'] if len(roots) == 1 else None,
            'rootExit': root_exit}


def capture_runtime(descriptor, execution):
    """Capture all available facts even when another stream is malformed."""
    if descriptor is None:
        return None
    invalid = descriptor_error(descriptor)
    if invalid:
        return _invalid_capture(invalid)
    snapshot = _read_runtime_channel(descriptor)
    errors, sources, streams = list(snapshot['issues']), list(snapshot['sources']), {}
    for name, entry in snapshot['entries'].items():
        streams[name] = entry['records']
        errors.extend(error for _, error in entry['errors'])
        if 'source' in entry:
            sources.append(entry['source'])
    return dict(descriptor, sources=sources, **_validate_runtime(descriptor, execution, streams, errors))


def _scope_error(scope):
    if (not isinstance(scope, dict) or set(scope) != {'parentStream', 'launch', 'pid'}
            or not isinstance(scope.get('parentStream'), str) or not scope['parentStream']
            or any(char in scope['parentStream'] for char in ('/', '\\', '\0'))
            or scope['parentStream'] in ('.', '..')
            or not isinstance(scope.get('launch'), str) or not scope['launch']
            or type(scope.get('pid')) is not int or scope['pid'] <= 0):
        return 'completed child scope identity is invalid'
    return None


def _valid_start_lineage(record):
    data = record['data']
    return (all(data.get(field) is None or isinstance(data[field], str) and bool(data[field])
                for field in ('parentStream', 'launch'))
            and bool(data.get('parentStream')) == bool(data.get('launch')))


def _known_runtime_event(record):
    event = record['event']
    return (event in RUNTIME_EVENTS or record['runtime'] == 'node' and event in NODE_EVENTS
            or record['runtime'] == 'python' and event.startswith('unittest.'))


def _scope_members(entries, scope):
    """Select by original lineage, retaining identifiable damaged children.

    A missing start denies completion but must not hide an already captured
    exception from the PID that the parent observed. Such damaged streams are
    retained only when their typed process/thread identity belongs to a bound
    child end; valid unrelated starts never enter this fallback.
    """
    births = {name: [record for record in entry['records']
                     if record['event'] == 'start' and _valid_start_lineage(record)]
              for name, entry in entries.items()}
    key = scope['parentStream'], scope['launch']
    selected = {name for name, starts in births.items()
                if any((start['data'].get('parentStream'), start['data'].get('launch')) == key
                       for start in starts)}
    selected.update(name for name, entry in entries.items() if not births[name]
                    and any(record['pid'] == scope['pid'] for record in entry['records']))
    while True:
        identities = [(record['data'].get('pid'), record['data'].get('threadId'))
                      for name in selected for record in entries[name]['records']
                      if record['event'] == 'child-end' and record['data'].get('launched') is True]
        added = {name for name, starts in births.items()
                 if any(start['data'].get('parentStream') in selected for start in starts)}
        added.update(name for name, entry in entries.items() if not births[name]
                     and any(record['pid'] == pid and (thread is None or record.get('threadId') == thread)
                             for record in entry['records'] for pid, thread in identities))
        added -= selected
        if not added:
            return selected
        selected.update(added)


def _capture_runtime_scope(descriptor, execution, scope, snapshot):
    """Compose a completed scope using the same parser and pure validator."""
    errors, sources = list(snapshot['issues']), list(snapshot['sources'])
    if not isinstance(execution, dict):
        errors.append(issue('runtime-scope-execution', 'scope execution identity is malformed'))
        execution = {}
    entries = snapshot['entries']
    selected = _scope_members(entries, scope)
    streams = {}
    for name in sorted(selected):
        entry = entries[name]
        streams[name] = entry['records']
        errors.extend(error for _, error in entry['errors'])
        if 'source' in entry:
            sources.append(entry['source'])

    parent = entries.get(scope['parentStream'])
    launch = end = parent_prefix = None
    if parent is None:
        errors.append(issue('runtime-scope-parent-missing', 'completed scope parent stream is unavailable'))
    else:
        launches = [record for record in parent['records'] if record['event'] == 'child-launch'
                    and record['data'].get('launch') == scope['launch']]
        ends = [record for record in parent['records'] if record['event'] == 'child-end'
                and record['data'].get('launch') == scope['launch']]
        if len(launches) != 1 or len(ends) != 1:
            errors.append(issue('runtime-scope-boundary', 'scope needs one parent launch and one observed child end'))
        launch = launches[0] if launches else None
        end = ends[0] if ends else None
        if end is not None and parent['raw'] is not None:
            prefix_bytes = parent['ends'][end['seq']]
            parent_prefix = {'path': parent['path'], 'sha256': sha256(parent['raw'][:prefix_bytes]),
                             'prefixBytes': prefix_bytes, 'endSeq': end['seq']}
            sources.append(parent_prefix)
            errors.extend(error for ordinal, error in parent['errors']
                          if ordinal is None or ordinal <= end['seq'])
            prefix = [record for record in parent['records'] if record['seq'] <= end['seq']]
            if any(not _known_runtime_event(record) for record in prefix):
                errors.append(issue('runtime-event-unknown', 'unknown runtime event in scope parent prefix'))
            starts = [record for record in prefix if record['event'] == 'start']
            if (len(starts) != 1 or not prefix or prefix[0] is not starts[0]
                    or starts[0]['seq'] != 0 or starts[0]['runtime'] != 'node'
                    or not _valid_start_lineage(starts[0])):
                errors.append(issue('runtime-scope-parent-start', 'scope parent has no unique first Node start'))
            elif not starts[0]['data'].get('parentStream') and starts[0]['ppid'] != descriptor['parentPid']:
                errors.append(issue('runtime-scope-parent-identity', 'scope parent disagrees with the original runner launch'))
            if launch is not None:
                birth, ending = launch['data'], end['data']
                if (launch['seq'] >= end['seq']
                        or birth.get('expectedRuntime') != 'node'
                        or birth.get('kind') != 'process' or birth.get('mode') != 'spawnSync'
                        or ending.get('kind') != 'process' or ending.get('mode') != 'spawnSync'
                        or ending.get('launched') is not True
                        or type(ending.get('pid')) is not int or ending['pid'] != scope['pid']
                        or type(ending.get('code')) is not int or ending['code'] < 0
                        or ending.get('signal') is not None or ending.get('error') is not None
                        or ending.get('errorCode') is not None
                        or execution.get('state') != 'exited'
                        or type(execution.get('returnCode')) is not int
                        or execution['returnCode'] != ending['code']):
                    errors.append(issue('runtime-scope-completion', 'scope identity or actual completion disagrees with its parent'))
            for name in selected:
                for start in entries[name]['records']:
                    if (start['event'] == 'start'
                            and (start['data'].get('parentStream'), start['data'].get('launch'))
                            == (scope['parentStream'], scope['launch'])
                            and (start['runtime'] != 'node' or start['pid'] != scope['pid']
                                 or start.get('threadId') != 0
                                 or len(starts) == 1 and start['ppid'] != starts[0]['pid'])):
                        errors.append(issue('runtime-scope-child-identity', 'scope child disagrees with the observed parent identity'))
        else:
            errors.extend(error for _, error in parent['errors'])
            if 'source' in parent:
                sources.append(parent['source'])
    boundary = {'scope': scope, 'launch': launch, 'end': end}
    validated = _validate_runtime(descriptor, execution, streams, errors, boundary=boundary)
    return dict(descriptor, scope=dict(scope), scopeExecution=dict(execution),
                scopedStreams=sorted(selected), parentPrefix=parent_prefix, sources=sources, **validated)


def capture_runtime_scope(descriptor, execution, scope):
    """Read one completed direct Node child without closing its outer channel.

    The frozen parent's launch and observed completion corroborate the original
    child identity. Selected descendants use their complete immutable bytes;
    only the parent's prefix through that completion is bound. Active siblings
    and later parent records are outside this receipt, and remain obligations
    of the independent final full-channel capture.
    """
    invalid = descriptor_error(descriptor)
    if invalid:
        return _invalid_capture(invalid)
    invalid = _scope_error(scope)
    if invalid:
        return dict(descriptor, records=[], sources=[], evaluations=[], complete=False,
                    rootStream=None, rootExit=None, issues=[issue('runtime-scope-invalid', invalid)])
    return _capture_runtime_scope(descriptor, execution, scope, _read_runtime_channel(descriptor))


def capture_evaluations(descriptor, records, streams, starts, launches, ends, errors):
    """Bind explicit negative specimens without granting any ledger credit.

    Their failed runtime observations stay in the receipt. Only a source-bound
    owner's later successful assertion may account for the exact predeclared
    event multiset; no scope can excuse a whole subtree or a new sibling event.
    """
    opened, settled, result = {}, {}, []
    for record in records:
        if record['event'] not in ('evaluation-open', 'evaluation-consumed'):
            continue
        value = record['data'].get('id')
        if not isinstance(value, str) or not value:
            errors.append(issue('runtime-evaluation-identity', 'fixture evaluation lacks an identity'))
            continue
        key = record['stream'], value
        target = opened if record['event'] == 'evaluation-open' else settled
        if key in target:
            errors.append(issue('runtime-evaluation-duplicate', 'fixture evaluation identity is repeated'))
        target[key] = record
    for key in settled:
        if key not in opened:
            errors.append(issue('runtime-evaluation-unowned', 'fixture settlement has no prior owner'))
    for launch in launches.values():
        identifier = launch['data'].get('evaluation')
        if identifier is not None and (not isinstance(identifier, str) or (launch['stream'], identifier) not in opened):
            errors.append(issue('runtime-evaluation-unowned', 'fixture launch has no prior owner'))
    for key, opening in opened.items():
        data, settlement = opening['data'], settled.get(key)
        owner = data.get('owner')
        evaluation = {'id': key[1], 'parentStream': key[0], 'owner': owner,
                      'seed': data.get('seed'), 'accepted': False, 'eventKeys': []}
        result.append(evaluation)
        try:
            bound = descriptor.get('boundInputs', {})
            owner_start = starts.get(key[0])
            if (not isinstance(owner, dict) or not isinstance(owner.get('path'), str)
                    or not isinstance(owner.get('case'), str) or not owner['case']
                    or not isinstance(bound, dict) or bound.get(owner['path']) != owner.get('sha256')
                    or owner_start is None or not isinstance(owner_start['data'].get('argv'), list)
                    or len(owner_start['data']['argv']) < 2
                    or str(Path(owner_start['data']['argv'][1]).resolve()) != owner['path']
                    or sha256(Path(owner['path']).read_bytes()) != owner['sha256']):
                raise ValueError('fixture owner is not the bound executing instrument')
            if not isinstance(data.get('seed'), str) or not data['seed']:
                raise ValueError('fixture evaluation has no explicit specimen identity')
            matches = [launch for launch in launches.values()
                       if launch['stream'] == key[0] and launch['data'].get('evaluation') == key[1]]
            if len(matches) != 1 or settlement is None:
                raise ValueError('fixture evaluation needs one launch and one later settlement')
            launch = matches[0]
            end = ends.get((key[0], launch['data']['launch']))
            if (end is None or end['data'].get('launched') is not True
                    or launch['data'].get('kind') != 'process' or launch['data'].get('expectedRuntime') != 'node'
                    or type(end['data'].get('code')) is not int or end['data']['code'] not in (0, 1)
                    or end['data'].get('signal') is not None
                    or not opening['seq'] < launch['seq'] < end['seq'] < settlement['seq']
                    or settlement['data'].get('launch') != launch['data']['launch']):
                raise ValueError('fixture settlement is outside its completed child lifetime')
            if (not isinstance(data.get('argv'), list) or not all(isinstance(arg, str) for arg in data['argv'])
                    or launch['data'].get('argv') != data['argv']
                    or not isinstance(data.get('environment'), dict)
                    or not all(isinstance(k, str) and isinstance(v, str) for k, v in data['environment'].items())
                    or launch['data'].get('environment') != data['environment']):
                raise ValueError('fixture command or mutation selector differs from its predeclared contract')
            roots = [name for name, start in starts.items()
                     if (start['data'].get('parentStream'), start['data'].get('launch'))
                     == (key[0], launch['data']['launch'])]
            if len(roots) != 1:
                raise ValueError('fixture evaluation has no unique bound child start')
            owned = set(roots)
            while True:
                added = {name for name, start in starts.items() if start['data'].get('parentStream') in owned} - owned
                if not added:
                    break
                owned.update(added)
            observed = [record for record in records if record['stream'] in owned
                        and record['event'] in ('uncaught', 'rejection', 'exception')]
            fields = ('event', 'origin', 'type', 'name', 'message')
            expected = Counter()
            if not isinstance(data.get('expected'), list):
                raise ValueError('fixture expected runtime multiset is missing')
            for item in data['expected']:
                if (not isinstance(item, dict) or set(item) != set(fields) | {'count'}
                        or item['event'] not in ('uncaught', 'rejection', 'exception')
                        or type(item['count']) is not int or item['count'] <= 0
                        or any(not isinstance(item[field], str) for field in ('origin', 'type', 'message'))
                        or item['name'] is not None and not isinstance(item['name'], str)):
                    raise ValueError('fixture runtime expectation is malformed')
                expected[tuple(item[field] for field in fields)] += item['count']
            actual = Counter((record['event'], *(record['data'].get(field) for field in fields[1:]))
                             for record in observed)
            event_keys = [record['stream'] + ':' + str(record['seq']) for record in observed]
            claimed = settlement['data'].get('eventKeys')
            if (actual != expected or not isinstance(claimed, list) or not all(isinstance(item, str) for item in claimed)
                    or len(claimed) != len(set(claimed)) or set(claimed) != set(event_keys)):
                raise ValueError('fixture settlement does not account for its exact runtime observations')
            evaluation.update(accepted=True, eventKeys=event_keys, subjectStatus='FAIL' if observed else None,
                              launch=launch['data']['launch'], streams=sorted(owned))
        except (OSError, TypeError, ValueError, KeyError) as error:
            errors.append(issue('runtime-evaluation-invalid', str(error)))
    return result


def runtime_issues(runtime, cases=()):
    """Pure conversion of runtime facts to non-dischargeable obligations."""
    if runtime is None:
        return []
    result = list(runtime['issues'])
    consumed = set()
    for evaluation in runtime.get('evaluations', []):
        if not evaluation['accepted'] or not runtime['complete']:
            continue
        owner = [case for case in cases if case['name'] == evaluation['owner']['case']]
        if (len(owner) == 1 and owner[0]['state'] == 'pass'
                and owner[0].get('kind') == 'case' and owner[0].get('source') == 'tap'):
            consumed.update(evaluation['eventKeys'])
        else:
            result.append(issue('runtime-evaluation-owner-incomplete', 'fixture owner has no unique passing TAP observation'))
    for record in runtime['records']:
        if record['event'] == 'assertion.issue':
            result.append(dict(issue('runtime-assertion-integrity',
                                     str(record['data'].get('message') or 'assertion registry is incomplete')),
                               eventKey=record['stream'] + ':' + str(record['seq'])))
        if (record['event'] in ('uncaught', 'rejection', 'exception')
                and record['stream'] + ':' + str(record['seq']) not in consumed):
            data = record['data']
            message = data.get('message') or data.get('name') or data.get('type') or 'uncaught value'
            origin = data.get('origin') or record['event']
            rendered = str(origin) + ': ' + str(message) if record['runtime'] == 'node' else str(message)
            result.append(dict(issue('runtime-process-failure', rendered, 'failure'),
                               eventKey=record['stream'] + ':' + str(record['seq'])))
    return result


def _verify_runtime_scope(runtime):
    scope = runtime.get('scope')
    if _scope_error(scope) or not isinstance(runtime.get('scopeExecution'), dict):
        return 'retained runtime scope identity is invalid'
    members = runtime.get('scopedStreams')
    if (not isinstance(members, list) or not all(isinstance(name, str) for name in members)
            or len(members) != len(set(members)) or not isinstance(runtime.get('parentPrefix'), dict)):
        return 'retained runtime scope membership is invalid'
    current = _capture_runtime_scope(runtime, runtime['scopeExecution'], scope, _read_runtime_channel(runtime))
    if current['scopedStreams'] != members:
        return 'runtime scope membership changed after capture'
    if current['parentPrefix'] != runtime['parentPrefix']:
        return 'runtime parent completion prefix differs from captured bytes'
    sources = runtime.get('sources')
    if not isinstance(sources, list) or not all(isinstance(source, dict) for source in sources):
        return 'retained runtime sources are invalid'
    # Complete child bytes and helper bytes are immutable. The parent source is
    # represented by exactly its completed-child prefix; later valid appends do
    # not change this map. Re-selection above rejects any newly appearing child
    # or descendant even when unrelated channel streams have been added.
    expected = {source['path']: source for source in current['sources']}
    retained = {source['path']: source for source in sources}
    if len(retained) != len(sources) or retained != expected:
        return 'runtime scope or producer differs from captured bytes'
    if current['records'] != runtime.get('records'):
        return 'retained runtime facts differ from captured scope bytes'
    if runtime.get('complete') and not current['complete']:
        return 'completed runtime scope no longer validates'
    return None


def verify_runtime_bytes(runtime):
    if runtime is None:
        return None
    invalid = descriptor_error(runtime)
    if invalid:
        return invalid
    try:
        if 'scope' in runtime:
            invalid = _verify_runtime_scope(runtime)
            if invalid:
                return invalid
        else:
            current = {str(path) for path in Path(runtime['eventsDirectory']).iterdir()}
            expected = {source['path'] for source in runtime['sources']
                        if Path(source['path']).parent == Path(runtime['eventsDirectory'])}
            if current != expected:
                return 'runtime channel membership changed after capture'
            for source in runtime.get('sources', []):
                if (not isinstance(source, dict) or not isinstance(source.get('path'), str)
                        or Path(source['path']).parent not in
                        (Path(runtime['eventsDirectory']), Path(runtime['directory']) / 'code')):
                    return 'retained runtime source is outside its private channel'
                if sha256(Path(source['path']).read_bytes()) != source['sha256']:
                    return 'runtime channel or producer differs from captured bytes'
        for evaluation in runtime.get('evaluations', []):
            if evaluation['accepted']:
                owner = evaluation['owner']
                if sha256(Path(owner['path']).read_bytes()) != owner['sha256']:
                    return 'fixture owner differs from its captured source bytes'
    except (OSError, KeyError, TypeError, ValueError):
        return 'retained runtime evidence is unavailable'
    return None


def classify_python(runtime, protocol):
    try:
        invalid = descriptor_error(runtime)
        if invalid:
            raise ValueError(invalid)
        helper = next(item for item in runtime['helpers'] if item['path'].endswith('python_runtime_evidence.py'))
        if helper['sha256'] != sha256((HERE / 'python_runtime_evidence.py').read_bytes()):
            raise ValueError('unittest adapter is not the current trusted implementation')
        adapter = load_python_adapter(helper['path'], helper['sha256'])
        root = runtime.get('rootStream')
        # A malformed root identity withholds credit, but valid callback siblings
        # in the current token-bound channel remain observed failures.
        records = [record for record in runtime['records'] if record['runtime'] == 'python'
                   and (root is None or record['stream'] == root)]
        return adapter.classify_unittest_events(records, protocol)
    except (OSError, ValueError, StopIteration) as error:
        return {'format': protocol, 'status': 'INCOMPLETE', 'counts': {'passCases': 0, 'failCases': 0, 'notExecutedCases': 0},
                'reason': 'typed unittest evidence unavailable: ' + str(error), 'complete': False,
                'executionProven': False, 'exclusions': [], 'cases': []}
