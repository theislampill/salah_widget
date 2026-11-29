"""Receive public text bytes and manifests only. Never import or run peer source."""
from pathlib import Path, PurePosixPath
import hashlib, json

ROOT = Path(__file__).resolve().parent
sha = lambda raw: hashlib.sha256(raw).hexdigest()
blob = lambda raw: hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()
bundle_raw = (ROOT / "downloaded-tool-content.json").read_bytes()
bundle = json.loads(bundle_raw)
source, files = {}, []
for row in bundle["records"]:
    key = (row["ref"], row["path"])
    assert key not in source and row["encoding"] == "utf-8"
    p = PurePosixPath(row["path"])
    assert not p.is_absolute() and ".." not in p.parts
    raw = row["content"].encode()
    assert blob(raw) == row["sha"]
    if row.get("expectedGitBlob"):
        assert blob(raw) == row["expectedGitBlob"]
    assert (ROOT / "published" / row["ref"][:8] / row["path"]).read_bytes() == raw
    source[key] = raw
    files.append({"ref": row["ref"], "path": row["path"], "bytes": len(raw), "sha256": sha(raw), "gitBlob": blob(raw)})
assert len(files) == 42
B28 = "b28e699d2fd27e6fc331404d6bb9f752342fbea5"
C7232 = "7232ab40f4866ffcffbd5b010b30bfd2b745e671"
C5885 = "5885dbd0173196e8fd25d57a9c14977b85cfa66d"
C709 = "709914c9a53074b1e23b7346c02be35fdfd493fa"
commits = {r["sha"]:r for r in bundle["commits"]}
assert commits[B28]["tree"] == "bc1ef2f68a161edf184bcbf068058e78e29c052e" and commits[B28]["parents"] == [C7232]
assert commits[C7232]["tree"] == "d9fd2bbd7debeaa558601e8f851da98315578c25" and commits[C7232]["parents"] == ["eb953d51ee882bd6d749a01d62bf146a96a80456"]
assert commits[C5885]["tree"] == "03339b5cea42428f70bc3e328122f6faf7b563db" and commits[C5885]["parents"] == [B28]
for ref, count in [(B28,21),(C7232,15)]:
    assert len(commits[ref]["files"]) == count
    for row in commits[ref]["files"]:
        assert blob(source[ref,row["path"]]) == row["sha"]
get = lambda ref, path: source[ref, path]
j = lambda ref, path: json.loads(get(ref,path))
def identity(ref, path):
    raw = get(ref, path)
    return {"ref": ref, "path": path, "bytes": len(raw), "sha256": sha(raw), "gitBlob": blob(raw)}
def bind(ref, row):
    raw = get(ref, row["path"])
    assert (len(raw), sha(raw)) == (row["bytes"], row["sha256"])
    return identity(ref,row["path"])

base = "tools/qa/r003f/"
docs = "docs/rlgwo-execution/r003f-pro-completion/"
evidence = "docs/state-contracts/evidence/R003F/successor-20261129/"
fixture_path = base + "r003f-firefox-health-fixture.json"
fixture = j(C7232, fixture_path)
inventory = j(B28, base + "firefox-health-bodies.inventory.json")
bind(C7232,inventory["sourceFixture"])
assert sha(get(C7232,fixture_path)) == "2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395"
assert len(get(C7232,fixture_path)) == 7123
assert inventory["totals"] == {"uniqueBodyFiles":7,"uniqueBodyBytes":1002,"localRequests":10,"externalAborts":1}
assert len(inventory["files"]) == 7 and len(inventory["localRequests"]) == 10 and len(inventory["externalAborts"]) == 1
assert sum(r["bytes"] for r in inventory["files"]) == 1002
body_files = {r["path"]:r for r in inventory["files"]}
assert len(body_files) == 7
for row in inventory["files"]:
    bind(B28,row)
seen = set()
for row in inventory["localRequests"] + inventory["externalAborts"]:
    key = (row["pageIndex"],row["requestIndex"])
    assert key not in seen
    seen.add(key)
    page = fixture["pages"][row["pageIndex"]]
    actual = page["requests"][row["requestIndex"]]
    assert row["pageId"] == page["id"]
    for name in ["url","method","resourceType","status","mime","bytes","sha256","routeDisposition","terminal"]:
        assert row[name] == actual[name]
    if row["bodySourcePath"] is None:
        assert actual["body"] is None and row["routeDisposition"] == "abort-declared"
    else:
        raw = get(B28,row["bodySourcePath"])
        assert raw == actual["body"].encode()
        assert (len(raw),sha(raw)) == (row["bytes"],row["sha256"])
        assert body_files[row["bodySourcePath"]]["mime"] == row["mime"]
