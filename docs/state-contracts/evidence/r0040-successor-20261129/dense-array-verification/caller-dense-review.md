# R0040 caller contract — independent dense-array delta review

Report state: **FINAL**  
Verdict: **PASS — supplied-data completeness correction only**

## Reviewer attestation and scope

- Reviewer: ChatGPT delegated reviewer `/root/review_caller`, continuing my own earlier caller-contract reviews.
- This is a **non-author continuation**, not a fresh conversation or a newly independent reviewer identity. My earlier review context was used and is disclosed.
- New author reasoning/reports consulted: **none**. Other new review reports consulted: **none**. Agent status lists consulted: **none**.
- Reviewed scope: only the three frozen files' diff against exact HEAD `64aa930964db59fc4c1daa99b8b826adb394e1ce`, plus focused offline execution of that delta and the relevant existing guards. The module delta is seven added and three removed lines.
- Observed base tree: `d462d6e768a85942538772be13998c54b52a1175`.
- Authority: technical findings only. No runtime, acquisition, owner, audit-closure or lifecycle authority.
- Repository remained read-only. All scratch writes used the permitted `receiving/caller-dense-review*` prefix. No repository edit, staging, commit, comment, browser, server, native acquisition or workflow was performed.

## Frozen identities

The packet SHA-256 was checked before reading it. All three source hashes and byte counts were then checked before inspecting the diff, and checked again after focused execution. Every value matched.

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| `receiving/caller-dense-review-packet.json` | — | `6358fe4007c9ab7a7272a3ad59c72f6b765bdfc1a97dc53086c7dfc117c0035a` |
| `tools/qa/r0040/caller-contract.cjs` | 32054 | `d8190b1e7bade2138cd815ec2948bedace64f90460e8c8be49eaecc5aa3f4637` |
| `tests/r0040-caller-contract.test.cjs` | 38740 | `9ceb51168820f2c1e1a96612685b7c5c9573b8082e18cde548208dee99566876` |
| `docs/state-contracts/R0040-caller-contract.md` | 23507 | `47985cd1011292c28ccf6a2a28e663a302b7c270c901bea8b9489f9111d2f15e` |

The exact HEAD module extracted with `git show` hashes to `b3673593921205566ae097f9bd91031e357b710a14f4865ec9b558e77f07f6dd`. The HEAD test source used for its generic fixture declarations hashes to `e1d1c1f03d96ebad4d71fa4546f925fbf803033c391fd4e8f8c55ee2b9a59bd6`. These are the previously published health-404 source identities, not the new dense-array test helper.

## Original bug independently reproduced from exact HEAD

I extracted the HEAD module and HEAD test source into permitted scratch files. The independent probe evaluates only the published generic `fixture()` declarations before `function gate(`; its contract import is stubbed during fixture construction. It does not use any new author helper or the added dense-array tests to construct the counterexamples.

Starting with the healthy receipt's length-two `documents` array, I deleted own index 0, index 1, or both, then inserted null-valued non-index properties named `4294967295` and/or `4294967296`. Actual execution produced:

| Own document indices remaining | Array length | Exact HEAD terminal admission | Corrected terminal admission |
| --- | ---: | --- | --- |
| `0`, `1` | 2 | true | true |
| `1` | 2 | true | false |
| `0` | 2 | true | false |
| None | 2 | true | false |

In the last case the HEAD implementation admits a length-two population containing **zero own document records**. The decimal-looking replacement properties preserve the old key-count check, while semantic `forEach` traversal omits the holes. The corrected implementation returns `schemaValid: false` and `DENSE_ARRAY_REQUIRED` for all three malformed populations. Inputs remained unchanged during these comparisons.

## Technical finding and disposition

**The reported omission gap is corrected. No new material gap was found in this bounded delta.**

At `caller-contract.cjs`, lines 108–114, the preflight first requires exactly `length + 1` own keys, then requires ownership of every canonical index from `0` through `length - 1`. For an ordinary array, its own `length` property and those required distinct indices exhaust that exact key count. Consequently, a noncanonical, out-of-range or other extra property cannot replace a missing index or coexist with a complete index set. This remains true for nonenumerable extra properties because the earlier enumeration uses all own keys.

This check precedes semantic traversal. Existing proxy and prototype guards run before it; the later per-index descriptor check still rejects accessors and nonenumerable indices without reading their values. `Object.hasOwn` also rejects a missing index when `Array.prototype` supplies an inherited value. The added loop remains bounded by the existing 10,000-member array limit. The data, depth, diagnostic and truncation limits are not widened.

