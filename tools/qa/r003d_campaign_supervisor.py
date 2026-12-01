"""Own one cell's descendants until verified termination, including detached browsers."""
import ctypes
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import threading
import time


class LinuxScope:
    def __init__(self):
        libc = ctypes.CDLL(None, use_errno=True)
        if libc.prctl(36, 1, 0, 0, 0) != 0:  # PR_SET_CHILD_SUBREAPER
            raise OSError(ctypes.get_errno(), "could not install child subreaper")

    def attach(self, child):
        pass  # Our descendants have been in this scope since fork.

    def clean(self, child):
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            # Reparenting brings surviving grandchildren to this supervisor even
            # after setsid(). Reap then stop all current direct children; repeat.
            child.poll()
            try:
                while os.waitpid(-1, os.WNOHANG)[0]:
                    pass
            except ChildProcessError:
                return
            pid = os.getpid()
            children = []
            for stat_file in Path("/proc").glob("[0-9]*/stat"):
                try:
                    fields = stat_file.read_text().rsplit(")", 1)[1].split()
                    if int(fields[1]) == pid:
                        children.append(int(stat_file.parent.name))
                except (FileNotFoundError, ProcessLookupError, PermissionError):
                    continue
            for owned in children:
                try:
                    os.kill(int(owned), signal.SIGKILL)
                except ProcessLookupError:
                    pass
            time.sleep(0.02)
        raise RuntimeError("subreaper still owns children")


class WindowsScope:
    def __init__(self, kernel=None):
        from ctypes import wintypes as W
        self.k = kernel if kernel is not None else ctypes.WinDLL("kernel32", use_last_error=True)
        handle = W.HANDLE
        signatures = {
            "CreateJobObjectW": ([ctypes.c_void_p, W.LPCWSTR], handle),
            "SetInformationJobObject": ([handle, ctypes.c_int, ctypes.c_void_p, W.DWORD], W.BOOL),
            "AssignProcessToJobObject": ([handle, handle], W.BOOL),
            "TerminateJobObject": ([handle, W.UINT], W.BOOL),
            "QueryInformationJobObject": ([handle, ctypes.c_int, ctypes.c_void_p, W.DWORD, ctypes.c_void_p], W.BOOL),
            "CloseHandle": ([handle], W.BOOL),
        }
        for name, (args, result) in signatures.items():
            fn = getattr(self.k, name)
            fn.argtypes, fn.restype = args, result
        class Basic(ctypes.Structure):
            _fields_ = [("procTime", ctypes.c_int64), ("jobTime", ctypes.c_int64), ("flags", W.DWORD),
                        ("minWorkingSet", ctypes.c_size_t), ("maxWorkingSet", ctypes.c_size_t),
                        ("activeProcessLimit", W.DWORD), ("affinity", ctypes.c_size_t),
                        ("priorityClass", W.DWORD), ("schedulingClass", W.DWORD)]
        class Extended(ctypes.Structure):
            _fields_ = [("basic", Basic), ("ioCounters", ctypes.c_uint64 * 6),
                        ("memoryLimits", ctypes.c_size_t * 4)]
        self.job = self.k.CreateJobObjectW(None, None)
        if not self.job:
            raise ctypes.WinError(ctypes.get_last_error())
        limits = Extended()
        limits.basic.flags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        self.check(self.k.SetInformationJobObject(self.job, 9, ctypes.byref(limits), ctypes.sizeof(limits)))

    @staticmethod
    def check(ok):
        if not ok:
            raise ctypes.WinError(ctypes.get_last_error())

    def attach(self, child):
        self.check(self.k.AssignProcessToJobObject(self.job, int(child._handle)))

    def clean(self, child):
        self.check(self.k.TerminateJobObject(self.job, 1))
        deadline = time.monotonic() + 10
        # JOBOBJECT_BASIC_ACCOUNTING_INFORMATION has four LARGE_INTEGER then
        # TotalPageFaultCount, TotalProcesses, ActiveProcesses, TotalTerminatedProcesses.
        counters = ctypes.create_string_buffer(48)
        while time.monotonic() < deadline:
            self.check(self.k.QueryInformationJobObject(self.job, 1, counters, len(counters), None))
            if ctypes.c_uint32.from_buffer(counters, 40).value == 0:
                self.check(self.k.CloseHandle(self.job))
                return
            time.sleep(0.02)
        raise RuntimeError("Windows Job Object still has active processes")


GATE = """
const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
process.stdin.once('data', async () => {
  try {
    const [worker,request,answer]=process.argv.slice(1);
    const input=JSON.parse(fs.readFileSync(request,'utf8'));
    const module=await import(pathToFileURL(worker));
    const result=await module.acquire(input);
    fs.writeFileSync(answer,JSON.stringify(result),{flag:'wx'});
  } catch(e) { console.error(e.message);process.exitCode=1; }
  finally {process.stdin.destroy();}
});
"""


def main():
    node, worker, request, answer, budget = sys.argv[1:]
    deadline = time.monotonic() + int(budget) / 1000
    cancel = threading.Event()

    def watch_parent():
        os.read(0, 1)  # cancellation byte or pipe EOF when the controller exits
        cancel.set()

    threading.Thread(target=watch_parent, daemon=True).start()
    if sys.platform == "win32":
        scope = WindowsScope()
    elif sys.platform.startswith("linux"):
        scope = LinuxScope()
    else:
        raise RuntimeError("process containment requires Windows or Linux")
    child = subprocess.Popen([node, "-e", GATE, worker, request, answer],
                             stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    reason = None
    try:
        scope.attach(child)
        child.stdin.write(b"G")
        child.stdin.close()
        while child.poll() is None:
            if cancel.is_set() or time.monotonic() >= deadline:
                reason = "interrupted" if cancel.is_set() else "cell timeout"
                break
            time.sleep(0.02)
    finally:
        if child.poll() is None:
            child.kill()
        # Even assignment failure leaves only the gated worker, which is reaped.
        child.wait(timeout=10)
        scope.clean(child)
    if not reason and child.returncode:
        reason = child.stderr.read().decode(errors="replace")[:1500].strip() or f"worker exited {child.returncode}"
    return {"cleanup": "VERIFIED", "reason": reason}


if __name__ == "__main__":
    try:
        result = main()
    except Exception as error:
        result = {"cleanup": "UNVERIFIED", "reason": str(error)}
    # This proof belongs to the supervisor, so it survives controller death.
    # Replacing a temp file publishes complete bytes after the entire scope closes.
    request = Path(sys.argv[3])
    job = json.loads(request.read_text(encoding="utf8"))
    if "outDir" in job:
        proof = dict(result, schema="r003d-scope/1", binding=job["binding"], cell=job["cell"]["id"],
                     attempt=request.parent.name, manifestSha=job["manifestSha"])
        temp = request.parent / "scope-proof.tmp"
        temp.write_text(json.dumps(proof), encoding="utf8")
        os.replace(temp, request.parent / "scope-proof.json")
    print(json.dumps(result), flush=True)
