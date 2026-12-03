"""Actual evaluator controls; lifecycle execution and clocks are isolated doubles.

The CLI controls use temporary Node fixtures and a registered source-guard command.
These tests do not qualify native rendering, providers or the inherited population.
"""
import contextlib
import importlib.util
import io
import json
import os
import shutil
import uuid
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch


RUNNER_PATH = Path(__file__).resolve().parents[1] / "tools/cp9/run_native_regressions.py"
spec = importlib.util.spec_from_file_location("native_regression_runner", RUNNER_PATH)
runner = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = runner
# Execute the captured source even when a timestamp-valid older .pyc exists.
runner_source = RUNNER_PATH.read_bytes()
exec(compile(runner_source, str(RUNNER_PATH), "exec"), runner.__dict__)

JSON_PASS = json.dumps({"results": [{"name": "actual case", "status": "PASS"}]})
TAP_PASS = """TAP version 13
ok 1 - actual case
1..1
# tests 1
# suites 0
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 1
"""


class RunnerLifecycleTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / "tests").mkdir()
        (self.root / "tests/probe.test.cjs").write_text("// controlled child boundary\n")
        (self.root / "index.html").write_text("<!-- isolated fixture -->\n")
        (self.root / "config.js").write_text("// isolated fixture\n")
        self.counter = 0

    def run_fixture(self, output=JSON_PASS, code=0, *, named=(), fault=None,
                    historical=None, history_inputs=None, history_available=False,
                    classification_fault=False, source_changed=False, population=None,
                    temp_effect=None, receipt_parent=None):
        self.counter += 1
        self.timeouts = []
        if population is not None:
            manifest = {"schema": runner.POPULATION_SCHEMA, "commands": [], "modules": [], "exclusions": [],
                        "nativeTestGlob": ["tests/probe.test.cjs"], **population}
            (self.root / runner.POPULATION_FILE).write_text(json.dumps(manifest))
        out = (receipt_parent or self.root) / ("run-" + str(self.counter))
        for name in named:
            (self.root / "tests" / name).write_text("// controlled child boundary\n")
        calls = []

        def child(command, **kwargs):
            calls.append(command)
            if temp_effect is not None:
                temp_effect(kwargs["env"])
            self.timeouts.append(kwargs["timeout"])
            kwargs["stdout"].write(output)
            kwargs["stdout"].flush()
            # This suite isolates the process/clock boundary. Supply the typed
            # half of that same controlled boundary; real producer coverage is
            # in test_r0028_node_runtime, with no runtime-channel doubles.
            if fault != "launch":
                env = kwargs["env"]
                identity = str(uuid.uuid4())
                base = {"schema": "salah-runtime-events/1", "runtime": "node",
                        "token": env["SALAH_EVIDENCE_TOKEN"], "stream": identity,
                        "pid": 12345, "ppid": os.getpid(), "threadId": 0}
                events = [dict(base, seq=0, event="start", data={"parentStream": None, "argv": command})]
                if fault is None:
                    events.append(dict(base, seq=1, event="exit", data={"code": code}))
                Path(env["SALAH_EVIDENCE_DIR"], identity + ".jsonl").write_text(
                    "".join(json.dumps(event) + "\n" for event in events))
            if fault == "timeout":
                raise subprocess.TimeoutExpired(command, kwargs["timeout"])
            if fault == "launch":
                raise FileNotFoundError("controlled missing node")
            if fault == "cancel":
                raise KeyboardInterrupt()
            return subprocess.CompletedProcess(command, code)

        with contextlib.ExitStack() as stack:
            stack.enter_context(patch.object(runner, "NAMED", list(named)))
            stack.enter_context(patch.object(runner, "INSTRUMENT", None, create=True))
            stack.enter_context(patch.object(runner, "HISTORICAL", historical or {}))
            stack.enter_context(patch.object(runner, "HISTORY_INPUTS", history_inputs or {}, create=True))
            stack.enter_context(patch.object(runner, "history_input", create=True,
                side_effect=lambda root, locator: {"locator": locator, "available": history_available,
                                                  "reason": None if history_available else "object unavailable"}))
            initial_source = {"head": "a" * 40, "tree": "b" * 40, "workingChanges": []}
            stack.enter_context(patch.object(runner, "source_identity", create=True,
                side_effect=[initial_source, dict(initial_source, workingChanges=[{"path": "changed"}])
                             if source_changed else initial_source]))
            stack.enter_context(patch.object(runner, "host_identity", create=True,
                return_value={"python": sys.version, "node": "controlled child"}))
            stack.enter_context(patch.object(runner.runtime_evidence, "run_process", side_effect=child))
            stack.enter_context(patch.object(runner.time, "monotonic", side_effect=range(100, 200)))
            if classification_fault:
                stack.enter_context(patch.object(runner, "classify_output", side_effect=KeyboardInterrupt))
            stack.enter_context(contextlib.redirect_stdout(io.StringIO()))
            if receipt_parent is None:
                stack.enter_context(patch.dict(os.environ, SALAH_REGRESSION_TEMP_ROOT='',
                                               SALAH_REGRESSION_TEMP_TOKEN=''))
            result = runner.run(self.root, out)
        self.assertEqual(json.loads((out / "results.json").read_text()), result)
        return result, out, calls

    def test_full_run_removes_only_allocated_empty_scratch(self):
        result, out, _ = self.run_fixture()
        self.assertEqual(result['status'], 'PASS')
        self.assertEqual(result['temporaryEvidence']['status'], 'cleaned')
        self.assertFalse((out / 'tmp').exists())
        self.assertTrue((out / 'temp-ownership/owner.json').is_file())

    def test_full_run_preserves_unregistered_regular_files(self):
        def leave_unregistered(environment):
            Path(environment['TMP'], 'owner-data.txt').write_bytes(b'keep original content')

        result, out, _ = self.run_fixture(temp_effect=leave_unregistered)
        self.assertEqual(result['status'], 'INCOMPLETE')
        self.assertEqual(result['temporaryEvidence']['status'], 'refused')
        residual = Path(result['commands'][0]['temporaryDirectory'], 'owner-data.txt')
        self.assertEqual(residual.read_bytes(), b'keep original content')
        self.assertIn(str(residual.relative_to(out / 'tmp')), result['temporaryEvidence']['residuals'])

    def test_full_run_preserves_file_arriving_at_rmdir(self):
        runtime = runner.runtime_evidence
        remove_empty = runtime._remove_empty_directory
        arriving = []

        def leave_concurrent(path, identity):
            if path.name.startswith('c-') and not arriving:
                arrival = path / 'late.txt'
                arrival.write_bytes(b'late writer')
                arriving.append(arrival)
            return remove_empty(path, identity)

        with patch.object(runtime, '_remove_empty_directory', leave_concurrent):
            result, out, _ = self.run_fixture()
        self.assertEqual(result['status'], 'INCOMPLETE')
        self.assertEqual(arriving[0].read_bytes(), b'late writer')
        self.assertIn(str(arriving[0].relative_to(out / 'tmp')), result['temporaryEvidence']['residuals'])

    def test_full_run_refuses_wrong_token_and_preserves_workspace(self):
        def replace_token(environment):
            root = Path(environment['SALAH_REGRESSION_TEMP_ROOT'])
            marker = root.parent / 'temp-ownership/owner.json'
            if not marker.exists():
                marker = root / '.owner.json'
            data = json.loads(marker.read_text())
            data['token'] = '0' * 32
            marker.write_text(json.dumps(data))

        result, _, _ = self.run_fixture(temp_effect=replace_token)
        self.assertEqual(result['status'], 'INCOMPLETE')
        self.assertEqual(result['temporaryEvidence']['status'], 'refused')
        self.assertIn('owner', result['temporaryEvidence']['reason'])
        self.assertTrue(Path(result['commands'][0]['temporaryDirectory']).is_dir())

    def test_full_run_preserves_replacement_of_allocated_directory(self):
        def replace_workspace(environment):
            old = Path(environment['TMP'])
            old.rename(old.with_name('displaced'))
            old.mkdir()
            (old / 'foreign.txt').write_bytes(b'keep the replacement')

        result, out, _ = self.run_fixture(temp_effect=replace_workspace)
        self.assertEqual(result['status'], 'INCOMPLETE')
        self.assertEqual(result['temporaryEvidence']['status'], 'refused')
        folder = Path(result['commands'][0]['temporaryDirectory'])
        self.assertEqual((folder / 'foreign.txt').read_bytes(), b'keep the replacement')
        self.assertTrue((folder.parent / 'displaced').is_dir())

    def test_full_run_refuses_to_traverse_reparse_or_symlink(self):
        target = self.root / 'foreign'
        target.mkdir()
        sentinel = target / 'owner.txt'
        sentinel.write_bytes(b'foreign target')

        def replace_with_link(environment):
            old = Path(environment['TMP'])
            old.rename(old.with_name('displaced'))
            if os.name == 'nt':
                child = subprocess.run(['cmd.exe', '/d', '/c', 'mklink', '/J', str(old), str(target)],
                                       capture_output=True)
                self.assertEqual(child.returncode, 0, child.stdout + child.stderr)
            else:
                old.symlink_to(target, target_is_directory=True)

        result, _, _ = self.run_fixture(temp_effect=replace_with_link)
        self.assertEqual(result['status'], 'INCOMPLETE')
        self.assertEqual(result['temporaryEvidence']['status'], 'refused')
        self.assertEqual(sentinel.read_bytes(), b'foreign target')
        self.assertTrue(os.path.lexists(result['commands'][0]['temporaryDirectory']))

    def test_full_nested_run_leaves_ancestor_temp_to_its_owner(self):
        owner = self.root / "ancestor-receipt"
        anchor, token = runner.runtime_evidence.temporary_root(owner, {})
        env = {"SALAH_REGRESSION_TEMP_ROOT": str(anchor), "SALAH_REGRESSION_TEMP_TOKEN": token}
        with patch.dict(os.environ, env):
            result, out, _ = self.run_fixture(receipt_parent=anchor)
        self.assertEqual(result["status"], "PASS")
        self.assertNotIn("temporaryEvidence", result)
        self.assertTrue((anchor / ".owner.json").exists())
        self.assertTrue(Path(result["commands"][0]["temporaryDirectory"]).is_dir())
        self.assertFalse((out / "temp-evidence.zip").exists())

    def test_leading_json_one_second(self):
        result, _, _ = self.run_fixture()
        self.assertEqual(result["commands"][0]["seconds"], 1)
        self.assertEqual(result["status"], "PASS")

    def test_prefixed_json_one_second(self):
        result, _, _ = self.run_fixture("before\n" + JSON_PASS)
        self.assertEqual(result["commands"][0]["seconds"], 1)
        self.assertEqual(result["commands"][0]["counts"]["passCases"], 1)

    def test_actual_diagnostic_json_lines_precede_the_complete_count_summary(self):
        diagnostics = [
            {"realElapsedMs": 41.3, "instrument": "Node event-loop/deferred-body; browser stream NOT_RUN"},
            {"consumer": "fd2972ba64225fe9d6848e92497e6d0ed20ea624", "storedSource": "manual",
             "storedOrigin": "browser-geolocation", "title": "Manual location", "bytesUnchanged": True, "native": "NOT_RUN"},
        ]
        for diagnostic in diagnostics:
            with self.subTest(diagnostic=diagnostic):
                result, _, _ = self.run_fixture("PASS actual case\n" + json.dumps(diagnostic) + "\n" + json.dumps({"cases": 1, "passed": 1, "failed": 0}))
                self.assertEqual(result["status"], "PASS")
                self.assertEqual(result["commands"][0]["seconds"], 1)

    def test_earlier_failed_or_broken_envelope_is_not_diagnostic_prefix(self):
        for earlier in ('{"results":[{"name":"earlier","status":"FAIL"}]}', '{"broken":'):
            result, _, _ = self.run_fixture("before\n" + earlier + "\n" + JSON_PASS)
            self.assertNotEqual(result["status"], "PASS")

    def test_tap_positive_preserves_duration_and_counts(self):
        result, _, _ = self.run_fixture(TAP_PASS)
        row = result["commands"][0]
        self.assertEqual(row["seconds"], 1)
        self.assertEqual(row["counts"], {"tests": 1, "pass": 1, "fail": 0,
                                       "cancelled": 0, "skipped": 0, "todo": 0})
        self.assertEqual(result["status"], "PASS")

    def test_nonzero_exit_cannot_be_overridden_by_success_output(self):
        for output in (JSON_PASS, "PASS actual case\n" + json.dumps({"pass": 1, "fail": 0}), TAP_PASS):
            with self.subTest(output=output):
                result, _, _ = self.run_fixture(output, 7)
                self.assertNotEqual(result["status"], "PASS")
                self.assertEqual(result["commands"][0]["exitCode"], 7)

    def test_zero_exit_does_not_erase_observed_assertion_failure(self):
        result, _, _ = self.run_fixture(json.dumps({"results": [{"name": "case", "status": "FAIL"}]}))
        self.assertEqual(result["status"], "FAIL")

    def test_outer_incomplete_status_cannot_hide_observed_assertion_failure(self):
        result, _, _ = self.run_fixture(json.dumps({"status": "INCOMPLETE", "results": [{"name": "case", "status": "FAIL"}]}))
        self.assertEqual(result["status"], "FAIL")

    def test_truncated_outer_object_cannot_admit_nested_success_object(self):
        result, _, _ = self.run_fixture('{"truncated":\n  ' + JSON_PASS)
        self.assertEqual(result["status"], "INCOMPLETE")

    def test_prefixed_indented_truncated_envelope_cannot_admit_nested_success(self):
        result, _, _ = self.run_fixture('before\n  {"truncated":\n' + JSON_PASS)
        self.assertEqual(result["status"], "INCOMPLETE")

    def test_named_results_and_supplied_counts_must_agree(self):
        for summary in ({"passed": 0, "failed": 1}, {"pass": 0, "fail": 1}, {"cases": 2}, {"passed": True}):
            with self.subTest(summary=summary):
                output = json.dumps(dict(summary, results=[{"name": "actual case", "status": "PASS"}]))
                result, _, _ = self.run_fixture(output)
                self.assertEqual(result["status"], "INCOMPLETE")
        result, _, _ = self.run_fixture(json.dumps({"passed": 1, "failed": 0, "cases": 1, "results": [{"name": "actual case", "status": "PASS"}]}))
        self.assertEqual(result["status"], "PASS")

    def test_conflicting_case_states_are_not_success(self):
        result, _, _ = self.run_fixture(json.dumps({"results": [{"name": "case", "status": "PASS", "result": "FAIL"}]}))
        self.assertNotEqual(result["status"], "PASS")

    def test_tap_failure_cannot_be_erased_by_success_totals(self):
        result, _, _ = self.run_fixture(TAP_PASS.replace("ok 1 - actual case", "not ok 1 - actual case"))
        self.assertNotEqual(result["status"], "PASS")

    def test_duplicate_json_properties_do_not_hide_failed_population(self):
        result, _, _ = self.run_fixture('{"results":[{"name":"case","status":"FAIL"}],"results":[{"name":"case","status":"PASS"}]}')
        self.assertEqual(result["status"], "INCOMPLETE")

    def test_conflicting_summary_aliases_cannot_pass(self):
        result, _, _ = self.run_fixture('PASS actual case\n{"pass":1,"passed":0,"fail":0,"failed":1}')
        self.assertEqual(result["status"], "INCOMPLETE")

    def test_empty_tap_plan_cannot_claim_positive_totals(self):
        result, _, _ = self.run_fixture(TAP_PASS.replace("ok 1 - actual case\n", "").replace("1..1", "1..0"))
        self.assertEqual(result["status"], "INCOMPLETE")

    def test_tap_directives_must_match_excluded_counts(self):
        for directive in ("SKIP", "TODO"):
            with self.subTest(directive=directive):
                result, _, _ = self.run_fixture(TAP_PASS.replace("ok 1 - actual case", "ok 1 - actual case # " + directive))
                self.assertEqual(result["status"], "INCOMPLETE")

    def test_nested_node_tap_keeps_leaf_and_suite_population_distinct(self):
        nested = TAP_PASS.replace("ok 1 - actual case\n", "    ok 1 - actual case\n      ---\n      type: 'test'\n      ...\n    1..1\nok 1 - suite\n  ---\n  type: 'suite'\n  ...\n").replace("# suites 0", "# suites 1")
        result, _, _ = self.run_fixture(nested)
        self.assertEqual(result["status"], "PASS")

    def test_classification_cancellation_terminalizes_observed_exit_and_remainder(self):
        try:
            result, out, calls = self.run_fixture(named=("later.cjs",), classification_fault=True)
        except KeyboardInterrupt:
            self.fail("classification interruption abandoned the selected population")
        self.assertEqual(result["status"], "INCOMPLETE")
        self.assertEqual(len(result["commands"]), 2)
        row = result["commands"][0]
        self.assertEqual(row["execution"], {"state": "exited", "returnCode": 0})
        self.assertEqual(row["seconds"], 1)
        self.assertIn(JSON_PASS, (out / row["log"]).read_text())
        self.assertEqual(row["status"], "INCOMPLETE")
        self.assertEqual(result["commands"][1]["execution"]["state"], "not-started")
        self.assertEqual(len(calls), 1)

    def test_source_drift_invalidates_evidence_without_erasing_observed_failure(self):
        result, _, _ = self.run_fixture(code=7, source_changed=True)
        self.assertEqual(result["status"], "FAIL")
        self.assertFalse(result["sourceUnchanged"])
        self.assertIn("identityError", result)

    def test_mixed_pass_and_todo_keeps_unexecuted_obligation_incomplete(self):
        output = TAP_PASS.replace("1..1", "ok 2 - uncovered observation # TODO\n1..2").replace("# tests 1", "# tests 2").replace("# todo 0", "# todo 1")
        result, _, _ = self.run_fixture(output)
        row = result["commands"][0]
        self.assertEqual(row["counts"]["pass"], 1)
        self.assertEqual(row["status"], "INCOMPLETE")
        self.assertEqual(row["caseExclusions"][0]["name"], "uncovered observation")
        self.assertTrue(row["caseExclusions"][0]["residual"])

    def test_setup_exception_stack_is_incomplete_at_actual_import_boundary(self):
        result, _, _ = self.run_fixture('source excerpt\nSetupError: SETUP_INCOMPLETE: native block absent\n    at extract (fixture.cjs:3:1)\n', code=1)
        self.assertEqual(result["status"], "INCOMPLETE")
        self.assertEqual(result["commands"][0]["setup"]["status"], "INCOMPLETE")

    def test_setup_and_behavior_failure_keep_both_dispositions(self):
        output = json.dumps({"results": [{"name": "setup", "status": "FAIL", "error": "SETUP_INCOMPLETE: missing native owner"},
                                         {"name": "actual assertion", "status": "FAIL", "error": "guard missing"}]})
        result, _, _ = self.run_fixture(output, code=1)
        self.assertEqual(result["status"], "FAIL")
        self.assertEqual(result["commands"][0]["setup"]["status"], "INCOMPLETE")

    def test_tap_setup_exception_is_distinct_from_product_assertion_failure(self):
        output = TAP_PASS.replace("ok 1 - actual case", "not ok 1 - actual case\n  ---\n  type: 'test'\n  error: 'SETUP_INCOMPLETE: Unreviewed widget script anchors'\n  code: 'SETUP_INCOMPLETE'\n  name: 'SetupError'\n  ...").replace("# pass 1", "# pass 0").replace("# fail 0", "# fail 1")
        result, _, _ = self.run_fixture(output, code=1)
        self.assertEqual(result["status"], "INCOMPLETE")
        self.assertEqual(result["commands"][0]["setup"]["status"], "INCOMPLETE")
        self.assertEqual(result["commands"][0]["counts"]["fail"], 1, "raw Node accounting retained")
        mixed = output.replace("1..1", "not ok 2 - actual product failure\n1..2").replace("# tests 1", "# tests 2").replace("# fail 1", "# fail 2")
        result, _, _ = self.run_fixture(mixed, code=1)
        self.assertEqual(result["status"], "FAIL")
        self.assertEqual(result["commands"][0]["setup"]["status"], "INCOMPLETE")

    def test_empty_unknown_malformed_and_truncated_output_is_incomplete(self):
        for output in ("", "hello\n", "{", '{"results":[', "[]", "null", "{}",
                       '{"status":"PASS"}', '{"results":[]}', '{"results":[4]}',
                       '{"results":[{"name":"case","status":"unexpected"}]}',
                       "PASS actual case\n", "# tests 1\n# pass 1\n", TAP_PASS.replace("# todo 0\n", "")):
            with self.subTest(output=output):
                result, _, _ = self.run_fixture(output)
                row = result["commands"][0]
                self.assertEqual(result["status"], "INCOMPLETE")
                self.assertEqual(row["output"]["status"], "INCOMPLETE")
                self.assertFalse(row["output"]["executionProven"])

    def test_json_rejects_duplicate_cases_and_inconsistent_terminal_denominator(self):
        for report in ({"results": [{"name": "case", "status": "PASS"}] * 2},
                       {"terminal": False, "declared": 2, "executed": 1, "missing": 1, "pass": 1, "fail": 0},
                       {"terminal": True, "declared": 2, "executed": 1, "missing": 0, "pass": 1, "fail": 0}):
            with self.subTest(report=report):
                result, _, _ = self.run_fixture(json.dumps(report))
                self.assertEqual(result["status"], "INCOMPLETE")

    def test_complete_line_summary_is_admitted_but_mismatched_counts_are_not(self):
        result, _, _ = self.run_fixture('PASS actual case\n{"pass":1,"fail":0}')
        self.assertEqual(result["status"], "PASS")
        result, _, _ = self.run_fixture('PASS actual case\n{"pass":2,"fail":0}')
        self.assertEqual(result["status"], "INCOMPLETE")

    def test_timeout_retains_partial_log_elapsed_and_missing_completion(self):
        result, out, calls = self.run_fixture("PASS partial case\n", fault="timeout", named=("later.cjs",))
        row = result["commands"][0]
        self.assertEqual(row["seconds"], 1)
        self.assertEqual(row["exitCode"], 124)
        self.assertEqual(row["execution"]["state"], "timed-out")
        self.assertEqual(row["status"], "INCOMPLETE")
        self.assertIsNone(row["execution"]["returnCode"])
        self.assertIn("PASS partial case", (out / row["log"]).read_text())
        self.assertEqual(len(calls), 1, "no later launch after uncertain infrastructure completion")
        self.assertEqual(result["commands"][1]["status"], "INCOMPLETE")
        self.assertEqual(result["commands"][1]["execution"]["state"], "not-started")

    def test_glob_declared_bound_is_applied_and_recorded_in_the_receipt(self):
        result, out, _ = self.run_fixture(population={"nativeTestGlobTimeoutSeconds": 600})
        self.assertEqual(self.timeouts, [600])
        self.assertEqual(result["commands"][0]["name"], "native-test-glob")
        self.assertEqual(result["commands"][0]["boundSeconds"], 600)
        self.assertEqual(json.loads((out / "results.json").read_text())["commands"][0]["boundSeconds"], 600)

    def test_glob_exceeding_its_declared_bound_is_incomplete_and_stops_later_launches(self):
        result, _, calls = self.run_fixture("PASS partial case\n", fault="timeout", named=("later.cjs",),
                                            population={"nativeTestGlobTimeoutSeconds": 600})
        row = result["commands"][0]
        self.assertEqual(row["execution"]["state"], "timed-out")
        self.assertEqual(row["status"], "INCOMPLETE")
        self.assertIn("child exceeded 600 second bound", row["reason"])
        self.assertEqual(len(calls), 1)
        self.assertEqual(result["commands"][1]["execution"]["state"], "not-started")
        self.assertEqual(result["status"], "INCOMPLETE")

    def test_other_commands_keep_the_default_bound_and_glob_without_declaration_inherits_it(self):
        self.run_fixture(named=("later.cjs",), population={"nativeTestGlobTimeoutSeconds": 600})
        self.assertEqual(self.timeouts, [600, 180])
        result, _, _ = self.run_fixture(named=("later.cjs",), population={})
        self.assertEqual(self.timeouts, [180, 180])
        self.assertEqual([row["boundSeconds"] for row in result["commands"]], [180, 180])

    def test_invalid_declared_glob_bound_is_a_setup_error_not_a_pass(self):
        for bad in (0, -5, "600", None, True):
            with self.subTest(bad=bad):
                result, _, _ = self.run_fixture(population={"nativeTestGlobTimeoutSeconds": bad})
                self.assertEqual(result["status"], "INCOMPLETE")
                self.assertTrue(any("nativeTestGlobTimeoutSeconds" in e for e in result["setupErrors"]))

    def test_launch_failure_has_one_terminal_record_and_cause(self):
        result, out, calls = self.run_fixture("", fault="launch", named=("later.cjs",))
        row = result["commands"][0]
        self.assertEqual(row["execution"]["state"], "launch-failed")
        self.assertIn("controlled missing node", row["reason"])
        self.assertIn("controlled missing node", (out / row["log"]).read_text())
        self.assertEqual(row["seconds"], 1)
        self.assertEqual(row["status"], "INCOMPLETE")
        self.assertEqual(len(calls), 1)
        self.assertEqual(len(result["commands"]), 2)

    def test_cancellation_preserves_denominator(self):
        try:
            result, _, calls = self.run_fixture("", fault="cancel", named=("later.cjs",))
        except KeyboardInterrupt:
            self.fail("runner abandoned its selected population on cancellation")
        self.assertEqual(result["status"], "INCOMPLETE")
        self.assertEqual(len(result["commands"]), 2)
        self.assertEqual(result["commands"][0]["execution"]["state"], "cancelled")
        self.assertEqual(len(calls), 1)

    def test_every_selected_command_has_exactly_one_terminal(self):
        result, _, calls = self.run_fixture(named=("alpha.cjs", "beta.cjs"))
        expected = ["native-test-glob", "alpha", "beta"]
        self.assertEqual([row["name"] for row in result["plannedCommands"]], expected)
        self.assertEqual([row["name"] for row in result["commands"]], expected)
        self.assertEqual(len(calls), len(expected))
        for row in result["commands"]:
            self.assertEqual(row["lifecycle"].count("terminal"), 1)
            self.assertEqual(row["lifecycle"][-1], "terminal")

    def test_missing_required_file_prevents_child_launch(self):
        (self.root / "config.js").unlink()
        result, _, calls = self.run_fixture(named=("alpha.cjs",))
        self.assertEqual(len(calls), 1)
        self.assertEqual(result["commands"][1]["status"], "INCOMPLETE")
        self.assertEqual(result["commands"][1]["execution"]["state"], "not-started")

    def test_empty_glob_never_becomes_implicit_node_discovery(self):
        (self.root / "tests/probe.test.cjs").unlink()
        result, _, calls = self.run_fixture()
        self.assertEqual(calls, [])
        self.assertEqual(result["status"], "INCOMPLETE")
        self.assertEqual(len(result["commands"]), 1)

    def test_terminal_assertion_failure_allows_independent_later_command(self):
        result, _, calls = self.run_fixture(code=7, named=("alpha.cjs",))
        self.assertEqual(len(calls), 2)
        self.assertEqual(result["status"], "FAIL")
        self.assertTrue(all(row["execution"]["state"] == "exited" for row in result["commands"]))

    def test_missing_history_is_incomplete_without_current_substitution(self):
        locator = "d" * 40 + ":index.html"
        result, _, calls = self.run_fixture(named=("alpha.cjs",), history_inputs={"alpha": (locator,)})
        row = result["commands"][1]
        self.assertEqual(row["status"], "INCOMPLETE")
        self.assertEqual(row["execution"]["state"], "not-started")
        self.assertEqual(row["setup"]["history"][0]["locator"], locator)
        self.assertFalse(row["setup"]["history"][0]["available"])
        self.assertEqual(len(calls), 1)

    def test_available_exact_history_allows_actual_child(self):
        result, _, calls = self.run_fixture(named=("alpha.cjs",), history_inputs={"alpha": ("d" * 40 + ":index.html",)}, history_available=True)
        self.assertEqual(result["status"], "PASS")
        self.assertEqual(len(calls), 2)

    def test_excluded_command_stays_in_disposition_denominator(self):
        result, _, calls = self.run_fixture(named=("alpha.cjs",), historical={"alpha.cjs": {
            "reason": "removed fixture producer", "replacement": "tests/replacement.test.cjs#current consumer"}})
        self.assertEqual(len(result["commands"]), 2)
        row = result["commands"][1]
        self.assertEqual(row["status"], "HISTORICAL_EXCLUDED")
        self.assertEqual(row["counts"], {})
        self.assertIn("removed fixture producer", row["reason"])
        self.assertEqual(len(calls), 1)

    def test_setup_marker_cannot_be_a_product_assertion_pass(self):
        result, _, _ = self.run_fixture('SETUP_INCOMPLETE: missing intended native owner\n', code=2)
        self.assertEqual(result["status"], "INCOMPLETE")
        self.assertEqual(result["commands"][0]["setup"]["status"], "INCOMPLETE")

    def test_todo_is_visible_and_not_added_to_pass_count(self):
        output = TAP_PASS.replace("ok 1 - actual case", "ok 1 - actual case # TODO retained placeholder").replace("# pass 1", "# pass 0").replace("# todo 0", "# todo 1")
        result, _, _ = self.run_fixture(output)
        row = result["commands"][0]
        self.assertEqual(row["counts"]["todo"], 1)
        self.assertEqual(row["counts"]["pass"], 0)
        self.assertTrue(row["explicitExclusions"])
        self.assertNotEqual(row["status"], "PASS")


