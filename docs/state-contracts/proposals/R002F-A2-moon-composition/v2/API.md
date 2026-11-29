# Proposed exact composition API — V2

Status: **AUTHOR SOURCE CONTROLS EXECUTED; FRESH INDEPENDENT REVIEW AND CANONICAL ADOPTION PENDING.** The root source remains unchanged. This is a receiving proposal for R003F, with A2 producer requirements, under the agreement reported in issue96 comments7247883832 and7248210203. The peer already owns the optional third-argument wrapper transport; that patch is not duplicated here.

## Scope and owner split

A2 owns the selected frame, captured atmospheric foreground, original clocks, currentness and completed publication. R003F owns Moon presentation/adoption, material, projection and its staged device-resolution join. R0035 owns the complete selected stellar fields and activation/retirement of its display. R0040 receives the authoritative weather decision independently of display-only cloud weighting and owns the shared instrument.

The proposed Moon consumer is the exact alternate `selection` path in `proposed/moon/src/moon-detail.mjs`. Its existing two-argument entry remains available for callers not yet joined. `moon-producer-adapter.snippet.js` is the required R003F-owned producer operation for its real wrapper, not a complete edited `moon-native.mjs`. The snippet must be received against the peer's actual transport candidate, reviewed and tested there. No caller may interpret missing support as successful selection publication.

## Preparation sequence

1. The A2 owner selects the exact destination canvas and its viewport bounds, selected raster/frame, weather/appearance authority, return plan and original deadline. Capture the original foreground timestamp before layout/sample work on paths that already carry the200ms budget.
2. Call the R003F-owned `SalahMoonDetail.captureComposition({canvas, bounds})` producer. This is an acting operation: it uses the existing presentation opportunity to settle an eligible waiting record. It returns a presentation capture with `mode` (`detail`, `native`, `unavailable`), an opaque detail token when available, a pure `current()` predicate and a native backing surface only when the record is actually current.
3. Reconcile/capture the native cloud owner once, then copy the **original-resolution** source into private A2-owned storage synchronously. Store its original pixel dimensions, viewport rectangle, CSS-filter value and transform scale, vertical-mask stops, authority receipt and captured native display weight. The source canvas can be drawn again by its native owner; the private sample cannot. The native fallback Moon surface is likewise copied at this point if selected.
4. Derive both the logical sky cloud pixels and the lunar device crop from that same captured source and projection/filter contract. Do not derive the device crop by enlarging the logical325-wide array. Do not call `.cloudcanvas`, `getComputedStyle(cloud)` or `getBoundingClientRect()` at lunar decode completion. Apply the selected return factor once after the filter/mask; native display weight is already embodied in the raw source.
5. Prepare the sky prefix/tail, mask and selected Moon output without making the new Moon visible. The Moon call through the peer transport is `compose(selectedFrame, encode, selection)`, returning a staged lunar object. With an explicit selection, `null` means rejection, never a successful no-op.
6. After all original sky/cloud/return/geometry/deadline guards and Moon `current()` pass, perform the synchronous transaction described below. The final observational receipt becomes active only after all publication and ownership steps finish.

### `selection` argument

```javascript
Object.freeze({
  schema: 'native-composition-selection/1',
  frame: selectedFrame,       // exact complete blended raster, not only linear
  canvas: selectedCanvas,     // explicit owner, not selected by a CSS class
  moon: lunarCapture.detail,  // opaque token minted by this inner Moon instance
  cloud: immutableCloudSample,
  cloudFactor: selectedReturnFactor, // finite [0,1], independent of native weight
  current: originalA2PublicationPredicates // pure, no reconcile or adoption
})
```

`immutableCloudSample.sampleRaw({left, top, width, height, dpr})` returns a newly owned `Uint8ClampedArray` of `width*height*4` bytes. `left/top` are integer viewport device-pixel coordinates; width/height are the output device extent. It uses only the captured source/filter/geometry/mask. The result is after the native filter/mask but before `cloudFactor`. Its default clear area is transparent. The method cannot return a borrowed buffer later mutated by another crop.

