"""R2 receipt/representation counterexamples; all pixels and receipts are synthetic.

These test new raw-input admission, not the unchanged historical helper's API.
No test changes the P1 mask, clipped annulus, original bound or native authority.
"""
from copy import deepcopy
from hashlib import sha256
import struct
import unittest
from unittest.mock import patch
import zlib

import numpy as np

from r003f_hidden_raw import analyze_raw
from r003f_hidden_core import EvidenceError
from test_r003f_hidden_raw import raw_fixture, encoded
from r003f_hidden_test_fixtures import indexed_png, animated_png


def replace(capture, data):
    capture["png"] = data
    capture["meta"]["sha256"] = sha256(data).hexdigest()


def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))


def insert_after_ihdr(data, kind, payload):
    return data[:33] + chunk(kind, payload) + data[33:]


def simple_png(*, filtered=None, compressed=None):
    header = struct.pack(">IIBBBBB", 325, 530, 8, 2, 0, 0, 0)
    if filtered is None:
        filtered = (b"\0" + bytes([64]) * (325 * 3)) * 530
    if compressed is None:
        compressed = zlib.compress(filtered)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", compressed) + chunk(b"IEND", b"")


class RawReceiptAdmission(unittest.TestCase):
    def reject(self, captures, reason):
        with self.assertRaisesRegex(EvidenceError, reason):
            analyze_raw(captures)

    def test_hidden_requested_raster_must_match_known_base_request(self):
        captures = raw_fixture()
        captures["hidden"]["meta"]["requestedRaster"] = "disabled"
        self.reject(captures, "raster|requestedRaster")

    def test_required_raster_is_neither_unknown_nor_null(self):
        for value in (None, "", "invented-raster", True):
            captures = raw_fixture()
            for capture in captures.values(): capture["meta"]["requestedRaster"] = value
            with self.subTest(value=value): self.reject(captures, "raster")

    def test_hidden_full_profile_drift_rejects_even_if_mode_is_unchanged(self):
        captures = raw_fixture()
        captures["hidden"]["meta"]["state"]["accepted"]["scene"]["profile"]["exposure"] += 1
        self.reject(captures, "accepted|profile")

    def test_reference_common_profile_parameters_cannot_drift(self):
        for key in ("exposure", "knee"):
            captures = raw_fixture()
            captures["reference"]["meta"]["state"]["accepted"]["scene"]["profile"][key] *= 2
            with self.subTest(key=key): self.reject(captures, "profile")

    def test_offset_profile_matches_base_despite_intentional_phase_difference(self):
        captures = raw_fixture()
        captures["offset"]["meta"]["state"]["accepted"]["scene"]["profile"]["lift"] += .001
        self.reject(captures, "profile")

    def test_hidden_profile_and_display_weights_cannot_be_replaced_by_reference(self):
        captures = raw_fixture()
        state = captures["hidden"]["meta"]["state"]
        state["accepted"]["scene"]["profile"].update(mode="reference", lift=0)
        state.update(up=1, calendarWeight=0)
        self.reject(captures, "profile|up|calendarWeight|accepted")

    def test_profile_contract_rejects_unknown_values_in_every_role(self):
        for role in ("base", "reference", "offset", "hidden", "restored", "sham"):
            for key, value in (("exposure", None), ("exposure", 0), ("knee", -1),
                               ("lift", float("nan")), ("colour_basis", "other"),
                               ("profile_id", ""), ("schema", "other")):
                captures = raw_fixture()
                captures[role]["meta"]["state"]["accepted"]["scene"]["profile"][key] = value
                with self.subTest(role=role, key=key, value=value): self.reject(captures, "profile|accepted")

    def test_requested_phase_must_equal_recorded_truth_in_each_role(self):
        for role in ("base", "reference", "offset", "hidden", "restored", "sham"):
            captures = raw_fixture()
            captures[role]["meta"]["f"] = .75
            with self.subTest(role=role): self.reject(captures, "phase|f")

    def test_requested_and_recorded_sense_are_known_booleans(self):
        for scope, key in (("meta", "wax"), ("truth", "waxing")):
            for value in (None, 0, "false", "MISSING"):
                captures = raw_fixture()
                for capture in captures.values():
                    target = capture["meta"] if scope == "meta" else capture["meta"]["state"]["truth"]
                    if value == "MISSING": del target[key]
                    else: target[key] = value
                with self.subTest(scope=scope, value=value): self.reject(captures, "sense|wax")

    def test_actual_sense_must_match_requested_sense_and_offset_sense(self):
        captures = raw_fixture()
        captures["hidden"]["meta"]["state"]["truth"]["waxing"] = True
        self.reject(captures, "sense|wax")
        captures = raw_fixture()
        captures["offset"]["meta"]["wax"] = True
        captures["offset"]["meta"]["state"]["truth"]["waxing"] = True
        self.reject(captures, "sense|wax")

    def test_altitude_domains_are_physical_even_when_all_receipts_agree(self):
        for section, key in (("truth", "moonAltitudeDeg"), ("solar", "nativeLunarElevation")):
            for value in (-90.01, 90.01, 181):
                captures = raw_fixture()
                for capture in captures.values(): capture["meta"]["state"][section][key] = value
                with self.subTest(section=section, value=value): self.reject(captures, "altitude|elevation")

    def test_known_weights_and_beam_do_not_admit_null_or_boolean_equivalence(self):
        for key in ("up", "calendarWeight", "beam"):
            for value in (None, True, -0.01, 1.01, float("inf")):
                captures = raw_fixture()
                for role, capture in captures.items():
                    if key == "up" and role == "reference": continue
                    capture["meta"]["state"][key] = value
                with self.subTest(key=key, value=value): self.reject(captures, "weight|beam|G0|up")

    def test_recorded_decimal_beam_string_is_supported_without_null_coercion(self):
        captures = raw_fixture()
        for capture in captures.values(): capture["meta"]["state"]["beam"] = "0.000"
        result = analyze_raw(captures)
        self.assertFalse(result["nativeQualified"])
        self.assertEqual(result["centeredControl"]["differenceLstar"], 0)

    def test_f_point02_and_below_never_emit_a_lit_control(self):
        for value in (0, .01, .02):
            captures = raw_fixture()
            for role, capture in captures.items():
                if role != "offset":
                    capture["meta"]["f"] = value
                    capture["meta"]["state"]["truth"]["phaseFraction"] = value
            with self.subTest(value=value): self.reject(captures, "disc.statistics|phase domain")

    def test_valid_domain_above_point02_preserves_intentional_reference_and_offset(self):
        captures = raw_fixture()
        for role, capture in captures.items():
            if role != "offset":
                capture["meta"]["f"] = .02000001
                capture["meta"]["state"]["truth"]["phaseFraction"] = .02000001
        result = analyze_raw(captures)
        self.assertEqual(result["centeredControl"]["differenceLstar"], 0)
        self.assertFalse(result["nativeQualified"])


