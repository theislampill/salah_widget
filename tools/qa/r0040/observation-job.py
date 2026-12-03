"""Own one point worker through a no-breakaway Windows job and retain its census."""
import ctypes as c
from ctypes import wintypes as w
import hashlib
import json
import msvcrt
import os
from pathlib import Path
import subprocess
import sys
import time
import _winapi


CREATE_SUSPENDED = 0x00000004
PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
SYNCHRONIZE = 0x00100000
MEMBER_LIMIT = 64


class BasicLimits(c.Structure):
    _fields_ = [('process_time', c.c_longlong), ('job_time', c.c_longlong), ('flags', w.DWORD),
                ('min_working', c.c_size_t), ('max_working', c.c_size_t), ('active_limit', w.DWORD),
                ('affinity', c.c_size_t), ('priority', w.DWORD), ('scheduling', w.DWORD)]


class ExtendedLimits(c.Structure):
    _fields_ = [('basic', BasicLimits), ('io', c.c_ulonglong * 6), ('process_memory', c.c_size_t),
                ('job_memory', c.c_size_t), ('peak_process_memory', c.c_size_t), ('peak_job_memory', c.c_size_t)]


class Accounting(c.Structure):
    _fields_ = [('times', c.c_longlong * 4), ('faults', w.DWORD), ('total', w.DWORD),
                ('active', w.DWORD), ('terminated', w.DWORD)]


class JobProcessIds(c.Structure):
    _fields_ = [('assigned', w.DWORD), ('returned', w.DWORD),
                ('pids', c.c_size_t * MEMBER_LIMIT)]


kernel = c.WinDLL('kernel32', use_last_error=True)
for name, params, result in (
    ('CreateJobObjectW', [c.c_void_p, w.LPCWSTR], w.HANDLE),
    ('SetInformationJobObject', [w.HANDLE, c.c_int, c.c_void_p, w.DWORD], w.BOOL),
    ('QueryInformationJobObject', [w.HANDLE, c.c_int, c.c_void_p, w.DWORD, c.c_void_p], w.BOOL),
    ('AssignProcessToJobObject', [w.HANDLE, w.HANDLE], w.BOOL),
    ('TerminateJobObject', [w.HANDLE, w.UINT], w.BOOL),
    ('OpenProcess', [w.DWORD, w.BOOL, w.DWORD], w.HANDLE),
    ('IsProcessInJob', [w.HANDLE, w.HANDLE, c.POINTER(w.BOOL)], w.BOOL),
    ('QueryFullProcessImageNameW', [w.HANDLE, w.DWORD, w.LPWSTR, c.POINTER(w.DWORD)], w.BOOL),
    ('GetProcessTimes', [w.HANDLE, *[c.POINTER(w.FILETIME)] * 4], w.BOOL),
    ('ResumeThread', [w.HANDLE], w.DWORD), ('CloseHandle', [w.HANDLE], w.BOOL),
):
    api = getattr(kernel, name)
    api.argtypes, api.restype = params, result


def checked(value):
    if not value:
        raise c.WinError(c.get_last_error())
    return value


def active(job):
    counts = Accounting()
    checked(kernel.QueryInformationJobObject(job, 1, c.byref(counts), c.sizeof(counts), None))
    return counts.active


def job_pids(job):
    ids = JobProcessIds()
    checked(kernel.QueryInformationJobObject(job, 3, c.byref(ids), c.sizeof(ids), None))
    if ids.assigned != ids.returned or ids.returned > MEMBER_LIMIT:
        raise ValueError('incomplete Job process list')
    return sorted(ids.pids[:ids.returned])


def creation_filetime(process):
    creation, exit_time, kernel_time, user_time = (w.FILETIME() for _ in range(4))
    checked(kernel.GetProcessTimes(process, c.byref(creation), c.byref(exit_time),
                                   c.byref(kernel_time), c.byref(user_time)))
    value = (creation.dwHighDateTime << 32) | creation.dwLowDateTime
    if not value:
        raise ValueError('process creation time is missing')
    return str(value)