The logical sampler must implement the same viewport mapping. At DPR1 with identical untransformed source/destination bounds, factor1 must preserve the existing encoded bytes exactly. Unequal bounds and transformed scale are separate qualification cases; the current logical and Moon source use different implicit mappings, so they cannot both be treated as the canonical transform merely because they currently coincide at the standard footprint. No filter/transform approximation is approved by this proposal.

### `staged` result

```javascript
{
  schema: 'staged-lunar-composition/1',
  current(), // same original token and A2 predicates; never acts
  commit(),  // one use, synchronous, can throw on an actual visible write
  bounds: {left, top, width, height, dpr}
}
```

Preparation creates private encoded bytes and caches only. It makes no new visible Moon write, insert or class change. `commit()` checks currentness again, marks the stage consumed and writes the exact prepared bytes/styles. A second call returns false. It invalidates the old byte-cache admission before a selected visible write, so a partial write cannot be mistaken for an unchanged predecessor on restoration. Success is **only a Moon write**; it is not a whole-publication receipt and does not activate stars or grant physical light.

A prepared cache hit also binds the exact visible `last` object. If any other valid stage writes different bytes, or starts a visible write that fails, the cached stage becomes invalid and must be prepared again. Checking only material/authority currentness is insufficient: two outputs can be concurrently current while only one is actually visible. This rule addresses the root receiver's finding in the preserved original unexecuted proposal.

## Lunar identity and currentness

The real producer binds the exact `accepted` record object/token and `waitingPreview` object, original runtime epoch, scope/phase-displacement predicate, selected presentation-up value and lifetime. Every mode additionally captures an immutable original owner clock tuple (UTC, monotonic time, rate) and the native presentationReady/initialWarranted/timeScale facts. Every observation rejects epoch change, unknown clock/admission, original-clock discontinuity and changed admission, independently of whether a material record exists. A later continuous poll rebase is permitted, but cannot erase discontinuity from the captured origin. The original 1,000 ms continuity threshold is unchanged; no new timer or clock owner is created. It rechecks these without `presentation`, `surface`, `presentForCompose`, `poll`, `syncTexture`, `adopt`, `publish` or withdrawal. An otherwise identical material replacement is still a new adoption and invalidates the token. A→B→A cannot revive it. The inner capture additionally binds its adopted material/table/calendar-table objects, size/extent/identity primitives, clear/adopt epoch, selected destination bounds and actual lunar device geometry/opacity.

The third-argument transport still invokes its existing `presentForCompose`. If that operation adopts another record, the old token rejects; it must not silently switch the selected Moon. `surface()` is not called by the new inner selection path. A pure diagnostic calls only the currentness/read-only receipt; it never calls `captureComposition`, which is explicitly a producer operation.

Geometry is measured against the selected canvas bounds, independently of the outgoing `.real-sky-composed` class. Each currentness check verifies actual destination bounds and lunar projection, opacity and material before the selected write. The shader's gas/direct/surface relationship remains unchanged: coverage excludes stars/diffuse; calendar opacity scales material emphasis; gas remains foreground path radiance. The token declares presentation-only and grants no moonlight. Native physical eligibility and R0040 weather/light permissions remain separate owner outputs.

The inner stage binds `frame.preview`, the exact raster object, every consumed field reference (`skyBackgroundLinear`, `backgroundLinear`, `stellarLinear`, `diffusePhysicalLinear`) and width/height/exposure scalars. Both prepared and visible cache admissions now retain that same consumed payload, plus the encoding function, selected-versus-legacy mode, destination/behind/card/photo identities and complete containing-block geometry. Replacing a field in the same raster rejects the old stage and forces a newly valid selection to recompute. Fresh receipts with identical consumed inputs can still reuse the visible result; capture-token identity is not a cache key. **Typed-array element immutability and catalogue/exclusion metadata remain an explicit A2/R0035 producer contract.** The proposal does not hash or copy entire scientific fields on every guard and cannot detect an in-place element mutation. The owning selected-frame receipt must reject that mutation or prohibit it by construction. A record's `current` predicate also has to reject a superseded selection so an older non-cache stage cannot overwrite a successor merely because their astronomical inputs remain eligible.