class RunnerCliTests(unittest.TestCase):
    def test_contract_inputs_bind_the_date_guard_without_requiring_it_in_synthetic_manifests(self):
        root = RUNNER_PATH.parents[2]
        manifest, errors = runner.load_population(root)
        self.assertEqual(errors, [])
        date = next(item for item in manifest['commands'] if item['name'] == 'r0009-date-mutations')
        plan = runner.build_plan(root, selected=['native-runner-contract'], manifest=manifest)
        self.assertIn(runner.POPULATION_FILE, plan[0][2])
        self.assertTrue(set(date['inputs']).issubset(plan[0][2]))
        without_date = dict(manifest, commands=[item for item in manifest['commands']
                                               if item['name'] != 'r0009-date-mutations'])
        plan = runner.build_plan(root, selected=['native-runner-contract'], manifest=without_date)
        self.assertEqual(plan[0][2], ('tests/test_native_regression_runner.py',
                                     'tools/cp9/run_native_regressions.py',
                                     runner.SCIENTIFIC_INVENTORY_INPUT,
                                     'tools/cp9/mutation_child_evidence.py',
                                     'tools/cp9/assertion_evidence.py'))

    def test_registered_date_mutations_use_the_contained_compact_temporary_directory(self):
        retained = os.environ.get('R0028_RUNNER_EVIDENCE_OUTPUT')
        if retained:
            directory = Path(retained).resolve() / self.id().split('.')[-1]
            directory.mkdir(parents=True, exist_ok=False)
        else:
            temporary = tempfile.TemporaryDirectory(prefix='r28-date-')
            self.addCleanup(temporary.cleanup)
            directory = Path(temporary.name)
        root = RUNNER_PATH.parents[2]
        ownership = runner.runtime_evidence.prepare_temporary_retirement(directory / 'owner', {})
        expected_root, token, *_ = ownership
        out = expected_root.parent / 'e/receipt with spaces'
        environment = dict(os.environ, SALAH_REGRESSION_TEMP_ROOT=str(expected_root),
                           SALAH_REGRESSION_TEMP_TOKEN=token)
        child = subprocess.run(
            [sys.executable, '-B', str(RUNNER_PATH), '--root', str(root), '--output', str(out),
             '--select', 'r0009-date-mutations'], cwd=root, env=environment, capture_output=True, timeout=240)
        (directory / 'runner.stdout.log').write_bytes(child.stdout)
        (directory / 'runner.stderr.log').write_bytes(child.stderr)
        self.assertTrue((out / 'results.json').is_file(), child.stdout + child.stderr)
        receipt = json.loads((out / 'results.json').read_text(encoding='utf-8'))
        self.assertEqual(receipt['setupErrors'], [])
        self.assertEqual([row['name'] for row in receipt['commands']], ['r0009-date-mutations'])
        row = receipt['commands'][0]
        self.assertEqual(row['execution'], {'state': 'exited', 'returnCode': 0}, row['output'])
        self.assertEqual(row['status'], 'PASS', row['output'])
        self.assertTrue(row['output']['complete'])
        self.assertEqual(row['counts'], {'passCases': 10, 'failCases': 0})
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)
        self.assertTrue(receipt['sourceUnchanged'])
        temporary_path = Path(row['temporaryDirectory']).resolve()
        self.assertEqual(Path(row['temporaryRoot']).resolve(), expected_root.resolve())
        self.assertEqual(temporary_path.parent, expected_root.resolve())
        self.assertRegex(temporary_path.name, r'^c-[0-9a-f]{12}$')
        cleanup = runner.runtime_evidence.cleanup_temporary_root(ownership)
        self.assertEqual(cleanup['status'], 'cleaned', cleanup)
        self.assertFalse(expected_root.exists())
        payload = runner.terminal_json((out / row['log']).read_text(encoding='utf-8'))
        self.assertIsInstance(payload, dict)
        artifacts = Path(payload['directory']).resolve()
        self.assertEqual(artifacts.parent, (expected_root.parent / 'e').resolve())
        self.assertFalse(artifacts.is_relative_to(expected_root.resolve()))
        self.assertTrue(artifacts.is_dir())
        self.assertEqual([item['name'] for item in payload['results'][:2]],
                         ['r0009-date-selection.cjs unmodified positive',
                          'r0019-date-disclosure.cjs unmodified positive'])
        mutants = payload['results'][2:]
        self.assertEqual({item['name'] for item in mutants},
                         {'after-only-title', 'backwards-hold', 'second-calendar-instant',
                          'title-only-triggers', 'today-on-click', 'rebuild-focused-close',
                          'dialog-nowrap', 'dialog-unbounded'})
        for item in mutants:
            with self.subTest(mutant=item['name']):
                self.assertEqual(item['status'], 'PASS')
                self.assertEqual(item['guardExitCode'], 1)
                self.assertEqual(item['detectedBy']['status'], 'FAIL')
                specimen = Path(item['file']).resolve()
                self.assertEqual(specimen.parent, artifacts)
                self.assertEqual(runner.digest(specimen), item['sourceSha256'])
                companion = json.loads(specimen.with_suffix('.json').read_text(encoding='utf-8'))
                self.assertEqual(companion['exitCode'], 1)
                self.assertIn(item['detectedBy'], companion['result']['results'])
        self.assertEqual({item.name for item in artifacts.iterdir()},
                         {item['name'] + suffix for item in mutants for suffix in ('.html', '.json')})

    def test_debug_runtime_reports_paths_and_keys_without_environment_values(self):
        with tempfile.TemporaryDirectory(prefix='r28-debug-') as directory:
            root = Path(directory)
            (root / 'tests').mkdir()
            (root / 'index.html').write_text('isolated input')
            (root / 'config.js').write_text('isolated input')
            (root / 'tests/r0001-date-sinks.cjs').write_text(
                'console.log(' + json.dumps(JSON_PASS) + ');\n', encoding='utf-8')
            out = root / 'receipt with spaces'
            child = subprocess.run(
                [sys.executable, str(RUNNER_PATH), '--root', str(root), '--output', str(out),
                 '--select', 'r0001-date-sinks', '--debug-runtime'],
                env=dict(os.environ, R0028_SECRET_CONTROL='do-not-print-this-value'),
                capture_output=True, text=True, timeout=30)
            self.assertEqual(child.returncode, 0, child.stdout + child.stderr)
            records = [json.loads(line.removeprefix('[r0028-runtime] '))
                       for line in child.stderr.splitlines() if line.startswith('[r0028-runtime] ')]
            launch = next(item for item in records if item['phase'] == 'launch')
            self.assertEqual(launch['channelPath'], str(out / 'runtime/r0001-date-sinks/events'))
            self.assertIn('node_runtime_evidence.cjs', launch['preloadArgument'])
            self.assertIn('R0028_SECRET_CONTROL', launch['environmentKeys'])
            self.assertIn('SALAH_EVIDENCE_TOKEN', launch['environmentKeys'])
            self.assertNotIn('do-not-print-this-value', child.stdout + child.stderr)
            receipt = json.loads((out / 'results.json').read_text(encoding='utf-8'))
            self.assertEqual(receipt['verdict'], 'PASS')
            self.assertTrue(receipt['sourceUnchanged'])

    def test_actual_qualification_caller_preserves_runner_exit_and_receipt(self):
        cp9 = RUNNER_PATH.parent
        sys.path.insert(0, str(cp9))
        self.addCleanup(sys.path.remove, str(cp9))
        caller_spec = importlib.util.spec_from_file_location("r0017_qualification_consumer", cp9 / "qualify_candidate.py")
        caller = importlib.util.module_from_spec(caller_spec)
        caller_spec.loader.exec_module(caller)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory) / "source"
            root.mkdir()
            (root / "tests").mkdir()
            (root / "index.html").write_text("isolated source")
            (root / "config.js").write_text("isolated config")
            child = root / "tests/r0001-date-sinks.cjs"
            command = [sys.executable, str(RUNNER_PATH), "--root", str(root), "--select", "r0001-date-sinks"]
            for label, output, expected in (("healthy", JSON_PASS, 0), ("unproved", "hello", 1)):
                child.write_text("console.log(" + json.dumps(output) + ");\n")
                with patch.object(caller, "COMMANDS", {"native": command}), patch.object(caller, "runtime_identity", return_value={"treeSha256": "controlled-runtime"}), contextlib.redirect_stdout(io.StringIO()):
                    rows = caller.run(root, Path(directory) / label, ["native"])
                self.assertEqual(rows[0]["exitCode"], expected)
                self.assertTrue(rows[0]["runtimeUnchanged"])
                receipt = json.loads((Path(directory) / label / "native/results.json").read_text())
                self.assertEqual(receipt["status"], "PASS" if expected == 0 else "INCOMPLETE")

    def test_public_cli_matches_semantic_result_and_preserves_old_receipt(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "tests").mkdir()
            (root / "index.html").write_text("isolated input")
            (root / "config.js").write_text("isolated input")
            child = root / "tests/r0001-date-sinks.cjs"
            for label, text, status, exit_code in (("healthy", JSON_PASS, "PASS", 0), ("unproved", "hello", "INCOMPLETE", 1)):
                child.write_text("console.log(" + json.dumps(text) + ");\n")
                output = root / label
                cmd = [sys.executable, str(RUNNER_PATH), "--root", str(root), "--output", str(output), "--select", "r0001-date-sinks"]
                run = subprocess.run(cmd, capture_output=True, text=True, timeout=20)
                self.assertEqual(run.returncode, exit_code, run.stdout + run.stderr)
                report = json.loads((output / "results.json").read_text())
                self.assertEqual(report["status"], status)
                self.assertEqual(len(report["plannedCommands"]), 1)
                before = (output / "results.json").read_bytes()
                again = subprocess.run(cmd, capture_output=True, text=True, timeout=20)
                self.assertNotEqual(again.returncode, 0)
                self.assertEqual((output / "results.json").read_bytes(), before)


