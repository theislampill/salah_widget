"""Synthetic raw-PNG/control tests. No fixture is a captured native scene."""
from copy import deepcopy
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

from r003f_hidden_core import EvidenceError, geometry, luminance
from test_r003f_hidden_science_inputs import frozen_fixture
from r003f_hidden_raw import analyze_raw, from_manifest


from r003f_hidden_png import decode_png
from r003f_hidden_test_fixtures import encoded


def raw_fixture():
    base = frozen_fixture()
    # Complete synthetic values for the new raw-admission contract. They are
    # not copied campaign receipts and do not alter the historical helper tests.
    base["requestedRaster"] = "default"
    base["state"]["truth"]["waxing"] = base["wax"]
    base["state"]["accepted"]["scene"]["profile"] = {
        "schema": "lunar-presentation/5", "profile_id": "synthetic-calendar",
        "mode": "calendar", "exposure": 2, "lift": .003, "knee": .0001,
        "colour_basis": "linear-sRGB", "gamut": "luminance-preserving-neutral-axis"}

    x, y, _, _, _, r = geometry(base)
    base["skyIndices"] = np.flatnonzero((x >= 8) & (x < 317) & (y >= 8)
        & (y < 522) & (r >= 1.08) & (r <= 1.6)).tolist()
    captures = {}
    for role in ("base", "reference", "offset", "hidden", "restored", "sham"):
        meta = deepcopy(base)
        meta["id"] = "synthetic-" + role
        rgb = np.full((530, 325, 3), 64, dtype=np.uint8)
        if role == "reference":
            meta.update(reference=True, pageNumber=2)
            meta["state"]["up"] = 1
            meta["state"]["tier"] = "refined-terrain"
            meta["state"]["accepted"]["scene"]["profile"].update(mode="reference", profile_id="synthetic-reference", lift=0)
            rgb[r < .95] = 180
        elif role == "offset":
            meta.update(f=.01, pageNumber=3)
            meta["state"]["truth"]["phaseFraction"] = .01
            rgb[r < .9] = 32
        elif role == "hidden":
            meta["skyOnly"] = True
        data = encoded(rgb)
        meta["sha256"] = sha256(data).hexdigest()
        captures[role] = {"session": "synthetic-session", "meta": meta, "png": data}
    return captures


def change_png(capture, mutate):
    rgb = decode_png(capture["png"], capture["meta"]["sha256"], capture["meta"]["dpr"])
    mutate(rgb)
    data = encoded(rgb)
    capture["png"] = data
    capture["meta"]["sha256"] = sha256(data).hexdigest()


class RawControlGuards(unittest.TestCase):
    def test_raw_offset_and_reference_derive_masks_without_archived_numbers(self):
        result = analyze_raw(raw_fixture())
        self.assertEqual(result["masks"]["g0"], float(luminance(np.full((1, 1, 3), 32, np.uint8))[0, 0]))
        self.assertTrue(result["centeredControl"]["unchangedOneLstarBoundMet"])
        self.assertEqual(result["centeredControl"]["differenceLstar"], 0)
        self.assertFalse(result["nativeQualified"])
        self.assertEqual(result["status"], "OFFLINE_DIAGNOSTIC_ONLY")

    def test_unchanged_one_lstar_bound_preserves_positive_and_negative_failures(self):
        for code in (32, 96):
            captures = raw_fixture()
            _, _, _, _, _, r = geometry(captures["base"]["meta"])
            change_png(captures["hidden"], lambda rgb: rgb.__setitem__(r < .95, code))
            result = analyze_raw(captures)
            self.assertFalse(result["centeredControl"]["unchangedOneLstarBoundMet"])
            self.assertGreater(abs(result["centeredControl"]["differenceLstar"]), 1)

    def test_all_required_raw_pngs_are_mandatory(self):
        for role in ("base", "reference", "offset", "hidden"):
            captures = raw_fixture()
            del captures[role]["png"]
            with self.subTest(role=role), self.assertRaises(EvidenceError):
                analyze_raw(captures)

    def test_digest_dimension_and_truncation_reject(self):
        for defect in ("digest", "dimension", "truncated"):
            captures = raw_fixture()
            if defect == "digest":
                captures["offset"]["meta"]["sha256"] = "a" * 64
            else:
                data = (encoded(np.full((529, 325, 3), 32, np.uint8))
                        if defect == "dimension" else captures["offset"]["png"][:64])
                captures["offset"]["png"] = data
                captures["offset"]["meta"]["sha256"] = sha256(data).hexdigest()
            with self.subTest(defect=defect), self.assertRaises(EvidenceError):
                analyze_raw(captures)

    def test_all_metadata_is_checked_before_scoring_or_raw_decode(self):
        for role in ("reference", "hidden", "restored", "sham"):
            captures = raw_fixture()
            captures[role]["meta"]["state"]["disc"]["x"] += .01
            with self.subTest(role=role), patch("r003f_hidden_raw.decode_admitted", side_effect=AssertionError("decode before metadata")):
                with self.assertRaises(EvidenceError):
                    analyze_raw(captures)

    def test_equal_context_serial_is_not_a_shared_session(self):
        captures = raw_fixture()
        captures["hidden"]["session"] = "different-session"
        with self.assertRaises(EvidenceError):
            analyze_raw(captures)

    def test_sham_and_restore_require_the_visible_page_identity(self):
        for role in ("sham", "restored"):
            captures = raw_fixture()
            captures[role]["meta"]["pageNumber"] += 1
            with self.subTest(role=role), self.assertRaises(EvidenceError):
                analyze_raw(captures)

    def test_optional_controls_are_explicitly_not_obtained_when_absent(self):
        captures = raw_fixture()
        del captures["sham"], captures["restored"]
        result = analyze_raw(captures)
        self.assertEqual(result["sham"], {"status": "NOT_OBTAINED"})
        self.assertEqual(result["restored"], {"status": "NOT_OBTAINED"})
        self.assertFalse(result["nativeQualified"])

    def test_one_code_exterior_change_is_reported_not_ignored(self):
        captures = raw_fixture()
        change_png(captures["hidden"], lambda rgb: rgb.__setitem__((400, 100, 0), 65))
        result = analyze_raw(captures)
        self.assertEqual(result["hiddenAgainstBase"]["outside"], {"count": 1, "max": 1})
        self.assertTrue(result["centeredControl"]["unchangedOneLstarBoundMet"])
        self.assertFalse(result["hiddenExteriorEqual"])

    def test_sham_and_restoration_drift_are_preserved_as_failed_diagnostics(self):
        for role in ("sham", "restored"):
            captures = raw_fixture()
            change_png(captures[role], lambda rgb: rgb.__setitem__((400, 100, 0), 65))
            result = analyze_raw(captures)
            self.assertFalse(result[role]["rgbImageEqual"])
            self.assertEqual(result[role]["comparison"]["outside"], {"count": 1, "max": 1})

    def test_expected_frozen_masks_must_match(self):
        captures = raw_fixture()
        result = analyze_raw(captures)
        analyze_raw(captures, expected_mask_sha256=result["masks"]["maskSha256"],
                    expected_sky_sha256=result["annulus"]["skyMaskSha256"])
        for keyword in ("expected_mask_sha256", "expected_sky_sha256"):
            with self.subTest(keyword=keyword), self.assertRaises(EvidenceError):
                analyze_raw(captures, **{keyword: "a" * 64})

    def test_failed_acquisition_cannot_borrow_valid_png(self):
        captures = raw_fixture()
        captures["hidden"]["meta"]["error"] = "deadline expired"
        with self.assertRaises(EvidenceError):
            analyze_raw(captures)

    def test_nonstock_and_unknown_roles_are_rejected(self):
        captures = raw_fixture()
        captures["base"]["meta"]["arm"] = "B1c"
        with self.assertRaises(EvidenceError):
            analyze_raw(captures)
        captures = raw_fixture()
        captures["posthoc-selected-hidden"] = deepcopy(captures["hidden"])
        with self.assertRaises(EvidenceError):
            analyze_raw(captures)


