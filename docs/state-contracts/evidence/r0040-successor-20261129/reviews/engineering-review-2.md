# R0040 successor engineering delta review 2

**Report state: FINAL**  
**Disposition: GAP-REVISE**

The original provider-read/context-close loss and late-frame loss are corrected. The original null-row witness is also corrected, but the same malformed-observation retention path remains incomplete at final JSON serialization. One P2 revision is required. This is an instrument review, with no acquisition or acceptance authority.

## Attestation and identities

| Field | Attestation |
|---|---|
| Reviewer | `/root/review_engineering`, host-designated GPT-6 Astra Pro; no separate runtime identity attestation |
| Context reuse | Yes: this is the explicitly requested delta continuation of my own engineering review 1. No implementation-author context was reused. |
| Other reviewer visibility | No other review report or reasoning was consulted. Findings were communicated to the coordinating parent. |
| Base SHA | `70c77f69191153cd6da2d63280936c67e8a1c3f6` |
| Prior immutable packet SHA-256 | `e558fb97a4537c3212879e68900627632d40f5d753e7d175a3b55d76a1065405` |
| Revised `tools/qa/r0040/capture.cjs` SHA-256 | `64acb655a9cf178acb6cb48937f2f10a482b22ac61b5db3124a0d299f8e60dfd` |
| Revised `tests/r0040-capture-timing.test.cjs` SHA-256 | `e1e3886a93f5399530d343be3ef6611cd487d2dae13ac5f682764597ae9c018c` |
| Scope | Corrections to E1–E3 from review 1 and closely related terminal cleanup/receipt handling. Dry/night context-close control flow was inspected. |
| Execution boundary | Read-only repository inspection and offline synthetic tests in a separate pinned copy. No browser, server, native acquisition, product build, commit, push, external comment, or broad qualification retest. |

Both supplied file hashes and the base revision were verified before testing. The review copy is `/workspace/scratch/03904059ffe0/receiving/engineering-review-2-work/`; `setup.json` identifies its two delta files and the previously verified base dependencies. Unrelated registered-population failures and their hydration/network investigation were excluded.

## Disposition of prior findings

| Prior finding | Delta result | Independent evidence |
|---|---|---|
| E1, P1: downstream errors replace a completed capture receipt | Corrected for the reviewed capture and expiry paths | Actual `main` with synthetic transport retains `rawFrames`, host clock, timing schema, product identity and PNGs after either provider-read failure or context-close failure; exit code 2 remains. |
| E2, P2: null rows escape page-state validation and destroy the structured result | Original null-row witness corrected; final serialization boundary still requires revision below | `frames: [null]` now returns a failed, ineligible diagnostic result with two raw records and the rejected original observation. A rejected BigInt-containing row instead prevents the final receipt from being serialized. |
| E3, P2: queued frame delivered during detach has no listener | Corrected for the reviewed conditional transport witness | All three emitted originals are retained and three acknowledgements are attempted when the third event is delivered during detach. |

The late-frame probe now records `CDP acknowledgements unresolved at collection close` even though the returned pending count has reached zero by the later return point. In the synthetic transport, the acknowledgement's promise-finally decrement runs after the close check. This is conservative failure classification, not silent frame loss or a clean result with an unacknowledged event, and is not a separate blocking finding here. The original deliberately delayed/rejected acknowledgement probe also remains fail-closed.

## Remaining finding

### E2-R1 — P2 — Retaining a non-JSON rejected observation prevents every structured receipt field from being saved

**Class:** instrument malformed-state admission and negative-evidence retention; no product, native, physical, or human claim.

**Evidence:** In the revised `capture.cjs`, line 292 stores the entire rejected observation directly in `rejectedPageClockObservation`. Lines 297–298 return that value in the record. The final receipt writer at line 540 serializes the complete receipt without a safe representation or fallback for values JSON cannot encode.

The targeted probe supplies an otherwise normal page-clock object whose first row has `t: 1n`. The row is correctly rejected by `Number.isFinite(row.t)`. Two original PNGs are preserved on disk. However, the rejected observation retains that BigInt, so the actual `main` function rejects at `JSON.stringify` with `TypeError: Do not know how to serialize a BigInt`. **No `receipt.json` is written.** Consequently, the raw-file inventory, host observations and collection failure are all lost from the structured output. The probe uses only a synthetic page-evaluation return; it makes no claim that a real acquisition produced this value.

