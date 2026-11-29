# Independent source re-review — R003F Firefox caller revision

**Disposition: PASS for the exact revised source-only caller packet and the four scoped repairs. Production adapter integration and browser execution remain BLOCKED pending their separate receiving and joins.**

Reviewer: `/root/firefox_source_review`, GPT-6 Astra Pro, separate non-author agent context. Date: 2026-11-29 UTC. This is an ordinary source/code re-review under root's existing commission. It is not an `audit-assess` route, audit lifecycle decision, native qualification, owner acceptance, publication approval or closure authority.

The revised caller corrects R003F-SR-01 through R003F-SR-04 against the binding source contract. I inspected the implementation changes, independently reran the four original experiment bodies using a separately named companion, executed nine additional actual-entry assertion cases, and obtained a fresh 70/70 source-suite result. No remaining source acceptance gap was identified within this bounded re-review.

The predecessor retains its original **GAP-REVISE** disposition. Neither its source nor the original independent report, witness, results or integrity manifest was changed. A PASS for this new digest does not rescore that old subject.

## Exact subject and bindings

Only the following new sibling source/test/input packet is covered:

| File under `intake/firefox-caller-revision/` | Bytes | SHA-256 |
|---|---:|---|
| `r003f-firefox-caller.cjs` | 44,064 | `f488d6efaf36dcbe20baf4cd5325693d14d90c3c4291171addf0572250fc81f4` |
| `r003f-firefox-caller.test.cjs` | 25,302 | `4ebe82c52160e2c44dab52dca23f78cb6933112f26512d8137425846b7909787` |
| `r003f-firefox-caller-fixtures.cjs` | 12,109 | `eb659f9fa4baeb851eba428726efa3ed988ac12ac8fcc04a217c6ec05de8d9b1` |
| `r003f-firefox-caller-subject.json` | 4,136 | `afec1072f301a03f5eefb2f15257c61c16f68d5193cdb862efd392b2a6c870a8` |
| `r003f-firefox-health-fixture.json` | 7,123 | `2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395` |

All five entry hashes matched root's freeze. The fixture and two JSON files remain byte-identical to the earlier candidate. The original test file is the exact byte prefix of the revised test file; twelve new test declarations follow it.

| Binding or reviewed receipt | SHA-256 |
|---|---|
| Source contract, `intake/firefox/CALLER-CONTRACT.md` | `d8541c3f7fcae8ece56bfe14c293ca9a1c06c8248612d0dce0cb8e57396a92d1` |
| Source-plan review, `intake/firefox-plan-review.md` | `5eedbe14d6c2da2919b6b3b03728502e142664106d3cf6ed2a2a0c52549e3759` |
| Original independent review, `intake/firefox-source-review.md` | `f1da8cc7aa1362bc8fb4fed88a4a7dc1038200a974d7190da15ae7c548d84f9d` |
| Revised `source-manifest.json` | `1e05d0ed8360597ec2c4f6f395cc74b192c92f5d0201ea07b32718a72c3ad589` |
| Revised author `FINAL.md` | `821075dac01dee19e60179e310132833f5bd0ea3255de8a22c99bd147247edf1` |
| Revised mutation manifest | `75e610721fd40d38bafb196d23d379ea0be603cb3792c2b1aacb34cfbd4d39c8` |

The frozen serving subject remains exactly eight files totaling 64,347,669 bytes, with seven HTTP resources and one driver fixture. Its manifest identity remains `fc29743b1f40d19b6b5cd043ecfff3a16ca8adb1c952f8aab41e3e1a77d34304`. This re-review relies on the unchanged subject/input bytes and the prior independent body verification; it did not reacquire or reconstruct the historical private closure.

## Finding-level assessment

### R003F-SR-01 — revised source now enforces completion within the original persistence window

**Inspected seam:** revised caller lines 352–418 and 495–523.

