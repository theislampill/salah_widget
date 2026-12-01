"""Real fake-worker/process-tree controls; no native browser is launched."""
import ctypes
import importlib.util
import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import unittest
import uuid

ROOT = Path(__file__).resolve().parents[1]
OWNER = ROOT / "tools/qa/r003c_process_owner.py"
WRAPPER = (ROOT / "tools/qa/r003c_optical_process.mjs").as_uri()
NODE = shutil.which("node")
LINUX = sys.platform.startswith("linux")
spec = importlib.util.spec_from_file_location("r003c_process_owner", OWNER)
support = importlib.util.module_from_spec(spec)
spec.loader.exec_module(support)

LEADER = r"""
const fs=require('node:fs'),{spawn}=require('node:child_process');
const [python,descendant,pidfile,mode]=process.argv.slice(2);
const child=spawn(python,[descendant,pidfile,mode],{stdio:'inherit',detached:mode==='detached'});
child.unref();
const deadline=Date.now()+5000;
const timer=setInterval(()=>{
  if(!fs.existsSync(pidfile)){if(Date.now()>deadline)throw Error('descendant not ready');return;}
  clearInterval(timer);console.log('leader stdout');console.error('leader stderr');
  if(mode==='normal'||mode==='detached')return;
  if(mode==='crash')throw Error('seeded leader crash');
  process.on('SIGTERM',()=>{console.log('leader TERM');if(mode==='cooperative')process.exit(0);});
  setInterval(()=>{},1000);
},10);
"""

DESCENDANT = r"""
import json,os,signal,sys,time
mode=sys.argv[2]
if mode=='cooperative':
    signal.signal(signal.SIGTERM,lambda *_:sys.exit(0))
else:
    signal.signal(signal.SIGTERM,signal.SIG_IGN)
with open(sys.argv[1],'x') as stream:json.dump({'pid':os.getpid(),'parent':os.getppid()},stream)
print('descendant stdout',flush=True)
while True:time.sleep(.1)
"""


def wait_until(check, seconds=5):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        value = check()
        if value:
            return value
        time.sleep(0.01)
    raise AssertionError("fixture condition did not become true before its bound")


