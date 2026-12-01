"""Behavioral controls for the current R003F measurement/adjudication route."""

from hashlib import sha256
from copy import deepcopy
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest import mock
from contextlib import redirect_stdout
from io import StringIO

import numpy as np
from r003f_hidden_test_fixtures import encoded

import r003f_metrics as subject


class PixelFixtures(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="r003f-measurement-")
        self.root = Path(self.temporary.name)

    def tearDown(self):
        self.temporary.cleanup()

    def capture(self, name, rgb, fraction=.5, altitude=-20, minute=None, reference=False, arm="B0", tier="initial"):
        state = {"disc": {"x": 220, "y": 10, "width": 100, "height": 100},
                 "header": [], "current": True, "composed": True, "moonReady": True, "tier": "initial-v5",
                 "buckle": {"x": 0, "y": 0, "width": 0, "height": 0},
                 "strap": {"x": 0, "y": 0, "width": 0, "height": 0},
                 "beam": "0", "solar": {"nativeLunarElevation": -20},
                 "truth": {"phaseFraction": fraction, "moonAltitudeDeg": altitude,
                           "waxing": False, "moonlightOpacity": 0,
                           "lunarLight": {"eligible": False, "beam": 0, "localStarWash": 0, "localGlow": 0,
                                          "halo": 0, "corona": 0, "paraselenae": 0}}}
        if minute is not None:
            state["truth"]["lastConsumed"] = {"observation": {"produced": {"epochMinute": minute}, "fresh": True}}
        meta = {"id": name, "dpr": 1, "arm": arm, "tier": "initial", "engine": "chromium",
                "version": "fixture", "indexSha": "1" * 64, "recipeSha256": "2" * 64,
                "contextGroup": "fixture", "contextSerial": 1, "wax": False, "state": state, "reference": reference}
        if reference or tier == "refined":
            meta["tier"] = "refined"
            state["tier"] = "refined-terrain"
            state["quality"] = "empirical-adaptive"
        x, y, _, _, _, r = subject.grid(rgb, meta)
        meta["skyIndices"] = np.flatnonzero((r >= 1.08) & (r <= 1.6)
                                           & (x >= 8) & (x < 317) & (y >= 8) & (y < 522)).tolist()
        target = self.root / (name + ".png")
        target.write_bytes(encoded(rgb))
        meta["sha256"] = sha256(target.read_bytes()).hexdigest()
        (self.root / (name + ".json")).write_text(json.dumps(meta), encoding="utf-8")
        return meta

    def test_zero_reference_signal_cannot_admit_overlapping_lit_and_dark_masks(self):
        rgb = np.full((530, 325, 3), 20, dtype=np.uint8)
        self.capture("card", rgb)
        self.capture("reference", rgb, reference=True)
        self.capture("offset", rgb, .01)
        result = subject.metrics(self.root, ["card", "reference", "offset"])
        self.assertEqual(result.get("status"), "INCONCLUSIVE")
        self.assertIn("positive", result["reason"])

    def moon_image(self, lit_code):
        rgb = np.full((530, 325, 3), 20, dtype=np.uint8)
        yy, xx = np.indices(rgb.shape[:2])
        radius = np.hypot(xx + .5 - 270, yy + .5 - 60)
        rgb[(radius < 50) & (xx + .5 >= 270)] = lit_code
        return rgb

    def test_initial_candidate_uses_the_available_refined_physical_reference(self):
        self.capture("card", self.moon_image(50))
        self.capture("reference", self.moon_image(100), reference=True)
        self.capture("offset", np.full((530, 325, 3), 20, dtype=np.uint8), .01)
        result = subject.metrics(self.root, ["card", "reference", "offset"])
        self.assertEqual(result["status"], "MEASURED", result)
        self.assertEqual(result["candidateTier"], "initial-v5")
        self.assertEqual(result["referenceTier"], "refined-terrain")

    def test_fine_altitude_is_measured_without_rounding_and_mismatched_reference_is_withheld(self):
        self.capture("card", self.moon_image(50), altitude=-2)
        self.capture("reference", self.moon_image(100), altitude=-2, reference=True)
        self.capture("offset", np.full((530, 325, 3), 20, dtype=np.uint8), .01, altitude=-2)
        for name in ("card","reference"):
            file=self.root/(name+".json"); meta=json.loads(file.read_text())
            meta["altitudeDeg"]=-1.95; meta["phaseFraction"]=.5
            meta["state"]["truth"]["lastConsumed"]={"observation":{"altitudeDeg":-1.95,"phaseFraction":.5}}
            file.write_text(json.dumps(meta))
        result=subject.metrics(self.root,["card","reference","offset"])
        self.assertEqual(result["status"],"MEASURED",result)
        self.assertEqual(result["altitudeDeg"],-1.95)
        file=self.root/"reference.json"; meta=json.loads(file.read_text())
        meta["altitudeDeg"]=-2.05; meta["state"]["truth"]["lastConsumed"]["observation"]["altitudeDeg"]=-2.05
        file.write_text(json.dumps(meta))
        result=subject.metrics(self.root,["card","reference","offset"])
        self.assertEqual(result["status"],"INCONCLUSIVE")
        self.assertIn("scene differs",result["reason"])

    def test_legacy_baseline_cli_withholds_a_missing_required_hidden_control(self):
        self.capture("fixture", self.moon_image(50))
        self.capture("fixture-repeat", self.moon_image(50))
        self.capture("fixture-reference", self.moon_image(100), reference=True)
        self.capture("fixture-offset", np.full((530, 325, 3), 20, dtype=np.uint8), .01)
        self.capture("fixture-physical", self.moon_image(100), altitude=20)
        (self.root / "network.jsonl").write_text(json.dumps({"verdict": {"ok": True, "allowedOffLoopback": 0}}) + "\n", encoding="utf-8")
        result = subprocess.run([sys.executable, str(Path(subject.__file__)), str(self.root), "--baseline", "fixture"],
                                capture_output=True, text=True, check=False)
        self.assertEqual(result.returncode, 2, result.stderr)
        self.assertEqual(json.loads(result.stdout)["verdict"], "INCONCLUSIVE")

    def test_a_flattened_lit_surface_is_a_failure_not_just_a_measured_number(self):
        reference = self.moon_image(100)
        reference[::2][reference[::2, :, 0] == 100] = 120
        self.capture("card", self.moon_image(50))
        self.capture("reference", reference, reference=True)
        self.capture("offset", np.full((530, 325, 3), 20, dtype=np.uint8), .01)
        result = subject.metrics(self.root, ["card", "reference", "offset"])
        self.assertEqual(result["verdict"], "FAIL")
        self.assertLess(result["litCoefficientOfVariation"], .9 * result["referenceLitCoefficientOfVariation"])

    def native_packet(self):
        packet = {"schemaVersion": "r003f-db3-input-v1", "kind": "native-captures",
                  "expectedMinutes": [100, 101, 102, 103], "candidate": [], "baseline": []}
        for minute, altitude, candidate_code, baseline_code in zip(packet["expectedMinutes"], [-2, 0, 2, 4],
                                                                  [45, 50, 55, 60], [45, 60, 75, 90]):
            reference, offset = f"ref-{minute}", f"offset-{minute}"
            self.capture(reference, self.moon_image(100), .314, altitude, minute, reference=True)
            self.capture(offset, np.full((530, 325, 3), 20, dtype=np.uint8), .01, altitude, minute, tier="refined")
            for side, code, arm in (("candidate", candidate_code, "B6"), ("baseline", baseline_code, "B0")):
                name = f"{side}-{minute}"
                self.capture(name, self.moon_image(code), .314, altitude, minute, arm=arm, tier="refined")
                packet[side].append({"geometryMinute": minute, "card": name, "reference": reference, "offset": offset})
        return packet

    def test_native_db3_decodes_hash_bound_pixels_and_preserves_each_minute(self):
        result = subject.measure_db3(self.native_packet(), self.root)
        self.assertEqual(result["verdict"], "PASS", result)
        self.assertTrue(result["nativePixelMeasurement"])
        self.assertGreater(result["baselineMaximumRisePerMinute"], result["candidateMaximumRisePerMinute"])
        self.assertEqual(len(result["observations"]["candidate"]), 4)
        self.assertTrue(all(frame["litCount"] > 0 and frame["p95"] > 0 for frame in result["observations"]["candidate"]))

    def test_native_db3_cache_reuses_only_unchanged_capture_and_metadata_bytes(self):
        getattr(subject, "_db3_frame_cache", {}).clear()
        packet = self.native_packet()
        with mock.patch.object(subject, "metrics", wraps=subject.metrics) as measure:
            first = subject.measure_db3(packet, self.root)
            self.assertEqual(first["verdict"], "PASS", first)
            calls = measure.call_count
            first["observations"]["candidate"][0]["litLstar"] = 99
            second = subject.measure_db3(packet, self.root)
            self.assertEqual(second["verdict"], "PASS", second)
            self.assertEqual(measure.call_count, calls, "unchanged DB3 frames were decoded/measured again")
            self.assertLess(second["observations"]["candidate"][0]["litLstar"], 50)
            source = self.root / "ref-101.json"
            meta = json.loads(source.read_text(encoding="utf-8"))
            meta["state"]["truth"]["phaseFraction"] = .99
            source.write_text(json.dumps(meta), encoding="utf-8")
            self.assertEqual(subject.measure_db3(packet, self.root)["verdict"], "INCONCLUSIVE")
            (self.root / "candidate-100.png").write_bytes(b"corrupt previously cached bytes")
            self.assertIn("digest", subject.measure_db3(packet, self.root)["reason"])

    def test_native_db3_withholds_initial_or_mixed_actual_surface_tiers(self):
        packet = self.native_packet()
        for name in ("candidate-101", "baseline-101", "offset-101"):
            file = self.root / (name + ".json")
            meta = json.loads(file.read_text(encoding="utf-8"))
            meta["tier"] = "initial"
            meta["state"]["tier"] = "initial-v5"
            file.write_text(json.dumps(meta), encoding="utf-8")
        result = subject.measure_db3(packet, self.root)
        self.assertEqual(result["verdict"], "INCONCLUSIVE")
        self.assertIn("refined", result["reason"])

    def test_native_db3_does_not_trust_a_supplied_lightness_or_a_corrupted_png(self):
        packet = self.native_packet()
        packet["candidate"][1]["litLstar"] = 99
        result = subject.measure_db3(packet, self.root)
        self.assertEqual(result["verdict"], "PASS", result)
        self.assertLess(result["observations"]["candidate"][1]["litLstar"], 50)
        (self.root / "candidate-101.png").write_bytes(b"changed native bytes")
        result = subject.measure_db3(packet, self.root)
        self.assertEqual(result["verdict"], "INCONCLUSIVE")
        self.assertIn("digest", result["reason"])

    def test_native_db3_rejects_stale_minute_and_wrong_reference_scene(self):
        packet = self.native_packet()
        source = self.root / "ref-101.json"
        reference = json.loads(source.read_text(encoding="utf-8"))
        reference["state"]["truth"]["lastConsumed"]["observation"]["produced"]["epochMinute"] = 100
        source.write_text(json.dumps(reference), encoding="utf-8")
        result = subject.measure_db3(packet, self.root)
        self.assertEqual(result["verdict"], "INCONCLUSIVE")
        self.assertIn("minute", result["reason"])
        reference["state"]["truth"]["lastConsumed"]["observation"]["produced"]["epochMinute"] = 101
        reference["state"]["truth"]["phaseFraction"] = .99
        source.write_text(json.dumps(reference), encoding="utf-8")
        result = subject.measure_db3(packet, self.root)
        self.assertEqual(result["verdict"], "INCONCLUSIVE")
        self.assertIn("scene", result["reason"])

    def test_native_db3_can_share_a_mask_without_identical_whole_reference_images(self):
        packet = self.native_packet()
        alternate = self.moon_image(100)
        alternate[500, 10] = 21  # Outside both the disc and all mask apertures.
        self.capture("alternate-ref-101", alternate, .314, 0, 101, reference=True)
        packet["candidate"][1]["reference"] = "alternate-ref-101"
        result = subject.measure_db3(packet, self.root)
        self.assertEqual(result["verdict"], "PASS", result)
        candidate = result["observations"]["candidate"][1]
        baseline = result["observations"]["baseline"][1]
        self.assertNotEqual(candidate["referenceSha256"], baseline["referenceSha256"])
        self.assertEqual(candidate["referenceMaskSha256"], baseline["referenceMaskSha256"])

    def test_new_moon_is_explicitly_disc_only_without_an_invented_lit_aperture(self):
        rgb = np.full((530, 325, 3), 20, dtype=np.uint8)
        for name in ("card", "reference", "offset"):
            self.capture(name, rgb, .01, reference=name == "reference")
        result = subject.metrics(self.root, ["card", "reference", "offset"])
        self.assertEqual(result["status"], "MEASURED")
        self.assertIsNone(result["maskSha256"])
        self.assertNotIn("litLstar", result)