class RunnerMutationTests(unittest.TestCase):
    def test_actual_runner_mutants_fail_their_named_discriminators(self):
        source = RUNNER_PATH.read_text()
        tests = Path(__file__).read_text()
        mutations = [
            ("timing-origin-reuse",
             "        row['seconds'] = time.monotonic() - started_elapsed",
             "        started_elapsed = log.read_text(encoding='utf-8').find('\\n{')\n        row['seconds'] = time.monotonic() - started_elapsed",
             ("test_leading_json_one_second", "test_prefixed_json_one_second")),
            ("success-overrides-nonzero",
             "    status, reason, report = reconcile_outcomes(row, applicable)\n    row.update(status=status, reason=reason, ledger=report)",
             "    status, reason, report = reconcile_outcomes(row, applicable)\n    row.update(status=output['status'], reason=reason, ledger=report)",
             ("test_nonzero_exit_cannot_be_overridden_by_success_output",)),
            ("selected-command-dropped", "    for spec in plan:\n", "    for spec in plan[:-1]:\n",
             ("test_every_selected_command_has_exactly_one_terminal",)),
            ("missing-history-passes",
             "    status = 'FAIL' if failure else 'INCOMPLETE'",
             "    status = 'FAIL' if failure else 'PASS'",
             ("test_missing_history_is_incomplete_without_current_substitution",)),
            ("glob-bound-ignored",
             "        glob_options['timeout'] = manifest['nativeTestGlobTimeoutSeconds']",
             "        pass",
             ("test_glob_declared_bound_is_applied_and_recorded_in_the_receipt",
              "test_glob_exceeding_its_declared_bound_is_incomplete_and_stops_later_launches",
              "test_other_commands_keep_the_default_bound_and_glob_without_declaration_inherits_it")),
            ("glob-bound-applied-to-all",
             "    timeout = options.get('timeout', timeout)\n    log =",
             "    timeout = options.get('timeout', timeout)\n    timeout = max(timeout, 600)\n    log =",
             ("test_other_commands_keep_the_default_bound_and_glob_without_declaration_inherits_it",)),
            ("bound-not-in-receipt", " 'boundSeconds': timeout,", "",
             ("test_glob_declared_bound_is_applied_and_recorded_in_the_receipt",)),
        ]
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "tools/cp9").mkdir(parents=True)
            (root / "tests").mkdir()
            runner_path = root / "tools/cp9/run_native_regressions.py"
            test_path = root / "tests/test_native_regression_runner.py"
            test_path.write_text(tests)
            runner_path.write_text(source)
            for helper in ('runtime_evidence.py', 'python_runtime_evidence.py', 'node_runtime_evidence.cjs'):
                runner_path.with_name(helper).write_bytes(RUNNER_PATH.with_name(helper).read_bytes())
            names = list(dict.fromkeys(name for _, _, _, names in mutations for name in names))

            def execute(names):
                return subprocess.run([sys.executable, str(test_path), "-v", *["RunnerLifecycleTests." + name for name in names]],
                                      capture_output=True, text=True, timeout=20)

            healthy = execute(names)
            self.assertEqual(healthy.returncode, 0, healthy.stdout + healthy.stderr)
            for label, before, after, names in mutations:
                with self.subTest(mutant=label):
                    self.assertEqual(source.count(before), 1, label + " mutation anchor")
                    runner_path.write_text(source.replace(before, after))
                    mutated = execute(names)
                    output = mutated.stdout + mutated.stderr
                    self.assertNotEqual(mutated.returncode, 0, label + " survived")
                    self.assertIn("Ran ", output, "mutant must reach the named tests")
                    self.assertNotIn("SyntaxError", output)
                    self.assertTrue("FAIL:" in output or "ERROR:" in output)