An explicit malformed selection, including null or a primitive, refuses rather than falling through to the adopting legacy path. Only an omitted third argument selects the old behavior. Unknown currentness/geometry reads return false; they never grant a fallback admission or initiate repair.

Exact opacity/up equality is intentionally conservative. Native qualification must investigate liveness during continuously changing CSS/altitude values; this proposal does not assert that asynchronous mask loads always complete while these values stay equal. Do not introduce an epsilon or extend a deadline to hide retries. A materially justified alternative is to bind those captured values to an existing qualified foreground lease, but that needs an explicit owner/reviewer contract and different exact controls.

## Native fallback and unavailable modes

When the current adopted record cannot use the device geometry, `mode=native` uses the actual native backing material copied synchronously. A2 must bind the full photo CTM/rectangle, group/features opacity, mask readiness/opacity and selected destination; the prepared native Moon RGBA and direct-source cutout use that one captured geometry. Rechecking a later `detailEnabled` getter is forbidden because it can adopt or switch the selected path. A changed fallback geometry/material causes rejection or a fresh preparation.

When no current or queued presentation exists, the producer can report `mode=unavailable` only for the exact admitted native scene, captured epoch/clock/admission and unchanged absent record state. The receipt names native-not-warranted, native-scene-pending or presenter-unavailable according to captured native facts. Null-to-null invalidation, a clock jump even followed by a poll rebase, or a change from unwarranted to warranted invalidates the capture. This conveys no exception to Moon presence/opacity and cannot turn a failing night slot into acceptance. An unknown native capture returns null. Any currentness read discovering a newly available or replaced record rejects the unavailable capture, so the next producer can prepare that successor. The proposed inner-detail patch does not implement the A2 fallback sampler; that remains a required integration change.

## Complete publication, failed writes and retirement

The current `NativeSolarMaskPublication.finish` calls the host callback before `surface.present()` and `displayed` assignment. A callback entry/success therefore cannot activate the combined receipt. The A2 owner must add an explicit completion point **after** both readiness events, guarded visible writes, the stable mask present and displayed assignment. Preview handoff adds one more completion boundary: the outgoing refined class and owner must retire before the preview receipt activates. The same requirement applies when cached/clear masks finish synchronously.

`writePreview(staging && !commit)` currently returns true after storing `stagedHandoff`, without publishing a sky or Moon. Even the later mask-cache `displayed` assignment must therefore be classified as **prepared handoff**, not activated display. The visible handoff commit and outgoing-class retirement are still required.

All fallible image construction, cloud sampling and Moon preparation should precede visible writes. DOM insertion and canvas put can still throw. On any partial visible failure:

- Do not activate the candidate receipt or count it as complete publication.
- Keep ownership of every rectangle already touched; do not withdraw ownership merely because one write failed.
- Restore the previous exact captured presentation only while its original authority and ownership remain current. Recompose it using its previous selection, not a late live-cloud read. The selected path invalidates its byte-cache admission before writes so restoration cannot skip a damaged canvas.
- Otherwise withdraw the affected owning layers truthfully and request a fresh current preparation. Do not retain expired data to hide the failure.
- A successful successor must cover all carried old/new rectangles before old ownership is released. An old rollback/clear may not repaint or revoke a successor; use exact owner/receipt identity, not a global clear or physicalIdentity label.

These outer retirement/rollback operations are required parent implementation, not supplied by the Moon consumer alone. Keep owner labels and the original mask cancel/revision fences. The preview same-turn restoration and refined `clear(preparedHandoff)` paths need the same selection-aware treatment; the unchanged two-argument restoration call would reread clouds and must not be advertised as a completed join.

