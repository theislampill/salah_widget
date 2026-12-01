"""R0028 controls for the expected-failure ledger and registered population (G-05..G-10).

Child execution uses controlled doubles and small real Node fixtures.
"""
import contextlib
import hashlib
import importlib.util
import io
import json
import random
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


RUNNER_PATH = Path(__file__).resolve().parents[1] / "tools/cp9/run_native_regressions.py"
ROW_HELPER_PATH = RUNNER_PATH.with_name("row_inventory.cjs")
RUN_CHILD = subprocess.run
spec = importlib.util.spec_from_file_location("native_regression_runner_ledger", RUNNER_PATH)
runner = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = runner
spec.loader.exec_module(runner)

TAP_PASS = """TAP version 13
ok 1 - glob case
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

# Phase-1 TAP recorded at 349b0e16, with comments/diagnostics and timings elided.
RAIN_TAP = """TAP version 13
ok 1 - R40-D3 opacity consumes rate, with the 900 s mapping preserved
ok 2 - R40-D4 opposing winds follow the camera projection at both azimuths
ok 3 - R40-D5 lean discriminates the absolute angle, across rates and wind speeds
ok 4 - R40-D6 admitted gust has a documented, testable disposition
ok 5 - R40-D7 translated drop body has an orientation owner
ok 6 - R40-D8 category styles do not advertise declarations that always lose
ok 7 - R40-D9 reduced-motion rule has an explicit rain presentation outcome
ok 8 - R40-D10 streaks are withheld below the horizon; no scene-coloured streak rule
ok 9 - R40-D11 distinguishes positive, zero and unavailable, including explicit SIM
1..9
# tests 9
# suites 0
# pass 9
# fail 0
# cancelled 0
# skipped 0
# todo 0
"""


def lines(*cases):
    """json-summary instrument output: PASS/FAIL lines plus the matching terminal."""
    body = "".join(("PASS " + name if message is None else "FAIL " + name + " :: " + message) + "\n"
                   for name, message in cases)
    passed = sum(message is None for _, message in cases)
    return body + json.dumps({"pass": passed, "fail": len(cases) - passed}) + "\n"


def entry(case="beta", message="Expected values", **overrides):
    value = {"id": "L-" + str(case), "status": "active", "kind": "case-fail", "command": "alpha", "case": case,
             "messagePrefix": message, "firstRed": "red at every tested commit (controlled)",
             "causeClass": "stale-pin", "evidence": "tests/test_regression_ledger.py", "owner": "R0028",
             "disposition": "controlled fixture", "trigger": "controlled fixture"}
    value.update(overrides)
    return value


class LedgerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / "tests").mkdir()
        (self.root / "tests/probe.test.cjs").write_text("// controlled child boundary\n")
        (self.root / "tests/alpha.cjs").write_text("// controlled child boundary\n")
        (self.root / "index.html").write_text("<!-- isolated fixture -->\n")
        (self.root / "config.js").write_text("// isolated fixture\n")
        self.counter = 0

    def write_ledger(self, *entries, schema=runner.LEDGER_SCHEMA):
        (self.root / runner.LEDGER_FILE).write_text(json.dumps({"schema": schema, "entries": list(entries)}))

    def run_fixture(self, output, code=1, capabilities=None):
        self.counter += 1
        out = self.root / ("run-" + str(self.counter))

        def child(command, **kwargs):
            kwargs["stdout"].write(TAP_PASS if "--test" in command else output)
            kwargs["stdout"].flush()
            return subprocess.CompletedProcess(command, 0 if "--test" in command else code)

        with contextlib.ExitStack() as stack:
            stack.enter_context(patch.object(runner, "NAMED", ["alpha.cjs"]))
            stack.enter_context(patch.object(runner, "INSTRUMENT", None))
            stack.enter_context(patch.object(runner, "HISTORICAL", {}))
            stack.enter_context(patch.object(runner, "HISTORY_INPUTS", {}))
            source = {"head": "a" * 40, "tree": "b" * 40, "workingChanges": []}
            stack.enter_context(patch.object(runner, "source_identity", return_value=source))
            stack.enter_context(patch.object(runner, "host_identity", return_value={"node": "controlled"}))
            stack.enter_context(patch.object(runner.subprocess, "run", side_effect=child))
            if capabilities is not None:
                stack.enter_context(patch.object(runner, "probe_capabilities", return_value=capabilities))
            stack.enter_context(contextlib.redirect_stdout(io.StringIO()))
            result = runner.run(self.root, out)
        self.assertEqual(json.loads((out / "results.json").read_text()), result)
        return result, result["commands"][-1]

    def test_exact_declared_failure_is_never_plain_pass(self):
        self.write_ledger(entry())
        result, row = self.run_fixture(lines(("alpha case", None), ("beta", "Expected values to be equal")))
        self.assertEqual(row["status"], runner.DECLARED)
        self.assertEqual(row["ledger"]["expectedFail"], [{"case": "beta", "id": "L-beta"}])
        self.assertEqual(result["status"], runner.DECLARED)
        self.assertEqual(result["verdict"], "PASS_WITH_DECLARED_FAILURES (1)")
        with patch.object(runner, "run", return_value=result), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(runner.main(["--output", str(self.root / "cli")]), 3)

    def test_aggregate_preserves_host_conditional_counts_and_exit(self):
        # Model the recorded 10 unconditional and 3 capability-bound witnesses.
        ordinary = tuple(entry(case=f"case-{i}") for i in range(10))
        conditional = tuple(entry(case=f"case-{i}", condition="symlink-unavailable") for i in range(10, 13))
        self.write_ledger(*ordinary, *conditional)
        for unavailable, count in ((True, 13), (False, 10)):
            with self.subTest(symlink_unavailable=unavailable):
                expected = ordinary + (conditional if unavailable else ())
                report = lines(*((record["case"], record["messagePrefix"]) for record in expected))
                result, _ = self.run_fixture(report, capabilities={"symlink-unavailable": unavailable})
                verdict = f"PASS_WITH_DECLARED_FAILURES ({count})"
                self.assertEqual(result["verdict"], verdict)
                self.assertEqual(result["ledger"]["declared"], sorted(record["id"] for record in expected))
                stdout = io.StringIO()
                with patch.object(runner, "run", return_value=result), contextlib.redirect_stdout(stdout):
                    self.assertEqual(runner.main(["--output", str(self.root / "cli")]), 3)
                self.assertEqual(stdout.getvalue(), f"VERDICT {verdict}\n")

    def test_g05_new_failure_inside_ledgered_instrument_fails_by_name(self):
        self.write_ledger(entry())
        result, row = self.run_fixture(lines(("beta", "Expected values"), ("gamma", "new regression")))
        self.assertEqual(result["status"], "FAIL")
        self.assertEqual([hit["case"] for hit in row["ledger"]["unexpectedFail"]], ["gamma"])

    def test_g06_repaired_case_with_active_entry_is_unexpected_pass(self):
        self.write_ledger(entry())
        result, row = self.run_fixture(lines(("beta", None)), code=0)
        self.assertEqual(result["status"], "FAIL")
        self.assertEqual(row["ledger"]["unexpectedPass"], ["L-beta"])

    def test_g07_abort_before_terminal_is_never_expected_fail(self):
        self.write_ledger(entry())
        result, row = self.run_fixture("FAIL beta :: Expected values\nTypeError: boom\n")
        self.assertNotEqual(row["status"], runner.DECLARED)
        self.assertIn(result["status"], ("FAIL", "INCOMPLETE"))
        self.assertEqual(row["ledger"]["notAdjudicated"], ["L-beta"])
        self.assertEqual(row["ledger"]["expectedFail"], [])

    def test_named_incomplete_cannot_satisfy_a_case_failure_entry(self):
        self.write_ledger(entry())
        incomplete = {"name": "beta", "status": "INCOMPLETE", "error": "Expected values"}
        for cases in ([incomplete], [incomplete, {"name": "new red", "status": "FAIL", "error": "new defect"}]):
            with self.subTest(cases=cases):
                result, row = self.run_fixture(json.dumps({"results": cases}))
                self.assertEqual(result["status"], "FAIL")
                self.assertEqual(row["ledger"]["expectedFail"], [])
                self.assertEqual(row["ledger"]["notAdjudicated"], ["L-beta"])
                self.assertEqual(row["output"]["status"], "FAIL" if len(cases) > 1 else "INCOMPLETE")

    def test_outer_json_incomplete_keeps_observed_failure_without_case_credit(self):
        self.write_ledger(entry())
        for terminal in (
            {"results": [{"name": "beta", "status": "FAIL", "error": "Expected values"}]},
            {"pass": 0, "fail": 1},
        ):
            prefix = "" if "results" in terminal else "FAIL beta :: Expected values\n"
            for outer in ({"status": "FAIL"}, {"status": "INCOMPLETE"},
                          {"status": "INCOMPLETE", "terminal": False, "declared": 2, "executed": 1, "missing": 1}):
                with self.subTest(terminal=terminal, outer=outer):
                    result, row = self.run_fixture(prefix + json.dumps(terminal | outer))
                    self.assertEqual(row["output"]["status"], "FAIL")
                    self.assertEqual(sum(row["counts"].values()), 1)
                    if outer["status"] == "FAIL":
                        self.assertEqual(result["verdict"], "PASS_WITH_DECLARED_FAILURES (1)")
                    else:
                        self.assertEqual((result["verdict"], row["ledger"]["expectedFail"],
                                          row["ledger"]["notAdjudicated"]), ("FAIL", [], ["L-beta"]))
                        self.assertFalse(row["output"]["complete"])

    def test_outer_json_incomplete_cannot_qualify_inner_tap_failure(self):
        self.write_ledger(entry())
        fixture = self.root / "tests/alpha.cjs"
        fixture.write_text("require('node:test')('beta', () => { throw new Error('Expected values'); });\n",
                           encoding="utf-8")
        child = RUN_CHILD(["node", "--test-reporter=tap", str(fixture)],
                          capture_output=True, encoding="utf-8", timeout=10)
        self.assertEqual(child.returncode, 1)
        outer = {"status": "INCOMPLETE",
                 "results": [{"name": "beta", "status": "FAIL", "error": "Expected values"}]}
        for terminal in ({"detail": "benign metadata"}, outer):
            with self.subTest(terminal=terminal):
                result, row = self.run_fixture(child.stdout + json.dumps(terminal) + "\n", child.returncode)
                self.assertEqual((row["execution"]["returnCode"], row["counts"]["fail"]), (1, 1))
                self.assertEqual((row["output"]["format"], row["output"]["status"]), ("tap", "FAIL"))
                if terminal is outer:
                    self.assertEqual((result["verdict"], row["ledger"]["expectedFail"],
                                      row["ledger"]["notAdjudicated"]), ("FAIL", [], ["L-beta"]))
                    self.assertFalse(row["output"]["complete"])
                else:
                    self.assertEqual(result["verdict"], "PASS_WITH_DECLARED_FAILURES (1)")

    def test_verdict_bearing_json_must_agree_with_inner_tap(self):
        self.write_ledger(entry())
        fixture = self.root / "tests/alpha.cjs"
        fixture.write_text("require('node:test')('beta', () => { throw new Error('Expected values'); });\n",
                           encoding="utf-8")
        child = RUN_CHILD(["node", "--test-reporter=tap", str(fixture)],
                          capture_output=True, encoding="utf-8", timeout=10)
        self.assertEqual(child.returncode, 1)
        beta = {"name": "beta", "status": "FAIL", "error": "Expected values"}
        new = {"name": "new failure", "status": "FAIL", "error": "Unexpected defect"}
        controls = (
            ("agree", {"status": "FAIL", "results": [beta]}, None),
            ("extra failure", {"status": "FAIL", "results": [beta, new]}, "disagree"),
            ("different failure", {"status": "FAIL", "results": [new]}, "disagree"),
            ("contradictory status", {"status": "PASS", "results": [beta]}, "disagree"),
            ("missing case", {"results": [beta], "terminal": False, "declared": 2, "executed": 1, "missing": 1},
             "declared execution is incomplete"),
            ("metadata after verdict", {"results": [beta, new]}, "invalid outer JSON"),
        )
        for label, terminal, refusal in controls:
            with self.subTest(label=label):
                suffix = json.dumps(terminal) + "\n"
                if label == "metadata after verdict":
                    suffix += '{"detail": "trailing metadata"}\n'
                result, row = self.run_fixture(child.stdout + suffix, child.returncode)
                self.assertEqual((row["execution"]["returnCode"], row["counts"]["fail"]), (1, 1))
                self.assertEqual((row["output"]["format"], row["output"]["status"]), ("tap", "FAIL"))
                if refusal:
                    self.assertEqual((result["verdict"], row["ledger"]["expectedFail"],
                                      row["ledger"]["notAdjudicated"]), ("FAIL", [], ["L-beta"]))
                    self.assertFalse(row["output"]["complete"])
                    self.assertIn(refusal, row["output"]["reason"])
                else:
                    self.assertEqual(result["verdict"], "PASS_WITH_DECLARED_FAILURES (1)")

    def test_post_tap_assertion_lines_must_be_reconciled(self):
        self.write_ledger(entry())
        fixture = self.root / "tests/alpha.cjs"
        fixture.write_text("require('node:test')('beta', () => { throw new Error('Expected values'); });\n",
                           encoding="utf-8")
        child = RUN_CHILD(["node", "--test-reporter=tap", str(fixture)],
                          capture_output=True, encoding="utf-8", timeout=10)
        self.assertEqual(child.returncode, 1)
        named = json.dumps({"status": "FAIL",
                            "results": [{"name": "beta", "status": "FAIL", "error": "Expected values"}]}) + "\n"
        summary = json.dumps({"passed": 0, "failed": 1}) + "\n"
        metadata = '{"detail": "benign metadata"}\n'
        gamma = "FAIL gamma :: extra assertion\n"
        controls = (("none", "", True, []), ("benign", metadata, True, []),
                    ("matching named", "FAIL beta :: Expected values\n" + named, True, []),
                    ("matching counted", "FAIL beta :: Expected values\n" + summary, True, []),
                    ("no terminal", gamma, False, ["gamma"]),
                    ("metadata only", gamma + metadata, False, ["gamma"]),
                    ("missing from named", gamma + named, False, ["gamma"]),
                    ("state conflict", "PASS beta\n" + named, False, []))
        for label, suffix, complete, unexpected in controls:
            with self.subTest(label=label):
                result, row = self.run_fixture(child.stdout + suffix, child.returncode)
                self.assertEqual((row["execution"]["returnCode"], row["counts"]["fail"]), (1, 1))
                self.assertEqual(result["verdict"], "PASS_WITH_DECLARED_FAILURES (1)" if complete else "FAIL")
                self.assertEqual([case["case"] for case in row["ledger"]["unexpectedFail"]], unexpected)
                if not complete:
                    self.assertFalse(row["output"]["complete"])
                    self.assertEqual((row["ledger"]["expectedFail"], row["ledger"]["notAdjudicated"]),
                                     ([], ["L-beta"]))

    def test_tap_and_named_json_compare_exact_titles_before_ledger_trimming(self):
        self.write_ledger(entry())
        fixture = self.root / "tests/alpha.cjs"
        fixture.write_text("require('node:test')('beta ', () => { throw new Error('Expected values'); });\n",
                           encoding="utf-8")
        child = RUN_CHILD(["node", "--test-reporter=tap", str(fixture)],
                          capture_output=True, encoding="utf-8", timeout=10)
        self.assertEqual(child.returncode, 1)
        self.assertIn("not ok 1 - beta \n", child.stdout)
        for title in ("beta", "beta "):
            with self.subTest(title=repr(title)):
                terminal = {"status": "FAIL", "results": [{"name": title, "status": "FAIL",
                                                            "error": "Expected values"}]}
                result, row = self.run_fixture(child.stdout + json.dumps(terminal) + "\n", child.returncode)
                if title == "beta ":
                    self.assertEqual(result["verdict"], "PASS_WITH_DECLARED_FAILURES (1)")
                    self.assertEqual(row["ledger"]["expectedFail"], [{"case": "beta", "id": "L-beta"}])
                else:
                    self.assertEqual(result["verdict"], "FAIL")
                    self.assertFalse(row["output"]["complete"])
                    self.assertIn("disagree", row["output"]["reason"])
                    self.assertEqual((row["ledger"]["expectedFail"], row["ledger"]["notAdjudicated"]),
                                     ([], ["L-beta"]))

    def test_changed_retained_log_cannot_replace_classified_evidence(self):
        declarations = [entry()]
        classified = lines(("beta", "Expected values"), ("new failure", "Unexpected defect"))
        original = runner.classify_output
        spec = ("alpha", (sys.executable, "-B", "-c",
                          "import sys; sys.stdout.buffer.write(" + repr(classified.encode()) + "); raise SystemExit(1)"),
                ("tests/alpha.cjs",), "auto", None)
        for mode in ("unchanged", "one failure", "invalid UTF-8", "removed"):
            with self.subTest(mode=mode):
                out = self.root / mode
                log = out / "alpha.log"

                def classify_then_change(text, protocol):
                    result = original(text, protocol)
                    if mode == "one failure":
                        log.write_bytes(lines(("beta", "Expected values")).encode())
                    elif mode == "invalid UTF-8":
                        log.write_bytes(b"\xff")
                    elif mode == "removed":
                        log.unlink()
                    return result

                with patch.object(runner, "build_plan", return_value=[spec]), \
                        patch.object(runner, "load_ledger", return_value=(declarations, [], [])), \
                        patch.object(runner, "classify_output", side_effect=classify_then_change), \
                        contextlib.redirect_stdout(io.StringIO()):
                    try:
                        result = runner.run(self.root, out)
                    except (OSError, UnicodeError) as error:
                        saved = json.loads((out / "results.json").read_text(encoding="utf-8"))
                        self.fail(f"{type(error).__name__} escaped with {len(saved['commands'])} saved rows")
                self.assertEqual(json.loads((out / "results.json").read_text(encoding="utf-8")), result)
                row, = result["commands"]
                self.assertEqual((result["verdict"], row["execution"], row["counts"]["failLines"]),
                                 ("FAIL", {"state": "exited", "returnCode": 1}, 2))
                if mode == "unchanged":
                    self.assertEqual([hit["case"] for hit in row["ledger"]["unexpectedFail"]], ["new failure"])
                    self.assertEqual(result["ledger"]["declared"], ["L-beta"])
                else:
                    self.assertEqual(result["ledger"]["declared"], [])
                    self.assertEqual(row["ledger"]["notAdjudicated"], ["L-beta"])
                    self.assertFalse(row["output"]["complete"])
                    self.assertIn("retained log", row["output"]["logEvidenceError"])
                    if mode == "removed":
                        self.assertFalse(log.exists())
                self.assertEqual(row.get("logSha256"), hashlib.sha256(classified.encode()).hexdigest())

    def test_g07_only_an_exact_whole_command_signature_covers_an_incomplete_command(self):
        signature = "SETUP_INCOMPLETE: controlled missing capability"
        self.write_ledger(entry(case=None, kind="command-incomplete", messagePrefix=signature, id="L-cmd"))
        _, row = self.run_fixture("PASS beta\n" + signature + "\n", code=0)
        self.assertEqual(row["status"], runner.DECLARED)
        self.write_ledger(entry(case=None, kind="command-incomplete", messagePrefix=signature + " (other)", id="L-cmd"))
        _, row = self.run_fixture("PASS beta\n" + signature + "\n", code=0)
        self.assertEqual(row["status"], "INCOMPLETE")

    def test_g08_malformed_wildcard_or_duplicate_entries_are_setup_errors(self):
        cases = {
            "missing field": [{key: value for key, value in entry().items() if key != "trigger"}],
            "wildcard": [entry(case="be*")],
            "duplicate id": [entry(), entry(case="gamma", id="L-beta")],
            "duplicate case": [entry(), entry(id="L-other")],
            "unknown cause": [entry(causeClass="flaky")],
            "bad owner": [entry(owner="somebody")],
            "undetermined without discriminator": [entry(causeClass="undetermined")],
            "outside population": [entry(command="not-a-command")],
            "empty prefix": [entry(messagePrefix="")],
        }
        for label, entries in cases.items():
            with self.subTest(label=label):
                self.write_ledger(*entries)
                result, _ = self.run_fixture(lines(("beta", "Expected values")))
                self.assertNotIn(result["status"], ("PASS", runner.DECLARED))
                self.assertTrue(result["setupErrors"], label)
        self.write_ledger(entry(), schema="other")
        result, _ = self.run_fixture(lines(("beta", "Expected values")))
        self.assertNotIn(result["status"], ("PASS", runner.DECLARED))
        # A valid entry would declare beta; one malformed sibling still makes the run INCOMPLETE.
        broken = {key: value for key, value in entry(case="gamma").items() if key != "evidence"}
        self.write_ledger(entry(), broken)
        result, row = self.run_fixture(lines(("beta", "Expected values")))
        self.assertEqual(row["status"], runner.DECLARED)
        self.assertEqual(result["status"], "INCOMPLETE")
        self.assertTrue(any("missing field" in error for error in result["setupErrors"]))

    def test_g09_same_case_with_different_message_prefix_fails(self):
        self.write_ledger(entry(message="Expected values"))
        result, row = self.run_fixture(lines(("beta", "TypeError: different cause")))
        self.assertEqual(result["status"], "FAIL")
        self.assertEqual(row["ledger"]["unexpectedFail"][0]["entryMismatch"], ["L-beta"])

    def test_absent_ledgered_case_is_not_executed_failure(self):
        self.write_ledger(entry(case="removed case"))
        result, row = self.run_fixture(lines(("beta", None)), code=0)
        self.assertEqual(result["status"], "FAIL")
        self.assertEqual(row["ledger"]["notExecuted"], ["L-removed case"])

    def test_retired_entry_is_never_matched(self):
        self.write_ledger(entry(status="retired"))
        result, row = self.run_fixture(lines(("beta", "Expected values")))
        self.assertEqual(result["status"], "FAIL")
        self.assertEqual(result["ledger"]["retired"], ["L-beta"])

    def test_conditional_entry_applies_only_when_the_probed_condition_holds(self):
        self.write_ledger(entry(condition="symlink-unavailable"))
        output = lines(("beta", "Expected values"))
        result, _ = self.run_fixture(output, capabilities={"symlink-unavailable": True})
        self.assertEqual(result["status"], runner.DECLARED)
        result, _ = self.run_fixture(output, capabilities={"symlink-unavailable": False})
        self.assertEqual(result["status"], "FAIL")

    def test_todo_exclusion_needs_an_exact_not_executed_entry(self):
        tap = TAP_PASS.replace("ok 1 - glob case", "ok 1 - retained join # TODO retained placeholder").replace(
            "# pass 1", "# pass 0").replace("# todo 0", "# todo 1")
        result, row = self.run_fixture(tap, code=0)
        self.assertEqual(row["status"], "INCOMPLETE")
        self.write_ledger(entry(case="retained join", kind="case-not-executed", messagePrefix="# TODO retained"))
        result, row = self.run_fixture(tap, code=0)
        self.assertEqual(row["status"], runner.DECLARED)
        self.assertEqual(row["ledger"]["declaredNotExecuted"], [{"case": "retained join", "id": "L-retained join"}])


class PopulationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / "tests").mkdir()
        (self.root / "tests/probe.test.cjs").write_text("//\n")
        (self.root / "tests/extra.cjs").write_text("//\n")

    def manifest(self, **extra):
        value = {"schema": runner.POPULATION_SCHEMA, "commands": [
            {"name": "extra", "argv": ["node", "tests/extra.cjs"], "protocol": "auto", "covers": ["tests/extra.cjs"],
             "inputs": ["tests/extra.cjs"]}], "modules": [], "exclusions": [],
            "nativeTestGlob": ["tests/probe.test.cjs"]}
        value.update(extra)
        (self.root / runner.POPULATION_FILE).write_text(json.dumps(value))

    def errors(self):
        with patch.object(runner, "NAMED", []), patch.object(runner, "INSTRUMENT", None):
            manifest, errors = runner.load_population(self.root)
            if manifest is None:
                return errors
            return errors + runner.census(self.root, runner.build_plan(self.root, None, None, manifest), manifest)

    def test_g10_registered_population_has_no_census_error(self):
        self.manifest()
        self.assertEqual(self.errors(), [])
        # Keep the registered unittest denominator while extending this census control.
        self.check_row_population()

    def check_row_population(self):
        path = "tests/extra.cjs"
        selected_names = [line.split(" - ", 1)[1] for line in RAIN_TAP.splitlines() if line.startswith("ok ")]
        instrument = "".join(f"test('{name}', () => {{}});\n" for name in selected_names)
        instrument += ("later('R40-D1 fixed spawn columns', () => {});\n"
                       "later('R40-D2 rate changes geometry', () => {});\n"
                       "later('R40-D12 Sun ownership', () => {});\n")
        declarations = [
            {"row": row, "reason": "controlled scope boundary", "owner": owner, "phase": phase}
            for row, owner, phase in (("R40-D1", "R0040", "3"), ("R40-D2", "R0040", "3"),
                                      ("R40-D12", "Sun work order", "unassigned"))
        ]
        command = {"name": "extra", "argv": ["node", path], "covers": [path], "inputs": [path], "protocol": "auto"}
        helper = "tools/cp9/row_inventory.cjs"
        (self.root / helper).parent.mkdir(parents=True)
        (self.root / helper).write_bytes(ROW_HELPER_PATH.read_bytes())
        scoped = dict(command, inputs=[path, helper], rowInventory=path, outOfPopulationCases=declarations)
        counts = {"tests": 9, "pass": 9, "fail": 0, "cancelled": 0, "skipped": 0, "todo": 0}

        def replay(label, source, spec, tap, *, cancelled=False):
            (self.root / path).write_text(source, encoding="utf-8")
            self.manifest(commands=[spec])

            def child(argv, **kwargs):
                if argv[:3] == ["node", "--expose-internals", "--eval"]:
                    return RUN_CHILD(argv, **kwargs)
                self.assertEqual(argv, spec["argv"])
                kwargs["stdout"].write(tap)
                if cancelled:
                    raise KeyboardInterrupt
                return subprocess.CompletedProcess(argv, 0)

            out = self.root / label
            with patch.object(runner.subprocess, "run", side_effect=child), \
                    patch.object(runner, "source_identity", return_value={"head": None}), \
                    patch.object(runner, "host_identity", return_value={}), \
                    contextlib.redirect_stdout(io.StringIO()):
                result = runner.run(self.root, out, selected=["extra"])
            self.assertEqual(json.loads((out / "results.json").read_text(encoding="utf-8")), result)
            return result, result["commands"][0]

        baseline, ordinary = replay("baseline", instrument, command, RAIN_TAP)
        self.assertEqual((baseline["verdict"], ordinary["counts"], baseline["ledger"]["declared"]),
                         ("PASS", counts, []))
        scope_fields = {"outOfPopulationCases", "outOfPopulationCount", "outOfPopulationReason"}
        self.assertTrue(scope_fields.isdisjoint(ordinary))
        with self.subTest(scope="recorded output"):
            result, row = replay("recorded", instrument, scoped, RAIN_TAP)
            self.assertEqual((result["verdict"], row["counts"], row["ledger"]),
                             (baseline["verdict"], ordinary["counts"], ordinary["ledger"]))
            self.assertEqual(row.get("outOfPopulationCases"), declarations)
            self.assertEqual(row.get("outOfPopulationCount"), 3)
            self.assertNotIn("outOfPopulationReason", row)
        controls = [
            ("undeclared", instrument, dict(scoped, outOfPopulationCases=declarations[1:]), "undeclared row R40-D1"),
            ("overlap", instrument, dict(scoped, outOfPopulationCases=declarations + [
                dict(declarations[0], row="R40-D3")]), "reported out-of-population row R40-D3"),
            ("missing", instrument.replace("later('R40-D12 Sun ownership', () => {});\n", ""), scoped,
             "declared row R40-D12 is absent from instrument"),
            ("duplicate", instrument, dict(scoped, outOfPopulationCases=declarations + declarations[:1]),
             "duplicate out-of-population row R40-D1"),
            ("malformed-source", instrument + "later(computedName, () => {});\n", scoped, "literal row registration"),
            ("inline-registration", instrument + "if (phase3) later('R40-D13 hidden', () => {});\n", scoped,
             "literal row registration"),
            ("new-row", instrument + "later('R40-D13 new case', () => {});\n", scoped, "undeclared row R40-D13"),
        ]
        d1 = "later('R40-D1 fixed spawn columns', () => {});"
        for label, comment in (("block", f"/*\n{d1}\n*/"), ("line", "// " + d1)):
            controls.append((f"D1-{label}-comment", instrument.replace(d1, comment), scoped,
                             "declared row R40-D1 is absent from instrument"))
        for label, source, entry, message in controls:
            with self.subTest(scope=label):
                result, row = replay(label, source, entry, RAIN_TAP)
                self.assertEqual((result["verdict"], row["status"], row["counts"]), ("FAIL", "FAIL", counts))
                self.assertIn(message, row["reason"])
                self.assertEqual(result["ledger"]["declared"], [])
        wrappers = [
            ("phase4", "const phase4=()=>{}; phase4('R40-D13 gated off');\n"),
            ("phase4", 'const phase4 = () => {};\nconst hidden = phase4(\n  "R40-D13 gated off");\n'),
            ("phase4.register", "const phase4 = {register() {}};\nphase4.register('R40-D13 gated off');\n"),
            ("(phase4)", "const phase4=()=>{}; (phase4)(/* first row */ 'R40-D13 gated off');\n"),
            ("phase4()", "const phase4=()=>()=>{}; phase4()('R40-D13 gated off');\n"),
            ("phase4", 'const explanation = `text ${`nested ${phase4("R40-D13 actual call")}`} text`;\n'),
            ("phase4?.register", 'phase4?.register?.("R40-D13 optional call");\n'),
        ]
        for index, (wrapper, registration) in enumerate(wrappers):
            with self.subTest(scope="unrecognised wrapper", registration=registration):
                result, row = replay(f"wrapper-{index}", instrument + registration, scoped, RAIN_TAP)
                self.assertEqual((result["verdict"], row["status"], row["counts"]), ("FAIL", "FAIL", counts))
                self.assertIn("R40-D13", row["rowPopulationError"])
                self.assertIn(wrapper, row["rowPopulationError"])
        with self.subTest(scope="unclassifiable source"):
            result, row = replay("invalid-source", instrument + "const malformed = /[;\n", scoped, RAIN_TAP)
            self.assertEqual((result["verdict"], row["status"], row["counts"]), ("FAIL", "FAIL", counts))
            self.assertIn("cannot parse row inventory source", row["rowPopulationError"])
            self.assertIsNone(row["outOfPopulationCases"])

        families = (
            '/* "string // in comment"\nCALL\n*/',
            '// "string /* in line comment" CALL',
            'const inert = "string with // and /* and CALL";',
            'const inert = `template with \\` and \\${ CALL\n${`nested ${"/* // */"}`}\nCALL\n`;',
            r"const inert = /[/'\x60]CALL/u;",
            "if (true) /CALL/.test('');",
            "const total = (6 + 2) / 4; const inert = /CALL/;",
            'const inert = `${{value: /CALL/.source}.value} CALL`;',
        )
        for seed in range(40):
            rng = random.Random(seed)
            row_id = f"R40-D{rng.randrange(100, 10000)}"
            marker = rng.choice(("//", "/*", "/* // */", "' //", '" /*'))
            live_title = f"{selected_names[0]} {marker} seed-{seed}"
            encoded_title = json.dumps(live_title) if seed % 2 else "'" + live_title.replace("'", "\\'") + "'"
            source = instrument.replace("'" + selected_names[0] + "'", encoded_title)
            fake = f"later('{row_id} ghost', stub);"
            inert = families[seed % len(families)]
            source = inert.replace("CALL", fake) + "\n" + source
            with self.subTest(scope="lexical variant", seed=seed):
                result, row = replay(f"seed-{seed}", source, scoped, RAIN_TAP.replace(selected_names[0], live_title))
                self.assertEqual((result["verdict"], row["counts"], row.get("outOfPopulationCases")),
                                 ("PASS", counts, declarations), row["reason"])
        with self.subTest(scope="live Node TAP title escaping"):
            source = (r"""const test = require('node:test');
