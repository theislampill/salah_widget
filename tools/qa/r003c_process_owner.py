#!/usr/bin/env python3
"""Dedicated R003C worker owner. No browser logic or optical acceptance authority.

Windows: create suspended, assign an explicit kill-on-close job, then resume.
Linux: a new session plus a dedicated subreaper; adopted children are reaped.
Other POSIX: the original process group is terminated and its absence verified.
The control pipe stays open while the parent owns the invocation; EOF cancels it.

References:
https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects
https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-createprocessw
https://learn.microsoft.com/en-us/windows/win32/api/jobapi2/nf-jobapi2-queryinformationjobobject
https://man7.org/linux/man-pages/man2/PR_SET_CHILD_SUBREAPER.2const.html
"""
from __future__ import annotations

import argparse
import ctypes
import hashlib
import json
import math
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import threading
import time
import uuid

SCHEMA = "r003c-owned-process-result-v1"


def error_record(phase, error):
    return {"phase": phase, "type": type(error).__name__, "message": str(error)}


def atomic_json(path, value):
    path = Path(path)
    temporary = path.with_name(path.name + ".tmp-" + uuid.uuid4().hex)
    try:
        with temporary.open("x", encoding="utf-8", newline="\n") as stream:
            json.dump(value, stream, ensure_ascii=False, indent=2)
            stream.write("\n")
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


class Control:
    def __init__(self, run_id, stream):
        self.reason = None
        self.run_id = run_id
        if stream is not None:
            # A buffered stdin reader held by a daemon thread can abort Python
            # during normal interpreter shutdown. Raw descriptor reads have no
            # BufferedReader lock and still detect parent pipe EOF on Windows.
            threading.Thread(target=self._read, args=(stream.fileno(),), daemon=True).start()

    def request(self, reason):
        if self.reason is None:
            self.reason = reason

    def _read(self, descriptor):
        try:
            pending = bytearray()
            while True:
                part = os.read(descriptor, 4097 - len(pending))
                if not part:
                    self.request("parent-disconnected")
                    return
                pending.extend(part)
                if len(pending) > 4096:
                    self.request("invalid-parent-control")
                    return
                if b"\n" not in pending:
                    continue
                message = json.loads(pending)
                if message != {"action": "abort", "runId": self.run_id}:
                    self.request("invalid-parent-control")
                    return
                self.request("aborted")
                return
        except Exception:
            self.request("invalid-parent-control")


def linux_children(pid):
    # /proc/PID/task/TID/children is optional in the kernel configuration.
    # Its absence must never be interpreted as an empty descendant population.
    # Read parent IDs from the available proc stat inventory instead; only
    # verified descendants of this dedicated supervisor are acted upon.
    result = []
    for entry in Path("/proc").iterdir():
        if not entry.name.isdecimal():
            continue
        try:
            identity = linux_identity(int(entry.name))
        except FileNotFoundError:
            continue
        if identity["parent"] == pid:
            result.append(identity["pid"])
    return sorted(result)


def linux_identity(pid):
    raw = Path(f"/proc/{pid}/stat").read_text()
    fields = raw[raw.rfind(")") + 2:].split()
    return {"pid": pid, "state": fields[0], "parent": int(fields[1]),
            "group": int(fields[2]), "startTicks": int(fields[19])}