## Required parent call-site changes

- `NativeForegroundCapture`: capture one immutable original source, explicit destination/fallback geometry, lunar producer result and pure final guard; provide logical/device samplers with the one filter/mask contract.
- Preview `prepareForeground/paint/writePreview`: carry the actual selected blended frame, original foreground lease, cloud sample and separate return factor. Capture the Moon once before decode. Stage and then commit the lunar output. Do not recompute `displayFrame` with unblended stellar fields.
- Refined `compose/publishComposition`: explicit destination avoids temporarily changing the refined class just to obtain Moon geometry. Both the ordinary and same-presentation/cache paths must receive the captured selection, stage the Moon and finish full publication.
- Preview/refined restore/handoff/clear: keep the exact previous selection for eligible restoration, preserve original UTC/return deadline, carry all changed support rectangles, fence old cleanup against successors and retire outgoing classes before activation.
- R0035 adapter: receive the complete selected `skyBackgroundLinear/backgroundLinear`, `stellarLinear`, `diffusePhysicalLinear`, catalogue metadata and exposure from the same blend. Gain1 remains exact; no mixed selected linear/unselected stellar frame. Preserve original cadence, reduced-motion, overlay, catalogue and lunar exclusion fences.
- R0040: receive the factual weather decision record, conditionState, visualPermissions and original `min(currentValidAt,retrievedAt)+900000+1` boundary separately from the native raster weight and selected return factor. No capture predicate may reconcile weather while being advertised as pure observation.

## Build and admission boundary

`moon-detail.mjs` is an initial-receiver-associated source. No pin is updated in this proposal. The exact later independently reviewed source pair must be admitted in `moon/initial-source-association.json`, whose complete new digest is then pinned by `tools/build_moon.py`. Preserve `moon/initial-manifest.json`, the initial receiver bytes and unchanged derivation helpers; do not regenerate the immutable receiver as a workaround. The paired host/worker/build output changes, test population and affected script admission tables require the normal builder and exact registered qualification. No historical performance or native visual acceptance transfers automatically.

The earlier 17-cell diagnostic remains conditional extracted-source evidence. Its A2/solar-mask branch is production-consistent, but its `ADVANCING=true` fixture directly supplies held/return state that the actual native producers reject. Proposed full-path controls must use ordinary advancing native time with `ADVANCING=false`, no frozen/synthetic clock impersonating production, and exercise the real appearance/admission producers or explicitly remain inner-source controls.

## V2 review disposition and evidence

The original non-author review found F-MOON-CACHE-IDENTITY and F-MOON-ABSENT-AUTHORITY, with 12 completed controls:5 PASS and 7 FAIL. Its exact immutable report and raw execution are preserved under history/independent-review; the original author 21 PASS is separately preserved. These failures are not rewritten.

V2 author execution completed three distinct groups: unchanged 21/21, the retained 12/12 with only two candidate identity pins updated, and 32/32 additional controls. Reusing the reviewer controls as an author is repair evidence, not a fresh independent review. All runs exited0 with empty stderr, recorded per-command 45-second bounds and unchanged source/preparation. The complete terminal and logs are copied under execution and bound in the final artifact manifest.

The additional controls cover each remaining scientific-field family, new dimensions, encoder identity, preview mode, equal-bounds destination replacement, changed placement owner/containing origin, API mode and valid identical-receipt reuse. Producer controls cover every mode, original-clock rebase, unchanged1000/1001ms boundaries, missing/invalid clock, admission changes, rate and same-scope null-to-null invalidation. They use exact currentness helper source with controlled producer operations; they are not the full real runtime lifecycle or native visibility events.

The cloud sampler, native fallback, completed sky/mask/star publication, rollback, retirement, association/pins/build and native/physical/human qualification remain at the original stated requirements. V2 is a concrete reviewed-failure repair for canonical R003F receiving, not an accepted integrated candidate.
