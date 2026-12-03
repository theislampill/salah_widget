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


kernel = c.WinDLL('kernel32', use_last_error=True)
for name, params, result in (
    ('CreateJobObjectW', [c.c_void_p, w.LPCWSTR], w.HANDLE),
    ('SetInformationJobObject', [w.HANDLE, c.c_int, c.c_void_p, w.DWORD], w.BOOL),
    ('QueryInformationJobObject', [w.HANDLE, c.c_int, c.c_void_p, w.DWORD, c.c_void_p], w.BOOL),
    ('AssignProcessToJobObject', [w.HANDLE, w.HANDLE], w.BOOL),
    ('TerminateJobObject', [w.HANDLE, w.UINT], w.BOOL),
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


def retain(directory, name, record):
    with (directory / name).open('x', encoding='utf-8') as target:
        json.dump(record, target)


def supervise(node, worker, request_path, budget):
    directory = request_path.parent
    cancel = directory / 'job-cancel'
    binding = dict(schema='r0040-point-job-v1', requestSha256=hashlib.sha256(request_path.read_bytes()).hexdigest(),
                   controllerPid=os.getppid(), supervisorPid=os.getpid(), workerPid=None, assignedBeforeResume=False)
    state = dict(activeProcesses=None, workerExit=None, forced=False, cancelled=False, closed=False, error=None)
    job = process = thread = None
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
        checked(kernel.AssignProcessToJobObject(job, int(process)))
        binding['assignedBeforeResume'] = active(job) == 1
        if not binding['assignedBeforeResume']:
            raise RuntimeError('suspended worker was not the sole job process')
        retain(directory, 'job-launch.json', binding)
        if kernel.ResumeThread(int(thread)) != 1:
            raise RuntimeError('could not resume the suspended job member')
        deadline = time.monotonic() + budget
        while _winapi.WaitForSingleObject(process, 100) != _winapi.WAIT_OBJECT_0:
            state['cancelled'] = cancel.exists()
            if state['cancelled'] or time.monotonic() >= deadline:
                state['forced'] = True
                checked(kernel.TerminateJobObject(job, 124))
                break
        if _winapi.WaitForSingleObject(process, 4000) != _winapi.WAIT_OBJECT_0:
            raise RuntimeError('worker exit was not observed')
        state['workerExit'] = _winapi.GetExitCodeProcess(process)
        # The process handle can signal just before job accounting catches up.
        # Allow bounded normal drain, then stop only this job if still occupied.
        normal_drain = time.monotonic() + 0.5
        while active(job) != 0 and time.monotonic() < normal_drain:
            time.sleep(0.05)
        if active(job):
            state['forced'] = True
            checked(kernel.TerminateJobObject(job, 125))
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
            state['closed'] = bool(kernel.CloseHandle(job))
        for handle in (thread, process):
            if handle is not None:
                _winapi.CloseHandle(handle)
        retain(directory, 'job-teardown.json', {**binding, **state})
    return state['workerExit'] if state['activeProcesses'] == 0 and state['closed'] and not state['forced'] else 2


if __name__ == '__main__':
    sys.exit(supervise(sys.argv[1], sys.argv[2], Path(sys.argv[3]), int(sys.argv[4])))
