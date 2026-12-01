"""Measure issue 140 PNG captures and verify the positive and repeat controls."""

from argparse import ArgumentParser
from bisect import bisect_right
from hashlib import sha256
from functools import lru_cache
from collections import OrderedDict
from copy import deepcopy
import json
import math
from pathlib import Path
import re
import sys

import numpy as np
from r003f_hidden_core import EvidenceError, reference_masks, strict_json
from r003f_hidden_png import decode_png

try:
    from PIL import Image, ImageDraw
except ImportError:
    Image = ImageDraw = None

SRGB = np.arange(256) / 255
LINEAR = np.where(SRGB <= .04045, SRGB / 12.92, ((SRGB + .055) / 1.055) ** 2.4)
Y_WEIGHTS = np.array([.2126, .7152, .0722])
SCHEMA_VERSION = "r003f-measurement-v2"


def lightness(y):
    return np.where(y > 216 / 24389, 116 * np.cbrt(y) - 16, (24389 / 27) * y)


def variation(values):
    if not values.size or not np.all(np.isfinite(values)):
        return None
    mean = values.mean()
    return (0.0 if np.all(values == values.flat[0]) else float(values.std() / mean)) if mean > 0 else None


def _row_crossings(line, lit, dark, inside):
    """Account for all 50% crossings, including plateaus with no unique point."""
    low, high = float(np.median(line[dark])), float(np.median(line[lit]))
    result = {"darkMedianY": low, "litMedianY": high, "crossings": [], "ambiguousIntervals": []}
    if not (math.isfinite(low) and math.isfinite(high) and high > low
            and np.all(np.isfinite(line[inside]))):
        return {**result, "status": "INVALID_MEDIANS"}
    values = (line - low) / (high - low) - .5
    for first in range(len(line) - 1):
        if inside[first] and inside[first + 1] and values[first] * values[first + 1] < 0:
            result["crossings"].append({"position": float(first - values[first] / (values[first + 1] - values[first])),
                                         "direction": 1 if values[first + 1] > values[first] else -1})
    # An isolated exact-level sample is a unique crossing. An exact-level run
    # that straddles the level is an interval, never a chosen endpoint.
    zeros = np.flatnonzero(inside & (values == 0))
    for run in np.split(zeros, np.flatnonzero(np.diff(zeros) != 1) + 1) if len(zeros) else []:
        first, last = int(run[0]), int(run[-1])
        if (first > 0 and last + 1 < len(line) and inside[first - 1] and inside[last + 1]
                and values[first - 1] * values[last + 1] < 0):
            if first == last:
                result["crossings"].append({"position": float(first),
                                             "direction": 1 if values[last + 1] > 0 else -1})
            else:
                result["ambiguousIntervals"].append([first, last])
    result["crossings"].sort(key=lambda crossing: crossing["position"])
    result["status"] = ("AMBIGUOUS" if result["ambiguousIntervals"] else
                        "MEASURED" if result["crossings"] else "MISSING_CROSSING")
    return result


def terminator_offsets(candidate, reference, lit, dark, inside):
    arrays = (candidate, reference, lit, dark, inside)
    if any(value.shape != lit.shape for value in arrays) or lit.ndim != 2:
        raise ValueError("terminator pixel and mask dimensions differ")
    rows, excluded, shifts = [], [], []
    for index in range(lit.shape[0]):
        if not np.any(lit[index]) or not np.any(dark[index]):
            excluded.append({"row": index, "reason": "row has no lit or dark aperture",
                             "litCount": int(lit[index].sum()), "darkCount": int(dark[index].sum())})
            continue
        sides = [_row_crossings(image[index], lit[index], dark[index], inside[index])
                 for image in (candidate, reference)]
        a, b = [side["crossings"] for side in sides]
        comparable = (all(side["status"] == "MEASURED" for side in sides) and len(a) == len(b)
                      and all(x["direction"] == y["direction"] for x, y in zip(a, b)))
        delta = [abs(x["position"] - y["position"]) for x, y in zip(a, b)] if comparable else []
        rows.append({"row": index, "status": "MATCHED" if comparable else "INCONCLUSIVE",
                     "candidate": sides[0], "reference": sides[1], "shiftsDevicePixels": delta})
        shifts.extend(delta)
    complete = bool(rows) and all(row["status"] == "MATCHED" for row in rows)
    mean = float(np.mean(shifts)) if complete and shifts else None
    maximum = float(max(shifts)) if complete and shifts else None
    verdict = ("PASS" if mean <= .25 and maximum <= 1 else "FAIL") if mean is not None else "INCONCLUSIVE"
    return {"schemaVersion": SCHEMA_VERSION, "verdict": verdict,
            "matching": "all crossings, ordered by device x with equal direction and count; no nearest selection",
            "rowsWithBothMasks": len(rows), "matchedRows": sum(row["status"] == "MATCHED" for row in rows),
            "matchedCrossings": len(shifts), "unmatchedRows": [row["row"] for row in rows if row["status"] != "MATCHED"],
            "excludedRows": excluded, "rows": rows,
            "meanShiftDevicePixels": mean, "maxShiftDevicePixels": maximum}


def dark_signal(luminance, region):
    if not np.any(region):
        return None, np.zeros(region.shape, dtype=bool)
    median = float(np.median(luminance[region]))
    maximum = float(np.max(luminance[region]))
    center = luminance[1:-1, 1:-1]
    peaks = np.zeros(region.shape, dtype=bool)
    inner = region[1:-1, 1:-1] & (center > 3 * median)
    for y, x in ((0, 1), (1, 0), (1, 2), (2, 1)):
        inner &= center > luminance[y:y+center.shape[0], x:x+center.shape[1]]
    peaks[1:-1, 1:-1] = inner
    return {"medianY": median, "maxY": maximum, "maxToMedian": maximum / median if median > 0 else None,
            "localPeaksAboveTripleMedian": int(np.count_nonzero(peaks))}, peaks


def _capture_bytes(root, name):
    if not isinstance(name, str) or Path(name).name != name or name in ("", ".", ".."):
        raise ValueError("capture name must be one local basename")
    metadata_bytes = (root / (name + ".json")).read_bytes()
    meta = strict_json(metadata_bytes.decode("utf-8"))
    if not isinstance(meta, dict):
        raise ValueError("capture metadata must be an object")
    data = root / (name + ".png")
    if meta.get("error"):
        raise ValueError(f"{name} did not reach capture: {meta['error']}")
    raw = data.read_bytes()
    if sha256(raw).hexdigest() != meta["sha256"]:
        raise ValueError(f"{name} image digest mismatch")
    return meta, raw, sha256(metadata_bytes).hexdigest()


def read_capture(root, name):
    meta, raw, _ = _capture_bytes(root, name)
    rgb = _decoded_capture(raw, meta["sha256"], meta["dpr"])
    if list(rgb.shape[:2]) != [530 * meta["dpr"], 325 * meta["dpr"]]:
        raise ValueError(f"{name} image does not match the registered viewport")
    return meta, rgb


@lru_cache(maxsize=8)
def _decoded_capture(raw, digest, dpr):
    """Use the already registered pinned PNG route; cache at most eight cards."""
    rgb = decode_png(raw, digest, dpr)
    rgb.flags.writeable = False
    return rgb


def require_sheet_renderer():
    if Image is None or ImageDraw is None:
        raise ValueError("Pillow is required for private owner sheet rendering; numerical measurements need only NumPy and Node")


def grid(rgb, meta):
    dpr = meta["dpr"]
    disc = meta["state"]["disc"]
    if type(dpr) is not int or dpr not in (1, 2):
        raise ValueError("unregistered device-pixel ratio")
    if (any(type(disc.get(key)) not in (int, float) or not math.isfinite(disc[key])
            for key in ("x", "y", "width", "height")) or disc["width"] <= 0 or disc["height"] <= 0):
        raise ValueError("non-positive or non-finite disc geometry")
    cx = disc["x"] + disc["width"] / 2
    cy = disc["y"] + disc["height"] / 2
    radius = disc["width"] / 2
    yi, xi = np.indices(rgb.shape[:2])
    x = (xi + .5) / dpr
    y = (yi + .5) / dpr
    return x, y, cx, cy, radius, np.hypot(x - cx, y - cy) / radius


def in_rect(x, y, rect, expansion=0):
    return ((x >= rect["x"] - expansion) & (x < rect["x"] + rect["width"] + expansion)
            & (y >= rect["y"] - expansion) & (y < rect["y"] + rect["height"] + expansion))


def compare(meta, before, after):
    x, y, _, _, _, r = grid(before, meta)
    delta = np.abs(before.astype(np.int16) - after).max(axis=2)
    buckle = in_rect(x, y, meta["state"]["buckle"])
    strap = in_rect(x, y, meta["state"]["strap"])
    names = {"inner": r < .90, "disc": r <= 1.06, "outside": r > 1.06, "buckle": buckle, "strap": strap}
    return {name: {"count": int(np.count_nonzero(delta[mask])), "max": int(delta[mask].max(initial=0))}
            for name, mask in names.items()}


def owned_outside_pixels(meta, delta, excess, radius, r):
    runs = meta["ownerRuns"]
    starts = [run[0] for run in runs]
    width = delta.shape[1]
    outside = []
    for y, x in zip(*np.nonzero((delta != 0).any(axis=2) & (r > 1.06))):
        index = int(y * width + x)
        first, length, owner = runs[bisect_right(starts, index) - 1]
        assert first <= index < first + length
        outside.append({"devicePixel": [int(x), int(y)], "owner": owner,
                        "distanceToLimbCSS": float((r[y, x] - 1) * radius),
                        "deltaRGB": delta[y, x].tolist(), "beyondB0Envelope": bool(excess[y, x])})
    return outside


def pixel_controls(root, names):
    (meta, a), (repeat, b) = [read_capture(root, name) for name in names]
    assert meta["arm"] == repeat["arm"] == "B0" and meta["indexSha"] == repeat["indexSha"]
    assert meta["state"]["disc"] == repeat["state"]["disc"] and np.array_equal(a, b)
    x, y, _, _, radius, r = grid(a, meta)
    hit_sky = np.zeros(r.shape, dtype=bool)
    hit_sky.flat[meta["skyIndices"]] = True
    sky = hit_sky & (r > 1.15) & (a[:, :, 0] < 255)
    sky_change = np.zeros_like(sky)
    sky_change.flat[np.argmax(sky)] = True
    assert np.any(sky), "no sky pixel in the test region"
    limb = (x > 200) & (y > 40) & (r >= 1.03) & (r <= 1.09) & (a[:, :, 0] <= 245)
    cases = {"oneCodeSky": (sky_change, 1), "tenCodeLimb": (limb, 10)}
    rows = {}
    for label, (mask, codes) in cases.items():
        mutant = a.astype(np.int16)
        mutant[mask, 0] += codes
        delta = mutant - a
        changed = (delta != 0).any(axis=2)
        outside = owned_outside_pixels(meta, delta, changed, radius, r)
        assert len(outside) == int(np.count_nonzero(mask & (r > 1.06))) > 0
        assert all(pixel["deltaRGB"][0] == codes and pixel["owner"] for pixel in outside)
        rows[label] = {"changedOutside": len(outside), "pixels": outside}
    return {"source": "offline seeded pixel arrays, native B0/B0 and native DOM owner census",
            "baseline": meta["sha256"], "rows": rows}