class TerminatorTests(unittest.TestCase):
    def test_a_constant_aperture_has_zero_variation(self):
        self.assertEqual(subject.variation(np.full(1000, .1)), 0)

    def masks(self, rows):
        lit = np.zeros((rows, 9), dtype=bool)
        dark = np.zeros_like(lit)
        lit[:, 6:] = True
        dark[:, :3] = True
        return lit, dark, np.ones_like(lit)

    def test_missing_crossing_does_not_disappear_from_a_zero_mean(self):
        reference = np.tile([0, 0, 0, .2, .4, .6, 1, 1, 1], (2, 1))
        candidate = reference.copy()
        candidate[1] = 0
        result = subject.terminator_offsets(candidate, reference, *self.masks(2))
        self.assertIsNone(result["meanShiftDevicePixels"])
        self.assertEqual(result.get("verdict"), "INCONCLUSIVE")

    def test_an_extra_crossing_is_not_replaced_by_the_nearest_crossing(self):
        reference = np.array([[0, 0, 0, .8, .2, .8, 1, 1, 1]])
        candidate = np.array([[0, 0, 0, .2, .4, .6, 1, 1, 1]])
        result = subject.terminator_offsets(candidate, reference, *self.masks(1))
        self.assertEqual(result.get("verdict"), "INCONCLUSIVE")
        self.assertIsNone(result["maxShiftDevicePixels"])

    def test_all_crossings_are_compared_on_a_self_control(self):
        reference = np.array([[0, 0, 0, .8, .2, .8, 1, 1, 1]])
        result = subject.terminator_offsets(reference, reference, *self.masks(1))
        self.assertEqual(result["verdict"], "PASS")
        self.assertEqual(result["matchedCrossings"], 3)
        self.assertEqual(result["meanShiftDevicePixels"], 0)

    def test_a_shift_and_an_ambiguous_plateau_are_not_accepted(self):
        reference = np.array([[0, 0, 0, .2, .4, .6, 1, 1, 1]])
        shifted = np.array([[0, 0, 0, 0, .2, .4, .6, 1, 1]])
        result = subject.terminator_offsets(shifted, reference, *self.masks(1))
        self.assertEqual(result["verdict"], "FAIL")
        self.assertEqual(result["meanShiftDevicePixels"], 1)
        plateau = np.array([[0, 0, 0, .5, .5, .5, 1, 1, 1]])
        result = subject.terminator_offsets(plateau, reference, *self.masks(1))
        self.assertEqual(result["verdict"], "INCONCLUSIVE")
        self.assertEqual(result["rows"][0]["candidate"]["ambiguousIntervals"], [[3, 5]])


