# Continuing independent receiving — optional bridge host-input repair V2

## Verdict

**BLOCKED FOR SOURCE ADOPTION: BRI-2 is open.** V2 closes the original BRI-1/RL4 generation-change counterexample under the declared narrower data-record contract. A focused adjacent review found that the new validation still admits a nonenumerable nested proxy, whose final validation trap can invalidate the original lifecycle epoch after its last check.

This is a continuing non-author source/API review. It supplies no formal IMPLEMENTAUDIT receipt, adoption authorization, actual host qualification, native qualification, owner acceptance or closure. No source repair or canonical mutation was performed by this reviewer.

**Received V2 manifest:** `c00867ad787abc35bab14ab9625404bd2287d55c8205eb16cfcf0243af7adc2c`.

**Changed helper SHA-256:** `041a903f72b7913b4757e3a23286113e59314bee7ead23f548bd46e16d225c59`.

## BRI-1 receiving

The exact unchanged twelve-control reviewer program from V1 was rerun on both received subjects. Its digest remains `fc89d3a5f301d64ccf5e18ea1c39323c95f1b3be900cca5b2b41eef3cc917286`.

| Subject | Result |
|---|---:|
| Exact V1 `ccab4d8237e18bf0ffd1dab009d79794f7447fc9bbfbc1c527219fa9e079e6d0` | 11 pass, **1 fail**, exit 1; RL4 remains the failure |
| V2 `041a903f72b7913b4757e3a23286113e59314bee7ead23f548bd46e16d225c59` | **12 pass**, exit 0 |

V2 observes the same supplied snapshot, preserves the original accepted UTC and pause values, then validates a private copy of its remaining native identity after the final clock observations. The original unchanged native predicate therefore sees the generation changed by RL4 and rejects it. This is evidence of repair of the exact counterexample, not a rewrite of the V1 failed observation or a general proof that all late changes are fenced.

The narrower input contract is explicit in `subject/API-DELTA.md`: non-clock accessors, custom prototypes, functions, symbols and proxies should refuse; root UTC/pause accessors retain bounded support. Own data descriptors replace live reads for the final lifecycle/job fields. Existing getter-bearing non-clock tests now pass by refusing the getter before its side effect; their passing result must not be interpreted as replaying that side effect. No original clock, epoch, identity, job, accepted-UTC age, discontinuity threshold or held-mode rule is replaced by the repair.

## BRI-2 — nonenumerable nested proxy survives the claimed proxy refusal and invalidates the epoch

**Affected code:** `hostNativeDataShape`, `hostNativeCurrentSnapshot` and the final return in `captureNativeRefinedEligibility.current()` inside the exact V2 helper.

The final shape validation runs after the last `identitiesCurrent()` call. It recursively traverses all own property values, including nonenumerable values. However, the first `structuredClone(state)` omits nonenumerable properties, and the final `values` construction includes only enumerable non-clock properties. A nested proxy stored in a nonenumerable property is therefore traversed twice but never reaches the clone operation that is supposed to reject proxies.

Reviewer control RN2 places a proxy in a nonenumerable extra data property of an otherwise ordinary native snapshot. Its `getPrototypeOf` trap changes the actual original lifecycle epoch on the second shape traversal. All actual lifecycle and job fields remain ordinary data properties. The snapshot's UTC, numerical data and native identity remain unchanged.

The exact distinguishing code is:

```javascript
const epoch = lifecycle.epoch;
let shapeReads = 0;
const hidden = new Proxy({}, {
  getPrototypeOf(target) {
    if (++shapeReads === 2) lifecycle.epoch++;
    return Object.getPrototypeOf(target);
  }
});
Object.defineProperty(state, 'diagnostic', {
  enumerable: false,
  value: hidden
});
const allowed = record.current(state, 0);
```

The test then establishes all of the following before its final expected-refusal assertion fails:

| Observation | Actual result |
|---|---|
| Shape traversal count on the hidden proxy | 2 |
| Original lifecycle epoch | Incremented by 1 |
| Original job epoch versus lifecycle epoch | Unequal |
| `record.current(state, 0)` | **true** |
| Expected result under the declared contract | **false** |

This is more than an unobserved proxy-detection claim: the helper returns eligibility after the original lifecycle has actually changed in this bounded model. It directly contradicts the explicit promise to refuse proxies, including nested/nonenumerable inputs, and the retained original epoch fence. The reproducer does not replace a clock, invoke another native capture, rebase the selection, use a non-clock accessor or supply a new job.

The fixture is an injected invalid input used to test refusal. No actual host or native incident is claimed. The real hook compatibility fixture described below returns ordinary data and does not exercise this proxy path.

**Required response:** close the mismatch between full shape traversal and the graph actually checked for cloneability, and ensure original lifecycle/job validity is not left behind any permitted material observation. Any repair must keep the original clocks and job, declare its supported record shape, preserve BRI-1 and BRI-2 negatives, and receive an independent check. This review does not prescribe or apply a source implementation.

The complete independently authored reproducer is in `tests/shape-adjacent.test.mjs`; its exact digest, raw TAP failure, process exit and times are in `runs/new-reviewer-v2/`. No extra optional testing was added after this concrete defect was reproduced.

## Independent execution

