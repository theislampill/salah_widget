# V3 API delta: guarded publisher-state observation

**Status: disabled, uninstalled source/API proposal awaiting fresh non-author review.**

This is the current incremental contract for the V3 parent. It carries forward every V2 lifetime-ownership rule and adds the bounded admission repair for PR2. The complete selected payload, original clocks, direct Moon control, support, host-effect, recovery and capture obligations remain in the unchanged [V1 API and host plan](history/parent-proposal-v1/API-AND-HOST-PLAN.md). The preserved [V2 delta](history/parent-proposal-v2/API-DELTA.md) records the preceding proposal. Where publisher admission is concerned, this V3 file is the current proposal; the older records retain their historical meaning.

The candidate is `proposed/real-sky/native-composition-selection.mjs`, SHA-256 `f8c8250a003834b827ec7dae114cec1d77909f913f6aa1d0ac6b8c252d325b59`. Its publisher remains the actual `NativeSolarMaskPublication` in `native-composition.mjs`, SHA-256 `794bcfc44694a75f8d7171b7efc70ff11134a706a259b5191674b6d6023d00e1`.

## Construction and permanent publisher ownership

```javascript
const parent = new NativeCompositionPublication({
  card,
  publication: thisRendererSolarPublication,
  owner: rendererInstance,
  registered: originalExactInstancePredicate
});
```

One successful parent constructor acquires the exact publisher object for that object's lifetime. Reusing the renderer token or supplying another card does not permit another parent. Both actual pinned hosts create separate publishers for their renderer instances; future installation must retain that topology.

| Construction condition | Observable result |
|---|---|
| Publisher already acquired successfully by any parent | Throw `TypeError` with `code === 'NATIVE_COMPOSITION_PUBLISHER_OWNED'` before reading any publisher property or method. |
| Unacquired publisher reports `disposed === true` | Throw `TypeError` with `code === 'NATIVE_COMPOSITION_PUBLISHER_DISPOSED'` before acquiring methods. |
| A required method acquisition throws or fails validation | Preserve that error; remove only this failed constructor's provisional claim. |
| A disposed-state or method getter reenters construction with that publisher | Refuse the nested constructor with the owned-publisher error. |
| Construction succeeds | Keep the claim permanently through cancellation, withdrawal, unregister, cleanup, publisher disposal and disposal failure. |

An already owned publisher still gets the owned error if it later becomes disposed. There is no new parent `dispose()`, transfer, ownership reset or reuse method. A replacement renderer gets a new publisher. A constructor that throws returns no usable parent; a failed acquisition may be retried after its actual input is corrected. Catching an owned error does not authorize direct use of another parent's publisher.

The V3 source change does not touch the constructor. Existing O02–O10 and B02–B07 controls retain their construction, rollback, disposal and distinct-publisher observations.

## Admission and `busy`

`stage(input, ready, onError)` keeps its signature and existing custody rules. It returns `false` before reading `input` when its admission observation is busy. A disposed publisher remains an explicit pre-input refusal.

The admission observation now has this bounded order:

1. Check the parent's private reading, pending and cleanup state, together with the shared card's reservation and cleanup set. An existing blocker returns `true` immediately.
2. Set the existing private reading guard before accessing the publisher's `disposed`, `pending` and `cancellationPending` properties. The existing short-circuit order is preserved.
3. While that observation is in progress, reentrant same-parent `busy` returns `true`, and reentrant same-parent `stage()` returns `false` without reading its input or capture.
4. If the publisher observations allow admission, check the parent's pending/cleanup state and the shared card's reservation/cleanup set again. A nested withdrawal, cleanup failure or distinct-publisher operation may have changed them during a getter.
5. Clear the private reading guard in `finally`, including when a publisher getter throws.

This applies to direct `parent.busy` queries as well as the query made by `stage()`. A direct query can briefly make reentrant queries report busy; it acquires no new input, capture or publisher resource. The guard is internal and synchronous. It adds no clock, timeout, retry loop, global preparation lock or lifecycle state.

On a successful `busy === false` result, the existing `stage()` body sets its ordinary input-reading guard before it accesses caller input. Between those two guards it reads only private state and the internal card slot. No caller-owned callback or publisher observation runs in that gap.