class VerdictTests(unittest.TestCase):
    def command(self, verb, packet):
        with tempfile.TemporaryDirectory(prefix="r003f-verdict-") as temporary:
            source = Path(temporary) / "input.json"
            source.write_text(json.dumps(packet), encoding="utf-8")
            completed = subprocess.run([sys.executable, str(Path(subject.__file__)), verb, str(source)],
                                       capture_output=True, text=True, check=False)
            return completed

    def test_nested_failure_cannot_be_hidden_by_a_parent_pass(self):
        packet = {"schemaVersion": "r003f-adjudication-input-v1", "requiredRows": ["F-INV-5"],
                  "rows": [{"id": "F-INV-5", "verdict": "PASS", "terminator": {"verdict": "FAIL"}}]}
        result = self.command("adjudicate", packet)
        self.assertEqual(result.returncode, 4, result.stderr)
        self.assertEqual(json.loads(result.stdout)["verdict"], "FAIL")

    def test_measured_without_owner_thresholds_does_not_exit_successfully(self):
        packet = {"schemaVersion": "r003f-adjudication-input-v1", "requiredRows": ["F-LEG-1"],
                  "ownerInputsRequired": True,
                  "rows": [{"id": "F-LEG-1", "metrics": {"status": "MEASURED", "litMinusSky": 4.0}}]}
        result = self.command("adjudicate", packet)
        self.assertEqual(result.returncode, 3, result.stderr)
        self.assertEqual(json.loads(result.stdout)["verdict"], "OWNER")

    def test_owner_thresholds_are_applied_without_suppressing_failures(self):
        measured = {"phaseFraction": .08, "altitudeDeg": -20, "litMinusSky": 4, "physicalMinusCalendar": 7,
                    "litCoefficientOfVariation": .5, "referenceLitCoefficientOfVariation": .5,
                    "darkLstarStandardDeviation": 1, "maskSha256": "1" * 64,
                    "nativeD1": {"verdict": "PASS"}, "skyOnlyLitMinusSky": {"withinOneLstar": True}}
        rows = subject.p1_row_verdicts(measured, {"F_L": 5, "F_U": None, "M_D": 8}, measured)
        verdicts = {row["id"]: row["verdict"] for row in rows}
        self.assertEqual(verdicts["F-LEG/F_L"], "FAIL")
        self.assertEqual(verdicts["F-D/D2"], "FAIL")
        self.assertEqual(verdicts["F-INV-4/lit"], "PASS")

    def test_legacy_diagnostic_commands_do_not_exit_zero_on_unqualified_data(self):
        for flag, function in (("--andon-reciprocal", "andon_reciprocal"),
                               ("--andon-compositor", "andon_compositor"), ("--out-census", "out_census")):
            with self.subTest(flag=flag), mock.patch.object(subject, function, return_value={"rows": [{"status": "UNQUALIFIED"}]}), \
                    mock.patch.object(sys, "argv", ["r003f_metrics.py", ".", flag]), redirect_stdout(StringIO()) as output:
                self.assertEqual(subject.main(), 2)
                self.assertEqual(json.loads(output.getvalue())["verdict"], "INCONCLUSIVE")


