"""Read and hash a bounded, already received peer archive; run no peer code."""
from pathlib import Path, PurePosixPath
import hashlib, io, json, struct, tarfile, zlib
from PIL import Image

ROOT = Path(__file__).resolve().parent
sha = lambda data: hashlib.sha256(data).hexdigest()
blob = lambda data: hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()
archive = (ROOT / "nonblank-outcome-publication.tar.gz").read_bytes()
assert len(archive) == 986954
assert sha(archive) == "679df7358eb120ce4c671fd817513f6f9ae6dc21004b8602222c685e48fca6ed"
with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as tar:
    members = tar.getmembers()
    assert len(members) == 215
    assert sum(m.size for m in members) == 4646154
    assert [m.name for m in members] == sorted(set(m.name for m in members))
    for m in members:
        p = PurePosixPath(m.name)
        assert m.isfile() and not p.is_absolute() and ".." not in p.parts
        assert (m.mode, m.uid, m.gid, m.mtime) == (0o644, 0, 0, 0)
    data = {m.name: tar.extractfile(m).read() for m in members}
j = lambda name: json.loads(data[name])
outer = json.loads((ROOT / "PAYLOAD-MANIFEST.json").read_bytes())
assert data[outer["manifestArchivePath"]] == (ROOT / "PAYLOAD-MANIFEST.json").read_bytes()
assert len(outer["files"]) == 214
assert {x["archivePath"] for x in outer["files"]} | {outer["manifestArchivePath"]} == set(data)
for row in outer["files"]:
    raw = data[row["archivePath"]]
    assert (len(raw), sha(raw), blob(raw)) == (row["bytes"], row["sha256"], row["gitBlob"])
seals = []
for seal in outer["sealedInputs"] + outer["nestedSeals"]:
    prefix = seal["archivePrefix"] + "/"
    seal_name = prefix + seal["sealPath"]
    assert sha(data[seal_name]) == seal["sealSha256"]
    rows = j(seal_name)["files"]
    assert isinstance(rows, list) and len(rows) == seal["declaredMembers"]
    names = {prefix + row["path"] for row in rows}
    assert len(names) == len(rows)
    assert names | {seal_name} == {n for n in data if n.startswith(prefix)}
    for row in rows:
        raw = data[prefix + row["path"]]
        assert (len(raw), sha(raw)) == (row["bytes"], row["sha256"])
    seals.append({k: seal[k] for k in ["role", "archivePrefix", "sealPath", "sealSha256", "declaredMembers", "filesIncludingSeal", "retainedDisposition"]})

b = "nonblank-outcome-review/received/browser/"
run_manifest = j(b + "artifact-manifest.json")["files"]
assert len(run_manifest) == 25
assert {b + r["path"] for r in run_manifest} | {b + "artifact-manifest.json"} == {n for n in data if n.startswith(b)}
for row in run_manifest:
    raw = data[b + row["path"]]
    assert (len(raw), sha(raw)) == (row["bytes"], row["sha256"])

w = j(b + "capability/nonblank-product-witness.json")
cap = w["sample"]["capture"]
pixels = []
for name in ["capability-canvas", "cloud-original", "legacy-pre-mask", "legacy-masked"]:
    png = data[b + "capability/" + name + ".png"]
    rgba = data[b + "capability/" + name + ".rgba"]
    assert png[:8] == b"\x89PNG\r\n\x1a\n"
    pos, chunks = 8, []
    while pos < len(png):
        size = struct.unpack(">I", png[pos:pos + 4])[0]
        tag = png[pos + 4:pos + 8]
        body = png[pos + 8:pos + 8 + size]
        assert len(body) == size
        expected_crc = struct.unpack(">I", png[pos + 8 + size:pos + 12 + size])[0]
        assert zlib.crc32(tag + body) & 0xffffffff == expected_crc
        chunks.append(tag.decode("ascii"))
        pos += size + 12
        if tag == b"IEND":
            break
    assert pos == len(png) and chunks[0] == "IHDR" and chunks[-1] == "IEND"
    with Image.open(io.BytesIO(png)) as im:
        assert im.mode == "RGBA"
        im.load()
        assert im.tobytes() == rgba
        width, height = im.size
    assert len(rgba) == width * height * 4
    alphas = rgba[3::4]
    row = {"name": name, "width": width, "height": height, "rgbaBytes": len(rgba),
           "pngBytes": len(png), "nonzeroAlpha": sum(x != 0 for x in alphas),
           "opaqueAlpha": sum(x == 255 for x in alphas), "alphaSum": sum(alphas),
           "rgbaSha256": sha(rgba), "pngSha256": sha(png),
           "pngChunks": chunks, "pngChunkCRCsVerified": True, "pngDecodedBytesEqualRaw": True}
    if name != "capability-canvas":
        recorded = next(r for r in w["sample"]["frames"] if r["name"] == name)
        for field in ["width", "height", "nonzeroAlpha", "alphaSum", "rgbaSha256", "pngSha256"]:
            assert row[field] == recorded[field]
        assert row["rgbaBytes"] == recorded["bytes"]
    pixels.append(row)

