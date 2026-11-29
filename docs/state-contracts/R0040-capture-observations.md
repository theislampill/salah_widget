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
duplicate is removed. The cadence algorithm and native cadence scorer are
unchanged.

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
`nativeScoredPackEligible: false`, even when the unchanged cadence calculation
finds the synthetic sequence eligible on its own clock.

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

The **21 passing controls** in `tests/r0040-capture-timing.test.cjs` exercise the real capture function with a
synthetic transport and encoded PNG fixtures. It covers corruption, transparent
markers, complete raw-byte preservation, duplicates, metadata identity, missing
page observations, screenshot failures, acknowledgment failures and unresolved
acknowledgments, detach-time arrivals, downstream failure retention and exact
recovery of rejected BigInt/cyclic observations from retained sidecars. Fresh
non-author review found the initial retention defects; the final narrow review
verified the corrections and all 21 controls. These are source-level tests; no test here launches a browser
or establishes native, physical or human evidence.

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
