# R0040 prospective point-PNG observation repair

This change applies prospectively to `tools/qa/r0040/capture.cjs` and receipt
schema `salah-r0040-capture/2`. It does not rewrite old receipts, rescore a prior
capture, qualify an execution venue, or change the native scored-pack intake.

## Findings and countermeasures

The base `70c77f69191153cd6da2d63280936c67e8a1c3f6` capture path retained selected
PNG images only, discarded some pre-roll/stop/trailing originals, read the page
clock before persisting the received images, and supplied no host observation
per image. Its marker reader used the older decoder and ignored marker alpha.
Synthetic corrupt-CRC and transparent-marker controls demonstrate the latter
two integrity gaps. These are **instrument findings**, not product rendering or
weather-expiry findings.

The recorder now imports the canonical strict `decodePng8`, requires opaque
marker pixels, writes every received original byte string before decode or
page-state inspection, and retains raw arrival order, file, size, digest, marker
result or decode error. Pre-roll, duplicates, the stop sentinel and trailing
images remain in `rawFrames`. The original selected interval is still exposed
in `images`, joined by raw ordinal. No missing frame is synthesized and no
duplicate is removed. The initial repair left the diagnostic cadence calculation unchanged. The later
CS1 correction below tightens row admission and complete association; the
canonical native cadence scorer and timing thresholds remain unchanged.

Each screenshot call records host observations before and after the awaited
operation. A failed call keeps its observation bracket and error without
inventing image bytes. Each CDP arrival records host receipt time plus the
original session ID and metadata. Node's `Date.now()` read is bracketed by two
`performance.now()` reads; the Node time origin is recorded. These values are
host-call bounds or arrivals, not page exposure, browser compositor presentation,
physical display timestamps, or a calibrated mapping to the fixture-shifted
page clock. CDP metadata remains uninterpreted.

Acquisition, decoding, page-state and CDP acknowledgment failures remain errors.
Unresolved acknowledgments at collection close cannot produce a clean result.
An expiry-mode collection error now causes a nonzero process result. Point-PNG
results explicitly state `evidenceScope: point-png-diagnostic` and
`nativeScoredPackEligible: false`, even when the diagnostic cadence calculation finds the synthetic sequence
eligible on its own clock.

The CDP listener stays installed until detach settles, so images arriving during
detach remain in the raw inventory. The completed expiry capture is placed in
the receipt before subsequent provider reads or reductions. Later provider,
context-close, browser-close or isolation errors supplement that record rather
than replacing the retained images and timing fields. Dry/night context-close
behavior is unchanged and is not newly qualified here.

Malformed page observations remain rejected. If a rejected observation cannot
be represented as JSON (for example a BigInt or cyclic object), its original
value is retained in `page-clock-rejected.bin` using Node V8 serialization. The
JSON receipt carries the encoding, filename, byte count and SHA-256. A failed
snapshot records an explicit unavailable/error descriptor; it never becomes a
valid clock observation. The sidecar is runtime-specific diagnostic evidence,
not an interoperable scored-pack or page-clock witness. Its hash must be checked
before any deliberate diagnostic deserialization.

## Verification and limits

The initial **21 passing controls** in `tests/r0040-capture-timing.test.cjs` exercised the real capture function with a
synthetic transport and encoded PNG fixtures. It covers corruption, transparent
markers, complete raw-byte preservation, duplicates, metadata identity, missing
page observations, screenshot failures, acknowledgment failures and unresolved
acknowledgments, detach-time arrivals, downstream failure retention and exact
recovery of rejected BigInt/cyclic observations from retained sidecars. Fresh
non-author review found the initial retention defects; the final narrow review
verified the corrections and all 21 controls. These are source-level tests; no test here launches a browser
or establishes native, physical or human evidence.

## CS1: dense observations and complete image association

