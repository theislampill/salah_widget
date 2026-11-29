# Moon ownership plan v2 — independent bounded rereview

**Disposition: PASS for the exact implementation plan and bindings below.** V2 resolves F1a, F1b and F2 from the original independent review at the design/specification level. There is no remaining identified plan blocker to the existing authorized four-file source cell. This is not a source implementation PASS, an executed regression result, native qualification or whole-RLGWO acceptance.

## Exact subject and independence

Reviewer: `/root/protocol_revision_review`. I did not author either plan version or the product source. I authored the prior independent findings; this is their bounded non-author resolution review. No formal internal audit-child route or controller authority is claimed. Root remains the sole controller and product writer.

| Artifact | Bytes | SHA-256 | Disposition |
| --- | ---: | --- | --- |
| `moon-ownership-plan-v2.md` | 49,454 | `badc6805f196962bef10832b1535ec23240b53535f0d0f82b3800609c7980741` | This review's exact plan subject |
| `moon-ownership-bindings-v2.json` | 15,942 | `4c0c6d4d309752518c2fad27f45daf6268a8dc9793a3713bb79eb2af5243e407` | This review's exact binding subject |
| Original `moon-ownership-plan.md` | 31,902 | `afad2c96f80a6ab7a947f1567d3a2dcf6fb19ca0a1ac57d4a32231b007e64e76` | Unchanged history |
| Original `moon-ownership-bindings.json` | 9,688 | `e9727893a91bd2abae272bed753c1d01ad7e9b79a8a30206e0509b77d814c3e0` | Unchanged history |
| Original `moon-ownership-plan-review.md` | 18,963 | `caf21cf997ccc7582afa474cd32ec17db17ad12744d2f8028726ed6aae98d123` | Unchanged GAP-REVISE on v1 |

I read the exact plan diff, the revised operative rules and acceptance rows, all changed bindings and the retained admission/authority boundaries. I checked the actual bytes and compared unchanged fields and scenario rows mechanically. The prior review's exact published-source and A2 receiving remains applicable to the same pins; unrelated scopes were not reopened and no native proof was demanded for a source plan.

The four current source/test files match their declared SHA-256, Git blob, byte count and the copies at `99b8d8869bca88bcd4d442dd22334270e3f1bf77`, whose bound source tree is `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2`:

| Unchanged implementation preimage | SHA-256 |
| --- | --- |
| `moon/src/moon-detail.mjs` | `ba6ac7883ead37163cfb5fe8ab5619469b710ae7384b8cdac609b98cc7c9239d` |
| `moon/src/moon-native.mjs` | `7924e69fa47b78180cef343e0d5330d2937b475c0aed36bb995e1a111ccd8845` |
| `moon/tests/r003f-composition.test.cjs` | `094a6adbc1dd1fb2da03955d6c2c2f6552af70b417332574a5e8161285f36df8` |
| `moon/tests/r003f-compose-transport.test.cjs` | `655eeafbe75d95633bf9dacf788d900057ad98ddae07bea20f65a3f099f7238d` |

The protected 185-byte native compose wrapper remains `65dddfd988a4bd0d9e1f4f5ba7e1c9b065212dccffee53f74a7cbb45cc7a703f`; the 3,850-byte capture body remains `6ff362b6ef00b6c7837699619ba580147c249b2ba6fa531d9baad88c4cf6bc7a`. Both were independently rehashed. Their frozen preservation requirement, all four edit-scope rows, filed request, three public API descriptions, original control count, registered command/bounds and authority ceiling are unchanged between the two binding files.

## Finding resolution

### F1a — nested lifecycle work cannot retire an unfinished effect: resolved in the plan

V2 lines 143–159 explicitly distinguish an ordinary lifecycle operation from one entered while an older visible mutation remains on the stack. Epoch/disposal revocation and existing synchronous hide/removal may occur immediately. A nested lifecycle success cannot release the active record, mark it retired, infer terminal removal from a temporary hidden/disconnected state, or erase its incomplete custody.

This supplies the missing disposition in the original visibility counterexample. If A's setter resumes after the nested clear and makes output visible, A remains attributable and incomplete. A later exact owned hide can discharge that custody after the older mutation has actually unwound. The rule requires neither an automatic replay engine nor a blanket atomic-DOM guarantee. Ordinary non-reentrant global clear/dispose retains its normal success path.

O19 directly distinguishes the unfinished visibility setter from an ordinary clear; O20 covers adoption/disposal and throwing lifecycle paths with actual visibility/placement/removal observations. The native cleanup wrappers remain usable through the captured inner record after retirement/disposal. These are adequate planned discriminators for F1a; their actual results remain to be produced.

### F1b — legacy and selected mutations share exclusion: resolved in the plan

V2 lines 123 and 133–141 close both directions of the nesting problem. Selected commits, selected cleanup hides and actual legacy placement, dimensions, pixels and style assignments check and hold the same exclusion. A nested legacy call returns its normal undefined convention without a visible write, ownership/cache claim, metadata publication or broad-clear fallback. A legacy effect also excludes a nested selected/cleanup/legacy mutation until the actual call returns or throws.

