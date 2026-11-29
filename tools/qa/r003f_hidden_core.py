"""Unchanged P1 numerical/receipt definitions, with no image-decoder dependency.

Extracted verbatim from the historical r003f_hidden_sky_audit.py at SHA256
 d102a46bffe2781e1f16742c5078c53b6be938804b6139e0d43e63f393e51029.
Only its Pillow-based decode_png and unused image imports are omitted. The
historical helper remains frozen separately. No criterion or mask is changed.
"""

from collections import Counter
from copy import deepcopy
from hashlib import sha256
import json
import math
import re

import numpy as np


class EvidenceError(ValueError):
    """An input is missing, corrupt, or incompatible; never an acceptance verdict."""


def need(condition, message):
    if not condition:
        raise EvidenceError(message)


def strict_json(data):
    def pairs(items):
        result = {}
        for key, value in items:
            need(key not in result, "duplicate JSON field")
            result[key] = value
        return result

    def constant(_value):
        raise EvidenceError("non-finite JSON number")

    def finite_float(value):
        parsed = float(value)
        need(math.isfinite(parsed), "non-finite JSON number")
        return parsed

    try:
        return json.loads(data, object_pairs_hook=pairs, parse_constant=constant, parse_float=finite_float)
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        raise EvidenceError("invalid JSON encoding or syntax") from error


def number(value):
    return type(value) in (int, float) and math.isfinite(value)


def rectangle(value, label, positive=False):
    need(isinstance(value, dict), label + " rectangle missing")
    need(all(number(value.get(key)) for key in ("x", "y", "width", "height")),
         label + " rectangle is incomplete or non-finite")
    bound = 0 if positive else -1e-300
    need(value["width"] > bound and value["height"] > bound,
         label + " rectangle has invalid dimensions")


def geometry(meta):
    """Use frozen width/2 R exactly; do not circularise a non-square rectangle."""
    dpr = meta["dpr"]
    disc = meta["state"]["disc"]
    cy = disc["y"] + disc["height"] / 2
    cx = disc["x"] + disc["width"] / 2
    radius = disc["width"] / 2
    yy, xx = np.indices((530 * dpr, 325 * dpr))
    x, y = (xx + .5) / dpr, (yy + .5) / dpr
    return x, y, cx, cy, radius, np.hypot(x - cx, y - cy) / radius


def in_rect(x, y, rect, expansion=0):
    return ((x >= rect["x"] - expansion) & (x < rect["x"] + rect["width"] + expansion)
            & (y >= rect["y"] - expansion) & (y < rect["y"] + rect["height"] + expansion))


def validate_meta(meta, require_owners=False):
    need(isinstance(meta, dict), "capture receipt is not an object")
    need(not meta.get("error"), "capture receipt reports failed acquisition")
    for key in ("id", "engine", "version", "arm", "tier", "contextGroup"):
        need(isinstance(meta.get(key), str) and bool(meta[key]), "missing capture field: " + key)
    for key in ("sha256", "indexSha", "recipeSha256"):
        need(isinstance(meta.get(key), str) and re.fullmatch(r"[0-9a-f]{64}", meta[key]),
             "missing or invalid digest: " + key)
    need(type(meta.get("dpr")) is int and meta["dpr"] in (1, 2), "unregistered DPR")
    for key in ("contextSerial", "pageNumber"):
        need(type(meta.get(key)) is int and meta[key] > 0, "missing capture identity: " + key)
    state = meta.get("state")
    need(isinstance(state, dict), "capture state missing")
    for key in ("card", "disc", "buckle", "strap"):
        rectangle(state.get(key), key, positive=key in ("card", "disc"))
    need(state["card"]["width"] == 325 and state["card"]["height"] == 530, "card viewport changed")
    need(isinstance(state.get("header"), list), "header rectangles missing")
    for rect in state["header"]:
        rectangle(rect, "header")
    for key in ("current", "composed", "moonReady"):
        need(state.get(key) is True, "capture state not admitted: " + key)
    need(isinstance(state.get("tier"), str) and bool(state["tier"]), "actual surface tier missing")
    need(type(state.get("acceptedUtcMs")) is int, "render time missing")
    truth = state.get("truth")
    need(isinstance(truth, dict) and number(truth.get("phaseFraction"))
         and number(truth.get("moonAltitudeDeg")), "phase or altitude missing")
    need(0 <= truth["phaseFraction"] <= 1, "invalid phase fraction")
    samples = meta.get("skyIndices")
    need(isinstance(samples, list), "recorded sky population missing")
    size = 325 * 530 * meta["dpr"] ** 2
    need(all(type(index) is int and 0 <= index < size for index in samples), "invalid sky index")
    need(len(set(samples)) == len(samples), "duplicate sky indices change the denominator")
    x, y, cx, cy, radius, r = geometry(meta)
    eligible = (x >= 8) & (x < 317) & (y >= 8) & (y < 522) & (r >= 1.08) & (r <= 1.6)
    need(all(eligible.flat[index] for index in samples), "sky indices outside registered census support")
    runs = meta.get("ownerRuns")
    owner_complete = False
    if runs:
        need(isinstance(runs, list), "invalid owner census")
        end = 0
        for row in runs:
            need(isinstance(row, list) and len(row) == 3, "malformed owner run")
            first, length, owner = row
            need(type(first) is int and first == end and type(length) is int and length > 0,
                 "owner census has a gap, overlap, or invalid length")
            need(owner is None or isinstance(owner, str), "invalid owner type")
            end += length
        need(end == size, "owner census does not cover the full card")
        owner_complete = True
    need(not require_owners or owner_complete, "full-card owner census missing")
    return {"centerCSS": [cx, cy], "radiusCSS": radius,
            "boundingWidthMinusHeightCSS": state["disc"]["width"] - state["disc"]["height"],
            "radiusConvention": "shipped width/2, unchanged", "skyCensusCount": len(samples),
            "fullOwnerCensusAvailable": owner_complete}


