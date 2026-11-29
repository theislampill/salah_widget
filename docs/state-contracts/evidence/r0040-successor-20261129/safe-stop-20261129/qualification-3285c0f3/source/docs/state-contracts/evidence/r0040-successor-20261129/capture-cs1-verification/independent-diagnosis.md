# CS1 — independent current-source diagnosis

**Report state: FINAL**  
**Disposition: GAP-REVISE — reproduced capture-instrument defect**

## Attestation and exact subject

Reviewer: `/root/review_engineering`, GPT-6 Astra Pro. This is continuing non-author review context, not a fresh conversation. Prior roles included the capture E1/E2/E3 correction reviews and separate supervisor, workflow, and root-union reviews. I did not author the capture candidate. This diagnosis independently constructs and executes synthetic probes; it does not reuse the peer's probe implementation or private results. The exact public peer comment was read as expressly commissioned. No other private review or author work was consulted for this diagnosis.

I verified HEAD `ded80791c548ebd19c4e9700a90b656791887192`, then copied 12 source/test/instruction files byte-for-byte, checked each against its exact HEAD Git blob, and verified every frozen file before and after probing. No repository source, test, threshold, registry, controller, or GitHub object was changed. No browser, server, native capture, supervisor, or product was launched. No registered/full suite was run.

| Binding | SHA256 |
| --- | --- |
| `source/tools/qa/r0040/capture.cjs` (31,712 bytes; Git blob `ed0d3e4bf12e3c73f74d50aca5a9381bedc4f115`) | `9594b7b4c58fe6c99349666efbcf7afa4f8fdfce3e28b4b74b27c794af4e866a` |
| `source/tests/r0040-capture-timing.test.cjs` | `ee7266f595a0f9d1af2ad84a1e407f73cbbbd80e8cb846af8234c2c6b61b10ae` |
| `source/tests/r0040-instruments.test.cjs` | `15abd5893a8fe76a0a58dd452774a8d8752911b1e07135eaab0920d122a9ca6a` |
| `source/tests/r0040-png.test.cjs` | `0781648bfdda65b828d4167484a47c99b3bc102108bc897bc3906744885189f5` |
| `source-manifest.json` — all frozen files, bytes, modes, Git blobs and comment binding | `9f396c1baf0ea6a43c92bebdf6272775ca114c418bb1bfc5c2add24defd0ad5f` |

All relative paths in this report are under `/workspace/scratch/03904059ffe0/receiving/capture-cs1`.

## Public report received