A fresh private legacy attempt replaces the reusable-sentinel design. An older expected identity therefore detects L2 installed during a control getter even when L1 and L2 have the same renderer label. The revision also requires private attempt/epoch/material checks before subsequent legacy effects and publication, while preserving ordinary cache and placement behavior.

O21 and O22 cover the symmetric pixel/write counterexamples and subsequent ordinary operation. O23 covers cleanup-hide nesting and throw/unwind. O24 makes a static legacy sentinel fail under a real changed-input L2 publication. Together these address the actual earlier wrong-owner/cache paths, without blocking pure queries or ordinary preparation merely because a mutation is entered.

### F2 — stale metadata cannot overwrite the successor: resolved in the plan

V2 lines 161–171 explicitly prohibit calling the old metadata tail unchanged and fencing only afterward. It gathers the timing result and derived values before any owner-dependent metadata assignments, uses the compose attempt's captured mode, then checks exact active attempt, selected latest-attempt identity where relevant, epoch/material/disposal and absence of an entered effect. Only private local values are assigned after that fence.

Thus B's reentrant publication can invalidate A before A updates the cache, counters or `skyOwner`. A cannot later overwrite B's renderer label while merely returning false at the end. A timing exception also precedes all publication metadata, leaving A's existing incomplete output attributable.

O25 observes B's actual pixels, private ownership/completion, cache, counters and legacy label, including the real `clearFor(A-label)` refusal and a subsequent valid B cache stage. O26 preserves the distinct clear/adopt/dispose timing controls; O27 covers exact throw propagation and the forbidden late `frame.preview` read. These cases target the old metadata consumer and not merely the new complete flag.

## Surviving semantics and non-conflicting limits

The revised exclusion does not add source eligibility to cleanup. V2 line 129 explicitly limits epoch/material/disposal publication fences to composition/completion. Expired or disposed output remains cleanable through exact ownership and the original captured parent capability. In particular, a successful outer owned hide can retire its exact attempt after unwind and strict parent success even if nested lifecycle work revoked publication eligibility. This avoids converting F1's conservative custody rule into permanently uncleanable output.

The distinction between publication `write`, abort `withdraw` and predecessor restoration remains intact. The immutable wrapper/capture, exact full selection identity, partial-write claim before the first fallible effect, cache-only transfer, strict synchronous parent result, duplicate/late callback latch and successor-safe detail/null retirement remain in force. No new clock, eligibility grace, public API, second renderer or parent implementation was introduced.

The document does not claim that a browser setter or native timing call naturally reenters application code. It specifies the declared synchronous source-controlled seams and conservative cleanup when a real write has already occurred. The later source reviewer must inspect the implemented fences and the actual effects, including success and throw exits; a plan statement cannot prove them.

## Exact preservation and added controls

All O01–O18 rows occur once in v2 and are byte-for-byte equal to their original rows. O19–O27 each occur once. The original 34 composition and 12 transport controls remain preservation obligations, and no new test path or duplicate registered command is introduced. Nine new scenario IDs do not establish a nine-test or 27-test denominator; the actual expanded count must come from execution receipts.

The scope remains the same two authored source files and two existing instruments. The fixture may add the bounded one-shot timing/visibility/pixel and placement/removal seams specified in v2, while retaining all original assertions and exercising the actual authored owners. The source-isolation mirror option changes work placement only; it does not turn that mirror into a full generated/admission subject.

No source test, browser, build, native process or application was executed in this rereview. Mechanical checks only read/hash/compare the frozen files and source objects. The original failed plan/report and both new frozen inputs were left unchanged; this rereview is the only new artifact.

## A2 join and remaining gates

V2 now binds actual optional A2 parent [edcbfec0b6d077f376367290a044f257f2688871](https://github.com/theislampill/salah_widget/commit/edcbfec0b6d077f376367290a044f257f2688871), including `real-sky/native-composition-selection.mjs`, 32,721 bytes, SHA-256 `f8c8250a003834b827ec7dae114cec1d77909f913f6aa1d0ac6b8c252d325b59`, Git blob `4fbd1cfafdf44377011cbaac3c15855b4541b222`. I reverified the saved source's byte/hash/blob identity; its exact public text and pertinent APIs were independently received in the original review. The original bb13 receiving is preserved as historical.

The direct Moon stage/control call, original restoration capability and owned withdrawal with false currentness remain compatible. Actual adapter receiving still must prove candidate-then-predecessor withdrawal handles unknown/never-owning entries without concealing attributable output, and native/unavailable null retirement comes from the original outer receipt. The optional parent has not thereby become installed host behavior or a completed combined-tree join.

The next permitted work within the existing commission is the bounded source cell: verify preimages/Smoke A, implement actual-owner controls and source, retain RED/GREEN evidence, and submit its exact four-file packet for independent source review. This plan PASS does not substitute for that source disposition.

Root still owns the separate source-association/builder rebind, canonical build twice and zero-write second pass, V1/pin checks, actual registered Moon and runner-contract evidence, affected consumers, reviewed publication, full hosted qualification at its actual SHA, A2/combined receiving, and all native/physical/experiential/owner acceptance gates. Earlier hosted results remain bound to their earlier subjects. No ledger, acceptance criterion or failed history changes through this rereview.

**Final disposition: PASS at the bounded v2 plan level; F1a/F1b/F2 are specified adequately for implementation and remain unexecuted source obligations.**
