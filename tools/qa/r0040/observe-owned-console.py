"""Read the authorized worker's console and owned browser window visibility only."""
import ctypes as c
from ctypes import wintypes as w
import hashlib
import json
import os
from pathlib import Path
import sys
import time

kernel, user = c.WinDLL('kernel32', use_last_error=True), c.WinDLL('user32', use_last_error=True)
kernel.GetConsoleWindow.restype = w.HWND
kernel.AttachConsole.argtypes = [w.DWORD]
kernel.OpenProcess.argtypes = [w.DWORD, w.BOOL, w.DWORD]
kernel.OpenProcess.restype = w.HANDLE
kernel.QueryFullProcessImageNameW.argtypes = [w.HANDLE, w.DWORD, w.LPWSTR, c.POINTER(w.DWORD)]
kernel.CloseHandle.argtypes = [w.HANDLE]
kernel.GetProcessTimes.argtypes = [w.HANDLE, *[c.POINTER(w.FILETIME)] * 4]
kernel.WaitForSingleObject.argtypes = [w.HANDLE, w.DWORD]
kernel.WaitForSingleObject.restype = w.DWORD
user.IsWindowVisible.argtypes = [w.HWND]
user.GetWindowThreadProcessId.argtypes = [w.HWND, c.POINTER(w.DWORD)]
ENUM = c.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
user.EnumWindows.argtypes = [ENUM, w.LPARAM]


class ConsoleDetachError(RuntimeError):
    pass


def creation_filetime(process):
    creation, exit_time, kernel_time, user_time = (w.FILETIME() for _ in range(4))
    if not kernel.GetProcessTimes(process, c.byref(creation), c.byref(exit_time),
                                  c.byref(kernel_time), c.byref(user_time)):
        raise c.WinError(c.get_last_error())
    return str((creation.dwHighDateTime << 32) | creation.dwLowDateTime)


def image(pid):
    handle = kernel.OpenProcess(0x1000, False, pid)
    if not handle:
        return None
    try:
        buf = c.create_unicode_buffer(32768)
        size = w.DWORD(len(buf))
        return buf.value if kernel.QueryFullProcessImageNameW(handle, 0, buf, c.byref(size)) else None
    finally:
        kernel.CloseHandle(handle)


def cancel(arm, bound_launch, worker_handle):
    if not bound_launch or not worker_handle or (arm / 'job-teardown.json').exists():
        return
    try:
        request = (arm / 'request.json').read_bytes()
        launch = json.loads((arm / 'job-launch.json').read_bytes())
        if (launch != bound_launch or hashlib.sha256(request).hexdigest() != launch['requestSha256']
                or kernel.WaitForSingleObject(worker_handle, 0) != 258):  # WAIT_TIMEOUT
            return
        with (arm / 'job-cancel').open('x', encoding='utf8') as f:
            f.write('owned hidden console observer refused this arm\n')
    except (OSError, ValueError):
        pass


def read_teardown(path, bound_launch):
    try:
        contents = path.read_bytes()
        teardown = json.loads(contents)
    except (FileNotFoundError, json.JSONDecodeError):
        return None  # The supervisor may still be writing the exclusive receipt.
    if (not isinstance(teardown, dict) or any(teardown.get(key) != value for key, value in bound_launch.items())
            or type(teardown.get('activeProcesses')) is not int or teardown['activeProcesses'] != 0
            or teardown.get('closed') is not True
            or 'error' not in teardown or teardown['error'] is not None
            or type(teardown.get('workerExit')) is not int or type(teardown.get('forced')) is not bool
            or type(teardown.get('cancelled')) is not bool):
        raise RuntimeError('observer Job teardown is foreign or unproved')
    return teardown, hashlib.sha256(contents).hexdigest()


def sample_console(worker, executable):
    if not kernel.AttachConsole(worker):
        raise c.WinError(c.get_last_error())
    try:
        if not (hwnd := kernel.GetConsoleWindow()):
            raise RuntimeError('owned worker lacks a console window handle')
        pids = (w.DWORD * 128)()
        n = kernel.GetConsoleProcessList(pids, len(pids))
        if not 0 < n <= len(pids) or worker not in pids[:n]:
            raise RuntimeError('owned console process census is incomplete')
        current = set()
        visible = []
        for pid in pids[:n]:
            path = image(pid)
            if path and os.path.normcase(path) == os.path.normcase(executable):
                current.add(pid)

        @ENUM
        def check_window(window, _):
            pid = w.DWORD()
            user.GetWindowThreadProcessId(window, c.byref(pid))
            if pid.value in current and user.IsWindowVisible(window):
                visible.append(dict(hwnd=window, pid=pid.value))
            return True

        if current and not user.EnumWindows(check_window, 0):
            raise RuntimeError('owned window census failed')
        return hwnd, bool(user.IsWindowVisible(hwnd)), current, visible
    finally:
        if not kernel.FreeConsole():
            raise ConsoleDetachError('cannot detach from the owned console sample')


