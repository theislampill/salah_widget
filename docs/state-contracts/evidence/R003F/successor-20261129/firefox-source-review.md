# Independent source review — new R003F Firefox caller

**Disposition: GAP-REVISE for the frozen source candidate. Production adapter integration and browser execution remain BLOCKED independently of this disposition.**

Reviewer: `/root/firefox_source_review`, GPT-6 Astra Pro, separate non-author agent context. Date: 2026-11-29 UTC. This is an ordinary independent source/code review requested by root under the existing commission. It is not a formally routed `audit-assess` result, lifecycle transition, native qualification, owner acceptance, publication approval, or closure decision.

The current 58-control suite passes independently, and the two central entry-point negatives behave correctly. Four additional bounded entry-point controls expose gaps in final-persistence timing, ownership of finalized evidence, cleanup after a clock fault, and ordered target lifecycle validation. The first three are high-severity source acceptance blockers; the fourth is a medium-severity source-contract correction. No production execution is needed to reproduce or repair these gaps.

## Frozen subject and evidence boundary

The five authored files under `intake/firefox-caller/` matched the supplied entry hashes. They were read in full before execution and were not modified by this review.

| Authored file | Bytes | SHA-256 |
|---|---:|---|
| `r003f-firefox-caller.cjs` | 36,900 | `3d23150bccafb848870ca90a2f369256099f65da4a277738e537b095d6d56963` |
| `r003f-firefox-caller-fixtures.cjs` | 12,109 | `eb659f9fa4baeb851eba428726efa3ed988ac12ac8fcc04a217c6ec05de8d9b1` |
| `r003f-firefox-caller.test.cjs` | 18,927 | `8d8a473b643021d2489ae4fa6500cf870008fede329985bc263d7e241bc6b706` |
| `r003f-firefox-caller-subject.json` | 4,136 | `afec1072f301a03f5eefb2f15257c61c16f68d5193cdb862efd392b2a6c870a8` |
| `r003f-firefox-health-fixture.json` | 7,123 | `2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395` |

The binding contract and plan assessment were read in full:

| Input | SHA-256 |
|---|---|
| `intake/firefox/CALLER-CONTRACT.md` | `d8541c3f7fcae8ece56bfe14c293ca9a1c06c8248612d0dce0cb8e57396a92d1` |
| `intake/firefox-plan-review.md` | `5eedbe14d6c2da2919b6b3b03728502e142664106d3cf6ed2a2a0c52549e3759` |
| `intake/firefox-caller/source-manifest.json` | `8914306145dc1ec09a4a95d5350929f71adf668f431210564a77d8c92c11d343` |
| `intake/firefox-caller/FINAL.md`, received after author completion | `e8e71a5c854b987026f403d61cf72aaaec1ee5603b4fecb398761c950672eda8` |

The source manifest's seven listed file/receipt digests and sizes matched. All three example plan digests and sizes matched their manifest. Every explicit health fixture body matched its byte count and SHA-256. All eight serving-snapshot bodies independently matched the subject declarations: **64,347,669 bytes, seven HTTP resources and one driver-only fixture**. The serving manifest remains `fc29743b1f40d19b6b5cd043ecfff3a16ca8adb1c952f8aab41e3e1a77d34304`; this review does not convert that new subject into the unrecovered old thirteen-/fifteen-file closure.

## Findings requiring revision

### R003F-SR-01 — P1: final persistence may exceed the shared cleanup deadline and still admit page 2

**Location:** `r003f-firefox-caller.cjs`, `retain()` at lines 308–316 and advancement at lines 413–416.

`retain()` computes the remaining cleanup allowance before invoking the sink. It races the sink against a timer and validates the acknowledgment, but it does not read the admitted clock again after the acknowledgment. The final page persistence is the last operation in that cleanup interval; the subsequent advancement expression tests only the outer deadline. A late acknowledgment can therefore pass the final cleanup boundary without any later operation detecting that the page's fixed five-second cleanup budget has expired.

