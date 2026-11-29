# Parent proposal API and concrete host integration plan

Status: author/source proposal; disabled and uninstalled. Read this with `AUTHOR-REPORT.md` and the exact manifest. The current canonical publisher remains an unchanged dependency.

## Selected frame and foreground

`captureNativeSelectedFrame(source, {preview, current})` returns frozen `{frame, source, sourceCurrent}`. Supply the actual selected source, including a preview blend's complete result. `frame.current` closes over this call's original predicate; it is never rebound when another wrapper uses the same numerical payload. `sourceCurrent` checks original object/field/metadata references. Scientific-buffer immutability is an explicit producer/consumer contract, not enforced element-level freezing.

`captureNativeComposition({canvas, host, previousBottom, sourceCurrent, cloudFactor})` keeps its receiving signature. The caller captures any applicable foreground-start time **before** its first geometry/sample work. It performs one acting Moon capture and one private original-resolution cloud copy, binds current node/destination identities, and keeps the original authority and separately selected return factor. It adds no timer or factual authority.

The actual default unequal-axis case still refuses because no backend is supplied. A failed preparation that cannot release its private canvases throws `AggregateError` with frozen `error.cleanup.retry()`. The host must retain this handle in its existing construction/cleanup custody, block its next preparation as necessary, and retry only that owned cleanup. The transaction object cannot automatically manage a capture which was never successfully returned to it.

## Parent construction and staging

```javascript
const parent = new NativeCompositionPublication({
  card,
  publication: existingSolarPublication,
  owner: rendererInstance,
  registered: originalExactInstancePredicate
});

parent.stage({
  capture,                 // successful selected foreground
  frame: selected.frame,   // complete actual selected payload
  encode: originalEncoder,
  current: originalEligibility,
  mask: preparedSolarMask,
  context: {canvas, /* original private preparation references */},
  support: affectedHostRectangles,
  write,
  restore,
  restored,
  withdraw,
  retire,
  retired,
  complete: publishBookkeepingOnly
}, (entry, context) => {
  // May run synchronously for cached/clear resources.
  const receipt = parent.commit(entry);
  if (receipt?.status === 'committed') {
    const done = receipt.complete(firstOrExternalRetirementPlan);
    if (done && receipt.current()) observeCompletedSelection(receipt);
  }
}, recordPreparationError);
```

`ready` receives an opaque frozen entry view; pass it unchanged to `commit`. It exposes the selected frame, context, selection, current status and conservative support list. The coordinator's mutable phases/reservations/callbacks are private. Admission can fail before custody is acquired (busy); errors after preparation begins release or retain the admitted capture through owned cleanup. Validate caller inputs before transferring them and keep capture release idempotent.

`originalEligibility({restoring, displayed})` must be pure and must retain the original frame/job, selected fields/catalogue, cloud receipt, Moon capture, destination/viewport, visibility, appearance/return and applicable deadlines. The coordinator invokes it after other material observations. An original predicate returning false or throwing refuses; there is no replacement timestamp or grace.

### Support records

The host supplies a nonempty list of frozen-by-copy records:

```javascript
{surface: exactCanvasOrLayerOwner, space: 'canvas',
 left, top, width, height}

{surface: exactDisplayOwner, space: 'viewport-device',
 left, top, width, height, dpr}
```

`canvas` uses that canvas's raster coordinates. `viewport-device` uses the prepared device coordinates and original DPR. Dimensions must be finite and positive. `surface` is exact object identity, not a selector string or physicalIdentity label. A record describes responsibility for pixels; it grants no authority over a peer's private canvas.

For detail mode, the coordinator adds `moonStage.bounds` as `viewport-device` support under the captured presenter object. These bounds already belong to the prepared Moon output; no live geometry reread is needed. The Moon owner still owns the operations that restore/retire that display. An explicit staged Moon result without the published bounds shape refuses. Native fallback remains part of the host's selected logical sky support.

Before commit, support becomes the conservative union of predecessor and candidate support. A restoration stage's returned Moon support is added before any recovery effect. The recovered predecessor keeps the full carried union for its next replacement. No apparent equality, same renderer, or byte-cache hit erases this obligation.

### Callbacks and their obligations

| Callback | Exact arguments | Meaning |
|---|---|---|
| `write` | `(control, mask, view, operation)` | Publish this candidate's prepared visible effects, each through a separate `control.write`. Return true only after its required sequence succeeds. |
| `restore` | `(control, previousMask, previousView, operation)` | Reconstitute the exact predecessor over all affected support, including candidate-only damage. The restoration adapter routes `write` through predecessor currentness. It is not a legacy compose call or an unchanged old-prefix upload. |
| `restored` | `(operation)` | Pure observation that the actual predecessor representation and complete recovery coverage are restored. Return true only for that state. |
| `withdraw` | `(control, view, operation)` | Withdraw only this record's owned representation over the affected support. Use `control.withdraw`; expiry does not remove ownership. Return true only when withdrawal actually finishes. |
| `retire` | `(control, operation)` | Retire this record as predecessor while preserving the selected successor, including its pixels on a shared canvas. Use individually guarded effects. |
| `retired` | `(operation)` | Pure observation of actual outgoing class/canvas/owner retirement and supported replacement. |
| `complete` | `(receipt)` | Bookkeeping and observation only, after complete publication. No further hidden visible writes. A thrown callback is recorded; it is not a reason to repaint a completed successor with an old entry. |

