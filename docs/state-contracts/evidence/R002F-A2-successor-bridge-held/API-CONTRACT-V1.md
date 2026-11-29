# Optional A2 bridge and host-input adapters — V1

**Status: unreferenced source proposal for separate independent review.** These two modules are not imported by current hosts or the builder. No selected gate, backend, Moon join, product output or generated topology is installed or qualified here. The author has no adoption/activation authority.

## Exact basis and source ownership

`INPUTS.json` binds the unchanged copied dependencies, the `bb13ad870ae2a8d2fee38d94620783f265171e99` / `bbf39d18cae8399c8813636f4f026910e3c03674` planning base, and sealed parent/host plan `ebc3b68bf26979e34477728b65eefd402ca84c2effa5575ab09d99199b19b954`. The selected parent is exact V3 `f8c8250a003834b827ec7dae114cec1d77909f913f6aa1d0ac6b8c252d325b59`; actual publisher is `794bcfc44694a75f8d7171b7efc70ff11134a706a259b5191674b6d6023d00e1`. The lifecycle, native contract, cloud-transfer dependency and queue are small unchanged source copies. They are dependencies, not proposed modifications.

Only these modules are proposed additions:

- `real-sky/native-composition-bridge.mjs`
- `real-sky/native-composition-host-inputs.mjs`

No canonical worktree cleanliness claim is made: root's separate source port/publication can proceed concurrently. This packet writes only its isolated proposal directory. Known zero-controller custody is not represented as a fabricated audit lifecycle or receipt.

## 1. Document bridge

```javascript
const api = installNativeCompositionBridge(rootWindow, originalDocument, parentModule);
const result = selectNativeCompositionBridge(rootWindow, originalDocument, nativeHost);
```

`parentModule` is the exact verified V3 module namespace/export object supplied by the future trusted installer. It must have own data exports `nativeCompositionSelectionSchema`, `NativeCompositionPublication`, `captureNativeSelectedFrame` and `captureNativeComposition`. The schema must be `native-composition-selection/1`; the three methods must be functions. Accessor exports refuse without invocation. Runtime shape checks do not authenticate arbitrary user-created functions as V3; the installer source/build binding supplies that identity. Tests use the actual pinned module.

### Installed value and lifetime

Installation publishes one frozen, non-writable, non-configurable, non-enumerable `rootWindow.SalahNativeComposition` value. Its fields are:

| Field | Contract |
|---|---|
| `bridgeSchema` | `native-composition-bridge/1` |
| `schema` | `native-composition-selection/1` |
| `document` | Exact original document |
| `sourceAPI` | Exact received source module/export object, retained as producer identity |
| Three parent exports | Exact function/class objects, with no wrappers or duplicate ownership maps |
| `current()` | Pure observation of original document/defaultView, immutable installed slot and original source export identities |
| `allocateSolarSurfaceOwner(kind)` | Monotonic document-lifetime ID for `preview` or `refined` |

The installer returns the frozen API, or `null` on refusal. Reinstalling with the exact same document/source identity returns that same API if current. Conflicting slots, incompatible APIs, wrong document/defaultView and failed observations refuse; existing slots are not replaced. Installation observations can reenter: the same-root nested acquisition refuses, and the transient guard is removed in `finally`.

The final slot is permanent once defined. If a post-definition observation finds it stale, installation returns `null` while the permanent noncurrent slot remains; no rollback/reinstallation authority is fabricated. Subsequent use always rechecks the original identities. There is no renderer-facing reset, uninstall, disposal, transfer or counter rewind.

IDs are `selected-preview-1`, `selected-refined-2`, and so on across all allocations from that document's provider. Invalid kinds, noncurrent providers and exhausted safe-integer identity space throw before returning an ID. Allocation does not construct a publisher or acquire parent custody. The future host must still pass `{card,canvas,owner:id}` to the actual publisher whenever selected mode is active, independently of legacy `solarMaskTrial`; this packet does not edit that host call site.

### Consumer lookup

| Condition | Result |
|---|---|
| Host has no `compositionSelection` property, including its prototype chain | Frozen `{mode:'legacy'}`; no document/bridge read |
| Own data gate equals the selected schema and bridge is current | Frozen `{mode:'selected',api}` |
| Explicit wrong/undefined/null gate, accessor gate, inherited gate, absent/malformed/stale provider, failed or reentrant observation | Frozen `{mode:'refused',reason}` |

Native hooks currently have a frozen object with ordinary data properties. A requested selected operation never silently becomes legacy. Lookup captures methods as data, calls the captured `current` with its original receiver using `Reflect.apply`, then rechecks the exact original gate/slot. No function-owned `.call`/`.bind` property is acquired.

The bridge module's weak sets are **temporary call-reentry guards only**. It has no parent slots, entries, publication ownership, cleanup records or bridge-brand registry. A separately evaluated copy of this lookup can consume the installed provider. That behavior is unit-tested; it does not prove that the real builder installs one parent module instance.

This protocol is a cooperating same-document source boundary, not protection against a script that fabricates a fully compatible provider and lies about its module provenance. The trusted installer and later generated-source association remain required.

## 2. Pure ordinary refined eligibility

```javascript
const eligible = captureNativeRefinedEligibility({lifecycle, job});
const allowed = eligible.current(nativeSnapshot, monotonicNow);
```

