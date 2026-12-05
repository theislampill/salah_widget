# R0040 signed research-pack custody

**Source instrument; no native, human or owner acceptance is conferred.** This implements the remaining L1 pack sealer/verifier for the round-8 candidate. It does not recover or repair any of the three private historical packs, adopt the proposed human protocol, import a research branch's product behaviour, or change any failed criterion.

`tools/qa/r0040/research-pack.cjs` consumes a completed research campaign and an externally pinned design/protocol/media index. It verifies every selected media acquisition with the lossless reader, signs the complete canonical manifest with an explicitly supplied local Ed25519 private key, and requires an externally bound public-key fingerprint at verification. A public key embedded in a pack is never its own trust anchor.

## Binding and scope

The pack binds the exact `r0040-campaign-v1` report, `r0040-research-design-v1` design, `r0040-prospective-protocol-v1` prospective manifest, and `r0040-research-media-pins-v1` index by their externally supplied SHA-256 digests. These four hashes must be retained independently before invoking the sealer or verifier. The signed inventory includes every file under each recorded attempt, including failed attempts and their raw logs, except the one current envelope at its signed exact relative path. Earlier envelopes and unrelated attempt files remain inventoried. Source and parameter material are actual archived files, not metadata-only declarations.

The expected cell IDs come from the supplied design, not a hardcoded campaign population. This permits declared prototype presentations and the retained comparator without pretending that an unavailable candidate was captured. The design must name all three engines, include a moonless block, provide unique expected IDs, and bind a matching dry control for every wet cell. If the design declares a `presentations` axis, each declared presentation must cover every declared engine/block stratum. Exact cell-set equality is required: omitted cells, extra substitutions, duplicate IDs, missing dry controls, current FAIL/NOT RUN cells and incomplete current acquisitions refuse sealing.

A fully acquired and frame-verified cell may still have **REVIEW REQUIRED** acceptance rows. It can receive a custody seal only when its current attempt explicitly records `acquisitionStatus: "complete"`. Its review status remains signed and blocks study eligibility; it is never converted to PASS. Campaign-level REVIEW REQUIRED is also retained and blocks eligibility even when the individual acquisition cells are PASS. Earlier FAIL and NOT RUN attempts remain signed, inventoried and visible. A later PASS does not erase them. The verifier checks the real directory census against the report, so an omitted `attempt-NNN` directory is refused.

All filenames serialized by this instrument are relative POSIX paths beneath the selected evidence root. Absolute paths, traversal, symlinks and extra file-descriptor fields are refused. The private signing key must be explicitly named and outside the evidence root. It is never searched for, copied, serialized or printed. Participant answers and blind keys belong in their separate restricted custody system, not this prospective stimulus pack. This instrument does not publish files or commit runtime records.

This is the technical custody pack: its design and manifest identify conditions and presentations. They are not the participant-facing blinded package. The coordinator must retain that mapping privately and prepare the separately frozen opaque presentation order before exposure. The instrument also cannot recover a failure whose files and every independently retained report were already deleted; its history check binds the supplied trusted report and the actual retained attempt census.

## Required input schemas

The schemas below describe the required binding fields. SHA-256 values refer to exact file bytes, not reconstructed JSON. The design's candidate identity excludes configuration hash to avoid a circular dependency between a config that pins the design and the design itself; the full campaign report still binds its actual configuration hash.

### Design

```json
{
  "schema": "r0040-research-design-v1",
  "studyId": "R0040-HUMAN-NEW-01",
  "candidate": {
    "commit": "EXACT_GIT_COMMIT",
    "tree": "EXACT_GIT_TREE",
    "productSha256": "EXACT_SHA256",
    "authoredSha256": "EXACT_SHA256",
    "instrumentSha256": "EXACT_SHA256"
  },
  "planSha256": "EXACT_CAMPAIGN_PLAN_SHA256",
  "engines": ["chromium", "firefox", "webkit"],
  "blocks": ["day", "twilight", "moonlit", "moonless"],
  "expectedCells": [
    {
      "id": "EXPLICIT_CELL_ID",
      "engine": "chromium",
      "block": "moonless",
      "condition": "dry",
      "presentation": "retained",
      "sourceSha256": "EXACT_ARCHIVED_SOURCE_SHA256",
      "parameterSha256": "EXACT_ARCHIVED_PARAMETER_SHA256",
      "sceneSignature": "NON_RAIN_SCENE_SIGNATURE_SHA256",
      "noRainCellId": "EXPLICIT_CELL_ID"
    }
  ]
}
```

