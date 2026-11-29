"""Raw-PNG P1 hidden-control diagnostics with the original masks and +/-1 bound.

This is an offline evidence tool, not a capture recipe or a native qualifier.
It derives G0 and reference masks from supplied PNG bytes, rejecting incomplete
or incompatible receipts first. Optional same-page sham/restored captures help
discriminate intervention drift; they do not replace any registered criterion.
"""
from hashlib import sha256
import argparse
import json
from pathlib import Path
import re

import numpy as np

from r003f_hidden_core import (EvidenceError, centered_control,
    comparable_inputs, frozen_science_inputs, geometry, luminance,
    need, number, pixel_comparison, reference_masks, sky_annulus, strict_json)
from r003f_hidden_png import decode_admitted


REQUIRED = frozenset(("base", "reference", "offset", "hidden"))
OPTIONAL = frozenset(("sham", "restored"))
PROFILE_KEYS = frozenset(("schema", "profile_id", "mode", "exposure", "lift", "knee",
                          "colour_basis", "gamut"))


def admit_role_inputs(role, meta):
    """Known role-specific values, in addition to the historical helper's joins.

Profile domains follow moon/src/surface_v5.mjs admitProfile. Requested raster
labels follow this capture recipe; they are not evidence of actual GPU use.
Quantized accepted-scene fraction is not replaced by requested/truth fraction.
"""
    state = meta["state"]
    truth = state["truth"]
    need(meta.get("requestedRaster") in ("default", "disabled", "allow-webkit-compositing"),
         "missing or unsupported requested raster label")
    need(meta["requestedRaster"] != "allow-webkit-compositing" or meta["engine"] == "webkit",
         "requested raster label incompatible with engine")
    requested = meta.get("f")
    need(number(requested) and 0 <= requested <= 1
         and requested == truth["phaseFraction"], "requested phase differs from known recorded truth")
    need(type(meta.get("wax")) is bool and type(truth.get("waxing")) is bool,
         "requested and recorded waxing sense must be known booleans")
    need(meta["wax"] == truth["waxing"], "requested/recorded waxing sense mismatch")
    need(-90 <= truth["moonAltitudeDeg"] <= 90, "lunar altitude outside physical domain")
    need(-90 <= state["solar"]["nativeLunarElevation"] <= 90,
         "solar elevation outside physical domain")
    for key in ("up", "calendarWeight"):
        need(number(state.get(key)) and 0 <= state[key] <= 1, "known [0,1] display weight required: " + key)
    beam = state.get("beam")
    if isinstance(beam, str) and re.fullmatch(r"-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?", beam):
        beam = float(beam)
    need(number(beam) and 0 <= beam <= 1, "known [0,1] beam value required")

    accepted = state.get("accepted")
    need(isinstance(accepted, dict) and isinstance(accepted.get("scene"), dict),
         "accepted scene/profile missing")
    profile = accepted["scene"].get("profile")
    need(isinstance(profile, dict) and profile.keys() == PROFILE_KEYS, "exact V5 profile fields required")
    need(profile["schema"] == "lunar-presentation/5"
         and isinstance(profile["profile_id"], str) and bool(profile["profile_id"])
         and profile["colour_basis"] == "linear-sRGB"
         and profile["gamut"] == "luminance-preserving-neutral-axis", "unsupported V5 profile contract")
    need(all(number(profile[key]) for key in ("exposure", "lift", "knee"))
         and profile["exposure"] > 0 and profile["lift"] >= 0 and profile["knee"] > 0,
         "invalid V5 profile parameters")
    wanted_mode = "reference" if role == "reference" else "calendar"
    need(profile["mode"] == wanted_mode, "role/profile mode mismatch: " + role)
    need(role != "reference" or profile["lift"] == 0, "unboosted reference profile requires zero lift")
    if role == "offset":
        need(requested == .01, "G0 requested phase must be .01")
    else:
        need(requested > .02, "P1 phase domain f<=.02 permits disc statistics only; lit-control command rejects")
    return {"phase": requested, "waxing": meta["wax"], "requestedRaster": meta["requestedRaster"],
            "profileMode": wanted_mode, "profileId": profile["profile_id"]}