def member_identity(job, pid):
    process = checked(kernel.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION | SYNCHRONIZE, False, pid))
    try:
        inside = w.BOOL()
        checked(kernel.IsProcessInJob(process, job, c.byref(inside)))
        if not inside.value or _winapi.WaitForSingleObject(process, 0) != _winapi.WAIT_TIMEOUT:
            raise ValueError('process exited or Job membership changed before identity readback')
        created = creation_filetime(process)
        image = c.create_unicode_buffer(32768)
        length = w.DWORD(len(image))
        checked(kernel.QueryFullProcessImageNameW(process, 0, image, c.byref(length)))
        if not image.value:
            raise ValueError('process identity is incomplete')
        return process, dict(pid=pid, executable=image.value, creationFiletime=created)
    except (OSError, ValueError):
        kernel.CloseHandle(process)
        raise


def clear_census(census):
    for process, _ in census['members'].values():
        kernel.CloseHandle(process)
    census['members'].clear()


def member_census(job, deadline, previous):
    clear_census(previous)
    result = dict(members={}, errors=[])
    try:
        for pid in job_pids(job):
            if time.monotonic() >= deadline:
                result['errors'].append('census reached the existing stop deadline')
                break
            try:
                result['members'][pid] = member_identity(job, pid)
            except (OSError, ValueError) as error:
                result['errors'].append(f'{pid}: {error}')
    except (OSError, ValueError) as error:
        result['errors'].append(str(error))
    return result


def record_stop(job, code, reason, census, stops):
    # Re-query the owned Job immediately before the stop. No file I/O or wait here.
    errors = list(census['errors'])
    try:
        ids = job_pids(job)
    except (OSError, ValueError) as error:
        ids = None
        errors.append(str(error))
    members = []
    for pid in ids or ():
        try:
            saved = census['members'].get(pid)
            if saved and _winapi.WaitForSingleObject(saved[0], 0) == _winapi.WAIT_TIMEOUT:
                members.append(saved[1])
                continue
        except OSError as error:
            errors.append(f'{pid}: {error}')
        members.append(dict(pid=pid, identity='unverified'))
    stops.append(dict(reason=reason, exitCode=code, jobPids=ids, members=members, errors=errors,
                      identityComplete=ids is not None and all('executable' in member for member in members),
                      capturedMonotonicNs=str(time.monotonic_ns())))


def retain(directory, name, record):
    with (directory / name).open('x', encoding='utf-8') as target:
        json.dump(record, target)


