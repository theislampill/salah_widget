# Exact-selection Moon ownership implementation plan

> **For agentic workers:** Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` for the one implementation cell below. This is a proposed source design under the existing IMPLEMENTAUDIT / RLGWO controller; root must receive an independent plan disposition before dispatch. No implementation is performed by this plan.

**Goal:** Let A2 observe, withdraw and retire the exact selected operation that owns the existing shared Moon detail canvas, including incomplete writes, without hiding a newer successor or renewing source authority.

**Architecture:** Keep the canvas and its authority in `startMoonDetail`. Add a private WeakMap keyed by the exact selected-composition object and one active output-attempt record. Controlled writes claim that record inside the callback, before a fallible visible effect; pure observations read only those private records. The native handle forwards the three new operations without presenting or recapturing anything.

**Tech stack:** Existing JavaScript owners, Node `node:test`, the existing VM/DOM/clock fixture, and the existing canonical Python build/admission pipeline. No package, launcher, browser or runtime service is added.

**Spec:** A2's filed [#140/7254897967](https://github.com/theislampill/salah_widget/issues/140#issuecomment-7254897967), retained byte-exact as `moon-ownership-inputs/filed-request-7254897967.md` (3,758 bytes, SHA-256 `a6d1ac77c1c3088327d5daee6be572ed8458cef64e72cf6fe619df7967aa43aa`), plus the existing `docs/rlgwo-execution/r003f-pro-completion/SUCCESSOR-PLAN.md` and `MOON-COMPOSITION.md`. `moon-ownership-bindings.json` binds the actual inspected inputs and proposed file scope. The peer request is an additional integration requirement, not a retroactive defect verdict on the scoped selected writer.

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

At the actual checked A2 branch `pro/successor-r002f-a2-20261129`, head `bb13ad870ae2a8d2fee38d94620783f265171e99`, the published component remains `794bcfc4…`. Its real control exposes `write`, `restore` and `withdraw` with distinct phase/guard semantics. Its actual preview/refined files still call two-argument Moon compose and legacy `solarPublication.publish`. No selected V3 parent module was present in the inspected directory. The filed V3 parent-review claim and planned publication are preserved as peer statements; this plan does not invent that source or claim it is installed. Receiving its eventual exact calls is a later A2/root join.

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

Use one `WeakMap` for known selection states and one active-output reference. Each selected commit attempt has a fresh private object identity, even when the same selection is reused for an eligible predecessor restoration. A known state points to its latest attempted output and its retired disposition. Preparing a stage registers the selection if necessary but does not replace an existing attempt, claim the canvas, reset retirement, or invalidate the predecessor cache. Keep any legacy output as a private sentinel distinct from every selected attempt.

The first accepted callback claims the exact attempt **before** its fallible visible action. Each actual action sets `touched:true`, `complete:false` and invalidates `last` before invoking the DOM/canvas setter. If the parent never invokes the callback, the predecessor's ownership and cache remain unchanged. A true-returning parent that never invokes its callback does not succeed.

Before acquiring the control method, capture the expected active-output identity. Inside every callback, recheck that identity, the exact selected-state/latest-attempt identity where applicable, the stage's cheap private material/epoch/disposal conditions, and that no owned visible effect is already in progress. Do not rerun costly selection, geometry or clock observations after the parent's final eligibility check. Before later stage effects the expected owner is this same attempt. A reentrant guard that installs a successor must cause the old callback to return false without touching it.

Keep a narrow in-flight-effect guard around an entered selected/cleanup visible mutation. Nested selected commit or cleanup cannot start another canvas mutation while that effect is executing; a refused stage is still consumed. Release this guard in `finally`, but never release the output owner there. This prevents a synchronous setter callback from installing a selected successor inside an older owned hide. After the callback and after the parent's return, verify the expected attempt again. Propagate the exact thrown value. A callback whose private fence refused must not be treated as success even if a malformed parent ignores that false value and returns true.

Retain the existing active/called latch: one synchronous invocation per effect, no duplicate write, and a retained callback becomes inert immediately when the parent method returns or throws. Capture each required control method once per API/commit attempt, retaining its receiver; missing or malformed methods refuse, with no fallback to another method. Stop on any result other than strict true. Refusal is not rollback.

On a selected cache hit, the guarded no-op must claim a fresh exact attempt. It does not perform a DOM write or invalidate unchanged pixels. Only after the parent returns strict true and the attempt is still active may it become complete and increment `stat.skips`. A postguard failure leaves the new exact selection owning incomplete cached output with `touched:false`; cleanup must consider `owned`, not only `touched`. This preserves cache reuse while preventing an outgoing selection from retaining ownership merely because no pixel repaint was needed.

Complete a normal selected attempt only after every existing per-effect guard and `published()` return, with a final cheap exact-attempt fence. No metadata step may mark a superseded attempt complete. Preserve the existing source and pixel-cache checks, native backing correction and per-stage `used` latch.

### Existing lifecycle coexistence

- **`adopt`:** retain the existing epoch/cache/material behavior. It can expire source eligibility without erasing the still-present output's cleanup record. Successful material adoption alone is not a selected-canvas owner transfer.
- **Legacy omitted compose:** preserve its ordinary visual, return and adopting behavior. Immediately before an actual legacy visible mutation, mark output custody as legacy and invalidate any selected visible-cache claim. Do not mark a selected owner displaced merely because a legacy call began or read state; a pre-write failure must leave its custody intact. A selected cleanup must refuse the legacy sentinel. `clearFor` remains the legacy label API and must not be used by the new A2 selected parent.
- **Global `clear`:** preserve its unconditional runtime/lifecycle role and existing epoch increment. Invalidate caches and mark an active selected attempt incomplete before its fallible visibility setter. Release/mark retired only the exact captured attempt after successful hiding; preserve it on a throw. Do not erase a newer output from cleanup bookkeeping. This global lifecycle operation remains distinct from selection-specific cleanup.
- **`dispose`:** preserve normal idempotence/removal. Successful clear/removal releases the old selected output. If the existing fallible clear throws before removal, the exact observation/cleanup methods must still reach the captured inner record; the new wrapper methods must not gate cleanup on `retired`, `disposed`, visibility or source currentness. They may never act on another runtime's canvas. This does not claim to repair every pre-existing disposal-unwind failure.

This is synchronous source custody, not an atomic DOM transaction or a sandbox for arbitrary hostile setters. Already executed effects cannot be undone by a postguard refusal. The parent still owns full support restoration/withdrawal and every non-Moon layer. Tests must prove the stated fences; they must not claim that a synthetic callback proves native event-loop or pixel behavior.

## Review focus

These five conditions are mandatory test owners in the cell, not deferred generic edge cases:

1. **Same bytes, different selection:** a guarded cache hit must transfer ownership even with zero pixel writes; test O06/O07.
2. **Source expiry with retained custody:** cleanup must use `withdraw`, with currentness/clock/geometry accesses trapped; test O03/O04.
3. **Partial visibility effect and postguard failure:** cleanup custody must exist before a setter can throw and must survive failure; test O05/O14.
4. **A successor appears during guard acquisition/invocation:** recheck private identity inside the old callback, including same-renderer and same-selection fresh attempts; test O10/O15.
5. **Callback misuse and lifecycle changes:** duplicate/late callbacks, clear/adopt/dispose and unknown keys must not create completed output or lose the real owner; test O12/O13/O16/O17.

## One independently testable implementation cell

### Task 1: exact selected-output custody and controlled retirement

**Files to modify:**

- `moon/src/moon-detail.mjs`: private selected state, pure observation, cleanup/retirement, selected/cache ownership transitions and necessary lifecycle accounting.
- `moon/src/moon-native.mjs`: three narrow forwarding methods beside the unchanged compose/capture methods.
- `moon/tests/r003f-composition.test.cjs`: append the ownership controls using its actual-inner/runtime rig. Preserve the existing 34 controls and their assertions; only extend the fixture when an additional controlled seam is needed.
- `moon/tests/r003f-compose-transport.test.cjs`: append exact forwarding/purity/retired-handle controls. Preserve the existing 12 controls.

No new test path is needed: both instruments already belong to `moon-tests-cjs`. Do not create a second command or change the registry merely to register existing modified instruments. Evidence and the later canonical receiving documentation belong to the existing R003F execution/evidence locations, not a new project plan hierarchy.

**Interfaces consumed:** existing exact selected object, inner capture token, `stage.commit(control)`, A2 `control.write`/`control.withdraw`, and the current source-controlled rig. **Interfaces produced:** the three signatures and observation schema above, forwarded by `window.SalahMoonDetail` without acting capture.

- [ ] **Step 1 — verify preimages and take bounded Smoke A.** Recompute the four edited-file bindings, the 185-byte wrapper and the unchanged native capture body. Run the current two-test command below once. The historical subject has 46 controls; record the actual result and keep any discrepancy open. No build or admission rebind occurs yet.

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

These are test scenarios; parameterized cases may increase the actual test count. Do not predeclare a future PASS denominator. Minimal assertions for the core new behavior are:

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

- [ ] **Step 3 — implement the private record and pure query.** Add the WeakMap/active-attempt/sentinel data and the exact observation shape. Register only successfully prepared selected stages. Add the three forwarding methods without editing the 185-byte compose wrapper or the native capture method. Make unknown observation effect-free and protect all records from external mutation.
- [ ] **Step 4 — integrate claims into existing selected writes and cache hits.** Claim inside the accepted callback before fallible effects, keep method/receiver and active/called semantics, add cheap identity/in-flight fences, and set completion only after the last strict postguard. Preserve the current costly-observation-before-final-guard order and all existing source-currentness checks.
- [ ] **Step 5 — implement the two guarded cleanup operations and lifecycle accounting.** Follow the exact `withdraw` versus `write` distinction and the explicit detail/null successor cases. Do not call broad clear or bump epochs during selected retirement. Retain cleanup custody on throws/refusal and preserve legacy output from stale selected cleanup.
- [ ] **Step 6 — run meaningful Smoke B once the source is coherent.** Run the same two-test command with the appended controls under a finite outer timeout of 120 seconds, retaining argv, exact source hashes, TAP, stderr, exit and source-before/after hashes. All existing 46 cases and every appended case must pass with no skip/cancel/todo. A source test count or test-runner color does not stand in for the later complete population. If a new assertion fails, diagnose the actual owner/control before changing code; never weaken it to match a partial effect.
- [ ] **Step 7 — freeze the four-file source packet for non-author review.** Include actual before/after hashes, exact diff, original test-prefix/fixture changes, RED and GREEN receipts, the new API/parent obligations and a proposed commit description. Preserve every failed counterexample. Keep the immutable native wrapper and capture-body check in this packet. The independent reviewer must check guard reentry, cache transfer, false postguards and successor/null distinctions against the actual source. No association update, build or publication before this source review passes.
- [ ] **Step 8 — return the source-only result to root.** Report PASS/GAP on its exact bytes, all remaining dependency gates, and the canonical documentation delta proposed below. Root owns subsequent source association, generated admission, full population, publication and A2/coordinator receiving. Do not mark this cell or its source tests as whole-RLGWO completion.

## Separate parent admission, documentation and publication gate

After independent authored-source PASS, root should freeze a prospective association chained to the current `moon/initial-source-association.json` digest `0ae214d1f54fac0baaf1c80ec7682b2f1e4daf73e7bf735f0bf7bf23f82d6952`, retaining the immutable initial manifest and other protected source pairs. Change only the justified detail postimage and its builder association literal; bind the new native source through normal canonical generation. Independently receive that complete source/generated/pin candidate before publishing it.

Run the canonical native builder twice in one disposable tree, require the second pass to write/remove zero files, run V1 and exact association/pin guards, and run `moon-tests-cjs` under its existing 600-second bound plus `native-runner-contract` and the affected source consumers. The current 294-case Moon result belongs to the earlier subject; the new registered run's actual denominator must be derived from its receipts. The complete hosted qualification must follow exact reviewed publication. Never hand-edit generated host/worker/entries or loosen the expected-failure ledger.

The durable receiving update belongs to `docs/rlgwo-execution/r003f-pro-completion/MOON-COMPOSITION.md` / `.json` and the existing successor evidence directory. Add the new API/ownership dependency and exact source verdict to `SUCCESSOR-PLAN.md`; update the execution ledger truthfully. Add one dated source-only note under `IMPLICIT_STATES.md` **ISM-MOON-013**, linking the canonical contract, without promoting D/I/V status or duplicating the whole state specification. This is a source-state discovery; the registry's existing native/owner acceptance remains separate. No new AGENTS rule is justified.

Coordinate exact API/postimages with A2 #96, canonical-source/combined handling with R0035 #102, and retain the R0040 acquisition/PNG/raw-consumer boundaries. A2 must show its real parent uses the fixed outer receipt for the null case, the exact full selected object for ownership, direct `stage.commit(control)`, full support restoration, `withdraw` during abort and successor `write` during completion. Its original source predicate remains the authority for restored/current publication. The API by itself is not that joined implementation or native qualification.

## Stops, rollback and self-review

Stop the affected source cell if a correct result needs another renderer/parent variant, access to the private canvas, a new source clock/grace, broadened source acceptance, rewritten historical evidence or changed physical/visual criteria. Retain the failing fixture and return the exact gap to root. Unpublished candidate edits can be restored from their bound four preimages; published work needs a forward reviewed repair. Do not modify original branches or main.

Self-review: (1) All three filed semantics have an explicit API, owner and test set. The same-renderer/cache and partial-effect cases are not reduced to labels. (2) Native/unavailable is explicitly parent-declared from its fixed outer capture; its actual V3 adapter is still a receiving dependency, not invented here. (3) Pure observation reports component custody, never eligibility; partial/expired output retains cleanup while source-current checks continue to gate publication. (4) The original wrapper/capture/46 controls remain bound, and generated admission is a later independent subject. (5) Source-controlled reentry/DOM doubles establish only the stated synchronous boundaries. Native timing, liveness, physical/experiential fidelity, original failed measurement routes and owner acceptance remain unverified by this plan.

Plan status: **PROPOSED FOR INDEPENDENT REVIEW**. No product source, repository index/ref, generated artifact, application, browser or runtime was changed by the planner. Actual evidence here is source/issue receiving and exact binding, not execution of the proposed controls.
