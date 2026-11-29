# Independent receiving — optional A2 bridge and host-input proposal V1

## Verdict

**BLOCKED FOR SOURCE ADOPTION: BRI-1 remains open.** The bridge/preview areas passed the bounded controls below; the ordinary refined eligibility adapter returned a false-positive current result in reviewer control RL4. This is a non-author source/API review, not an IMPLEMENTAUDIT readiness, acceptance, release or closure receipt.

The exact received author manifest is `0b4c0cc802a673eea7c5c0dda098b52e29c04643479c9cb77c713ca59a83a44c`. Both proposed modules remain optional and unreferenced. This review makes no assertion that the fault has occurred in a browser, actual host, native run or released product.

## BRI-1 — final UTC observation can invalidate snapshot identity after its only validation

**Subject:** `input/proposed/real-sky/native-composition-host-inputs.mjs`, SHA-256 `ccab4d8237e18bf0ffd1dab009d79794f7447fc9bbfbc1c527219fa9e079e6d0`.

`captureNativeRefinedEligibility.current(state, nowMs)` captures `state.paused` and `state.utcMs`, invokes the unchanged `nativeResultCurrent` with that captured UTC, then reads the supplied snapshot's pause/UTC again. Its final `identitiesCurrent()` observes the lifecycle and original job. It does not recheck the supplied snapshot's native identity after those final snapshot accesses.

The exact reviewer case uses a real `NativeSkyLifecycle`, an actual `nativeJob`, and the exact copied native contract. A supplied UTC accessor returns the original accepted UTC on both reads; on its second read it increments the snapshot's ordinary data `generation` field. There is no clock renewal, generated output, DOM mutation or asynchronous race. The resulting observations are:

| Observation | Actual result |
|---|---|
| UTC reads inside the helper | 2 |
| UTC value on both reads | Original accepted UTC |
| Snapshot generation after the second read | Changed from 1 to 2 |
| `record.current(state, 0)` | **true** |
| Unchanged `nativeResultCurrent(job, state)` immediately afterwards | **false** |

The minimal distinguishing portion of reviewer control RL4 is:

```javascript
let reads = 0;
const state = {...originalState};
Object.defineProperty(state, 'utcMs', {
  get() {
    if (++reads === 2) state.generation++;
    return originalState.utcMs;
  }
});
const eligible = record.current(state, 0);
assert.equal(reads, 2);
assert.equal(nativeResultCurrent(job, state), false);
assert.equal(eligible, false); // Actual V1 result: true.
```

The complete runnable case, model and imports are in `tests/reviewer.test.mjs`; raw failure output and the test digest are in `runs/reviewer-controls/`. This is an explicit accessor/failure-injection input. It does not claim that an actual ordinary host snapshot currently contains such an accessor. It is relevant to the proposal's source/API boundary because that boundary accepts snapshot accessors and explicitly tests changing UTC/pause and reentrant observations (author A02/A03/L06); the current contract does not mechanically restrict input to immutable data-only snapshots. The earlier author fixes and the final data-only native snapshots used by other controls do not discharge this adjacent case.

**Required response:** the author should close the snapshot-identity gap after material snapshot observations, or provide and enforce an explicit narrower snapshot acquisition contract whose actual host compatibility is subsequently checked. Preserve this V1 failure and the earlier author failures. Do not obtain a fresh observation, new UTC, or later job to turn the original selection current. This reviewer has made no repair. The chosen repair and its adjacent regressions require independent receiving on a new immutable packet.

## Integrity and dependency receiving

The independently authored `prepare-review.py` checked all 35 manifest members, their exact sizes and SHA-256 hashes, the complete 37-file census including manifest/seal, and the seal's manifest hash. Total listed payload: 236,726 bytes. It copied the complete proposal into `input/`, preserving the author reports, contracts, source, tests, pre-repair sources, negative seeds and all raw historical results.

All six copied dependencies match the author's declared bytes, their bound original files and their corresponding canonical repository file bytes at receiving time. This includes parent V3 `f8c8250a003834b827ec7dae114cec1d77909f913f6aa1d0ac6b8c252d325b59` and publisher `794bcfc44694a75f8d7171b7efc70ff11134a706a259b5191674b6d6023d00e1`. The proposal's captured planning base remains `bb13ad870ae2a8d2fee38d94620783f265171e99`; root reports the later published canonical port at `edcbfec0b6d077f376367290a044f257f2688871`. This review joins exact dependency bytes, not all Git ancestry, host sources, worktree currentness or that later hosted gate.