def audit_meta():
    audit = {"schemaVersion": "r003f-calendar-audit-v1", "arm": "B6", "source": "result", "sampleCount": 1,
             "physicalIdentity": "physical", "profileIdentity": "profile", "scene": {"size": 160}, "g0": .02 / .4, "gain": .19,
             "physicalTotalY": .4, "b0CeilingY": .02, "cap": .6, "finite": True, "coverageUnchanged": True,
             "protectedToken": False, "matchesB0Bytes": False, "notBelowB0": True, "raisedWithinCap": True,
             "verdict": "PASS", "failures": []}
    return {"arm": "B6", "servedIndexSha256": "1" * 64,
            "state": {"tier": "refined-terrain", "accepted": {"identity": "physical", "profile": "profile", "scene": {"size": 160}}}, "calendarAudit": audit,
            "calendarAuditBinding": {"status": "BOUND", "servedIndexSha256": "1" * 64,
                                     "acceptedIdentity": "physical", "acceptedProfile": "profile",
                                     "workerMessageIdentityMatched": True}}


class AuditAdmissionTests(unittest.TestCase):
    def test_an_observation_must_match_the_actual_accepted_surface(self):
        meta = audit_meta()
        meta["state"]["accepted"]["identity"] = "newer-physical-result"
        self.assertEqual(subject.native_d1(meta)["verdict"], "INCONCLUSIVE")
        meta = audit_meta()
        meta["calendarAudit"]["scene"] = {"size": 540}
        self.assertEqual(subject.native_d1(meta)["verdict"], "INCONCLUSIVE")

    def test_missing_identity_and_wrong_tier_are_withheld(self):
        self.assertEqual(subject.native_d1(audit_meta())["verdict"], "PASS")
        meta = audit_meta()
        for key in ("physicalIdentity", "profileIdentity"):
            meta["calendarAudit"].pop(key)
        for key in ("acceptedIdentity", "acceptedProfile"):
            meta["calendarAuditBinding"].pop(key)
        self.assertEqual(subject.native_d1(meta)["verdict"], "INCONCLUSIVE")
        meta = audit_meta()
        meta["calendarAudit"]["source"] = "initial-v5"
        self.assertEqual(subject.native_d1(meta)["verdict"], "INCONCLUSIVE")

    def test_contradictory_property_flags_are_not_accepted(self):
        meta = audit_meta()
        meta["calendarAudit"].update(g0=.32 / .4, gain=.32 / .4, b0CeilingY=.32, matchesB0Bytes=True)
        self.assertEqual(subject.native_d1(meta)["verdict"], "INCONCLUSIVE")
        meta["calendarAudit"]["protectedToken"] = True
        self.assertEqual(subject.native_d1(meta)["verdict"], "PASS")
        meta["calendarAudit"].update(matchesB0Bytes=False, verdict="PASS")
        self.assertEqual(subject.native_d1(meta)["verdict"], "FAIL")


