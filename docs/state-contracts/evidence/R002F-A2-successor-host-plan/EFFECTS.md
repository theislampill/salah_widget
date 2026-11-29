# Actual effects and custody ledger

Bound to `SOURCE-BINDINGS.json`. P = preview host, R = refined host, H = hooks, N = native authored HTML, C = publisher, MD/MN = extracted canonical Moon candidate. This ledger specifies the later selected branch; it does not modify current behavior.

## Control rule

Every visible-effect row below represents an individual real mutation or a family whose **each invocation** needs a separate guard. `control.write` is used for candidate/restore effects, `control.withdraw` for owned withdrawal, with original receiver/arguments captured. Stop immediately unless a control call returns true. Never put a whole existing helper/loop in one guard. Pure predicates, source/layout reads, private image preparation and final bookkeeping are separate from visible writes. The existing publisher's preparatory HTML/SVG resource operations are called out separately below; they are not misrepresented as transaction-controlled activation. Private allocations/releases still retain cleanup custody when they fail.

| Effect and actual site | Selected preparation and individual control | Custody / recovery / retirement |
|---|---|---|
| P:399 `ctx.putImageData(pixels,0,0)` full base | Preserve actual selected/blended full base; one guarded upload when required. | Exact canvas; restore retained full predecessor image, including candidate-only damage. |
| P:400 prefix `ctx.putImageData(image,0,0)` | Separate guard after base upload; retain full assembled final image. | Do not treat prefix equality as proof of full restoration. |
| R:199 `ctx.putImageData(image,0,0)` | One guard; normal full/prefix preparation retains complete bytes. | Same-canvas successor is preserved during outgoing retirement. |
| R:263 nonphysical upload | Remains the distinct legacy CP8 path unless explicitly integrated/tested later. | No physical-source coverage claim. |
| P:401 / R:200 `card.style.setProperty('--a2-solar-mask', mask)` | Separate guard, exact string and original bridge/publisher/renderer identity. | Remove/restore only if the installed value and recorded exact owner match; do not remove successor mask. |
| P:189 / R:125 mask removal | Owned `control.withdraw` for that one property. | A registry label or `!composed` alone is insufficient selected custody. |
| P:415 canvas visibility=`visible` | Separate guard. | Exact canvas and selection; predecessor state recorded. |
| P:197 visibility=`hidden` | Separate owned withdrawal. | Do not hide shared successor representation. |
| R:205,235 visibility=`visible` | Separate guard even cache-skip. | Exact refined canvas; cache-skip remains a publication. |
| R:136 visibility=`hidden` | Separate owned withdrawal. | Only after recovery/retirement chooses fallback. |
| P:417 `real-sky-preview-ready` add | Separate class mutation. | Card-wide native-lunar hiding and optical selector effect; restore exact prior ownership. |
| P:197 `real-sky-preview-ready` remove | Separate owned class mutation. | Cannot clear a successor preview's readiness. |
| P:207–215 awaiting-input class add | Separate lifecycle-owned disclosure; first invalid-input entry clears once. | Retain idempotent awaiting-input behavior. No new accepting sky receipt. |
| P:557–614 awaiting-input class remove | Separate controlled effect if part of selected success; otherwise explicit native input-state ownership. | Do not hide this mutation inside `update()`. |
| R:189 temporary composed class; failure restore | Omit in selected preparation: MD accepts selected explicit bounds, so geometry does not require the temporary toggle. | Existing legacy branch remains unchanged; no speculative visible pre-stage mutation. |
| R:204,235 `real-sky-composed` add | Separate guard, including cache-skip. | Card-wide preview/native lunar visibility and refined optical selector. |
| R:128 composed class remove | Separate owned retirement/withdrawal. | Preserve it when selected successor is refined on the same card. |
| R:136 `ctx.clearRect(0,0,325,530)` | Separate owned withdrawal if the exact canvas still belongs to the outgoing representation. | Forbidden as same-canvas predecessor retirement after successor write. |
| P:83 first-paint style `remove()` | Separate effect on exact captured node. | Full-card support; external initial-owner plan. Exact restoration requires original head currentness. |
| P:83 `window.SalahFirstPaint=null` | Separate authority mutation after matching exact initial record; guard it independently. | Do not clear a replacement head record. No invented Moon initial lifecycle transition. |
| P:89–100 each `drop.toggleAttribute('data-a2-optical-rain-hidden',...)` | Capture drop identity, left coordinate, chosen column and desired boolean before commit. **One guard per drop**. | Exact owner per element/attribute; absent/removed/replaced nodes refuse or release only owned state. |
| N:3010 each refined optical `setAttribute` | Proposed H/native helper prepares `{element, attribute, value, prior}` descriptors from actual producer rules. One guard per setter. | Use actual `data-a2-refined-optical-rain-hidden`; exact refined instance remains required. |
| N:3010 each refined optical `removeAttribute` | Separate guard per removal, including R cache-skip and clear. | Do not wrap `host.cloudOpticalSupport(instance,columns)` as atomic. Native null-owner attribute remains separate. |
| N native optical attribute | Existing `data-a2-native-optical-rain-hidden` belongs to native producer; parent does not adopt its ownership. | Respect native/refined/preview CSS selectors and appearance/factual separation. |
| P:112–126 scrim `setProperty('--a2-scrim-opacity',...)` | Separate guard with captured opacity and contrast decision. | Exact card/property owner; return factor's original admission retained. |
| P scrim class add `a2-scrim-projected` | Separate guard after property. | Class affects entire overlay; failure retains support. |
| P scrim property removal | Separate owned guard. | Compare installed ownership/value before remove. |
| P scrim class removal | Separate owned guard. | Cannot be bundled with property removal or overwrite successor. |
| P:131–152 outgoing `transition:none!important` | Separate guarded setter; capture shorthand and five longhands plus priorities before it. | Temporary style becomes an owned recovery obligation if later checks fail. |
| P outgoing layout flush (`getComputedStyle(...).opacity`) | Read between effects; recheck original control afterward. | Expiry/reentry at flush must stop subsequent ordinary writes. |
| P outgoing transition removal | Separate owned guarded removal. | An unconditional `finally` write is invalid selected control. |
| P outgoing restoration of each old transition property | One guard per nonempty captured property/priority. | Restore only still-owned temporary values; no successor style overwrite. |
| P:168–181 palette accent set | Separate `setProperty('--a2-decor-accent',...)`. | Captured selected palette, not newer `value`; exact ownership. |
| P palette accent2 set | Separate `setProperty('--a2-decor-accent2',...)`. | Independent failure point. |
| P palette accent removal | Separate owned `removeProperty`. | Preserve successor property. |
| P palette accent2 removal | Separate owned `removeProperty`. | Preserve successor property. |
| R:87–89 badge `textContent` | Prepare string; one guarded visible effect for selected success. | Independent loading/error disclosure may retain separate instance ownership. |
| R badge `title` | Separate guard. | Do not place `publish()` in final bookkeeping callback. |
| R canvas `dataset.status` | Separate guard. | Prepare value; status cannot get ahead of actual selection. |
| C selected mask root/rect creation | Existing `reference()` prepares a zero-size absolute SVG, mask and opaque rect before visible activation; it is not a selected `control.write` sequence. Retain its exact publisher/surface identity. | See preparatory resource ledger below; no CSS reference activation from readiness alone. |
| C `presentOwned`: tile append | Actual captured publisher guard, separate from opacity setters. | Exact parent/owner identity; post-failure tile may already exist. |
| C tile opacity=`1` | Publisher's separate guarded setter. | Recovery uses original receipt; host must not bypass. |
| C opaque rect opacity=`0` | Publisher's separate guarded setter. | Clear-mask readiness can be synchronous. |
| C outgoing tile opacity=`0` | Publisher's separate guarded setter. | Outgoing tile retained until actual complete/retirement. |
| C completed old-tile removal | Actual completion control and ownership checks. | Failure retains retirement/recovery; not equivalent to `committed`. |
| MD:227 placement via `behind.after(cv)` or prepend | Canonical stage directly receives `commit(control)`; one chosen placement effect. | Shared private detail canvas remains Moon-owned; no host DOM surrogate. |
| MD detail canvas width assignment | Separate canonical stage guard. | Width resets backing; prior image already may be destroyed on later failure. |
| MD height assignment | Separate canonical stage guard. | Recovery requires original selected stage plus full union, not prior visibility flag. |
| MD detail `putImageData` | Separate canonical stage guard. | Actual selected frame/all fields/cloud raw snapshot. |
| MD CSS `left` | Separate canonical stage guard. | Captured stage bounds; no live geometry/adoption during commit. |
| MD CSS `top` | Separate canonical stage guard. | Same. |
| MD CSS `width` | Separate canonical stage guard. | Same. |
| MD CSS `height` | Separate canonical stage guard. | Same. |
| MD CSS `visibility` | Separate canonical stage guard. | Cache-hit still performs guarded authority check; no free acceptance. |
| MD `clear()` hidden / `dispose()` remove | Existing aggregate legacy APIs lack exact selected ownership/controlled retirement. Receive canonical narrow seam before activation. | Successor detail must survive predecessor retirement; native/unavailable successor may require exact old-detail withdrawal. String `skyOwner` cannot prove it. |
| Renderer canvas/badge removal | Separate final owned release after parent visible/private custody drains. | Keep failed releases retryable; do not pop-and-forget as current P/R generic release loops do. |
| Public registry changes (`SalahSkyPreview`, `SalahRealSky`) | Exact-instance compare before clear/replace; publication predicates retain original identity. | Revocation first stops future writes, but does not discard owned cleanup resources. |