assert seen == {(pi,ri) for pi,p in enumerate(fixture["pages"]) for ri,_ in enumerate(p["requests"])}
assert inventory["pages"] == [{k:v for k,v in p.items() if k != "requests"} for p in fixture["pages"]]
negative = inventory["localRequests"][4]
positive = inventory["localRequests"][-1]
assert negative["pageId"] == "new-health-1" and negative["requestIndex"] == 4 and negative["status"] == 404
assert negative["bytes"] == 0 and sha(get(B28,negative["bodySourcePath"])) == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
assert positive["pageId"] == "new-health-2" and positive["url"] == negative["url"] and positive["bytes"] == 42 and positive["status"] == 200
assert positive["bodySourcePath"] != negative["bodySourcePath"]

original = j(B28,base + "original-source.manifest.json")
extraction = j(B28,docs + "FIREFOX-EXTRACTION.json")
input_refs = {"captureSource":B28,"healthFixture":C7232,"productManifest":C7232,"prayerTemplate":B28}
input_rows = [bind(input_refs[name], row) for name,row in original["inputBindings"].items()]
for row in extraction["existingInputs"]:
    bind(input_refs[row["id"]],row)
for row in extraction["sourceFiles"]:
    bind(B28,row)
raw_original = get(B28,original["source"]["path"])
raw_generated = get(B28,original["generated"]["path"])
bind(B28,original["source"])
bind(B28,original["generated"])
line_parts = raw_original.splitlines(keepends=True)
pieces = []
for row in original["copiedSpans"]:
    start,n = row["sourceByteOffset"],row["bytes"]
    raw = raw_original[start:start+n]
    assert raw == b"".join(line_parts[row["firstLine"]-1:row["lastLineInclusive"]])
    assert len(raw) == n and sha(raw) == row["sha256"]
    g = row["generatedByteOffset"]
    assert raw_generated[g:g+n] == raw
    pieces.append((g,n,row["id"]))
for row in original["newWrappers"]:
    g,n = row["generatedByteOffset"],row["bytes"]
    assert sha(raw_generated[g:g+n]) == row["sha256"]
    pieces.append((g,n,row["id"]))
position = 0
for start,n,_ in sorted(pieces):
    assert start == position
    position += n
assert position == len(raw_generated) == 9284
context = original["selectedContextReference"]
assert sha(raw_original[context["sourceByteOffset"]:context["sourceByteOffset"]+context["bytes"]]) == context["sha256"]

caller = j(C7232,docs + "FIREFOX-CALLER.json")
for row in caller["sourceFiles"]:
    bind(C7232,row)
for key in ["sourceContract","productServingClosure"]:
    row = caller[key]
    assert sha(get(C7232,row["path"])) == row["sha256"]
for row in caller["reviews"].values():
    if isinstance(row,dict) and "path" in row:
        assert sha(get(C7232,row["path"])) == row["sha256"]
registration = caller["registration"]["repositoryInvocationReceipt"]
assert sha(get(C7232,registration["path"])) == registration["sha256"]
subject = j(C7232,base + "r003f-firefox-caller-subject.json")
product = j(C7232,docs + "firefox-new-serving-manifest.json")
assert len(product["files"]) == len(subject["files"]) == 8
for row in subject["files"]:
    match = next(r for r in product["files"] if r["path"] == row["path"])
    assert all(match[k] == v for k,v in row.items())
assert sum(r["bytes"] for r in product["files"]) == 64347669
assert subject["sourceManifestSha256"] == sha(get(C7232,docs + "firefox-new-serving-manifest.json"))
assert subject["recipeSha256"] == sha(raw_original)

public_reviews = []
transcriptions = j(B28,evidence + "reviews/firefox-extraction-transcriptions.json")
for row in transcriptions["reports"]:
    raw = get(B28,row["path"])
    assert (len(raw),sha(raw)) == (row["public"]["bytes"],row["public"]["sha256"])
    public_reviews.append({"path":row["path"],"original":row["original"],"public":row["public"],"historicalOriginalBytesReceived":False})