class PosixOwner:
    def __init__(self, receipt):
        self.receipt = receipt
        self.process = None
        self.exit_code = None
        self.linux = sys.platform.startswith("linux")
        receipt["ownerKind"] = "linux-session-subreaper" if self.linux else "posix-process-group"
        if self.linux:
            if not hasattr(os, "pidfd_open") or not hasattr(signal, "pidfd_send_signal"):
                raise RuntimeError("Linux process ownership requires pidfd support")
            libc = ctypes.CDLL(None, use_errno=True)
            if libc.prctl(36, 1, 0, 0, 0) != 0:
                raise OSError(ctypes.get_errno(), "PR_SET_CHILD_SUBREAPER")
            active = ctypes.c_int()
            if libc.prctl(37, ctypes.byref(active), 0, 0, 0) != 0 or active.value != 1:
                raise RuntimeError("child subreaper readback failed")
            receipt["subreaperConfirmed"] = True

    def start(self, request, log, control):
        self.process = subprocess.Popen(request["argv"], cwd=request["cwd"],
                                        stdin=subprocess.DEVNULL, stdout=log, stderr=log,
                                        close_fds=True, start_new_session=True)
        self.receipt.update(processId=self.process.pid, processGroupId=self.process.pid,
                            newSessionBeforeExec=True)
        if os.getsid(self.process.pid) != self.process.pid:
            raise RuntimeError("worker session identity differs from owned leader")

    def poll(self):
        if self.process is None:
            return None
        if self.exit_code is not None:
            return self.exit_code
        if hasattr(os, "waitid") and hasattr(os, "WNOWAIT"):
            observed = os.waitid(os.P_PID, self.process.pid, os.WEXITED | os.WNOHANG | os.WNOWAIT)
            if observed:
                self.exit_code = observed.si_status if observed.si_code == os.CLD_EXITED else -observed.si_status
        else:
            self.exit_code = self.process.poll()
        return self.exit_code

    def _reap(self, record):
        while True:
            try:
                pid, status = os.waitpid(-1, os.WNOHANG)
            except ChildProcessError:
                return
            if not pid:
                return
            code = os.waitstatus_to_exitcode(status)
            record["reaped"].append({"pid": pid, "exitCode": code})
            if self.process is not None and pid == self.process.pid:
                self.process.returncode = code
                self.exit_code = code

    def _group_signal(self, signum, record):
        try:
            os.killpg(self.process.pid, signum)
            record["signals"].append({"target": "original-process-group", "signal": signal.Signals(signum).name})
        except ProcessLookupError:
            pass

    def _freeze(self, pid, expected_parent, handles, deadline):
        if time.monotonic() >= deadline:
            raise TimeoutError("owned descendant freeze deadline")
        try:
            before = linux_identity(pid)
            if before["parent"] != expected_parent:
                return
            fd = os.pidfd_open(pid)
        except (FileNotFoundError, ProcessLookupError):
            return
        retained = False
        try:
            after = linux_identity(pid)
            if (after["parent"], after["startTicks"]) != (expected_parent, before["startTicks"]):
                return
            handles.append((fd, after))
            retained = True
            try:
                signal.pidfd_send_signal(fd, signal.SIGSTOP)
            except ProcessLookupError:
                return
            while time.monotonic() < deadline:
                try:
                    if linux_identity(pid)["state"] in ("T", "t", "Z", "X"):
                        break
                except FileNotFoundError:
                    return
                time.sleep(0.005)
            else:
                raise TimeoutError("owned descendant did not stop")
            for child in linux_children(pid):
                self._freeze(child, pid, handles, deadline)
        except (FileNotFoundError, ProcessLookupError):
            pass
        finally:
            if not retained:
                os.close(fd)

    def cleanup(self, grace_ms, verify_ms):
        record = {"complete": False, "errors": [], "signals": [], "reaped": [],
                  "originalGroupAbsent": False, "remainingDirectChildren": []}
        if self.process is None:
            record.update(complete=True, originalGroupAbsent=True)
            return record
        # The leader has not been reaped by poll on waitid platforms. Its status
        # cannot make this group-owned cleanup disappear.
        try:
            self._group_signal(signal.SIGTERM, record)
            grace_end = time.monotonic() + grace_ms / 1000
            while time.monotonic() < grace_end:
                if self.linux:
                    self._reap(record)
                    if not linux_children(os.getpid()):
                        break
                time.sleep(0.02)
            deadline = time.monotonic() + verify_ms / 1000
            if self.linux:
                while time.monotonic() < deadline:
                    self._reap(record)
                    direct = linux_children(os.getpid())
                    if not direct:
                        break
                    handles = []
                    try:
                        for pid in direct:
                            try:
                                self._freeze(pid, os.getpid(), handles, deadline)
                            except BaseException as error:
                                record["errors"].append(error_record("freeze-owned-descendant", error))
                    finally:
                        # Only signal a group still represented by a verified
                        # owned process. pidfds also own detached descendants.
                        if any(identity["group"] == self.process.pid and identity["state"] not in ("Z", "X")
                               for _, identity in handles):
                            try:
                                self._group_signal(signal.SIGKILL, record)
                            except BaseException as error:
                                record["errors"].append(error_record("kill-owned-group", error))
                        for fd, identity in reversed(handles):
                            try:
                                signal.pidfd_send_signal(fd, signal.SIGKILL)
                                record["signals"].append({"target": "owned-pidfd", "pid": identity["pid"], "signal": "SIGKILL"})
                            except ProcessLookupError:
                                pass
                            except BaseException as error:
                                record["errors"].append(error_record("kill-owned-descendant", error))
                            finally:
                                os.close(fd)
                    time.sleep(0.01)
                self._reap(record)
                record["remainingDirectChildren"] = linux_children(os.getpid())
            else:
                self._group_signal(signal.SIGKILL, record)
                self.exit_code = self.process.wait(timeout=max(0.01, deadline - time.monotonic()))
            while time.monotonic() < deadline:
                try:
                    os.killpg(self.process.pid, 0)
                except ProcessLookupError:
                    record["originalGroupAbsent"] = True
                    break
                time.sleep(0.02)
            if not record["originalGroupAbsent"]:
                record["errors"].append({"phase": "verify", "message": "original process group still exists"})
            if record["remainingDirectChildren"]:
                record["errors"].append({"phase": "verify", "message": "owned descendants were not all reaped"})
            if self.exit_code is None:
                record["errors"].append({"phase": "verify", "message": "leader exit was not observed"})
        except BaseException as error:
            record["errors"].append(error_record("posix-cleanup", error))
        record["complete"] = not record["errors"] and record["originalGroupAbsent"] and not record["remainingDirectChildren"] and self.exit_code is not None
        return record