## Existing preparatory HTML/SVG resource custody

C:39–67,243–327 already owns these operations. The host uses the actual publisher; it does not wrap `prepare()` in one pretend atomic write, recreate the resources, or promote their readiness to selection authority. These operations are source-observed here, not independently requalified by this plan.

| Actual preparatory mutation | Custody / required receiving observation |
|---|---|
| Each `element(...).setAttribute(name,value)`; SVG position setter | Attributes configure private/hidden SVG resources. Each resource remains attached only beneath the captured publisher surface. |
| Opaque rect append; mask append; root append to card | Three actual tree mutations in `reference()`, before a selected CSS mask reference is activated. Unique stable surface IDs prevent aliases between renderers. |
| HTML image `crossOrigin='anonymous'` | Captured actual image; independent property write before `src`. |
| HTML image `src=url` | Creates the decode obligation; HTML `decode()` alone is insufficient with stable SVG surface. |
| SVG tile append; tile `href=url` | Two real operations; tile opacity remains zero. Both SVG load and HTML decode must settle before ready. |
| Load/error handler installation/removal | Actual pending candidate owns these callbacks. Original publisher revision and parent capture/currentness fence later acceptance. |
| Cancel image `src=''`; cancel SVG callback; discard hidden tile | Separate cancellation obligations retained in `cancellation` with `imageStopped`/`tileStopped` and retry. Do not discard the failed cleanup record or call raw cancel while a selected predecessor still owns its receipt. |
| Decoded/hidden tile removal; final root removal | Resource release after correct custody; surface disposal belongs to renderer only after parent visible/private obligations drain. |