@unittest.skipUnless(NODE, "Node is required by the supported worker invocation")
class ProcessOwnerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if LINUX:
            # Test-only containment catches any orphan if the implementation
            # fails a control; successful owner cleanup must still reap itself.
            libc = ctypes.CDLL(None, use_errno=True)
            if libc.prctl(36, 1, 0, 0, 0) != 0:
                raise OSError(ctypes.get_errno(), "test subreaper")

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="r003c-process-owner-", dir=os.environ.get("R003C_PROCESS_TEST_TMP"))
        self.directory = Path(self.temporary.name)
        self.leader, self.descendant = self.directory / "leader.cjs", self.directory / "descendant.py"
        self.leader.write_text(LEADER, encoding="utf-8")
        self.descendant.write_text(DESCENDANT, encoding="utf-8")
        self.pidfile = self.directory / "descendant.json"
        self.log = self.directory / "worker.log"
        self.receipt = self.directory / "owner.json"
        self.processes = []

    def tearDown(self):
        for process in self.processes:
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=8)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait(timeout=3)
            if process.stdin and not process.stdin.closed:
                process.stdin.close()
            if process.stdout:
                process.stdout.close()
            if process.stderr:
                process.stderr.close()
        if self.pidfile.exists() and not LINUX:
            pid = json.loads(self.pidfile.read_text())["pid"]
            try:
                os.kill(pid, signal.SIGKILL if os.name != "nt" else signal.SIGTERM)
            except (ProcessLookupError, PermissionError):
                pass
        if LINUX:
            deadline = time.monotonic() + 3
            while time.monotonic() < deadline:
                for pid in support.linux_children(os.getpid()):
                    try:
                        fd = os.pidfd_open(pid)
                    except ProcessLookupError:
                        continue
                    try:
                        if support.linux_identity(pid)["parent"] == os.getpid():
                            signal.pidfd_send_signal(fd, signal.SIGKILL)
                    except (FileNotFoundError, ProcessLookupError):
                        pass
                    finally:
                        os.close(fd)
                try:
                    pid, _ = os.waitpid(-1, os.WNOHANG)
                    if not pid:
                        time.sleep(0.01)
                except ChildProcessError:
                    break
            self.assertEqual(support.linux_children(os.getpid()), [], "test teardown did not reap its owned population")
        self.temporary.cleanup()

    def argv(self, mode):
        return [NODE, str(self.leader), sys.executable, str(self.descendant), str(self.pidfile), mode]

    def start_owner(self, mode="normal", timeout=4000, argv=None):
        self.run_id = uuid.uuid4().hex
        request = {"schema": "r003c-owned-process-request-v1", "runId": self.run_id,
                   "argv": argv or self.argv(mode), "cwd": str(self.directory), "logPath": str(self.log),
                   "receiptPath": str(self.receipt), "timeoutMs": timeout, "terminateGraceMs": 100,
                   "cleanupTimeoutMs": 2000}
        request_path = self.directory / "request.json"
        request_path.write_text(json.dumps(request), encoding="utf-8")
        process = subprocess.Popen([sys.executable, str(OWNER), "--request", str(request_path),
                                    "--receipt", str(self.receipt), "--run-id", self.run_id],
                                   stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        self.processes.append(process)
        return process

    def finish(self, process):
        process.wait(timeout=12)
        result = json.loads(self.receipt.read_text(encoding="utf-8"))
        self.assertEqual(result["phase"], "finished")
        self.assertEqual(result["schema"], "r003c-owned-process-result-v1")
        self.assertTrue(result["cleanup"]["complete"], result)
        self.assertEqual(result["cleanup"]["errors"], [], result)
        if self.pidfile.exists():
            self.assert_descendant_gone()
        return result

    def assert_descendant_gone(self):
        pid = json.loads(self.pidfile.read_text())["pid"]
        if LINUX:
            self.assertFalse(Path(f"/proc/{pid}").exists(), "a live or zombie descendant remains")
        elif os.name == "nt":
            from ctypes import wintypes as w
            kernel = ctypes.WinDLL("kernel32", use_last_error=True)
            kernel.OpenProcess.argtypes = [w.DWORD, w.BOOL, w.DWORD]
            kernel.OpenProcess.restype = w.HANDLE
            kernel.WaitForSingleObject.argtypes = [w.HANDLE, w.DWORD]
            kernel.WaitForSingleObject.restype = w.DWORD
            kernel.CloseHandle.argtypes = [w.HANDLE]
            handle = kernel.OpenProcess(0x100000, False, pid)
            if handle:
                try:
                    self.assertEqual(kernel.WaitForSingleObject(handle, 0), 0)
                finally:
                    kernel.CloseHandle(handle)
        else:
            with self.assertRaises(ProcessLookupError):
                os.kill(pid, 0)

    def test_normal_leader_exit_does_not_leave_unrefed_descendant(self):
        result = self.finish(self.start_owner())
        self.assertEqual(result["workerExitCode"], 0)
        self.assertEqual(result["exitCode"], 0)
        self.assertTrue(result["ok"])
        output = self.log.read_text()
        self.assertIn("leader stdout", output)
        self.assertIn("leader stderr", output)
        self.assertIn("descendant stdout", output)

    def test_crashed_leader_still_cleans_its_descendant(self):
        result = self.finish(self.start_owner("crash"))
        self.assertEqual(result["workerExitCode"], 1)
        self.assertEqual(result["exitCode"], 1)
        self.assertFalse(result["ok"])
        self.assertIn("seeded leader crash", self.log.read_text())

    def test_cooperative_timeout_is_nonzero_even_when_worker_exits_zero(self):
        result = self.finish(self.start_owner("cooperative", timeout=1500))
        self.assertTrue(result["timedOut"])
        self.assertEqual(result["exitCode"], 124)
        self.assertFalse(result["ok"])
        if os.name != "nt":
            self.assertEqual(result["workerExitCode"], 0)
            self.assertIn("leader TERM", self.log.read_text())

    def test_uncooperative_timeout_requires_force_and_verified_cleanup(self):
        result = self.finish(self.start_owner("uncooperative", timeout=1500))
        self.assertEqual(result["exitCode"], 124)
        self.assertTrue(result["timedOut"])
        if os.name == "nt":
            self.assertTrue(result["cleanup"]["terminatedJob"])
            self.assertEqual(result["cleanup"]["activeProcesses"], 0)
        else:
            self.assertEqual(result["signal"], "SIGKILL")
            self.assertTrue(any(item["signal"] == "SIGKILL" for item in result["cleanup"]["signals"]))

    def test_spawn_failure_retains_terminal_failure_receipt(self):
        result = self.finish(self.start_owner(argv=[str(self.directory / "missing-executable")]))
        self.assertEqual(result["exitCode"], 125)
        self.assertIsNone(result["processId"])
        self.assertFalse(result["ok"])
        self.assertTrue(result["errors"])

    def test_parent_abort_control_cleans_and_cannot_pass(self):
        process = self.start_owner("uncooperative")
        wait_until(self.pidfile.exists)
        process.stdin.write((json.dumps({"action": "abort", "runId": self.run_id}) + "\n").encode())
        process.stdin.flush()
        result = self.finish(process)
        self.assertEqual(result["exitCode"], 130)
        self.assertEqual(result["terminationReason"], "aborted")
        self.assertFalse(result["ok"])

    def test_parent_control_pipe_loss_is_a_cleanup_trigger(self):
        process = self.start_owner("uncooperative")
        wait_until(self.pidfile.exists)
        process.stdin.close()
        result = self.finish(process)
        self.assertEqual(result["terminationReason"], "parent-disconnected")
        self.assertEqual(result["exitCode"], 130)

    @unittest.skipUnless(LINUX, "Linux subreaper/pidfd control")
    def test_detached_descendant_is_owned_after_the_leader_exits(self):
        result = self.finish(self.start_owner("detached"))
        self.assertTrue(result["subreaperConfirmed"])
        self.assertTrue(result["cleanup"]["originalGroupAbsent"])
        self.assertEqual(result["cleanup"]["remainingDirectChildren"], [])

    @unittest.skipUnless(LINUX, "Linux zombie/reaping control")
    def test_adopted_zombie_is_reaped_and_not_merely_called_stopped(self):
        code = """import os,json,sys,time\nfrom pathlib import Path\npid=os.fork()\nif pid==0:os._exit(0)\nwhile Path('/proc/'+str(pid)+'/stat').read_text().split(') ')[1].split()[0]!='Z':time.sleep(.001)\nPath(sys.argv[1]).write_text(json.dumps({'pid':pid,'parent':os.getpid(),'observedState':'Z'}))\nos._exit(0)"""
        result = self.finish(self.start_owner(argv=[sys.executable, "-c", code, str(self.pidfile)]))
        pid = json.loads(self.pidfile.read_text())["pid"]
        self.assertTrue(any(row["pid"] == pid for row in result["cleanup"]["reaped"]))

    def run_wrapper(self, mode="normal", abort=False, python=None):
        options = {"argv": self.argv(mode), "cwd": str(self.directory), "logPath": str(self.log),
                   "receiptPath": str(self.receipt), "timeoutMs": 5000, "python": python or sys.executable}
        code = "import {runOwnedProcess} from " + json.dumps(WRAPPER) + ";\n"
        code += "import {existsSync} from 'node:fs';const controller=new AbortController();\n"
        code += "const pending=runOwnedProcess({..." + json.dumps(options) + ",signal:controller.signal});\n"
        if abort:
            code += "const end=Date.now()+5000;while(!existsSync(" + json.dumps(str(self.pidfile)) + ")){if(Date.now()>end)throw Error('fixture not ready');await new Promise(r=>setTimeout(r,10));}controller.abort();\n"
        code += "console.log(JSON.stringify(await pending));\n"
        process = subprocess.Popen([NODE, "--input-type=module", "-e", code], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        self.processes.append(process)
        output, error = process.communicate(timeout=16)
        self.assertEqual(process.returncode, 0, error.decode())
        result = json.loads(output)
        self.assertEqual(result, json.loads(self.receipt.read_text()))
        return result

    def test_node_wrapper_returns_bound_terminal_receipt(self):
        result = self.run_wrapper()
        self.assertEqual(result["exitCode"], 0, result)
        self.assertTrue(result["cleanup"]["complete"])
        self.assertTrue(result["ok"])
        self.assert_descendant_gone()

    def test_node_wrapper_abort_is_nonzero_and_cleans_descendants(self):
        result = self.run_wrapper("uncooperative", abort=True)
        self.assertEqual(result["exitCode"], 130)
        self.assertFalse(result["ok"])
        self.assertTrue(result["cleanup"]["complete"], result)
        self.assert_descendant_gone()

    def test_missing_python_cannot_inherit_a_clean_cleanup_receipt(self):
        result = self.run_wrapper(python=str(self.directory / "missing-python"))
        self.assertNotEqual(result["exitCode"], 0)
        self.assertFalse(result["ok"])
        self.assertFalse(result["cleanup"]["complete"])
        self.assertTrue(result["errors"])
        self.assertFalse(self.pidfile.exists())


if __name__ == "__main__":
    unittest.main(verbosity=2)