def db3_packet(candidate_values=None):
    minutes = [100, 101, 102, 103]
    def sequence(values):
        return [{"geometryMinute": minute, "phaseFraction": .314, "waxing": False,
                 "altitudeDeg": altitude, "geometry": {"x": 220, "y": 10, "width": 100, "height": 100},
                 "referenceMaskSha256": "1" * 64, "referenceSha256": "2" * 64,
                 "offsetSha256": "3" * 64, "captureSha256": "4" * 64,
                 "litLstar": value}
                for minute, altitude, value in zip(minutes, [-2, 0, 2, 4], values)]
    return {"schemaVersion": "r003f-db3-input-v1", "kind": "algorithm-control", "expectedMinutes": minutes,
            "candidate": sequence(candidate_values or [10, 10.5, 11, 11.5]),
            "baseline": sequence([10, 11, 12, 13])}


class DB3Tests(unittest.TestCase):
    command = VerdictTests.command
    def test_largest_signed_rise_is_not_replaced_with_an_unfiled_zero_floor(self):
        packet = db3_packet([10, 9, 8, 7])
        for frame, value in zip(packet["baseline"], [10, 8, 6, 4]):
            frame["litLstar"] = value
        result = subject.measure_db3(packet)
        self.assertEqual(result["candidateMaximumRisePerMinute"], -1)
        self.assertEqual(result["baselineMaximumRisePerMinute"], -2)
        self.assertEqual(result["verdict"], "FAIL")

    def test_step_blend_is_measured_as_a_failure(self):
        result = self.command("db3", db3_packet([10, 10.5, 13, 13]))
        self.assertEqual(result.returncode, 4, result.stderr)
        report = json.loads(result.stdout)
        self.assertEqual(report["verdict"], "FAIL")
        self.assertEqual(report["candidateMaximumRisePerMinute"], 2.5)
        self.assertEqual(report["baselineMaximumRisePerMinute"], 1)

    def test_deleting_the_same_minute_from_both_sides_withholds(self):
        packet = db3_packet()
        del packet["candidate"][1]
        del packet["baseline"][1]
        result = self.command("db3", packet)
        self.assertEqual(result.returncode, 2, result.stderr)
        self.assertTrue(result.stdout.strip(), "missing machine-readable DB3 withholding report")
        self.assertEqual(json.loads(result.stdout)["verdict"], "INCONCLUSIVE")

    def test_matching_complete_sequence_passes_only_as_an_algorithm_control(self):
        result = subject.measure_db3(db3_packet())
        self.assertEqual(result["verdict"], "PASS")
        self.assertFalse(result["nativePixelMeasurement"])
        self.assertEqual(result["candidateMaximumRisePerMinute"], .5)

    def test_mask_phase_geometry_and_population_mutants_are_withheld(self):
        mutations = [
            lambda packet: packet["candidate"][1].update(referenceMaskSha256="9" * 64),
            lambda packet: packet["candidate"][1].update(phaseFraction=.99),
            lambda packet: packet["candidate"][1].update(waxing=True),
            lambda packet: packet["candidate"][1]["geometry"].update(x=221),
            lambda packet: packet["candidate"][1].update(litLstar=float("nan")),
            lambda packet: packet["expectedMinutes"].pop(1),
            lambda packet: packet["candidate"].reverse(),
            lambda packet: packet.update(kind="native-captures"),
        ]
        for mutate in mutations:
            with self.subTest(mutate=mutate):
                packet = db3_packet()
                mutate(packet)
                self.assertEqual(subject.measure_db3(packet)["verdict"], "INCONCLUSIVE")


if __name__ == "__main__":
    unittest.main()
