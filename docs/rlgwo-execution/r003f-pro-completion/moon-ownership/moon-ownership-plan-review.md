# Moon exact-selection ownership plan — independent cold review

**Disposition: GAP-REVISE.** The proposed canonical API, exact-selection identity, source-expiry cleanup and parent capability split are coherent. The frozen plan needs one explicit rule for custody while a visible effect is still entered, covering global lifecycle and legacy composition, plus a publication-metadata fence. These are bounded source-design corrections; they do not require another Moon owner, native execution, changed physical criteria or renewed user permission.

The next action is a separately identified plan revision and independent rereview before product implementation. This report does not edit or replace the original plan. Existing hosted qualification of the earlier published source remains a separate subject.

## 1. Subject, independence and actual checks

Reviewer: `/root/protocol_revision_review`. I did not author this plan or the Moon source. This is ordinary independent source/plan review under the existing IMPLEMENTAUDIT / RLGWO owner, not an internal audit-child route, native trial, human visual decision or grant of lifecycle authority. The parent supplied additional questions about lifecycle seams during review; the counterexamples below were derived from the frozen plan and actual source, not executed product observations.

| Frozen input | Bytes | SHA-256 |
| --- | ---: | --- |
| `moon-ownership-plan.md` | 31,902 | `afad2c96f80a6ab7a947f1567d3a2dcf6fb19ca0a1ac57d4a32231b007e64e76` |
| `moon-ownership-bindings.json` | 9,688 | `e9727893a91bd2abae272bed753c1d01ad7e9b79a8a30206e0509b77d814c3e0` |
| Filed A2 request, `moon-ownership-inputs/filed-request-7254897967.md` | 3,758 | `a6d1ac77c1c3088327d5daee6be572ed8458cef64e72cf6fe619df7967aa43aa` |

