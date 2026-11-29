# Exact-selection Moon ownership implementation plan — v2

> **For agentic workers:** Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` for the one implementation cell below. This is a proposed source design under the existing IMPLEMENTAUDIT / RLGWO controller; root must receive an independent plan disposition before dispatch. No implementation is performed by this plan.

**Goal:** Let A2 observe, withdraw and retire the exact selected operation that owns the existing shared Moon detail canvas, including incomplete writes, without hiding a newer successor or renewing source authority.

**Architecture:** Keep the canvas and its authority in `startMoonDetail`. Add a private WeakMap keyed by the exact selected-composition object, one active output-attempt record, fresh legacy attempt identities and one shared entered-effect exclusion. Controlled writes claim their record inside the callback before a fallible visible effect. Nested lifecycle invalidation retains attributable incomplete custody until an actual later cleanup confirms removal. Owner-dependent metadata is published only after callback-capable observations and a cheap exact-attempt fence. The native handle forwards the three new operations without presenting or recapturing anything.

**Tech stack:** Existing JavaScript owners, Node `node:test`, the existing VM/DOM/clock fixture, and the existing canonical Python build/admission pipeline. No package, launcher, browser or runtime service is added.

**Spec:** A2's filed [#140/7254897967](https://github.com/theislampill/salah_widget/issues/140#issuecomment-7254897967), retained byte-exact as `moon-ownership-inputs/filed-request-7254897967.md` (3,758 bytes, SHA-256 `a6d1ac77c1c3088327d5daee6be572ed8458cef64e72cf6fe619df7967aa43aa`), plus the existing `docs/rlgwo-execution/r003f-pro-completion/SUCCESSOR-PLAN.md` and `MOON-COMPOSITION.md`. `moon-ownership-bindings-v2.json` binds the revision, immutable review, actual inspected inputs and unchanged four-file scope. The peer request is an additional integration requirement, not a retroactive defect verdict on the scoped selected writer.

## Revision custody and required independent rereview

This is a sibling revision of the unchanged original `moon-ownership-plan.md` (31,902 bytes, SHA-256 `afad2c96f80a6ab7a947f1567d3a2dcf6fb19ca0a1ac57d4a32231b007e64e76`) and `moon-ownership-bindings.json` (9,688 bytes, `e9727893a91bd2abae272bed753c1d01ad7e9b79a8a30206e0509b77d814c3e0`). The independent final `moon-ownership-plan-review.md` is 18,963 bytes, SHA-256 `caf21cf997ccc7582afa474cd32ec17db17ad12744d2f8028726ed6aae98d123`, disposition **GAP-REVISE**. Neither the original nor that report is overwritten.

The review establishes static design counterexamples, not executed regressions. V2 supplies explicit design rules and proposed discriminating controls; actual RED/GREEN results belong to the later implementation cell. Root must receive an independent disposition on this exact v2 identity before source dispatch.

| Final review item | V2 disposition / falsifiable owner |
|---|---|
| F1a: global clear can retire A before A's entered visibility setter resumes | Nested lifecycle invalidation never releases an attempt whose enclosing effect is still entered; retain owned, touched, incomplete, non-retired custody until later confirmed owned cleanup. O19/O20 plus ordinary O16/O17. |
| F1b: nested legacy writes and the symmetric selected-inside-legacy case | One shared exclusion for all selected, selected-cleanup and legacy visible mutations; refused nesting is inert, without a broad-clear fallback. Each actual legacy mutation sequence has a fresh identity. O21–O24. |
| F2: old publication resumes after a timing observer publishes B | Gather timing/mode/derived metadata before assignments, then fence exact attempt/epoch/material and publish only private local values. O25–O27, preserving the actual `clearFor` consumer. |
| New A2 publication during review | Retain bb13 receiving as historical; add exact edcb source/API obligations below. Optional source remains uninstalled. |

This revision does not introduce another renderer, deferred-action queue, replay engine, clock, parent implementation or public API. The three proposed API names/shape and one source-only four-file cell remain the same.

## Global constraints

- The owner commission authorizes continued canonical Moon source work on `pro/successor-r003f-20261129`; original branches, main, owner visual choices and whole acceptance remain outside this cell. The owner has requested autonomous continuation, so generic skill approval pauses do not create another user-permission gate.
- The two canonical owners remain `moon/src/moon-detail.mjs` and `moon/src/moon-native.mjs`. Do not add a peer/proposal Moon implementation or install A2's parent from this lane.
- Preserve the exact 185-byte native `compose` wrapper and arity 2. Its SHA-256 is `65dddfd988a4bd0d9e1f4f5ba7e1c9b065212dccffee53f74a7cbb45cc7a703f`. Omitted versus explicit third argument, receiver, argument identity/count, presentation ordering, retirement and exception transport remain unchanged.
- Preserve original clock tuples, deadlines, source predicates, native backing/up checks, detail versus outer-presentation token distinction, stage consumption and separately guarded visible effects. Cleanup custody does not confer publication eligibility.
- `observeComposition` and the cleanup wrappers must not call `presentForCompose`, `capture`, `surface`, `presentation`, `syncTexture`, `poll`, `performance.now`, layout/style getters or a selection/currentness callback.
- A2's actual control has no schema field. `write` is allowed while writing/completing and checks original currentness; `withdraw` is allowed while aborting and checks ownership independently of expiry. Capture the required method once and preserve its original receiver. Never substitute `write` for `withdraw`.
- Keep all source/kernel/material/calendar/physical-light rules and visual criteria. No native, physical, human, G-F0/G-F1/G-F2, delivery or whole-RLGWO claim follows from these source controls.
- No user PC, Codex quota, Fable or Opus. No browser, server, supervisor, lease, private capture or external publication is part of this author's cell.

## Actual starting point and approaches

The inspected canonical source is the published `4386670f` source finalized by `eb953d51`: detail 20,418 bytes / `ba6ac7883ead37163cfb5fe8ab5619469b710ae7384b8cdac609b98cc7c9239d`; native 46,347 bytes / `7924e69fa47b78180cef343e0d5330d2937b475c0aed36bb995e1a111ccd8845`. Unrelated successor source/doc publication may advance HEAD; these exact owner/test pins, rather than an old whole-tree head, are the implementation preimages.

Today `compositionCaptures` binds an inner detail token to selected geometry/material. `compose` builds one-use stages and authorizes each placement, dimension, pixel and style effect separately. `last` is a pixel-cache record, not an exact operation owner. A cache hit performs a guarded no-op. `clear()` changes the epoch and caches and hides unconditionally; `clearFor(owner)` distinguishes renderer labels. Neither can answer whether two successive refined entries are the same selected owner. An ownership claim made after the visible effect would miss a setter/put failure.

Three approaches were considered:

| Approach | Consequence | Decision |
|---|---|---|
| Extend `state.skyOwner` / `clearFor` labels | Cannot distinguish same-renderer successors, and normal state reads touch style visibility | Reject for exact operation custody |
| Put a new canvas/ownership registry in A2 | Splits canonical Moon ownership, exposes the private canvas or duplicates its lifecycle | Reject; A2 remains the parent transaction owner |
| Private exact-selection WeakMap plus one active attempt in the existing detail owner | Gives identity-based cleanup with no new producer, clock or renderer | Recommended design choice for independent review |

### Historical A2 receiving retained from v1

The following paragraph describes the original plan's receiving cutoff, before edcb publication. Its historical claim is retained; the new receiving immediately below governs the available join inputs.

At the actual checked A2 branch `pro/successor-r002f-a2-20261129`, head `bb13ad870ae2a8d2fee38d94620783f265171e99`, the published component remains `794bcfc4…`. Its real control exposes `write`, `restore` and `withdraw` with distinct phase/guard semantics. Its actual preview/refined files still call two-argument Moon compose and legacy `solarPublication.publish`. No selected V3 parent module was present in the inspected directory. The filed V3 parent-review claim and planned publication are preserved as peer statements; this plan does not invent that source or claim it is installed. Receiving its eventual exact calls is a later A2/root join.

### New exact A2 receiving: edcb optional parent

Incremental receiving `peer-incremental-g7.md` (SHA-256 `9627d886dcb356ebb47f62d6875a4fa77da265253f615c03609ca2f3396dac7d`) and bindings `peer-incremental-g7.json` (`6b044e1b37962775cdd99eec91528e1eac5bd18a2f876fd1e5f15fd1af8ef60d`) record actual GitHub reads through 11:46:17 UTC. The independent review separately fetched the new source through its 11:50:19 UTC receiving frontier. A2 [edcbfec0b6d077f376367290a044f257f2688871](https://github.com/theislampill/salah_widget/commit/edcbfec0b6d077f376367290a044f257f2688871), tree `76f8374ebe80ce3fd62574f9104215ba03fa6c1a`, sole parent bb13, now durably publishes `real-sky/native-composition-selection.mjs`: 32,721 bytes, SHA-256 `f8c8250a003834b827ec7dae114cec1d77909f913f6aa1d0ac6b8c252d325b59`, Git blob `4fbd1cfafdf44377011cbaac3c15855b4541b222`. Its actual underlying control source is unchanged at `794bcfc4…`.

| Actual edcb seam | Canonical Moon / later adapter obligation |
|---|---|
| Line 268 constructs the full selected object; line 307 calls its Moon stage with the original control directly | Ownership keys are that complete selection; preserve direct per-effect commit and the immutable legacy wrapper. |
| Completion line 329 supplies successor control plus `{candidate,previous,support}` | Use successor `write` for retirement; retain actual support and verify pure retired state before whole completion. |
| Recovery lines 351–358 use original predecessor restoration controls; lines 367–368 visit candidate withdrawal then predecessor withdrawal | Use fixed mode plus pure exact ownership observation to skip unknown/never-owning/replaced identities while actually cleaning the attributable partial owner. A permissive no-op must not conceal surviving output. |
| Owned withdrawal lines 397–401 has `current:()=>false` and `withdraw:step` | Expired owned cleanup uses captured `withdraw`, without a fresh source/currentness call. |
| Public entry view lacks the complete outer lunar mode | Retain the original outer receipt for explicit-null native/unavailable retirement, including explicit completion plans. The outgoing callback cannot infer successor mode from absent `selection.moon`. |

This is concrete receiving of compatible source APIs, not installation evidence. Actual preview/refined hosts remain uninstalled; the document-lifetime single-module bridge, pure selected input/currentness adapters, complete generated topology, full effect/recovery adapters and cloud backend remain A2/root work. No A2 parent is imported or duplicated by this Moon source cell. R0040's descriptor/original-clock/held-caller increment remains a separate unpublished dependency at the receiving frontier; its earlier dense-array/404 source findings remain resolved at their prior scope.

## Proposed canonical API

All three methods belong to the inner detail object and are forwarded by the captured native handle. The names below are deliberate new API proposals, not claims that they already exist.

### `observeComposition(selection)`

Return a new frozen object with exactly these fields:

```js
{
  schema: 'lunar-composition-ownership/1',
  known: Boolean,
  owned: Boolean,
  touched: Boolean,
  complete: Boolean,
  retired: Boolean
}
```

`selection` is the exact `native-composition-selection/1` object passed to a successfully prepared selected stage; it is not the outer `lunar-presentation-capture/1` receipt or its inner detail token alone. Unknown, foreign, null and primitive keys return all five booleans false. No property of the supplied key is read, including for a proxy key.

`known` records that this inner owner prepared a stage for that object. `owned` means its latest attempted output is the active private output record. `touched` says that latest attempt entered an actual fallible canvas/DOM mutation; it is set before calling that mutation, so a thrown setter is covered. A cache-only custody transfer can be owned with `touched:false`. `complete` means that owned lunar component completed all its guarded effects; it is not source currentness or whole parent completion. A source-expired selection may still be owned and have previously complete component output. `retired` becomes true only after its latest output's owned withdrawal/retirement completed; it is not inferred from a label or absence alone. A legitimately restored selection becomes active/non-retired again under a fresh stage and the original parent eligibility.

The observation exposes no canvas, mutable record, selection belonging to another operation, control method or new currentness function. It reads only WeakMap/private fields. Pure queries cannot create a known record or claim retirement.

### `withdrawComposition(selection, control) -> boolean`

Use the captured **`control.withdraw`** method. Do not inspect or invoke `selection.current`, the Moon capture predicate or a new clock. A source-expired but still-owned output may therefore be hidden by the parent that still owns its transaction.

For a known exact selection, one guarded effect may set only `cv.style.visibility = 'hidden'`. It must first recheck its exact private state and output attempt inside the callback, after any control getter/writer reentry. Another selected or legacy owner causes refusal with no visible write. Before trying the hide, invalidate `last` and mark the owned attempt incomplete; retain the attempt as cleanup custody until the hide returns and the parent returns strict synchronous `true`. A throw, false postguard, non-true/thenable result or lost ownership retains conservative incomplete custody if this attempt is still the active owner. An actual successor is never cleared by bookkeeping in `catch`/`finally`.

If a known selection never wrote, or its output was already successfully removed and there is no other owner, a guarded no-op can establish/idempotently confirm its retirement. Unknown keys refuse. Repeated cleanup against a newer foreign owner refuses, even if an earlier call retired the old selection. Return true only for a completed owned cleanup/no-op, not just because a callback was called. No epoch bump, material reset, capture or broad `clear()` call belongs here.

### `retireComposition(previousSelection, successorSelection, control) -> boolean`

Use the captured **`control.write`** method from the current successor's completing publication. `previousSelection` must be known here. `successorSelection` is either:

1. The exact *different* selected detail object whose own lunar stage has completed and currently owns this canvas; or
2. Explicit `null` for a successor whose already captured outer receipt selected **native** or **unavailable**.

The explicit-null case is a parent-declared absence of a detail layer, not a request to recapture native state and not a fallback for malformed selected compose. Omitted/undefined, primitive/unknown detail objects and `previousSelection === successorSelection` refuse. A2 must derive null from its fixed outer receipt and keep that receipt's original currentness in `control.write`; Moon does not independently invent or upgrade native/unavailable authority.

For a detail successor, check the exact successor attempt is still the active complete output both inside the guarded no-op and after strict success. Preserve its visibility, pixels, cache and composition epoch. Then mark the previous selection retired. Do not hide, call `clear`, or change its currentness.

For null, hide only if the active output is still the previous exact attempt, using the same one-effect discipline as owned withdrawal but through `write`. If no output is active, a guarded no-op may retire the known previous record. If a different detail or legacy output is active, refuse without a write. A prepared or partial detail successor cannot be treated as completed replacement; passing its selection must refuse.

## Private state and effect rules

Use one WeakMap for known selected states and one active-output reference. Every selected commit attempt has a fresh private object identity, including eligible restoration of the same selected object. A known state points to its latest attempted output and retired disposition. Preparing a stage registers the selection if necessary but does not replace an existing attempt, claim the canvas, reset retirement or invalidate the predecessor cache.

**Legacy output uses a fresh private attempt object for each mutation sequence, not one reusable sentinel.** A static sentinel cannot distinguish legacy L1 from a later L2 installed during a control getter. Capture the expected active identity before any callback-capable acquisition relevant to an attempt; recheck it after observations and inside the actual effect. A legacy call that merely begins, reads, fails before an effect or takes an unchanged no-write cache path does not claim another selection's canvas.

The first accepted selected callback claims the exact attempt **before** its fallible visible action. Each actual action sets `touched:true`, `complete:false` and invalidates the visible cache before invoking the DOM/canvas setter. If the parent never invokes the callback, predecessor ownership/cache remain unchanged. A true-returning parent that never invokes its callback does not succeed. A later displaced attempt cannot reclaim custody in `catch` or `finally`.

Before acquiring the control method, capture the expected active-output identity. Inside every callback, recheck that identity, the exact selected-state/latest-attempt identity where applicable, cheap private material/epoch/disposal conditions, and the shared entered-effect exclusion. Before later effects the expected output is this same attempt. Recheck after callback completion and after the parent returns. No costly geometry, selection/currentness or new clock observation belongs after the parent's final eligibility check. A private-fence refusal remains failure even if a malformed parent ignores the callback's false result and returns true.

Material/epoch/disposal fences here gate composition and its completion metadata. They are **not** additional source-eligibility conditions for owned cleanup: withdrawal and explicit-null retirement retain the API's exact-owner/exclusion rules and original parent capability, including after adoption, expiry or inner disposal. A successful outer owned hide may retire its exact attempt after that hide has actually unwound and the parent has returned strict true, even if a nested lifecycle action revoked source eligibility meanwhile.

Retain the active/called latch: at most one synchronous invocation per effect, with retained callbacks inert when the parent returns or throws. Capture each required method once, preserving the original receiver. Missing/malformed methods refuse without fallback. Strict true is required; thenables/non-true results refuse. Propagate the exact thrown value. Refusal is not rollback.

### One shared entered-effect exclusion — F1

One private exclusion covers every actual shared-detail-canvas **selected commit, selected withdrawal/retirement hide, and legacy composition** mutation: placement, backing dimensions, pixels and each CSS property. Each category both checks and holds the same exclusion. Legacy `Object.assign` must not allow untracked individual setter entry: apply the existing style sequence through the same per-effect fence, preserving ordinary order and values. Private cloud-copy work, preparation and pure ownership queries do not become visible writes.

Nested selected/cleanup mutations refuse; a stage commit attempt is still consumed. A nested omitted-argument legacy call returns its existing `undefined` convention without an inner visible write, ownership transfer, publication metadata or broad-clear fallback. The immutable public wrapper may still perform its established presentation/adoption before delegating; this revision does not claim that wrapper is observational. Any resulting lifecycle revocation is handled below.

An ordinary non-reentrant legacy call keeps its source/presentation, visual result, cache equality/skip behavior, effect order and return convention. Claim its fresh private attempt immediately before the first actual shared-canvas mutation. Before subsequent mutations or cache/publication assignments, require the same attempt and private epoch/material. Refusal before the first mutation leaves the existing owner/cache intact. A normal legacy cache hit with no mutation does not invent selected ownership; where placement did mutate, retain and revalidate its local cache candidate before publishing a valid skip. Do not publish a cache that an older still-entered effect can overwrite.

Hold the exclusion until the specific DOM/canvas call has returned or thrown. Release only the exclusion in `finally`, never the owner/retirement state. An inner refusal does not release the enclosing effect's exclusion. This closes both directions: legacy cannot complete inside selected pixels or cleanup hide, and selected/cleanup/legacy cannot complete inside an older legacy effect. A later ordinary call can proceed once the old effect has unwound.

### Lifecycle invalidation while an effect is entered — F1

Keep synchronous global lifecycle behavior. Global clear/dispose are privileged existing lifecycle operations, not another publication owner. They never replace the active attempt merely because they hide/remove the canvas. An idle global hide/removal holds the shared exclusion while its own mutation runs, preventing nested composition. A nested lifecycle action entered from an already-running effect preserves that enclosing exclusion and conservatively retains its captured output attempt.

The distinction is whether **an older visible mutation was already entered when lifecycle work began**. Such an older mutation can still finish after the nested hide/remove returns. Therefore nested lifecycle success must not clear the active record, set `retired:true`, certify terminal removal or mark output complete. Keep the exact active attempt owned, touched/incomplete and non-retired; invalidate its cache. A later postguard/private-fence failure leaves that custody reachable. Do not infer retirement from a new epoch, an instantaneous hidden/disconnected state, disposal flag or the nested setter/removal's return.

| Existing operation | Immediate private transition | Visible work / final custody |
|---|---|---|
| `adopt` | Preserve immediate epoch increment and material/cache invalidation. A different material revokes old publication eligibility but does not transfer output ownership. | Successful adoption alone leaves still-present output cleanup custody. Its existing failure `clear()` follows the same entered-effect rule; no hidden/retired conclusion can outrun an older effect. |
| Global `clear`, no older effect entered | Increment epoch, clear caches and mark any active attempt incomplete before the fallible hide. | Run the existing hide while holding the exclusion. On success, release/retire only the exact captured attempt if no intervening private identity change occurred. On throw retain it. |
| Global `clear`, older effect still entered | Revoke epoch/cache eligibility immediately and mark the exact enclosing attempt incomplete. | The synchronous hide can run as the existing global action, but **retain** that attempt even if the hide returns: the outer setter/pixel/placement action may still finish. No automatic retirement when its exclusion later unwinds. |
| `dispose`, no older effect entered | Preserve immediate disposal/epoch invalidation and normal idempotent native-handle behavior. | Ordinary successful clear/removal releases the exact old output. A throw before successful hide/removal retains attributable custody. Never affect a different runtime's canvas. |
| `dispose`, older effect still entered | Revoke eligibility immediately; preserve the enclosing exclusion and exact attempt. | Existing hide/removal may run synchronously, but cannot prove final removal while the older effect may resume or reconnect the node. Keep incomplete non-retired custody for later owned cleanup. |

This design intentionally adds **no deferred lifecycle queue, automatic replay or removal drain**. It reports conservative custody after nested lifecycle work. Once the older mutation has unwound, a later successful exact `withdrawComposition` hide, permitted successor/null retirement hide, or an ordinary global hide/proven terminal removal can discharge it under that operation's own guards. A nested disposal returning does not certify all resource teardown. The scoped source API's obligation is that actual residual output remains attributable and cleanable.

The captured native observation/cleanup wrappers remain usable after native-handle retirement or inner disposal, without new presentation, adoption, source currentness or runtime registry lookup. Thus a later owned cleanup can hide a residual/reconnected canvas even if the handle's ordinary `dispose()` is now idempotently retired. The normal non-reentrant dispose remains the ordinary passing control; this revision does not claim to repair every pre-existing disposal-unwind/resource failure.

### Cache transfer and final publication metadata — F2

On a selected cache hit, its guarded no-op claims a fresh exact attempt without writing pixels. Only after strict parent success and cheap exact-attempt/material/epoch fences may it become complete and increment `stat.skips`. A false postguard leaves the new selection owning incomplete cached output with `touched:false`; cleanup considers `owned`, not only `touched`. Keep the pre-existing cache identity/field/source checks and one-use stage.

For a normal selected or legacy publication, **do not call the existing metadata tail unchanged and merely fence afterward**. The current `published()` writes `last`/renders, calls `performance.now()`, then rereads `frame.preview` to choose `stat.skyOwner`. That ordering permits B to complete during A's timing observation and then lets A overwrite B's surviving metadata.

Prepare all potentially callback-capable publication inputs before any owner-dependent metadata assignment: obtain the timing value and compute elapsed/max metrics into locals; use the mode captured for this compose attempt, not a later `frame.preview` property read. Then perform a cheap private fence covering the exact active attempt, its selected state's latest-attempt where relevant, the captured epoch/material/disposal conditions and no entered visible effect. No new eligibility clock or currentness observation is introduced; the existing timing read remains measurement only.

After that fence, assign `last`, renders/skip counts, duration/max, dimensions, `skyOwner`, the fixed atmosphere label and the attempt's complete flag using only private values and captured local primitives/references. Do not interleave a caller getter, timing invocation or other callback-capable observation with these assignments. A superseded/revoked A returns failure (legacy retains its ordinary undefined return) without overwriting B's cache, label or counters and without certifying A complete. Never reset a successor's record in failure cleanup.

If timing throws, preserve the exact thrown value and A's already-attributable incomplete output; no partial metadata publication occurs. If the observer clears/adopts/disposes rather than publishing B, respect the actual resulting custody/epoch: the old A must not be made complete or regain a released owner. A timing observer runs after the visible effect has unwound, so a successfully completed ordinary global hide/removal there may truly retire A; it is distinct from a lifecycle action inside an unfinished setter.

### Evidence boundary

These rules provide synchronous source custody at the actual declared fixture seams. They do not make a DOM mutation atomic, roll back a pixel write, claim that native setters/timers normally reenter application code, or qualify browser/native timing. A2 still owns full support restoration/withdrawal and every other layer. The independent source review must inspect the actual fences and new controls, not treat these plan statements as execution evidence.

## Review focus

These conditions are mandatory test owners in the cell, not deferred generic edge cases:

1. **Same bytes, different selection:** a guarded cache hit must transfer ownership even with zero pixel writes; test O06/O07.
2. **Source expiry with retained custody:** cleanup must use `withdraw`, with currentness/clock/geometry accesses trapped; test O03/O04.
3. **Partial visibility effect and postguard failure:** cleanup custody must exist before a setter can throw and must survive failure; test O05/O14.
4. **A successor appears during guard acquisition/invocation:** recheck private identity inside the old callback, including same-renderer and same-selection fresh attempts; test O10/O15.
5. **Callback misuse and lifecycle changes:** duplicate/late callbacks, clear/adopt/dispose and unknown keys must not create completed output or lose the real owner; test O12/O13/O16/O17.
6. **An older effect remains entered:** global lifecycle work cannot release its cleanup custody, and selected/cleanup/legacy cannot publish inside each other's visible effects; test O19–O24.
7. **Final metadata observation reenters:** a successor's actual pixels, complete ownership, cache, counters and legacy label survive the old tail; test O25–O27.

## One independently testable implementation cell

### Task 1: exact selected-output custody and controlled retirement

**Files to modify:**

- `moon/src/moon-detail.mjs`: private selected state, pure observation, cleanup/retirement, selected/cache ownership transitions and necessary lifecycle accounting.
- `moon/src/moon-native.mjs`: three narrow forwarding methods beside the unchanged compose/capture methods.
- `moon/tests/r003f-composition.test.cjs`: append the ownership controls using its actual-inner/runtime rig. Preserve the existing 34 controls and their assertions; only extend the fixture when an additional controlled seam is needed.
- `moon/tests/r003f-compose-transport.test.cjs`: append exact forwarding/purity/retired-handle controls. Preserve the existing 12 controls.

The existing fixture may add one-shot timing/visibility/pixel hooks, a second captured frame/mode and observable remove/placement seams as necessary. Keep all original 34+12 assertions; use actual authored owners throughout. No new test path is needed: both instruments already belong to `moon-tests-cjs`. Do not create a second command or change the registry merely to register existing modified instruments. Evidence and the later canonical receiving documentation belong to the existing R003F execution/evidence locations, not a new project plan hierarchy.

**Interfaces consumed:** existing exact selected object, inner capture token, `stage.commit(control)`, A2 `control.write`/`control.withdraw`, and the current source-controlled rig. **Interfaces produced:** the three signatures and observation schema above, forwarded by `window.SalahMoonDetail` without acting capture.

- [ ] **Step 1 — verify preimages and take bounded Smoke A.** Recompute the four edited-file bindings, the 185-byte wrapper and the unchanged native capture body. Run the current two-test command below once. The historical subject has 46 controls; record the actual result and keep any discrepancy open. No build or admission rebind occurs yet. Root may provide a small isolated intake mirror containing the bound Moon source/fixtures and read-only real-sky dependencies to avoid conflicts with its documentation publication; verify all four preimages there. This is source isolation, not a full-build or generated association subject.

```sh
node --test --test-reporter=tap --test-concurrency=1 moon/tests/r003f-composition.test.cjs moon/tests/r003f-compose-transport.test.cjs
```

- [ ] **Step 2 — add the following actual-owner controls and retain RED evidence.** Use the existing real `moon-detail`/`moon-native` execution, not a replacement ownership implementation. The old source's missing API is an explicit newly required capability failure, not a retroactive failure of its 46 scoped controls. Failures must be concise and discriminate the named behavior once the API exists.

| ID | Test and required assertion |
|---|---|
| O01 | Unknown primitive, ordinary object and throwing-proxy key: frozen all-false observation, no property/clock/DOM access, no known-state creation. |
| O02 | Valid preparation gives known/untouched/unowned; healthy actual commit gives owned/touched/complete/non-retired. No parent callback leaves predecessor ownership/cache unchanged. |
| O03 | Commit A; expire A's original source; trap all source/currentness/runtime/clock/layout reads; `withdrawComposition(A, {withdraw: ownedGuard})` hides once and records retired without invoking those traps. |
| O04 | An expired A's `write` guard refuses while its `withdraw` guard permits cleanup. Removing `withdraw` must refuse; no fallback to `write`. The same captured method is read once and invoked with its original receiver. |
| O05 | Throw from the first actual selected effect, pixels, and visibility setter in separate cases. The exact thrown value propagates; A is owned/incomplete and touched before the failure. A later owned withdrawal hides it. |
| O06 | Commit A, then equivalent new selection B with identical consumed frame/fields. B's cache stage writes no new pixels but becomes the exact complete owner; A does not remain owner. |
| O07 | Cache-hit guard refusal before callback leaves A owned; false postguard after B's no-op leaves B owned/incomplete with `touched:false`. B can be withdrawn; a valid captured A restoration can reclaim exact ownership. |
| O08 | Preview→refined and two same-renderer selections: after B's complete commit, `retireComposition(A,B,Bcontrol)` performs no visibility/pixel/placement write, leaves B current/complete, preserves its cache/epoch, and records A retired. |
| O09 | Detail→native and detail→unavailable: derive explicit null from a fixed outer receipt in the test, retire A only through successor `write`. Expired successor guard refuses. Undefined/unknown/self successor refuses without writes. |
| O10 | After B owns the shared canvas, stale A withdrawal and A→null retirement refuse, even if a permissive fixture method is supplied. A→C retirement also refuses when B, not C, owns it. |
| O11 | A prepared or partial B is not a completed detail successor. Retirement does not hide A or promote B; original full-support restoration remains a parent obligation. |
| O12 | Deferred callback, duplicate callback, true-without-callback, non-true/Promise return, method throw and callback throw: no duplicate/late hide or write; exact thrown values survive; no false retirement/completion. |
| O13 | Withdrawal/retirement postguard false after a hide preserves owned incomplete cleanup custody and invalid cache; retry with the owning original control can finish. A private-fence callback returning false cannot be overridden by a parent returning true. |
| O14 | Visibility setter throws during withdrawal: owner stays attributable; finally must not clear it. A succeeding later hide retires it. An entered-effect reentrant selected commit/cleanup is refused without a nested mutation. |
| O15 | Control method getter or method body commits B before invoking old A's callback: old A cleanup performs no hide and returns false. Include a fresh attempt for the same selection object so exact attempt identity, not selection equality alone, is exercised. |
| O16 | `adopt` expires the old source while retaining its present cleanup custody. Successful global clear releases it; throwing global clear retains it. Ordinary legacy compose takes explicit legacy custody only at an actual write; old selected cleanup cannot hide it. |
| O17 | Exact native forwarding for all three methods, including a retired handle: argument count/reference, receiver, result and thrown value; no presenter/capture call. Successful dispose reports old output retired and never touches another runtime's handle. |
| O18 | Eligible predecessor restoration uses `compose(previous.frame, encode, previousSelection)` plus the parent's original restoration-write capability. It obtains a fresh one-use stage, reclaims output and invalidates no successor by an unguarded cleanup. An expired predecessor cannot restore or renew its clock. |

The original O01–O18 scenarios above are retained verbatim. Append the following focused discriminators for the confirmed F1/F2 gaps; parameterization determines the actual count.

| ID | Additional actual-owner discriminator and required assertion |
|---|---|
| O19 | From A's entered selected visibility setter, call one-shot global clear. Let the outer setter resume. A's stage must fail; any surviving visible output remains A-owned, touched, incomplete and non-retired with invalid cache. Later original-owner withdrawal must actually hide it. Compare ordinary non-reentrant clear, which hides and retires. Do not assert only the stage return. |
| O20 | Exercise adopt and dispose from an entered pixel/visibility seam, including the existing throwing lifecycle-clear path. Immediate epoch/disposal revocation must not erase the still-entered attempt. After unwind, the captured retired handle's pure observer/owned cleanup remains usable. Assert actual visibility/placement or removal plus conservative custody; a nested removal alone is not terminal evidence. Preserve the ordinary successful disposal control. |
| O21 | From selected A's entered pixels, attempt omitted-argument legacy compose L. L performs no nested shared-canvas mutation, takes no owner/cache claim and does not call broad clear as fallback. A's actual resumed pixels and attributable custody match the observation; no cache for L survives over A's bytes. A later non-reentrant legacy call succeeds normally. |
| O22 | From a legacy pixel/style effect, attempt a prepared selected B commit and another omitted legacy compose. Both refuse visible entry; B's stage remains one-use, and the original legacy attempt retains actual pixels/cache/label. Also attempt selected cleanup there and require no nested hide. A subsequent ordinary selected commit is allowed once the effect has unwound. |
| O23 | From a selected withdrawal/null-retirement hide, attempt legacy compose. It cannot complete inside the older hide or acquire a new owner. Parameterize a thrown outer hide: the exclusion unwinds, the selected owner remains incomplete, and a later ordinary operation can proceed. |
| O24 | Start with legacy L1 output. While selected A acquires/invokes its control, run non-reentrant legacy L2 with changed input forcing an actual mutation, but the same renderer label. A's previously captured expected identity must detect fresh L2 and refuse without overwriting its pixels/cache. A single reusable legacy sentinel must fail this discriminator. |
| O25 | Arm the real fixture's existing timing source only after A's final visible effect/postguard so the final metadata read completes B with the opposite renderer label. A returns false. B's actual pixels, pure owned/complete observation, cache, duration/counters and `skyOwner` remain B's; no late A render increment or label/cache overwrite. Old `clearFor(A-label)` refuses B, and a valid B cache stage still succeeds. Include non-reentrant publication. |
| O26 | At the same final metadata seam, perform clear, adopt or dispose instead of B. Assert the appropriate released-versus-retained custody, original epoch revocation, and no false A completion/cache/label update. These are controls distinguished by the review, not additional defect claims. |
| O27 | Make the final timing observation throw the exact sentinel; retain attributable incomplete output, leave publication metadata uncommitted, and propagate identity. Trap a postguard-only read of `frame.preview` to prove the label comes from the captured mode. Do not trap earlier legitimate source/currentness reads or replace the actual owner with a model. |


These are test scenarios, not a promised 27-test denominator; parameterized cases may increase the actual test count. Do not predeclare a future PASS denominator. Minimal assertions for the core new behavior are:

```js
assert.equal(api.observeComposition(A).owned, true);
assert.equal(api.withdrawComposition(A, withdrawalControl), true);
assert.deepEqual(api.observeComposition(A), Object.freeze({
  schema: 'lunar-composition-ownership/1', known: true,
  owned: false, touched: true, complete: false, retired: true
}));
assert.equal(api.retireComposition(A, B, successorControl), true);
assert.equal(api.observeComposition(B).owned, true);
assert.equal(api.observeComposition(B).complete, true);
assert.equal(successorCapture.current(), true); // retirement did not bump its epoch
```

Here A/B, the outer successor capture and each control must be the actual fixture's captured values; no assertion may fabricate them or infer a native result.

- [ ] **Step 3 — implement the private record and pure query.** Add the WeakMap/active-attempt/fresh-legacy-attempt data and the exact observation shape. Register only successfully prepared selected stages. Add the three forwarding methods without editing the 185-byte compose wrapper or the native capture method. Make unknown observation effect-free and protect all records from external mutation.
- [ ] **Step 4 — integrate claims into existing selected writes and cache hits.** Claim inside the accepted callback before fallible effects, keep method/receiver and active/called semantics, and use the shared selected/cleanup/legacy exclusion with fresh legacy identities. Gather final timing/mode metadata before its cheap private fence and any cache/label/counter assignments; set completion only after strict postguards and that fence. Preserve the current costly-observation-before-final-guard order and all existing source-currentness checks.
- [ ] **Step 5 — implement the two guarded cleanup operations and lifecycle accounting.** Follow the exact `withdraw` versus `write` distinction and the explicit detail/null successor cases. Do not call broad clear or bump epochs during selected retirement. Retain cleanup custody on throws/refusal and whenever an older visible effect is still entered, even after nested global hide/removal. Preserve immediate global epoch/disposal revocation, ordinary non-reentrant behavior, and legacy output from stale selected cleanup. Add no lifecycle replay engine.
- [ ] **Step 6 — run meaningful Smoke B once the source is coherent.** Run the same two-test command with the appended controls under a finite outer timeout of 120 seconds, retaining argv, exact source hashes, TAP, stderr, exit and source-before/after hashes. All existing 46 cases and every appended case must pass with no skip/cancel/todo. A source test count or test-runner color does not stand in for the later complete population. If a new assertion fails, diagnose the actual owner/control before changing code; never weaken it to match a partial effect.
- [ ] **Step 7 — freeze the four-file source packet for non-author review.** Include actual before/after hashes, exact diff, original test-prefix/fixture changes, RED and GREEN receipts, the new API/parent obligations and a proposed commit description. Preserve every failed counterexample. Keep the immutable native wrapper and capture-body check in this packet. The independent reviewer must check guard reentry, cache transfer, false postguards, successor/null distinctions, symmetric legacy exclusion, nested lifecycle custody and final metadata reentry against the actual source. Distinguish this plan's static counterexamples from the resulting executed RED/GREEN fixtures. No association update, build or publication before this source review passes.
- [ ] **Step 8 — return the source-only result to root.** Report PASS/GAP on its exact bytes, all remaining dependency gates, and the canonical documentation delta proposed below. Root owns subsequent source association, generated admission, full population, publication and A2/coordinator receiving. Do not mark this cell or its source tests as whole-RLGWO completion.

## Separate parent admission, documentation and publication gate

After independent authored-source PASS, root should freeze a prospective association chained to the current `moon/initial-source-association.json` digest `0ae214d1f54fac0baaf1c80ec7682b2f1e4daf73e7bf735f0bf7bf23f82d6952`, retaining the immutable initial manifest and other protected source pairs. Change only the justified detail postimage and its builder association literal; bind the new native source through normal canonical generation. Independently receive that complete source/generated/pin candidate before publishing it.

Run the canonical native builder twice in one disposable tree, require the second pass to write/remove zero files, run V1 and exact association/pin guards, and run `moon-tests-cjs` under its existing 600-second bound plus `native-runner-contract` and the affected source consumers. The current 294-case Moon result belongs to the earlier subject; the new registered run's actual denominator must be derived from its receipts. The complete hosted qualification must follow exact reviewed publication. Never hand-edit generated host/worker/entries or loosen the expected-failure ledger.

The durable receiving update belongs to `docs/rlgwo-execution/r003f-pro-completion/MOON-COMPOSITION.md` / `.json` and the existing successor evidence directory. Add the new API/ownership dependency and exact source verdict to `SUCCESSOR-PLAN.md`; update the execution ledger truthfully. Add one dated source-only note under `IMPLICIT_STATES.md` **ISM-MOON-013**, linking the canonical contract, without promoting D/I/V status or duplicating the whole state specification. This is a source-state discovery; the registry's existing native/owner acceptance remains separate. No new AGENTS rule is justified.

Coordinate exact API/postimages with A2 #96, canonical-source/combined handling with R0035 #102, and retain the R0040 acquisition/PNG/raw-consumer boundaries. A2 must show its real parent uses the fixed outer receipt for the null case, the exact full selected object for ownership, direct `stage.commit(control)`, full support restoration, `withdraw` during abort and successor `write` during completion. Its original source predicate remains the authority for restored/current publication. The API by itself is not that joined implementation or native qualification.

## Stops, rollback and self-review

Stop the affected source cell if a correct result needs another renderer/parent variant, access to the private canvas, a new source clock/grace, broadened source acceptance, rewritten historical evidence or changed physical/visual criteria. Retain the failing fixture and return the exact gap to root. Unpublished candidate edits can be restored from their bound four preimages; published work needs a forward reviewed repair. Do not modify original branches or main.

Self-review: (1) All three filed semantics retain explicit APIs, owners and controls; O01–O18 are unchanged. (2) F1 has explicit proposed rules for shared selected/cleanup/legacy exclusion, fresh legacy identities and conservative custody across an unfinished outer effect, preserving ordinary lifecycle behavior without a replay engine. (3) F2 gathers callback-capable metadata observations before a private fence and publication; the actual legacy label consumer is tested. (4) The newly received edcb API is compatible and remains optional/uninstalled; fixed outer-mode retention and dual-withdrawal adapter obligations are explicit. (5) Original wrapper/capture/preimages/46 controls remain bound; generated admission is a later independent subject. These are proposed design remedies pending independent rereview and actual source controls, not executed fixes. Native timing, liveness, physical/experiential fidelity, failed measurement routes and owner acceptance remain unverified by this plan.

Plan v2 status: **PROPOSED FOR INDEPENDENT REREVIEW**. No product source, repository index/ref, generated artifact, application, browser or runtime was changed by the planner. Actual evidence here is source/issue receiving and exact binding, not execution of the proposed controls.