def luminance(rgb):
    # Explicit same P1 sRGB decode, with no downsampling or transfer-function fit.
    c = np.arange(256, dtype=float) / 255
    linear = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    return linear[rgb] @ np.array([.2126, .7152, .0722])


def lightness(y):
    return np.where(y > 216 / 24389, 116 * np.cbrt(y) - 16, (24389 / 27) * y)


def mask_hash(lit, dark):
    return sha256(np.packbits(lit).tobytes() + np.packbits(dark).tobytes()).hexdigest()


def reference_masks(meta, reference_rgb, g0, expected_hash=None):
    _, _, _, _, _, r = geometry(meta)
    need(reference_rgb.shape == (*r.shape, 3), "reference pixel geometry differs")
    need(number(g0) and 0 <= g0 <= 1, "invalid G0 offset")
    offset_y = luminance(reference_rgb) - g0
    need(np.any(r < .95), "reference geometry has no inner pixels")
    p95 = float(np.percentile(offset_y[r < .95], 95))
    need(math.isfinite(p95) and p95 > 0, "reference has no positive sunlit signal")
    lit = (r < .95) & (offset_y >= .5 * p95)
    dark = (r < .92) & (offset_y <= .05 * p95)
    digest = mask_hash(lit, dark)
    need(np.any(lit), "reference contains no lit-mask samples")
    need(expected_hash is None or digest == expected_hash, "frozen reference mask mismatch")
    return lit, dark, {"g0": float(g0), "p95": p95, "maskSha256": digest,
                       "litCount": int(lit.sum()), "darkCount": int(dark.sum())}


def sky_annulus(meta):
    validate_meta(meta)
    x, y, _, _, _, r = geometry(meta)
    header = np.zeros(r.shape, dtype=bool)
    for rect in meta["state"]["header"]:
        header |= in_rect(x, y, rect, 2)
    inset = (x >= 8) & (x < 317) & (y >= 8) & (y < 522)
    hit = np.zeros(r.size, dtype=bool)
    hit[meta["skyIndices"]] = True
    hit = hit.reshape(r.shape)
    trials = []
    minimum = 600 * meta["dpr"] ** 2
    for drop, outer in [(False, n / 10) for n in range(13, 17)] + [(True, 1.6)]:
        sky = inset & ~header & (r >= 1.08) & (r <= outer)
        if not drop:
            sky &= hit
        count = int(sky.sum())
        trials.append({"outerR": outer, "droppedHitTest": drop, "count": count})
        if count >= minimum:
            return sky, {"status": "SUFFICIENT_SAMPLES", "minimum": minimum, "trials": trials,
                         "outerR": outer, "droppedHitTest": drop, "skyCount": count,
                         "skyMaskSha256": sha256(np.packbits(sky).tobytes()).hexdigest()}
    return None, {"status": "INCONCLUSIVE", "reason": "insufficient clipped annulus samples",
                  "minimum": minimum, "trials": trials, "skyCount": int(sky.sum())}