elapsed = cap["finished"]["performanceNow"] - cap["started"]["performanceNow"]
assert elapsed == cap["elapsedMs"] == cap["guard"]["elapsedMs"]
assert elapsed <= cap["originalBudgetMs"] == 200
assert cap["sourceCopies"] == 1 and cap["epochRenewals"] == 0 and not cap["failures"]
assert all(cap["guard"][key] is True for key in ["sourceSame", "authorityCurrent", "sceneSame", "prayerSame", "weatherSame", "dimensionsSame", "geometrySame"])
geometry = {}
for name, before in w["sample"]["facts"]["geometry"]["elements"].items():
    after = cap["afterGeometry"][name]
    assert before["rect"] == after["rect"] and before["style"] == after["style"]
    geometry[name] = {"rect": before["rect"], "dimensions": before["dimensions"],
                      "visibility": before["style"]["visibility"], "transform": before["style"]["transform"],
                      "zoom": before["style"]["zoom"], "filter": before["style"]["filter"], "beforeAfterEqual": True}
for row in w["syntheticResponses"]:
    raw = data[b + "capability/" + row["path"]]
    assert (len(raw), sha(raw)) == (row["bytes"], row["sha256"])
context = w["contextImage"]
assert (len(data[b + "capability/" + context["path"]]), sha(data[b + "capability/" + context["path"]])) == (context["bytes"], context["sha256"])

new_path = "nonblank-product-proposal-v2/RUNTIME-ASSETS.json"
new = j(new_path)
old_path = Path("/workspace/scratch/03904059ffe0/salah_widget/tools/qa/r0040/lifecycle/r002f-a2/runtime-assets.json")
old_raw = old_path.read_bytes()
old = json.loads(old_raw)
assert sha(old_raw) == "88773162ed5ac7e0cfd8aca1925493e6997b9dc184a1af747393593f8722aca4"
assert isinstance(old["assets"], dict) and isinstance(new["assets"], list)
new_map = {r["path"]: {"bytes": r["bytes"], "sha256": r["sha256"]} for r in new["assets"]}
old_map = {path: {"bytes": r["bytes"], "sha256": r["sha256"]} for path, r in old["assets"].items()}
assert len(new_map) == len(new["assets"]) == len(old_map) == 82
assert new_map.keys() == old_map.keys()
changes = [{"path": path, "old": old_map[path], "new": new_map[path]} for path in sorted(new_map) if new_map[path] != old_map[path]]
assert [r["path"] for r in changes] == ["index.html", "real-sky/native-sky.js"]
assert sum(r["bytes"] for r in new_map.values()) == 140121960
for row in w["cssResponses"]:
    assert (row["bytes"], row["sha256"]) == (new_map["real-sky/native-sky.css"]["bytes"], new_map["real-sky/native-sky.css"]["sha256"])

inputs_before, inputs_after = j(b + "inputs-before.json"), j(b + "inputs-after.json")
assert inputs_before == inputs_after
source_paths = ["nonblank-product-proposal-v2/" + name for name in ["nonblank-product.cjs", "page-witness.cjs", "INPUTS.json", "RUNTIME-ASSETS.json", "prayer-fixture.cjs", "PREPARATION.json", "canonical/capability-smoke.cjs", "canonical/run-capability.py", "canonical/pidfd-supervisor.py"]]
sources = [{"archivePath": path, "bytes": len(data[path]), "sha256": sha(data[path]), "gitBlob": blob(data[path])} for path in source_paths]
assert inputs_before["capability_script"]["sha256"] == sha(data[source_paths[0]])
assert inputs_before["supervisor"]["sha256"] == sha(data[source_paths[-1]])
supervision, wrapper, lease = j(b + "supervision/supervision.json"), j(b + "wrapper-receipt.json"), j(b + "capability/lease.json")
capability, lock = j(b + "capability/capability-receipt.json"), j(b + "lock-terminal.json")
assert wrapper["wrapperSha256"] == sha(data["nonblank-product-proposal-v2/canonical/run-capability.py"])
assert lease["ownerSha256"] == capability["ownerSha256"] == lock["ownerSha256"]
assert lease["browserPid"] == capability["browserPid"] == supervision["leaseBrowserPid"]
assert lease["supervisorPid"] == capability["supervisorPid"] == supervision["supervisorPid"] == lock["supervisorPid"]
assert wrapper["driverPid"] == supervision["driverPid"]
assert lease["browserProcessIdentity"] == capability["browserProcessIdentity"]