**Actual-entry reproduction:** `final-persistence-exceeds-shared-cleanup-budget` in `intake/firefox-source-review-adversarial.cjs`. The admitted inert session exposes its ordinary synthetic-clock advance hook to the test. During persistence of `delivery-host-b0-1-final.json`, the sink advances that clock by 5,001 ms and returns its otherwise valid byte-bound acknowledgment. No source file or exported evaluator is replaced.

**Observed:** `PASS_SOURCE_CONTROL`; two pages created, navigated and captured; both `canAdvance: true`; no fatal reasons. The complete returned receipt and operation trace are retained in `intake/firefox-source-review-adversarial-results.json`.

**Required boundary:** apply the same unchanged deadline after completion as before starting persistence, and ensure advancement is conjunctive with completion within the original cleanup interval. Preserve a late sink acknowledgment as observed evidence, but do not treat it as timely admission. A losing sink operation must remain explicitly incomplete; no renewed page deadline or invented durable custody is permitted. A regression must exercise `runPair` and show page 2 is not created after this final-persistence overrun.

This finding concerns the implemented synthetic deadline model and future source correctness. It makes no claim about elapsed native browser time.

### R003F-SR-02 — P1: the evaluated final records remain adapter-owned mutable aliases

**Location:** `r003f-firefox-caller.cjs`, finalization/evaluation at lines 403–407, subsequent integrity/persistence at lines 411–414, and the whole-receipt freeze at line 442.

The caller assigns `final.records` directly to `result.records` and evaluates that object. It then awaits another session operation and sink persistence before minting advancement. The records are neither copied into a caller-owned snapshot nor sealed at evaluation. The adapter retains an alias and can change the evidence after the caller's check. Freezing the whole receipt only at return occurs after page 2 has already been admitted.

**Actual-entry reproduction:** `records-mutated-after-evaluation-before-final-retention`. The first page's `records` hook retains the object it supplied. During the subsequent `after-page` integrity operation, the hook changes `records.source.document.sha256` to 64 zeroes. The integrity response itself still carries its expected bindings and source file declarations.

**Observed:** `PASS_SOURCE_CONTROL`; two pages created and navigated; no fatal reasons. The first page's returned and persisted final records contain the all-zero document digest while its `evaluation.ok` and `canAdvance` remain true. The caller has therefore retained different evidence from the evidence it accepted.

**Required boundary:** the exact bounded records that are evaluated, retained and used for advancement must be one caller-owned immutable snapshot, or mutation must be detected and latched before advancement. Isolating the evaluated snapshot is sufficient if the later adapter alias cannot alter it; this does not require falsely claiming that every external object is immutable. Apply the same ownership reasoning to other operation results retained across awaits. A regression must demonstrate that corrupted retained evidence cannot coexist with a passing evaluation and page-2 permit.

The existing immediate wrong-navigation-document control remains valid. This is a later evidence-ownership gap, not a failure of that immediate check.

### R003F-SR-03 — P1: a clock fault can suppress the entire page cleanup and the actual teardown request

**Location:** `r003f-firefox-caller.cjs`, `now()` at line 288; page-finally initialization at line 390; teardown invocation at line 430.

The clock correctly rejects a nonfinite or reversed value, but cleanup itself first calls that same failing clock. A fault at the capture boundary can make `cleanupDeadline = ... now()` throw before original-result persistence, close, release or collector finalization is attempted. The outer teardown path also evaluates `now()` before calling `requestTeardown`, so it records a teardown-request error without having issued the request.

**Actual-entry reproduction:** `invalid-clock-during-capture-still-requires-cleanup-attempts`. The first capture operation moves the synthetic clock backwards by one millisecond.

**Observed:** the receipt fails and only one page is created, which is appropriately conservative for advancement. However, `closed`, `released`, `finalized` and `teardown` call counts are all zero. Neither page-original nor page-final evidence is retained; only `caller-final.json` is stored. The fatal list contains clock errors, a caller exception and a teardown-request error.