def render_controls(root, rows):
    require_sheet_renderer()
    sheet = Image.new("RGB", (325*3, 2*156), (9, 13, 23))
    draw = ImageDraw.Draw(sheet)
    for row, cells in enumerate(rows):
        for col, (name, rgb) in enumerate(cells):
            image = Image.fromarray(rgb)
            crop = image.crop((105, 0, 325, 129)).resize((325, 140), Image.Resampling.NEAREST)
            sheet.paste(crop, (col*325, row*156+16))
            draw.text((col*325+4, row*156+2), name, fill="white")
    sheet.save(root / "control-crops.png")


def controls(root):
    verdict = json.loads((root / "network.jsonl").read_text(encoding="utf-8").splitlines()[-1])["verdict"]
    if not verdict["ok"] or verdict["allowedOffLoopback"] != 0:
        raise ValueError("network isolation failed")
    results = {}
    crops = []
    for tier in ("initial", "refined"):
        names = [tier + s for s in ("-b0-a", "-control", "-b0-b")]
        (ma, a), (mp, pos), (mb, b) = [read_capture(root, name) for name in names]
        crops.append(list(zip(names, (a, pos, b))))
        assert ma["indexSha"] == mb["indexSha"] != mp["indexSha"]
        for receipt in (ma, mp, mb):
            assert receipt["state"]["truth"]["moonlightOpacity"] == 0
            assert receipt["state"]["disc"] == ma["state"]["disc"]
        negative = compare(ma, a, b)
        positive = compare(ma, a, pos)
        after = compare(ma, b, pos)
        changed = min(positive["inner"]["count"], after["inner"]["count"])
        amplitude = min(positive["inner"]["max"], after["inner"]["max"])
        results[tier] = {
            "repeat": negative, "positive": positive, "positiveVsSecondB0": after,
            "pass": changed > max(100, negative["inner"]["count"])
            and amplitude > max(10, negative["inner"]["max"]),
        }
    render_controls(root, crops)
    return {"controls": results, "pass": all(row["pass"] for row in results.values())}


def metrics(root, names, reference_inputs=None, sky_only=None, baseline_metrics=None, owner_inputs=None):
    try:
        return _metrics(root, names, reference_inputs, sky_only, baseline_metrics, owner_inputs)
    except (EvidenceError, ValueError, KeyError, FileNotFoundError) as error:
        reason = ("missing capture input" if isinstance(error, FileNotFoundError) else str(error))
        return {"schemaVersion": SCHEMA_VERSION, "status": "INCONCLUSIVE", "verdict": "INCONCLUSIVE", "reason": reason}


def actual_scene(meta):
    """Return consumed altitude/phase without qaState display rounding.

    Current native receipts repeat these values at the top level. If both
    copies exist they must agree; historical synthetic fixtures may contain
    only truth fields and remain usable as algorithm controls.
    """
    truth = meta.get("state", {}).get("truth") or {}
    consumed = (truth.get("lastConsumed") or {}).get("observation") or {}
    values = []
    for key, legacy in (("altitudeDeg", "moonAltitudeDeg"), ("phaseFraction", "phaseFraction")):
        if key in consumed and key in meta and consumed[key] != meta[key]:
            raise ValueError("consumed scene receipt differs: " + key)
        values.append(consumed[key] if key in consumed else meta[key] if key in meta else truth.get(legacy))
    return tuple(values)


def _metrics(root, names, reference_inputs=None, sky_only=None, baseline_metrics=None, owner_inputs=None):
    meta, card = read_capture(root, names[0])
    if reference_inputs is None:
        reference_inputs = [read_capture(root, name) for name in names[1:]]
    (m_ref, reference), (new_meta, new) = reference_inputs
    x, y, cx, cy, _, r = grid(card, meta)
    _, _, _, _, _, r_new = grid(new, new_meta)
    if meta["state"]["disc"] != m_ref["state"]["disc"]:
        raise ValueError("reference geometry differs from candidate")
    for key in ("engine", "version", "dpr", "contextGroup", "contextSerial"):
        if meta.get(key) is None or not meta[key] == m_ref.get(key) == new_meta.get(key):
            raise ValueError("reference/offset capture identity differs: " + key)
    candidate_tier = meta["state"].get("tier")
    reference_tier = m_ref["state"].get("tier")
    offset_tier = new_meta["state"].get("tier")
    if not candidate_tier or candidate_tier != offset_tier:
        raise ValueError("candidate and mask-offset actual surface tiers differ")
    # setProfile('reference') is a refined worker presentation. The body does
    # not require that physical reference to share the candidate's tier; doing
    # so would refuse every valid initial-v5 measurement.
    if (m_ref.get("reference") is not True or reference_tier != "refined-terrain"
            or m_ref["state"].get("quality") != "empirical-adaptive"):
        raise ValueError("same-altitude physical reference was not obtained")
    altitude, phase = actual_scene(meta)
    if (altitude, phase) != actual_scene(m_ref):
        raise ValueError("reference scene differs: actual altitude or phase")
    sense = lambda receipt: receipt.get("waxing", receipt["state"]["truth"].get("waxing", receipt.get("wax")))
    waxing = sense(meta)
    if type(waxing) is not bool or waxing != sense(m_ref):
        raise ValueError("reference phase sense differs")
    offset_phase = actual_scene(new_meta)[1]
    if type(offset_phase) not in (int, float) or not 0 <= offset_phase <= .02:
        raise ValueError("mask offset is not a new-Moon calendar capture")
    y_card, y_ref, y_new = [LINEAR[rgb] @ Y_WEIGHTS for rgb in (card, reference, new)]
    if not np.any(r_new < .9):
        raise ValueError("mask offset has no inner-disc samples")
    g0 = float(np.median(y_new[r_new < .9]))
    if type(phase) not in (int, float) or not math.isfinite(phase) or not 0 <= phase <= 1:
        raise ValueError("invalid phase fraction")
    if phase > .02:
        # Reuse the admitted hidden-sky route's exact P1 definition. Its p95 is
        # numpy's linear percentile: h=(N-1)*.95, with both adjacent samples.
        lit, dark, aperture = reference_masks(meta, reference, g0)
        if np.any(lit & dark):
            raise ValueError("lit and dark reference apertures overlap")
        p95, mask_sha = aperture["p95"], aperture["maskSha256"]
    else:
        lit, dark = np.zeros(r.shape, dtype=bool), np.zeros(r.shape, dtype=bool)
        p95, mask_sha = None, None
    header = np.zeros(card.shape[:2], dtype=bool)
    for rect in meta["state"]["header"]:
        header |= in_rect(x, y, rect, 2)
    inset = (x >= 8) & (x < 317) & (y >= 8) & (y < 522)
    min_sky = 600 * meta["dpr"] ** 2
    # The capture supplies hit-tested sky indices. The final fallback drops this
    # exclusion while retaining the clipped annulus and header rectangles.
    hit = np.zeros(card.shape[0] * card.shape[1], dtype=bool)
    hit[meta["skyIndices"]] = True
    hit = hit.reshape(card.shape[:2])
    for drop, outer in [(False, v / 10) for v in range(13, 17)] + [(True, 1.6)]:
        sky = inset & ~header & (r >= 1.08) & (r <= outer)
        if not drop:
            sky &= hit
        if np.count_nonzero(sky) >= min_sky:
            break
    else:
        return {"schemaVersion": SCHEMA_VERSION, "status": "INCONCLUSIVE", "verdict": "INCONCLUSIVE",
                "reason": "insufficient clipped annulus samples", "skyCount": int(np.count_nonzero(sky))}
    octant = np.floor((np.arctan2(y-cy, x-cx) + np.pi) / (np.pi/4)).astype(int) % 8
    sky_l = float(lightness(np.median(y_card[sky])))
    med = lambda mask: float(lightness(np.median(y_card[mask]))) if np.any(mask) else None
    octants = [med(sky & (octant == k)) for k in range(8)
               if np.count_nonzero(sky & (octant == k)) >= 40 * meta["dpr"] ** 2]
    result = {
        "schemaVersion": SCHEMA_VERSION, "status": "MEASURED", "verdict": "OWNER",
        "ownerInputsPending": ["F_L", "optional F_U decision", "M_D"],
        "phaseFraction": phase, "waxing": waxing, "altitudeDeg": altitude,
        "captureSha256": meta["sha256"], "referenceSha256": m_ref["sha256"], "offsetSha256": new_meta["sha256"],
        "candidateTier": candidate_tier, "referenceTier": reference_tier, "offsetTier": offset_tier,
        "referenceGeometry": m_ref["state"]["disc"], "darkAperture": "NONEMPTY" if np.any(dark) else "UNAVAILABLE",
        "percentileMethod": "linear: h=(N-1)*.95 over all reference y samples inside .95 R",
        "skyCount": int(np.count_nonzero(sky)), "outerR": outer, "droppedHitTest": drop,
        "skyLstar": sky_l, "skyLeftLstar": med(sky & (x < cx)), "skyLowerLstar": med(sky & (y > cy)),
        "skyGradientLstar": [min(octants), max(octants)] if octants else None,
        "discMedianLstar": med(r < .9), "g0": float(g0), "p95": p95, "maskSha256": mask_sha,
        "nativeD1": native_d1(meta),
    }
    dark_region = dark if phase > .02 else r < .9
    dark_stats, peaks = dark_signal(y_card, dark_region)
    reference_dark, _ = dark_signal(y_ref, dark_region)
    result.update(darkSignal=dark_stats, referenceDarkSignal=reference_dark)
    if sky_only is not None:
        hidden_y = LINEAR[sky_only] @ Y_WEIGHTS
        hidden_stats, hidden_peaks = dark_signal(hidden_y, dark_region)
        result.update(hiddenMoonDarkSignal=hidden_stats, peaksAtHiddenMoonLocations=int(np.count_nonzero(peaks & hidden_peaks)))
        if np.any(lit) and phase > .02:
            hidden_delta = float(lightness(hidden_y[lit].mean()) - lightness(np.median(hidden_y[sky])))
            result["skyOnlyLitMinusSky"] = {"Lstar": hidden_delta, "withinOneLstar": abs(hidden_delta) <= 1}
    if phase > .02:
        if not np.any(lit):
            return {**result, "status": "INCONCLUSIVE", "reason": "no lit-mask samples"}
        cand_l = float(lightness(y_card[lit].mean()))
        ref_l = float(lightness(y_ref[lit].mean()))
        result.update(litCount=int(np.count_nonzero(lit)), darkCount=int(np.count_nonzero(dark)),
                      litLstar=cand_l, referenceLstar=ref_l, litMinusSky=cand_l-sky_l, physicalMinusCalendar=ref_l-cand_l,
                      litCoefficientOfVariation=variation(y_card[lit] - g0),
                      referenceLitCoefficientOfVariation=variation(y_ref[lit] - g0),
                      darkLstarStandardDeviation=float(lightness(y_card[dark]).std()) if np.any(dark) else None)
        if .15 <= phase <= .85:
            result["terminator"] = terminator_offsets(y_card, y_ref, lit, dark, r < .95)
    else:
        result["physicalMinusCalendarDisc"] = float(lightness(np.median(y_ref[r < .9]))) - result["discMedianLstar"]
        result["darkLstarStandardDeviation"] = float(lightness(y_card[r < .9]).std())
    baseline = result if meta.get("arm") == "B0" else baseline_metrics
    result["rowContributions"] = p1_row_verdicts(result, owner_inputs, baseline)
    result["verdict"] = _combined_verdict([row["verdict"] for row in result["rowContributions"]])
    return result