test('R40-D3 live // and /* with quote \' and \\ and # inside', () => {});
""")
            tap = RUN_CHILD(["node", "--test-reporter=tap", "-e", source], check=True,
                            capture_output=True, encoding="utf-8", timeout=10).stdout
            self.assertIn(r"ok 1 - R40-D3 live // and /* with quote ' and \\ and \# inside", tap)
            result, row = replay("tap-escaping", source, dict(scoped, outOfPopulationCases=[]), tap)
            self.assertEqual((result["verdict"], row["counts"]["pass"], row.get("outOfPopulationCases")),
                             ("PASS", 1, []), row["reason"])
        unfinished = RAIN_TAP.removesuffix("# todo 0\n")
        cancelled_tap = RAIN_TAP.replace("ok 9 - ", "not ok 9 - ").replace("# pass 9", "# pass 8").replace(
            "# cancelled 0", "# cancelled 1")
        terminals = [
            ("incomplete TAP", unfinished, False, "missing/ambiguous TAP totals"),
            ("cancelled TAP", cancelled_tap, False, "cancelled"),
            ("cancelled invocation", "", True, "cancelled"),
        ]
        for label, tap, cancelled, reason in terminals:
            with self.subTest(scope=label):
                result, row = replay(label, instrument, scoped, tap, cancelled=cancelled)
                ordinary_result, ordinary = replay(label + " ordinary", instrument, command, tap, cancelled=cancelled)
                self.assertEqual((result["verdict"], row["status"], row["counts"], row["execution"]),
                                 ("INCOMPLETE", "INCOMPLETE", ordinary["counts"], ordinary["execution"]))
                self.assertEqual(result["verdict"], ordinary_result["verdict"])
                self.assertTrue(scope_fields.isdisjoint(ordinary))
                self.assertTrue(scope_fields.issubset(row))
                self.assertIsNone(row["outOfPopulationCases"])
                self.assertIsNone(row["outOfPopulationCount"])
                self.assertIn(reason, row["outOfPopulationReason"])
        with self.subTest(scope="selected row skipped"):
            tap = RAIN_TAP.replace(selected_names[0], selected_names[0] + " # SKIP fixture")
            tap = tap.replace("# pass 9", "# pass 8").replace("# skipped 0", "# skipped 1")
            result, row = replay("skipped", instrument, scoped, tap)
            self.assertEqual(result["verdict"], "FAIL")
            self.assertIn("undeclared row R40-D3", row["reason"])
            self.assertEqual(row["counts"], dict(counts, **{"pass": 8, "skipped": 1}))

    def scoped_node(self, source):
        path = "tests/extra.cjs"
        helper = "tools/cp9/row_inventory.cjs"
        (self.root / path).write_bytes(source)
        (self.root / helper).parent.mkdir(parents=True, exist_ok=True)
        (self.root / helper).write_bytes(ROW_HELPER_PATH.read_bytes())
        return ("alpha", ("node", "--test-reporter=tap", path), (path, helper), "auto", None,
                {"rowInventory": path, "outOfPopulationCases": []})

    def test_scoped_parser_must_be_bound_and_match_the_executed_helper(self):
        spec = self.scoped_node(b"const test = require('node:test');\ntest('R40-D3 live', () => {});\n")
        helper = self.root / spec[2][1]
        good = runner.execute_command(self.root, self.root, spec, 10)
        self.assertEqual((good["status"], good.get("outOfPopulationCases")), ("PASS", []), good["reason"])
        self.assertEqual(good["setup"]["files"][1]["sha256"], runner.digest(ROW_HELPER_PATH))

        missing_input = spec[:2] + (spec[2][:1],) + spec[3:]
        unbound = runner.execute_command(self.root, self.root, missing_input, 10)
        with self.subTest(binding="missing"):
            self.assertEqual(unbound["status"], "INCOMPLETE")
            self.assertEqual(unbound["execution"]["state"], "not-started")
            self.assertRegex(unbound["reason"], "row inventory parser.*bound input")
            self.assertIsNone(unbound["outOfPopulationCases"])
            self.assertEqual(unbound["outOfPopulationReason"], unbound["setup"]["reason"])
            self.assertNotIn("rowPopulationError", unbound)

        helper.write_bytes(b"process.exit(1);\n")
        mismatched = runner.execute_command(self.root, self.root, spec, 10)
        with self.subTest(binding="different bytes"):
            self.assertEqual(mismatched["setup"]["files"][1]["sha256"], runner.digest(helper))
            self.assertEqual(mismatched["status"], "INCOMPLETE")
            self.assertEqual(mismatched["execution"]["state"], "not-started")
            self.assertRegex(mismatched["reason"], "row inventory parser.*does not match")
            self.assertIsNone(mismatched["outOfPopulationCases"])
            self.assertEqual(mismatched["outOfPopulationReason"], mismatched["setup"]["reason"])
            self.assertNotIn("rowPopulationError", mismatched)

    def test_scoped_parser_refuses_source_changed_after_child_exit(self):
        visible = b"const test = require('node:test');\nconst later = () => {};\ntest('R40-D3 visible', () => {});\n"
        omitted = b"later('R40-D1 omitted', () => {});\n"
        classify = runner.classify_output
        for before, change in ((visible, False), (visible, True), (visible + omitted, False)):
            with self.subTest(declared_in_setup=before != visible, edited=change):
                spec = self.scoped_node(before)
                path = self.root / spec[2][0]
                spec[5]["outOfPopulationCases"] = [
                    {"row": "R40-D1", "reason": "controlled omission", "owner": "R0040", "phase": "later"}]

                def classify_then_edit(text, protocol):
                    result = classify(text, protocol)
                    if change:
                        path.write_bytes(visible + omitted)
                    return result

                with patch.object(runner, "classify_output", side_effect=classify_then_edit):
                    row = runner.execute_command(self.root, self.root, spec, 10)
                self.assertEqual(row["setup"]["files"][0]["sha256"], hashlib.sha256(before).hexdigest())
                self.assertEqual((row["execution"]["returnCode"], row["counts"]["pass"]), (0, 1))
                if before == visible:
                    self.assertEqual((row["status"], row["outOfPopulationCases"]), ("FAIL", None))
                    self.assertIn("changed since setup" if change else "absent from instrument", row["rowPopulationError"])
                else:
                    self.assertEqual((row["status"], row["outOfPopulationCases"]), ("PASS", spec[5]["outOfPopulationCases"]))

    def test_scoped_parser_cannot_execute_helper_bytes_other_than_the_bound_snapshot(self):
        spec = self.scoped_node(b"const test = require('node:test');\ntest('R40-D3 \\uD800', () => {});\n")
        bound = (self.root / spec[2][1]).read_bytes()
        anchor = b"title.toWellFormed()"
        self.assertEqual(bound.count(anchor), 1)
        older = bound.replace(anchor, b"title")
        helper = self.root / "runner-helper.cjs"
        classify = runner.classify_output

        for edit in ("none", "after child exit", "at parser launch"):
            with self.subTest(edit=edit):
                helper.write_bytes(bound)

                def classify_then_edit(text, protocol):
                    output = classify(text, protocol)
                    if edit == "after child exit":
                        helper.write_bytes(older)
                    return output

                def launch(argv, **kwargs):
                    if edit == "at parser launch" and argv[:2] == ["node", "--expose-internals"]:
                        helper.write_bytes(older)
                    return RUN_CHILD(argv, **kwargs)

                with patch.object(runner, "ROW_INVENTORY_HELPER", helper), \
                        patch.object(runner, "classify_output", side_effect=classify_then_edit), \
                        patch.object(runner.subprocess, "run", side_effect=launch):
                    row = runner.execute_command(self.root, self.root, spec, 10)
                self.assertEqual(row["setup"]["files"][1]["sha256"], hashlib.sha256(bound).hexdigest())
                self.assertEqual((row["execution"]["returnCode"], row["counts"]["pass"]), (0, 1))
                self.assertEqual(helper.read_bytes(), bound if edit == "none" else older)
                if edit == "after child exit":
                    self.assertEqual((row["status"], row["outOfPopulationCases"]), ("FAIL", None))
                    self.assertIn("parser changed since setup", row["rowPopulationError"])
                else:
                    self.assertEqual((row["status"], row["outOfPopulationCases"]), ("PASS", []), row["reason"])

    def test_actual_cancelled_tap_never_earns_a_case_declaration(self):
        spec = self.scoped_node(b"const test = require('node:test');\n"
                                b"test('R40-D3 cancelled', {signal: AbortSignal.abort()}, () => {});\n")
        row = runner.execute_command(self.root, self.root, spec, 10)
        self.assertEqual(row["execution"], {"state": "exited", "returnCode": 1})
        self.assertEqual(row["counts"], {"tests": 1, "pass": 0, "fail": 0, "cancelled": 1, "skipped": 0, "todo": 0})
        self.assertIn("This operation was aborted", (self.root / row["log"]).read_text(encoding="utf-8"))
        self.assertIsNone(row["outOfPopulationCases"])
        self.assertIn("cancelled cases", row["outOfPopulationReason"])
        declaration = entry(case="R40-D3 cancelled", message="This operation was aborted")
        row = runner.adjudicate(row, self.root, [declaration], {})
        self.assertEqual((row["status"], row["ledger"]["expectedFail"], row["ledger"]["notAdjudicated"]),
                         ("FAIL", [], [declaration["id"]]))

    def test_reconciliation_interrupt_preserves_exit_and_stops_later_launches(self):
        alpha = self.scoped_node(b"const test = require('node:test');\n"
                                 b"test('R40-D3 failing', () => { throw new Error('controlled red'); });\n")
        beta = ("beta", alpha[1], alpha[2], "auto", None)
        declarations = [entry(case="R40-D3 failing", message="controlled red")]
        out = self.root / "interrupted"
        # Use a real child exit, then inject one interruption at the post-exit launch.
        with patch.object(runner, "build_plan", return_value=[alpha, beta]), \
                patch.object(runner, "census", return_value=[]), \
                patch.object(runner, "load_ledger", return_value=(declarations, [], [])), \
                patch.object(runner, "read_row_registrations", side_effect=KeyboardInterrupt), \
                contextlib.redirect_stdout(io.StringIO()):
            try:
                result = runner.run(self.root, out)
            except KeyboardInterrupt:
                self.fail("post-exit parser interruption escaped before a terminal receipt")
        self.assertEqual(json.loads((out / "results.json").read_text(encoding="utf-8")), result)
        row, later = result["commands"]
        self.assertEqual((result["verdict"], row["status"]), ("INCOMPLETE", "INCOMPLETE"))
        self.assertEqual((row["exitCode"], row["execution"]), (1, {"state": "exited", "returnCode": 1}))
        self.assertEqual(row["counts"], {"tests": 1, "pass": 0, "fail": 1, "cancelled": 0, "skipped": 0, "todo": 0})
        self.assertIn("controlled red", (out / row["log"]).read_text(encoding="utf-8"))
        self.assertTrue(row["interrupted"])
        self.assertIsNone(row["outOfPopulationCases"])
        self.assertIsNone(row["outOfPopulationCount"])
        self.assertIn("classification cancelled", row["outOfPopulationReason"])
        self.assertEqual(row["ledger"]["expectedFail"], [])
        self.assertEqual(row["ledger"]["notAdjudicated"], [declarations[0]["id"]])
        self.assertEqual(result["ledger"]["declared"], [])
        self.assertEqual(later["execution"]["state"], "not-started")
        self.assertIn("not launched after alpha", later["reason"])

    def test_ledger_interrupt_preserves_exit_and_discards_scope_and_partial_credit(self):
        extract = runner.extract_cases
        declarations = [entry(case="R40-D3 first", message="controlled first"),
                        entry(case="R40-D4 second", message="controlled second")]

        class InterruptOnMatch(str):
            def startswith(self, *args):
                raise KeyboardInterrupt

        def interrupt_at_ledger(text, output, *, exact_tap_names=False):
            cases = extract(text, output, exact_tap_names=exact_tap_names)
            if exact_tap_names:
                return cases  # The scope extraction completes first.
            if failure:
                cases[1]["message"] = InterruptOnMatch(cases[1]["message"])
                return cases  # Interrupt only after the first case matched.
            raise KeyboardInterrupt

        for failure in (False, True):
            with self.subTest(failure=failure):
                calls = []
                for number, title in ((3, "first"), (4, "second")):
                    body = f"throw new Error('controlled {title}');" if failure else ""
                    calls.append(f"test('R40-D{number} {title}', () => {{ {body} }});\n")
                alpha = self.scoped_node(("const test = require('node:test');\n" + "".join(calls)).encode())
                beta = ("beta", alpha[1], alpha[2], "auto", None)
                out = self.root / f"ledger-interrupted-{failure}"
                with patch.object(runner, "build_plan", return_value=[alpha, beta]), \
                        patch.object(runner, "census", return_value=[]), \
                        patch.object(runner, "load_ledger", return_value=(declarations, [], [])), \
                        patch.object(runner, "extract_cases", side_effect=interrupt_at_ledger), \
                        contextlib.redirect_stdout(io.StringIO()):
                    try:
                        result = runner.run(self.root, out)
                    except KeyboardInterrupt:
                        persisted = json.loads((out / "results.json").read_text(encoding="utf-8"))
                        self.fail(f"ledger interruption escaped with {persisted['status']}, "
                                  f"{len(persisted['commands'])} terminal rows")
                self.assertEqual(json.loads((out / "results.json").read_text(encoding="utf-8")), result)
                row, later = result["commands"]
                self.assertEqual((result["verdict"], row["status"]), ("INCOMPLETE", "INCOMPLETE"))
                self.assertEqual(row["exitCode"], int(failure))
                self.assertEqual(row["execution"], {"state": "exited", "returnCode": int(failure)})
                self.assertEqual((row["counts"]["pass"], row["counts"]["fail"]), (0, 2) if failure else (2, 0))
                self.assertEqual(row["counts"], row["output"]["counts"])
                self.assertIn("R40-D4 second", (out / row["log"]).read_text(encoding="utf-8"))
                self.assertTrue(row["interrupted"])
                self.assertIsNone(row["outOfPopulationCases"])
                self.assertIsNone(row["outOfPopulationCount"])
                self.assertIn("classification cancelled", row["outOfPopulationReason"])
                self.assertEqual(row["ledger"]["expectedFail"], [])
                self.assertEqual(row["ledger"]["notAdjudicated"], [item["id"] for item in declarations])
                self.assertEqual(result["ledger"]["declared"], [])
                self.assertEqual(later["execution"]["state"], "not-started")
                self.assertIn("not launched after alpha", later["reason"])

    def test_scoped_parser_preserves_real_crlf_source_and_exact_tap_titles(self):
        controls = [
            (b"test('R40-D3 \\\r\ncontinued', () => {});\r\n", "R40-D3 continued"),
            (b"test('R40-D3 trailing ', () => {});\n", "R40-D3 trailing "),
        ]
        for source, title in controls:
            with self.subTest(title=title):
                spec = self.scoped_node(b"const test = require('node:test');\r\n" + source)
                row = runner.execute_command(self.root, self.root, spec, 10)
                raw = (self.root / row["log"]).read_text(encoding="utf-8")
                self.assertIn(f"ok 1 - {title}\n", raw)
                self.assertEqual(row["execution"]["returnCode"], 0)
                self.assertEqual((row["status"], row.get("outOfPopulationCases")), ("PASS", []), row["reason"])
                self.assertEqual(runner.extract_cases(raw, row["output"])[0]["name"], title.strip())

    def test_scoped_title_matches_utf8_tap_for_lone_and_paired_surrogates(self):
        source = (b"const test = require('node:test');\n"
                  b"test('R40-D3 high \\uD800 low \\uDFFF pair \\uD83D\\uDE00', () => {});\n")
        spec = self.scoped_node(source)
        row = runner.execute_command(self.root, self.root, spec, 10)
        raw = (self.root / row["log"]).read_text(encoding="utf-8")
        self.assertEqual(row["execution"], {"state": "exited", "returnCode": 0})
        self.assertIn("ok 1 - R40-D3 high \ufffd low \ufffd pair \U0001f600\n", raw)
        self.assertEqual((row["status"], row["outOfPopulationCases"]), ("PASS", []), row["reason"])

    def test_g10_new_unregistered_instrument_is_a_setup_error(self):
        self.manifest()
        for path in ("tests/new-instrument.cjs", "tests/real-sky/new.test.mjs", "tests/real-sky/new_test.py"):
            with self.subTest(path=path):
                (self.root / path).parent.mkdir(exist_ok=True)
                (self.root / path).write_text("//\n")
                self.assertTrue(any(path in error for error in self.errors()))
                (self.root / path).unlink()

    def test_g10_unregistered_instrument_makes_the_whole_run_incomplete(self):
        self.manifest(commands=[])

        def child(command, **kwargs):
            kwargs["stdout"].write(TAP_PASS.replace("glob case", "probe"))
            return subprocess.CompletedProcess(command, 0)

        with patch.object(runner, "NAMED", []), patch.object(runner, "INSTRUMENT", None), \
                patch.object(runner, "source_identity", return_value={"head": None, "workingChanges": []}), \
                patch.object(runner, "host_identity", return_value={"node": "controlled"}), \
                patch.object(runner.subprocess, "run", side_effect=child), contextlib.redirect_stdout(io.StringIO()):
            result = runner.run(self.root, self.root / "receipt")
        self.assertEqual(result["commands"][0]["status"], "PASS")
        self.assertEqual(result["status"], "INCOMPLETE")
        self.assertTrue(any("tests/extra.cjs" in error for error in result["setupErrors"]))

    def test_g10_deleted_or_unlisted_glob_member_is_a_setup_error(self):
        self.manifest()
        self.assertEqual(self.errors(), [])
        (self.root / "tests/probe.test.cjs").unlink()
        self.assertTrue(any("registered glob member missing: tests/probe.test.cjs" in error for error in self.errors()))
        (self.root / "tests/probe.test.cjs").write_text("//\n")
        (self.root / "tests/added.test.cjs").write_text("//\n")
        self.assertTrue(any("glob member not registered in nativeTestGlob: tests/added.test.cjs" in error for error in self.errors()))
        self.manifest(nativeTestGlob=None)
        self.assertTrue(any("must list nativeTestGlob" in error for error in self.errors()))

    def test_g10_module_or_exclusion_needs_reason_owner_and_an_existing_path(self):
        self.manifest(exclusions=[{"path": "tests/extra.cjs", "reason": "controlled"}])
        self.assertTrue(any("owner" in error for error in self.errors()))
        self.manifest(modules=[{"path": "tests/missing.cjs", "reason": "controlled"}])
        self.assertTrue(any("does not exist" in error for error in self.errors()))

    def test_repository_shaped_root_requires_the_manifest(self):
        (self.root / "tools/cp9").mkdir(parents=True)
        (self.root / "tools/cp9/run_native_regressions.py").write_text("#\n")
        self.assertTrue(any("population manifest missing" in error for error in self.errors()))

    def test_case_lines_require_the_declared_population(self):
        complete = runner.classify_extended("PASS a\nFAIL b :: msg\n", "case-lines", {"expectedCases": 2})
        self.assertEqual((complete["status"], complete["complete"]), ("FAIL", True))
        short = runner.classify_extended("PASS a\n", "case-lines", {"expectedCases": 2})
        self.assertEqual((short["status"], short["complete"]), ("INCOMPLETE", False))

    def test_unittest_cases_names_failures_errors_and_skips(self):
        log = "\n".join([
            "test_a (pkg.Case.test_a) ... ok", "test_b (pkg.Case.test_b) ... FAIL", "test_c (pkg.Case.test_c) ... ERROR",
            "test_d (pkg.Case.test_d) ... skipped 'no runtime'", "",
            "=" * 70, "FAIL: test_b (pkg.Case.test_b)", "-" * 70, "Traceback (most recent call last):",
            '  File "x.py", line 1, in test_b', "AssertionError: 1 != 2", "",
            "=" * 70, "ERROR: test_c (pkg.Case.test_c)", "-" * 70, "Traceback (most recent call last):",
            "OSError: [WinError 1314] privilege", "", "-" * 70, "Ran 4 tests in 0.010s", "", "FAILED (failures=1, errors=1, skipped=1)", ""])
        cases, complete = runner.unittest_cases(log)
        self.assertTrue(complete)
        self.assertEqual({case["name"]: (case["state"], case["message"]) for case in cases}, {
            "test_a (pkg.Case.test_a)": ("pass", ""), "test_b (pkg.Case.test_b)": ("fail", "AssertionError: 1 != 2"),
            "test_c (pkg.Case.test_c)": ("fail", "OSError: [WinError 1314] privilege"),
            "test_d (pkg.Case.test_d)": ("not-executed", "'no runtime'")})
        _, complete = runner.unittest_cases(log.replace("FAILED (failures=1, errors=1, skipped=1)", "FAILED (failures=2, errors=1, skipped=1)"))
        self.assertFalse(complete)

    def test_unittest_accepts_described_verbose_observations(self):
        log = "\n".join([
            "test_a (pkg.Case.test_a)", "A documented pass. ... ok",
            "test_b (pkg.Case.test_b)", "A documented failure. ... FAIL",
            "test_c (pkg.Case.test_c)", "A documented skip. ... skipped 'optional'", "",
            "=" * 70, "FAIL: test_b (pkg.Case.test_b)", "A documented failure.", "-" * 70,
            "AssertionError: red", "", "-" * 70, "Ran 3 tests in 0.010s", "", "FAILED (failures=1, skipped=1)", "",
        ])
        cases, complete = runner.unittest_cases(log)
        self.assertTrue(complete)
        self.assertEqual({case["name"]: (case["state"], case["message"]) for case in cases}, {
            "test_a (pkg.Case.test_a)": ("pass", ""), "test_b (pkg.Case.test_b)": ("fail", "AssertionError: red"),
            "test_c (pkg.Case.test_c)": ("not-executed", "'optional'"),
        })


    def test_unittest_expected_failure_cannot_pass(self):
        for outcome in ("expected failure", "ok"):
            with self.subTest(outcome=outcome):
                text = f"test_beta (suite.C.test_beta) ... {outcome}\n\nRan 1 test in 0.001s\n\nOK (expected failures=1)\n"
                output = runner.classify_extended(text, "unittest-cases", {})
                self.assertEqual(output["status"], "INCOMPLETE")
                self.assertFalse(output["complete"])
                self.assertEqual(output["counts"]["passCases"], 0)

    def test_unittest_missing_named_observation_cannot_pass(self):
        alpha = "test_alpha (suite.C.test_alpha) ... ok\n"
        for beta in ("", "test_beta (suite.C.test_beta) ... \n"):
            with self.subTest(beta=beta):
                text = alpha + beta + "\nRan 2 tests in 0.001s\n\nOK\n"
                output = runner.classify_extended(text, "unittest-cases", {})
                self.assertEqual(output["status"], "INCOMPLETE")
                self.assertFalse(output["complete"])
                self.assertEqual([case["name"] for case in output["cases"]], ["test_alpha (suite.C.test_alpha)"])

    def test_unittest_observed_unfinished_start_cannot_pass_with_a_smaller_footer(self):
        alpha = "test_alpha (suite.C.test_alpha) ... ok\n"
        controls = [
            (alpha + "test_beta (suite.C.test_beta) ... \n", "1 test"),
            (alpha + "test_beta (suite.C.test_beta)\nAn unfinished description. ... \n", "1 test"),
            ("test_alpha (suite.C.test_alpha) ... \n" + alpha, "2 tests"),
        ]
        for observations, footer in controls:
            with self.subTest(observations=observations, footer=footer):
                text = observations + f"Ran {footer} in 0.01s\nOK\n"
                output = runner.classify_extended(text, "unittest-cases", {})
                self.assertEqual((output["status"], output["complete"], output["counts"]["passCases"]),
                                 ("INCOMPLETE", False, 1))

    def test_unittest_footer_cannot_certify_later_observations(self):
        child = RUN_CHILD([sys.executable, "-B", "-c", """