This abbreviated illustration is not a valid complete design. The actual `expectedCells` contains every intended cell and presentation, including all declared factorial arms. An entry's dry reference must have the same engine, block, presentation and non-rain scene signature. A dry cell references itself. Extra wind/illumination/presentation distinctions must enter the explicit IDs and scene signatures; they must not be inferred from filenames or replaced by a convenient existing clip. This binding verifies association, not physical correctness of the scene signature's definition.

### Prospective protocol manifest

Required fields are `schema: "r0040-prospective-protocol-v1"`, `studyId`, `status: "PROPOSED" | "FROZEN"`, `document`, `answerSheets`, `commitments`, and `exposureTimes`. `document` and every answer-sheet descriptor have exactly `{path, bytes, sha256}`. At least three distinct sheets bind the primary answers, pair answers and session records. Use the prepared prospective Markdown and header-only CSVs; do not insert participant responses into a public input.

`commitments` records the independently frozen SHA-256 commitments for `population`, `devices`, `randomisation`, `thresholds`, and `exclusions`. An unresolved commitment blocks study eligibility. `exposureTimes` contains the recorded exposure instants needed to check that freezing preceded every exposure, without participant identities or answers. An empty list is not evidence that no unrecorded exposure occurred. No recovered-original-preregistration claim follows from this new manifest.

### Media pins and per-cell artifacts

The media index contains `schema: "r0040-research-media-pins-v1"`, `designSha256`, `protocolSha256`, and one `entries` row for every expected cell:

```json
{
  "cellId": "EXPLICIT_CELL_ID",
  "attempt": 1,
  "manifest": {"path": "CELL/attempt-001/capture/manifest.json", "bytes": 1, "sha256": "EXACT_SHA256"},
  "verification": {"path": "CELL/attempt-001/verification.json", "bytes": 1, "sha256": "EXACT_SHA256"},
  "parameters": {"path": "CELL/attempt-001/parameters.json", "bytes": 1, "sha256": "EXACT_SHA256"},
  "source": {"path": "CELL/attempt-001/source.html", "bytes": 1, "sha256": "EXACT_SHA256"}
}
```

The placeholder lengths/hashes above are illustrative and cannot pass validation. The parameter file has `schema: "r0040-cell-parameters-v1"`, `cellId`, `sourceSha256`, and `values`. Its exact file hash and the actual archived source hash must match the design entry. Shared archived source/parameter files are permitted where their declared identity is exact; media manifests and verification receipts are one per cell.

The acquisition `result.json` metadata binds `cellId`, `engine`, `block`, `condition`, `presentation`, `sourceSha256`, `parameterSha256`, `sceneSignature`, `noRainCellId`, `designSha256`, and `protocolSha256`. The selected native attempt uses scope `native-research-acquisition`; a source fixture uses `synthetic-control`.

The inner media manifest remains `salah-r0040-lossless-manifest/1`; the pinned receipt remains `salah-r0040-lossless-verification/1`. The sealer and verifier freshly invoke `verifyLosslessCapture` for each cell and compare its complete result with that pinned receipt. This rechecks original FFV1 media, raw seal, exact full-card crop, timestamps, frame IDs, original log, cadence and frame-exact pixels. Altered/re-encoded bytes cannot inherit the independently retained first-generation pin. `PASS_SYNTHETIC_CONTROL` cannot become `PASS_MEDIA_INTEGRITY` by changing an outer scope. Both remain separate from native or physical-display qualification.

## APIs and command line

```js
const {sealResearchPack, verifyResearchPack} = require('./research-pack.cjs');

await sealResearchPack({
  root,
  reportPath: 'report.json', expectedReportSha256,
  designPath: 'design.json', expectedDesignSha256,
  protocolPath: 'protocol.json', expectedProtocolSha256,
  mediaPinsPath: 'media-pins.json', expectedMediaPinsSha256,
  privateKeyPath, out: 'research-pack.json'
});

await verifyResearchPack({
  root, manifestPath: 'research-pack.json', expectedPublicKeyFingerprint,
  expectedReportSha256, expectedDesignSha256,
  expectedProtocolSha256, expectedMediaPinsSha256
});
```

Optional tool settings are `python`, `ffmpeg`, `ffprobe`, and `mediaTimeoutMs`. Owner receipt settings are described below. The output path is a fresh relative member, at the root or beneath an existing safe directory, including a recorded attempt. New manifests sign that exact `envelopePath`; verification requires the same path and excludes only that current envelope from the attempt census. Existing output is never overwritten. Runtime failures retain the candidate files rather than modifying originals.

