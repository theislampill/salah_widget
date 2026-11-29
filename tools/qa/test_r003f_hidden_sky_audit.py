"""Adversarial offline evidence tests; these do not qualify native measurements."""

from hashlib import sha256
import unittest

import numpy as np

from r003f_hidden_core import (EvidenceError, centered_control, comparable_inputs,
    geometry, reference_masks, signed_rows_match, sky_annulus,
    strict_json, validate_meta)


from r003f_hidden_png import decode_png
from r003f_hidden_test_fixtures import encoded


def fixture():
    return {
        "id": "fixture", "engine": "chromium", "version": "test", "dpr": 1,
        "arm": "B0", "tier": "initial", "contextGroup": "fixture",
        "contextSerial": 1, "pageNumber": 1, "indexSha": "0" * 64,
        "recipeSha256": "1" * 64, "sha256": "2" * 64, "f": .85, "wax": False,
        "skyIndices": [], "ownerRuns": [], "state": {
            "card": {"x": 0, "y": 0, "width": 325, "height": 530},
            "disc": {"x": 200, "y": 20, "width": 80, "height": 82},
            "header": [], "buckle": {"x": 140, "y": 15, "width": 20, "height": 20},
            "strap": {"x": 180, "y": 18, "width": 20, "height": 16},
            "current": True, "composed": True, "moonReady": True,
            "tier": "initial-v5", "quality": "initial-v5", "acceptedUtcMs": 1000,
            "up": 0, "solar": {"nativeLunarElevation": -27.7},
            "weather": {"rawCode": 0},
            "truth": {"phaseFraction": .85, "moonAltitudeDeg": -20},
            "accepted": {"scene": {"profile": {"mode": "calendar"}}},
        },
    }


class ReceiptGuards(unittest.TestCase):
    def test_nonsquare_geometry_preserves_frozen_width_radius(self):
        info = validate_meta(fixture())
        self.assertEqual(info["centerCSS"], [240, 61])
        self.assertEqual(info["radiusCSS"], 40)
        self.assertEqual(info["boundingWidthMinusHeightCSS"], -2)

    def test_missing_geometry_cannot_be_measurement_input(self):
        m = fixture()
        del m["state"]["disc"]
        with self.assertRaises(EvidenceError):
            validate_meta(m)

    def test_nan_or_nonpositive_geometry_is_rejected(self):
        for field, value in [("x", float("nan")), ("width", 0), ("height", -1)]:
            with self.subTest(field=field):
                m = fixture()
                m["state"]["disc"][field] = value
                with self.assertRaises(EvidenceError):
                    validate_meta(m)

    def test_noncurrent_capture_is_not_admitted(self):
        m = fixture()
        m["state"]["current"] = False
        with self.assertRaises(EvidenceError):
            validate_meta(m)

    def test_full_owner_census_cannot_have_a_gap_or_omitted_tail(self):
        m = fixture()
        with self.assertRaises(EvidenceError):
            validate_meta(m, require_owners=True)
        m["ownerRuns"] = [[0, 172250, "div.c"]]
        self.assertTrue(validate_meta(m, require_owners=True)["fullOwnerCensusAvailable"])
        for runs in [[[1, 172250, "div.c"]], [[0, 172249, "div.c"]]]:
            m["ownerRuns"] = runs
            with self.assertRaises(EvidenceError):
                validate_meta(m, require_owners=True)

    def test_error_receipt_cannot_reuse_an_existing_png(self):
        m = fixture()
        m["error"] = "Capture deadline expired"
        with self.assertRaises(EvidenceError):
            validate_meta(m)

    def test_missing_sky_population_is_not_an_empty_admitted_population(self):
        m = fixture()
        del m["skyIndices"]
        with self.assertRaises(EvidenceError):
            validate_meta(m)

    def test_duplicate_and_out_of_range_sky_indices_are_rejected(self):
        for samples in [[3490, 3490], [-1], [325 * 530]]:
            with self.subTest(samples=samples):
                m = fixture()
                m["skyIndices"] = samples
                with self.assertRaises(EvidenceError):
                    validate_meta(m)

    def test_missing_identity_and_boolean_dpr_are_rejected(self):
        for key, value in [("sha256", None), ("contextSerial", None), ("dpr", True)]:
            with self.subTest(key=key):
                m = fixture()
                m[key] = value
                with self.assertRaises(EvidenceError):
                    validate_meta(m)


