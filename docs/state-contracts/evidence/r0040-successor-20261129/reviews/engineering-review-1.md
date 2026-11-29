# R0040 successor engineering review 1

**Report state: FINAL**  
**Disposition: GAP-REVISE**

Three instrument findings require correction before the prospective point-PNG repair can be represented as preserving its raw-image timing evidence through the reviewed failure paths. This report supplies no acceptance, acquisition, production, or release authority.

## Reviewer attestation

| Field | Attestation |
|---|---|
| Reviewer | `/root/review_engineering`, host-designated GPT-6 Astra Pro; no separate runtime identity attestation |
| Context reuse | **No**. Fresh independent review task; no implementation-author conversation or prior review was reused. The two author-prepared receiving reports were examined as claims to check. |
| Other reviewer visibility | **No**. No other review report, reasoning, or findings were consulted. Status and reproducible findings were sent to the coordinating parent. |
| Base SHA | `70c77f69191153cd6da2d63280936c67e8a1c3f6` |
| Packet | `/workspace/scratch/03904059ffe0/receiving/review-packet-1/PACKET.json` |
| Packet SHA-256 | `e558fb97a4537c3212879e68900627632d40f5d753e7d175a3b55d76a1065405` |
| Candidate capture SHA-256 | `41d4f8ea619dbd4818170d27274315d5399618dba60507d92029984e11ef4604` |
| A2 source SHA | `b3edb2a52f7f3a18202e534f9953f69aff258997` |
| R0035 source SHA | `25495c2773ce1a0b96a061ca95bc3778f5818bad` |
| Review boundary | Capture repair, three new test files, received R0035 controls, exact A2 payload receiving, registry/attributes, and engineering evidence-scope claims. The proposed human amendment was excluded from substantive review. |
| Authority and mutation | Repository and packet were read only. Tests and probes used a separate pinned scratch copy. No browser, server, native acquisition, original historical control execution, product build, commit, push, or external comment was performed. Caller-contract files outside the packet were ignored. |

The supplied packet digest was checked first, the live base revision matched the supplied base, and all 15 packet file digests matched before substantive inspection. The A2 files are outside the 15-file packet inventory; their reviewed identity was established independently against all 18 Git blobs and modes at the separately supplied A2 source commit.

## Required findings

### E1 — P1 — Later CLI errors erase a completed capture's timing and raw-file inventory

**Class:** instrument receipt retention; not a product or physical-observation finding.

**Evidence and behavior:** In the packet's `tools/qa/r0040/capture.cjs`, expiry obtains `record` at line 495, then reads `window.__r0040Provider` at line 496 before assigning the full receipt at line 498. A provider read failure therefore loses the structured record. The ordinary capture path does assign the receipt at lines 503–506, but `run.ctx.close()` at line 508 can still throw. The common catch at lines 511–512 replaces any accumulated receipt with `{error: ...}`.

The actual `main` function was run with a synthetic environment and transport. No page, server, or browser was launched. Two acquired PNG originals were written successfully in both reproductions. Throwing at the later provider read, or at context close after capture returned, produced exit code 2 and a receipt containing only `schema`, `engine`, `mode`, `instrumentSha256`, `error`, and `isolation`. `rawFrames`, `hostClock`, and `imageTimingSchema` were absent. Raw image bytes survive, but their original per-image host observations, CDP metadata, and explicit inventory are lost. The result is correctly nonzero; the defect is destruction of negative evidence, not a false process success.

**Rule:** `R0040-capture-observations.md` promises prospective raw-frame observation preservation, including failure evidence. `R0040-qualification.md` requires failed attempts to retain observed timing. The added capture tests cover the exported function, but neither later CLI path.

**Minimal correction:** Establish the capture record in the accumulating receipt immediately after acquisition. Append subsequent provider, reduction, and cleanup failures to that receipt rather than replacing it. Preserve the existing nonzero outcome. A failure after a successful record assignment must retain all already acquired fields and original image identities.

**Substantive falsification tests:** Exercise the actual CLI control flow with synthetic acquisition, then independently throw on (a) the expiry provider read and (b) context close after acquisition. Both must exit nonzero and write a receipt that still has all original `rawFrames`, selected-image joins, host observations, timing schema, product/source identity already known, and the specific later error. The test must inspect the final on-disk receipt, not only the return value of `capture`.

### E2 — P2 — Malformed page rows pass shallow admission and escape the structured failure path

**Class:** instrument page-state admission and receipt retention.

**Evidence and behavior:** The validation at `capture.cjs` lines 277–281 checks that `frames` and `claims` are arrays and that the top-level clock fields have the expected general shape. It does not validate individual rows. `frames: [null]`, with otherwise well-shaped state, passes this check. `analyseCadence` then dereferences `row.frame` at line 177, outside the page-state try/catch, and throws at line 285's call site.