| Program and exact subject | Pass | Fail | Exit |
|---|---:|---:|---:|
| Original reviewer twelve, exact V1 | 11 | 1 | 1 |
| Original reviewer twelve, V2 | 12 | 0 | 0 |
| Original author controls, V2 | 27 | 0 | 0 |
| Author's focused repair controls, V2 | 9 | 0 | 0 |
| New independent shape-adjacent controls, V2 | 2 | 1 | 1 |

All five executions report zero skipped, cancelled or TODO cases. The nine focused author controls were independently rerun on V2; the author's recorded V1 result of 1 pass/8 fail was received and hash-verified, not independently rerun here. The original reviewer twelve were independently rerun on both versions exactly as requested.

The two passing new controls establish that an **enumerable** proxy introduced during the final UTC read is rejected, and that a valid null-prototype snapshot containing a nonenumerable plain data record remains accepted. They isolate the nonenumerable proxy omission in RN2 rather than demanding rejection of all nonenumerable properties.

`run-review.py` records both successful and failed test processes, exact commands, cwd, test hashes, raw stdout/stderr and execution times. Its own process returns normally after recording results; that is not a passing status for the failed test processes. Node was `v24.22.3`. The complete received 63-file V2 subject remained byte-identical before and after all executions.

## Source and contract receiving

The independently authored integrity program verified the V2 seal, all 61 listed manifest members (461,053 bytes), and the full 63-file census. It also reverified the unchanged complete V1 author packet and the unchanged complete V1 reviewer packet. Their original failures and seals remain intact.

The complete eight-file proposed source set was compared with the exact V1 subjects. Only `real-sky/native-composition-host-inputs.mjs` changes. The published patch was independently reconstructed byte-for-byte using the before/after source. The preview adapter section following its metadata-boundary marker is byte-identical. The bridge remains exact `98f2155593641b8bc2bc79c8afe5f17f5c8ac65a97e30b5a86ceb27ad43bb196`.

All six dependencies match on both subjects, their bound original paths and their current canonical repository byte counterparts. This includes exact V3 parent `f8c8250a003834b827ec7dae114cec1d77909f913f6aa1d0ac6b8c252d325b59`, publisher, lifecycle, native contract, cloud transfer and queue. The original author programs and original reviewer program are unchanged. The planning base remains the received `bb13ad870ae2a8d2fee38d94620783f265171e99` binding; no whole-worktree or Git-ancestry claim substitutes for it.

The ordinary helper still performs no lifecycle `observe`, `capture`, `current`, `invalidate`, `now`, host capture or lunar adoption call. The age check uses the same original job and inclusive 30,000 ms accepted-UTC bound. The clock-discontinuity equation retains its original anchor/rate and inclusive 1,000 ms limit, including zero and negative rates. No 200 ms lease or new clock is introduced. Held appearance remains outside this ordinary helper. BRI-2 concerns eligibility after a late injected epoch change; it does not change these conclusions about the source's retained arithmetic and intended ownership.

## Actual `capture(false)` compatibility scope

The full copied `native-host-hooks.js` was read and independently hash-joined to its current canonical bytes at `3e16fae851b75593ae863bf1663ec804334b31798321b9ef7991f83945e79753`. The source's `capture(false)` returns an object literal with ordinary own data, camera/weather records, an optional copied elevation-owner record, and optional appearance metadata/refined basis. The source explicitly avoids full-presentation lunar acquisition in this mode.

RC5 was independently rerun as part of the nine repair controls. It executes that exact hook source in the same JavaScript realm with bounded native inputs, calls `capture(false)` before helper acquisition, then uses the returned record with the real lifecycle/job/helper. Ordinary currentness and the original 30-second boundary pass; source-read counts do not increase during helper checks and no lunar adoption occurs.

This demonstrates compatibility of the stricter profile with that exercised source fixture. It does not verify every production weather/appearance population, native timings, browser semantics, generated artifacts or an installed currentness call site. The two private copies and graph validation add work that has no measured native timing qualification in this packet.

## Independence and remaining boundaries

This is the same separate non-author reviewer continuing V1 receiving with inherited project context. It is not a new blind or fresh-context review. The author received the earlier exact reviewer program before writing V2. Root independently suggested the same hidden-proxy/final-lifecycle gap after RN2 had already executed; the existing epoch counterexample was retained instead of adding a redundant disposed-field variation.

Only this isolated review directory was written. No author packet, canonical repository, Git state, branch, build, browser, workflow, network service or external comment was changed. Root's separate passive bootstrap work uses the unchanged bridge and is not reviewed or qualified by this packet. The host-input helper is not thereby installed. Actual generated topology, full host effects/recovery, canonical Moon exact-selection retirement/withdrawal, cloud producer/operator, native qualification, owner judgment and whole-RLGWO completion remain separate.

The known zero-controller discrepancy remains unresolved. No controller, route, formal audit-state or lifecycle receipt was fabricated.

## Direct reproduction without overwriting evidence

From this review directory:

```sh
cd subject/before
node --test --test-reporter=tap --test-concurrency=1 tests/reviewer.test.mjs
```

That exact V1 run should retain the RL4 failure. From the review directory, the new V2 failure can be reproduced independently of historical runner scripts:

```sh
node --test --test-reporter=tap --test-concurrency=1 tests/shape-adjacent.test.mjs
```

The latter command should report RN1 and RN3 passing and RN2 failing on the exact V2 helper. Later repaired sources must receive a new packet; neither failed historical result is to be relabelled.