def png_bytes(width=325, height=530):
    return encoded(np.full((height, width, 3), [20, 30, 40], dtype=np.uint8))


class CorruptInputGuards(unittest.TestCase):
    def test_valid_png_and_digest_are_decoded_without_resizing(self):
        data = png_bytes()
        rgb = decode_png(data, sha256(data).hexdigest(), 1)
        self.assertEqual(rgb.shape, (530, 325, 3))
        self.assertEqual(rgb[0, 0].tolist(), [20, 30, 40])

    def test_digest_dimension_and_truncation_failures_are_distinctly_rejected(self):
        for data, digest in [(png_bytes(), "0" * 64),
                             (png_bytes(324), sha256(png_bytes(324)).hexdigest()),
                             (png_bytes()[:64], sha256(png_bytes()[:64]).hexdigest())]:
            with self.subTest(length=len(data)):
                with self.assertRaises(EvidenceError):
                    decode_png(data, digest, 1)

    def test_duplicate_json_fields_and_nonfinite_values_are_not_silently_accepted(self):
        for data in ['{"dpr":1,"dpr":2}', '{"x":NaN}', '{"x":Infinity}', b'\xff']:
            with self.subTest(data=data):
                with self.assertRaises(EvidenceError):
                    strict_json(data)


class MaskAndPopulationGuards(unittest.TestCase):
    def test_annulus_escalates_at_original_600_times_dpr_squared_denominator(self):
        for dpr in (1, 2):
            m = fixture()
            m["dpr"] = dpr
            x, y, _, _, _, r = geometry(m)
            allowed = (x >= 8) & (x < 317) & (y >= 8) & (y < 522)
            inner = np.flatnonzero(allowed & (r >= 1.08) & (r <= 1.3))
            next_band = np.flatnonzero(allowed & (r > 1.3) & (r <= 1.4))
            threshold = 600 if dpr == 1 else 2400
            m["skyIndices"] = sorted(inner[:threshold-1].tolist() + next_band[:1].tolist())
            sky, result = sky_annulus(m)
            self.assertEqual(result["trials"][0]["count"], threshold - 1)
            self.assertEqual(result["skyCount"], threshold)
            self.assertEqual(result["outerR"], 1.4)
            self.assertFalse(result["droppedHitTest"])
            self.assertEqual(int(sky.sum()), threshold)

    def test_hit_fallback_retains_header_exclusion_and_inconclusive_population(self):
        m = fixture()
        _, fallback = sky_annulus(m)
        self.assertEqual(fallback["outerR"], 1.6)
        self.assertTrue(fallback["droppedHitTest"])
        m["state"]["header"] = [{"x": 0, "y": 0, "width": 325, "height": 530}]
        sky, failed = sky_annulus(m)
        self.assertIsNone(sky)
        self.assertEqual(failed["status"], "INCONCLUSIVE")
        self.assertEqual(failed["skyCount"], 0)
        self.assertEqual(len(failed["trials"]), 5)

    def test_frozen_mask_binding_rejects_one_bit_change_or_wrong_geometry(self):
        m = fixture()
        white = np.full((530, 325, 3), 255, dtype=np.uint8)
        lit, dark, record = reference_masks(m, white, 0)
        self.assertTrue(lit[60, 240])
        self.assertFalse(lit[0, 0])
        self.assertFalse(dark.any())
        self.assertEqual(record["p95"], 1)
        reference_masks(m, white, 0, record["maskSha256"])
        with self.assertRaises(EvidenceError):
            reference_masks(m, white, 0, "0" * 64)
        with self.assertRaises(EvidenceError):
            reference_masks(m, white[:, :-1], 0)
        with self.assertRaises(EvidenceError):
            reference_masks(m, np.zeros_like(white), 0)

    def test_constant_field_control_is_zero_with_all_declared_samples(self):
        rgb = np.full((3, 4, 3), 64, dtype=np.uint8)
        lit, sky = np.zeros((3, 4), bool), np.zeros((3, 4), bool)
        lit[0, :3] = True
        sky[2, :] = True
        result = centered_control(rgb, lit, sky)
        self.assertEqual(result["differenceLstar"], 0)
        self.assertEqual((result["litCount"], result["skyCount"]), (3, 4))
        self.assertTrue(result["unchangedOneLstarBoundMet"])


