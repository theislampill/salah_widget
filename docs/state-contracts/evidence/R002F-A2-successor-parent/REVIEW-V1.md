# Parent proposal V1 — independent source review

## Disposition: GAP-REVISE — one admitted-API ownership finding

The five concrete defects in the recovered parent are addressed by this candidate in the reviewed source and directed source controls. The unchanged retained control population independently reproduces **before 2 PASS / 23 FAIL** and **proposed 25 PASS / 0 FAIL**. A fresh six-case adjacent population produces **5 PASS / 1 FAIL**, identifying one additional parent ownership gap, **PR1 / Q06**. These results are preserved together; the 25 controls do not imply 25 old product defects, and their pass does not replace the fresh failure.

PR1 concerns two parent instances accepted with one shared publisher. It is a source/API case. The pinned actual preview and refined hosts create separate publisher objects, so this review does **not** claim they currently execute the failing topology. A narrowly enforced exclusive-publisher contract can resolve the admitted-API gap without changing the frozen publisher, or the author may implement correct shared-publisher coordination. The author and root own that choice; this reviewer changed no candidate or canonical code.

This is an independent review by a worker who did not author the parent proposal or its 25 controls. The worker authored separate nonblank witness instrumentation; that prior work supplies no parent qualification. No browser, server, shared lock, network request, installation, source publication or audit lifecycle action was performed. No native/S1, physical, human, appearance or acceptance claim follows.

## Exact received subject and execution custody

| Item | SHA-256 |
| --- | --- |
| Original parent proposal manifest | `a4424021629332ded309a5b668f185b24255b0d574810070db479adb248140e2` |
| Proposed parent selector/coordinator | `25f8ea86b3886160765e7fc72b56bf983129869a589f6847eb66209e6f9c215b` |
| Recovered parent retained as before | `2687dd6f9d40c25102aa04552cd1fb4d6195be6301ff3674136cbcd63ba77ff9` |
| Unchanged publisher/cloud helper | `794bcfc44694a75f8d7171b7efc70ff11134a706a259b5191674b6d6023d00e1` |
| Unchanged 25-case author control program | `220d9e0bdccec51cb68e7a1fef5c1a0c2134f328827530d52cf2fa094de30b29` |
| Recovered receiving manifest | `80899649a26321474682feae463a2912660f72c5855a2b99fbea99d743baf845` |
| Actual Node executable | `acbe4b8d9153b841ed0697cbfc4f93e767386620edb745ab9358306c0a6f31aa` |

The proposal has **54 listed members totaling 754,026 bytes**. Every size/hash and the exact member census matched before execution. A byte-identical small copy is in `subject/`; source controls target its actual before/proposed modules and their adjacent unchanged publisher. The original sealed packet was not used as an output directory. The recovered receiving report and its manifest are retained under `receiving/`. This preserves source custody without copying a large asset tree or fetching history.

The review read the full author report, API/host plan, candidate module, retained 25-case controls, recovered receiving report and the actual publisher protocol. It checked the consumer field requirements and affected host paths in the pinned source snapshots. The Moon consumer under the historical V2 proposal is interface evidence only. This packet does not contain a newly received canonical repaired Moon publication; no claim about such a publication is made.

## PR1 / Q06 — pending-resource cancellation crosses parent ownership

### Admitted sequence and observation

The constructor at candidate lines 215–219 accepts two coordinators with the same card and publisher. There is no exclusive-publisher check. In the failing control, A completes normally and all original source/registration predicates remain true. B then prepares a different asynchronous mask on that same publisher; B has not committed a visible transaction.

B's `withdraw()` selects no active entry because the shared card's active entry belongs to A (line 373). It nevertheless creates a pending-only reservation, skips visible withdrawal because its own `entry` is null, and invokes captured `s.cancel()` at line 387. The unchanged publisher's `cancel()` intentionally clears `completed` and `displayed` at lines 295–304. That cancellation has a wider effect than B's pending-only parent ownership.