The direct synthetic capture probe retained two PNG files, then rejected with `Cannot read properties of null (reading 'frame')`; it returned no structured raw/timing record. Through the CLI this feeds the same replacement behavior in E1. This is a source-control witness for malformed state, not an assertion that an actual browser has produced that state.

**Rule:** The prospective contract says malformed page-state observation remains a recorded collection error after original media preservation. The new test only supplies missing page state and a rejected page read; neither exercises malformed contents of a present array.

**Minimal correction:** Validate the row and clock shapes needed by the actual reductions, and keep cadence/reduction failure inside the capture's error-recording boundary. Return an explicitly ineligible diagnostic result with retained raw observations on failure. Preserve any safely serializable malformed observation as diagnostic evidence rather than silently treating it as a valid clock.

**Substantive falsification test:** Supply `frames: [null]` while delivering actual synthetic PNG bytes. Require a returned, serializable result with a recorded page-state or reduction error, `cadence.eligible === false`, the complete raw-image inventory and host/CDP observations, and no fabricated clock rows. Add malformed numeric/clock content that currently avoids the shallow shape check. A test that merely asserts a thrown exception does not establish evidence retention.

### E3 — P2 — A frame emitted during CDP detach is silently excluded from the raw inventory

**Class:** instrument collection-close boundary; conditional transport witness.

**Evidence and behavior:** `capture.cjs` removes `Page.screencastFrame`'s listener at line 248, before awaiting `cdp.detach()` at line 249. A synthetic transport emitted a third frame during the pending detach operation, after two earlier frames and the stop response. The third event had no listener, was not acknowledged, and was not saved. The returned receipt reported two raw frames, `collectionError: null`, and zero pending acknowledgements.

This establishes the implementation's behavior if a late event is delivered in that interval. It does not claim that this event ordering has been observed from a native Chromium capture. The reviewed code supplies no explicit contract or transport proof that stop completion drains every already queued frame before detach.

**Rule:** The repair promises to retain every received original in arrival order, including stop and trailing originals, and to expose collection errors. The existing test emits all samples within `waitForTimeout`, before the close sequence, so it cannot discriminate this loss.

**Minimal correction:** Define and enforce the collection-close boundary. Retain the event handler through termination of the event-producing session, then remove it. Preserve or explicitly account for frames and acknowledgement failures observed during shutdown, with a bounded close policy. Keep unresolved acknowledgements fail-closed; the current pending-ack classification should not be weakened.

**Substantive falsification test:** Emit an additional real encoded PNG from the fake CDP transport after stop resolves but before detach settles. Require that original to appear in `rawFrames` with its original ordinal, bytes, digest, metadata, and host observation, or require a documented transport invariant that makes this delivery impossible and test the invariant at the owner boundary. Also retain the existing rejected and unresolved acknowledgement controls.

## Verification performed

All execution below was offline source/control execution in `/workspace/scratch/03904059ffe0/receiving/engineering-review-1-work/`. Its `setup.json` identifies the exact base dependencies and packet overlays. No test outcome is native, physical-display, human, or product-acceptance evidence.

| Check | Independent observation |
|---|---|
| Focused suites | `env -u NODE_OPTIONS -u NODE_PATH -u R0040_SHARED_INSTRUMENT node --test --test-reporter=tap tests/r0040-capture-timing.test.cjs tests/r0040-a2-receiving.test.cjs tests/r0040-shared-received-controls.test.cjs tests/r0040-instruments.test.cjs tests/r0040-shared-instrument.test.cjs`: exit 0; **75 tests, 75 pass, 0 fail, 0 skipped, 0 TODO**. Full output: `focused-tests.tap`. |
| New-suite population | 12 capture-observation tests, 8 A2 receiving tests, and 35 received-control tests; the existing two suites contribute 20. These counts are current offline outcomes. |
| Six independent control mutations | Making either native bracket optional, making either inclusive 25 ms cap exclusive, removing terminal-CR normalization, and consuming the active-token separator each exited 1 with the relevant `ERR_ASSERTION`. `control-mutations.json` identifies the failing named cases; individual TAP logs are retained. |
| Pending/late acknowledgements | Acknowledgements that reject after a delay leave `CDP acknowledgements unresolved at collection close` and a nonzero pending count. The captured result remains explicitly failed. No additional clean-result defect was found on that path. |
| Marker opacity | An isolated alpha-254 pixel away from the marker's sampled center was rejected as nonopaque. The complete marker-region alpha check is substantive. CRC corruption is rejected through the canonical decoder in the passing new suite. |
| Adversarial negative paths | `adversarial-capture.cjs` executes the actual pinned `capture` and actual `main` control flow with only the environment/transport substituted. `adversarial-capture-results.json` and `probe-output/` contain the E1–E3 observations. |