def observe(arm, launch_pid, executable, receipt):
    state = dict(status='NOT RUN', workerPid=None, hwnd=None, consoleVisible=False, workerInConsole=False,
                 chromiumPids=[], visibleOwnedWindows=[], samples=0, error=None)
    until = time.monotonic() + 107
    end = arm / 'job-teardown.json'
    worker_handle = None
    bound_launch = None
    try:
        while time.monotonic() < until:
            try:
                launch = json.loads((arm / 'job-launch.json').read_bytes())
                controller = int(launch_pid.read_text())
                request = (arm / 'request.json').read_bytes()
                break
            except (FileNotFoundError, ValueError):
                time.sleep(0.05)
        else:
            raise RuntimeError('no complete Job launch readback')
        if (launch['controllerPid'] != controller or launch['assignedBeforeResume'] is not True
                or launch['requestSha256'] != hashlib.sha256(request).hexdigest()
                or json.loads(request)['observationLease']['pid'] != controller):
            raise RuntimeError('observer target differs from the granted Job')
        worker = state['workerPid'] = launch['workerPid']
        worker_handle = kernel.OpenProcess(0x101000, False, worker)  # SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION
        if not worker_handle or not kernel.FreeConsole():
            raise c.WinError(c.get_last_error())
        created = launch.get('workerCreationFiletime')
        if not isinstance(created, str) or created == '0' or created != creation_filetime(worker_handle):
            raise RuntimeError('observer worker creation identity differs from Job launch')
        state['workerCreationFiletime'] = created
        bound_launch = launch
        browser_pids = set()
        while time.monotonic() < until and not end.exists():
            if kernel.WaitForSingleObject(worker_handle, 0) == 0:
                break
            try:
                hwnd, console_visible, current, visible = sample_console(worker, executable)
            except ConsoleDetachError:
                raise
            except (OSError, RuntimeError):
                if kernel.WaitForSingleObject(worker_handle, 0) == 0:
                    break
                raise
            if state['hwnd'] not in (None, hwnd):
                raise RuntimeError('owned console identity changed between samples')
            state['hwnd'] = hwnd
            state['consoleVisible'] = console_visible
            state['workerInConsole'] = True
            state['visibleOwnedWindows'].extend(visible)
            if console_visible or visible:
                raise RuntimeError('visible owned Chromium window')
            browser_pids.update(current)
            state['chromiumPids'] = sorted(browser_pids)
            state['samples'] += 1
            time.sleep(0.075)
        # The observer never holds a console attachment while waiting for Job teardown.
        terminal = read_teardown(end, bound_launch)
        while terminal is None and time.monotonic() < until:
            time.sleep(0.05)
            terminal = read_teardown(end, bound_launch)
        if not terminal or kernel.WaitForSingleObject(worker_handle, 0) != 0:
            raise RuntimeError('owned worker exit or Job terminal was not proved')
        teardown, state['teardownSha256'] = terminal
        state['jobForced'] = teardown['forced']
        state['jobCancelled'] = teardown['cancelled']
        if not state['workerInConsole'] or not browser_pids:
            raise RuntimeError('missing Chromium console membership or Job terminal')
        if teardown['forced'] or teardown['cancelled'] or teardown['workerExit'] != 0:
            raise RuntimeError('owned Job did not close normally')
        state['status'] = 'PASS'
    except Exception as ex:
        state['error'] = str(ex)
        cancel(arm, bound_launch, worker_handle)
    finally:
        if worker_handle:
            kernel.CloseHandle(worker_handle)
        with receipt.open('x', encoding='utf8') as out:
            json.dump(state, out)
    return 0 if state['status'] == 'PASS' else 2


if __name__ == '__main__':
    sys.exit(observe(Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3], Path(sys.argv[4])))