def native_d1(meta):
    """Admit the static observer only when its accepted-pixel binding is present."""
    withheld = lambda reason: {"verdict": "INCONCLUSIVE", "reason": reason}
    audit, binding = meta.get("calendarAudit"), meta.get("calendarAuditBinding")
    if not isinstance(audit, dict) or not isinstance(binding, dict) or binding.get("status") != "BOUND":
        return withheld("actual calendar inputs/output were not bound to the accepted surface")
    if audit.get("schemaVersion") != "r003f-calendar-audit-v1" or audit.get("arm") != meta.get("arm"):
        return withheld("calendar observation schema or arm differs")
    if (any(not isinstance(binding.get(key), str) or not binding[key] for key in ("acceptedIdentity", "acceptedProfile"))
            or not isinstance(binding.get("servedIndexSha256"), str)
            or not re.fullmatch(r"[0-9a-f]{64}", binding["servedIndexSha256"])):
        return withheld("accepted calendar identity is missing")
    tier = meta.get("state", {}).get("tier")
    expected_source = {"initial-v5": "initial-v5", "refined-terrain": "result"}.get(tier)
    if expected_source is None or audit.get("source") != expected_source:
        return withheld("calendar observation does not describe the accepted tier")
    if tier == "refined-terrain" and binding.get("workerMessageIdentityMatched") is not True:
        return withheld("worker calendar observation was not bound to its result message")
    accepted = meta.get("state", {}).get("accepted")
    if (not isinstance(accepted, dict) or not isinstance(accepted.get("scene"), dict)
            or accepted.get("identity") != binding.get("acceptedIdentity")
            or accepted.get("profile") != binding.get("acceptedProfile")
            or audit.get("scene") != accepted["scene"]):
        return withheld("calendar observation differs from the actual accepted surface")
    if (binding.get("servedIndexSha256") != meta.get("servedIndexSha256", meta.get("indexSha"))
            or audit.get("physicalIdentity") != binding.get("acceptedIdentity")
            or audit.get("profileIdentity") != binding.get("acceptedProfile")):
        return withheld("calendar observation identity differs from accepted pixels")
    if (any(not _finite_number(audit.get(key)) for key in ("g0", "gain", "physicalTotalY", "b0CeilingY"))
            or audit["physicalTotalY"] <= 0 or type(audit.get("sampleCount")) is not int or audit["sampleCount"] <= 0):
        return withheld("calendar observation lacks a finite positive integral")
    cap = {"B1c": .6, "B4": .5, "B6": .6, "B2": .6, "control": .6}.get(meta["arm"].split("-")[0])
    if (audit.get("cap") != cap or not 0 <= audit["g0"] <= 1
            or audit["g0"] != min(1, audit["b0CeilingY"] / audit["physicalTotalY"])):
        return withheld("calendar observation integral or cap is inconsistent")
    for key in ("finite", "coverageUnchanged", "protectedToken", "matchesB0Bytes", "notBelowB0", "raisedWithinCap"):
        if type(audit.get(key)) is not bool:
            return withheld("calendar observation field missing: " + key)
    if (audit["protectedToken"] != (cap is not None and audit["g0"] >= cap)
            or audit["notBelowB0"] != (audit["gain"] >= audit["g0"])
            or audit["raisedWithinCap"] != (audit["gain"] <= (max(cap, audit["g0"]) if cap is not None else 1))):
        return withheld("calendar observation flags contradict its measurements")
    failed = (audit.get("verdict") == "FAIL" or bool(audit.get("failures")) or not audit["finite"]
              or not audit["coverageUnchanged"] or audit["gain"] < audit["g0"]
              or audit["gain"] > (max(cap, audit["g0"]) if cap is not None else 1)
              or (cap is not None and audit["g0"] >= cap and not audit["matchesB0Bytes"])
              or (meta["arm"] == "B0" and not audit["matchesB0Bytes"]))
    verdict = "FAIL" if failed else audit.get("verdict")
    return {"verdict": verdict if verdict in VERDICT_CODES else "INCONCLUSIVE", "observation": audit,
            "binding": binding, "scope": "calendar scalar and protected bytes; outside-disc D3 is separate"}


def p1_row_verdicts(measured, owner_inputs=None, baseline=None):
    """Evaluate available P1 contributions without inventing owner thresholds."""
    owner = owner_inputs if isinstance(owner_inputs, dict) else {}
    rows = [{"id": "F-D/D1", **measured.get("nativeD1", {"verdict": "INCONCLUSIVE", "reason": "actual scalar observation missing"})}]
    phase = measured["phaseFraction"]
    if phase >= .04:
        floor, ceiling = owner.get("F_L"), owner.get("F_U")
        if not _finite_number(floor) or "F_U" not in owner or (ceiling is not None and not _finite_number(ceiling)):
            rows.append({"id": "F-LEG/F_L", "verdict": "OWNER", "reason": "F_L and optional F_U decision required"})
        else:
            delta = measured.get("litMinusSky")
            verdict = "INCONCLUSIVE" if not _finite_number(delta) else "PASS" if delta >= floor and (ceiling is None or delta <= ceiling) else "FAIL"
            rows.append({"id": "F-LEG/F_L", "verdict": verdict, "observed": delta, "F_L": floor, "F_U": ceiling})
    if measured.get("altitudeDeg", 0) <= -2:
        if phase <= .02:
            rows.append({"id": "F-D/D2", "verdict": "PASS", "applies": False,
                         "reason": "f <= .02 has no sunlit part; disc difference is reported, D2 not applied"})
        elif not _finite_number(owner.get("M_D")):
            rows.append({"id": "F-D/D2", "verdict": "OWNER", "reason": "M_D is an owner input"})
        else:
            delta = measured.get("physicalMinusCalendar")
            rows.append({"id": "F-D/D2", "verdict": "INCONCLUSIVE" if not _finite_number(delta) else
                         "PASS" if delta >= owner["M_D"] else "FAIL", "observed": delta, "M_D": owner["M_D"]})
    if phase > .02:
        candidate, reference = measured.get("litCoefficientOfVariation"), measured.get("referenceLitCoefficientOfVariation")
        if not _finite_number(candidate) or not _finite_number(reference) or reference <= 0:
            rows.append({"id": "F-INV-4/lit", "verdict": "INCONCLUSIVE", "reason": "positive reference terrain variation required"})
        else:
            ratio = candidate / reference
            rows.append({"id": "F-INV-4/lit", "verdict": "PASS" if .9 <= ratio <= 1.1 else "FAIL", "ratioToReference": ratio})
    dark, base_dark = measured.get("darkLstarStandardDeviation"), (baseline or {}).get("darkLstarStandardDeviation")
    if (not _finite_number(dark) or not _finite_number(base_dark)
            or measured.get("maskSha256") != (baseline or {}).get("maskSha256")):
        rows.append({"id": "F-INV-4/dark", "verdict": "INCONCLUSIVE", "reason": "nonempty dark aperture and same-mask B0 dispersion required"})
    else:
        rows.append({"id": "F-INV-4/dark", "verdict": "PASS" if dark >= base_dark else "FAIL", "observed": dark, "B0": base_dark})
    if "terminator" in measured:
        rows.append({"id": "F-INV-5", **measured["terminator"]})
    hidden = measured.get("skyOnlyLitMinusSky")
    if phase > .02:
        rows.append({"id": "F-LEG/hidden-control", "verdict": "INCONCLUSIVE" if hidden is None else
                     "PASS" if hidden.get("withinOneLstar") is True else "FAIL", "observation": hidden})
    return rows


def out_census(root):
    from bisect import bisect_right

    verdict = json.loads((root / "network.jsonl").read_text(encoding="utf-8").splitlines()[-1])["verdict"]
    if not verdict["ok"] or verdict["allowedOffLoopback"] != 0:
        raise ValueError("network isolation failed")
    results = []
    for file in sorted(root.glob("*-b0-a.json")):
        variant = file.stem.removesuffix("-b0-a")
        (ma, a), (mp, pos), (mb, b) = [
            read_capture(root, variant + s) for s in ("-b0-a", "-control", "-b0-b")
        ]
        assert ma["state"]["disc"] == mb["state"]["disc"] == mp["state"]["disc"]
        assert ma["state"]["strap"] == mb["state"]["strap"] == mp["state"]["strap"]
        x, y, _, _, radius, r = grid(a, ma)
        a, b, pos = [rgb.astype(np.int16) for rgb in (a, b, pos)]
        delta = pos - a
        envelope = np.abs(a - b)
        significant = (np.abs(delta) > envelope).any(axis=2) & (r > 1.06)
        coordinates = []
        runs = ma["ownerRuns"]
        starts = [run[0] for run in runs]
        for yi, xi in zip(*np.nonzero(significant)):
            offset = int(yi * a.shape[1] + xi)
            first, length, owner = runs[bisect_right(starts, offset) - 1]
            assert first <= offset < first + length
            coordinates.append({
                "devicePixel": [int(xi), int(yi)], "owner": owner,
                "distanceToLimbCSS": float((r[yi, xi] - 1) * radius),
                "deltaRGB": delta[yi, xi].tolist(),
            })
        results.append({
            "variant": variant, "engine": ma["engine"], "dpr": ma["dpr"], "tier": ma["tier"],
            "strapRect": ma["state"]["strap"], "discRect": ma["state"]["disc"],
            "weather": mp["state"]["weather"],
            "repeat": compare(ma, a, b), "positive": compare(ma, a, pos),
            "positiveVsSecondB0": compare(ma, b, pos), "outsideBeyondRepeat": coordinates,
        })
    if not results:
        raise ValueError("no witness pairs")
    (root / "out-census.json").write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    return [{k: row[k] for k in ("variant", "repeat", "positive", "positiveVsSecondB0")}
            | {"beyondRepeat": len(row["outsideBeyondRepeat"])} for row in results]