class WindowsOwner:
    def __init__(self, receipt):
        from ctypes import wintypes as w
        self.w = w
        self.receipt, self.job, self.process, self.thread = receipt, None, None, None
        self.exit_code, self.assigned = None, False
        receipt["ownerKind"] = "windows-kill-on-close-job"

        class BasicLimits(ctypes.Structure):
            _fields_ = [("processTime", ctypes.c_longlong), ("jobTime", ctypes.c_longlong),
                        ("flags", w.DWORD), ("minWorking", ctypes.c_size_t), ("maxWorking", ctypes.c_size_t),
                        ("activeLimit", w.DWORD), ("affinity", ctypes.c_size_t), ("priority", w.DWORD), ("scheduling", w.DWORD)]
        class ExtendedLimits(ctypes.Structure):
            _fields_ = [("basic", BasicLimits), ("io", ctypes.c_ulonglong * 6),
                        ("processMemory", ctypes.c_size_t), ("jobMemory", ctypes.c_size_t),
                        ("peakProcessMemory", ctypes.c_size_t), ("peakJobMemory", ctypes.c_size_t)]
        class Accounting(ctypes.Structure):
            _fields_ = [("totalUser", ctypes.c_longlong), ("totalKernel", ctypes.c_longlong),
                        ("periodUser", ctypes.c_longlong), ("periodKernel", ctypes.c_longlong),
                        ("faults", w.DWORD), ("totalProcesses", w.DWORD), ("activeProcesses", w.DWORD), ("terminated", w.DWORD)]
        class Startup(ctypes.Structure):
            _fields_ = [("cb", w.DWORD), ("reserved", w.LPWSTR), ("desktop", w.LPWSTR), ("title", w.LPWSTR),
                        ("x", w.DWORD), ("y", w.DWORD), ("xSize", w.DWORD), ("ySize", w.DWORD),
                        ("xChars", w.DWORD), ("yChars", w.DWORD), ("fill", w.DWORD), ("flags", w.DWORD),
                        ("show", w.WORD), ("reservedSize", w.WORD), ("reservedBytes", ctypes.c_void_p),
                        ("stdin", w.HANDLE), ("stdout", w.HANDLE), ("stderr", w.HANDLE)]
        class StartupEx(ctypes.Structure):
            _fields_ = [("startup", Startup), ("attributes", ctypes.c_void_p)]
        class ProcessInfo(ctypes.Structure):
            _fields_ = [("process", w.HANDLE), ("thread", w.HANDLE), ("pid", w.DWORD), ("tid", w.DWORD)]
        self.Accounting, self.StartupEx, self.ProcessInfo = Accounting, StartupEx, ProcessInfo
        self.kernel = ctypes.WinDLL("kernel32", use_last_error=True)
        signatures = [
            ("CreateJobObjectW", [ctypes.c_void_p, w.LPCWSTR], w.HANDLE),
            ("SetInformationJobObject", [w.HANDLE, ctypes.c_int, ctypes.c_void_p, w.DWORD], w.BOOL),
            ("QueryInformationJobObject", [w.HANDLE, ctypes.c_int, ctypes.c_void_p, w.DWORD, ctypes.c_void_p], w.BOOL),
            ("AssignProcessToJobObject", [w.HANDLE, w.HANDLE], w.BOOL),
            ("TerminateJobObject", [w.HANDLE, w.UINT], w.BOOL),
            ("TerminateProcess", [w.HANDLE, w.UINT], w.BOOL),
            ("ResumeThread", [w.HANDLE], w.DWORD),
            ("WaitForSingleObject", [w.HANDLE, w.DWORD], w.DWORD),
            ("GetExitCodeProcess", [w.HANDLE, ctypes.POINTER(w.DWORD)], w.BOOL),
            ("CloseHandle", [w.HANDLE], w.BOOL),
            ("InitializeProcThreadAttributeList", [ctypes.c_void_p, w.DWORD, w.DWORD, ctypes.POINTER(ctypes.c_size_t)], w.BOOL),
            ("UpdateProcThreadAttribute", [ctypes.c_void_p, w.DWORD, ctypes.c_size_t, ctypes.c_void_p, ctypes.c_size_t, ctypes.c_void_p, ctypes.c_void_p], w.BOOL),
            ("DeleteProcThreadAttributeList", [ctypes.c_void_p], None),
            ("CreateProcessW", [w.LPCWSTR, w.LPWSTR, ctypes.c_void_p, ctypes.c_void_p, w.BOOL,
                                w.DWORD, ctypes.c_void_p, w.LPCWSTR, ctypes.c_void_p, ctypes.c_void_p], w.BOOL)]
        for name, args, result in signatures:
            function = getattr(self.kernel, name)
            function.argtypes, function.restype = args, result
        self.job = self.kernel.CreateJobObjectW(None, None)
        if not self.job:
            raise ctypes.WinError(ctypes.get_last_error())
        limits = ExtendedLimits()
        limits.basic.flags = 0x2000  # KILL_ON_JOB_CLOSE, no breakaway flags.
        try:
            self.check(self.kernel.SetInformationJobObject(self.job, 9, ctypes.byref(limits), ctypes.sizeof(limits)))
        except BaseException:
            self.kernel.CloseHandle(self.job)
            self.job = None
            raise

    @staticmethod
    def check(value):
        if not value:
            raise ctypes.WinError(ctypes.get_last_error())

    def start(self, request, log, control):
        import msvcrt
        size = ctypes.c_size_t()
        self.kernel.InitializeProcThreadAttributeList(None, 1, 0, ctypes.byref(size))
        if not size.value:
            raise ctypes.WinError(ctypes.get_last_error())
        storage = ctypes.create_string_buffer(size.value)
        attributes = ctypes.cast(storage, ctypes.c_void_p)
        self.check(self.kernel.InitializeProcThreadAttributeList(attributes, 1, 0, ctypes.byref(size)))
        try:
            with open(os.devnull, "rb") as stdin:
                handles = [msvcrt.get_osfhandle(stdin.fileno()), msvcrt.get_osfhandle(log.fileno())]
                inherited = (self.w.HANDLE * len(handles))(*handles)
                startup = self.StartupEx()
                startup.startup.cb = ctypes.sizeof(startup)
                startup.startup.flags = 0x100  # STARTF_USESTDHANDLES
                startup.startup.stdin, startup.startup.stdout, startup.startup.stderr = handles[0], handles[1], handles[1]
                startup.attributes = attributes
                self.check(self.kernel.UpdateProcThreadAttribute(attributes, 0, 0x00020002,
                           ctypes.cast(inherited, ctypes.c_void_p), ctypes.sizeof(inherited), None, None))
                command = ctypes.create_unicode_buffer(subprocess.list2cmdline(request["argv"]))
                executable = request["argv"][0]
                if not os.path.isabs(executable) and ("/" in executable or "\\" in executable):
                    executable = os.path.abspath(os.path.join(request["cwd"], executable))
                elif not os.path.isabs(executable):
                    executable = shutil.which(executable)
                    if not executable:
                        raise FileNotFoundError("worker executable not found")
                info = self.ProcessInfo()
                try:
                    for handle in handles:
                        os.set_handle_inheritable(handle, True)
                    # Mutable command line, explicit handle list. The control
                    # pipe and job handle are never inherited by the worker.
                    self.check(self.kernel.CreateProcessW(executable, command, None, None, True,
                               0x4 | 0x400 | 0x80000 | 0x08000000, None, request["cwd"],
                               ctypes.byref(startup), ctypes.byref(info)))
                    self.process, self.thread = info.process, info.thread
                    self.receipt.update(processId=info.pid, createdSuspended=True)
                finally:
                    for handle in handles:
                        os.set_handle_inheritable(handle, False)
            self.check(self.kernel.AssignProcessToJobObject(self.job, self.process))
            self.assigned = True
            self.receipt["jobAssignedBeforeResume"] = True
            if not control.reason:
                if self.kernel.ResumeThread(self.thread) == 0xffffffff:
                    raise ctypes.WinError(ctypes.get_last_error())
                self.receipt["resumed"] = True
        finally:
            self.kernel.DeleteProcThreadAttributeList(attributes)

    def poll(self):
        if self.process is None or self.exit_code is not None:
            return self.exit_code
        state = self.kernel.WaitForSingleObject(self.process, 0)
        if state == 0xffffffff:
            raise ctypes.WinError(ctypes.get_last_error())
        if state == 0:
            value = self.w.DWORD()
            self.check(self.kernel.GetExitCodeProcess(self.process, ctypes.byref(value)))
            self.exit_code = value.value
        return self.exit_code

    def cleanup(self, grace_ms, verify_ms):
        record = {"complete": False, "errors": [], "jobAssignedBeforeResume": self.assigned,
                  "activeProcesses": None, "jobClosed": False, "terminatedJob": False}
        deadline = time.monotonic() + verify_ms / 1000
        try:
            if self.job:
                self.check(self.kernel.TerminateJobObject(self.job, 124))
                record["terminatedJob"] = True
            if self.process and not self.assigned:
                self.check(self.kernel.TerminateProcess(self.process, 125))
            while self.process and self.poll() is None and time.monotonic() < deadline:
                time.sleep(0.02)
            if self.process and self.exit_code is None:
                raise TimeoutError("leader exit was not observed after job termination")
        except BaseException as error:
            record["errors"].append(error_record("windows-terminate", error))
        finally:
            # Capture exit first, then release process/thread references before
            # requiring the job's ActiveProcesses counter to reach zero.
            for name in ("thread", "process"):
                handle = getattr(self, name)
                if handle:
                    if not self.kernel.CloseHandle(handle):
                        record["errors"].append(error_record("close-" + name, ctypes.WinError(ctypes.get_last_error())))
                    setattr(self, name, None)
            try:
                while self.job and time.monotonic() < deadline:
                    accounting = self.Accounting()
                    self.check(self.kernel.QueryInformationJobObject(self.job, 1, ctypes.byref(accounting), ctypes.sizeof(accounting), None))
                    record["activeProcesses"] = accounting.activeProcesses
                    if accounting.activeProcesses == 0:
                        break
                    time.sleep(0.02)
                if self.job and record["activeProcesses"] != 0:
                    raise TimeoutError("job ActiveProcesses did not reach zero")
            except BaseException as error:
                record["errors"].append(error_record("windows-job-empty", error))
            if self.job:
                record["jobClosed"] = bool(self.kernel.CloseHandle(self.job))
                if not record["jobClosed"]:
                    record["errors"].append(error_record("close-job", ctypes.WinError(ctypes.get_last_error())))
                self.job = None
        record["complete"] = not record["errors"] and record["activeProcesses"] == 0 and record["jobClosed"]
        return record