### Exceptions and nested recovery

A publisher getter that throws still propagates its exact error from either `busy` or the pre-input admission query in `stage()`. The temporary reading guard is cleared, and the refused call has acquired no input custody. A later call may proceed if the actual publisher state and existing parent/card obligations permit it. This does not make throwing accessors a host feature or change the existing error/capture rules after input acquisition.

A successful nested withdrawal can finish while `busy` is observing state and before the outer call acquires input. If no blocker remains, the outer call may subsequently admit a new stage. An idle withdrawal or cancellation similarly operates on work that already exists; this patch does not make it cancel a future, not-yet-admitted stage.

If nested withdrawal retains a recovery reservation or private cleanup, the outer stage is refused before input. The appropriate owning `retryRecovery()` or `retryCleanup()` remains responsible for that work. The final recheck includes cleanup and reservations left by another parent with a distinct publisher on the same card. It does not take over that parent's receipt or capture.

`busy === false` is still not a substitute for the original registration, source-currentness, clock and expiry predicates. Those are preserved at their original boundaries.

## Withdrawal, cleanup and renderer retirement

The algorithms and method signatures below are unchanged:

- `withdraw()` completes owned visible withdrawal or retains its reservation for `retryRecovery()`. A true result may coexist with unfinished private capture cleanup.
- `retryCleanup()` drains retained private capture releases. The shared-card cleanup set continues to block new admission, including a parent with a distinct publisher.
- Once visible custody and private capture custody are drained, the renderer may use its existing publisher-disposal path. A thrown publisher surface disposal remains that renderer's retry obligation.
- A disposed publisher cannot admit a new stage through its old parent. Changing public fields to resurrect a disposed publisher is outside the supported API.

The parent does not call `publication.dispose()` automatically. Successful visible withdrawal does not certify completed resource disposal. Keep retained receipt/recovery/cleanup obligations intact through renderer retirement.

## Supported sharing and host installation

Parents with **distinct publishers** may still share a card under the existing reservation, support and cleanup rules. This repair guards one parent's admission observation; it does not prohibit another distinct publisher from staging where the existing shared-card protocol permits it. P09, O09, B06, F06 and F07 retain or exercise those paths using the actual pinned publisher implementation.

Publisher identity is exact object identity within the imported parent module instance. Cooperating hosts must use the same canonical parent module and the actual publisher, rather than separate wrappers/proxies over one resource. Direct external publisher mutation is not coordinated by the ownership map. At eventual host installation, existing cancellation/disposal paths must be received through the parent withdrawal/retry sequence before final owned resource disposal; an unreceived raw publisher `cancel()` can still invalidate a receipt outside parent control.

Root reports that the separate host-integration planner found duplicated preview/refined IIFE copies in the actual builder path. That is a later installation dependency, not a change made or qualified by this V3 packet. The module-local maps in this proposal do not coordinate separate module instances. The installation owner must establish one canonical parent module instance across cooperating hosts and qualify the actual built topology before relying on shared-card or publisher coordination.

Reuse one parent and one publisher for the renderer lifetime. The prepared preview handoff remains preparation. Refined cache-skip still requires a transaction for its actual visible effects. Each visible effect retains its control call and pure support/retirement observations, including same-owner shared-canvas replacement. Original clocks, the specifically scoped preview 200 ms foreground limit, optional diffuse handling, full selected payload, source authority and once-applied return factor all remain unchanged.

No actual host is changed by this proposal. Fresh non-author review of these exact bytes precedes any root adoption decision. Canonical Moon, cloud-operator and actual host joins, native/browser behavior, physical fidelity, experiential fidelity and owner acceptance remain separate duties under their existing owners.

## Evidence boundary

PR2 and F01–F08 use explicitly installed source/API accessors or controlled effect failures. The actual canonical publisher initializes `disposed` and `pending` as data fields; its existing `cancellationPending` getter reports its cancellation record. These tests demonstrate admission/custody behavior under injected calls. They do not establish an actual-host occurrence rate, naturally occurring failure, native result or visual result.

The exact original Q06 program and its failed results are retained. V3 keeps the revised explicit alias refusal; it does not convert the old two-parent-one-publisher test into a pass.
