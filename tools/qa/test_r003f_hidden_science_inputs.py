"""New synthetic guards; these are not the ten archived campaign tests."""
from copy import deepcopy
import unittest

from r003f_hidden_core import (EvidenceError, comparable_inputs,
    frozen_science_inputs, strict_json)
from test_r003f_hidden_sky_audit import comparable_fixture, fixture


def frozen_fixture():
    meta = fixture()
    meta.update(requestedRaster="gpu")
    meta["state"].update(strapFilters={"filter": "none"}, strapText="synthetic",
                         calendarWeight=1, beam=0)
    return meta


class FrozenScienceGuards(unittest.TestCase):
    def setUp(self):
        self.base = frozen_fixture()

    def compare(self, other, session="synthetic-one", same=True):
        return frozen_science_inputs(("synthetic-one", self.base),
                                     (session, other), require_same_session=same)

    def test_geometry_changes_fail_for_each_hidden_role(self):
        for role in ("parentOnly", "childZero", "visibilityOnly"):
            for key in ("x", "height"):
                with self.subTest(role=role, key=key):
                    other = deepcopy(self.base)
                    other["state"]["disc"][key] += .01
                    with self.assertRaises(EvidenceError):
                        self.compare(other)

    def test_source_change_fails(self):
        other = deepcopy(self.base)
        other["indexSha"] = "a" * 64
        with self.assertRaises(EvidenceError):
            self.compare(other)

    def test_phase_altitude_clock_weather_changes_fail(self):
        for field in ("phase", "altitude", "clock", "weather"):
            other = deepcopy(self.base)
            if field == "phase":
                other["state"]["truth"]["phaseFraction"] = .75
            elif field == "altitude":
                other["state"]["truth"]["moonAltitudeDeg"] += .01
            elif field == "clock":
                other["state"]["acceptedUtcMs"] += 1
            else:
                other["state"]["weather"]["rawCode"] = 2
            with self.subTest(field=field), self.assertRaises(EvidenceError):
                self.compare(other)

    def test_local_session_serial_and_recipe_must_match(self):
        with self.assertRaises(EvidenceError):
            self.compare(deepcopy(self.base), session="synthetic-two")
        for field, value in (("contextSerial", 2), ("recipeSha256", "a" * 64)):
            other = deepcopy(self.base)
            other[field] = value
            with self.subTest(field=field), self.assertRaises(EvidenceError):
                self.compare(other)

    def test_cross_session_attribution_stays_explicit(self):
        other = deepcopy(self.base)
        other["contextSerial"] = 2
        other["recipeSha256"] = "a" * 64
        result = self.compare(other, session="synthetic-two", same=False)
        self.assertFalse(result["sameSession"])
        self.assertEqual(result["candidateContextSerial"], 2)
        self.assertNotEqual(result["anchorRecipeSha256"], result["candidateRecipeSha256"])

    def test_sky_population_change_fails(self):
        other = deepcopy(self.base)
        # This is an individually valid sample in the original annulus support.
        other["skyIndices"] = [int(61 * 325 + 290)]
        with self.assertRaises(EvidenceError):
            self.compare(other)

    def test_missing_core_scene_inputs_do_not_compare_equal(self):
        for key in ("solar", "weather"):
            items = comparable_fixture()
            for _, meta in items.values():
                del meta["state"][key]
            with self.subTest(key=key), self.assertRaises(EvidenceError):
                comparable_inputs(items)

    def test_overflow_is_nonfinite_even_without_literal_nan(self):
        for data in ('{"x":1e309}', '{"nested":[-1e309]}'):
            with self.subTest(data=data), self.assertRaises(EvidenceError):
                strict_json(data)

    def test_only_two_declared_weather_clocks_are_excluded(self):
        self.base["state"]["weather"]["retry"] = {"weather": {
            "lastAttemptElapsedMs": 100, "nextEligibleInMs": 1000, "attempts": 1}}
        other = deepcopy(self.base)
        other["state"]["weather"]["retry"]["weather"]["lastAttemptElapsedMs"] = 101
        other["state"]["weather"]["retry"]["weather"]["nextEligibleInMs"] = 999
        self.compare(other)
        other["state"]["weather"]["retry"]["weather"]["attempts"] = 2
        with self.assertRaises(EvidenceError):
            self.compare(other)

    def test_missing_shared_state_fields_fail_closed(self):
        for field in ("strapFilters", "strapText", "calendarWeight", "beam"):
            other = deepcopy(self.base)
            del other["state"][field]
            with self.subTest(field=field), self.assertRaises(EvidenceError):
                self.compare(other)


if __name__ == "__main__":
    unittest.main(verbosity=2)