def write_manifest(directory, captures):
    directory = Path(directory)
    entries = {}
    for role, capture in captures.items():
        (directory / (role + ".json")).write_text(json.dumps(capture["meta"]))
        (directory / (role + ".png")).write_bytes(capture["png"])
        entries[role] = {"session": capture["session"], "json": role + ".json", "png": role + ".png"}
    manifest = directory / "inputs.json"
    manifest.write_text(json.dumps({"schema": "r003f-hidden-raw-inputs/1", "captures": entries}))
    return manifest


class RawCliGuards(unittest.TestCase):
    def test_relative_manifest_reads_its_exact_local_raw_inputs(self):
        with tempfile.TemporaryDirectory() as directory:
            result = from_manifest(write_manifest(directory, raw_fixture()))
            self.assertEqual(result["centeredControl"]["differenceLstar"], 0)
            self.assertFalse(result["nativeQualified"])

    def test_bad_schema_and_duplicate_json_are_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "inputs.json"
            for text in ('{"schema":"other","captures":{}}', '{"captures":{},"captures":{}}'):
                path.write_text(text)
                with self.subTest(text=text), self.assertRaises(EvidenceError):
                    from_manifest(path)

    def test_cli_success_reports_numerical_failure_without_promoting_it(self):
        captures = raw_fixture()
        _, _, _, _, _, radius = geometry(captures["base"]["meta"])
        change_png(captures["hidden"], lambda rgb: rgb.__setitem__(radius < .95, 96))
        with tempfile.TemporaryDirectory() as directory:
            manifest = write_manifest(directory, captures)
            process = subprocess.run([sys.executable, *(["-S"] if sys.flags.no_site else []), "-B",
                                      str(Path(__file__).with_name("r003f_hidden_raw.py")), str(manifest),
                                      "--reductions", str(Path(directory)/"reductions")], capture_output=True, text=True)
            self.assertEqual(process.returncode, 0, process.stderr)
            result = json.loads(process.stdout)
            self.assertFalse(result["centeredControl"]["unchangedOneLstarBoundMet"])
            self.assertFalse(result["nativeQualified"])
            self.assertEqual(result["status"], "OFFLINE_DIAGNOSTIC_ONLY")

    def test_cli_missing_raw_file_exits_nonzero_without_a_result(self):
        with tempfile.TemporaryDirectory() as directory:
            manifest = write_manifest(directory, raw_fixture())
            (Path(directory) / "reference.png").unlink()
            process = subprocess.run([sys.executable, *(["-S"] if sys.flags.no_site else []), "-B",
                                      str(Path(__file__).with_name("r003f_hidden_raw.py")), str(manifest),
                                      "--reductions", str(Path(directory)/"reductions")], capture_output=True, text=True)
            self.assertNotEqual(process.returncode, 0)
            self.assertEqual(process.stdout, "")
            self.assertIn("rejected", process.stderr)


if __name__ == "__main__":
    unittest.main(verbosity=2)