Documentation at lines 86–95 accurately describes these supplied-data requirements, including the distinction between a legitimate empty array and whether its individual field schema permits an empty population. No corrective action is requested within this review's scope.

## Independent corrected-source probes

The reusable probe is `receiving/caller-dense-review-probes.cjs`. In addition to the four HEAD/corrected comparisons above, it executes **48 independent corrected-source cases**, each invoking both public APIs and checking the requested admission result, continuation behavior, prototype-only flag and all four runtime/qualification/acceptance flags remaining false.

| Category | Cases | Result |
| --- | ---: | --- |
| Healthy dense product; singleton health with permitted empty populations | 2 | PASS |
| Noncanonical, decimal-looking and out-of-range replacement keys | 13 | PASS |
| Extra enumerable/nonenumerable keys on dense and empty arrays | 4 | PASS |
| Expected document/source/argv/route/CSS/rule/computed/placement arrays | 9 | PASS |
| Initial-observation source/argv/request/CSS/rule/computed/placement arrays | 7 | PASS |
| Terminal caller-after/source-after/census arrays | 3 | PASS |
| Inherited indices via custom and ordinary array prototypes | 2 | PASS |
| Own accessor/nonenumerable indices, null prototype, symbol extras, proxy arrays | 5 | PASS |
| Array-member, aggregate-node and nesting-depth budgets | 3 | PASS |

Own-property descriptors, values and prototypes were compared before and after the ordinary and malformed-shape probes. The two large member/node budget probes omit this additional snapshot to keep their resource cost proportionate; their rejection predicates were independently asserted. Observed inherited-getter calls: **0**. Own-index-getter calls: **0**. Proxy-trap calls: **0**. The temporary inherited value placed on `Array.prototype` exists only inside the isolated probe process and is restored immediately after its case.

## Focused repository controls and commands

Node runtime: `v24.22.3`.

I executed the 11 new dense-array controls plus nine directly relevant existing controls for malformed objects, immutable inputs, bounded data/diagnostics and the narrow health-404 behavior. Observed result: **20 tests, 20 pass, 0 fail, 0 cancelled, 0 skipped**. The full 128-test population was not rerun or claimed by this review.

Commands run:

```sh
git rev-parse HEAD HEAD^{tree}
git diff 64aa930964db59fc4c1daa99b8b826adb394e1ce -- tools/qa/r0040/caller-contract.cjs tests/r0040-caller-contract.test.cjs docs/state-contracts/R0040-caller-contract.md
git show 64aa930964db59fc4c1daa99b8b826adb394e1ce:tools/qa/r0040/caller-contract.cjs > /workspace/scratch/03904059ffe0/receiving/caller-dense-review-head.cjs
git show 64aa930964db59fc4c1daa99b8b826adb394e1ce:tests/r0040-caller-contract.test.cjs > /workspace/scratch/03904059ffe0/receiving/caller-dense-review-fixture-head.cjs
node /workspace/scratch/03904059ffe0/receiving/caller-dense-review-probes.cjs /workspace/scratch/03904059ffe0/salah_widget
node --test --test-reporter=tap --test-name-pattern='dense array preflight|aggregate node exhaustion|oversized object populations|long object keys|schema diagnostics are capped|deep diagnostic paths|unknown, inherited|validators neither mutate|health literal empty 404 admits|health literal empty 404 allowance rejects product' tests/r0040-caller-contract.test.cjs
```

Hash verification used SHA-256 over the packet and exact file bytes; the packet's three byte counts were also asserted. The independent probe itself asserts the exact HEAD module, HEAD fixture-source and corrected module hashes before loading them.

## Final decision and limitations

**PASS for the exact frozen dense-array correction.** The demonstrated missing-document admission is closed before semantic traversal, healthy populations remain admitted, and the requested descriptor/prototype/budget behavior is preserved in focused execution.

This establishes completeness only within the supplied array representations. It does not authenticate observations, prove that a caller retained all real documents or requests, establish pre-document gate ordering, or supply actual browser/process/PID-fd/source/cleanup evidence. Ordinary own-key enumeration and upstream object construction/parsing retain their previously documented limits. The real peer health-404 mapping, runtime and capture admission, physical or visual qualification, owner acceptance, integration and lifecycle decisions remain outside this technical review.