import sys
import unittest

class Fixture(unittest.TestCase):
    def test_done(self):
        pass

    def test_pending(self):
        sys.exit(0)

run = unittest.TextTestRunner(verbosity=2)
run.run(unittest.TestSuite([Fixture('test_done')]))
print('trailing diagnostic', file=sys.stderr)
run.run(unittest.TestSuite([Fixture('test_pending')]))
"""], capture_output=True, encoding="utf-8", timeout=10)
        self.assertEqual(child.returncode, 0)
        complete, start, _ = child.stderr.partition("test_pending (__main__.Fixture.test_pending) ... ")
        self.assertTrue(start, child.stderr)
        self.assertEqual(runner.classify_extended(complete, "unittest-cases", {})["status"], "PASS")
        footer = complete.index("\nOK\n")
        controls = {
            "unfinished second suite": child.stderr,
            "later outcome": complete + start + "ok\n",
            "later subtest outcome": complete + "  " + start.replace(" ... ", " (part=1) ... ") + "FAIL\n",
            "later failure block": complete + "=" * 70 + "\nFAIL: " + start.rstrip(" .") + "\n" + "-" * 70 + "\n",
            "later fixture error block": complete + "=" * 70 + "\nERROR: setUpClass (__main__.Fixture)\n",
            "observation inside footer": complete[:footer] + "\n" + start + "\n" + complete[footer:],
            "reversed footer": complete.replace("Ran 1 test", "OK\n\nRan 1 test").replace("\nOK\ntrailing", "\ntrailing"),
        }
        for label, transcript in controls.items():
            with self.subTest(label=label):
                output = runner.classify_extended(transcript, "unittest-cases", {})
                self.assertEqual((output["status"], output["complete"]), ("INCOMPLETE", False))

    def test_unittest_routes_refuse_new_test_and_fixture_observations_after_footer(self):
        first = """