This is a continuation of E2's same failure-retention obligation, not a request to accept malformed values as clock evidence. A null row is now safely rejected, but an invalid value that cannot be encoded is still allowed to break the evidence sink.

**Rule:** Review 1 required malformed page-state failures to return a serializable, ineligible record retaining the original media and its timing observations, with safely serializable rejected-state evidence. The prospective capture contract promises recorded page-state failure evidence. The new null-row test examines the returned record but does not falsify serialization failure of rejected state at the actual final writer.

**Minimal correction:** Give rejected observations an explicit JSON-safe diagnostic representation, or validate their serializability and retain a safe description of any unrepresentable component. Do not allow unsupported/cyclic contents of a rejected observation to suppress the otherwise valid acquisition receipt. Preserve failure classification and do not coerce an invalid clock value into an admitted numeric sample. Keep final receipt handling robust if otherwise admissible objects contain unsupported extra properties.

**Substantive falsification test:** Run the actual CLI control flow with two acquired synthetic PNGs and a rejected row containing `t: 1n`. Require nonzero outcome and an on-disk, parseable receipt retaining both raw originals, hashes, host/CDP observations, timing schema, and an explicit malformed-observation/serialization description. A circular rejected value is another useful witness of the same boundary. Neither a thrown exception alone nor a passing direct `capture` call proves that the final evidence was saved.

## Related cleanup inspection

The capture and expiry branches now use `closeContext` only after their records have been installed. Its errors append to `terminalErrors`; the outer catch also appends rather than replacing those records. Browser-close, isolation-summary and isolation-finish failures are separately recorded. The summary-failure fallback uses `{summaryFailed: true}` rather than inventing a successful isolation count. `env.finish()` is awaited, so a rejected asynchronous finish can reach the same retained-error path.

The dry branch at lines 465–493 and night branch at lines 495–502 still directly await context close in each `finally`. A close rejection exits the loop and reaches the common error handler; it is not suppressed to continue opening further contexts. Their rows are still assigned to `receipt` only after their respective loops. Partial dry/night rows can therefore remain unavailable after an intermediate failure, as in the prior implementation. This behavior was not changed by the delta and is not represented here as repaired or newly qualified. No new dry/night execution was performed.

## Bounded verification

The following was independently executed against the verified revised copy:

```sh
env -u NODE_OPTIONS -u NODE_PATH -u R0040_SHARED_INSTRUMENT \
  node --test --test-reporter=tap tests/r0040-capture-timing.test.cjs
```

The retained `capture-timing.tap` reports **19 tests, 19 pass, 0 fail, 0 cancelled, 0 skipped, 0 TODO**. These are offline source/transport outcomes. The parent's stated seven-test RED result against packet 1 was not independently rerun in this delta review and is not claimed as a new reviewer result.

My independent probe is `adversarial-capture.cjs` in the review work directory. `adversarial-capture-results.json` and `probe-output/` contain:

- Structured failure retention for the original null-row witness.
- Three retained originals for the detach-time late-frame witness.
- Continued fail-closed handling of deliberately delayed/rejected acknowledgements.
- Final receipt retention after provider-read and context-close errors.
- The remaining `capture-rejected-bigint-row` witness: two PNGs, serialization rejection, and absent receipt.
- Continued rejection of an alpha-254 marker pixel away from the sampled bit center.

To repeat the probe, remove only its own `probe-output` scratch directory, then run `env -u NODE_OPTIONS -u NODE_PATH -u R0040_SHARED_INSTRUMENT node adversarial-capture.cjs` from the work directory. The repository and earlier review evidence remain untouched.

## Next review boundary

Correct only the remaining serialization/retention gap and bind the revised source and discriminating test by new hashes for delta review. E1 and E3 need not be reopened beyond confirming that the correction does not regress their retained evidence. The disposition applies only to the two reviewed revised files and does not determine the wider source qualification or R0040 completion state.