class RawPngAdmission(unittest.TestCase):
    def reject(self, data, reason):
        captures = raw_fixture()
        replace(captures["hidden"], data)
        with self.assertRaisesRegex(EvidenceError, reason): analyze_raw(captures)

    def test_16bit_gray_cannot_collapse_distinct_photometric_samples(self):
        samples = np.full((530, 325), 256, dtype=np.uint16)
        samples[30:90, 210:270] = 4096
        self.reject(encoded(samples), "8.bit|truecolor|representation")

    def test_gray_and_indexed_pngs_are_rejected_instead_of_normalized(self):
        self.reject(encoded(np.full((530, 325), 64, dtype=np.uint8)), "RGB|truecolor|representation")
        self.reject(indexed_png(), "RGB|truecolor|representation")

    def test_alpha_change_is_rejected_before_any_rgb_equality_claim(self):
        captures = raw_fixture()
        rgba = np.full((530, 325, 4), 64, dtype=np.uint8)
        rgba[..., 3] = 255
        replace(captures["base"], encoded(rgba))
        rgba[400, 100, 3] = 0
        replace(captures["restored"], encoded(rgba))
        with self.assertRaisesRegex(EvidenceError, "opaque|alpha"): analyze_raw(captures)

    def test_opaque_rgba_is_explicitly_admitted_with_rgb_scoped_equality(self):
        captures = raw_fixture()
        for role in ("base", "restored"):
            rgba = np.full((530, 325, 4), 64, dtype=np.uint8)
            rgba[..., 3] = 255
            replace(captures[role], encoded(rgba))
        result = analyze_raw(captures)
        self.assertNotIn("fullImageEqual", result["restored"])
        self.assertIn("rgbImageEqual", result["restored"])
        self.assertTrue(result["restored"]["rgbImageEqual"])
        self.assertEqual(result["rawInputs"]["base"]["pngRepresentation"]["alpha"], "all-255")

    def test_transfer_metadata_is_rejected_instead_of_ignored(self):
        original = raw_fixture()["hidden"]["png"]
        for kind, payload in ((b"gAMA", struct.pack(">I", 100000)),
                              (b"gAMA", struct.pack(">I", 45455)),
                              (b"iCCP", b"test\0\0" + zlib.compress(b"not-a-profile")),
                              (b"cHRM", bytes(32)), (b"cICP", bytes(4))):
            with self.subTest(kind=kind): self.reject(insert_after_ihdr(original, kind, payload), "unsupported.*chunk|colour")

    def test_srgb_tag_is_reported_and_untagged_assumption_is_explicit(self):
        captures = raw_fixture()
        replace(captures["hidden"], insert_after_ihdr(captures["hidden"]["png"], b"sRGB", b"\0"))
        result = analyze_raw(captures)
        self.assertIn("pngRepresentation", result["rawInputs"]["hidden"])
        self.assertEqual(result["rawInputs"]["hidden"]["pngRepresentation"]["srgbChunkIntent"], 0)
        self.assertIsNone(result["rawInputs"]["base"]["pngRepresentation"]["srgbChunkIntent"])
        self.assertIn("untagged", result["rawInputs"]["base"]["pngRepresentation"]["transferInterpretation"])

    def test_malformed_duplicate_or_late_srgb_is_rejected(self):
        original = raw_fixture()["hidden"]["png"]
        examples = [insert_after_ihdr(original, b"sRGB", b"\4"),
                    insert_after_ihdr(original, b"sRGB", b""),
                    insert_after_ihdr(insert_after_ihdr(original, b"sRGB", b"\0"), b"sRGB", b"\0"),
                    original[:-12] + chunk(b"sRGB", b"\0") + original[-12:]]
        for data in examples:
            with self.subTest(sha=sha256(data).hexdigest()): self.reject(data, "sRGB")

    def test_apng_is_rejected_instead_of_selecting_frame_zero(self):
        self.reject(animated_png(), "unsupported.*chunk|animation")

    def test_iend_is_mandatory_and_terminal_with_no_trailing_bytes(self):
        original = raw_fixture()["hidden"]["png"]
        for data in (original[:-12], original + b"extra", original + original[-12:]):
            with self.subTest(length=len(data)): self.reject(data, "IEND|trailing|complete")

    def test_crc_and_required_chunk_order_are_checked(self):
        original = raw_fixture()["hidden"]["png"]
        crc_bad = bytearray(original)
        crc_bad[32] ^= 1
        self.reject(bytes(crc_bad), "CRC")
        self.reject(original[:33] + original[8:33] + original[33:], "IHDR|chunk order")
        self.reject(original[:8] + original[33:-12] + original[8:33] + original[-12:], "IHDR|first")

    def test_interlaced_representation_is_explicitly_unsupported(self):
        original = raw_fixture()["hidden"]["png"]
        header = bytearray(original[16:29])
        header[-1] = 1
        self.reject(original[:8] + chunk(b"IHDR", bytes(header)) + original[33:], "interlac|representation")

    def test_complete_bounded_zlib_population_is_required(self):
        raw = (b"\0" + bytes([64]) * (325 * 3)) * 530
        data = zlib.compress(raw)
        for compressed in (data[:-1], data + b"extra", zlib.compress(raw[:-1]), zlib.compress(raw + b"\0")):
            with self.subTest(sha=sha256(compressed).hexdigest()): self.reject(simple_png(compressed=compressed), "zlib|scanline|population")

    def test_invalid_filter_is_not_an_admitted_scanline(self):
        filtered = (b"\5" + bytes([64]) * (325 * 3)) * 530
        self.reject(simple_png(filtered=filtered), "filter")

    def test_simple_valid_stream_preserves_exact_rgb_control(self):
        captures = raw_fixture()
        replace(captures["hidden"], simple_png())
        result = analyze_raw(captures)
        self.assertEqual(result["centeredControl"]["differenceLstar"], 0)
        self.assertFalse(result["nativeQualified"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
