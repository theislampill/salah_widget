"""Real import-cache and scoped-JavaScript controls for evaluator source binding."""
import importlib.util
import json
import os
from pathlib import Path
import py_compile
import shutil
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
RUNNER = ROOT / "tools/cp9/run_native_regressions.py"
ROW_HELPER = ROOT / "tools/cp9/row_inventory.cjs"


class SourceBindingTests(unittest.TestCase):
    def check_evaluator_ignores_stale_bytecode(self, filename, control):
        """Restoring SourceFileLoader must let a healthy cache conceal this fault."""
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            runner_path = root / "tools/cp9/run_native_regressions.py"
            runner_path.parent.mkdir(parents=True)
            (root / "tests").mkdir()
            evaluator = root / "tests" / filename
            shutil.copyfile(ROOT / "tests" / filename, evaluator)
            shutil.copyfile(ROW_HELPER, runner_path.with_name("row_inventory.cjs"))
            for helper in ('runtime_evidence.py', 'python_runtime_evidence.py', 'node_runtime_evidence.cjs'):
                runner_path.with_name(helper).write_bytes(RUNNER.with_name(helper).read_bytes())

            # Change observable aggregate behavior without depending on the
            # parser's internal implementation or changing the source length.
            trailer = (b"\n_source_binding_fault = False\n"
                       b"if _source_binding_fault:\n"
                       b"    def summarize(plan, records):\n"
                       b"        return 'PASS'\n")
            healthy = RUNNER.read_bytes() + trailer
            faulty = healthy[:-len(trailer)] + trailer.replace(b"= False", b"= True ")
            self.assertEqual(len(healthy), len(faulty))
            runner_path.write_bytes(healthy)
            command = [sys.executable, "-B", str(evaluator), "-v", control]
            environment = dict(os.environ, PYTHONDONTWRITEBYTECODE="1")

            def evaluate():
                return subprocess.run(command, cwd=root, env=environment,
                                      capture_output=True, text=True, timeout=30)

            baseline = evaluate()
            self.assertEqual(baseline.returncode, 0, baseline.stdout + baseline.stderr)
            self.assertIn("Ran 1 test", baseline.stderr)
            py_compile.compile(str(runner_path), doraise=True,
                               invalidation_mode=py_compile.PycInvalidationMode.TIMESTAMP)
            cached_path = Path(importlib.util.cache_from_source(str(runner_path)))
            self.assertTrue(cached_path.is_file())
            original_stat = runner_path.stat()
            runner_path.write_bytes(faulty)
            os.utime(runner_path, ns=(original_stat.st_atime_ns, original_stat.st_mtime_ns))

            cached = evaluate()
            cached_path.unlink()
            uncached = evaluate()
            observations = ("with timestamp-valid cache:\n" + cached.stdout + cached.stderr
                            + "\nwithout cache:\n" + uncached.stdout + uncached.stderr)
            # The current source must make the real evaluator control fail,
            # whether the prior healthy bytecode happens to exist or not.
            failure = "FAIL: " + control.rsplit(".", 1)[1]
            self.assertEqual(uncached.returncode, 1, observations)
            self.assertIn(failure, uncached.stderr, observations)
            self.assertNotIn("ERROR:", uncached.stderr, observations)
            self.assertEqual(cached.returncode, 1, observations)
            self.assertIn(failure, cached.stderr, observations)
            self.assertNotIn("ERROR:", cached.stderr, observations)

    def test_native_evaluator_uses_current_source_despite_timestamp_valid_bytecode(self):
        self.check_evaluator_ignores_stale_bytecode(
            "test_native_regression_runner.py",
            "RunnerLifecycleTests.test_zero_exit_does_not_erase_observed_assertion_failure")

    def test_ledger_evaluator_uses_current_source_despite_timestamp_valid_bytecode(self):
        self.check_evaluator_ignores_stale_bytecode(
            "test_regression_ledger.py",
            "LedgerTests.test_exact_declared_failure_is_never_plain_pass")

    def test_scoped_inventory_accepts_escaped_direct_wrapper_identifiers(self):
        """Rejecting an identifier's raw spelling must fail this real CLI control."""
        for label, test_name, later_name in (("plain", "test", "later"),
                                             ("escaped", r"t\u0065st", r"lat\u0065r")):
            with self.subTest(spelling=label), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                runner_path = root / "tools/cp9/run_native_regressions.py"
                runner_path.parent.mkdir(parents=True)
                (root / "tests").mkdir()
                shutil.copyfile(RUNNER, runner_path)
                shutil.copyfile(ROW_HELPER, runner_path.with_name("row_inventory.cjs"))
                for helper in ('runtime_evidence.py', 'python_runtime_evidence.py', 'node_runtime_evidence.cjs'):
                    runner_path.with_name(helper).write_bytes(RUNNER.with_name(helper).read_bytes())
                (root / "tests/probe.cjs").write_text(
                    "const test = require('node:test');\nconst later = () => {};\n"
                    + test_name + "('R40-D3 visible', () => {});\n"
                    + later_name + "('R40-D1 deferred', () => {});\n", encoding="utf-8")
                omitted = [{"row": "R40-D1", "reason": "controlled scope boundary",
                            "owner": "R0040", "phase": "3"}]
                manifest = {
                    "schema": "salah-regression-population/1",
                    "commands": [{"name": "probe", "protocol": "auto",
                                  "argv": ["node", "--test-reporter=tap", "tests/probe.cjs"],
                                  "inputs": ["tests/probe.cjs", "tools/cp9/row_inventory.cjs"],
                                  "covers": ["tests/probe.cjs"], "rowInventory": "tests/probe.cjs",
                                  "outOfPopulationCases": omitted}],
                    "modules": [], "exclusions": [], "nativeTestGlob": []}
                (root / "tests/regression-population.json").write_text(
                    json.dumps(manifest), encoding="utf-8")
                output = root / "receipt"
                child = subprocess.run(
                    [sys.executable, "-B", str(runner_path), "--root", str(root),
                     "--output", str(output), "--select", "probe"],
                    capture_output=True, text=True, timeout=30)
                receipt = json.loads((output / "results.json").read_text(encoding="utf-8"))
                detail = child.stdout + child.stderr + json.dumps(receipt, indent=2)
                self.assertEqual(len(receipt["commands"]), 1, detail)
                row = receipt["commands"][0]
                self.assertEqual(row["exitCode"], 0, detail)
                self.assertEqual(row["counts"]["tests"], 1, detail)
                self.assertEqual(row["counts"]["pass"], 1, detail)
                self.assertEqual(receipt["setupErrors"], [], detail)
                self.assertTrue(receipt["sourceUnchanged"], detail)
                self.assertEqual(receipt["verdict"], "PASS", detail)
                self.assertEqual(child.returncode, 0, detail)
                self.assertEqual(row["outOfPopulationCases"], omitted, detail)
                self.assertEqual(row["outOfPopulationCount"], 1, detail)


if __name__ == "__main__":
    unittest.main()
