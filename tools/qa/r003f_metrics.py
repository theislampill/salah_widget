"""Measure issue 140 PNG captures and verify the positive and repeat controls."""

from argparse import ArgumentParser
from bisect import bisect_right
from hashlib import sha256
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

SRGB = np.arange(256) / 255
LINEAR = np.where(SRGB <= .04045, SRGB / 12.92, ((SRGB + .055) / 1.055) ** 2.4)
Y_WEIGHTS = np.array([.2126, .7152, .0722])


def lightness(y):
    return np.where(y > 216 / 24389, 116 * np.cbrt(y) - 16, (24389 / 27) * y)


def variation(values):
    mean = values.mean()
    return float(values.std() / mean) if mean > 0 else None


def terminator_offsets(candidate, reference, lit, dark, inside):
    shifts = []
    comparable = 0
    for index in range(lit.shape[0]):
        lit_x, = np.nonzero(lit[index])
        dark_x, = np.nonzero(dark[index])
        if not len(lit_x) or not len(dark_x):
            continue
        dark_center, lit_center = dark_x.mean(), lit_x.mean()
        direction = np.sign(lit_center - dark_center)
        if not direction:
            continue
        comparable += 1
        middle = (dark_center + lit_center) / 2
        crossings = []
        for image in (candidate, reference):
            line = image[index]
            low, high = np.median(line[dark_x]), np.median(line[lit_x])
            if high <= low:
                break
            level = (low + high) / 2
            a, b = (line[:-1] - level) * direction, (line[1:] - level) * direction
            edges, = np.nonzero((a <= 0) & (b > 0) & inside[index, :-1] & inside[index, 1:])
            if not len(edges):
                break
            positions = edges - a[edges] / (b[edges] - a[edges])
            crossings.append(positions[np.argmin(np.abs(positions - middle))])
        if len(crossings) == 2:
            shifts.append(abs(crossings[0] - crossings[1]))
    return {"rowsWithBothMasks": comparable, "matchedCrossings": len(shifts),
            "meanShiftDevicePixels": float(np.mean(shifts)) if shifts else None,
            "maxShiftDevicePixels": float(max(shifts)) if shifts else None}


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


def read_capture(root, name):
    meta = json.loads((root / (name + ".json")).read_text(encoding="utf-8"))
    data = root / (name + ".png")
    if meta.get("error"):
        raise ValueError(f"{name} did not reach capture: {meta['error']}")
    if sha256(data.read_bytes()).hexdigest() != meta["sha256"]:
        raise ValueError(f"{name} image digest mismatch")
    with Image.open(data) as image:
        rgb = np.array(image.convert("RGB"))
    if list(rgb.shape[:2]) != [530 * meta["dpr"], 325 * meta["dpr"]]:
        raise ValueError(f"{name} image does not match the registered viewport")
    return meta, rgb


def grid(rgb, meta):
    dpr = meta["dpr"]
    disc = meta["state"]["disc"]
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


def metrics(root, names, reference_inputs=None, sky_only=None):
    meta, card = read_capture(root, names[0])
    if reference_inputs is None:
        reference_inputs = [read_capture(root, name) for name in names[1:]]
    (m_ref, reference), (new_meta, new) = reference_inputs
    x, y, cx, cy, _, r = grid(card, meta)
    _, _, _, _, _, r_new = grid(new, new_meta)
    assert meta["state"]["disc"] == m_ref["state"]["disc"]
    y_card, y_ref, y_new = [LINEAR[rgb] @ Y_WEIGHTS for rgb in (card, reference, new)]
    g0 = np.median(y_new[r_new < .9])
    p95 = np.percentile((y_ref - g0)[r < .95], 95)
    lit = (r < .95) & (y_ref - g0 >= .5 * p95)
    dark = (r < .92) & (y_ref - g0 <= .05 * p95)
    mask_sha = sha256(np.packbits(lit).tobytes() + np.packbits(dark).tobytes()).hexdigest()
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
        return {"status": "INCONCLUSIVE", "reason": "insufficient clipped annulus samples", "skyCount": int(np.count_nonzero(sky))}
    octant = np.floor((np.arctan2(y-cy, x-cx) + np.pi) / (np.pi/4)).astype(int) % 8
    sky_l = float(lightness(np.median(y_card[sky])))
    med = lambda mask: float(lightness(np.median(y_card[mask]))) if np.any(mask) else None
    octants = [med(sky & (octant == k)) for k in range(8)
               if np.count_nonzero(sky & (octant == k)) >= 40 * meta["dpr"] ** 2]
    result = {
        "status": "MEASURED", "skyCount": int(np.count_nonzero(sky)), "outerR": outer, "droppedHitTest": drop,
        "skyLstar": sky_l, "skyLeftLstar": med(sky & (x < cx)), "skyLowerLstar": med(sky & (y > cy)),
        "skyGradientLstar": [min(octants), max(octants)] if octants else None,
        "discMedianLstar": med(r < .9), "g0": float(g0), "p95": float(p95), "maskSha256": mask_sha,
    }
    phase = meta["state"]["truth"].get("phaseFraction") or 0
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
    return result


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
                with Image.open(png) as image:
                    page_repeat = compare(repeat_meta, repeat_frame, np.array(image.convert("RGB")))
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
    (root / (scene + "-baseline.json")).write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


def diagnostic_image(root, stem, suffix, digest):
    png = root / (stem + suffix + ".png")
    assert sha256(png.read_bytes()).hexdigest() == digest, "diagnostic image digest mismatch"
    with Image.open(png) as image:
        return np.array(image.convert("RGB"))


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
    result = {"frameSeries": series, "motionPreferenceComparisons": comparisons,
              "db3": "NOT_MEASURED: exact per-minute reference masks required"}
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
            row_metrics = metrics(root, [name], reference_inputs, sky_only)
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
                          "outsideCounts": {row["arm"]: len(row["excessOutOfDisc"]) for row in result["rows"]}}))
        if any(result[key] for key in ("unexpectedBuckle", "unexplainedLayers", "unexpectedLight", "unexpectedCloudAlpha")):
            return 4
        return 2 if result["missing"] else 0
    if args.baseline:
        print(json.dumps(baseline_scene(args.root, args.baseline)))
        return 0
    if args.buckle_repeats:
        result = buckle_repeats(args.root, args.rim_reference)
        print(json.dumps(result))
        return 4 if result["rimAnomaly"] or result["novelExterior"] or result["unexpectedLight"] else 0
    if args.pixel_controls:
        print(json.dumps(pixel_controls(args.root, args.pixel_controls), indent=2))
        return 0
    if args.motion_geometry:
        print(json.dumps(motion_geometry(args.root)))
        return 0
    if args.andon_reciprocal:
        print(json.dumps(andon_reciprocal(args.root)))
        return 0
    if args.andon_compositor:
        print(json.dumps(andon_compositor(args.root)))
        return 0
    if args.andon_b0_ordinal:
        print(json.dumps(andon_b0_ordinal(args.root, args.andon_b0_ordinal)))
        return 0
    if args.out_census:
        print(json.dumps(out_census(args.root)))
        return 0
    if args.measure:
        result = metrics(args.root, args.measure)
    else:
        result = controls(args.root)
        (args.root / "control-result.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result))
    return int(result.get("pass", True) is False)


if __name__ == "__main__":
    raise SystemExit(main())