def comparable_fixture():
    items = {role: ("one-recorded-launch", fixture()) for role in ("base", "reference", "offset", "hidden")}
    reference = items["reference"][1]
    reference["reference"] = True
    reference["state"]["up"] = 1
    reference["state"]["tier"] = "refined-terrain"
    reference["state"]["accepted"]["scene"]["profile"]["mode"] = "reference"
    offset = items["offset"][1]
    offset["f"] = offset["state"]["truth"]["phaseFraction"] = .01
    items["hidden"][1]["skyOnly"] = True
    return items


class ComparabilityGuards(unittest.TestCase):
    def test_weather_elapsed_counters_are_disclosed_while_scene_changes_fail(self):
        items = comparable_fixture()
        for _, m in items.values():
            m["state"]["weather"] = {"rawCode": 0, "retry": {"weather": {
                "lastAttemptElapsedMs": 100, "nextEligibleInMs": 1000}}}
        items["hidden"][1]["state"]["weather"]["retry"]["weather"]["lastAttemptElapsedMs"] = 101
        result = comparable_inputs(items)
        self.assertIn("weather.retry.weather.lastAttemptElapsedMs", result["separateWeatherWallClockFields"])
        items["hidden"][1]["state"]["weather"]["rawCode"] = 2
        with self.assertRaises(EvidenceError):
            comparable_inputs(items)

    def test_shipped_initial_to_refined_reference_difference_is_disclosed(self):
        result = comparable_inputs(comparable_fixture())
        self.assertTrue(result["metadataComparable"])
        self.assertFalse(result["referenceTierEqualsBase"])

    def test_same_serial_in_different_launch_is_not_same_session(self):
        items = comparable_fixture()
        items["reference"] = ("another-launch-also-serial-one", items["reference"][1])
        with self.assertRaises(EvidenceError):
            comparable_inputs(items)

    def test_reference_geometry_time_phase_and_profile_changes_are_rejected(self):
        for change in ("geometry", "time", "phase", "profile"):
            items = comparable_fixture()
            ref = items["reference"][1]
            if change == "geometry":
                ref["state"]["disc"]["x"] += 1
            elif change == "time":
                ref["state"]["acceptedUtcMs"] += 60000
            elif change == "phase":
                ref["state"]["truth"]["phaseFraction"] = .75
            else:
                ref["state"]["accepted"]["scene"]["profile"]["mode"] = "calendar"
            with self.subTest(change=change):
                with self.assertRaises(EvidenceError):
                    comparable_inputs(items)

    def test_signed_rows_must_account_for_every_exterior_pixel_once(self):
        before = np.full((530, 325, 3), 10, dtype=np.uint8)
        after = before.copy()
        after[20, 20] = [11, 9, 12]
        rows = [{"devicePixel": [20, 20], "deltaRGB": [1, -1, 2], "owner": "div.c"}]
        self.assertEqual(signed_rows_match(fixture(), before, after, rows)["count"], 1)
        for invalid in ([], rows + rows, [{**rows[0], "deltaRGB": [-1, 1, -2]}]):
            with self.assertRaises(EvidenceError):
                signed_rows_match(fixture(), before, after, invalid)



if __name__ == "__main__":
    unittest.main()