The caller now distinguishes an observed byte-bound sink acknowledgment from an acknowledgment that completed within the unchanged source cleanup deadline. `retain()` captures the expected payload identity before calling the sink, sends a separate buffer, checks the acknowledgment, then checks the remaining containment allowance and the source deadline again. It records `acknowledged` and `timely` separately. Page advancement requires both original and final persistence to have been acknowledged and timely, together with the existing cleanup, record and fatal-state conjunction.

The original 5,001 ms final-persistence experiment now returns `FAIL_SOURCE_CONTROL`, creates and navigates only page 1, preserves its original and final JSON, and records `operation-deadline`. `finalPersisted` stays true because the acknowledgment was actually received; `finalPersistenceTimely` and `canAdvance` are false. This is the correct evidence distinction.

Two further actual-entry cases exercised the same principle at adjacent boundaries. An overrun during original-page persistence retained the acknowledgment and still attempted close, release, finalization and teardown, but admitted no second page. An overrun during `caller-final.json` retention left its acknowledgment visible while changing the returned caller result to FAIL with `finalReceiptTimely: false`.

**Bounded assessment: PASS.** The repair does not renew the source cleanup deadline or convert acknowledged memory storage into durable custody.

### R003F-SR-02 — revised source owns the exact evaluated and retained evidence

**Inspected seam:** `ownedSnapshot()` at lines 21–61; operation receiving at lines 393–397; retention at lines 401–418; finalization at lines 509–520.

Structured operation results are now copied into bounded plain-data snapshots before the caller keeps or evaluates them. The copy uses property descriptors, refuses accessors, hidden properties, symbols, proxies, non-JSON values and cyclic/oversized structures, and freezes only the newly allocated caller-owned objects. Navigation, integrity, observer, close/release, teardown and sink-acknowledgment data use this boundary. The page handle remains an operation handle and is not mislabeled as a data snapshot.

The encoded-size, array, key, node and depth limits are finite. This mechanism is a data-receiving boundary; it is not represented as a sandbox for arbitrary adapter methods, hostile synchronous JavaScript or a compromised runtime. That narrower claim is appropriate.

The original after-evaluation alias-mutation experiment now correctly remains `PASS_SOURCE_CONTROL`: the adapter mutates its own separate object to the all-zero document hash, while the caller's evaluated, persisted and returned first-page record retains the original `88411488…` hash. The receipt does not contain corrupt evidence alongside a passing evaluation. A forced failure is not required when an unowned external alias changes after the accepted snapshot has been isolated.

Additional independent cases mutated the original records at the next page's pre-page integrity seam and mutated the adapter's teardown reply during final sink persistence. In both cases, the caller's owned evidence remained unchanged, the adapter objects remained unfrozen, and the correct stable-snapshot source result was preserved. The new authored tests also exercise navigation aliases, sink-buffer mutation, accessors, proxies, cycles and oversized evidence; those tests passed in the fresh suite.

**Bounded assessment: PASS.** The evidence that is evaluated, retained and used for advancement now has the required ownership relationship. This does not claim that a real browser stream cannot later produce new events; real finalization/currentness belongs to the still-unreceived production adapter.

### R003F-SR-03 — a failed source clock stays fatal while independent bounded cleanup remains possible

**Inspected seam:** source-clock latch at lines 338–350; separate containment windows at lines 352–399; page finally at lines 490–523; outer teardown at lines 531–543.

The source clock now has a permanent invalidity latch. The caller does not consult it again to recover timing authority after a reversal, nonfinite value or thrown clock error. Cleanup and retention also have a separate finite window from Node's monotonic performance clock. Each clock's remaining duration is calculated within its own domain; the source clock is not replaced or rebased for navigation, readiness, capture or advancement.

The separate window permits only bounded evidence retention and owned cleanup/teardown requests. Once source timing is lost or expired, the receipt retains that loss through `sourceClockValid`, `sourceTimingQualified` and containment-only acknowledgment treatment. Fatal state prevents page advancement even when best-effort cleanup later succeeds.