The test runner took a full received-input digest census before and after execution and found all 37 input files unchanged. The reviewer did not invoke the author's mutating historical runner. Both independent executions used their exact pinned imports, cleared the subject-override environment variable and retained raw stdout/stderr, exact argv, test hashes, times and exits. The reviewer runner itself completes after recording both statuses; its process success does not override the reviewer test process's exit 1.

## Executed controls

| Program | Result | Scope |
|---|---:|---|
| Unchanged author `adapters.test.mjs` plus `adjacent.test.mjs` | **27 pass, 0 fail**, exit 0 | Reproduction of the author's final source controls on the received copies |
| Independently authored `reviewer.test.mjs` | **11 pass, 1 fail**, exit 1 | Twelve additional bounded source/API cases; RL4 is BRI-1 |

Both programs report zero cancelled, skipped or TODO cases. They were executed by Node `v24.22.3` without a browser, build, network, native execution, real Moon producer or actual host installation.

The four additional bridge controls passed: independently evaluated installer reentry retains one provider and ID sequence; post-install revocation leaves one permanent noncurrent slot; nested allocation refuses without consuming an identity; and lookup does not acquire function-owned `.call`/`.bind`. These remain unit observations. They do not demonstrate the real bootstrap/refined IIFEs or prove the builder includes the parent module once.

Three additional ordinary eligibility controls passed: zero rate/nonzero original observation preserves the original discontinuity rule without adding a preview lease; replacing the original job observer during a native identity observation refuses without lifecycle actions; and negative rate remains bound to the original observation after later observation records appear. RL4 then failed as described above. The helper does not invoke acting lifecycle methods in these cases. Held appearance remains outside this helper and retains the separate author control and contract.

Four additional preview controls passed: strict-true/throwing original callbacks; source metadata replacement during actual lazy raster acquisition; inherited/nonenumerable blend results refusing without accessor invocation; and post-callback metadata accessor/source API replacement refusing. The complete selected `blend.result ?? next`, exact V3 payload copies, original callback identity, producer metadata reference fences and provider observations remain present. These are not actual private `blendBackdrop`/star-join execution or scientific qualification.

## Source/API assessment and remaining limits

The bridge forwards the exact parent exports and has transient call-reentry sets plus a document-lifetime serial. It does not add a parent publication owner map. Current producer/module provenance remains a trusted installer/build binding, as the API contract explicitly states; runtime function shape checks do not authenticate a forged provider. No reset or uninstallation interface is present. Permanent-stale-slot behavior and monotonic surface IDs are deliberate, observed behavior.

The preview adapter rejects enumerable metadata accessors, retains complete V3 metadata and raster data, and does not replace the actual selected source with the legacy projection. Lazy raster fields remain part of the exact parent contract. Neither this review nor `Object.freeze` establishes immutability of typed-array elements or arbitrary nested producer metadata; those producer/consumer contracts remain explicit.

No host import, builder input, generated artifact, Moon owner, scalar backend, publication clock, factual weather authority or activation gate was changed by the author proposal or this review. Actual generated two-IIFE topology, complete host effects/recovery, canonical Moon exact-selection withdrawal/retirement, the asynchronous cloud producer/operator and current native evidence remain deferred. The author histories remain exact: initial 24-control seed 4 pass/20 fail; first implementation 24 pass; three adjacent pre-repair controls 1 pass/2 fail; final author controls 27 pass. Their original files and claims were not rewritten.

This reviewer is a separate non-author agent with inherited project context, including the proposal summary. This is not a blind or fresh-context review. The known controller check returned `ambiguous controller population: 0`; no controller, route, state recovery, formal audit receipt or owner judgment has been synthesized.

## Reproduction

From the review directory, the already received input may be checked with the immutable input verifier at `input/verify-packet.py`. The recorded tests can be reproduced without overwriting the evidence by running:

```sh
node --test --test-reporter=tap --test-concurrency=1 input/tests/adapters.test.mjs input/tests/adjacent.test.mjs
node --test --test-reporter=tap --test-concurrency=1 tests/reviewer.test.mjs
```

The second command is expected to fail RL4 on the exact V1 subject. Do not relabel that failure as a passing historical control after a later repair.