| Observed value after B withdraws | Actual result |
| --- | --- |
| B withdrawal return | `true` |
| A withdrawal callback calls | `0` |
| B pending capture release count | `1` |
| Modeled visible display | `A` |
| A parent still names original receipt | `true` |
| Original receipt status | `complete` |
| Original receipt currentness | **`false`** |
| Shared publisher completed receipt present | **`false`** |
| B busy | `false` |

Thus B reports its withdrawal complete after revoking A's publisher currentness without withdrawing or recovering A's still-visible model. This is not a pixel fixture failure, a new clock, a malicious currentness predicate, a direct call to publisher.cancel by the test, or a thenable writer. The ordinary parent APIs and actual unchanged publisher produce the result. A model cleanup through A occurs only **after** the exact observation is saved.

The canonical host snapshots narrow practical scope: preview line 26 and refined line 83 separately instantiate `NativeSolarMaskPublication`. The failing sharing topology is accepted by the proposal's general API but is not asserted to exist in those installed hosts. The report does not convert this control into an observed product/native failure.

### Required disposition

Resolve publisher ownership before admitting the general parent API. One bounded option is an explicit, enforced exclusive publisher owner that refuses a second incompatible coordinator before it can acquire preparation/cancellation custody. Another is coherent shared-publisher coordination that preserves or properly transfers the exact completed owner during pending-only cancellation. Merely documenting separate current host objects does not make the presently accepted alias safe. The unchanged publisher can remain unchanged.

Retain the failed original Q06 and add a directed control for the chosen contract. If the chosen contract rejects alias construction/admission, test that explicit rejection and unchanged foreign state; do not reinterpret an arbitrary thrown exception in this original test as a successful cancellation.

The full machine-readable finding is `finding-PR1.json`. The fresh program is `adjacent-controls.test.mjs`, SHA-256 `f023ba16ffd3787d318f2bd4573590d0e0a9d82eb6eccd717b2ce556c119d41d`. Actual observations SHA-256 is `d42cb91817b85147146a21758037dab8c1275a539757d535787c36426371ff49`; actual TAP SHA-256 is `b772b004e0c1e9aad0bd650e46249bf24b26572178b21071ddc90731538c4644`. The run exits **1** with Q06 failed. No failed output was removed or rescored.

## Original receiving defects: separate dispositions

| Received defect | Candidate source and independently rerun evidence | Present scope |
| --- | --- | --- |
| PRX-01: a second capture revives an old frame predicate | `captureNativeSelectedFrame` creates a fresh frozen wrapper closing over the call's `observe`; numerical payload cache is separate. P01 verifies old false remains false while the fresh selection is true. | Addressed in source/control scope. |
| PRX-02: incomplete selected fields/exposure admitted | `selectedPayload` validates dimensions, required linear/background alias/stellar fields, exact channel lengths, finite nonnegative values and finite positive bounded exposure. P02/P03/P23 cover required/optional fields, copy isolation and field-observation ordering before original eligibility. | Addressed for actual consumed requirements; immutable-consumer contract remains explicit. |
| PRX-03: Moon commit receives no real effect control | Ordinary commit directly invokes the captured `moonStage.commit(control)`. Recovery constructs an original-owning, predecessor-current frozen adapter and passes it directly. P04/P08/P09/P11/P16/P24 discriminate expiry, same/cross-publication recovery, thenables and withdrawal reentry. | Addressed for coordinator/control transport with modeled peer stages; canonical repaired Moon remains unreceived here. |
| PRX-04: same-owner completion bypasses retirement | Completion now invokes actual predecessor retire/retired callbacks for same-owner replacement. Support unions survive partial failure and restoration. P05/P06/P07/P10 require retirement, preserve successor model pixels, restore candidate-only damage and withdraw when restoration observation fails. | Addressed for declared support and truthful callbacks; actual host coverage is still an implementation obligation. |
| PRX-05: fallback identity ignores replaced nodes | Validation re-resolves photo/group/features/disc/card/cloud and compares captured identities, geometry, destination dimensions and parent/connection state. P17 rejects equal-geometry photo/cloud replacement and destination reparenting. | Addressed in source/model controls; no native rendering result. |