transcriptions2 = j(C5885,evidence + "reviews/TRANSCRIPTION-MANIFEST.json")
integration = next(r for r in transcriptions2["reports"] if r["originalFile"] == "firefox-integration-review.md")
raw = get(C5885,integration["publicPath"])
assert (len(raw),sha(raw)) == (integration["publicBytes"],integration["publicSha256"])
assert sha(raw[integration["envelopeBytes"]:]) == integration["transcribedBodySha256"] == integration["originalSha256"]
assert len(raw[integration["envelopeBytes"]:]) == integration["originalBytes"]
extraction_record = get(B28,extraction["repositoryControls"]["receiptPath"])
assert sha(extraction_record) == extraction["repositoryControls"]["receiptSha256"]

receipt = {
 "schema":"r003f-public-source-receiving/1", "receivedAt":bundle["receivedAt"],
 "scope":"Independent public-file bytes, manifest/spans and source assessment only; no peer source/tests/runtime executed",
 "downloadBundleSha256":sha(bundle_raw), "reducerSha256":sha(Path(__file__).read_bytes()),
 "files":files, "all42GitBlobIdentitiesVerified":True,
 "completeDeltaSourceChecks":[{"commit":C7232,"files":15},{"commit":B28,"files":21}],
 "commits":bundle["commits"], "pr169":bundle["pr169"], "publicComments":bundle["comments"],
 "health":{"inventory":identity(B28,base+"firefox-health-bodies.inventory.json"),"inlineFixture":identity(C7232,fixture_path),
           "totals":inventory["totals"],"allMaterializedBodiesEqualInlineBytes":True,"all11RequestInstancesExactlyMapped":True,
           "sourceFiles":inventory["files"],"empty404":negative,"sameUrlPage2Body":positive,"externalAbort":inventory["externalAborts"][0],
           "canonicalRouteInstalled":False,"runtimeObserved":False},
 "helper":{"manifest":identity(B28,base+"original-source.manifest.json"),"generated":identity(B28,base+"original-page-functions.cjs"),
           "originalInputsVerified":input_rows,"copiedSpansVerified":len(original["copiedSpans"]),"newWrappersVerified":len(original["newWrappers"]),
           "generatedBytesFullyCoveredWithoutGapOrOverlap":True,"generatorExecuted":False},
 "caller":{"source":identity(C7232,base+"r003f-firefox-caller.cjs"),"subject":identity(C7232,base+"r003f-firefox-caller-subject.json"),
           "productionAdapter":"BLOCKED_SYNTHETIC_ONLY","sourceReceipt":identity(C7232,docs+"FIREFOX-CALLER.json"),
           "revisedSourceReview":caller["reviews"]["revised"],"registrationRecord":registration},
 "productClosure":{"manifest":identity(C7232,docs+"firefox-new-serving-manifest.json"),"subjectPinsMatch":True,"fileCount":8,"pinnedBytes":64347669,
                   "largeProductAssetBytesReceived":False,"healthFilesNotAddedToProductEight":True},
 "publicReviewTranscriptions":public_reviews,"firefox15PathIntegrationReview":integration,
 "canonical709":{"commit":C709,"contract":identity(C709,"docs/state-contracts/R0040-caller-contract.md"),"source":identity(C709,"tools/qa/r0040/caller-contract.cjs"),"executed":False},
 "unreceived":["Actual production Firefox adapter, runtime/profile/argv/lease and process witnesses","Actual health/public/raw/server observations","Current separately reviewed initial PIDfd and two-path held owner publication","Any subsequently published protocol source not identified in this frozen intake","Physical/native/perceptual/human acceptance"],
 "metadataReadLimitations":bundle["metadataReadLimitations"]
}
out = ROOT / "source-byte-receipt.json"
out.write_text(json.dumps(receipt,indent=2)+"\n")
print(json.dumps({"receipt":str(out),"sha256":sha(out.read_bytes()),"files":len(files),"healthTotals":inventory["totals"],"copiedSpans":len(original["copiedSpans"]),"newWrappers":len(original["newWrappers"]),"callerSha256":receipt["caller"]["source"]["sha256"],"helperSha256":receipt["helper"]["generated"]["sha256"],"runtimeExecuted":False},indent=2))
