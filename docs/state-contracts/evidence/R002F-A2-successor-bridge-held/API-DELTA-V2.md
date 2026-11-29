# V2 API delta — BRI-1 ordinary snapshot identity repair

**Status: isolated optional source repair, awaiting the same non-author receiving.** No canonical adoption, installation or activation is asserted. V1 and its negatives remain unchanged.

## Received finding

The received review manifest is `e61e8a39a410f067412578e47024456e35ee2b1a7d8945039f33f53d3d8a3220`; report SHA-256 is `073959c2862fb086e467a71767aa0f180da170f667df65ac430139076b207ebd`. The complete report, findings and exact reviewer program were read and received. All 51 listed review members verified against their manifest. Reviewer program SHA-256 remains `fc89d3a5f301d64ccf5e18ea1c39323c95f1b3be900cca5b2b41eef3cc917286` on both before and after subjects.

BRI-1/RL4 showed V1 returning true after its final UTC getter changed the supplied snapshot's generation. The getter returned the same accepted UTC on both reads; the unchanged native predicate on the resulting snapshot returned false. This is an explicit source/API counterexample, not an observed native or product incident.

## Exact change boundary

Only `real-sky/native-composition-host-inputs.mjs` changes. `v1-to-v2.patch` contains the complete source delta.

- `native-composition-bridge.mjs` remains byte-identical at `98f2155593641b8bc2bc79c8afe5f17f5c8ac65a97e30b5a86ceb27ad43bb196`.
- The preview selection adapter's code and API are unchanged.
- The exact V3 parent, publisher, lifecycle, native contract, cloud transfer and queue dependencies are unchanged.
- The original `bb13ad870ae2a8d2fee38d94620783f265171e99` planning base is retained. No whole-worktree-currentness claim replaces those bindings.

The ordinary exported signatures and record schema stay unchanged:

```javascript
const eligible = captureNativeRefinedEligibility({lifecycle, job});
const allowed = eligible.current(nativeSnapshot, originalMonotonicNow);
```

## Currentness order

V2 uses the existing captured original job, epoch, identity and observation. It does not call lifecycle `capture`, `now`, `observe`, `current`, `invalidate`, native host capture, Moon adoption, or any visible writer.

1. Check the original lifecycle/job fields through own data descriptors.
2. Validate the supplied snapshot's data-record shape, then make a private structured copy of **that same supplied object**. This observes its root UTC/pause once and rejects proxies. It does not obtain another host snapshot or choose another UTC.
3. Evaluate the actual unchanged `nativeResultCurrent` against that private copy and the original captured job. Preserve the original discontinuity equation and its inclusive 1,000 ms threshold.
4. Read the supplied UTC a second time, then its pause state; require the same originally observed values. Recheck original lifecycle/job data fields. There is no readiness callback or rebase.
5. Acquire a final private data copy after those material observations. Carry the same observed UTC/pause into it without calling their accessors again. Validate the unchanged native identity/age predicate against this final data copy. No input getter runs after this final identity validation.

RL4 therefore retains exactly two UTC getter reads. Generation changed by the second read is present in the final private copy, and the original job no longer matches. The helper returns false. Merely repeating a native predicate on a live getter-bearing view was not chosen: a later identity getter could invalidate an earlier field again.

The accepted-UTC age remains inclusive 30,000 ms. The clock equation remains `abs((acceptedUtc-originalUtc) - (now-originalNow)*originalRate) <= 1000`. Zero and negative rates retain their existing behavior. The ordinary helper still refuses held mode; no appearance fallback, new 200 ms limit, new timestamp, renewed job, tolerance change or synthetic lifecycle observation is added. Private data copies are observations of the same supplied values, not fresh native admission.

## Explicit narrower acquisition contract

`current(state, nowMs)` now supports plain own-data snapshots: ordinary objects, null-prototype records and arrays containing data values/records. Non-clock accessors, functions, symbols, custom object prototypes and uncloneable/proxy inputs refuse. Validation includes nested and nonenumerable properties so a hidden `toJSON` accessor cannot dispatch during native identity serialization.

Root `utcMs` and `paused` accessors remain permitted for the existing bounded source controls. They are observed as described above. After their final observations, the helper copies only data descriptors for native identity and supplies the already observed clock values. If a root clock/pause property has become data with a different value, that final acquisition refuses. A nested proxy introduced during a clock callback refuses during the final clone.

The final fenced lifecycle/job members (`disposed`, `epoch`, `identity`, `native`, `observer`, `lifecycleEpoch`, and original job UTC as applicable) must likewise remain own data fields. Accessor replacement refuses without invoking the replacement. This matches the actual constructors' assignments. Initial acquisition of `lifecycle.observed` retains the existing original-error and reentry behavior; it is still copied once and never reread to renew eligibility.

This narrowing is mechanical and explicit. It does not preserve V1's acceptance of arbitrary non-clock snapshot getters. Existing author/reviewer cases containing those getters now pass through immediate refusal without invoking them; their passing result must not be described as reproducing the old getter side effect.

## Actual-source compatibility and limits

The copied `real-sky/native-host-hooks.js` is exact SHA-256 `3e16fae851b75593ae863bf1663ec804334b31798321b9ef7991f83945e79753`. Its `capture(false)` returns an object literal with data fields, explicit camera/weather records and an optional copied elevation owner. The current refined host's `snapshot()` calls this `capture(false)` boundary.

Repair control RC5 executes that exact hook source with bounded native inputs in the same JavaScript realm, calls `capture(false)` before helper acquisition, and feeds its actual returned record to the exact lifecycle/job/helper modules. It passes ordinary currentness and original 30-second boundary controls, with no additional producer reads or lunar adoption during helper checks. This is source compatibility for the exercised hook fixture, not an actual browser, full host installation or complete production-population claim.

The stricter profile and private copies add source-level work. No native timing/performance claim is made. A later host installation must retain its full eligibility/effect protocol and qualify the actual workload. The complete generated bootstrap/refined topology, canonical Moon exact-selection retirement, cloud producer/operator and native/user acceptance remain separate deferred work.

## Receiving evidence

| Unchanged program or focused controls | Exact V1 subject | V2 subject |
|---|---:|---:|
| Reviewer `reviewer.test.mjs` | 11 pass, 1 fail (RL4) | 12 pass, 0 fail |
| Author `adapters.test.mjs` + `adjacent.test.mjs` | 27 pass, 0 fail | 27 pass, 0 fail |
| New `repair.test.mjs` | 1 pass, 8 fail | 9 pass, 0 fail |

Every run preserves raw stdout/stderr, exact argv, input/test digests and zero cancelled/skipped/TODO cases. The focused controls cover final UTC changes to generation, latitude, camera, weather and elevation-owner identity; non-clock/nested `toJSON` accessor refusal; late pause/epoch changes; and the exact hook-source fixture. The entire input/test census is unchanged by each execution.

The V1 source and all 37 V1 packet files were left intact. The new packet retains small exact before subjects, copied review material and old contract/results; it references the original full historical negative packet instead of rewriting or duplicating it. The new author results request independent rereview; they do not mark the review's original open finding closed by authority.