def centered_control(rgb, lit, sky):
    need(sky is not None and lit.shape == sky.shape == rgb.shape[:2], "control mask geometry differs")
    need(np.any(lit) and np.any(sky), "control has an empty sample population")
    y = luminance(rgb)
    lit_y, sky_y = float(y[lit].mean()), float(np.median(y[sky]))
    lit_l, sky_l = float(lightness(lit_y)), float(lightness(sky_y))
    lit_median_l = float(lightness(np.median(y[lit])))
    delta = lit_l - sky_l
    return {"litCount": int(lit.sum()), "skyCount": int(sky.sum()),
            "litMeanY": lit_y, "skyMedianY": sky_y, "litMeanLstar": lit_l,
            "skyMedianLstar": sky_l, "differenceLstar": delta,
            "unchangedOneLstarBoundMet": abs(delta) <= 1,
            "descriptiveDecompositionOnly": {
                "litMeanMinusLitMedianLstar": lit_l - lit_median_l,
                "litMedianMinusSkyMedianLstar": lit_median_l - sky_l}}


WEATHER_CLOCK_FIELDS = ("lastAttemptElapsedMs", "nextEligibleInMs")


def weather_scene(meta):
    """Compare the recorded weather scene, preserving only the two known clocks separately."""
    state = meta["state"]
    need(isinstance(state.get("solar"), dict)
         and number(state["solar"].get("nativeLunarElevation")), "solar scene input missing or invalid")
    need(isinstance(state.get("weather"), dict), "weather scene input missing or invalid")
    value = deepcopy(state["weather"])
    need("rawCode" in value and number(value["rawCode"]), "weather condition input missing or invalid")
    retry = value.get("retry", {})
    need(isinstance(retry, dict), "weather retry receipt malformed")
    retries = retry.get("weather", {})
    need(isinstance(retries, dict), "weather retry timer receipt malformed")
    for key in WEATHER_CLOCK_FIELDS:
        retries.pop(key, None)
    return value


def frozen_science_inputs(anchor, candidate, require_same_session=False):
    """Permit frozen attribution only after exact applicable input equality.

Different real sessions/recipe hashes are disclosed, never made into one session.
This check is not native measurement admission or a replacement for local refs.
"""
    anchor_session, base = anchor
    candidate_session, meta = candidate
    validate_meta(base)
    validate_meta(meta)
    need(base["arm"] == meta["arm"] == "B0", "frozen hidden attribution requires stock B0 inputs")
    receipt_keys = ("engine", "version", "dpr", "arm", "tier", "indexSha", "requestedRaster",
                    "contextGroup", "f", "wax")
    for key in receipt_keys:
        need(key in base and key in meta and meta[key] == base[key], "frozen receipt mismatch: " + key)
    state_keys = ("card", "disc", "header", "buckle", "strap", "strapFilters", "strapText", "tier",
                  "quality", "up", "calendarWeight", "acceptedUtcMs", "solar", "accepted", "beam")
    for key in state_keys:
        need(key in base["state"] and key in meta["state"] and meta["state"][key] == base["state"][key],
             "frozen state mismatch: " + key)
    need(weather_scene(meta) == weather_scene(base), "frozen weather scene mismatch")
    for key in ("phaseFraction", "moonAltitudeDeg"):
        need(meta["state"]["truth"][key] == base["state"]["truth"][key], "frozen lunar scene mismatch: " + key)
    need(meta["skyIndices"] == base["skyIndices"], "frozen sky census population mismatch")
    same_session = candidate_session == anchor_session
    if require_same_session:
        need(same_session and meta["contextSerial"] == base["contextSerial"]
             and meta["recipeSha256"] == base["recipeSha256"], "local hidden/base session or recipe mismatch")
    return {"frozenScienceInputsEquivalent": True, "sameSession": same_session,
            "anchorSession": anchor_session, "candidateSession": candidate_session,
            "anchorContextSerial": base["contextSerial"], "candidateContextSerial": meta["contextSerial"],
            "anchorRecipeSha256": base["recipeSha256"], "candidateRecipeSha256": meta["recipeSha256"],
            "receiptFieldsCompared": list(receipt_keys), "stateFieldsCompared": list(state_keys),
            "skyCensusExactlyEqual": True,
            "separateWeatherWallClockFields": ["weather.retry.weather." + key for key in WEATHER_CLOCK_FIELDS],
            "scope": "exact frozen input attribution only; distinct sessions remain distinct; no native equivalence claim"}