I retrieved and read the full [issue #145 comment 7255662802](https://github.com/theislampill/salah_widget/issues/145#issuecomment-7255662802), including its added 3000 ms paragraph. It was created at `2026-11-29T12:14:01Z` and edited at `2026-11-29T12:32:11Z`. Its JSON snapshot is `public-comment.json`, SHA256 `ef6417cd1df7a0b9f57c18e45fc580e3736d448985f6aed4bb9c5a7753d0cee1`. The comment's source hash equals the current frozen source. The comment is evidence to challenge, not authority to publish or alter lifecycle state.

## Finding CS1 — high priority: incomplete row/image association is classified eligible

**Rule.** The diagnostic's own complete-frame cadence contract must not classify missing raw rows or unmatched selected images as complete. The existing `tests/r0040-instruments.test.cjs:32–49` test describes skipped, repeated and misassociated frames as incomplete. A synthetically produced false eligibility is an instrument correctness failure, even with the native qualification ceiling intact.

**Two cooperating source defects:**

1. At `capture.cjs:281–296`, admission uses `observed.frames.every(...)` and `observed.claims.every(...)`. Array iteration skips absent own indices, so a hole is never validated. `JSON.stringify(observed)` succeeds and does not establish density; its JSON representation turns a hole into null. The original sparse observation is adopted as `pageState` with `collectionError: null`.
2. At `capture.cjs:175–196`, `matched` drops an image whose indexed row is absent or has another frame ID. `rows.filter(...)` skips holes, and its frame-ID membership check can also hide a duplicated row ID. Eligibility compares image count to array length but never requires every selected image to match a validated own row. A gap below the unchanged 25 ms bound can therefore pass all remaining conditions.

**Substantive falsification.** The probe invokes the actual frozen exported `capture()` with synthetic CDP events and valid PNG marker bodies `1, 2, 3, 65535`, then separately invokes the actual exported `analyseCadence()` at 3000 ms. Source code is not rewritten or substituted. Synthetic transport functions replace only acquisition/page boundaries; the canonical PNG decoder executes normally.

| Case | Selected images / matched rows | Missing | Actual eligible | Required result | Outcome |
| --- | ---: | --- | --- | --- | --- |
| 30 ms capture, dense rows | 3 / 3 | `[]` | true | true | PASS control |
| 30 ms capture, `delete frames[1]` | 3 / 2 | `[]` | true | false | **RED** |
| 30 ms capture, `frames[1] = null` | 3 / 0 | `[]` | false | false | PASS control |
| 30 ms capture, dense rows with second row's ID changed to 1 | 3 / 2 | `[]` | true | false | **RED** |
| 3000 ms cadence, 360 dense rows at 120 Hz | 360 / 360 | `[]` | true | true | PASS control |
| 3000 ms cadence, `delete rows[180]` | 360 / 359 | `[]` | true | false | **RED** |
| 3000 ms cadence, dense rows with row 181's ID changed to 180 | 360 / 359 | `[]` | true | false | **RED** |
| 3000 ms cadence, dense rows but image 181 removed | 359 / 359 | `[181]` | false | false | PASS control |

Both 3000 ms false-positive cases report `fps: 119.6657381615599`, `maxGapMs: 16.666666666666515`, `coverage: true`, and `duplicate: 0`. The sparse 30 ms case reports 64 fps and `collectionError: null`, reproducing the exact public short-form claim. The dense duplicate-ID case demonstrates why a density-only repair leaves the association defect open; it is not a claim that a genuine browser emits that observation.

**Minimum proposed correction.** Validate each own numeric index, without compacting or filling the input, before accepting the frame and claim arrays. Require the frame identity to agree with its indexed row, or enforce the equivalent complete association invariant at the exported cadence boundary. In all cases, eligibility must require every selected image to match a validated own row and all validated rows to be covered; array lengths and `missing.length` alone are insufficient. Keep malformed originals on the existing hash-bound rejection sidecar path, with a collection failure, and retain every PNG and original selection order. Preserve the 60 fps/minimum-frame requirement, 25 ms bounds, duration/coverage conditions, and native scope ceiling unchanged.

Regression coverage should retain dense positives, sparse and explicit-null negatives, and the dense duplicate-ID case at both the capture admission and exported cadence boundaries. The 3000 ms sparse negative is necessary: the existing short control population and earlier source-review PASS did not exercise this condition. Preserve this original diagnostic run as RED; its explicit no-error checks document current malformed acceptance and are not a requirement that repaired admission continue to return no error.

## Retained execution and custody

Actual probe exit was **2**: **8 cases, 4 PASS controls and 4 failing rejection expectations**. The invocation and exit are recorded in `execution-receipt.json`. No exception terminated the probe. Original stdout and empty stderr remain retained.

| Artifact | SHA256 |
| --- | --- |
| `independent-probe.cjs` | `20c849862c5403fde03018dd90b9f12b8fadfe04b7d21e38401f14e8f33dcbf8` |
| `run-1/result.json` and identical `probe.stdout` | `eb7f892efa081a563c0f5923999311170d77d7062a1d884d08348d3e959eb0e0` |
| `probe.stderr` (empty) | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `execution-receipt.json` | `02f10f61dac6b1e59bd0a1b0ce828319b592027c907a53ac6d99808185c315f5` |
| `evidence-manifest.json` — 68 pre-report files, including every input/output | `7603923bff20c85e5833d61e82215deecbd0579c7924252efcc5a5d96b39a56c` |

Each sparse input and returned receipt is saved using `node:v8.serialize`, deserialized, and compared to its original so the absent own index remains distinguishable from null. JSON files are readable views, not the authoritative representation of array holes. Each direct cadence case retains its exact input and output. All 16 received PNG bodies across four capture cases were verified byte-for-byte and in original order; all four stop-marker bodies remain complete. The explicit-null case also verifies the instrument's own rejected-observation sidecar against the original input. Inputs, logs, source snapshots and results together occupy 473,124 bytes before this manifest/report.

Reproduce against the frozen source using a fresh output directory:

```sh
node /workspace/scratch/03904059ffe0/receiving/capture-cs1/independent-probe.cjs /workspace/scratch/03904059ffe0/receiving/capture-cs1/replay-new
```

## Attribution and limit of conclusion

This is a demonstrated defect in capture admission and diagnostic cadence association on exact current source. It does not establish that genuine Playwright/CDP transport produces a sparse array, or that the product, caller contract, host environment, browser presentation, or native acquisition is defective. The dense malformed control also uses synthetic boundary input. In every actual `capture()` probe result, `nativeScoredPackEligible` remains **false** and `evidenceScope` remains **`point-png-diagnostic`**. Historical or separate gate/process results neither exercise nor override these counterexamples. This report grants no runtime qualification, acceptance, publication, or lifecycle closure authority.
