"""Hash only already received public source/evidence bytes; execute no peer code."""
from pathlib import Path, PurePosixPath
import base64, hashlib, io, json, stat, zipfile

ROOT = Path(__file__).resolve().parent
sha = lambda raw: hashlib.sha256(raw).hexdigest()
blob = lambda raw: hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()
bundle = json.loads((ROOT / "downloaded-tool-content.json").read_text())
publication = bundle["publication"]
assert publication["sha"] == "9fcb9f9c83e4e827a9e11adc4295d65ff8e21b58"
assert publication["tree"] == "87d219dab753a4f4ffc550f8c2a06b6c869da47c"
assert publication["parents"] == ["407d8f999da25a94830b20f1283d1c3b6faf2af5"]
assert len(publication["files"]) == len(bundle["records"]) == 12
assert {f["path"] for f in publication["files"]} == {r["path"] for r in bundle["records"]}
files, downloaded = [], {}
for record in bundle["records"]:
    path = record["path"]
    safe = PurePosixPath(path)
    assert not safe.is_absolute() and ".." not in safe.parts
    raw = base64.b64decode(record["content"]) if record["encoding"] == "base64" else record["content"].encode()
    assert blob(raw) == record["sha"] == record["expectedGitBlob"]
    assert (ROOT / "published" / path).read_bytes() == raw
    downloaded[path] = raw
    files.append({"path": path, "bytes": len(raw), "sha256": sha(raw), "gitBlob": blob(raw)})

prefix = "docs/state-contracts/evidence/r0035-observer-repair-20261129/"
manifest = json.loads(downloaded[prefix + "manifest.json"])
archive = downloaded[prefix + "source-review-evidence.zip"]
assert len(archive) == manifest["archive"]["bytes"] == 454854
assert sha(archive) == manifest["archive"]["sha256"] == "6ee570db9ae86bdab55fc8281dd2815bb9cbec2c4527574c3ff27f314f479d0b"
for record in manifest["reports"]:
    raw = downloaded[prefix + record["path"]]
    assert (len(raw), sha(raw)) == (record["bytes"], record["sha256"])
assert sha(downloaded[prefix + "candidate02-review.md"]) == "36d2ad217ddb156fc98eabcdebd1debb5f5e7f977fde1e7ec0aae43c1e56b2e3"

with zipfile.ZipFile(io.BytesIO(archive)) as z:
    infos = z.infolist()
    assert len(infos) == 149 and len({r.filename for r in infos}) == 149
    assert sum(r.file_size for r in infos) == 2105558
    data = {}
    for info in infos:
        safe = PurePosixPath(info.filename)
        assert not safe.is_absolute() and ".." not in safe.parts and not info.is_dir()
        assert not stat.S_ISLNK(info.external_attr >> 16)
        raw = z.read(info)  # zipfile checks the member CRC while reading.
        assert len(raw) == info.file_size
        data[info.filename] = raw

archive_manifest = json.loads(data["archive-manifest.json"])
rows = archive_manifest["files"]
assert len(rows) == manifest["archive"]["originalFiles"] == 148
assert {r["path"] for r in rows} | {"archive-manifest.json"} == set(data)
for row in rows:
    raw = data[row["path"]]
    assert (len(raw), sha(raw)) == (row["bytes"], row["sha256"])

seals = []
for prefix2, seal_name in [("r0035-observer-review-02/", "review-manifest.json"),
                           ("r0035-observer-repair-02/", "packet-manifest.json"),
                           ("r0035-observer-review-01/", "review-manifest.json")]:
    seal = json.loads(data[prefix2 + seal_name])
    members = seal["files"]
    assert len({r["path"] for r in members}) == len(members)
    assert {prefix2 + r["path"] for r in members} | {prefix2 + seal_name} == {p for p in data if p.startswith(prefix2)}
    for row in members:
        raw = data[prefix2 + row["path"]]
        assert (len(raw), sha(raw)) == (row["bytes"], row["sha256"])
    seals.append({"path": prefix2 + seal_name, "sha256": sha(data[prefix2 + seal_name]),
                  "listedFiles": len(members), "totalFilesIncludingSeal": len(members) + 1})

candidate_path = "r0035-observer-review-02/candidate-manifest.json"
assert sha(data[candidate_path]) == "f8931d77d859cf38dcc05a2886bfc6edad5833ee72a63fe40677759da4196fad"
candidate = json.loads(data[candidate_path])
assert len(candidate["files"]) == 7
candidate_rows = []
for row in candidate["files"]:
    raw = data["r0035-observer-review-02/subject/" + row["path"]]
    assert (len(raw), sha(raw)) == (row["bytes"], row["sha256"])
    if row["owned"]:
        assert downloaded[row["path"]] == raw
    candidate_rows.append({**row, "archivePath": "r0035-observer-review-02/subject/" + row["path"],
                           "publishedDeltaByteIdentical": row["owned"]})
assert sum(row["owned"] for row in candidate_rows) == 4
assert data["r0035-observer-review-02/REPORT.md"] == downloaded[prefix + "candidate02-review.md"]
assert data["r0035-observer-review-01/REPORT.md"] == downloaded[prefix + "candidate01-review.md"]
assert data["r0035-observer-repair-02/REPORT.md"] == downloaded[prefix + "candidate02-author.md"]

receipt = {
    "schema": "r0035-9fcb-source-receiving/1", "publication": publication,
    "publicComment": bundle["publicComment"], "files": files,
    "archive": {"bytes": len(archive), "sha256": sha(archive), "gitBlob": blob(archive),
                "originalFiles": 148, "selfManifestFiles": 1, "totalMembers": 149,
                "expandedBytes": sum(map(len, data.values())), "exactInventoryAndAllMemberHashesVerified": True,
                "archiveManifestSha256": sha(data["archive-manifest.json"]),
                "inventory": [{"path": p, "bytes": len(raw), "sha256": sha(raw), "gitBlob": blob(raw)} for p, raw in data.items()]},
    "innerSeals": seals, "reviewedCandidateManifestSha256": sha(data[candidate_path]),
    "reviewedCandidateClosure": candidate_rows, "publishedFourFileRepairMatchesReviewedBytes": True,
    "publishedReviewReportsByteIdenticalToArchive": True,
    "scope": "Public source and evidence-byte receiving only; no peer program, test, browser, supervisor or operator execution",
    "detachedOrdinary02": {"status": "TERMINAL_UNVERIFIED", "basis": bundle["publicComment"]["url"], "replayed": False, "cleanupInferred": False},
    "initialReceiverAssumptionFailure": {"kind": "receiver-side inventory assumption", "detail": "Initial helper compared originalFiles=148 to total ZIP members. Archive adds one self-manifest; corrected to exact 148 listed originals plus manifest, 149 total. No peer evidence mismatch or product failure.", "priorSourceHashChecksRetained": True}
}
out = ROOT / "source-byte-receipt.json"
out.write_text(json.dumps(receipt, indent=2) + "\n")
print(json.dumps({"receipt": str(out), "sha256": sha(out.read_bytes()), "files": files,
                  "archive": {k:v for k,v in receipt["archive"].items() if k != "inventory"},
                  "innerSeals": seals, "fourReviewedPublishedSourcesByteEqual": True}, indent=2))