The caller first performs ordinary scheduling/reconciliation through the real lifecycle at its existing boundary. This helper does not call `observe`, `current`, `capture`, `now`, `invalidate`, clear or a Moon/native adoption method. It reads the already existing lifecycle fields and captures by value:

- Original epoch and identity.
- Original observation's `now`, `utcMs`, `rate`, and `paused`.
- Original job native/observer object identities, identity string, lifecycle epoch and accepted UTC.

Capture requires an ordinary, unpaused, nondisposed, reconciled record whose original job/epoch/identity agree and whose age at the observation is at most 30,000 ms. Malformed/ineligible capture throws; thrown acquisition getters propagate their original error. Reentrant acquisition refuses without reading another observation, and guards clear in `finally`.

The frozen returned record has `schema:'native-refined-eligibility/1'`, `mode:'ordinary'`, original `job`, `epoch`, `identity`, frozen `observation`, and `current(state, nowMs)`. The observer returns false on throwing/reentrant/invalid input. It checks:

1. Original lifecycle/job identities, epoch and disposal.
2. Unpaused current snapshot and finite caller-supplied monotonic/UTC observations.
3. The actual unchanged `nativeResultCurrent` identity and inclusive 30,000 ms accepted-UTC rule, using the originally captured job identity/UTC.
4. The original lifecycle discontinuity equation, `abs((utc-originalUtc) - (now-originalNow)*originalRate) <= 1000`.
5. Stable observed UTC/pause and final original lifecycle/job identities after those observations.

One captured UTC supplies both numerical age and discontinuity. The native predicate receives a view retaining the supplied snapshot's other values with that UTC/pause bound as own values; it cannot borrow a younger second UTC from an accessor. Later ordinary lifecycle observations do not rebase this record's original anchor. No timer, readiness timestamp, preview reserve, 200 ms limit or new astronomical clock is added.

`mode:'held'` refuses. There is no appearance fallback in this helper. The actual `nativeAppearanceResultCurrent` / painted-job branch remains a distinct future host choice, including its existing rules. A test demonstrates a held appearance accepted by the actual native appearance predicate while this ordinary record refuses it. The helper must not replace every `canCompose` branch indiscriminately.

The supplied native snapshot remains producer-owned input. The adapter is an additional eligibility observation, not an acting reconciliation service or a complete parent publication predicate. Original source, registration, cloud, Moon, geometry and display obligations still belong at the parent boundary.

## 3. Complete preview selection

```javascript
const selected = captureNativePreviewSelection({
  api: receivedBridge,
  next: originalNext,
  blend: originalBlendOrNull,
  current: originalPurePreviewPredicate
});
// selected.frame is the complete selected frame for later parent preparation.
```

The source is exactly `blend.result ?? next`. The actual received `captureNativeSelectedFrame` gets that source with `preview:true` and the original callback. The wrapper retains all copied metadata, scientific fields, exposure, dimensions, optional diffuse fields and the actual V3 payload-copy behavior. It adds a guarded `frame.current` without reducing the result to a `{preview,raster,current}` legacy projection.

The returned frozen record contains `schema:'native-preview-selection/1'`, `source`, `next`, `blend`, complete `frame`, `sourceCurrent()` and `current()`. Captured source/next/blend references never rebind. Top-level enumerable metadata keys and values are identity-fenced before/after parent capture and on currentness checks. An original callback is retained separately for every selection, even when V3 shares one immutable raster copy.

Top-level source/next/blend metadata must be own data properties. Accessors refuse before adoption; the actual current result objects use data fields at this level. This prevents the adapter and parent from receiving different metadata identities. Actual lazy raster field getters remain supported by V3's scientific capture/source fence. Metadata object contents and typed-array elements remain subject to the existing producer/consumer immutability contract: the adapter fences references, not arbitrary in-place element mutation. `Object.freeze` of the raster is not deep typed-array freezing.

The original callback is not invoked during capture. Currentness checks use strict true, bound reentry and exception refusal, plus repeated original source/provider identity observations. The callback is required to be pure. This helper supplies additional input fences; later parent installation still places the complete original domain/clock predicate at its final publication boundary. It does not derive catalogue revision, original appearance/return deadlines, cloud authority, lunar capture, geometry, foreground lease or the return factor. Those actual host joins remain required.

The unit tests supply a complete prepared blend result; they do not execute the current private `blendBackdrop` call site or establish its built installation. No cloud backend, scalar approximation or asynchronous readiness protocol is included.

## 4. Evidence and deferred obligations

`RESULTS.json` and retained raw TAP record the exact test-first sequence. The first incomplete seed fails 20/24 controls. The first implementation passes the same 24. Two added clock/pause accessor counterexamples then fail against the preserved pre-repair helper; after the bounded repair, all 27 controls pass. These are explicit bounded models and injected failures, not incidence claims or native observations.

Test A01 loads the bridge source twice in Node and demonstrates stateless consumer lookup. **Actual generated bootstrap/refined IIFE topology is deferred.** No test here is called the real build, actual host composition, native producer, operator, visual/physical qualification or acceptance.

Before later built installation: receive this exact packet independently; retain the root-owned V3 module/test port; plan storage/publication for complete generated outputs including the ~82 MB offline artifact; wire one parent instance through the real bootstrap; complete all per-effect/recovery/clear/replace/dispose adapters; receive canonical Moon exact-selection retirement and the qualified cloud producer/backend interface; run the actual built topology and native evidence under the existing commission. No gate is enabled by this proposal.