The original reversed-capture-clock experiment now fails with one created page and actual inert close, release, finalization and teardown call counts all equal to one. Original and final page evidence are retained; `canAdvance` is false. The fresh tests also verify that nonfinite clock failure preserves close-before-release order, and that failed closure suppresses hold release and DOM finalization as closed.

Independent adverse checks established three further boundaries:

- An invalid initial clock permits no page creation but still issues one teardown request and retains the caller failure.
- A deliberately transient clock fault cannot recover eligibility: after the first invalid read, the adapter's clock method is not read again, cleanup is attempted, and source timing stays unqualified.
- A close operation that never settles after a clock fault is cut off by the finite containment window. The local source experiment completed after approximately 5.012 seconds. It retained the original failure, did not release holds or claim DOM closure, preserved pending-operation/cutoff failures, and still issued the separate teardown request. Final page persistence was not falsely claimed after the exhausted page window; caller-final evidence remained available.

The measured duration above concerns this inert Node source experiment. It is not native Firefox timing, actual page closure, process termination or a production wrapper qualification.

**Bounded assessment: PASS.** Cleanup attempts no longer depend on the broken source clock, and containment cannot restore scientific timing or advancement authority.

### R003F-SR-04 — the target commit interval now validates lifecycle progression

**Inspected seam:** protocol processing around lines 199–218.

The caller now rejects a target load before the target's one DOMContentLoaded event, and rejects target DOMContentLoaded after target load. Existing exact-count checks still reject duplicates. Initial blank-document observations remain in their separate bucket. No per-lifecycle navigation ID, later-URL attribution or cross-domain timing calculation has been introduced.

The original reversed-order experiment now returns FAIL before page 2, retains `document-lifecycle-order`, and preserves the blank-document observations. The healthy target interval still passes.

**Bounded assessment: PASS.** The implementation now enforces the declared ordered target-lifecycle model without expanding its protocol authority.

## Independent execution and retained results

The actual fresh commands were:

```sh
node --test --test-reporter=tap --test-name-pattern='^(?!an adapter that abandons a rejected creation promise)' intake/firefox-caller-revision/r003f-firefox-caller.test.cjs
node --unhandled-rejections=strict intake/firefox-source-rereview-original-witness.cjs
node --unhandled-rejections=strict intake/firefox-source-rereview-adverse.cjs
```

The fresh TAP reports **70 tests / 70 PASS / 0 FAIL / 0 skipped / 0 cancelled / 0 todo**, exit 0. The attempted name filter did not exclude the inherited abandoned-creation test; its disclosed bounded strict-rejection Node subprocess ran as part of the suite. This is recorded as actual activity, not presented as an excluded test. No browser, server, supervisor or process-ownership probe ran.

`firefox-source-rereview-original-witness.cjs` is a fresh companion of the original independent instrument with only its two imports and output filename changed. Its four experiment bodies are unchanged. The original experiment outputs were not overwritten. The new four-case results were inspected directly; exit 0 only means the observations completed.

`firefox-source-rereview-adverse.cjs` contains nine additional assertion cases and runs no child process. It completed with all nine assertion cases passing under strict unhandled-rejection handling. It checks the source/native authority ceiling on every returned receipt.

| Additional independent case | Observed behavior |
|---|---|
| Healthy health census | Two pages, ten local requests and one declared external abort; synthetic PASS |
| Late original persistence | Acknowledgment retained, timing refused, one page, cleanup/teardown attempted |
| Invalid initial clock | Zero pages, one clock read, teardown and caller failure retained |
| Transient source-clock fault | Permanent fatal latch; no recovery reads or page-2 eligibility |
| Alias mutation at next-page seam | Owned first-page evidence and persisted digest remain unchanged |
| Teardown alias mutation at sink await | Owned teardown evidence remains unchanged; adapter object remains separate |
| Late caller-final acknowledgment | Acknowledgment retained but returned status FAIL and timing unqualified |
| Abandoned rejecting creation | Failure contained with zero actual creations and one teardown request |
| Never-settling close after clock fault | Finite cutoff, no release/DOM-closure claim, teardown still requested |