The coordinator's [edited CS1 report](https://github.com/theislampill/salah_widget/issues/145#issuecomment-7255662802) exposed a separate defect in capture source
`9594b7b4c58fe6c99349666efbcf7afa4f8fdfce3e28b4b74b27c794af4e866a`,
unchanged through ded80791. Independent reproduction on those exact bytes found
four failed rejection expectations among eight probes. A sparse 3000 ms input
with 360 selected images and only 359 matched rows was still eligible at
119.6657381615599 fps. A dense array containing a duplicated row ID produced
the same false eligibility. The earlier passing source gate did not detect it.

Array iteration skipped absent slots during page observation admission, while
the cadence reducer allowed a matched subset to qualify the entire selection.
These are two parts of an instrument defect. No real browser transport incident,
product failure or native timing result was demonstrated by the synthetic probes.

The correction checks every own frame and claim array index before admission.
Sparse or inherited slots enter the existing collection-error and rejected-V8
observation path. It also requires each selected marker to match an own indexed
row with a valid frame identity and finite timestamp, and requires the matched
count to equal the complete selected-image count. Dense duplicate IDs remain
visible in the raw observation but cannot make the diagnostic eligible. A
`missing: []` list alone is never treated as complete association.

No input is compacted or filled, and no marker or missing row is synthesized.
All original PNG bodies, stop frames, arrival order and selected-image order
remain retained. The V8 sidecar preserves its actual serialized representation,
including absent own indices; it is not a portable custom-prototype identity
format. The 60 fps minimum, 25 ms bounds, duration/coverage rules and explicit
`point-png-diagnostic` / `nativeScoredPackEligible: false` ceiling are unchanged.

The exact corrected capture is
`a1511b930de55562e1c4f9335dbd83d8f4b4a1699be55624c230410958d112e2`;
the test file is
`1983656e233e8102f90884372f72ba11f6ec05991c22c969bb2833222daa5ebe`.
All 21 original control bodies remain unchanged. Eighteen added controls retain
dense positives, sparse/inherited frame and claim negatives, duplicate-ID and
invalid-time association negatives, missing-image controls, and 30/3000 ms
coverage. The same new test bytes first produced **26 PASS / 13 FAIL**, then
**39 PASS / 0 FAIL** on the corrected source. Root's affected capture, instrument
and PNG checks produced **65 PASS**, with source bytes unchanged. These are
source tests using synthetic inputs; the historical RED and raw inputs remain
in the [CS1 evidence](evidence/r0040-successor-20261129/capture-cs1-verification/).

The old moderate Chromium T2 result remains cadence **FAIL** and strict boundary
timing **UNVERIFIED**. The prior 322 ms wall / 329 ms sample association gap is
not repaired by adding prospective fields. Missing original image times cannot
be reconstructed. The retained dry, night and native-playback results keep
their original source/venue scopes. A prospective capture still needs an admitted
source/caller, the common lock, a verified process lease, source/MIME/applied-CSS
joins, and independent observation of the relevant product claim.

See [qualification](R0040-qualification.md),
[canonical shared instrument](R0040-shared-instrument.md), and
[A2 receiving](R0040-A2-receiving.md). Human H1/H2 require the separate signed
native pack and qualified playback; this repair does not supply them.

Independent CS1 correction review is **PASS for these exact source bytes**,
[report](evidence/r0040-successor-20261129/capture-cs1-verification/independent-correction-review.md)
SHA256 `f599d5b315f6514aa6a121f860afe64d4514e2a9b19156127b665fe2f7dc0d39`.
The non-author reviewer executed 39 supplied controls, all eight original
counterexample/control cases with the required new sparse-rejection expectation,
and four additional own-slot/claim controls: all passed. The original four
failed expectations remain unchanged in their sealed RED record. All 32 PNGs
from the two independent correction probes were preserved. The separate root
registration census passed 46 controls with no setup error or source change.
This resolves the demonstrated CS1 source defect; new-commit hosted and
coordinator integration receiving remain separate.