```sh
node tools/qa/r0040/research-pack.cjs --seal \
  --root EVIDENCE_ROOT --report report.json --report-sha256 REPORT_SHA256 \
  --design design.json --design-sha256 DESIGN_SHA256 \
  --protocol protocol.json --protocol-sha256 PROTOCOL_SHA256 \
  --media-pins media-pins.json --media-pins-sha256 MEDIA_PINS_SHA256 \
  --private-key OWNER_PRIVATE_KEY_FILE --out research-pack.json

node tools/qa/r0040/research-pack.cjs --verify \
  --root EVIDENCE_ROOT --manifest research-pack.json \
  --public-key-fingerprint EXTERNALLY_BOUND_PUBLIC_KEY_SHA256 \
  --report-sha256 REPORT_SHA256 --design-sha256 DESIGN_SHA256 \
  --protocol-sha256 PROTOCOL_SHA256 --media-pins-sha256 MEDIA_PINS_SHA256
```

Every value option accepts either `--flag value` or `--flag=value`. Unknown/duplicate flags, missing values and missing external trust refuse the command. `--python`, `--ffmpeg`, `--ffprobe` and `--media-timeout-ms` select explicit installed tools and bounded media verification. A refusal exits 2 with a structured code. Successful operations report `SEALED_CUSTODY` or `VERIFIED_CUSTODY`, not research acceptance.

## Signature format and owner adoption

The signed envelope is `r0040-signed-research-pack-v1`, with exactly `schema`, `canonicalization`, `algorithm`, `publicKeySpki`, `publicKeyFingerprint`, `manifest`, and `signature`. The canonicalization is `r0040-canonical-json-v1`: JSON object keys sort by UTF-8 byte order, arrays preserve order, strings use JSON escaping, and numbers must be finite. Duplicate input keys are refused. The complete manifest bytes are prefixed with `r0040-research-pack-v1` plus one NUL byte and signed with Ed25519. The signature and DER SubjectPublicKeyInfo are base64; the externally bound fingerprint is SHA-256 of those DER public-key bytes. Unsigned outer qualification claims are refused, not displayed as an extension of a valid signature.

An owner-adoption input is an independently signed `r0040-signed-owner-adoption-v1` envelope with the same canonicalization and Ed25519 fields, using `payload` in place of `manifest`. Its signature domain is `r0040-owner-adoption-v1` plus NUL. The payload has `schema: "r0040-owner-adoption-v1"`, `studyId`, the exact `candidate`, `reportSha256`, `designSha256`, `protocolSha256`, `mediaPinsSha256`, `adoptedAt`, `frozenAt`, `noPriorExposure: true`, the exact prospective `commitments`, and `decisionsSha256` for the governing owner choices. Freezing must follow adoption and strictly precede every recorded exposure. These are signed owner declarations, not observations by this instrument.

Pass `adoptionPath`, `expectedAdoptionSha256`, and `expectedOwnerKeyFingerprint` to the API, or `--adoption`, `--adoption-sha256` and `--owner-key-fingerprint` to the CLI. Verification of a pack containing adoption requires the external owner-key fingerprint and receipt digest again. The pack signer is not silently treated as owner authority. This module does not create adoption receipts or make the G-12 decision for the owner.

A PROPOSED paper protocol can receive a custody seal. Study eligibility remains BLOCKED until an exact owner-adoption/freeze receipt and complete prospective commitments are supplied. Synthetic material, incomplete or failed history needing review, and acceptance rows still requiring review also block eligibility. `--require-study-admission` requests refusal when those necessary gates are missing; it never launches or admits a study. With all machine-checkable prerequisites satisfied the result is only `READY_FOR_COORDINATOR_REVIEW`. `studyAdmission.admitted`, `nativeQualified`, `humanQualified`, and `ownerAccepted` remain false. Physical playback, actual independence/exposure, human responses and the owner's acceptance still require their own observations and authority.

## Behavioral controls

Run `node --test tests/r0040-research-pack.cjs`. The test keys are generated in temporary storage and never committed. The fixture generator creates real FFV1 media and the existing media reader decodes it independently; every fixture remains synthetic. Controls exercise real Ed25519 verification, complete matrix binding, actual archived source/parameter files, altered original bytes, genuine re-encoding, changed design/protocol, a substituted signing key, missing dry/engine cells, lost failed attempts, duplicate JSON, owner freeze timing, review-only custody, unsafe descriptor fields and unsigned outer qualification claims. No successful synthetic control provides native, human, device or owner evidence.

The twenty FFmpeg-backed source controls have their own registered `r0040-research-pack` command with a 300-second bound. Their test bytes are unchanged by extraction from the general native glob. The first combined working-tree run reached the existing 600-second glob limit and remains INCOMPLETE; the extraction preserves that limit and every case rather than dropping media checks. The whole registered population includes both commands.