Visible mask activation still uses the separate `presentOwned` effects above. If actual integration discovers a preparatory mutation that can expose/touch the selected visible surface, that path must acquire its own current per-effect control in the canonical publisher instead of treating this preparation exemption as permission.

## Lifecycle and recovery wiring

P `clear`, `clearForReplacement`, `update`'s composed branch, `present`, handoff cancellation and dispose all contain raw publisher cancellation or decoration cleanup today. R `clear`, pending cancellation, failure, replacement and dispose do too. Classify each selected call as `cancelPreparation()` (keep current completed predecessor), exact candidate abort, or renderer-lifecycle `withdraw()`; do not replace all of them blindly with the same operation. Pending readiness may outlive cancellation; the captured callback settles its own resources without acquiring a new lease.

Store the complete immutable recovery image, original selection predicates, first-paint/decoration/drop descriptors and exact outgoing identities with the entry context. Parent support is conservative full canvas/card plus captured Moon bounds, carried across candidate and restoration damage. `restored(operation)` and `retired(operation)` observe actual selected representation and exact element/property custody; a boolean status counter alone is not evidence.

Same-renderer replacement still has a predecessor. Its retirement removes residual old support only if successor coverage has not already replaced it; it cannot clear the new canvas, current mask, shared Moon, ready/composed class or transferred palette. Cross-renderer preview/refined handoff retires exact outgoing canvas/optical/class effects while preserving shared-card successor effects. `complete` then promotes `previewFrame`/`paintedFrame`, display records and receipts. No `publish`, `clear`, `compose`, palette or optical helper is permitted inside that bookkeeping callback.

Native source reconciliation is an acting producer boundary **before** capture, not a write hidden inside `current`, `restored` or `retired`. Native light/precipitation/lightning authority is not gained by the selected display or receipt.