def rim_delta(meta, before, after):
    x, y, _, _, _, _ = grid(before, meta)
    rim = in_rect(x, y, meta["state"]["buckle"])
    delta = after.astype(np.int16) - before
    delta[~rim] = 0
    return delta


def two_proportion_p(first, second, field):
    from math import erfc, sqrt

    a, b = first["trials"], second["trials"]
    if min(a, b) < 20:
        return None
    pooled = (first[field] + second[field]) / (a + b)
    if not 0 < pooled < 1:
        return None
    diff = first[field] / a - second[field] / b
    return erfc(abs(diff) / sqrt(2 * pooled * (1 - pooled) * (1 / a + 1 / b)))


def buckle_repeats(root, rim_reference=None):
    network = json.loads((root / "network.jsonl").read_text(encoding="utf-8").splitlines()[-1])["verdict"]
    if not network["ok"] or network["allowedOffLoopback"] != 0:
        raise ValueError("network isolation failed")
    known_rim = None
    if rim_reference:
        (ref, before), (_, after) = [read_capture(rim_reference, "initial-b0-" + suffix) for suffix in "ab"]
        assert compare(ref, before, after)["buckle"] == {"count": 51, "max": 16}
        known_rim = rim_delta(ref, before, after)
    pairs = {"same": [], "changed": []}
    group_ids = set()
    designs = set()
    candidate_arms = set()
    populations = set()
    observed_contexts = set()
    for kind, group in pairs.items():
        for path in sorted(root.glob(f"rim-*-{kind}-a.json")):
            stem = path.stem
            ma, a = read_capture(root, stem)
            mb, b = read_capture(root, stem[:-1] + "b")
            assert ma["state"]["disc"] == mb["state"]["disc"]
            assert ma["state"]["buckle"] == mb["state"]["buckle"]
            assert (ma["indexSha"] == mb["indexSha"]) == (kind == "same")
            keys = ("engine", "version", "dpr", "tier", "requestedRaster", "f", "wax", "owner", "recipeSha256")
            receipt_a = tuple(ma.get(key) for key in keys)
            assert receipt_a == tuple(mb.get(key) for key in keys), "pair changed its engine, fixture or recipe"
            populations.add(receipt_a)
            fields = ("tier", "quality", "current", "composed", "moonReady", "solar", "beam", "acceptedUtcMs")
            mismatches = [field for field in fields if ma["state"].get(field) != mb["state"].get(field)]
            if ma.get("uiSignature") or mb.get("uiSignature"):
                signatures = [entry.get(label) for entry in (ma, mb) for label in ("uiBefore", "uiAfter")]
                if not (signatures[0] and all(value == signatures[0] for value in signatures[1:])):
                    mismatches.append("prayer/header UI or fonts")
            unexpected_light = any(calendar_light(entry["state"]).get("zeroInIneligibleCell") is False for entry in (ma, mb))
            diff = compare(ma, a, b)
            signed = rim_delta(ma, a, b)
            outside_region = grid(a, ma)[-1] > 1.06
            exterior_delta = (b.astype(np.int16) - a)[outside_region]
            signed_outside = [sha256(values.astype("<i2").tobytes()).hexdigest() for values in (exterior_delta, -exterior_delta)]
            ys, xs = np.nonzero((signed != 0).any(axis=2))
            signature = None
            if known_rim is not None and signed.shape == known_rim.shape:
                signature = ("same" if np.array_equal(signed, known_rim) else
                             "reverse" if np.array_equal(signed, -known_rim) else None)
            if kind == "same":
                assert ma["arm"] == mb["arm"] == "B0"
            else:
                arms = {ma["arm"], mb["arm"]}
                assert "B0" in arms and len(arms) == 2, "no matched B0/candidate pair"
                candidate = (arms - {"B0"}).pop()
                candidate_arms.add(candidate)
                if candidate == "control" and diff["inner"]["count"] < 100:
                    raise ValueError(f"{stem}: forced gain control did not reach the disc")
                if ma.get("f") == .85 and diff["inner"]["count"] <= 100:
                    mismatches.append("gibbous changed-arm sensitivity")
            assert ma.get("contextGroup") == mb.get("contextGroup")
            group_id = ma.get("contextGroup")
            if group_id:
                assert group_id not in group_ids, "browser context reused across pairs"
                group_ids.add(group_id)
            if ma.get("contextSerial") is not None or mb.get("contextSerial") is not None:
                ids = {ma.get("contextSerial"), mb.get("contextSerial")}
                assert None not in ids and len(ids) == (1 if group_id else 2)
                assert ids.isdisjoint(observed_contexts), "observed browser context reused across independent pairs"
                observed_contexts.update(ids)
            designs.add("paired-context" if group_id else "cold-context")
            page_repeat = None
            repeat_name, repeat_meta, repeat_frame = (stem, ma, a) if ma["arm"] == "B0" else (stem[:-1] + "b", mb, b)
            if repeat_meta.get("samePageRepeatSha256"):
                png = root / (repeat_name + ".same-page-repeat.png")
                if sha256(png.read_bytes()).hexdigest() != repeat_meta["samePageRepeatSha256"]:
                    raise ValueError(f"{repeat_name}: same-page PNG digest mismatch")
                page_repeat = compare(repeat_meta, repeat_frame,
                                      _decoded_capture(png.read_bytes(), repeat_meta["samePageRepeatSha256"], repeat_meta["dpr"]))
            group.append({"id": stem[:-2], "contextGroup": group_id, "samePageB0Repeat": page_repeat,
                          "diff": diff, "exactHistoricalSignature": signature, "mismatches": mismatches,
                          "matched": not mismatches and not unexpected_light, "unexpectedLight": unexpected_light,
                          "signedOutsideHashes": signed_outside,
                          "signedRim": [[int(x), int(y), signed[y, x].tolist()] for y, x in zip(ys, xs)],
                          "arms": [ma["arm"], mb["arm"]], "images": [ma["sha256"], mb["sha256"]]})
    matched = {key: [pair for pair in group if pair["matched"]] for key, group in pairs.items()}
    counts = {k: {"trials": len(g), "unmatched": len(pairs[k]) - len(g),
                  "signature": sum(p["exactHistoricalSignature"] is not None for p in g),
                  "raw51Max16": sum(p["diff"]["buckle"] == {"count": 51, "max": 16} for p in g),
                  "anyRimChange": sum(p["diff"]["buckle"]["count"] > 0 for p in g)} for k, g in matched.items()}
    same, changed = [counts[k] for k in ("same", "changed")]
    p_values = {field: two_proportion_p(same, changed, field) for field in ("signature", "anyRimChange")}
    if len(designs) != 1 or len(candidate_arms) != 1 or len(populations) != 1:
        raise ValueError("capture context design, comparison arm or population is missing or mixed")
    result = {"design": designs.pop(), "candidate": candidate_arms.pop(), "counts": counts,
              "twoProportionP": p_values["signature"], "anyRimTwoProportionP": p_values["anyRimChange"],
              "historicalSignatureChecked": known_rim is not None and signed.shape == known_rim.shape, "pairs": pairs}
    result["rimAnomaly"] = changed["anyRimChange"] > 0 and same["anyRimChange"] == 0
    baseline_hashes = {digest for pair in matched["same"] for digest in pair["signedOutsideHashes"]}
    result["novelExterior"] = [pair["id"] for pair in matched["changed"] if pair["diff"]["outside"]["count"]
                               and pair["signedOutsideHashes"][0] not in baseline_hashes]
    result["unexpectedLight"] = any(pair["unexpectedLight"] for group in pairs.values() for pair in group)
    for field, p in p_values.items():
        if p is not None and p <= .05 and changed[field] / changed["trials"] > same[field] / same["trials"]:
            result["rimAnomaly"] = True
    (root / "buckle-repeats.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return {k: result[k] for k in ("design", "candidate", "counts", "twoProportionP", "rimAnomaly", "novelExterior", "unexpectedLight")}



def lab(rgb):
    matrix = np.array([[.4124564, .3575761, .1804375],
                       [.2126729, .7151522, .0721750],
                       [.0193339, .1191920, .9503041]])
    xyz = (LINEAR[rgb] @ matrix.T) / np.array([.95047, 1, 1.08883])
    d = 6 / 29
    fx, fy, fz = np.moveaxis(np.where(xyz > d**3, np.cbrt(xyz), xyz / (3*d*d) + 4/29), -1, 0)
    return np.stack((116*fy - 16, 500*(fx-fy), 200*(fy-fz)), axis=-1)



FOCUS_ARMS = ("B0", "B0-T", "B1c", "B1c-T", "B4", "B4-T", "B6", "B6-T")


def calendar_light(state):
    truth = state["truth"]
    fields = ("beam", "localStarWash", "localGlow", "halo", "corona", "paraselenae")
    light = truth.get("lunarLight", {})
    values = {field: light.get(field) for field in fields}
    values.update(moonlightOpacity=truth.get("moonlightOpacity"), eligible=light.get("eligible"),
                  cssBeam=state.get("beam"), calendarOpacity=truth.get("moonCalendarOpacity"))
    alt, phase = truth.get("moonAltitudeDeg"), truth.get("phaseFraction")
    sun = (state.get("solar") or {}).get("nativeLunarElevation")
    if ((alt is not None and alt <= -2) or (phase is not None and phase <= .02)
            or (sun is not None and sun >= -3)):
        values["zeroInIneligibleCell"] = (values["eligible"] is False and values["moonlightOpacity"] == 0
                                         and all(values[field] == 0 for field in fields)
                                         and values["cssBeam"] is not None and float(values["cssBeam"]) == 0)
    return values


def recorded_cloud(root, meta):
    bound = meta.get("cloudOverDisc")
    if bound is None:
        return None
    data = (root / (meta["id"] + ".cloud.rgba")).read_bytes()
    assert bound["count"] > 0 and len(data) == 4 * bound["count"]
    assert sha256(data).hexdigest() == bound["sha256"], "cloud backing-store bytes differ from receipt"
    assert sha256(data[3::4]).hexdigest() == bound["alphaSha256"], "cloud alpha bytes differ from receipt"
    return bound


def recorded_sky_only(root, meta, scene):
    name = scene + "-sky-only"
    receipt = root / (name + ".json")
    if not receipt.exists():
        return None, {"status": "NOT_OBTAINED", "reason": meta.get("skyOnlyError", "no companion frame")}
    try:
        hidden, pixels = read_capture(root, name)
        layers = hidden.get("hiddenLayers", {})
        assert hidden.get("skyOnly") and layers.get(".sky .moon") == "0" and set(layers.values()) <= {"0", "absent"}
        assert hidden["contextSerial"] == meta["contextSerial"] and hidden["indexSha"] == meta["indexSha"]
        assert hidden["state"]["disc"] == meta["state"]["disc"]
    except (AssertionError, ValueError, FileNotFoundError) as error:
        return None, {"status": "NOT_OBTAINED", "reason": str(error)}
    return pixels, {"status": "MEASURED", "sha256": hidden["sha256"]}


def baseline_scene(root, scene):
    network = json.loads((root / "network.jsonl").read_text(encoding="utf-8").splitlines()[-1])["verdict"]
    if not network["ok"] or network["allowedOffLoopback"] != 0:
        raise ValueError("network isolation failed")
    names = [scene + suffix for suffix in ("", "-repeat", "-reference", "-offset", "-physical")]
    (meta, rgb), (repeat, second), reference, offset, (physical, _) = [read_capture(root, name) for name in names]
    assert all(receipt["arm"] == "B0" and receipt["indexSha"] == meta["indexSha"] and receipt["contextSerial"] == meta["contextSerial"]
               for receipt in (repeat, reference[0], offset[0], physical))
    hidden, hidden_receipt = recorded_sky_only(root, meta, scene)
    report = {"scene": scene, "engine": meta["engine"], "version": meta["version"], "dpr": meta["dpr"], "tier": meta["tier"],
              "servedIndex": meta["indexSha"], "b0Repeat": compare(meta, rgb, second),
              "b0": metrics(root, [scene], [reference, offset], hidden), "skyOnly": hidden_receipt,
              "light": calendar_light(meta["state"]), "physicalAlt20Light": calendar_light(physical["state"]),
              "sha256": {entry["id"]: entry["sha256"] for entry in (meta, repeat, reference[0], offset[0], physical)}}
    report["schemaVersion"] = SCHEMA_VERSION
    report["adjudication"] = adjudicate({"schemaVersion": "r003f-adjudication-input-v1", "requiredRows": ["baseline"],
                                          "rows": [{"id": "baseline", **report}], "ownerInputsRequired": True})
    report["verdict"] = report["adjudication"]["verdict"]
    (root / (scene + "-baseline.json")).write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


def diagnostic_image(root, stem, suffix, digest):
    png = root / (stem + suffix + ".png")
    assert sha256(png.read_bytes()).hexdigest() == digest, "diagnostic image digest mismatch"
    for dpr in (1, 2):
        try:
            return _decoded_capture(png.read_bytes(), digest, dpr)
        except EvidenceError:
            if dpr == 2:
                raise


def andon_reciprocal(root):
    ledger = json.loads((root / "network.jsonl").read_text(encoding="utf-8").splitlines()[-1])["verdict"]
    rows = []
    contexts = set()
    for block in range(1, 7):
        for kind in ("sham", "candidate"):
            prefix = f"andon-{block}-{kind}-"
            try:
                (ma, a), (mb, b) = [read_capture(root, prefix + suffix) for suffix in "ab"]
            except (ValueError, FileNotFoundError) as error:
                rows.append({"block": block, "kind": kind, "status": "NOT_OBTAINED", "error": str(error)})
                continue
            assert ma["seed"] == mb["seed"] == "140-20261127-reciprocal-v1"
            assert ma["contextSerial"] == mb["contextSerial"] not in contexts
            assert ma["pageNumber"] == 1 and mb["pageNumber"] == 2
            contexts.add(ma["contextSerial"])
            assert {ma["arm"], mb["arm"]} == ({"B0"} if kind == "sham" else {"B0", "B4-T"})
            assert (ma["indexSha"] == mb["indexSha"]) == (kind == "sham")
            assert ma["recipeSha256"] == mb["recipeSha256"] and ma["dpr"] == mb["dpr"] == 1
            state_a, state_b = ma["state"], mb["state"]
            field_names = ("card", "disc", "header", "buckle", "strap", "strapText", "strapFilters", "tier",
                           "quality", "status", "current", "composed", "moonReady", "solar", "beam")
            mismatches = [key for key in field_names if state_a[key] != state_b[key]]
            minutes = [state["truth"]["lastConsumed"]["observation"]["produced"]["epochMinute"] for state in (state_a, state_b)]
            ui = [m[key] for m in (ma, mb) for key in ("uiBefore", "uiAfter")]
            if any(state != ui[0] for state in ui[1:]):
                mismatches.append("prayer/header UI or fonts")
            if any(x["fontStatus"] != "loaded" or any(not element["fontLoaded"] for element in x["rows"].values()) for x in ui):
                mismatches.append("font readiness")
            if minutes[0] != minutes[1]:
                mismatches.append("lunar minute")
            direction = -1 if ma["arm"] == "B4-T" else 1
            delta = direction * (b.astype(np.int16) - a)
            _, _, _, _, radius, r = grid(a, ma)
            changed = (delta != 0).any(axis=2)
            effects = compare(ma, a, b)
            if kind == "candidate" and effects["inner"]["count"] <= 100:
                mismatches.append("gain sensitivity")
            repeats = {}
            for receipt, source in [(ma, a), (mb, b)]:
                if receipt.get("samePageRepeatSha256"):
                    img = diagnostic_image(root, receipt["id"], ".same-page-repeat", receipt["samePageRepeatSha256"])
                    repeats[receipt["id"]] = compare(receipt, source, img)
                else:
                    repeats[receipt["id"]] = {"status": "NOT_OBTAINED", "reason": receipt.get("samePageRepeatError")}
            rows.append({"block": block, "kind": kind, "order": [ma["arm"], mb["arm"]], "context": ma["contextSerial"],
                         "status": "MATCHED" if not mismatches and ledger["ok"] else "UNQUALIFIED",
                         "mismatches": mismatches, "frames": [ma["sha256"], mb["sha256"]], "ui": ui,
                         "diff": effects, "firstToSecondOrCandidateMinusB0": owned_outside_pixels(ma, delta, changed, radius, r),
                         "samePageRepeats": repeats})
    result = {"seed": "140-20261127-reciprocal-v1", "network": ledger, "scope": "diagnostic; no frequency acceptance", "pairs": rows}
    (root / "andon-reciprocal-result.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return {"pairs": [{k: row.get(k) for k in ("block", "kind", "order", "status", "mismatches", "diff")} for row in rows],
            "strictIsolation": ledger["ok"] and ledger["allowedOffLoopback"] == 0}


def andon_compositor(root):
    ledger = json.loads((root / "network.jsonl").read_text(encoding="utf-8").splitlines()[-1])["verdict"]
    results = []
    for element in ("untreated", "h", "arc"):
        for repeat in (1, 2):
            name = f"andon-compositor-{element}-{repeat}"
            if element == "untreated" and not (root / (name + ".json")).exists():
                continue
            try:
                meta, before = read_capture(root, name)
                after = diagnostic_image(root, name, ".header-noop", meta["noOpSha256"])
            except (KeyError, ValueError, FileNotFoundError) as error:
                results.append({"id": name, "status": "NOT_OBTAINED", "error": str(error)})
                continue
            expected = element if element == "untreated" else "." + element
            assert meta["arm"] == "B0" and meta["compositorNoop"] == expected
            _, _, _, _, radius, r = grid(before, meta)
            delta = after.astype(np.int16) - before
            effects = compare(meta, before, after)
            ui_match = meta["uiBefore"] == meta["uiAfter"] == meta["noOpUI"]
            changed = (delta != 0).any(axis=2)
            tier_match = meta.get("noOpTierQualified") is True
            results.append({"id": name, "uiEqual": ui_match, "moonUnchanged": not effects["disc"]["count"],
                            "tierBracket": tier_match,
                            "status": "MATCHED" if tier_match and ui_match and ledger["ok"] and not effects["disc"]["count"] else "UNQUALIFIED",
                            "diff": effects, "outsideSigned": owned_outside_pixels(meta, delta, changed, radius, r),
                            "pngs": [meta["sha256"], meta["noOpSha256"]]})
    report = {"controls": results, "network": ledger}
    (root / "andon-compositor-result.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return {"controls": [{k: row.get(k) for k in ("id", "uiEqual", "status", "diff")} for row in results]}


def andon_b0_ordinal(root, historical):
    ledger = json.loads((root / "network.jsonl").read_text(encoding="utf-8").splitlines()[-1])["verdict"]
    prefix = "partly-wide-no-filter-"
    history = {label: read_capture(historical, prefix + arm)[1] for label, arm in
               (("cleanB0", "b0"), ("repeatB0", "b0-repeat"), ("outlier", "b4-t"))}
    rows = []
    contexts = set()
    for index in range(1, 21):
        group = f"ordinal-{index:02}"
        try:
            (ma, a), (mb, b) = [read_capture(root, group + "-" + suffix) for suffix in "ab"]
        except (ValueError, FileNotFoundError) as error:
            rows.append({"pair": index, "status": "NOT_OBTAINED", "error": str(error)})
            continue
        assert ma["seed"] == mb["seed"] == "140-20261127-b0-only-ordinal-v1"
        assert ma["arm"] == mb["arm"] == "B0" and ma["indexSha"] == mb["indexSha"]
        assert ma["contextSerial"] == mb["contextSerial"] not in contexts
        assert ma["pageNumber"] == 1 and mb["pageNumber"] == 2
        contexts.add(ma["contextSerial"])
        sa, sb = ma["state"], mb["state"]
        fields = ("disc", "header", "buckle", "strap", "strapFilters", "tier", "quality", "current", "composed", "moonReady", "acceptedUtcMs")
        mismatches = [key for key in fields if sa.get(key) != sb.get(key)]
        if not ma["uiBefore"] == ma["uiAfter"] == mb["uiBefore"] == mb["uiAfter"]:
            mismatches.append("UI/font/arc state")
        _, _, _, _, radius, r = grid(a, ma)
        result = {"pair": index, "status": "MATCHED" if not mismatches and ledger["ok"] else "UNQUALIFIED",
                  "mismatches": mismatches, "context": ma["contextSerial"], "servedIndex": ma["indexSha"],
                  "diff": compare(ma, a, b), "ordinals": []}
        delta = b.astype(np.int16) - a
        result["outsideSigned"] = owned_outside_pixels(ma, delta, (delta != 0).any(axis=2), radius, r)
        for receipt, rgb in [(ma, a), (mb, b)]:
            exterior = rgb[r > 1.06]
            same_page = None
            if receipt.get("samePageRepeatSha256"):
                img = diagnostic_image(root, receipt["id"], ".same-page-repeat", receipt["samePageRepeatSha256"])
                same_page = compare(receipt, rgb, img)
            result["ordinals"].append({"ordinal": receipt["pageNumber"], "sha256": receipt["sha256"],
                                      "classes": [label for label, baseline in history.items() if np.array_equal(exterior, baseline[r > 1.06])],
                                      "outsideSha256": sha256(exterior.tobytes()).hexdigest(), "samePageRepeat": same_page})
        rows.append(result)
    matched = [row for row in rows if row["status"] == "MATCHED"]
    outliers = [{"pair": row["pair"], "ordinal": item["ordinal"], "sha256": item["sha256"]}
                for row in matched for item in row["ordinals"] if "outlier" in item["classes"]]
    report = {"scope": "one fresh Chromium process serving only archived B0; 20 independent contexts",
              "network": ledger, "matched": len(matched), "exactOutliers": outliers, "pairs": rows}
    (root / "andon-b0-ordinal-result.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return {k: report[k] for k in ("scope", "matched", "exactOutliers")}


VERDICT_CODES = {"PASS": 0, "FAIL": 4, "INCONCLUSIVE": 2, "OWNER": 3}


def verdict_exit(verdict):
    """A numerical measurement and pending owner input are never exit-zero acceptance."""
    return VERDICT_CODES.get(verdict, 2)


def _combined_verdict(values):
    return next((verdict for verdict in ("FAIL", "INCONCLUSIVE", "OWNER", "PASS") if verdict in values), "INCONCLUSIVE")


def diagnostic_verdict(result):
    """Keep diagnostic output reviewable without promoting it to acceptance."""
    signals = _verdict_signals(result)
    verdict = _combined_verdict([signal["verdict"] for signal in signals] + ["INCONCLUSIVE"])
    data = result if isinstance(result, dict) else {"rows": result}
    return {**data, "schemaVersion": SCHEMA_VERSION, "verdict": verdict,
            "scope": "diagnostic data; acceptance requires the registered campaign row"}


def _verdict_signals(value, location="row"):
    signals = []
    if isinstance(value, list):
        for index, child in enumerate(value):
            signals.extend(_verdict_signals(child, f"{location}[{index}]"))
    elif isinstance(value, dict):
        for key, child in value.items():
            at = location + "." + key
            if key in ("verdict", "protectedD1", "status", "propertyVerdict") and isinstance(child, str):
                if child in VERDICT_CODES:
                    signals.append({"verdict": child, "at": at})
                elif child in ("NOT_OBTAINED", "NOT RUN", "NOT_RUN", "UNQUALIFIED", "INITIAL_ONLY", "TIMEOUT") or child.startswith("NOT_MEASURED"):
                    signals.append({"verdict": "INCONCLUSIVE", "at": at})
            elif key in ("pass", "ok", "zeroInIneligibleCell", "alphaIdenticalToB0", "identicalToB0", "withinOneLstar", "strictIsolation") and child is False:
                signals.append({"verdict": "FAIL", "at": at})
            elif key in ("failures", "unexpectedLight", "unexpectedCloudAlpha", "unexplainedLayers", "unexpectedBuckle") and child:
                signals.append({"verdict": "FAIL", "at": at})
            elif key in ("missing", "error", "captureError") and child:
                signals.append({"verdict": "INCONCLUSIVE", "at": at})
            elif key == "ownerInputsPending" and child:
                signals.append({"verdict": "OWNER", "at": at})
            if isinstance(child, (dict, list)):
                signals.extend(_verdict_signals(child, at))
    return signals


def adjudicate(packet):
    """Aggregate explicit acceptance rows without laundering a nested failure.

    This is an evidence verdict, not an owner decision or a closure certificate.
    A caller supplies its required row population. Quantities with MEASURED
    status alone cannot turn into PASS, and all rows (including extras) retain
    failures. Owner inputs remain OWNER until the caller supplies their receipt.
    """
    result = {"schemaVersion": "r003f-adjudication-v1", "scope": "provided acceptance-row population",
              "verdict": "INCONCLUSIVE", "rows": [], "issues": []}
    if not isinstance(packet, dict) or packet.get("schemaVersion") != "r003f-adjudication-input-v1":
        return {**result, "issues": ["missing or unsupported adjudication input schema"]}
    required = packet.get("requiredRows")
    rows = packet.get("rows")
    if (not isinstance(required, list) or not required or any(not isinstance(row, str) or not row for row in required)
            or len(required) != len(set(required)) or not isinstance(rows, list)):
        return {**result, "issues": ["required row population is missing, invalid or duplicated"]}
    seen = set()
    for index, row in enumerate(rows):
        if not isinstance(row, dict) or not isinstance(row.get("id"), str) or not row["id"]:
            result["issues"].append(f"row {index} has no acceptance ID")
            continue
        identity = row["id"]
        if identity in seen:
            result["issues"].append("duplicate acceptance row: " + identity)
        seen.add(identity)
        signals = _verdict_signals(row, identity)
        if not signals:
            measured = row.get("status") == "MEASURED" or (row.get("metrics") or {}).get("status") == "MEASURED"
            signals = [{"verdict": "OWNER" if measured and packet.get("ownerInputsRequired") is True else "INCONCLUSIVE",
                        "at": identity, "reason": "measurement needs owner thresholds" if measured else "no acceptance verdict"}]
        result["rows"].append({"id": identity, "verdict": _combined_verdict([signal["verdict"] for signal in signals]),
                               "signals": signals})
    result["missingRows"] = sorted(set(required) - seen)
    if result["missingRows"]:
        result["issues"].append("required acceptance rows are missing")
    values = [row["verdict"] for row in result["rows"]]
    if result["issues"]:
        values.append("INCONCLUSIVE")
    if packet.get("ownerInputsRequired") is True:
        values.append("OWNER")
        result["ownerInputsPending"] = packet.get("ownerInputsPending", ["filed owner decisions"])
    result["verdict"] = _combined_verdict(values)
    result["exitCode"] = verdict_exit(result["verdict"])
    return result


def _finite_number(value):
    return type(value) in (int, float) and math.isfinite(value)


_db3_frame_cache = OrderedDict()


def _native_db3_frame(root, entry, baseline=False):
    if not isinstance(entry, dict) or type(entry.get("geometryMinute")) is not int:
        raise ValueError("DB3 frame lacks an integer geometry minute")
    names = [entry.get(key) for key in ("card", "reference", "offset")]
    # Re-read and verify all bytes on every lookup. Cache only small derived
    # observations, never image arrays; metadata hashes also bind context/tier.
    inputs = [_capture_bytes(root, name) for name in names]
    meta, reference_meta, offset_meta = [item[0] for item in inputs]
    if baseline and meta.get("arm") != "B0":
        raise ValueError("DB3 baseline is not a B0 capture")
    if reference_meta.get("reference") is not True:
        raise ValueError("DB3 mask capture is not labelled same-altitude reference")
    if offset_meta.get("arm") != "B0":
        raise ValueError("DB3 mask offset is not B0")
    for receipt, role in ((meta, "card"), (reference_meta, "reference"), (offset_meta, "offset")):
        if (receipt["state"].get("tier") != "refined-terrain"
                or receipt["state"].get("quality") != "empirical-adaptive"):
            raise ValueError("DB3 " + role + " did not reach the required refined surface tier")
        truth = receipt["state"].get("truth", {})
        observation = ((truth.get("lastConsumed") or {}).get("observation") or {})
        produced = (observation.get("produced") or {}).get("epochMinute")
        explicit = receipt.get("geometryMinute") if receipt.get("sameConsumedMinute") is True else None
        if (produced if produced is not None else explicit) != entry["geometryMinute"]:
            raise ValueError("DB3 " + role + " geometry minute is absent or mismatched")
        if receipt.get("sameConsumedMinute") is False or observation.get("fresh") is False:
            raise ValueError("DB3 " + role + " changed minute during capture or is stale")
    cache_key = (entry["geometryMinute"], baseline,
                 tuple((receipt["sha256"], metadata_digest) for receipt, _, metadata_digest in inputs))
    if cache_key in _db3_frame_cache:
        _db3_frame_cache.move_to_end(cache_key)
        return deepcopy(_db3_frame_cache[cache_key])
    measured = metrics(root, names)
    if measured.get("status") != "MEASURED" or not measured.get("litCount"):
        raise ValueError("DB3 frame aperture is unavailable: " + measured.get("reason", "no lit samples"))
    result = {"geometryMinute": entry["geometryMinute"], "phaseFraction": measured["phaseFraction"],
            "waxing": measured["waxing"], "altitudeDeg": measured["altitudeDeg"],
            "geometry": measured["referenceGeometry"], "referenceMaskSha256": measured["maskSha256"],
            "referenceSha256": measured["referenceSha256"], "offsetSha256": measured["offsetSha256"],
            "captureSha256": measured["captureSha256"], "litLstar": measured["litLstar"],
            "litCount": measured["litCount"], "p95": measured["p95"],
            "captureIdentity": {key: meta.get(key) for key in ("engine", "version", "dpr", "tier")}}
    _db3_frame_cache[cache_key] = deepcopy(result)
    if len(_db3_frame_cache) > 512:
        _db3_frame_cache.popitem(last=False)
    return result


def measure_db3(packet, captures_root=None):
    """Measure maximum adjacent geometry-minute rise from paired complete series.

    Native mode derives every L* and mask from hash-bound card/reference/offset
    PNGs. Direct numerical input is explicitly an offline algorithm control.
    No frame is dropped, interpolated, re-indexed, or paired by intersection.
    """
    result = {"schemaVersion": "r003f-db3-v1", "row": "F-DB/DB3", "verdict": "INCONCLUSIVE"}
    try:
        if not isinstance(packet, dict) or packet.get("schemaVersion") != "r003f-db3-input-v1":
            raise ValueError("missing or unsupported DB3 input schema")
        kind = packet.get("kind")
        if kind not in ("native-captures", "algorithm-control"):
            raise ValueError("DB3 kind must distinguish native captures from algorithm controls")
        result["evidenceKind"] = "digest-bound PNG measurements" if kind == "native-captures" else "offline numerical algorithm control; no native claim"
        result["nativePixelMeasurement"] = kind == "native-captures"
        minutes = packet.get("expectedMinutes")
        if (not isinstance(minutes, list) or len(minutes) < 2 or any(type(minute) is not int for minute in minutes)
                or minutes != list(range(minutes[0], minutes[-1] + 1))):
            raise ValueError("DB3 expected geometry minutes must be complete, contiguous and ascending")
        result["expectedMinutes"] = minutes
        series = {}
        for side in ("candidate", "baseline"):
            frames = packet.get(side)
            if not isinstance(frames, list) or any(not isinstance(frame, dict) for frame in frames):
                raise ValueError("DB3 " + side + " sequence missing")
            if [frame.get("geometryMinute") for frame in frames] != minutes:
                raise ValueError("DB3 " + side + " has missing, duplicate, reordered or extra geometry minutes")
            if kind == "native-captures":
                root = captures_root if captures_root is not None else packet.get("capturesRoot")
                if root is None:
                    raise ValueError("DB3 native captures root missing")
                frames = [_native_db3_frame(Path(root), frame, side == "baseline") for frame in frames]
            for frame in frames:
                if (not _finite_number(frame.get("phaseFraction")) or not 0 < frame["phaseFraction"] <= 1
                        or type(frame.get("waxing")) is not bool or not _finite_number(frame.get("altitudeDeg"))
                        or not _finite_number(frame.get("litLstar")) or not 0 <= frame["litLstar"] <= 100):
                    raise ValueError("DB3 frame phase, sense, altitude or lit L* is invalid")
                geometry = frame.get("geometry")
                if (not isinstance(geometry, dict) or any(not _finite_number(geometry.get(key)) for key in ("x", "y", "width", "height"))
                        or geometry["width"] <= 0 or geometry["height"] <= 0):
                    raise ValueError("DB3 frame geometry is invalid")
                for key in ("referenceMaskSha256", "referenceSha256", "offsetSha256", "captureSha256"):
                    if not isinstance(frame.get(key), str) or not re.fullmatch(r"[0-9a-f]{64}", frame[key]):
                        raise ValueError("DB3 frame is missing a valid identity: " + key)
            if not frames[0]["altitudeDeg"] <= -2 or not frames[-1]["altitudeDeg"] >= 4:
                raise ValueError("DB3 sequence does not bracket the entire -2 to +4 degree blend")
            if any(after["altitudeDeg"] < before["altitudeDeg"] for before, after in zip(frames, frames[1:])):
                raise ValueError("DB3 sequence does not follow moonrise")
            series[side] = frames
        constant_phase = (series["candidate"][0]["phaseFraction"], series["candidate"][0]["waxing"])
        for candidate, baseline in zip(series["candidate"], series["baseline"]):
            # Reuse the same derived aperture, not an entire reference card's
            # pixels outside that aperture. Each PNG digest is validated and
            # retained separately; unrelated sky pixels may differ legitimately.
            for key in ("phaseFraction", "waxing", "altitudeDeg", "geometry", "referenceMaskSha256", "captureIdentity"):
                if candidate.get(key) != baseline.get(key):
                    raise ValueError("DB3 paired frame identity differs: " + key)
            if (candidate["phaseFraction"], candidate["waxing"]) != constant_phase:
                raise ValueError("DB3 sequence changed its selected phase or sense")
        rises = {}
        for side, frames in series.items():
            rises[side] = [{"fromMinute": before["geometryMinute"], "toMinute": after["geometryMinute"],
                            "riseLstarPerGeometryMinute": (after["litLstar"] - before["litLstar"]) /
                            (after["geometryMinute"] - before["geometryMinute"])}
                           for before, after in zip(frames, frames[1:])]
        maximum = {side: max(step["riseLstarPerGeometryMinute"] for step in steps) for side, steps in rises.items()}
        result.update(verdict="PASS" if maximum["candidate"] <= maximum["baseline"] else "FAIL",
                      candidateMaximumRisePerMinute=maximum["candidate"], baselineMaximumRisePerMinute=maximum["baseline"],
                      marginLstarPerGeometryMinute=maximum["baseline"] - maximum["candidate"],
                      phaseFraction=constant_phase[0], waxing=constant_phase[1], rises=rises, observations=series)
    except (EvidenceError, ValueError, KeyError, TypeError, FileNotFoundError) as error:
        result["reason"] = "missing DB3 capture input" if isinstance(error, FileNotFoundError) else str(error)
    result["exitCode"] = verdict_exit(result["verdict"])
    return result


def motion_geometry(root):
    verdict = json.loads((root / "network.jsonl").read_text(encoding="utf-8").splitlines()[-1])["verdict"]
    if not verdict["ok"] or verdict["allowedOffLoopback"] != 0:
        raise ValueError("network isolation failed")
    arms = {}
    series = []
    for source in sorted(root.glob("*.frames.json")):
        name = source.name.removesuffix(".frames.json")
        frames = json.loads(source.read_text(encoding="utf-8"))
        meta = json.loads((root / (name + ".json")).read_text(encoding="utf-8"))
        assert meta["dpr"] == 1 and meta["motion"] and len(frames) == 50
        usable = {}
        rejected_frames = []
        times = []
        tiers = set()
        for expected, frame in enumerate(frames):
            assert expected == frame["index"]
            png = root / (f"{name}.frame-{expected:03}.png")
            assert sha256(png.read_bytes()).hexdigest() == frame["sha256"]
            times.append(frame["wallMs"])
            state = frame["state"]
            observed = (state.get("truth", {}).get("lastConsumed") or {}).get("observation") or {}
            if not frame["sameConsumedMinute"] or not state["moonReady"] or not observed.get("fresh"):
                rejected_frames.append({"index": expected, "produced": frame.get("produced"),
                                        "reason": "minute changed, Moon absent, or geometry stale"})
                continue
            tiers.add(state.get("tier") or "unreported")
            light = observed.get("light") or {}
            usable.setdefault(frame["produced"], {"frame": expected, "alt": observed["altitudeDeg"],
                              "beam": light.get("beam"), "eligible": light.get("eligible"), "disc": state["disc"]})
        mins = sorted(usable)
        blend_mins = [minute for minute in mins if -2 < usable[minute]["alt"] < 4]
        missing = [minute for minute in range(min(blend_mins), max(blend_mins) + 1) if minute not in usable] if blend_mins else []
        altitudes = [usable[minute]["alt"] for minute in mins]
        series.append({"id": name, "arm": meta["arm"], "expectedFraction": meta["f"],
                       "reducedMotion": meta["reducedMotion"], "captureError": meta.get("error"),
                       "frames": len(times), "usableGeometryMinutes": len(mins), "tiers": sorted(tiers),
                       "bracketsBlend": bool(altitudes and min(altitudes) <= -2 and max(altitudes) >= 4),
                       "minMaxFrameGapMs": [float(np.min(np.diff(times))), float(np.max(np.diff(times)))],
                       "missingBlendMinutes": missing, "observations": usable})
        series[-1]["rejectedFrames"] = rejected_frames
        arms.setdefault((meta["arm"], meta["f"]), {})[meta["reducedMotion"]] = usable
    assert series, "no motion captures"
    comparisons = []
    for (arm, phase), preferences in arms.items():
        if False not in preferences or True not in preferences:
            continue
        a, b = preferences[False], preferences[True]
        common = sorted(set(a) & set(b))
        diff = [minute for minute in common if a[minute]["alt"] != b[minute]["alt"]
                or a[minute]["eligible"] != b[minute]["eligible"] or a[minute]["beam"] != b[minute]["beam"]]
        comparisons.append({"arm": arm, "expectedFraction": phase, "sharedGeometryMinutes": len(common),
                            "differentAltitudesOrLight": diff, "exclusiveGeometryMinutes": sorted(set(a) ^ set(b))})
    packet = root / "db3-input.json"
    db3 = (measure_db3(strict_json(packet.read_text(encoding="utf-8")), root) if packet.exists() else
           {"schemaVersion": "r003f-db3-v1", "verdict": "INCONCLUSIVE",
            "reason": "exact paired per-minute card/reference/offset captures required in db3-input.json"})
    result = {"schemaVersion": SCHEMA_VERSION, "frameSeries": series, "motionPreferenceComparisons": comparisons,
              "db3": db3, "verdict": db3["verdict"]}
    (root / "motion-geometry.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return {"frameSeries": [{k: v for k, v in row.items() if k != "observations"} for row in series],
            "motionPreferenceComparisons": comparisons, "db3": result["db3"]}


def focus(root, scene):
    network = json.loads((root / "network.jsonl").read_text(encoding="utf-8").splitlines()[-1])["verdict"]
    if not network["ok"] or network["allowedOffLoopback"] != 0:
        raise ValueError("network isolation failed")
    names = [scene + "-" + arm.lower() for arm in FOCUS_ARMS]
    missing = {}

    def optional_capture(name):
        try:
            return read_capture(root, name)
        except (ValueError, FileNotFoundError) as error:
            missing[name] = str(error)
            return None

    captures = [optional_capture(name) for name in names]
    reference_inputs = [optional_capture(scene + suffix) for suffix in ("-reference", "-offset")]
    ma, a = read_capture(root, names[0])
    mb, b = read_capture(root, scene + "-b0-repeat")
    receipts = [capture[0] for capture in [*captures, *reference_inputs, (mb, b)] if capture]
    assert {meta.get("contextGroup") for meta in receipts} == {scene}, "candidate scene does not share one context group"
    assert len({meta.get("contextSerial") for meta in receipts}) == 1, "capture receipts identify different contexts"
    baseline_cloud = recorded_cloud(root, ma)
    repeat_cloud = recorded_cloud(root, mb)
    sky_only, sky_receipt = recorded_sky_only(root, ma, scene)
    assert ma["indexSha"] == mb["indexSha"] and ma["state"]["disc"] == mb["state"]["disc"]
    x, y, _, _, radius, r = grid(a, ma)
    buckle = in_rect(x, y, ma["state"]["buckle"])
    a, b = [array.astype(np.int16) for array in (a, b)]
    lo, hi = np.minimum(a,b), np.maximum(a,b)
    rows = []
    unexpected_buckle = []
    unexplained_layers = []
    for arm_index, (name, capture) in enumerate(zip(names, captures)):
        if capture is None:
            continue
        meta, pixels = capture
        assert ma["state"]["disc"] == meta["state"]["disc"]
        assert ma["state"]["buckle"] == meta["state"]["buckle"]
        assert ma["state"]["strap"] == meta["state"]["strap"]
        assert ma["state"]["header"] == meta["state"]["header"]
        delta = pixels.astype(np.int16) - a
        excess = ((pixels < lo) | (pixels > hi)).any(axis=2)
        if np.any(buckle & excess):
            unexpected_buckle.append(meta["arm"])
        outside = owned_outside_pixels(ma, delta, excess, radius, r)
        xy = [pixel for pixel in outside if pixel["beyondB0Envelope"]]
        if any(p["owner"] not in ("span.wt.wt", "div.h") for p in xy):
            unexplained_layers.append(meta["arm"])
        if ma.get("mechanismOnly"):
            row_metrics = {"status": "MECHANISM_ONLY"}
        elif not all(reference_inputs):
            row_metrics = {"status": "NOT_OBTAINED", "reason": "missing reference or offset"}
        else:
            row_metrics = metrics(root, [name], reference_inputs, sky_only,
                                  rows[0]["metrics"] if rows and rows[0]["arm"] == "B0" else None)
        row = {"arm": meta["arm"], "sha256": meta["sha256"], "indexSha": meta["indexSha"], "metrics": row_metrics,
               "vsB0A": compare(ma, a, pixels), "vsB0B": compare(ma, b, pixels),
               "changedOutOfDisc": outside, "excessOutOfDisc": xy, "light": calendar_light(meta["state"])}
        cloud = recorded_cloud(root, meta)
        if cloud is not None:
            row["cloudOverDisc"] = {**cloud, "identicalToB0": cloud["sha256"] == baseline_cloud["sha256"],
                                    "alphaIdenticalToB0": cloud["alphaSha256"] == baseline_cloud["alphaSha256"]}
        if meta["arm"].endswith("-T") and captures[arm_index-1] is not None:
            bare = captures[arm_index-1][1]
            diff = np.linalg.norm(lab(pixels[r < .9]) - lab(bare[r < .9]), axis=-1)
            row["toneDeltaEab"] = {"mean": float(diff.mean()), "median": float(np.median(diff)),
                                   "region": "r < 0.9 R", "comparedWith": FOCUS_ARMS[arm_index-1]}
        rows.append(row)
    masks = {row["metrics"]["maskSha256"] for row in rows if row["metrics"].get("maskSha256")}
    assert len(masks) <= 1, "P1 disc mask changed across arms"
    unexpected_light = [row["arm"] for row in rows if row["light"].get("zeroInIneligibleCell") is False]
    cloud_repeat = None
    unexpected_cloud = []
    if baseline_cloud and repeat_cloud:
        cloud_repeat = {"rgbaIdentical": baseline_cloud["sha256"] == repeat_cloud["sha256"],
                        "alphaIdentical": baseline_cloud["alphaSha256"] == repeat_cloud["alphaSha256"]}
        if cloud_repeat["alphaIdentical"]:
            unexpected_cloud = [row["arm"] for row in rows if not row["cloudOverDisc"]["alphaIdenticalToB0"]]
    result = {"scene": scene, "engine": ma["engine"], "dpr": ma["dpr"], "tier": ma["tier"],
              "B0Repeat": compare(ma, a, b), "rows": rows, "unexpectedBuckle": unexpected_buckle,
              "unexplainedLayers": unexplained_layers, "unexpectedLight": unexpected_light,
              "unexpectedCloudAlpha": unexpected_cloud, "B0CloudRepeat": cloud_repeat, "skyOnlyControl": sky_receipt,
              "state": ma["state"]["truth"], "missing": missing}
    physical_input = optional_capture(scene + "-physical")
    invariant_keys = ("unexpectedBuckle", "unexplainedLayers", "unexpectedLight", "unexpectedCloudAlpha", "missing", "skyOnlyControl")
    result["schemaVersion"] = SCHEMA_VERSION
    result["adjudication"] = adjudicate({"schemaVersion": "r003f-adjudication-input-v1",
        "requiredRows": [*FOCUS_ARMS, "capture-invariants"], "ownerInputsRequired": True,
        "rows": [{"id": row["arm"], **row} for row in rows]
          + [{"id": "capture-invariants", "verdict": "PASS", **{key: result[key] for key in invariant_keys}}]})
    result["verdict"] = result["adjudication"]["verdict"]
    (root / "focus-result.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    if missing:
        return result
    reference, ref = reference_inputs[0]
    physical, upper = physical_input
    images = list(zip(FOCUS_ARMS, (pixels for _, pixels in captures))) + [("Reference", ref), ("Alt +20°", upper)]
    disc = ma["state"]["disc"]
    dpr = ma["dpr"]
    crop = (max(0, int((disc["x"]-10)*dpr)), max(0, int((disc["y"]-9)*dpr)),
            min(a.shape[1], int((disc["x"]+disc["width"]+8)*dpr)),
            min(a.shape[0], int((disc["y"]+disc["height"]+9)*dpr)))
    for scale in (1, 3):
        require_sheet_renderer()
        width, height = (crop[2]-crop[0])*scale, (crop[3]-crop[1])*scale
        sheet = Image.new("RGB", (width*len(images), height+21), "#141b27")
        draw = ImageDraw.Draw(sheet)
        for i, (label, pixels) in enumerate(images):
            card = Image.fromarray(pixels).crop(crop).resize((width, height), Image.Resampling.NEAREST)
            sheet.paste(card, (i*width,21))
            draw.text((i*width+3,4),label,fill="white")
        sheet.save(root / f"{scene}-moon-{scale}x.png")
    if scene == "owner" or scene.startswith("weather-") or scene in ("partly", "twilight"):
        height, width = images[0][1].shape[:2]
        heading = 20 * dpr
        sheet = Image.new("RGB", (5 * width, 2 * (height + heading)), "#141b27")
        draw = ImageDraw.Draw(sheet)
        for i, (label, pixels) in enumerate(images):
            y, x = divmod(i, 5)
            start_x, start_y = x * width, y * (height + heading)
            sheet.paste(Image.fromarray(pixels), (start_x, start_y + heading))
            draw.text((start_x + 4, start_y + 3), label, fill="white")
        sheet.save(root / f"{scene}-cards-native.png")
    result["sheetInputs"] = {"reference": reference["sha256"], "physical": physical["sha256"],
                             **{row["arm"]: row["sha256"] for row in rows}}
    (root / "focus-result.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return result



def main():
    if len(sys.argv) > 1 and sys.argv[1] in ("adjudicate", "db3"):
        parser = ArgumentParser(description=__doc__)
        parser.add_argument("command", choices=("adjudicate", "db3"))
        parser.add_argument("input", type=Path)
        parser.add_argument("--out", type=Path)
        args = parser.parse_args()
        try:
            packet = strict_json(args.input.read_text(encoding="utf-8"))
            if args.command == "db3":
                root = packet.get("capturesRoot")
                captures_root = (args.input.parent / root) if isinstance(root, str) else None
                result = measure_db3(packet, captures_root)
            else:
                result = adjudicate(packet)
        except (EvidenceError, OSError, TypeError, AttributeError) as error:
            result = {"schemaVersion": SCHEMA_VERSION, "verdict": "INCONCLUSIVE",
                      "reason": "input file could not be read" if isinstance(error, OSError) else str(error)}
        output = json.dumps(result, allow_nan=False, indent=2) + "\n"
        if args.out:
            args.out.write_text(output, encoding="utf-8")
        print(output, end="")
        return verdict_exit(result["verdict"])
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("--measure", nargs=3, metavar=("CARD", "REFERENCE", "NEW"))
    parser.add_argument("--out-census", action="store_true")
    parser.add_argument("--buckle-repeats", action="store_true")
    parser.add_argument("--rim-reference", type=Path)
    parser.add_argument("--focus")
    parser.add_argument("--baseline")
    parser.add_argument("--pixel-controls", nargs=2, metavar=("B0", "B0_REPEAT"))
    parser.add_argument("--motion-geometry", action="store_true")
    parser.add_argument("--andon-reciprocal", action="store_true")
    parser.add_argument("--andon-compositor", action="store_true")
    parser.add_argument("--andon-b0-ordinal", metavar="HISTORICAL_CAPTURES", type=Path)
    args = parser.parse_args()
    if args.focus:
        result = focus(args.root, args.focus)
        print(json.dumps({"scene": result["scene"], "unexpectedBuckle": result["unexpectedBuckle"],
                          "unexplainedLayers": result["unexplainedLayers"], "unexpectedLight": result["unexpectedLight"],
                          "unexpectedCloudAlpha": result["unexpectedCloudAlpha"],
                          "missing": result["missing"],
                          "verdict": result["verdict"], "adjudication": result["adjudication"],
                          "outsideCounts": {row["arm"]: len(row["excessOutOfDisc"]) for row in result["rows"]}}))
        return verdict_exit(result["verdict"])
    if args.baseline:
        result = baseline_scene(args.root, args.baseline)
        print(json.dumps(result))
        return verdict_exit(result["verdict"])
    if args.buckle_repeats:
        result = buckle_repeats(args.root, args.rim_reference)
        result = diagnostic_verdict(result)
        if result["rimAnomaly"] or result["novelExterior"] or result["unexpectedLight"]:
            result["verdict"] = "FAIL"
        print(json.dumps(result))
        return verdict_exit(result["verdict"])
    if args.pixel_controls:
        print(json.dumps(pixel_controls(args.root, args.pixel_controls), indent=2))
        return 0
    if args.motion_geometry:
        result = motion_geometry(args.root)
        print(json.dumps(result))
        return verdict_exit(result["db3"]["verdict"])
    if args.andon_reciprocal:
        result = diagnostic_verdict(andon_reciprocal(args.root))
        print(json.dumps(result))
        return verdict_exit(result["verdict"])
    if args.andon_compositor:
        result = diagnostic_verdict(andon_compositor(args.root))
        print(json.dumps(result))
        return verdict_exit(result["verdict"])
    if args.andon_b0_ordinal:
        result = diagnostic_verdict(andon_b0_ordinal(args.root, args.andon_b0_ordinal))
        print(json.dumps(result))
        return verdict_exit(result["verdict"])
    if args.out_census:
        result = diagnostic_verdict(out_census(args.root))
        print(json.dumps(result))
        return verdict_exit(result["verdict"])
    if args.measure:
        result = metrics(args.root, args.measure)
    else:
        result = controls(args.root)
        (args.root / "control-result.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result))
    return verdict_exit(result["verdict"]) if "verdict" in result else int(result.get("pass", True) is False)


if __name__ == "__main__":
    raise SystemExit(main())