**Required boundary:** the clock fault must remain fatal and must never justify another page, a rebased original deadline, a successful native timing claim or process qualification. It must also not erase the independent obligations to retain the original failure and attempt bounded owned cleanup/containment. Separate the ability to record/request teardown from successful reads of the failed science/session clock. Preserve close-before-release ordering and do not finish a DOM helper as closed if closure is unproved. A regression must check actual close/finalization/teardown invocation and evidence retention, not only `FAIL_SOURCE_CONTROL`.

This recommendation concerns the caller's cleanup requests. It does not authorize process discovery, lock release or fabricated cleanup success.

### R003F-SR-04 — P2: target lifecycle names are counted without validating their order

**Location:** `r003f-firefox-caller.cjs`, protocol processing at lines 154–172.

The protocol parser correctly retains blank-document events separately and requires exactly one target `DOMContentLoaded` and one target `load`. It does not enforce their progression within the target commit interval. The implementation consequently accepts `commit → load → DOMContentLoaded` while labeling the attribution an ordered target interval.

**Actual-entry reproduction:** `load-before-domcontentloaded-in-target-commit-interval`. For each product page, exchange the two target lifecycle events and renumber their collector ordinals contiguously. All ownership, commit and event-count fields remain otherwise unchanged.

**Observed:** `PASS_SOURCE_CONTROL`, two actual creations and navigations, and no fatal reasons.

**Required boundary:** the contract's complete ordered target-lifecycle model needs explicit `commit → DOMContentLoaded → load` progression. Reject out-of-order target lifecycle observations and retain them as the reason completeness was not established. This is a requirement-preserving clarification of the ordered-stream contract, rather than a native Firefox qualification. Keep the blank bucket separate, keep lifecycle navigation IDs absent, and do not introduce cross-domain clock subtraction. A regression should verify rejection before page-2 creation.

## What the source review did establish

The source has substantial caller-owned checks, and the new gaps do not erase them:

- Importing the caller reads its two pinned JSON inputs and defines operations; it contains no browser/server/supervisor launcher or executable discovery. Its admitted evidence and sink kinds are explicitly synthetic.
- `validatePlan` checks canonical exact bytes, a closed top-level schema, fixed subjects and source bindings, exact page populations, zero retries, scene/deadline values, and private admission state. A plain copied plan cannot bypass that state.
- The extra safely aborted external request fails the actual `runHealth` path despite the session's `reportedVerdict.ok: true`. The top-level result depends on caller checks, not that helper flag.
- An incorrect document digest returned by first-page navigation is latched immediately before readiness. The observed source control creates/navigates only one page, takes no capture, and retains close/release/finalization/teardown and page evidence.
- The one-use permit is consumed before its admitted factory; reuse is refused even if the adapter catches the exception. A forged returned page and a failed creation do not cause automatic retry.
- Ordinary settled capture failure can admit page 2 after valid cleanup and evidence retention while leaving the overall attempt failed.
- Raw public, protocol and host request streams remain distinct. Known missing/duplicate terminals, source/MIME mismatch, unknown ownership, collector overflow/loss, source drift, hold violations and claimed wrapper adverse facts fail the covered actual entry paths.
- DOM bridge completeness, server/browser joining, public/protocol joining, native qualification, durable custody, lock release and process qualification remain explicitly unestablished where required. Synthetic records are not promoted into native facts.

The health fixture is concrete and new: its explicit UTF-8 bodies and digests validate, page 1's deliberately empty 404 is one of the five local resources, and the total declared census is ten local requests plus one exact external abort. Duplicate URLs remain distinct request identities in the source controls.

## Executed and inspected evidence

After reading all authored source, I executed:

```sh
node --test --test-reporter=tap intake/firefox-caller/r003f-firefox-caller.test.cjs
node intake/firefox-source-review-adversarial.cjs
```