These are nine assertion cases plus four repeated experiment bodies, not thirteen native controls or a replacement count for the existing suite. No unrelated repository-wide gate was rerun.

## Mutation and development evidence assessment

All five revised mutation source digests match the new manifest. Each stored mutant is the declared one-site replacement in the revised caller; all five before-patterns occur exactly once. Their actual TAP failures support the author's precise classifications:

| New mutation | Demonstrated selected assertion |
|---|---|
| Omit post-ack source deadline | Incorrect full-attempt PASS after late final persistence |
| Retain adapter-owned operation alias | Adapter-owned object is frozen/retained instead of separately owned |
| Depend page cleanup on failed source clock | Actual close count becomes zero |
| Depend teardown on failed source clock | Actual teardown-request count becomes zero |
| Omit target lifecycle order | Incorrect full-attempt PASS for reversed target lifecycle |

The revised author report correctly calls these five discriminating controls, with two full-attempt false-PASS demonstrations, one ownership assertion and two missing-operation assertions. It also corrects the older `renew-cleanup-budget` description: that historical mutant failed overall through custody while the selected test detected a missing deadline classification.

The received new development sequence retains the original-source/new-test baseline 58 PASS / 12 FAIL, then 65/5, 66/4, 67/3 and final 70/0. These remain author development receipts with their actual source/checkpoint relationships. They are not promoted into independent qualification. The independently observed fresh result and companion cases above are separate evidence.

## Remaining scope and receiving limits

The revised author receipt preserves synthetic-only construction, `nativeQualified: false`, `GF0Satisfied: false`, `durableCustody: false`, process qualification `NOT_ESTABLISHED` and `lockReleased: false`. The source/scene/request declarations, original page deadlines, zero retries and finite page populations remain unchanged. The healthy source controls do not demonstrate real prayer/weather/capture extraction, raw Firefox protocol behavior, physical/native evidence or actual process cleanup.

The author reports a newly received R0040 canonical contract increment, but that increment is not imported or implemented by this revised packet and is outside this re-review's read boundary. This report makes no claim that the canonical contract is still unpublished. The exact join to its continuation/terminal schema, including deliberate health-404 treatment, remains a separate receiving/integration task. No second process validator or invented canonical mapping was added here.

Production still requires the reviewed original-operation extraction and minimal delta, real Firefox observation adapter and source identity, exact engine/runtime/profile/argv admission, canonical R0040 wrapper/common reservation/one-browser lease integration, real termination/process-parent/ownership evidence, private durable output custody and the campaign's sequential pair gate. The unrecovered historical private caller/manifest membership and original health001/cause001 FAILs remain unchanged. Native, G-F0, human, experiential and owner gates remain open.

Root may use this bounded PASS as independent source-review evidence when deciding the next integration/registration step for these exact bytes. That decision and any combined-tree qualification, publication or lifecycle transition remain root/governor-owned; this report performs none of them.

## Activity and exit integrity

Performed: local source/diff/hash/receipt reads; verification of the unchanged original-test prefix; inspection of five exact mutant diffs and their failures; a fresh local source suite; separately named original-witness reruns; nine additional inert assertion cases; and creation of this re-review's instrument/results/report/manifest artifacts outside both authored source directories.

No authored source mutation, Git or remote mutation, browser/server/supervisor invocation, install, build, host-process probe, new agent, owner-environment use, or native evidence acquisition occurred. The original independent artifacts remain intact. The inherited bounded Node subprocess activity is explicitly recorded above.

Final input hashes, preserved predecessor artifact hashes, and hashes of the new independent evidence are recorded in `intake/firefox-source-rereview-integrity.json`. This PASS is bound to the listed revised source bytes, not to a future edited or relocated implementation that changes them.