I read the complete plan and bindings, the live [A2 dependency comment](https://github.com/theislampill/salah_widget/issues/140#issuecomment-7254897967), actual authored detail source, relevant native runtime/handle lifecycle source, both complete existing test instruments, actual A2 control source, repository ownership/acceptance instructions, and the newly published A2 parent seams described below. The filed request copy equals the live comment body exactly, including its unchanged 2026-11-29 11:07:40 UTC revision. Final input receiving was at 2026-11-29 11:50:19 UTC.

All four implementation preimages match their Git objects, local bytes and independently fetched public files at finalized commit `eb953d51ee882bd6d749a01d62bf146a96a80456`, preserving the canonical `4386670fbcb72b399f8e108cf574940faf45da14` source:

| File | Bytes | SHA-256 | Git blob |
| --- | ---: | --- | --- |
| `moon/src/moon-detail.mjs` | 20,418 | `ba6ac7883ead37163cfb5fe8ab5619469b710ae7384b8cdac609b98cc7c9239d` | `8487ad18d72c6191a52976010186d699231d0b34` |
| `moon/src/moon-native.mjs` | 46,347 | `7924e69fa47b78180cef343e0d5330d2937b475c0aed36bb995e1a111ccd8845` | `eac518e0a3b152b6e6168882e3bbdb7cc7307d66` |
| `moon/tests/r003f-composition.test.cjs` | 17,474 | `094a6adbc1dd1fb2da03955d6c2c2f6552af70b417332574a5e8161285f36df8` | `edda393b12aa791da23e657ece66ee7955208662` |
| `moon/tests/r003f-compose-transport.test.cjs` | 9,509 | `655eeafbe75d95633bf9dacf788d900057ad98ddae07bea20f65a3f099f7238d` | `1a2481192310d96e679891a8d6d194970d6a830e` |

The native compose span is exactly 185 bytes, SHA-256 `65dddfd988a4bd0d9e1f4f5ba7e1c9b065212dccffee53f74a7cbb45cc7a703f`. The native capture body is exactly 3,850 bytes, SHA-256 `6ff362b6ef00b6c7837699619ba580147c249b2ba6fa531d9baad88c4cf6bc7a`. Both match their bound spans. The unrelated CI activation/restoration HEAD movements do not invalidate these unchanged preimages.

Checks were limited to source/issue reads, exact byte/hash comparisons and static reasoning. No product source, generated output, index/ref, external application, browser, server, launcher or runtime was changed or exercised. No source tests were run. The only reviewer artifact is this intake report. An additional independent subreview was attempted but the host's agent-thread limit refused it; no child output is represented as evidence.

## 2. Fidelity pass: decisions that are sufficient and should remain

| Concern | Supported plan decision and actual-source match |
| --- | --- |
| Canonical owner | Keep all shared-canvas custody in `startMoonDetail`; the native handle only forwards. A2 owns its parent transaction and other layers. No duplicated Moon implementation is needed. |
| Exact identity | The full selected object identifies an operation. The outer presentation receipt, inner detail token, renderer label, equal pixels and frame identity are insufficient substitutes. A fresh attempt identity handles eligible restoration of the same selected object. |
| Pure observation | A private WeakMap lookup can return the specified frozen booleans without reading key properties, clocks, geometry, style, native state or source predicates. Known preparation does not imply output ownership. |
| Partial effects | Claiming inside the accepted callback, before the fallible mutation, attributes a throw or failed postguard. Conservative incomplete custody after a hidden-but-unconfirmed cleanup is intentional. |
| Expiry cleanup | A2's actual control has no schema field. In `native-composition.mjs` lines 162–172, `write` uses original currentness during writing/completing; `withdraw` uses ownership during aborting. Capturing `withdraw` rather than falling back to `write` is necessary. |
| Cache transfer | A guarded cache no-op must transfer exact custody even without a pixel write. `owned:true, touched:false, complete:false` after failed postguard is coherent and requires cleanup based on ownership. |
| Detail successor | A complete exact successor already owns the shared canvas. Retiring its predecessor is a guarded metadata operation, without a hide, epoch bump or cache reset. Prepared or partial successors are insufficient. |
| Native/unavailable successor | Explicit null is a declaration by the parent from its fixed outer receipt. Moon must not infer it from malformed selected input or perform another acting capture. The successor's original currentness remains in `control.write`. |
| Callback misuse | Method capture, receiver preservation, the active/called latch, strict synchronous true, and before/after private identity fences cover duplicate, late, no-callback, false-postguard and thrown-value cases without pretending refusal rolls back effects. |
| Source authority | The original clock tuple, capture/currentness predicates, inner/outer distinction, native backing checks and one-use stage remain authoritative. Cleanup adds no new publication lease. |
| Scope and acceptance | One four-file source cell, preservation of the existing 34+12 cases, appended actual-owner controls, then independent source review and separate association/build/pin/registered/full-hosted gates is a coherent sequence. Future test counts are correctly left to actual receipts. |

The exact source basis is [detail](https://github.com/theislampill/salah_widget/blob/eb953d51ee882bd6d749a01d62bf146a96a80456/moon/src/moon-detail.mjs), [native](https://github.com/theislampill/salah_widget/blob/eb953d51ee882bd6d749a01d62bf146a96a80456/moon/src/moon-native.mjs), [composition controls](https://github.com/theislampill/salah_widget/blob/eb953d51ee882bd6d749a01d62bf146a96a80456/moon/tests/r003f-composition.test.cjs), [transport controls](https://github.com/theislampill/salah_widget/blob/eb953d51ee882bd6d749a01d62bf146a96a80456/moon/tests/r003f-compose-transport.test.cjs), and [A2 control](https://github.com/theislampill/salah_widget/blob/bb13ad870ae2a8d2fee38d94620783f265171e99/real-sky/native-composition.mjs).

## 3. F1 — entered-effect custody is not closed over lifecycle and legacy writers

**Classification: material design gap; revise before dispatch.** Plan lines 92–106 protect nested selected/cleanup effects, but explicitly retain global clear and legacy composition without specifying how their custody transitions interact with an older visible effect that has not returned. A final identity fence can reject the old operation; it cannot by itself restore ownership of bytes written after a nested owner completed.

### F1a. Global clear can release the very attempt whose setter will re-show output

The existing real-owner fixture calls `s.onEffect` before completing the style assignment (`r003f-composition.test.cjs` lines 24–29 and 58–60). A desk trace allowed by the current plan is:

1. Selected attempt A enters its final `visibility = 'visible'` mutation. It is active, touched and incomplete.
2. A one-shot effect callback calls the existing global `clear()`.
3. Following plan line 106, clear increments the epoch, invalidates caches, hides the canvas, and then releases/marks A retired after that hide returns.
4. The outer visibility setter resumes and assigns `visible` after clear has returned.
5. The old stage fails its epoch/attempt postcheck, but the private record can now report A retired and unowned while the canvas is visible. A later exact withdrawal cannot identify an active A to hide.

The normal control is a non-reentrant successful global clear: no older mutation remains entered, and releasing the captured owner is correct. The distinguishing fact is the unfinished enclosing mutation, not merely a changed epoch or a throw.

### F1b. Nested legacy composition can publish a cache before the older pixels overwrite it

The existing fixture invokes its effect hook before copying pixels (`r003f-composition.test.cjs` lines 71–73). During A's entered `putImageData`, a callback can call omitted-argument legacy compose L. The plan permits L to claim the legacy sentinel immediately before its mutations, write its pixels/styles, and publish its cache. Then A's enclosing `putImageData` resumes and copies A's pixels. A's identity fence rejects the stage, but the sentinel/cache still attribute the canvas to L, and A cleanup correctly refuses the sentinel. A subsequent legacy cache hit could accept the cache whose pixels were overwritten.

The symmetric case matters to the same invariant: if a legacy visible effect is entered and a selected B is allowed to complete inside it, the enclosing legacy effect can overwrite B after B's completion. Merely setting a sentinel before a call or testing the selected owner afterward does not prove the surviving content belongs to that owner.

### Smallest adequate repair and acceptance

Make the entered-visible-effect rule explicit across actual shared-canvas composition mutations. Legacy visible effects must refuse to enter while an older owned visible mutation is unresolved; legacy effects must also hold the exclusion that prevents a nested selected/cleanup mutation from completing inside them. Preserve ordinary non-reentrant legacy behavior, its existing return convention and the immutable native wrapper. An inert refusal must not invoke a broad clear as a fallback and thereby create the nested effect it is supposed to prevent.

Global lifecycle invalidation may revoke the epoch immediately. However, a nested hide must not certify retirement or release an entered attempt while an older mutation can still finish afterward. Retain conservative incomplete cleanup custody until a later successful owned hide, or establish an equally explicit rule that proves actual terminal removal. A postguard rejection must never leave visible output with falsely retired/no-owner metadata. Cleanup after a throwing dispose must remain reachable through the captured handle. The revision may choose the internal mechanism; it must state this disposition rather than relying on a final fence alone.

Add actual-owner discriminators for: clear inside the selected visibility setter; legacy compose inside selected pixels; selected commit inside a legacy visible effect; and the normal non-reentrant clear/legacy controls. Assert visible effects and retained private/cache custody, not only return values. Exercise throwing lifecycle clear/dispose as needed to prove that the captured cleanup route remains available. Preparation and pure queries need not become forbidden merely because a mutation is entered.

**Evidence limit:** these are static counterexamples using the same controlled synchronous seams the plan already commissions in O14–O17. I did not execute them, and I do not claim native CSS setters naturally invoke JavaScript, that a browser event interrupts a synchronous task, or that an arbitrary hostile DOM can be made atomic. The required correction is conservative source custody under the declared seam, not rollback of an executed pixel write or a blanket DOM guarantee.

## 4. F2 — the final completion fence comes too late for reentrant ownership labels

**Classification: bounded material metadata requirement; include in the revision.** Actual detail `published()` (lines 224–226) assigns `last`, increments renders, reads `performance.now()`, and only afterward assigns `stat.skyOwner`. Plan line 100 specifies a final cheap attempt fence after `published()` returns. That protects the new complete flag, but does not by itself protect the legacy owner label consumed by native `clearFor(owner)` (native line 399).

Desk discriminator: let the controlled timing seam synchronously complete B, using the other renderer label, during A's `published()` clock read. B owns the canvas, publishes B's cache and label, and returns. A then resumes and writes A's label before its final fence rejects A. The private selection observation can correctly say B owns complete output while legacy `clearFor(A-label)` now hides B using A's stale label. The otherwise sufficient final completion check does not repair that mismatch.

Require that reentrant/callback-capable observations finish before publication of owner-dependent cache/label metadata, followed by the appropriate cheap exact-attempt/material/epoch fence. A superseded A must not overwrite B's surviving cache or `skyOwner`, nor count an incomplete attempt as complete output. A test should retain B's actual output, private completion and correct legacy label after A returns false, then prove an old renderer-label clear refuses B. Keep a non-reentrant publication control.

The simpler timing-seam cases do not independently demonstrate lost custody: clear during `published()` hides output and releases it after the visible effects have finished; adopt retains the still-present attempt while revoking its source; successful dispose removes it. With the plan's final exact-attempt/epoch fence, those cases should not falsely complete A. They remain useful controls rather than separate findings. The problematic changed fact in F2 is a successor that actually publishes before the old metadata tail resumes.

This is also a source-seam requirement, not an assertion that native `performance.now()` ordinarily calls application code. It is narrow because `skyOwner` still has a real retained consumer and the plan promises coexistence with that API.

## 5. Actual newer A2 parent receiving

The frozen plan's `bb13ad87` statement is correct for its receiving cutoff. During this review, A2 published [commit `edcbfec0b6d077f376367290a044f257f2688871`](https://github.com/theislampill/salah_widget/commit/edcbfec0b6d077f376367290a044f257f2688871), tree `76f8374ebe80ce3fd62574f9104215ba03fa6c1a`, parent `bb13ad870ae2a8d2fee38d94620783f265171e99`. Its optional [parent source](https://github.com/theislampill/salah_widget/blob/edcbfec0b6d077f376367290a044f257f2688871/real-sky/native-composition-selection.mjs) is 32,721 bytes, SHA-256 `f8c8250a003834b827ec7dae114cec1d77909f913f6aa1d0ac6b8c252d325b59`, Git blob `4fbd1cfafdf44377011cbaac3c15855b4541b222`. I independently fetched the file and compared its exact text with the saved, hashed receiving copy. The underlying publication-control source remains the bound `794bcfc4…` subject.

The inspected joins are compatible with the proposed Moon API: line 268 constructs the full selected object; line 307 passes the original `control` directly to the Moon stage; lines 351–358 expose original predecessor restoration through an allowed `write` capability; line 329 invokes retirement during completion; and lines 397–401 provide owned withdrawal with `current:()=>false`, confirming why Moon must use `withdraw`.

Two actual adapter obligations remain before installation or combined acceptance:

- Recovery calls candidate withdrawal and then predecessor withdrawal (lines 367–368). A Moon adapter must use its fixed mode and pure ownership observation to avoid asking an unknown or never-owning candidate to hide another entry. It must then perform actual cleanup for the attributable partial owner. A permissive no-op must not conceal surviving owned output.
- The public entry view contains the selection but not the full outer lunar mode. The adapter must retain the original outer receipt and use it to declare native/unavailable null retirement, including when the parent uses an explicit completion retirement plan. Missing `selection.moon` is not an authority substitute, and the previous entry's callback must not guess a successor's mode.

These are genuine later A2/root joins already reserved by the frozen plan, not reasons to rewrite its historical receiving paragraph or duplicate the parent here. No concrete signature mismatch was found that blocks the bounded Moon source cell once F1/F2 are revised. The optional parent publication is not evidence that current production hosts have installed that join.

## 6. Required revision exit and remaining scope

Preserve the frozen plan/bindings and this GAP report. A sibling revision should state the entered-effect disposition and metadata rule, add only the decisive controls above, and retain the existing 46 preservation controls, original clock/currentness semantics, exact native spans and all authored/generated separation. Root receives an independent disposition on that new identity before source dispatch.

The eventual implementation must still prove O01–O18 on actual authored owners, including expiry withdrawal, partial throws, cache-only transfer, same-selection fresh attempts, detail/null successor distinctions, strict synchronous guards and cleanup through a retired handle. A plan PASS after correction will authorize no claim that those controls already passed.

After source review, root still owns association chaining, canonical generation twice with zero second-pass writes, V1/pins, the actual registered population and exact ledger, reviewed publication, actual full hosted qualification, A2 adapter/combined receiving, and all separate native/physical/experiential/owner gates. This review changes none of those criteria and does not relabel old failures or an earlier source result.

**Terminal review disposition: GAP-REVISE on the exact frozen plan above; no product implementation was performed.**