`operation` is frozen `{candidate, previous, support}`. Candidate and previous are frozen entry views; support is the complete carried rectangle list. The callback implementations must truthfully observe their real DOM/Canvas state. The coordinator cannot infer omitted effects or prove coverage from declared numbers alone.

The selected Moon stage receives `commit(control)` directly. In restoration it receives a frozen control whose `owns` retains the original reservation and whose `current` is the exact predecessor's original eligibility. Every stage and host consumer must stop on a result other than true. An individual synchronous effect can return ordinary undefined, but a thenable is rejected. A failed post-effect check may follow an effect that already happened, so support custody is retained.

## Completion, cancellation and cleanup

`commit(entry)` returns a receipt or null. `committed` is not complete or active. `receipt.complete({retire, retired})` runs explicit outside/initial-owner retirement. If a known predecessor exists, omitting the argument uses that predecessor's staged `retire/retired` functions even for the same renderer. First publication must provide an explicit plan; the parent cannot infer how the native initial-head owner retires.

A same-canvas predecessor must preserve the new image. Its retirement plan can clear residual old support outside the committed replacement or prove that the replacement already covers it. Removing the whole shared canvas, clearing its new pixels, or treating a shared owner token as coverage proof is invalid. The existing owned mask, optical styles and outgoing class need matching ownership decisions.

`receipt.current()` becomes true only for the current active entry with no visible recovery/withdrawal reservation and a current completed publisher receipt. `receipt.abort()` recovers only that unfinished entry; it cannot revoke a completed successor. `receipt.withdraw()` and `parent.withdraw(entryOrReceipt)` select an exact entry. Bare `parent.withdraw()` is the renderer's explicit lifecycle operation on its currently owned display, not a capability for stale per-candidate callbacks.

`cancelPreparation()` aborts a prepared candidate and keeps the existing complete predecessor. During image readiness it revokes only the candidate and returns false until that existing readiness/error callback settles; no new timer is installed. Immediate lifecycle release uses `withdraw()`, which first withdraws owned visible support, then cancels the publisher resource. The real owner must still handle original expiry/visibility/target edges while readiness is pending. This proposal does not offer immediate pending-resource cancellation while retaining the old publisher receipt through a new hidden publisher API.

`retryRecovery()` retries the retained visible reservation. `retryCleanup()` retries only unfinished private capture releases. A failed private release blocks new preparations on the shared card, across renderer instances, until that specific cleanup succeeds. No cleanup retries old visible writers or supplies new currentness.

## Smallest actual host installation sequence

1. **Receive this exact proposal independently.** Review the source delta, final test identities, explicit mutable-array limitation, cancellation behavior and real support obligations. The module alone remains uninstalled.
2. **Prepare preview and refined effect plans.** Use the actual selected blended frame for preview and accepted/painted distinction for refined. Preserve complete original sky/metadata/exposure and capture references. Capture the existing applicable foreground start before layout/sample work. Prepare full original base data sufficient to restore every carried rectangle, not just the old changed prefix.
3. **Connect every existing visible path.** Preview normal/held/return; refined normal; refined same-presentation cache skip; prepared preview handoff; same-turn recovery; clear/replacement/disposal. Both cached and clear masks can become ready synchronously. Prepared handoff stays preparation until selected commit and outgoing refined retirement finish.
4. **Split actual effects.** Preview base/image uploads, refined image, mask style, each visibility/class mutation, first-paint retirement, optical rain column/drop attributes, scrim/palette setters and outgoing cleanup each need their own control call and ownership observation. An old helper that mutates multiple styles is not one guarded effect. Keep displayed frame/status/receipt bookkeeping after completion.
5. **Receive peer/operator joins, then enable.** R003F's repaired producer/transport/consumer and source association remain peer-owned and pending final receiving. R0035 consumes the complete selected fields/exposure and final current receipt and supplies its owned retirement behavior. R0040 consumes a pure observation with factual decision/conditionState/visualPermissions separate from appearance. The actual default unequal-axis cloud operator and nonblank product witness remain unqualified; no research backend is installed here.

The main current call sites are preview 226–254, 304–444, 465–478, 539–555 and 633–668; refined 90–143, 178–260, 297 and 322–357, as pinned in the consumer snapshots. Refined cache skip 226–235 still performs Moon/optical/class/visibility effects and cannot be exempted. Preview 325–327 only stages private handoff state and cannot activate a receipt.

Preserve original 30-second accepted-UTC age and preview reserve, source/receipt expiry, original outgoing/shortened cutoff and return admission. The 200 ms rule remains on the existing scoped preview foreground paths; it is not a universal new refined lease. Preserve native cloud decay already present in alpha and apply the separately selected return factor once to derivatives of the same captured source. None of these display observations grant precipitation, lightning or physical-light authority.