def analyze_raw(captures, *, expected_mask_sha256=None, expected_sky_sha256=None,
                reduction_output=None):
    """Each capture supplies its actual session identifier, metadata and PNG bytes.

The supplied session string is provenance input, not authentication. A verified
acquisition/receiving layer must bind it to real launch records separately.
No missing raw image is replaced by a tile, an archived G0 or a sibling receipt.
"""
    need(isinstance(captures, dict), "capture set must be an object")
    need(REQUIRED <= captures.keys() <= REQUIRED | OPTIONAL,
         "exactly the four required roles and known optional controls are allowed")
    pairs = {}
    for role, capture in captures.items():
        need(isinstance(capture, dict), "invalid capture object: " + role)
        need(isinstance(capture.get("session"), str) and bool(capture["session"]),
             "actual session identifier required: " + role)
        need(isinstance(capture.get("meta"), dict), "capture metadata missing: " + role)
        need(type(capture.get("png")) is bytes and bool(capture["png"]),
             "complete raw PNG bytes required: " + role)
        need(capture["meta"].get("arm") == "B0", "hidden-control diagnostic requires stock B0")
        # R2-RAW-N1: reject malformed nested containers with EvidenceError
        # before historical comparable_inputs traverses the reference profile.
        state = capture["meta"].get("state")
        need(isinstance(state, dict), "capture state missing: " + role)
        accepted = state.get("accepted")
        need(isinstance(accepted, dict), "accepted scene/profile missing: " + role)
        scene = accepted.get("scene")
        need(isinstance(scene, dict) and isinstance(scene.get("profile"), dict),
             "accepted scene/profile missing: " + role)
        pairs[role] = (capture["session"], capture["meta"])
    # Validate all participants before decoding images or doing photometry.
    metadata = comparable_inputs({role: pairs[role] for role in REQUIRED})
    optional_metadata = {}
    for role in OPTIONAL & captures.keys():
        optional_metadata[role] = frozen_science_inputs(pairs["base"], pairs[role],
                                                        require_same_session=True)
        need(pairs[role][1]["pageNumber"] == pairs["base"][1]["pageNumber"],
             "sham/restored control must be from the same visible page")
    admitted_roles = {role: admit_role_inputs(role, capture["meta"])
                      for role, capture in captures.items()}
    for role, capture in captures.items():
        for key in ("requestedRaster", "wax"):
            need(capture["meta"][key] == pairs["base"][1][key], "P1 known-input mismatch: " + key)
    base_profile = pairs["base"][1]["state"]["accepted"]["scene"]["profile"]
    for role in ("reference", "offset"):
        profile = pairs[role][1]["state"]["accepted"]["scene"]["profile"]
        # setProfile('reference') changes mode/id/lift, preserving exposure,
        # knee and colour basis; the f=.01 offset keeps the calendar profile.
        compared = PROFILE_KEYS - {"profile_id", "mode", "lift"} if role == "reference" else PROFILE_KEYS
        need(all(profile[key] == base_profile[key] for key in compared),
             "P1 " + role + " profile parameters differ from base")
    metadata["baseHiddenFrozenInputs"] = frozen_science_inputs(
        pairs["base"], pairs["hidden"], require_same_session=True)
    metadata["roleInputAdmission"] = admitted_roles
    # All participant metadata is admitted before starting any pixel reduction.
    # The shared owner CLI is invoked once per role, then its raw bytes and the
    # narrower R003F representation are checked. No image conversion occurs.
    output = Path(reduction_output) if reduction_output is not None else None
    if output is not None:
        output.mkdir()  # Fresh complete diagnostic root, never an old result.
    reductions = {role: decode_admitted(capture["png"], capture["meta"]["sha256"],
                                        capture["meta"]["dpr"],
                                        output_dir=output/role if output is not None else None)
                  for role, capture in captures.items()}
    images = {role: reduction[0] for role, reduction in reductions.items()}
    representations = {role: reduction[1] for role, reduction in reductions.items()}
    meta = pairs["base"][1]
    _, _, _, _, _, offset_radius = geometry(pairs["offset"][1])
    offset_y = luminance(images["offset"])
    need(np.any(offset_radius < .9), "G0 offset has no registered inner pixels")
    g0 = float(np.median(offset_y[offset_radius < .9]))
    lit, dark, masks = reference_masks(meta, images["reference"], g0,
                                     expected_hash=expected_mask_sha256)
    sky, annulus = sky_annulus(meta)
    need(sky is not None, "registered sky annulus is inconclusive")
    need(expected_sky_sha256 is None or annulus["skyMaskSha256"] == expected_sky_sha256,
         "frozen sky annulus mismatch")
    control = centered_control(images["hidden"], lit, sky)
    comparison = pixel_comparison(meta, images["base"], images["hidden"])
    result = {
        "status": "OFFLINE_DIAGNOSTIC_ONLY", "nativeQualified": False,
        "metadataComparability": metadata, "masks": masks, "annulus": annulus,
        "centeredControl": control, "hiddenAgainstBase": comparison,
        "hiddenExteriorEqual": comparison["outside"]["count"] == 0,
        "rawInputs": {role: {"pngSha256": sha256(capture["png"]).hexdigest(),
                              "pngBytes": len(capture["png"]),
                              "session": capture["session"],
                              "contextSerial": capture["meta"]["contextSerial"],
                              "pageNumber": capture["meta"]["pageNumber"],
                              "pngRepresentation": representations[role],
                              "decoderReceipt": reductions[role][2]}
                      for role, capture in sorted(captures.items())},
        "notEvaluated": ["native isolation and acquisition admission", "runtime observer purity",
                         "before/after runtime and native-join validity", "native RGBA composition and capture transfer",
                         "actual physical display", "human visual acceptance", "G-F0"],
    }
    for role in sorted(OPTIONAL):
        if role not in captures:
            result[role] = {"status": "NOT_OBTAINED"}
        else:
            result[role] = {"status": "OFFLINE_COMPARISON", "metadata": optional_metadata[role],
                            "rgbImageEqual": bool(np.array_equal(images["base"], images[role])),
                            "comparison": pixel_comparison(meta, images["base"], images[role])}
    return result