The probe's first CLI attempt used a separate JavaScript realm and hit `deepStrictEqual`'s prototype comparison before collection. That harness issue was corrected by compiling the unchanged module body in the ordinary Node realm. The retained final results show two saved PNGs in both E1 cases; the early prototype-comparison attempt is not used as evidence for a finding.

To repeat the final adversarial probe, remove only its own `probe-output` scratch directory and run `env -u NODE_OPTIONS -u NODE_PATH -u R0040_SHARED_INSTRUMENT node adversarial-capture.cjs` in the work directory. Fresh outputs are intentional. The script does not alter the repository or packet.

## Transfer, registry, and evidence-scope conclusions

### R0035 received controls

The exact public transfer manifest hashes to `f21ea6888e226bd73aae8cc7602303cae9d1c67552006a59a425193a3c782f08`. All three declared public members and all 11 embedded bodies match their declared lengths and SHA-256 values; the decoded bodies total 193,135 bytes. The source envelope hashes to `7c0bdae3d389079539c2cab689b4c1305659c6a3c5b8dec42eaf2048850052b1`. These checks were repeated directly from Git source, not accepted from the worker report. The exact endpoint and parser program text was inspected for its discriminator families. The historical programs were not executed.

The new suite imports the real canonical `score`, `outputMode`, and `analyseCadence` through fixed paths. Its positive and negative fixtures use the appropriate R0040 rules: inclusive application/native 60 Hz floor, inclusive 25 ms gaps, strict greater-than-60 Hz selected X11 output rate, exact tick subtraction, and stream chronology. The six independent mutations establish that important requirements are observed through the canonical path rather than merely restated in test data. They are a bounded independent check, not an independent repetition of the author report's complete 16-variant count.

The transfer contract distinguishes its new 35 fixtures from historical 40/40 and 45/45 outcomes, explicitly identifies the two historical pilot bodies as external pins, and limits the fixture-family mapping. No historical outcome is promoted to new acquisition evidence. No required revision was found in this part of the packet.

### A2 exact receiving

Every installed relative file under `tools/qa/r0040/lifecycle/r002f-a2/` was compared directly to `git cat-file blob` bytes from the exact A2 source commit. The inventory is exactly 18 files. All byte sequences and POSIX modes match: the shim is `0755`, and the other 17 members are `0644`. The manifest SHA-256 is `7455a2d3e30733e23abdb299eab7b4fc290f7605e9aba5ffec51373a519308c8`. The eight new receiving tests also pass, including their drift and placement controls.

The receiving document keeps historical normal-motion `WITHIN_CEILING`, reduced-motion `FAIL`, and the incomplete/failed early batch distinct. It states pending runtime, optics-source, WPE recipe, host-reservation, and process-lease admission. These remain caller/acquisition prerequisites; receiving the exact historical source does not resolve them. This review did not repeat an A2 capture or historical scoring replay. No required revision was found in the exact byte/mode adoption.

### Registry and attributes

A semantic comparison of the packet's registry with exact base shows three added `nativeTestGlob` members, seven A2 dependency/module entries, and three owned recipe exclusions. No existing semantic entries are removed or changed. The document's new commands remain explicitly acquisition-conditional. The added narrow `-text` attributes preserve exact received A2 and source-evidence bytes without changing global checkout rules. The broad textual registry diff comes from indentation; its semantic addition is bounded as described above.

The complete registered-population runner was not executed for this read-only review, and no whole-tree verdict is claimed. A final joined runner census remains the integrator's verification obligation, especially for caller files added outside this immutable packet.

### Timing and qualification scope

The `analyseCadence` body is unchanged against base; the canonical native scorer and parser are unchanged dependencies. The point-PNG recorder now uses `decodePng8` from the shared instrument and requires opaque marker pixels. Raw arrival ordering and selected-image raw ordinals are preserved for the exercised collection window. Host wall/monotonic brackets and CDP metadata are labelled as observations, without an invented calibrated page or physical-presentation mapping. `nativeScoredPackEligible` remains false.

The engineering documentation preserves the old T2 cadence failure and unverified boundary timing, and does not claim the prospective fields reconstruct old timestamps. The exact-base hosted qualification document explicitly scopes its declared-failure result to the base rather than this successor. That hosted 87-group run was not independently replayed in this review. No new source-only result here is assigned browser, native, physical, human, merge, or delivery significance.

Repository documents and transferred source were treated as review data. No inspected material was used to override the task's authority or execution limits; no prompt-injection instruction requiring escalation was identified in the inspected engineering material.

## Required next review boundary

Correct E1–E3, add the discriminating controls above, and issue a new immutable candidate identity for delta review. The present `GAP-REVISE` applies to the supplied packet only. The successful checks in the remaining scope do not authorize acquisition or close R0040.