def comparable_inputs(captures):
    """Require actual session container, not contextSerial=1 across launches.

Each value is (session identifier, receipt). Equal raw PNG bytes may be resolved
elsewhere, but receipt/session identities must never be transplanted with them.
Reference tier is reported separately, retaining the shipped initial/refined use.
"""
    need(set(captures) == {"base", "reference", "offset", "hidden"}, "four P1 receipts required")
    base_session, base = captures["base"]
    for role, (session, meta) in captures.items():
        validate_meta(meta)
        need(session == base_session, "P1 inputs are from different sessions")
        for key in ("engine", "version", "dpr", "contextGroup", "contextSerial", "indexSha", "recipeSha256"):
            need(meta.get(key) == base.get(key), "P1 receipt mismatch: " + key)
        for key in ("card", "disc", "header", "buckle", "strap", "acceptedUtcMs", "solar"):
            need(meta["state"].get(key) == base["state"].get(key), "P1 state mismatch: " + key)
        # These two live retry countdowns measure elapsed wall time, not the
        # fixed scene. Retain their existence as a disclosed comparison limit.
        need(weather_scene(meta) == weather_scene(base), "P1 weather scene mismatch")
        need(meta["state"]["truth"]["moonAltitudeDeg"] == base["state"]["truth"]["moonAltitudeDeg"],
             "P1 altitude mismatch")
        if role != "offset":
            need(meta["state"]["truth"]["phaseFraction"] == base["state"]["truth"]["phaseFraction"],
                 "P1 phase mismatch")
            need(meta.get("wax") == base.get("wax"), "P1 waxing sense mismatch")
        if role in ("offset", "hidden"):
            need(meta["state"]["tier"] == base["state"]["tier"], "P1 non-reference tier mismatch")
    ref, offset, hidden = [captures[k][1] for k in ("reference", "offset", "hidden")]
    profile = ref["state"].get("accepted", {}).get("scene", {}).get("profile", {})
    need(ref.get("reference") is True and ref["state"].get("up") == 1
         and profile.get("mode") == "reference", "reference is not the unboosted same-altitude profile")
    need(offset["state"]["truth"]["phaseFraction"] == .01 and offset["state"].get("up") == 0,
         "G0 input is not the f=.01 calendar capture")
    need(hidden.get("skyOnly") is True or hidden.get("visibilityHide") is True, "hidden receipt has no hide treatment")
    return {"metadataComparable": True,
            "separateWeatherWallClockFields": ["weather.retry.weather." + key for key in WEATHER_CLOCK_FIELDS],
            "referenceTierEqualsBase": ref["state"]["tier"] == base["state"]["tier"],
            "referenceTier": ref["state"]["tier"], "baseTier": base["state"]["tier"],
            "scope": "necessary metadata consistency only; native sky equivalence not inferred"}


def pixel_comparison(meta, before, after):
    x, y, _, _, _, r = geometry(meta)
    need(before.shape == after.shape == (*r.shape, 3), "pixel comparison geometry differs")
    signed = after.astype(np.int16) - before.astype(np.int16)
    maximum = np.abs(signed).max(axis=2)
    masks = {"inner": r < .9, "disc": r <= 1.06, "outside": r > 1.06,
             "buckle": in_rect(x, y, meta["state"]["buckle"]),
             "strap": in_rect(x, y, meta["state"]["strap"])}
    return {key: {"count": int(np.count_nonzero(maximum[mask])),
                  "max": int(maximum[mask].max(initial=0))} for key, mask in masks.items()}


def signed_rows_match(meta, before, after, rows):
    _, _, _, _, _, r = geometry(meta)
    need(before.shape == after.shape == (*r.shape, 3), "signed pixel geometry differs")
    signed = after.astype(np.int16) - before.astype(np.int16)
    ys, xs = np.nonzero((signed != 0).any(axis=2) & (r > 1.06))
    expected = {(int(x), int(y)): signed[y, x].tolist() for y, x in zip(ys, xs)}
    actual = {}
    owners = Counter()
    need(isinstance(rows, list), "signed pixel list missing")
    for row in rows:
        point = row.get("devicePixel")
        need(isinstance(point, list) and len(point) == 2 and all(type(v) is int for v in point),
             "invalid signed pixel coordinate")
        point = tuple(point)
        need(point not in actual, "duplicate signed pixel coordinate")
        actual[point] = row.get("deltaRGB")
        need(isinstance(row.get("owner"), str) and row["owner"], "signed owner label missing")
        owners[row["owner"]] += 1
    need(actual == expected, "signed pixel list differs from decoded images")
    return {"signedCoordinatesAndDeltasMatch": True, "count": len(actual),
            "recordedOwners": dict(sorted(owners.items())),
            "ownerAttributionScope": "recorded labels; DOM ownership was not independently reacquired"}