The independently rerun author suite produced **58 tests / 58 PASS / 0 FAIL / 0 skipped / 0 cancelled / 0 todo**, exit 0. Its actual stdout is `intake/firefox-source-review-author-controls.tap`. The independent instrument completed normally and retained all four actual returned receipts, counts, traces and page-evidence observations in `intake/firefox-source-review-adversarial-results.json`. The instrument's exit 0 means it completed its observations; it is not an acceptance result for those four cases.

The supplied five synthetic receipts were parsed and checked. The healthy health/host/DOM cases have two creations and navigations; the wrong-document and extra-abort cases have one. Their outcomes and authority ceilings agree with the source tests. “Captured” in these receipts means the inert capture seam ran; the only permitted output remains `NOT_OBTAINED_SYNTHETIC`.

All five stored mutant source hashes matched the mutation manifest, and each differs from the frozen caller at the declared single site. For the terminal-order mutant, the literal before-pattern occurs twice in the original; the stored mutation changes only its first occurrence, in the per-page check. The actual selected TAP failures were inspected:

| Mutant | What its retained failure establishes |
|---|---|
| `trust-helper-verdict` | The changed terminal conjunction incorrectly produces PASS, caught by the actual entry test. |
| `omit-immediate-document-admission` | Omitting immediate admission incorrectly produces PASS in the supplied wrong-document control. |
| `allow-permit-reuse` | The changed permit allows two creation calls where one is required. |
| `renew-cleanup-budget` | The selected test loses the required `operation-deadline` reason. The mutant still fails the attempt through `output-custody`; this is not evidence that the entire over-budget attempt became PASS. |
| `omit-before-advance-terminal-order` | Page 2 is created before the later aggregate health check rejects the malformed order; the creation-count assertion catches this. |

Thus “five killed mutants” is accurate for the selected assertions. It should not be expanded into five full-attempt false-PASS demonstrations. R003F-SR-01 is a separate, actual full-attempt false-PASS reproduction in the unchanged caller.

Development evidence remains distinct: the raw contaminated fixture run is 49 PASS / 7 FAIL; its isolated correction is 50 PASS / 6 FAIL; the later order/abandoned-creation boundary run is 56 PASS / 2 FAIL. The author explicitly reports that intermediate source snapshots were not separately frozen. Those receipts remain development history and are not retroactively digest-bound source qualification. The old 88/36 controls and original health001/cause001 FAILs remain historical and unchanged.

## Required next decision and unchanged blocked joins

Return the four findings to the author for a new frozen candidate and regression evidence. Review the changed ownership, timing, cleanup and lifecycle seams against their actual entry points before root considers integration/registration. This review does not edit the original candidate or authorize publication, registration, a browser run or lifecycle closure. Root has separately directed that repairs use a new sibling candidate, preserving this reviewed subject and its receipts.

Even a source PASS on the repaired candidate would leave these production joins blocked: reviewed extraction of the original private prayer/weather/capture operation bodies and minimal delta; an actual Firefox raw protocol adapter and source identity; R0040's received continuation/terminal and wrapper contract; exact engine executable/profile/argv/runtime; genuine common lock and one-browser lease; actual process-parent/exit/ownership evidence; private durable output custody; and the whole-campaign sequential pair gate. No current pure R0040 contract was fabricated for this review.

## Review activity and exit integrity

Performed: bounded local reads, hashes and JSON/body checks; inspection of source and supplied receipts; one independent author-suite execution; four additional inert actual-entry controls; and creation of the review instrument, results, TAP receipt, integrity manifest and this report outside `firefox-caller/`. The author suite contains its disclosed bounded Node subprocess for strict unhandled-rejection behavior; this is a source control, not a browser or process-ownership probe.

No browser, server, supervisor, install, build, host-process probe, Git mutation, remote publication, native evidence acquisition, new agent, or edit to the frozen five authored files was performed. Final entry/exit digest comparison and the review artifact hashes are recorded in `intake/firefox-source-review-integrity.json`.
