"""R003D D-02. Consume only public full-size raw frames and one archived controlled capture."""
import ast
import gzip
import hashlib
import io
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter
from run_r000b_withdrawal import png_rgba


ROOT = Path(__file__).resolve().parents[2]
REFERENCE = ROOT / "tools/qa/r0034_periodicity.py"
ARCHIVED = ROOT / "docs/state-contracts/evidence/R0034/owner-artifact/headed/main-firefox-preview-canvas.png"
RETAINED = ROOT / "docs/state-contracts/evidence/R003D/offline-20261201/corpus-manifest.json"
RETAINED_SHA = "e5e043afbcdc81192ab5d911d25c48e0b770d73f90574132536b8c2a4313e1c2"
STORAGE_FIELDS = {"linearPath", "fractionalPath", "e0Path", "storedHashes"}
CROP = (100, 380, 300, 500)
ANCHOR = "7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3"


def verify_reference(path):
    data = path.read_bytes()
    h = hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()
    entry = subprocess.check_output(["git", "ls-tree", ANCHOR, "--", str(path.relative_to(ROOT))], cwd=ROOT, text=True)
    if entry.split("\t", 1)[0].split()[-1:] != [h]:
        raise ValueError(f"Historical source mismatch: {path.name}")
    return hashlib.sha256(data).hexdigest()


def periodicity_functions():
    # R0034's top-level driver unconditionally opens private crops. Use its
    # unmodified named numerical functions, independently of that I/O driver.
    tree = ast.parse(REFERENCE.read_bytes())
    wanted = {"analyse", "quad_control"}
    tree.body = [item for item in tree.body if isinstance(item, ast.FunctionDef) and item.name in wanted]
    if {item.name for item in tree.body} != wanted:
        raise ValueError("Missing reference method")
    ns = {"np": np, "gaussian_filter": gaussian_filter}
    exec(compile(tree, str(REFERENCE), "exec"), ns)
    return ns["analyse"], ns["quad_control"]


def measure(rgb):
    analyse, control = periodicity_functions()
    x0, y0, x1, y1 = CROP
    c = rgb[y0:y1, x0:x1, :3].astype(float)
    L = .2126*c[..., 0] + .7152*c[..., 1] + .0722*c[..., 2]
    actual, _ = analyse(L)
    quadratic, _ = analyse(control(L))
    y, x = np.mgrid[:c.shape[0], :c.shape[1]]
    A = np.stack((np.ones_like(x), x, y), axis=-1).reshape(-1, 3)
    _, dx, dy = np.linalg.lstsq(A, c.reshape(-1, 3), rcond=None)[0]
    pitches = 1 / np.hypot(dx, dy)
    return {"residual": actual, "quadratic": quadratic,
            "residualToleranceMet": .19 <= actual["residualStd"] <= .25,
            "controlToleranceMet": .27 <= quadratic["residualStd"] <= .31,
            "planeFit": {"dx": dx.tolist(), "dy": dy.tolist(), "perpendicularPitchPx": pitches.tolist(),
                         "filedApproximatePitchPx": [2, 3.3, 6.7]}}


def main(directory, include_archived=False):
    folder = Path(directory)
    manifest_bytes = (folder/"manifest.json").read_bytes()
    if (folder/"manifest.sha256").read_text() != hashlib.sha256(manifest_bytes).hexdigest()+"\n":
        raise ValueError("Corrupt manifest")
    manifest = json.loads(manifest_bytes)
    retained_bytes = RETAINED.read_bytes()
    if hashlib.sha256(retained_bytes).hexdigest() != RETAINED_SHA:
        raise ValueError("Retained corpus reference checksum mismatch")
    retained = json.loads(retained_bytes)
    for key in ("schema", "width", "height", "sourceCommit", "productSourceDigest", "productSources",
                "scope", "ownerNearWhiteMask", "oracle", "encodings"):
        if manifest.get(key) != retained[key]:
            raise ValueError(f"Retained corpus header mismatch: {key}")
    if manifest.get("compression") not in (None, "none", "gzip"):
        raise ValueError("Invalid corpus compression")
    reference_hash = verify_reference(REFERENCE)
    archived_hash = None
    rows = {}
    for group, name in (("scenes", "preview"), ("refined", "refined")):
        selected = [s for s in manifest[group] if s.get("sceneId") == "owner-clear"]
        if len(selected) != 1:
            raise ValueError(f"Expected one public owner-clear {group} frame")
        frame = selected[0]
        reference = next(s for s in retained[group] if s["sceneId"] == "owner-clear")
        expected = {k: v for k, v in reference.items() if k not in STORAGE_FIELDS}
        actual = {k: v for k, v in frame.items() if k not in STORAGE_FIELDS}
        if actual != expected:
            raise ValueError(f"Retained frame identity mismatch: {group} owner-clear")
        expected_name = "owner-clear"+("-refined" if group == "refined" else "")+".e0.rgba8"
        compressed = manifest.get("compression") == "gzip"
        if compressed:
            expected_name += ".gz"
        if frame["e0Path"] != expected_name:
            raise ValueError("Unexpected E0 artifact")
        artifact = folder/expected_name
        if artifact.is_symlink() or not artifact.is_file() or artifact.stat().st_size > 325*530*4 + 65536:
            raise ValueError("Invalid E0 artifact")
        stored = artifact.read_bytes()
        if compressed and hashlib.sha256(stored).hexdigest() != frame["storedHashes"]["e0"]:
            raise ValueError("Stale compressed E0")
        if compressed:
            with gzip.GzipFile(fileobj=io.BytesIO(stored), mode="rb") as stream:
                data = stream.read(325*530*4 + 1)
        else:
            data = stored
        if len(data) != 325*530*4 or hashlib.sha256(data).hexdigest() != reference["hashes"]["e0"]:
            raise ValueError("Stale E0")
        rows[name] = measure(np.frombuffer(data, np.uint8).reshape(530, 325, 4))
    if include_archived:
        archived_hash = verify_reference(ARCHIVED)
        w, h, rgba = png_rgba(ARCHIVED.read_bytes())
        if (w, h) != (325, 530):
            raise ValueError("Historical readback has unexpected dimensions")
        rows["archivedControlledPreview"] = measure(np.frombuffer(rgba, np.uint8).reshape(h, w, 4))
    # An obviously banded stand-in must fail the historical residual gate.
    _, x = np.mgrid[:530, :325]
    stripes = np.repeat((50+150*((x//4) % 2))[..., None], 3, axis=-1)
    red = measure(stripes)
    passed = all(row["residualToleranceMet"] and row["controlToleranceMet"] for row in rows.values())
    return {"producer": str(REFERENCE.relative_to(ROOT)), "referenceSha256": reference_hash,
            "crop": CROP, "archivedControlledPreview": str(ARCHIVED.relative_to(ROOT)),
            "archivedSha256": archived_hash, "measurements": rows,
            "outOfToleranceControl": red, "numericalReproduction": "PASS" if passed and not red["residualToleranceMet"] else "ANDON",
            "pitchMethod": "Inverse norm of the least-squares per-channel plane gradient over the filed crop. Approximate pitch targets have no separately filed numeric tolerance."}


if __name__ == "__main__":
    if not (len(sys.argv) == 2 or len(sys.argv) == 3 and sys.argv[2] == "--archived"):
        raise SystemExit("Usage: python r003d_corpus_periodicity.py CORPUS [--archived]")
    print(json.dumps(main(sys.argv[1], include_archived=len(sys.argv) == 3), indent=2, allow_nan=False))