def validate_request(request, run_id, receipt_path):
    if request.get("schema") != "r003c-owned-process-request-v1" or request.get("runId") != run_id:
        raise ValueError("process request identity mismatch")
    argv = request.get("argv")
    if not isinstance(argv, list) or not argv or not isinstance(argv[0], str) or not argv[0] or any(not isinstance(a, str) or "\0" in a for a in argv):
        raise ValueError("argv must be a nonempty list of strings without NUL")
    for name in ("timeoutMs", "terminateGraceMs", "cleanupTimeoutMs"):
        value = request.get(name)
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value <= 0:
            raise ValueError(name + " must be finite and positive")
    if request["terminateGraceMs"] > 5000 or request["cleanupTimeoutMs"] > 10000:
        raise ValueError("cleanup bounds exceed the process-owner contract")
    if Path(request["receiptPath"]).absolute() != Path(receipt_path).absolute():
        raise ValueError("receipt path differs from the claimed request")
    if Path(request["logPath"]).absolute() == Path(receipt_path).absolute():
        raise ValueError("log and receipt paths must differ")
    if not Path(request["cwd"]).is_dir():
        raise ValueError("worker cwd must be an existing directory")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--request", required=True)
    parser.add_argument("--receipt", required=True)
    parser.add_argument("--run-id", required=True)
    args = parser.parse_args()
    started = time.monotonic()
    receipt = {"schema": SCHEMA, "runId": args.run_id, "phase": "starting", "ownerKind": "not-started",
               "processId": None, "exitCode": None, "signal": None, "terminationReason": None,
               "timedOut": False, "interrupted": False, "ok": False, "errors": [],
               "cleanup": {"complete": False, "errors": []}}
    owner = None
    receipt_owned = False
    log = None
    control = Control(args.run_id, sys.stdin.buffer)
    for signum in (signal.SIGINT, signal.SIGTERM):
        signal.signal(signum, lambda value, frame: control.request(signal.Signals(value).name))
    grace_ms, verify_ms = 2000, 5000
    try:
        target = Path(args.receipt)
        if target.exists():
            prior = json.loads(target.read_text(encoding="utf-8"))
            if prior.get("runId") != args.run_id or prior.get("phase") != "reserved":
                raise ValueError("receipt already belongs to another or completed invocation")
        else:
            with target.open("x", encoding="utf-8") as stream:
                json.dump({"runId": args.run_id, "phase": "reserved"}, stream)
        receipt_owned = True
        raw = Path(args.request).read_bytes()
        request = json.loads(raw)
        receipt["requestSha256"] = hashlib.sha256(raw).hexdigest()
        validate_request(request, args.run_id, args.receipt)
        grace_ms, verify_ms = request["terminateGraceMs"], request["cleanupTimeoutMs"]
        atomic_json(target, receipt)
        log = open(request["logPath"], "xb", buffering=0)
        if control.reason:
            receipt["terminationReason"] = control.reason
        else:
            owner = WindowsOwner(receipt) if os.name == "nt" else PosixOwner(receipt)
            owner.start(request, log, control)
            receipt["phase"] = "running"
            atomic_json(target, receipt)
            deadline = started + request["timeoutMs"] / 1000
            while True:
                if control.reason:
                    receipt["terminationReason"] = control.reason
                    break
                if owner.poll() is not None:
                    receipt["terminationReason"] = "worker-exit"
                    break
                if time.monotonic() >= deadline:
                    receipt["terminationReason"] = "timeout"
                    break
                time.sleep(0.02)
    except BaseException as error:
        receipt["errors"].append(error_record("launch-or-monitor", error))
        receipt["terminationReason"] = "owner-error"
    finally:
        if owner is not None:
            receipt["cleanup"] = owner.cleanup(grace_ms, verify_ms)
            code = owner.exit_code
            receipt["exitCode"] = code if code is not None and code >= 0 else None
            receipt["signal"] = signal.Signals(-code).name if code is not None and code < 0 else None
        else:
            receipt["cleanup"] = {"complete": True, "errors": [], "scope": "no worker was created"}
        if log is not None:
            try:
                os.fsync(log.fileno())
                log.close()
            except BaseException as error:
                receipt["errors"].append(error_record("close-log", error))
        if control.reason:
            receipt["interrupted"] = True
            if receipt["terminationReason"] == "worker-exit":
                receipt["terminationReason"] = control.reason
        receipt["timedOut"] = receipt["terminationReason"] == "timeout"
        receipt["workerExitCode"] = receipt["exitCode"]
        if receipt["timedOut"]:
            receipt["exitCode"] = 124
        elif receipt["interrupted"]:
            receipt["exitCode"] = 130
        elif receipt["errors"] or not receipt["cleanup"]["complete"]:
            receipt["exitCode"] = 125
        receipt["phase"] = "finished"
        receipt["elapsedMs"] = round((time.monotonic() - started) * 1000, 3)
        receipt["ok"] = receipt["exitCode"] == 0 and receipt["cleanup"]["complete"] and not receipt["errors"] and not receipt["interrupted"] and not receipt["timedOut"]
        try:
            if not receipt_owned:
                raise RuntimeError("refusing to replace an unowned receipt")
            atomic_json(args.receipt, receipt)
        except BaseException as error:
            print(json.dumps(error_record("receipt-write", error)), file=sys.stderr)
            return 3
    return 0 if receipt["ok"] else 2


if __name__ == "__main__":
    raise SystemExit(main())