def from_manifest(path, *, reduction_output=None):
    """Load explicit local inputs; no network, browser or source mutation occurs."""
    path = Path(path)
    manifest = strict_json(path.read_bytes())
    need(isinstance(manifest, dict) and manifest.get("schema") == "r003f-hidden-raw-inputs/1",
         "unknown raw-input manifest schema")
    entries = manifest.get("captures")
    need(isinstance(entries, dict), "capture mapping missing")
    captures = {}
    for role, entry in entries.items():
        need(isinstance(entry, dict), "invalid capture manifest entry")
        for key in ("session", "json", "png"):
            need(isinstance(entry.get(key), str) and bool(entry[key]), "missing manifest " + key)
        captures[role] = {"session": entry["session"],
                          "meta": strict_json((path.parent / entry["json"]).read_bytes()),
                          "png": (path.parent / entry["png"]).read_bytes()}
    return analyze_raw(captures,
                       expected_mask_sha256=manifest.get("expectedMaskSha256"),
                       expected_sky_sha256=manifest.get("expectedSkySha256"),
                       reduction_output=reduction_output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--reductions", type=Path, required=True,
                        help="fresh directory retaining every actual decoder output and failure")
    args = parser.parse_args()
    try:
        print(json.dumps(from_manifest(args.manifest, reduction_output=args.reductions), indent=2, allow_nan=False))
    except (EvidenceError, OSError) as error:
        parser.exit(1, "Raw hidden-control inputs rejected: " + str(error) + "\n")