The original receiving review's additional static completion/cleanup obligations were also examined. Complete callbacks are explicitly bookkeeping-only; the parent checks receipt currentness before and after them. Capture cleanup retains actual private canvases, retries interrupted releases and returns a cleanup retry handle when preparation and cleanup both fail. Parent cleanup reservations block admissions across the shared card. These are source mechanisms with modeled verification, not proof that future adapters declare or mutate every real effect correctly.

## Currentness, acquisition, recovery and support assessment

### Original eligibility and callback acquisition

Selected field/reference observations precede the original predicate. Parent effect currentness orders Moon/current source observations before its final original host eligibility and cheap exact identity fences. No new clock, tolerance, expiry, lease or timestamp is introduced. Public handles are frozen views; mutable phases and reservations remain private in WeakMaps/private state. Callback methods are acquired once through `Function.prototype.bind.call`, avoiding a function-owned bind override.

The fresh Q01 control exercises a retirement-method getter that reenters abort before outer completion. The actual predecessor is restored, the candidate is aborted, the outer completion returns false and no extra retirement runs. This confirms the phase/reservation recheck after callback acquisition for that concrete path. It does not generalize to arbitrary hostile host code or grant host callbacks permission to mutate outside supplied effect controls.

### Direct Moon and restoration

The ordinary writer directly passes publisher control, which preserves per-effect before/after guards. The restoration adapter retains exact `owns`, uses the original predecessor frame/capture/host predicates for `current`, and routes writes through the publisher restore channel or the owned withdrawal channel for cross-publication recovery. Actual effect return values pass through; thenables are rejected rather than converted into true. Partial writes and failed post-effect predicates remain recoverable evidence. Withdrawal reentry stops later recovery effects in P24.

Moon stages in these tests are explicit deterministic contract fixtures. They are not the unpublished final peer implementation. The historical Moon proposal proves a consumer/interface shape but does not provide the currently required direct-control implementation qualification.

### Same-owner retirement and the support ledger

A host supplies a nonempty copied support list with exact surface identity, space and finite positive bounds. The coordinator automatically adds the already-prepared Moon stage's device bounds under the captured presenter identity; it does not remeasure the peer canvas. Candidate, predecessor and recovery-stage support are conservatively joined. An eligible restored predecessor retains the combined support for later retirement.

P06 demonstrates the declared same-canvas policy using a pixel-array model: the predecessor removes only residual old support, preserving new successor values. P07 demonstrates candidate-only damage beyond the old prefix is carried into restoration. P25 confirms old/new prepared Moon bounds survive recovery. The fresh Q04 negative supplies malformed prepared bounds and a first release failure: no visible writer runs, the capture cleanup remains owned, another parent is blocked, and explicit cleanup retry releases the same capture before admission reopens.

These controls prove coordination of supplied records and callbacks. They do not prove that a real host declares all affected pixels, that the historical peer's stage bounds cover its actual display, or that a callback returning true corresponds to genuine DOM/Canvas retirement. Those remain explicit obligations in the API/host plan and require actual integration evidence.

### Cancellation liveness and private cleanup

Prepared cancellation aborts the candidate without cancelling the publisher's completed predecessor. Pending decode cancellation marks the candidate revoked and waits for its existing readiness/error callback; it intentionally returns false until that callback settles. There is no new timer or guaranteed readiness deadline. Hosts must still enforce their original visibility/target/expiry policy and may request immediate lifecycle withdrawal of their own support. The original P19 control verifies the pending callback path.

Fresh Q02 verifies a late cancelled decode cannot revoke or release a subsequent completed selection. Fresh Q03 makes private image cancellation throw once. The reservation and captures remain held, admission is closed, and retry completes the private stop without replaying the already completed visible withdrawal. Fresh Q05 verifies both stale exact receipt and entry withdrawal handles refuse to clear a completed successor.

PR1 is the remaining ownership exception: pending-only immediate withdrawal assumes captured publication.cancel is confined to this parent, which is false when another admitted parent aliases that publisher. The separate current host publishers make exclusive ownership a plausible narrow contract; enforcement and its directed receipt remain the author's work.

## Actual consumer requirements and honest array limits

The source requirements agree with the pinned consumers:

- `linear` feeds refined tail encoding and preview preparation.
- `skyBackgroundLinear ?? backgroundLinear` feeds native calendar and Moon composition.
- `stellarLinear` is directly consumed; the basic preview legitimately supplies a zero-valued actual stellar field.
- `diffusePhysicalLinear` is optional in the native calendar loop and Moon sampler, and is absent from the basic preview. V1 preserves this absence; requiring or fabricating diffuse data would be incorrect.
- Shared exposure must be finite and positive, within the actual `nativeInverseCode` bound.
- Preview blending changes the atmospheric field and exposure and uses the selected stellar metadata. The parent seam must receive the complete `blend?.result ?? next`; the actual host adapter has not yet been installed.

`structuredClone` isolates copied fields/metadata from producer objects, and wrappers are frozen. Typed-array elements and nested metadata remain mutable JavaScript objects. Cached-source currentness checks references and top-level keys, not in-place numerical or nested mutation. P03 proves copy isolation, **not** element-level immutability or detection of a forbidden later mutation. The author report states this limit accurately. Read-only producer/consumer ownership and no mutating diagnostic exposure are therefore explicit integration preconditions. This review does not demand repeated full-array hashing or pretend `Object.freeze` enforces typed-array elements.

## Host plan and qualification boundaries

The API/host plan enumerates real pending effect families: preview base/image and visibility/ready classes; refined images, visibility/composed class and cache-skip effects; mask styles; first-paint retirement; Moon shared support; optical rain columns/drop attributes; scrim/palette styles; outgoing owner cleanup; staged refined-to-preview handoff; and clear/replacement/disposal. Each real synchronous mutation needs a separate control call. A multi-style helper cannot become atomic by placing it inside one outer callback.

These are **installation obligations**, not installed or qualified implementations. The reviewed module is disabled/uninstalled, the proposed patch is against a recovered module rather than a complete canonical installation, and no capability flag was enabled. The actual default unequal-axis cloud case remains refused with no research backend installed. The original foreground budget remains limited to existing scoped paths; no universal refined 200 ms rule is introduced. Original source/receipt/accepted-UTC/outgoing/shortened-cutoff/return predicates remain caller-owned. Cloud display weight is metadata; the selected return factor is separate and applied once to each derivative of the same source.

No actual selected-sample producer, gain-one equality, canonical repaired Moon join, full host installation, browser operator or native/physical/human gate is received by these source controls. The root's separate nonblank run is outside this review and was neither executed nor consumed as evidence here.

## Executed populations and output identities

| Execution | Counts | Exit | Actual stdout SHA-256 |
| --- | --- | ---: | --- |
| Unchanged 25 controls / recovered before module | 2 PASS / 23 FAIL | 1 | `2e4499c984952e6105583ea497e54d1b59597276020a6cb7d7e9bb1224566ec5` |
| Same unchanged 25 controls / proposed module | 25 PASS / 0 FAIL | 0 | `e05afdd5568aff98b34cc00c2adc0ce1c5c4b24d1ccc31f551c5c9c8df7605d5` |
| Fresh six adjacent controls / proposed module | 5 PASS / 1 FAIL, Q06 | 1 | `b772b004e0c1e9aad0bd650e46249bf24b26572178b21071ddc90731538c4644` |

All runs used the pinned Node executable, 128 MiB old-space cap, serial Node tests and a 45-second external process bound. No timeout, cancellation or skip occurred; all stderr streams were empty. Each actual command, candidate/publisher/test/runtime hash, exit, elapsed time and output digest is retained in `controls/*-run.json`. Original author outputs remain in the unchanged `subject/` packet. The source tests import the actual candidate and actual publisher; the implementation is not copied into the fixtures.

## Final receiving disposition

**GAP-REVISE for PR1**, with the original five repaired-defect dispositions and all successful controls preserved. The next bounded step is the author's chosen publication-ownership repair or explicit enforced admission restriction, followed by a separate exact review of that revision and its targeted controls. No canonical/product mutation, broad test expansion or browser attempt is needed to resolve this source/API gap.

The final stability record binds the untouched original packet, its private byte-identical copy, the unchanged dependencies and actual control outputs. This review is evidence for root's receiving decision only; it supplies no deployment, installation, native qualification, acceptance or audit lifecycle authority.