def supervise(node, worker, request_path, budget):
    directory = request_path.parent
    cancel = directory / 'job-cancel'
    binding = dict(schema='r0040-point-job-v1', requestSha256=hashlib.sha256(request_path.read_bytes()).hexdigest(),
                   controllerPid=os.getppid(), supervisorPid=os.getpid(), workerPid=None, assignedBeforeResume=False)
    state = dict(activeProcesses=None, workerExit=None, forced=False, cancelled=False, closed=False, error=None)
    stops = []
    census = dict(members={}, errors=[])
    job = process = thread = None
    stop_deadline = None
    try:
        job = checked(kernel.CreateJobObjectW(None, None))
        limits = ExtendedLimits()
        limits.basic.flags = 0x2000  # Kill on close, with no breakaway flags.
        checked(kernel.SetInformationJobObject(job, 9, c.byref(limits), c.sizeof(limits)))
        with open(os.devnull, 'rb') as stdin:
            handles = [msvcrt.get_osfhandle(stream.fileno()) for stream in (stdin, sys.stdout, sys.stderr)]
            for handle in set(handles):
                os.set_handle_inheritable(handle, True)
            # Give console children (Chromium headless shell and Windows cleanup)
            # an owned hidden console to inherit. A consoleless worker cannot do this.
            startup = subprocess.STARTUPINFO(dwFlags=subprocess.STARTF_USESTDHANDLES | subprocess.STARTF_USESHOWWINDOW,
                                             wShowWindow=subprocess.SW_HIDE,
                                             hStdInput=handles[0], hStdOutput=handles[1], hStdError=handles[2],
                                             lpAttributeList={'handle_list': list(set(handles))})
            command = subprocess.list2cmdline([node, worker, '--request', str(request_path)])
            try:
                process, thread, pid, _ = _winapi.CreateProcess(node, command, None, None, True,
                    CREATE_SUSPENDED | subprocess.CREATE_NEW_CONSOLE, None, None, startup)
            finally:
                for handle in set(handles):
                    os.set_handle_inheritable(handle, False)
        binding['workerPid'] = pid
        binding['workerCreationFiletime'] = creation_filetime(process)
        checked(kernel.AssignProcessToJobObject(job, int(process)))
        binding['assignedBeforeResume'] = active(job) == 1
        if not binding['assignedBeforeResume']:
            raise RuntimeError('suspended worker was not the sole job process')
        retain(directory, 'job-launch.json', binding)
        if kernel.ResumeThread(int(thread)) != 1:
            raise RuntimeError('could not resume the suspended job member')
        deadline = time.monotonic() + budget
        stop_deadline = deadline
        while True:
            wait_ms = max(0, min(100, int((deadline - time.monotonic()) * 1000)))
            if _winapi.WaitForSingleObject(process, wait_ms) == _winapi.WAIT_OBJECT_0:
                break
            state['cancelled'] = cancel.exists()
            now = time.monotonic()
            if state['cancelled'] and now < deadline:
                census = member_census(job, min(deadline, now + 0.025), census)
            if state['cancelled'] or now >= deadline:
                state['forced'] = True
                record_stop(job, 124, 'cancelled' if state['cancelled'] else 'worker-budget', census, stops)
                checked(kernel.TerminateJobObject(job, 124))
                break
            if deadline - now <= 0.1:
                census = member_census(job, deadline, census)
        if _winapi.WaitForSingleObject(process, 4000) != _winapi.WAIT_OBJECT_0:
            raise RuntimeError('worker exit was not observed')
        state['workerExit'] = _winapi.GetExitCodeProcess(process)
        # The process handle can signal just before job accounting catches up.
        # Allow bounded normal drain, then stop only this job if still occupied.
        normal_drain = time.monotonic() + 0.5
        stop_deadline = normal_drain
        clear_census(census)
        while active(job):
            remaining = normal_drain - time.monotonic()
            if remaining <= 0:
                state['forced'] = True
                record_stop(job, 125, 'post-worker-drain', census, stops)
                checked(kernel.TerminateJobObject(job, 125))
                break
            if remaining <= 0.1:
                census = member_census(job, normal_drain, census)
            delay = normal_drain - time.monotonic()
            if delay > 0:
                time.sleep(min(0.05, delay))
        drain = time.monotonic() + 4
        while active(job) != 0 and time.monotonic() < drain:
            time.sleep(0.05)
        state['activeProcesses'] = active(job)
    except Exception as error:
        state['error'] = str(error)
        if process is not None and not binding['assignedBeforeResume']:
            try:
                _winapi.TerminateProcess(process, 125)
            except OSError as stop_error:
                state['error'] += '; suspended worker stop: ' + str(stop_error)
    finally:
        if job:
            if binding['assignedBeforeResume'] and state['activeProcesses'] != 0:
                state['forced'] = True
                now = time.monotonic()
                if stop_deadline is None or now < stop_deadline:
                    census = member_census(job, min(stop_deadline or now + 0.025, now + 0.025), census)
                record_stop(job, None, 'kill-on-close', census, stops)
            state['closed'] = bool(kernel.CloseHandle(job))
        clear_census(census)
        for handle in (thread, process):
            if handle is not None:
                _winapi.CloseHandle(handle)
        if stops:
            data = json.dumps({**binding, 'stops': stops}, separators=(',', ':')).encode('utf-8')
            try:
                with (directory / 'job-before-containment.json').open('xb') as target:
                    target.write(data)
                state['containmentSha256'] = hashlib.sha256(data).hexdigest()
            except OSError as error:
                state['containmentError'] = str(error)
        retain(directory, 'job-teardown.json', {**binding, **state})
    return state['workerExit'] if state['activeProcesses'] == 0 and state['closed'] and not state['forced'] else 2


if __name__ == '__main__':
    sys.exit(supervise(sys.argv[1], sys.argv[2], Path(sys.argv[3]), int(sys.argv[4])))