## Row consistency, exact envelope census and compatible older packs

The independent 80ade995 assessment was BLOCKED: aggregate PASS could conceal
failed or review-required leaves, and a fresh nested envelope entered its own
inventory only on verification. The [source repair record](evidence/R0040/round8/b4-b5-source-repair.json)
retains the counterexamples, the same-input RED/GREEN results and targeted
mutations. Those findings were source defects even though other qualification
flags stayed false.

Both seal and verify now validate current and historical row results. Valid
statuses are PASS, REVIEW REQUIRED, NOT RUN and FAIL. An aggregate must be at
least as adverse as every row in that order. A cleanup FAIL over passed rows is
valid negative history; a PASS above a failed/review/unrun row is refused, not
rewritten. Current FAIL/NOT RUN acquisitions remain ineligible for custody.
Every existing terminal is checked against its attempt. Current review-only
acquisitions must explicitly be complete.

Rows may use the documented `id` or producer `row` identity. Equal dual aliases
are accepted; conflicting aliases, duplicates and unknown statuses refuse.
When a cell declares `acceptanceRows`, completed results must cover that exact
set and all historical rows must belong to it. Older documented inputs without
that declaration remain supported, but cannot establish a criterion their
trusted inputs never named. Completed PASS/REVIEW results need nonempty rows;
genuine historical FAIL/NOT RUN records may be sparse or omit the array. The
new signed history records normalized rows and `rowResultsRecorded`, keeping
absence distinct from observation. Prior review rows keep their admission
blocker after a later PASS, and prior failures keep their counts and blocker.

A new envelope binds its exact relative path and can immediately verify at a
fresh root or nested destination. No basename, extension or directory receives
an inventory exemption. Pre-existing evidence and earlier packs stay in the
census; a later unrelated attempt file changes the manifest and refuses verify.
Explicit evidence descriptors cannot overlap the current envelope path.

Valid older envelopes without `envelopePath` retain signature and external-pin
verification, then run the same fresh semantic and media checks with **no file
exclusion**. An exact legacy comparison removes only newly introduced path and
normalized-row metadata; it keeps newly computed admission reasons, statuses,
counts and file pins. Verification reports `envelopePathSigned:false`. New
signed-path envelopes report true. Missing path metadata cannot bypass a wrong
row verdict or erase a signed extra field. The old already-broken nested output
still refuses; this compatibility route does not rewrite old signed bytes.

The initial 24 source controls produced 2 PASS/22 FAIL before repair and 24/24
PASS afterward. The expanded 31 controls killed five defects. A subsequent
compatibility control exposed five valid old-envelope refusals in the first
repair; that proposal is preserved and superseded. The final 36 controls pass
with zero skips. An additional source-only check ran the unchanged published
80ade995 sealer: its valid root and outside-attempt outputs verify with the new
reader, while its old broken nested and stale-PASS outputs refuse. This uses
real Ed25519/hashing/census with an explicitly synthetic media-reader adapter;
no media, native, physical, human or owner observation is claimed.

Run the new source-only group with
`node --test tests/r0040-research-pack-custody.cjs`. It has a separate registered
60-second command. All 20 original real-FFmpeg controls remain byte-identical in
their existing 300-second group and still belong to the complete population.
Fresh independent exact-candidate and local/hosted results belong to draft PR191
following integration, not to these isolated repair controls.


## Acquisition fields have record-specific requirements

The independent 5ed493c1 assessment exposed a compatibility defect in the first
shared row validator: it required `acquisitionStatus: "complete"` on the terminal
as well as the current REVIEW REQUIRED attempt. The established contract above
requires completion on the attempt. Actual unchanged `80ade995` signed review-only
packs with that field on the attempt alone were valid and retained
`ACCEPTANCE_REVIEW_REQUIRED`; refusing them was a source defect.

Row identity, vocabulary, population and conservative aggregate checks remain
shared. Acquisition checks are separate and role-specific: the current review
attempt must explicitly be complete; the terminal may omit the formerly optional
redundant field. An explicit terminal claim must not contradict its attempt.
Historical review records without completion and sparse historical negative
records remain supported and retain their admission effects.

The invented missing-terminal rejection assertion is replaced by an acceptance
control, while missing-attempt refusal remains. Original old signed root and
outside-attempt REVIEW inputs are verified without rewriting or re-signing
them. The [new repair record](evidence/R0040/round8/source-review-remediation-5ed493c1.json)
retains the RED/GREEN receipts and changed-assertion inventory. This correction
adds no owner authority and does not convert a review-only custody seal into
study eligibility.
