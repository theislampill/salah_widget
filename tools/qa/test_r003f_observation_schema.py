"""Synthetic schema tests only: no test case is a native capture receipt."""
import copy
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from r003f_observation_schema import RECIPE_SHA256, validate_receipt


def synthetic(current=False, available=True, would=True):
    snapshot = {"runtimeCurrent": current, "runtimeWouldPresent": would,
                "detailAvailable": available, "detailEnabled": current and available}
    return {"syntheticUnitFixture": True, "recipeSha256": RECIPE_SHA256,
            "hiddenMaskReceipt": {"beforePng": snapshot, "afterPng": copy.deepcopy(snapshot)}}


class SchemaBoundary(unittest.TestCase):
    def test_actual_visibility_wrapper_is_supported(self):
        receipt = synthetic(True)
        receipt['visibilityHideReceipt'] = receipt.pop('hiddenMaskReceipt')
        result = validate_receipt(receipt, True)
        self.assertEqual(result['bracketField'], 'visibilityHideReceipt')
        self.assertFalse(result['nativeQualified'])

    def test_ambiguous_and_missing_wrappers_rejected(self):
        receipt = synthetic()
        receipt['visibilityHideReceipt'] = copy.deepcopy(receipt['hiddenMaskReceipt'])
        with self.assertRaisesRegex(ValueError, 'Exactly one'):
            validate_receipt(receipt, False)
        del receipt['hiddenMaskReceipt']
        del receipt['visibilityHideReceipt']
        with self.assertRaisesRegex(ValueError, 'Exactly one'):
            validate_receipt(receipt, False)

    def test_observed_false_is_admissible_as_schema_only(self):
        result = validate_receipt(synthetic(), False)
        self.assertTrue(result["schemaValidated"])
        self.assertFalse(result["nativeQualified"])

    def test_observed_true_and_expected_polarity(self):
        self.assertTrue(validate_receipt(synthetic(True), True)["schemaValidated"])
        with self.assertRaisesRegex(ValueError, "expected"):
            validate_receipt(synthetic(True), False)

    def test_each_missing_or_malformed_boolean_is_rejected(self):
        for stage in ("beforePng", "afterPng"):
            for field in ("runtimeCurrent", "runtimeWouldPresent", "detailAvailable", "detailEnabled"):
                for bad in (None, 0, 1, "false", "true", [], {}):
                    with self.subTest(stage=stage, field=field, bad=bad):
                        receipt = synthetic()
                        receipt["hiddenMaskReceipt"][stage][field] = bad
                        with self.assertRaisesRegex(ValueError, "observed Boolean"):
                            validate_receipt(receipt, False)
                receipt = synthetic()
                del receipt["hiddenMaskReceipt"][stage][field]
                with self.assertRaisesRegex(ValueError, "observed Boolean"):
                    validate_receipt(receipt, False)

    def test_all_four_boolean_operand_combinations(self):
        for current in (False, True):
            for available in (False, True):
                receipt = synthetic(current, available)
                validate_receipt(receipt, current and available)
                receipt["hiddenMaskReceipt"]["afterPng"]["detailEnabled"] = not (current and available)
                with self.assertRaisesRegex(ValueError, "conjunction"):
                    validate_receipt(receipt, current and available)

    def test_recipe_and_incomplete_bracket_rejected(self):
        receipt = synthetic()
        receipt["recipeSha256"] = "0" * 64
        with self.assertRaisesRegex(ValueError, "recipe"):
            validate_receipt(receipt, False)
        receipt = synthetic()
        del receipt["hiddenMaskReceipt"]["afterPng"]
        with self.assertRaisesRegex(ValueError, "afterPng"):
            validate_receipt(receipt, False)

    def test_recorded_capture_error_rejected(self):
        receipt = synthetic()
        receipt["error"] = "navigation timeout"
        with self.assertRaisesRegex(ValueError, "error"):
            validate_receipt(receipt, False)

    def test_checks_survive_optimized_python_cli(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "synthetic.json"
            receipt = synthetic()
            receipt["hiddenMaskReceipt"]["beforePng"]["detailEnabled"] = None
            path.write_text(json.dumps(receipt))
            command = [sys.executable, "-O", str(Path(__file__).with_name("r003f_observation_schema.py")),
                       str(path), "--expected-detail", "disabled"]
            process = subprocess.run(command, capture_output=True, text=True)
            self.assertNotEqual(process.returncode, 0)
            self.assertIn("observed Boolean", process.stderr)


if __name__ == "__main__":
    unittest.main(verbosity=2)
