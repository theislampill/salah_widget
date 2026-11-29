"""Fail-closed schema precondition for R2 hidden-mask PNG-bracket observations.

This is not a native-mechanism, image, timing, isolation or F-LEG qualifier.
Other existing scientific/admission guards must be applied separately.
"""
import argparse
import json
from pathlib import Path

RECIPE_SHA256 = "bef7d68f46112993d3790e6fa9538668c891ed6d6e694b2553a40a63acfcf662"
FIELDS = ("runtimeCurrent", "runtimeWouldPresent", "detailAvailable", "detailEnabled")


def validate_receipt(receipt, expected_detail_enabled):
    if type(expected_detail_enabled) is not bool:
        raise ValueError("Expected detail state must be an explicit Boolean")
    if not isinstance(receipt, dict):
        raise ValueError("Receipt must be a JSON object")
    if receipt.get("recipeSha256") != RECIPE_SHA256:
        raise ValueError("Receipt recipe does not match the exact reviewed R2 source")
    if receipt.get("error") is not None:
        raise ValueError("Receipt records a capture error")
    bracket_fields = [key for key in ("hiddenMaskReceipt", "visibilityHideReceipt") if key in receipt]
    if len(bracket_fields) != 1:
        raise ValueError("Exactly one known hidden-mask or visibility-hide receipt wrapper is required")
    bracket_field = bracket_fields[0]
    bracket = receipt[bracket_field]
    if not isinstance(bracket, dict):
        raise ValueError(f"Missing {bracket_field} object")
    for stage in ("beforePng", "afterPng"):
        observation = bracket.get(stage)
        if not isinstance(observation, dict):
            raise ValueError(f"Missing {stage} observation")
        for field in FIELDS:
            if type(observation.get(field)) is not bool:
                raise ValueError(f"{stage}.{field} requires an observed Boolean; unknown/malformed is rejected")
        calculated = observation["runtimeCurrent"] and observation["detailAvailable"]
        if observation["detailEnabled"] is not calculated:
            raise ValueError(f"{stage}.detailEnabled disagrees with the observed conjunction")
        if observation["detailEnabled"] is not expected_detail_enabled:
            raise ValueError(f"{stage}.detailEnabled does not match the expected detail state")
    return {"schemaValidated": True, "nativeQualified": False,
            "scope": "R2 runtime Boolean schema and requested detail state at beforePng/afterPng only",
            "recipeSha256": RECIPE_SHA256, "bracketField": bracket_field,
            "expectedDetailEnabled": expected_detail_enabled,
            "notEvaluated": ["image identity", "geometry", "source/scene equivalence", "sky composition/join",
                             "timing", "network/teardown", "exterior guard", "P1 controls", "native admission"]}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("receipt", type=Path)
    parser.add_argument("--expected-detail", required=True, choices=("enabled", "disabled"))
    args = parser.parse_args()
    try:
        result = validate_receipt(json.loads(args.receipt.read_text(encoding="utf-8")),
                                  args.expected_detail == "enabled")
    except (OSError, ValueError) as error:
        parser.exit(1, f"R2 schema rejected: {error}\n")
    print(json.dumps(result, indent=2))