class RuntimeLaunchPortabilityTests(unittest.TestCase):
    def run_launch_fixture(self, label, *, arguments=(), damage=None, environment_change=None,
                           configure=None):
        retained = os.environ.get('R0028_RUNNER_EVIDENCE_OUTPUT')
        if retained:
            directory = Path(retained).resolve() / self._testMethodName / label
            directory.mkdir(parents=True, exist_ok=False)
        else:
            temporary = tempfile.TemporaryDirectory(prefix='r28-launch-')
            self.addCleanup(temporary.cleanup)
            directory = Path(temporary.name)
        root, out = directory / 'source', directory / 'receipt with spaces'
        (root / 'tests').mkdir(parents=True)
        marker = out / 'child-started.json'
        target = root / 'probe.py'
        target.write_text(
            'import json,os,sys\nfrom pathlib import Path\n'
            f'Path({str(marker)!r}).write_text(json.dumps({{"arguments": sys.argv[1:], '
            '"temporary": os.environ.get("TMP")}), encoding="utf-8")\n'
            f'print({JSON_PASS!r})\n', encoding='utf-8')
        logical = [sys.executable, str(target), *arguments]
        manifest = {'schema': runner.POPULATION_SCHEMA, 'nativeTestGlob': [],
                    'commands': [{'name': 'probe', 'argv': logical, 'protocol': 'auto',
                                  'inputs': ['probe.py'], 'covers': []}],
                    'modules': [], 'exclusions': []}
        if configure is not None:
            configure(root, out, manifest)
        (root / runner.POPULATION_FILE).write_text(json.dumps(manifest), encoding='utf-8')
        original_prepare = runner.runtime_evidence.prepare_runtime
        original_environment = runner.command_env
        original_popen = subprocess.Popen
        attempts = []

        def prepare(*args, **kwargs):
            actual, environment, descriptor = original_prepare(*args, **kwargs)
            if damage is not None:
                damage(root, environment, descriptor)
            return actual, environment, descriptor

        def command_environment(*args, **kwargs):
            environment = original_environment(*args, **kwargs)
            if environment_change is not None:
                environment_change(environment)
            return environment

        def popen(command, *args, **kwargs):
            if str(target) in command:
                attempts.append(list(command))
            return original_popen(command, *args, **kwargs)

        stdout, stderr = io.StringIO(), io.StringIO()
        with contextlib.ExitStack() as stack:
            # Damaging this fixture's owner marker must never damage the
            # containing controller's legitimately inherited temporary root.
            stack.enter_context(patch.dict(os.environ, SALAH_REGRESSION_TEMP_ROOT='',
                                           SALAH_REGRESSION_TEMP_TOKEN=''))
            stack.enter_context(patch.object(runner, 'command_env', side_effect=command_environment))
            stack.enter_context(patch.object(runner.runtime_evidence, 'prepare_runtime', side_effect=prepare))
            stack.enter_context(patch.object(subprocess, 'Popen', side_effect=popen))
            stack.enter_context(contextlib.redirect_stdout(stdout))
            stack.enter_context(contextlib.redirect_stderr(stderr))
            result = runner.run(root, out, selected=['probe'], debug_runtime=True)
        (directory / 'runner.stdout.log').write_text(stdout.getvalue(), encoding='utf-8')
        (directory / 'runner.stderr.log').write_text(stderr.getvalue(), encoding='utf-8')
        return result, out, marker, attempts, stderr.getvalue()

    def test_temporary_command_arguments_use_the_allocated_workspace(self):
        logical = ['--work={temporary}', '{temporary}']
        result, _, marker, attempts, _ = self.run_launch_fixture('valid', arguments=logical)
        row = result['commands'][0]
        self.assertEqual(result['setupErrors'], [])
        self.assertEqual(result['verdict'], 'PASS', row)
        self.assertEqual(row['command'][-2:], logical)
        self.assertEqual(result['plannedCommands'][0]['command'], row['command'])
        observed = json.loads(marker.read_text(encoding='utf-8'))
        temporary = row['temporaryDirectory']
        self.assertEqual(observed, {'arguments': ['--work=' + temporary, temporary],
                                    'temporary': temporary})
        self.assertEqual(attempts, [row['launchedCommand']])
        preparation = row['launchPreparation']
        self.assertEqual(preparation['status'], 'verified')
        self.assertTrue(preparation['childAttempted'])
        self.assertEqual(preparation['errors'], [])
        self.assertEqual(row['execution'], {'state': 'exited', 'returnCode': 0})
        self.assertTrue(all(path['existsAtLaunch'] and path['identityMatches']
                            for path in preparation['paths']))

    def test_literal_brace_arguments_reach_the_child_unchanged(self):
        arguments = ['{alpha}', '{ok:true}', '--literal={unknown}']
        result, _, marker, attempts, _ = self.run_launch_fixture('literal-braces', arguments=arguments)
        row = result['commands'][0]
        self.assertEqual(result['setupErrors'], [])
        self.assertEqual(result['verdict'], 'PASS', row)
        observed = json.loads(marker.read_text(encoding='utf-8'))
        self.assertEqual(observed['arguments'], arguments)
        self.assertEqual(row['command'][-3:], arguments)
        self.assertEqual(row['launchedCommand'][-3:], arguments)
        self.assertEqual(attempts, [row['launchedCommand']])
        self.assertEqual(row['execution'], {'state': 'exited', 'returnCode': 0})

    def test_unbound_or_unknown_temporary_arguments_refuse_before_a_child(self):
        for label, argument, change in (
                ('missing', '{temporary}', lambda environment: environment.pop('TMP')),
                ('relative', '{temporary}', lambda environment: environment.update(TMP='relative')),
                ('unknown', '{temporary:unknown}', None)):
            with self.subTest(label=label):
                result, _, marker, attempts, _ = self.run_launch_fixture(
                    label, arguments=[argument], environment_change=change)
                row = result['commands'][0]
                self.assertFalse(marker.exists())
                self.assertEqual(attempts, [])
                self.assertEqual(result['verdict'], 'INCOMPLETE', row)
                self.assertEqual(row['execution'], {'state': 'launch-failed', 'returnCode': None})
                self.assertIn('temporary', row['reason'])
                self.assertEqual(result['ledger']['declared'], [])

    def test_registered_temporary_arguments_do_not_guess_receipt_subdirectories(self):
        root = RUNNER_PATH.parents[2]
        manifest, errors = runner.load_population(root)
        self.assertEqual(errors, [])
        selected = ('r0036-mutations', 'r0025-mutations')
        plan = runner.build_plan(root, selected=selected, manifest=manifest)
        commands = {spec[0]: spec[1] for spec in plan}
        self.assertEqual(commands['r0036-mutations'][-2:], ('--work', '{temporary}'))
        self.assertEqual(commands['r0025-mutations'][-1], '--output-dir={temporary}')
        self.assertFalse(any('{receipt}/tmp' in argument for entry in manifest['commands']
                             for argument in entry['argv']))

    def test_changed_launch_paths_are_refused_before_process_creation(self):
        def missing_temporary(root, environment, descriptor):
            Path(environment['TMP']).rmdir()

        def file_temporary(root, environment, descriptor):
            path = Path(environment['TMP'])
            path.rmdir()
            path.write_bytes(b'not a directory')

        def replaced_temporary(root, environment, descriptor):
            path = Path(environment['TMP'])
            path.rename(path.with_name(path.name + '-prepared'))
            path.mkdir()

        def changed_owner(root, environment, descriptor):
            marker = Path(environment['SALAH_REGRESSION_TEMP_ROOT']) / '.owner.json'
            binding = json.loads(marker.read_text(encoding='utf-8'))
            binding['token'] = '0' * 32
            marker.write_text(json.dumps(binding), encoding='utf-8')

        def missing_events(root, environment, descriptor):
            Path(descriptor['eventsDirectory']).rmdir()

        def missing_code(root, environment, descriptor):
            shutil.rmtree(Path(descriptor['directory']) / 'code')

        def missing_diagnostics(root, environment, descriptor):
            Path(descriptor['debugDirectory']).rmdir()

        def changed_helper(root, environment, descriptor):
            helper = Path(descriptor['helpers'][0]['path'])
            helper.write_bytes(helper.read_bytes() + b'\n# changed after preparation\n')

        def missing_cwd(root, environment, descriptor):
            shutil.rmtree(root)

        def replaced_cwd(root, environment, descriptor):
            prepared = root.with_name('prepared-source')
            root.rename(prepared)
            shutil.copytree(prepared, root)

        cases = (
            ('temporary-missing', missing_temporary, 'temporaryDirectory', 'missing-path', False),
            ('temporary-file', file_temporary, 'temporaryDirectory', 'wrong-path-type', True),
            ('temporary-replaced', replaced_temporary, 'temporaryDirectory', 'path-identity-changed', True),
            ('owner-changed', changed_owner, 'temporaryOwner', 'bound-file-changed', True),
            ('events-missing', missing_events, 'runtimeEvents', 'missing-path', False),
            ('code-missing', missing_code, 'runtimeCode', 'missing-path', False),
            ('diagnostics-missing', missing_diagnostics, 'runtimeDiagnostics', 'missing-path', False),
            ('helper-changed', changed_helper, 'runtimeHelper:0', 'bound-file-changed', True),
            ('cwd-missing', missing_cwd, 'workingDirectory', 'missing-path', False),
            ('cwd-replaced', replaced_cwd, 'workingDirectory', 'path-identity-changed', True),
        )
        for label, damage, role, code, exists in cases:
            with self.subTest(label=label):
                result, out, marker, attempts, stderr = self.run_launch_fixture(label, damage=damage)
                row = result['commands'][0]
                self.assertFalse(marker.exists(), 'a child ran after its prepared paths changed')
                self.assertEqual(attempts, [], 'Popen was attempted despite a refused launch')
                self.assertEqual(result['verdict'], 'INCOMPLETE', row)
                self.assertEqual(row['status'], 'INCOMPLETE')
                self.assertEqual(row['execution'], {'state': 'launch-failed', 'returnCode': None})
                self.assertEqual(result['ledger']['declared'], [])
                for credit in ('expectedFail', 'declaredNotExecuted', 'declaredIncomplete'):
                    self.assertEqual(row['ledger'][credit], [])
                preparation = row['launchPreparation']
                self.assertEqual(preparation['schema'], 'salah-launch-preparation/1')
                self.assertEqual(preparation['status'], 'refused')
                self.assertFalse(preparation['childAttempted'])
                observed = next(path for path in preparation['paths'] if path['role'] == role)
                self.assertEqual(observed['existsAtLaunch'], exists)
                self.assertTrue(any(item['code'] == code and item.get('role') == role
                                    for item in preparation['errors']), preparation)
                diagnostics = [json.loads(line.removeprefix('[r0028-runtime] '))
                               for line in stderr.splitlines() if line.startswith('[r0028-runtime] ')]
                refused = next(item for item in diagnostics if item['phase'] == 'launch-preparation-refused')
                self.assertEqual(refused['launchPreparation'], preparation)
                self.assertEqual(refused['temporaryRoot'], row['temporaryRoot'])
                if label == 'temporary-missing':
                    self.assertFalse(refused['temporaryDirectoryExistsAtLaunch'])
                self.assertEqual(json.loads((out / 'results.json').read_text(encoding='utf-8')), result)

    def test_scientific_reservation_creation_failure_keeps_a_typed_refusal(self):
        def blocked_reservation(root, out, manifest):
            vendor = root / 'vendor/real-sky'
            (vendor / 'tests').mkdir(parents=True)
            (vendor / 'tests/probe.test.mjs').write_bytes(
                b"import test from 'node:test'; test('ordinary green', () => {});\n")
            (vendor / 'tests/probe_test.py').write_bytes(
                b'import unittest\nclass Fixture(unittest.TestCase):\n'
                b'    def test_ok(self): self.assertTrue(True)\n')
            oracle = sorted(path for path in vendor.rglob('*') if path.is_file())
            tree_bytes = ''.join(path.relative_to(vendor).as_posix() + '\0' + runner.digest(path) + '\n'
                                 for path in oracle).encode('utf-8')
            inventory = {'schema': 'salah-scientific-inventory/2', 'vendorTree': 'vendor/real-sky',
                         'vendorTreeSha256': runner.hashlib.sha256(tree_bytes).hexdigest(),
                         'javascript': [{'file': 'tests/probe.test.mjs', 'path': ['ordinary green'],
                                         'expect': 'run'}],
                         'python': [{'module': 'probe_test', 'class': 'Fixture', 'method': 'test_ok',
                                     'expect': 'run'}]}
            inventory_path = 'tests/scientific-inventory.json'
            (root / inventory_path).write_text(json.dumps(inventory), encoding='utf-8')
            helper = root / runner.SCIENTIFIC_INVENTORY_INPUT
            helper.parent.mkdir(parents=True)
            helper.write_bytes(RUNNER_PATH.with_name('scientific_inventory.py').read_bytes())
            blocker = root.parent / 'blocked-parent'
            blocker.write_bytes(b'preexisting file must remain untouched')
            manifest['commands'][0].update(protocol='scientific', resultsDir=str(blocker / 'scientific'),
                                            scientificInventory=inventory_path,
                                            inputs=['probe.py', inventory_path,
                                                    runner.SCIENTIFIC_INVENTORY_INPUT])

        result, out, marker, attempts, stderr = self.run_launch_fixture(
            'blocked-parent', configure=blocked_reservation)
        row = result['commands'][0]
        self.assertEqual(result['setupErrors'], [])
        self.assertEqual(row['setup']['status'], 'READY')
        self.assertFalse(marker.exists())
        self.assertEqual(attempts, [])
        self.assertEqual(row['execution'], {'state': 'launch-failed', 'returnCode': None})
        self.assertEqual(result['verdict'], 'INCOMPLETE')
        self.assertEqual(result['ledger']['declared'], [])
        preparation = row['launchPreparation']
        self.assertEqual(preparation['status'], 'refused')
        self.assertFalse(preparation['childAttempted'])
        self.assertEqual(preparation['errors'][0]['code'], 'preparation-failed')
        selected = next(path for path in preparation['paths'] if path['role'] == 'scientificResultsDirectory')
        self.assertFalse(selected['existsAtLaunch'])
        self.assertEqual((out.parent / 'blocked-parent').read_bytes(),
                         b'preexisting file must remain untouched')
        diagnostics = [json.loads(line.removeprefix('[r0028-runtime] '))
                       for line in stderr.splitlines() if line.startswith('[r0028-runtime] ')]
        failed = next(item for item in diagnostics if item['phase'] == 'preparation-error')
        self.assertEqual(failed['launchPreparation'], preparation)

    def test_mutation_bridge_launch_failures_preserve_their_typed_receipt(self):
        path = RUNNER_PATH.with_name('mutation_child_evidence.py')
        spec = importlib.util.spec_from_file_location('r0028_mutation_bridge_control', path)
        bridge = importlib.util.module_from_spec(spec)
        exec(compile(path.read_bytes(), str(path), 'exec'), bridge.__dict__)
        for mode in ('isolated-control', 'bootstrap'):
            for fault in ('cwd-file', 'events-missing', 'executable-missing'):
                with self.subTest(mode=mode, fault=fault):
                    retained = os.environ.get('R0028_RUNNER_EVIDENCE_OUTPUT')
                    if retained:
                        directory = Path(retained).resolve() / self._testMethodName / (mode + '-' + fault)
                        directory.mkdir(parents=True, exist_ok=False)
                    else:
                        temporary = tempfile.TemporaryDirectory(prefix='r28-bridge-')
                        self.addCleanup(temporary.cleanup)
                        directory = Path(temporary.name)
                    cwd = directory / 'cwd'
                    if fault == 'cwd-file':
                        cwd.write_bytes(b'a file cannot be the child working directory')
                    else:
                        cwd.mkdir()
                    marker, specimen = directory / 'child-started', directory / 'probe.py'
                    specimen.write_text('from pathlib import Path\n'
                                        f'Path({str(marker)!r}).write_bytes(b"started")\n', encoding='utf-8')
                    executable = (str(directory / 'missing/python.exe')
                                  if fault == 'executable-missing' else sys.executable)
                    receipt = directory / 'child.runtime.json'
                    request = {'argv': [executable, str(specimen)], 'cwd': str(cwd),
                               'directory': str(directory / 'channel'), 'receiptPath': str(receipt),
                               'boundInputs': {str(specimen): runner.digest(specimen)}, 'timeout': 10,
                               'control': 'fixture-load-error',
                               'specimen': {'path': str(specimen), 'sha256': runner.digest(specimen)}}
                    original_prepare = bridge.runtime_evidence.prepare_runtime
                    original_popen = subprocess.Popen
                    attempts = []

                    def prepare(*args, **kwargs):
                        prepared = original_prepare(*args, **kwargs)
                        if fault == 'events-missing':
                            Path(prepared[2]['eventsDirectory']).rmdir()
                        return prepared

                    def popen(command, *args, **kwargs):
                        if str(specimen) in command:
                            attempts.append(list(command))
                        return original_popen(command, *args, **kwargs)

                    escaped = None
                    with contextlib.ExitStack() as stack:
                        stack.enter_context(patch.dict(os.environ, SALAH_REGRESSION_TEMP_ROOT='',
                                                       SALAH_REGRESSION_TEMP_TOKEN=''))
                        environment = runner.command_env(directory / 'owner', 'bridge', {}, 'auto')
                        stack.enter_context(patch.dict(os.environ, environment))
                        stack.enter_context(patch.object(bridge.runtime_evidence, 'prepare_runtime', side_effect=prepare))
                        stack.enter_context(patch.object(subprocess, 'Popen', side_effect=popen))
                        try:
                            result = (bridge.isolated_control(request) if mode == 'isolated-control'
                                      else bridge.bootstrap(request))
                        except (OSError, ValueError) as error:
                            escaped = repr(error)
                    self.assertTrue(receipt.is_file(), escaped or 'bridge did not preserve its failure receipt')
                    self.assertIsNone(escaped, 'bridge failure escaped instead of being retained')
                    observed = json.loads(receipt.read_text(encoding='utf-8'))
                    self.assertFalse(marker.exists())
                    self.assertEqual(observed['execution'], {'state': 'launch-failed', 'returnCode': None})
                    self.assertFalse((observed['runtime'] or {}).get('complete', False))
                    self.assertTrue(observed['runtimeIssues'])
                    self.assertTrue(observed['launchError']['message'])
                    preparation = observed['launchPreparation']
                    attempted = fault == 'executable-missing'
                    self.assertEqual(len(attempts), int(attempted))
                    self.assertEqual(preparation['childAttempted'], attempted)
                    self.assertEqual(preparation['status'], 'verified' if attempted else 'refused')
                    if fault == 'events-missing':
                        events = next(item for item in preparation['paths'] if item['role'] == 'runtimeEvents')
                        self.assertFalse(events['existsAtLaunch'])
                    self.assertEqual(Path(str(receipt) + '.stdout.log').read_bytes(), b'')
                    self.assertEqual(Path(str(receipt) + '.stderr.log').read_bytes(), b'')
                    if mode == 'bootstrap':
                        self.assertEqual(result, 1)
                    else:
                        self.assertEqual(result['execution'], observed['execution'])
                        self.assertEqual(result['launchPreparation'], preparation)

    def test_mutation_bridge_preserves_separate_child_output_bytes(self):
        expected_stdout, expected_stderr = b'child stdout\x00\xff\n', b'child stderr\x00\xfe\n'
        for mode in ('isolated-control', 'bootstrap'):
            with self.subTest(mode=mode):
                retained = os.environ.get('R0028_RUNNER_EVIDENCE_OUTPUT')
                if retained:
                    directory = Path(retained).resolve() / self._testMethodName / mode
                    directory.mkdir(parents=True, exist_ok=False)
                else:
                    temporary = tempfile.TemporaryDirectory(prefix='r28-bridge-bytes-')
                    self.addCleanup(temporary.cleanup)
                    directory = Path(temporary.name)
                specimen = directory / 'probe.py'
                specimen.write_text('import sys\n'
                                    f'sys.stdout.buffer.write({expected_stdout!r})\n'
                                    f'sys.stderr.buffer.write({expected_stderr!r})\n', encoding='utf-8')
                receipt = directory / 'child.runtime.json'
                request = {'argv': [sys.executable, str(specimen)], 'cwd': str(directory),
                           'directory': str(directory / 'channel'), 'receiptPath': str(receipt),
                           'boundInputs': {str(specimen): runner.digest(specimen)}, 'timeout': 10,
                           'control': 'fixture-load-error',
                           'specimen': {'path': str(specimen), 'sha256': runner.digest(specimen)}}
                with patch.dict(os.environ, SALAH_REGRESSION_TEMP_ROOT='', SALAH_REGRESSION_TEMP_TOKEN=''):
                    environment = runner.command_env(directory / 'owner', 'bridge', {}, 'auto')
                environment.update(SALAH_REGRESSION_DEBUG_RUNTIME='0', SALAH_EVIDENCE_DEBUG='0')
                child = subprocess.run([sys.executable, '-B', str(RUNNER_PATH.with_name('mutation_child_evidence.py')), mode],
                                       input=json.dumps(request).encode('utf-8'), capture_output=True,
                                       cwd=directory, env=environment, timeout=20)
                self.assertEqual(child.returncode, 0, child.stderr)
                observed = json.loads(receipt.read_text(encoding='utf-8'))
                self.assertEqual(observed['execution'], {'state': 'exited', 'returnCode': 0})
                self.assertTrue(observed['runtime']['complete'], observed['runtimeIssues'])
                self.assertEqual(observed['runtimeIssues'], [])
                self.assertEqual(Path(str(receipt) + '.stdout.log').read_bytes(), expected_stdout)
                self.assertEqual(Path(str(receipt) + '.stderr.log').read_bytes(), expected_stderr)
                if mode == 'bootstrap':
                    self.assertEqual(child.stdout, expected_stdout)
                    self.assertEqual(child.stderr, expected_stderr)
                else:
                    returned = json.loads(child.stdout)
                    self.assertEqual(returned['stdout'], expected_stdout.decode('utf-8', errors='replace'))
                    self.assertEqual(returned['stderr'], expected_stderr.decode('utf-8', errors='replace'))
                    self.assertEqual(child.stderr, b'')

    def test_linked_git_worktree_source_identity_tracks_actual_dirty_bytes(self):
        with tempfile.TemporaryDirectory(prefix='r28-worktree-') as directory:
            directory = Path(directory)
            repository, linked = directory / 'repository', directory / 'linked worktree'
            repository.mkdir()

            def git(*arguments, cwd=repository):
                child = subprocess.run(['git', *arguments], cwd=cwd, capture_output=True, text=True)
                self.assertEqual(child.returncode, 0, child.stdout + child.stderr)
                return child.stdout.strip()

            git('init')
            (repository / 'tracked.txt').write_bytes(b'committed source\n')
            git('add', 'tracked.txt')
            git('-c', 'user.name=R0028 fixture', '-c', 'user.email=r0028-fixture@example.invalid',
                '-c', 'commit.gpgsign=false',
                'commit', '-m', 'Create disposable worktree fixture')
            head, tree = git('rev-parse', 'HEAD'), git('rev-parse', 'HEAD^{tree}')
            git('worktree', 'add', '--detach', str(linked), head)
            self.assertTrue((linked / '.git').is_file())
            clean = runner.source_identity(linked)
            self.assertEqual(clean, {'head': head, 'tree': tree, 'available': True,
                                     'kind': 'git-tree-with-working-overlay', 'workingChanges': []})
            (linked / 'tracked.txt').write_bytes(b'changed source\n')
            (linked / 'untracked.txt').write_bytes(b'new source\n')
            dirty = runner.source_identity(linked)
            self.assertEqual(dirty['head'], head)
            self.assertEqual(dirty['tree'], tree)
            self.assertTrue(dirty['available'])
            self.assertEqual(dirty['workingChanges'], [
                {'path': name, 'available': True, 'sha256': runner.digest(linked / name)}
                for name in ('tracked.txt', 'untracked.txt')])
            self.assertNotEqual(clean, dirty)

    def test_nested_temporary_workspaces_stay_in_initial_receipt_without_path_growth(self):
        with tempfile.TemporaryDirectory(prefix='r28-temp-') as directory:
            # Start an independent owner even when this control is itself
            # running under the registered runner's valid temporary root.
            with patch.dict(os.environ, SALAH_REGRESSION_TEMP_ROOT='', SALAH_REGRESSION_TEMP_TOKEN=''):
                original = runner.command_env(Path(directory) / 'receipt', 'outer', {}, 'unittest')
            anchor = Path(original['SALAH_REGRESSION_TEMP_ROOT'])
            out = anchor / ('nested-' * 12) / 'receipt'
            with patch.dict(os.environ, original):
                first = runner.command_env(out, 'a-long-controller-name', {}, 'unittest')
                second = runner.command_env(out, 'a-long-controller-name', {}, 'unittest')
                outside = runner.command_env(Path(directory) / 'independent', 'other', {}, 'auto')
            self.assertEqual(Path(first['TMP']).parent, anchor)
            self.assertEqual(first['TMP'], first['TEMP'])
            self.assertEqual(first['TMP'], first['TMPDIR'])
            self.assertNotEqual(first['TMP'], second['TMP'])
            self.assertEqual(first['SALAH_REGRESSION_TEMP_ROOT'], str(anchor))
            self.assertEqual(Path(outside['TMP']).parent, Path(directory) / 'independent/tmp')

    def test_ambient_temporary_root_cannot_redirect_nested_work(self):
        with tempfile.TemporaryDirectory(prefix='r28-temp-') as directory:
            with patch.dict(os.environ, SALAH_REGRESSION_TEMP_ROOT='', SALAH_REGRESSION_TEMP_TOKEN=''):
                original = runner.command_env(Path(directory) / 'receipt', 'outer', {}, 'unittest')
            anchor = Path(original['SALAH_REGRESSION_TEMP_ROOT'])
            for token in ('', 'not-the-current-receipt-token'):
                with self.subTest(token=token):
                    out = anchor / ('unbound-' + str(len(token))) / 'receipt'
                    with patch.dict(os.environ, dict(original, SALAH_REGRESSION_TEMP_TOKEN=token)):
                        child = runner.command_env(out, 'probe', {}, 'unittest')
                    self.assertEqual(Path(child['TMP']).parent, out / 'tmp')

    def test_timeout_stops_a_ready_descendant_before_receipt_capture(self):
        # Gate the *test's* wait on a real child marker. This exercises the
        # timeout boundary without timing interpreter startup against 150 ms.
        with tempfile.TemporaryDirectory(prefix='r28-tree-') as directory:
            root = Path(directory)
            out = root / 'receipt'
            (root / 'tests').mkdir()
            marker = out / 'descendant.pid'
            target = root / 'probe.py'
            descendant = ('import os,time; from pathlib import Path; '
                          f'Path({str(marker)!r}).write_text(str(os.getpid())); time.sleep(60)')
            target.write_text('import subprocess,sys,time\n'
                              f'subprocess.Popen([sys.executable,"-c",{descendant!r}])\n'
                              'time.sleep(60)\n', encoding='utf-8')
            manifest = {'schema': runner.POPULATION_SCHEMA, 'nativeTestGlob': [],
                        'commands': [{'name': 'probe', 'argv': [sys.executable, str(target)],
                                      'protocol': 'auto', 'inputs': ['probe.py'], 'covers': []}],
                        'modules': [], 'exclusions': []}
            (root / runner.POPULATION_FILE).write_text(json.dumps(manifest), encoding='utf-8')
            original_wait = subprocess.Popen.wait

            def ready_wait(process, *args, **kwargs):
                if str(target) in process.args and not marker.exists():
                    deadline = time.monotonic() + 15
                    while not marker.exists() and time.monotonic() < deadline:
                        time.sleep(.01)
                    self.assertTrue(marker.exists(), 'real descendant never became ready')
                return original_wait(process, *args, **kwargs)

            def alive(pid):
                if os.name == 'nt':
                    import ctypes
                    from ctypes import wintypes
                    kernel = ctypes.WinDLL('kernel32', use_last_error=True)
                    kernel.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
                    kernel.OpenProcess.restype = wintypes.HANDLE
                    kernel.GetExitCodeProcess.argtypes = [wintypes.HANDLE, ctypes.POINTER(wintypes.DWORD)]
                    kernel.CloseHandle.argtypes = [wintypes.HANDLE]
                    handle = kernel.OpenProcess(0x1000, False, pid)
                    if not handle:
                        return False
                    try:
                        code = wintypes.DWORD()
                        self.assertTrue(kernel.GetExitCodeProcess(handle, ctypes.byref(code)))
                        return code.value == 259
                    finally:
                        kernel.CloseHandle(handle)
                status = Path('/proc') / str(pid) / 'stat'
                if status.exists() and status.read_text().rsplit(')', 1)[1].strip().startswith('Z'):
                    return False
                try:
                    os.kill(pid, 0)
                    return True
                except ProcessLookupError:
                    return False

            pid = None
            try:
                with patch.object(subprocess.Popen, 'wait', ready_wait), contextlib.redirect_stdout(io.StringIO()):
                    result = runner.run(root, out, selected=['probe'], timeout=.15)
                self.assertTrue(marker.exists())
                pid = int(marker.read_text())
                self.assertEqual(result['commands'][0]['execution']['state'], 'timed-out')
                self.assertEqual(result['verdict'], 'INCOMPLETE')
                self.assertFalse(alive(pid), 'timeout left the ready descendant running')
                termination = result['commands'][0]['execution']['termination']
                self.assertTrue(termination['rootReaped'], termination)
                self.assertEqual(termination['errors'], [], termination)
            finally:
                if pid is None and marker.exists():
                    pid = int(marker.read_text())
                if pid is not None and alive(pid):
                    if os.name == 'nt':
                        subprocess.run(['taskkill', '/PID', str(pid), '/T', '/F'],
                                       capture_output=True, timeout=10)
                    else:
                        import signal
                        os.kill(pid, signal.SIGKILL)


if __name__ == "__main__":
    unittest.main()