result = {
  "schema": "a2-bb13-local-artifact-reduction/1", "scope": "Independent received-byte checks and arithmetic only; no peer program or browser execution and no runtime admission",
  "publicationCommit": "bb13ad870ae2a8d2fee38d94620783f265171e99", "archiveBytes": len(archive), "archiveSha256": sha(archive), "archiveGitBlob": blob(archive),
  "archiveMembers": len(data), "expandedBytes": sum(map(len, data.values())), "outerInventoryExact": True,
  "innerSeals": seals, "sources": sources, "actualRunFiles": 26, "actualRunManifestListed": len(run_manifest), "actualRunManifestExact": True,
  "pixelChecks": pixels, "captureArithmetic": {"recordedElapsedMs": elapsed, "recordedBudgetMs": cap["originalBudgetMs"], "recordedWallDeltaMs": cap["finished"]["wallUtcMs"]-cap["started"]["wallUtcMs"], "sourceCopies": 1, "epochRenewals": 0, "contextStartsAfterSourceEndMs": context["startedWallUtcMs"]-cap["finished"]["wallUtcMs"], "recordedGuards": cap["guard"]},
  "recordedGeometry": geometry, "assetManifestComparison": {"oldManifestSha256": sha(old_raw), "newManifestSha256": sha(data[new_path]), "assetPaths": 82, "unchangedPins": 80, "changedPins": changes, "newPinnedBytes": 140121960, "assetBytesFetchedOrRehashed": False},
  "recordedSourceIdentity": w["source"], "publishedProductAndExecutionAttribution": outer["runtimeAssets"],
  "cssResponseRecord": w["cssResponses"], "syntheticResponseByteHashesVerified": True,
  "beforeAfterRecordedInputsEqual": True, "recordedInputPins": inputs_before,
  "recordedProcessJoin": {"ownerSha256": lease["ownerSha256"], "supervisorPid": supervision["supervisorPid"], "driverPid": supervision["driverPid"], "browserPid": lease["browserPid"], "ownedProcessCount": len(supervision["ownedProcesses"]), "remainingOwnedProcesses": supervision["remainingOwnedProcesses"], "remainingLiveOwnedProcesses": supervision["remainingLiveOwnedProcesses"], "cleanTerminal": supervision["cleanTerminal"], "driverReturnCode": supervision["driverReturnCode"], "lockReleased": lock["released"], "deadlineExceeded": supervision["deadlineExceeded"], "cleanupIntervention": supervision["cleanupIntervention"], "failures": supervision["failures"], "elapsedSeconds": supervision["elapsedSeconds"], "historicalRecordOnly": True},
  "priorReceiverFailure": {"origin": "receiver-side metadata schema assumption", "detail": "Initial arithmetic reduction assumed historic assets was a list; it is a path-keyed dict. TypeError occurred before receipt write. Archive check remained valid; corrected explicit dict/list handling used here.", "productFinding": False},
  "authorityCeiling": ["Received exact peer source and output bytes", "Verified PNG/RGBA byte equality and alpha arithmetic", "Peer runtime remains attributed; no independent execution", "No physical-device/native-product/human acceptance", "No current canonical caller/adapter/supervisor admission", "No old asset pin rebinding"]
}
out = ROOT / "independent-raw-reduction.json"
out.write_text(json.dumps(result, indent=2) + "\n")
print(json.dumps({"receipt": str(out), "sha256": sha(out.read_bytes()), "sealsVerified": len(seals), "actualRunFiles": 26, "pngRawPairsVerified": len(pixels), "assetPinsUnchanged": 80, "assetPinsChanged": [r["path"] for r in changes], "newAssetBytesFetched": 0}))