import os
import sys
import unittest

class Healthy(unittest.TestCase):
    def test_done(self):
        pass

runner = unittest.TextTestRunner(verbosity=2)
runner.run(unittest.TestSuite([Healthy('test_done')]))
print('trailing diagnostic', file=sys.stderr, flush=True)
"""
        late_test = """
class Pending(unittest.TestCase):
    def test_pending(self):
        os._exit(0)

runner.run(unittest.TestSuite([Pending('test_pending')]))
"""
        late_fixture = """
class Broken(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raise ValueError('controlled fixture failure')

    def test_never(self):
        pass

class Stop(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os._exit(0)

    def test_never(self):
        pass

runner.run(unittest.TestSuite([Broken('test_never'), Stop('test_never')]))
"""
        for code, observation in (("", "trailing diagnostic"), (late_test, "test_pending (__main__.Pending.test_pending) ... "),
                                  (late_fixture, "setUpClass (__main__.Broken) ... ERROR")):
            child = RUN_CHILD([sys.executable, "-B", "-c", first + code],
                              capture_output=True, encoding="utf-8", timeout=10)
            self.assertEqual(child.returncode, 0, child.stderr)
            self.assertIn(observation, child.stderr)
            self.assertEqual(child.stderr.count("Ran 1 test"), 1)
            for protocol, classify in (("unittest", lambda: runner.classify_output(child.stderr, "unittest")),
                                       ("unittest-cases", lambda: runner.classify_extended(child.stderr, "unittest-cases", {}))):
                with self.subTest(protocol=protocol, observation=observation):
                    output = classify()
                    self.assertEqual(output["format"], protocol)
                    self.assertEqual(output["status"], "INCOMPLETE" if code else "PASS")
                    if not code:
                        self.assertEqual(output["counts"]["tests" if protocol == "unittest" else "passCases"], 1)

    def test_unittest_routes_refuse_late_default_and_custom_loader_methods(self):
        script = """
import os
import unittest

class Healthy(unittest.TestCase):
    def test_done(self):
        pass

class Default(unittest.TestCase):
    def runTest(self):
        os._exit(0)

class Custom(unittest.TestCase):
    def check_pending(self):
        os._exit(0)

def local_suite():
    class Local(unittest.TestCase):
        def test_pending(self):
            os._exit(0)
    return unittest.TestLoader().loadTestsFromTestCase(Local)

def pending():
    os._exit(0)

text_runner = unittest.TextTestRunner(verbosity=2)
loader = unittest.TestLoader()
text_runner.run(loader.loadTestsFromTestCase(Healthy))
print('trailing diagnostic', file=text_runner.stream, flush=True)
if __MODE__ == 'default':
    text_runner.run(loader.loadTestsFromTestCase(Default))
elif __MODE__ == 'custom':
    loader.testMethodPrefix = 'check_'
    text_runner.run(loader.loadTestsFromTestCase(Custom))
elif __MODE__ == 'local':
    text_runner.run(local_suite())
elif __MODE__ == 'function':
    text_runner.run(unittest.TestSuite([unittest.FunctionTestCase(pending)]))
"""
        for mode, start in (("healthy", ""), ("default", "runTest (__main__.Default.runTest) ... "),
                            ("custom", "check_pending (__main__.Custom.check_pending) ... "),
                            ("local", "test_pending (__main__.local_suite.<locals>.Local.test_pending) ... "),
                            ("function", "unittest.case.FunctionTestCase (pending) ... ")):
            child = RUN_CHILD([sys.executable, "-B", "-c", script.replace("__MODE__", repr(mode))],
                              capture_output=True, encoding="utf-8", timeout=10)
            self.assertEqual(child.returncode, 0, child.stderr)
            self.assertIn("OK\ntrailing diagnostic\n" + start, child.stderr)
            outputs = [runner.classify_output(child.stderr, "unittest"),
                       runner.classify_extended(child.stderr, "unittest-cases", {})]
            for output in outputs:
                with self.subTest(mode=mode, protocol=output["format"]):
                    self.assertEqual(output["status"], "INCOMPLETE" if start else "PASS")
                    if output["format"] == "unittest-cases":
                        self.assertEqual(output["complete"], not start)

    def test_unittest_multiple_failed_subtests_resolve_one_described_parent(self):
        with tempfile.TemporaryDirectory(dir=self.root) as directory:
            fixture = Path(directory) / "subtests.py"
            fixture.write_text(
                'import unittest\n'
                'class Fixture(unittest.TestCase):\n'
                '    def test_parent(self):\n'
                '        """A description shared by the parent and its subtests."""\n'
                '        for part in range(2):\n'
                '            with self.subTest(part=part):\n'
                '                self.fail("controlled red")\n'
                'unittest.main(verbosity=2)\n', encoding="utf-8")
            child = RUN_CHILD([sys.executable, "-B", str(fixture)], capture_output=True, encoding="utf-8", timeout=10)
        self.assertEqual(child.returncode, 1)
        output = runner.classify_extended(child.stderr, "unittest-cases", {})
        self.assertEqual((output["status"], output["complete"]), ("FAIL", True), child.stderr)
        self.assertEqual([(case["name"], case["message"]) for case in output["cases"]], [
            (f"test_parent (__main__.Fixture.test_parent) (part={part})", "AssertionError: controlled red")
            for part in range(2)])

    def test_scientific_denominator_is_relative_to_the_child_terminal(self):
        reports = {
            "viewer-build": "built\n",
            "scientific-js": TAP_PASS,
            "scientific-python": "test_beta (suite.C.test_beta) ... ok\n\nRan 1 test in 0.001s\n\nOK\n",
        }
        receipt = {"status": "PASS", "oracleUnchanged": True,
                   "commands": [{"name": name, "exitCode": 0} for name in reports]}
        (self.root / "results.json").write_text(json.dumps(receipt), encoding="utf-8")
        stdout = "".join(f"{name} 0\n" for name in reports)
        for name, report in reports.items():
            (self.root / f"{name}.log").write_text(report, encoding="utf-8")
        options = {"resultsDir": str(self.root)}
        js_log = self.root / "scientific-js.log"
        two = TAP_PASS.replace("1..1", "ok 2 - second case\n1..2").replace("# tests 1", "# tests 2").replace("# pass 1", "# pass 2")
        js_log.write_text(two, encoding="utf-8")
        full = runner.classify_extended(stdout, "scientific", options)
        self.assertEqual((full["status"], full["counts"]["passCases"]), ("PASS", 4))
        js_log.write_text(two.replace("ok 2 - second case\n", ""), encoding="utf-8")
        self.assertEqual(runner.classify_extended(stdout, "scientific", options)["status"], "INCOMPLETE")
        js_log.write_text(TAP_PASS, encoding="utf-8")
        shrunk = runner.classify_extended(stdout, "scientific", options)
        # A coherent smaller child terminal still passes. The runner has no independent case inventory.
        self.assertEqual((shrunk["status"], shrunk["counts"]["passCases"]), ("PASS", 3))

    def test_scientific_cancelled_child_cannot_satisfy_an_exact_failure_declaration(self):
        # Reproduce the R28-L13 identity and signature with a controlled cancellation.
        name = "diffuse-off is bit-identical to all 12 captured CP6 cases"
        message = "Expected values to be strictly equal:"
        declaration = entry("scientific-js: " + name, message, command="vendor-scientific", id="R28-L13")
        fixture = self.root / "tests/extra.cjs"
        fixture.write_text(f"const test = require('node:test');\n"
                           f"test({json.dumps(name)}, {{signal: AbortSignal.abort(new Error({json.dumps(message)}))}}, "
                           "() => {});\n", encoding="utf-8")
        child = RUN_CHILD(["node", "--test-reporter=tap", str(fixture)], cwd=self.root,
                          capture_output=True, encoding="utf-8", timeout=10)
        self.assertEqual(child.returncode, 1)
        self.assertIn("failureType: 'testAborted'", child.stdout)
        tap = runner.classify_output(child.stdout)
        self.assertEqual((tap["counts"]["cancelled"], tap["counts"]["fail"]), (1, 0))
        self.assertTrue(runner.extract_cases(child.stdout, tap)[0]["message"].startswith(message))
        directory = self.root / "cancelled"
        spec = self.scientific_fixture(directory, child.stdout, child.returncode)
        row = runner.execute_command(self.root, self.root, spec, 10)
        row = runner.adjudicate(row, self.root, [declaration], {})
        self.assertEqual((row["status"], row["ledger"]["expectedFail"], row["ledger"]["notAdjudicated"]),
                         ("FAIL", [], ["R28-L13"]))
        output = row["output"]
        self.assertFalse(output["complete"])
        self.assertEqual(output["counts"], {"passCases": 2, "failCases": 0, "notExecutedCases": 0})
        self.assertEqual(output["scientificJs"], {"exitCode": child.returncode, "counts": tap["counts"]})
        self.assertIn("cancelled cases", output["reason"])

        fixture.write_text(f"const test = require('node:test');\n"
                           f"test({json.dumps(name)}, () => {{ throw new Error({json.dumps(message)}); }});\n",
                           encoding="utf-8")
        failed = RUN_CHILD(["node", "--test-reporter=tap", str(fixture)], cwd=self.root,
                           capture_output=True, encoding="utf-8", timeout=10)
        self.assertEqual(failed.returncode, child.returncode)
        (directory / "scientific-js.log").write_text(failed.stdout, encoding="utf-8")
        row = runner.adjudicate(runner.execute_command(self.root, self.root, spec, 10), self.root, [declaration], {})
        self.assertEqual(row["status"], runner.DECLARED)
        self.assertEqual(row["ledger"]["expectedFail"], [{"case": declaration["case"], "id": "R28-L13"}])

    def scientific_fixture(self, directory, js_report, js_exit, *, python_report=None, python_exit=0):
        directory.mkdir()
        if python_report is None:
            python_report = "test_ok (pkg.C.test_ok) ... ok\n\nRan 1 test in 0.001s\n\nOK\n"
        reports = {"viewer-build": "built\n", "scientific-js": js_report,
                   "scientific-python": python_report}
        for name, report in reports.items():
            if report is not None:
                (directory / f"{name}.log").write_text(report, encoding="utf-8")
        codes = dict(zip(reports, (0, js_exit, python_exit)))
        outer_code = int(any(codes.values()))
        receipt = {"status": "FAIL" if outer_code else "PASS", "oracleUnchanged": True,
                   "commands": [{"name": name, "exitCode": code} for name, code in codes.items()]}
        (directory / "results.json").write_text(json.dumps(receipt), encoding="utf-8")
        stdout = "".join(f"{name} {code}\n" for name, code in codes.items())
        wrapper = f"print({stdout!r}, end=''); raise SystemExit({outer_code})"
        return ("vendor-scientific", (sys.executable, "-B", "-c", wrapper), ("tests/extra.cjs",),
                "scientific", None, {"resultsDir": str(directory)})

    def test_scientific_process_reports_must_agree_before_ledger_matching(self):
        program = """
import unittest
class Fixture(unittest.TestCase):
    def test_beta(self):
        self.fail("Expected values")
unittest.main(verbosity=2)
"""
        child = RUN_CHILD([sys.executable, "-B", "-c", program],
                          capture_output=True, encoding="utf-8", timeout=10)
        self.assertEqual(child.returncode, 1, child.stderr)
        declaration = entry("scientific-python: test_beta (__main__.Fixture.test_beta)",
                            "AssertionError: Expected values", command="vendor-scientific")
        controls = (("matching", 1, None), ("status conflict", 1, "summary status"),
                    ("stdout conflict", 1, "stdout"), ("abnormal Python exit", 2, "exit code 2"),
                    ("false Python success", 0, "exit code 0"))
        for index, (mode, python_exit, reason) in enumerate(controls):
            with self.subTest(mode=mode):
                directory = self.root / f"science-process-{index}"
                spec = self.scientific_fixture(directory, TAP_PASS, 0, python_report=child.stderr,
                                               python_exit=python_exit)
                if mode == "status conflict":
                    path = directory / "results.json"
                    receipt = json.loads(path.read_text(encoding="utf-8"))
                    receipt["status"] = "PASS"
                    path.write_text(json.dumps(receipt), encoding="utf-8")
                elif mode == "stdout conflict":
                    spec = (spec[0], spec[1][:3] + (spec[1][3].replace("scientific-python 1",
                                                                    "scientific-python 2"),)) + spec[2:]
                row = runner.adjudicate(runner.execute_command(self.root, directory, spec, 10),
                                        directory, [declaration], {})
                expected = [{"case": declaration["case"], "id": declaration["id"]}]
                self.assertEqual(row["status"], ("INCOMPLETE" if python_exit == 0 else "FAIL")
                                 if reason else runner.DECLARED, row["output"])
                self.assertEqual(row["execution"], {"state": "exited", "returnCode": int(python_exit != 0)})
                self.assertEqual(row["ledger"]["expectedFail"], [] if reason else expected)
                self.assertEqual(row["ledger"]["notAdjudicated"], [declaration["id"]] if reason else [])
                self.assertEqual(row["output"]["complete"], not reason)
                self.assertEqual(row["output"].get("scientificPython"),
                                 {"exitCode": python_exit, "counts": {"passCases": 0, "failCases": 1,
                                                                     "notExecutedCases": 0}})
                if reason:
                    self.assertIn(reason, row["output"]["reason"])

    def test_scientific_setup_and_abnormal_exit_cannot_earn_case_credit(self):
        name = "diffuse-off is bit-identical to all 12 captured CP6 cases"
        message = "Expected values to be strictly equal:"
        declaration = entry("scientific-js: " + name, message, command="vendor-scientific", id="R28-L13")
        fixture = self.root / "tests/extra.cjs"
        for label, code_line, exit_line, expected_exit in (
                ("ordinary", "", "", 1),
                ("setup", "error.code = 'SETUP_INCOMPLETE';", "", 1),
                ("abnormal", "", "process.on('exit', () => { process.exitCode = 2; });", 2)):
            fixture.write_text(f"const test = require('node:test');\n{exit_line}\n"
                               f"test({json.dumps(name)}, () => {{ const error = new Error({json.dumps(message)}); "
                               f"{code_line} throw error; }});\n", encoding="utf-8")
            child = RUN_CHILD(["node", "--test-reporter=tap", str(fixture)], cwd=self.root,
                              capture_output=True, encoding="utf-8", timeout=10)
            with self.subTest(child=label):
                self.assertEqual(child.returncode, expected_exit, child.stdout + child.stderr)
                tap = runner.classify_output(child.stdout)
                self.assertTrue(runner.extract_cases(child.stdout, tap)[0]["message"].startswith(message))
                if label == "setup":
                    self.assertIn("setupFailure", tap)
                spec = self.scientific_fixture(self.root / label, child.stdout, child.returncode)
                row = runner.adjudicate(runner.execute_command(self.root, self.root, spec, 10),
                                        self.root, [declaration], {})
                if label == "ordinary":
                    self.assertEqual(row["status"], runner.DECLARED)
                    self.assertEqual(row["ledger"]["expectedFail"], [{"case": declaration["case"], "id": "R28-L13"}])
                else:
                    self.assertEqual((row["status"], row["ledger"]["expectedFail"], row["ledger"]["notAdjudicated"]),
                                     ("FAIL", [], ["R28-L13"]))
                    self.assertFalse(row["output"]["complete"])
                    self.assertIn("setup" if label == "setup" else "exit code 2", row["output"]["reason"])
                    if label == "setup":
                        self.assertEqual(row["output"]["scientificJs"]["setupFailure"], tap["setupFailure"])
                self.assertEqual(row["output"]["scientificJs"]["exitCode"], child.returncode)
                self.assertEqual(row["output"]["scientificJs"]["counts"], tap["counts"])

    def test_malformed_scientific_process_facts_preserve_terminal_receipt_without_credit(self):
        fixture = self.root / "tests/extra.cjs"
        fixture.write_text("require('node:test')('beta', () => { throw new Error('Expected values'); });\n",
                           encoding="utf-8")
        child = RUN_CHILD(["node", "--test-reporter=tap", str(fixture)],
                          capture_output=True, encoding="utf-8", timeout=10)
        self.assertEqual(child.returncode, 1, child.stdout + child.stderr)
        declaration = entry("scientific-js: beta", command="vendor-scientific")
        controls = (("integer", None), ("boolean", "scientific-js.exitCode"), ("float", "scientific-js.exitCode"),
                    ("missing exit", "scientific-js.exitCode"), ("receipt", "receipt object"),
                    ("children", "commands"), ("row", "commands[1]"))
        for index, (mode, invalid_field) in enumerate(controls):
            with self.subTest(mode=mode):
                directory = self.root / f"science-{index}"
                spec = self.scientific_fixture(directory, child.stdout, child.returncode)
                path = directory / "results.json"
                receipt = json.loads(path.read_text(encoding="utf-8"))
                if mode in ("boolean", "float"):
                    receipt["commands"][1]["exitCode"] = True if mode == "boolean" else 1.0
                elif mode == "missing exit":
                    del receipt["commands"][1]["exitCode"]
                elif mode == "receipt":
                    receipt = []
                elif mode == "children":
                    receipt["commands"] = None
                elif mode == "row":
                    receipt["commands"][1] = None
                path.write_text(json.dumps(receipt), encoding="utf-8")
                out = self.root / f"science-run-{index}"
                with patch.object(runner, "build_plan", return_value=[spec]), \
                        patch.object(runner, "load_ledger", return_value=([declaration], [], [])), \
                        contextlib.redirect_stdout(io.StringIO()):
                    try:
                        result = runner.run(self.root, out)
                    except (AttributeError, KeyError, TypeError) as error:
                        saved = json.loads((out / "results.json").read_text(encoding="utf-8"))
                        self.fail(f"{type(error).__name__} escaped with {len(saved['commands'])} saved rows")
                self.assertEqual(json.loads((out / "results.json").read_text(encoding="utf-8")), result)
                row, = result["commands"]
                self.assertEqual(row["execution"], {"state": "exited", "returnCode": 1})
                if invalid_field:
                    self.assertEqual((result["verdict"], result["ledger"]["declared"]), ("FAIL", []))
                    self.assertEqual(row["ledger"]["notAdjudicated"], [declaration["id"]])
                    self.assertFalse(row["output"]["complete"])
                    self.assertIn(invalid_field, row["output"]["reason"])
                else:
                    self.assertEqual(result["verdict"], "PASS_WITH_DECLARED_FAILURES (1)")
                    self.assertEqual(result["ledger"]["declared"], [declaration["id"]])

    def test_unreadable_logs_keep_exited_rows_in_the_persisted_receipt(self):
        invalid = ("alpha", (sys.executable, "-B", "-c", "import sys; sys.stdout.buffer.write(bytes([255]))"),
                   ("tests/extra.cjs",), "auto", None)
        directory = self.root / "science"
        missing = self.scientific_fixture(directory, None, 1)
        cases = ((invalid, [], "INCOMPLETE", 0),
                 (invalid, [entry()], "INCOMPLETE", 0),
                 (missing, [entry("scientific-js: beta", command="vendor-scientific")], "FAIL", 1))
        for index, (spec, declarations, status, code) in enumerate(cases):
            with self.subTest(index=index):
                out = self.root / f"receipt-{index}"
                with patch.object(runner, "build_plan", return_value=[spec]), \
                        patch.object(runner, "load_ledger", return_value=(declarations, [], [])), \
                        contextlib.redirect_stdout(io.StringIO()):
                    try:
                        result = runner.run(self.root, out)
                    except (OSError, UnicodeError) as error:
                        persisted = json.loads((out / "results.json").read_text(encoding="utf-8"))
                        self.fail(f"{type(error).__name__} escaped with {len(persisted['commands'])} saved rows")
                self.assertEqual(json.loads((out / "results.json").read_text(encoding="utf-8")), result)
                row, = result["commands"]
                self.assertEqual((row["status"], row["execution"]), (status, {"state": "exited", "returnCode": code}))
                self.assertEqual(row["lifecycle"].count("terminal"), 1)
                self.assertEqual(row["ledger"]["expectedFail"], [])
                self.assertEqual(row["ledger"]["notAdjudicated"], [item["id"] for item in declarations])
                self.assertEqual(result["ledger"]["declared"], [])
                if spec is invalid:
                    self.assertEqual((out / row["log"]).read_bytes(), bytes([255]))
                    self.assertIn("not valid UTF-8", row["output"]["reason"])
                else:
                    self.assertFalse(row["output"]["complete"])
                    self.assertIn("scientific-js.log", row["output"]["reason"])
                    self.assertEqual(row["output"]["scientificJs"], {"exitCode": 1, "counts": {}})
                    self.assertEqual(row["counts"]["passCases"], 2)
                    self.assertTrue((out / row["log"]).is_file())
                    self.assertEqual((directory / "viewer-build.log").read_text(encoding="utf-8"), "built\n")

class LedgerMutationTests(unittest.TestCase):
    def test_runner_ledger_mutants_fail_their_named_controls(self):
        source = RUNNER_PATH.read_text(encoding="utf-8")
        tests = Path(__file__).read_text(encoding="utf-8")
        mutations = [
            ("message-prefix-ignored", "and case['message'].startswith(hits[0]['messagePrefix'])", "",
             ("LedgerTests.test_g09_same_case_with_different_message_prefix_fails",)),
            ("unexpected-pass-ignored", "            report['unexpectedPass'].append(entry['id'])\n", "            pass\n",
             ("LedgerTests.test_g06_repaired_case_with_active_entry_is_unexpected_pass",)),
            ("ledger-errors-ignored", "    setup_errors += ledger_errors\n", "",
             ("LedgerTests.test_g08_malformed_wildcard_or_duplicate_entries_are_setup_errors",)),
            ("incomplete-adjudicated", "    if not complete or row['setup']['status'] != 'READY':", "    if False:",
             ("LedgerTests.test_g07_abort_before_terminal_is_never_expected_fail",)),
            ("census-blind", "    errors = ['unregistered instrument", "    errors = [] and ['unregistered instrument",
             ("PopulationTests.test_g10_new_unregistered_instrument_is_a_setup_error",)),
            ("glob-pin-ignored", "        errors += ['registered glob member missing: ' + path", "        errors += [] and ['registered glob member missing: ' + path",
             ("PopulationTests.test_g10_deleted_or_unlisted_glob_member_is_a_setup_error",)),
            ("undeclared-row-ignored", "    if absent:\n", "    if False:\n",
             ("PopulationTests.test_g10_registered_population_has_no_census_error",)),
            ("named-incompletion-treated-as-complete", "        reason = ('named result array contains incomplete observations' if 'INCOMPLETE' in states\n"
             "                  else 'complete named result array')\n",
             "        reason = 'complete named result array'\n", ("LedgerTests.test_named_incomplete_cannot_satisfy_a_case_failure_entry",)),
            ("python-unsupported-terminal-ignored", "key not in ('failures', 'errors', 'skipped') or key in detail or not value.isdecimal()",
             "not value.isdecimal()", ("PopulationTests.test_unittest_expected_failure_cannot_pass",)),
            ("python-named-denominator-ignored", "len(starts) == len(resolved) == int(total[1]) and set(starts) == resolved",
              "len(starts) == len(resolved) and set(starts) == resolved",
              ("PopulationTests.test_unittest_missing_named_observation_cannot_pass",)),
            ("python-observed-starts-ignored", "len(starts) == len(resolved) == int(total[1]) and set(starts) == resolved",
              "len(resolved) == int(total[1])",
              ("PopulationTests.test_unittest_observed_unfinished_start_cannot_pass_with_a_smaller_footer",)),
            ("scientific-cancellation-flattened", "if tap['counts'].get('cancelled'):", "if False:",
             ("PopulationTests.test_scientific_cancelled_child_cannot_satisfy_an_exact_failure_declaration",)),
            ("scientific-setup-flattened", "if tap.get('setupFailure'):", "if False:",
             ("PopulationTests.test_scientific_setup_and_abnormal_exit_cannot_earn_case_credit",)),
            ("scientific-nested-exit-ignored", "if row['exitCode'] != (1 if tap['counts']['fail'] else 0):", "if False:",
             ("PopulationTests.test_scientific_setup_and_abnormal_exit_cannot_earn_case_credit",)),
            ("python-footer-position-ignored", "complete = (footer_complete and len(passed)", "complete = (len(passed)",
             ("PopulationTests.test_unittest_footer_cannot_certify_later_observations",)),
            ("python-late-fixture-ignored", "(?:{test_id}|{fixture_id}|{loader_id}|{function_id})",
             "(?:{test_id}|{loader_id}|{function_id})",
             ("PopulationTests.test_unittest_routes_refuse_new_test_and_fixture_observations_after_footer",)),
            ("python-evaluator-footer-bypass", "if complete and all(case['state'] == 'pass' for case in cases):",
             "if UNITTEST_TOTAL.search(text) and all(case['state'] == 'pass' for case in cases):",
             ("PopulationTests.test_unittest_routes_refuse_new_test_and_fixture_observations_after_footer",)),
            ("ledger-interrupt-escapes", "        except KeyboardInterrupt:\n            reason = 'ledger classification cancelled",
             "        except KeyboardInterrupt:\n            raise\n            reason = 'ledger classification cancelled",
             ("PopulationTests.test_ledger_interrupt_preserves_exit_and_discards_scope_and_partial_credit",)),
            ("outer-json-incompletion-ignored", "if payload is not None and payload.get('status') == 'INCOMPLETE':", "if False:",
             ("LedgerTests.test_outer_json_incomplete_keeps_observed_failure_without_case_credit",)),
            ("outer-json-after-tap-ignored", "return reconcile_tap_terminal(text, text[after_totals:], result)",
             "return result", ("LedgerTests.test_outer_json_incomplete_cannot_qualify_inner_tap_failure",)),
            ("undecodable-log-error-escapes", "            except UnicodeError:\n                text = ''",
             "            except UnicodeError:\n                raise\n                text = ''",
             ("PopulationTests.test_unreadable_logs_keep_exited_rows_in_the_persisted_receipt",)),
            ("missing-scientific-log-escapes", "except (OSError, UnicodeError):\n                issues.append(",
             "except UnicodeError:\n                issues.append(",
             ("PopulationTests.test_unreadable_logs_keep_exited_rows_in_the_persisted_receipt",)),
            ("retained-log-binding-ignored",
             "if observed_sha256 is not None and hashlib.sha256(data).hexdigest() != observed_sha256:", "if False:",
             ("LedgerTests.test_changed_retained_log_cannot_replace_classified_evidence",)),
            ("tap-and-json-populations-not-compared",
             "                reason = 'outer JSON and inner TAP disagree'", "                return result",
             ("LedgerTests.test_verdict_bearing_json_must_agree_with_inner_tap",)),
            ("late-loader-method-ignored", "(?:{test_id}|{fixture_id}|{loader_id}|{function_id})",
             "(?:{test_id}|{fixture_id}|{function_id})",
             ("PopulationTests.test_unittest_routes_refuse_late_default_and_custom_loader_methods",)),
            ("scientific-exit-type-coerced", "if type(row.get('exitCode')) is not int:",
             "if not isinstance(row.get('exitCode'), (int, float)):",
             ("PopulationTests.test_malformed_scientific_process_facts_preserve_terminal_receipt_without_credit",)),
            ("scoped-source-binding-ignored", "if hashlib.sha256(source).hexdigest() != expected_sha256:", "if False:",
             ("PopulationTests.test_scoped_parser_refuses_source_changed_after_child_exit",)),
            ("post-tap-assertion-lines-ignored", "for match in re.finditer(r'^(PASS|FAIL)[ \\t]+(.+?)(?: :: (.*))?$', suffix, re.M)]",
             "for match in ()]", ("LedgerTests.test_post_tap_assertion_lines_must_be_reconciled",)),
            ("tap-title-trimmed-before-reconciliation", "result, exact_tap_names=True)\n    inner =",
             "result)\n    inner =", ("LedgerTests.test_tap_and_named_json_compare_exact_titles_before_ledger_trimming",)),
            ("late-local-test-ignored", "qualified_part = r'(?:\\w+|<locals>)'", "qualified_part = r'\\w+'",
             ("PopulationTests.test_unittest_routes_refuse_late_default_and_custom_loader_methods",)),
            ("late-function-test-ignored", "(?:{test_id}|{fixture_id}|{loader_id}|{function_id})",
             "(?:{test_id}|{fixture_id}|{loader_id})",
             ("PopulationTests.test_unittest_routes_refuse_late_default_and_custom_loader_methods",)),
            ("scientific-summary-ignored", "if receipt.get('status') != expected_status:", "if False:",
             ("PopulationTests.test_scientific_process_reports_must_agree_before_ledger_matching",)),
            ("scientific-stdout-ignored", "if text.splitlines() != expected_stdout:", "if False:",
             ("PopulationTests.test_scientific_process_reports_must_agree_before_ledger_matching",)),
            ("scientific-python-exit-ignored", "if row['exitCode'] != (1 if python_terminal['counts']['failCases'] else 0):",
             "if False:", ("PopulationTests.test_scientific_process_reports_must_agree_before_ledger_matching",)),
            ("scoped-helper-binding-ignored", "if hashlib.sha256(helper).hexdigest() != expected_helper_sha256:", "if False:",
             ("PopulationTests.test_scoped_parser_cannot_execute_helper_bytes_other_than_the_bound_snapshot",)),
            ("scoped-helper-reopened", "'--eval', helper.decode('utf-8')", "str(ROW_INVENTORY_HELPER)",
             ("PopulationTests.test_scoped_parser_cannot_execute_helper_bytes_other_than_the_bound_snapshot",)),
        ]
        scope_control = ("PopulationTests.test_g10_registered_population_has_no_census_error",)
        parser_mutations = [
            ("unknown-wrapper-ignored", "if (row && !directWrapper) {",
             "if (false) {", scope_control),
            ("raw-line-inventory", "  return rows;",
             "  for (const [, title, row] of source.matchAll(/^later\\('(([A-Z][A-Z0-9]*-D[0-9]+) [^']+)',/gm)) {\n"
             "    if (!rows.some(pair => pair[1] === row)) rows.push([title, row]);\n"
             "  }\n"
             "  return rows;", scope_control),
            ("tap-title-surrogate-retained", "rows.push([title.toWellFormed(), row]);", "rows.push([title, row]);",
             ("PopulationTests.test_scoped_title_matches_utf8_tap_for_lone_and_paired_surrogates",)),
        ]
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "tools/cp9").mkdir(parents=True)
            (root / "tests").mkdir()
            runner_path = root / "tools/cp9/run_native_regressions.py"
            helper_path = runner_path.with_name(ROW_HELPER_PATH.name)
            test_path = root / "tests/test_regression_ledger.py"
            parser_source = ROW_HELPER_PATH.read_text(encoding="utf-8")
            test_path.write_text(tests, encoding="utf-8", newline="\n")
            sources = ((runner_path, source, mutations), (helper_path, parser_source, parser_mutations))
            for path, original, _ in sources:
                path.write_text(original, encoding="utf-8", newline="\n")

            def execute(names):
                return subprocess.run([sys.executable, "-B", str(test_path), "-v", *names],
                                      capture_output=True, text=True, encoding="utf-8", timeout=60)

            names = dict.fromkeys(name for *_, group in mutations + parser_mutations for name in group)
            healthy = execute(names)
            self.assertEqual(healthy.returncode, 0, healthy.stdout + healthy.stderr)
            for path, original, changes in sources:
                for label, before, after, group in changes:
                    with self.subTest(mutant=label):
                        self.assertEqual(original.count(before), 1, label + " mutation anchor")
                        path.write_text(original.replace(before, after), encoding="utf-8", newline="\n")
                        mutated = execute(group)
                        output = mutated.stdout + mutated.stderr
                        self.assertNotEqual(mutated.returncode, 0, label + " survived")
                        self.assertIn("Ran ", output)
                        self.assertNotIn("SyntaxError", output)
                        if label in {"scientific-cancellation-flattened", "python-footer-position-ignored",
                                     "ledger-interrupt-escapes", "outer-json-incompletion-ignored", "tap-title-surrogate-retained",
                                     "scientific-setup-flattened", "scientific-nested-exit-ignored", "python-late-fixture-ignored",
                                     "python-evaluator-footer-bypass", "outer-json-after-tap-ignored",
                                     "undecodable-log-error-escapes", "missing-scientific-log-escapes",
                                     "retained-log-binding-ignored", "tap-and-json-populations-not-compared",
                                     "late-loader-method-ignored", "scientific-exit-type-coerced",
                                     "scoped-source-binding-ignored", "post-tap-assertion-lines-ignored",
                                     "tap-title-trimmed-before-reconciliation", "late-local-test-ignored",
                                     "late-function-test-ignored", "scientific-summary-ignored",
                                     "scientific-stdout-ignored", "scientific-python-exit-ignored",
                                     "scoped-helper-binding-ignored", "scoped-helper-reopened"}:
                            self.assertIn("FAIL:", output)
                            self.assertNotIn("ERROR:", output)
                        if label == "undeclared-row-ignored":
                            self.assertIn("scope='undeclared'", output)
                        if label == "unknown-wrapper-ignored":
                            self.assertIn("scope='unrecognised wrapper'", output)
                        if label == "raw-line-inventory":
                            self.assertIn("scope='D1-block-comment'", output)
                path.write_text(original, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    unittest.main()
