# R002F-A2 repair re-review

## Disposition: GAP-REVISE

The exact repair passes **138/138 packet controls** and **15/15 unchanged portable original review controls**. These are independent executions against the repaired source, not reliance on the root's reported results. The original recorded counterexamples are repaired.

Two adjacent consequential gaps remain: a reentrant callback accessor can overwrite an already completed receipt's phase, and completion can remove a tile whose custody changed inside a final retirement observation. A separate seven-case adjacent population reports **4 PASS / 3 FAIL, exit 1**. Its failures are R1, R2 and R3 below. The candidate is therefore not given a component PASS.

This is a source-component engineering review only. It confers no parent-integration readiness, formal audit lifecycle verdict, native/visual qualification, merge authority, acceptance or closure. No implementation was edited.

## Subject and custody

- Base: `0c111f478272d613c202d91772d56a8c16525b01`.
- Repair manifest SHA256: `cd13b2e355d613abc2d1b3d71e8949ed76600d3394bef79062e08d75d3cb1d78`.
- Repair composition SHA256: `0b8230f5324980c1958dd3b278ac900a3acc724c09df673263a8f655a3a879b1` (43,478 bytes).
- Publication-interface SHA256: `0bcfd933645e3eb44540648111023cceddedec15ae1b8c4e7730c604fa9486d8`.
- Previous source SHA256: `f1b0ab9ccad53611003213341c58d907a4109aaecd35bcd0bf8ba57447666e40`; its original disposition remains GAP-REVISE.
- All **14 repair packet files** verified before and after review with identical results (`packet-before.json`, `packet-after.json`). The supplied patch reconstructs the exact candidate in memory (`patch-verification.json`).
- All **30 files in the original review evidence manifest** remain unchanged, and that manifest still hashes to `cd58b17c11792f5b753084a164f50a6780e752bce43162e766b50294b26d48ef` (`previous-evidence-preservation.json`). No original test, failure output or report was overwritten.

The actual source diff and revised interface were read. AGENTS, the plan, baseline composition, cloud transfer helper, and five prior control files retain their original hashes. The newly registered 15-case file is exactly the original test after its single import relocation (`canonical-test-portability.json`), and is included in the registered command's argv, covers and inputs (`registration.json`).

## Status of the original four findings

| Original finding | Result on this repair | Boundary retained |
|---|---|---|
| F1 callback substitution through accessors or own `.bind` | Original A1–A4 now pass. Owner, retirement and recovery fields are destructured once, then validated and bound through the intrinsic. | A distinct phase-reentrancy gap remains after retirement/recovery capture; see F5 below. |
| F2 foreign retained-tile custody | Original B1–B3 now pass. A tile already under a foreign parent is refused; membership consistency and removal completion are checked. | The broader custody invariant remains open when transfer occurs after membership observation but before removal; see F2-R below. |
| F3 cloud terminal state after currentness callback | Original C1–C2 now pass. `valid` checks disposed/revoked after the supplied predicate returns. | The added resource-callback disposal controls also pass. No further gap found in this bounded path. |
| F4 original source eligibility after filter readiness | Original C3–C5 now pass. Logical readiness checks source validity after the resource observations, followed by resource identity and terminal flags. | Two-axis resources remain research-only, and passing adapter controls is not native filter qualification. |

The other three cases in the unchanged original population remain passing. These results credit the actual narrow repairs without rescoring the original source's failures.

## F5 — Reentrant method capture can revoke the winning completed receipt

**OPEN — requires revision.** Actual source: `real-sky/native-composition.mjs`, **175–179** and **190–194**. Supporting phase/error behavior: **165**, **167–185**. Contract: receipt phases and complete/current activation remain explicit in the publication-interface's “Receipt and recovery” section; method capture does not authorize changing an already consumed phase.

`complete` verifies `committed` and currentness before reading retirement methods. `abort` verifies an eligible phase and ownership before reading recovery methods. Those getters can reenter the same receipt. Neither method rechecks phase/reservation after capture before writing `completing` or `aborting`.

R1 calls `receipt.complete(...)` with a `retire` accessor that synchronously completes that same receipt through an ordinary inner call. The inner call succeeds and establishes the completed receipt. The stale outer call then writes `completing`; its later failed ownership check writes `superseded` into the very same record.

R2 starts an outer `abort(...)`; its `withdraw` accessor synchronously completes the same receipt. The outer abort then writes `aborting`, and its failed ownership check again overwrites the completed record with `superseded`.

| Test | Observed on exact repair | Expected boundary | Result |
|---|---|---|---|
| R1 | Inner completion `true`; outer completion `false`; final status `superseded`; `receipt.current()` false; `publication.completed` still points to the receipt; transaction null. | The successful inner completion remains `complete` and current; the stale outer attempt rejects without rewriting it. | FAIL |
| R2 | Inner completion `true`; outer abort `false`; withdrawals 0; final status `superseded`; current false; `publication.completed` still points to the receipt. | Recovery that lost its eligible phase during capture cannot revoke the completed receipt. | FAIL |

The positive P1 performs the analogous reentrant capture at `stage.commit`. That path already has a post-capture `prepared()` fence and correctly preserves the winning inner commit. This demonstrates the missing transition guard in the receipt methods without claiming that all reentrant API calls fail.

**Narrow repair direction:** after capturing/validating/binding the external methods, recheck the exact allowed phase and transaction/currentness before changing phase or invoking retirement/recovery. If the capture consumed or superseded the transaction, return without writing a failure disposition into the winning completed record. Keep original predicates and intrinsic binding; do not add a clock or grace period.

## F2-R — Cached custody can authorize deletion after a retirement callback transfers the tile

**OPEN — requires revision.** Actual source: `discardOwned` at **96–103**, called with `completeCurrent` at **182–184**. The related presentation guard is at **85–94**; that adjacent presentation route was inspected but not given a separate dynamic-failure claim here. Contract: exact owned recovery and successor protection, including refusal of unknown foreign custody, remain required by “Receipt and recovery.”

`discardOwned` captures `attached = this.ownedTile(tile)`, then calls `current()`, and later removes the tile based on that earlier Boolean. During completion, `current` is `completeCurrent`, which includes the external retirement observation. That observation can reenter another custodian before removal. The subsequent source/current checks do not re-establish the exact node-parent relationship.

R3 first completes A and commits B. Both `owns` and original `current` are pure predicates returning true throughout. The second retirement observation moves A's predecessor tile to a foreign parent. This occurs after `discardOwned` captured its old attachment and before `tile.remove()`. The old coordinator removes it from the foreign parent, returns completion success and reports `complete`.

Exact recorded operation sequence:

1. Foreign parent adopts predecessor tile 5 (`append`, parent 7).
2. Old completion removes tile 5 (`remove`).
3. Completion returns true with status `complete`; `remainedForeign` is false.

This is a finite coordinator-owned custody check around an external callback. It is not a demand for blanket atomicity of arbitrary parent effects, and the witness does not mutate `owns` or original eligibility. The failed invariant is the use of an old attachment observation as permission for a later deletion after the callback transferred custody.

The positive P2 verifies that the new actual-membership check correctly retains a failed transaction when a removal silently leaves the owned tile attached. The original B1–B3 verify that foreign custody present before the guard is detected. Those protections are valuable but do not close R3.

**Narrow repair direction:** retain potentially costly membership observations before the final original-eligibility check, then apply cheap exact node-parent/resource identity fences after callbacks and immediately before the coordinator's mutation. If those identities changed, refuse without removing or reparenting the foreign node, preserving recovery custody. Do not repair this by putting a new costly observation after source eligibility or by introducing a timing allowance.

## Independent execution results

| Population | Pass | Fail | Exit |
|---|---:|---:|---:|
| Legacy solar publication | 12 | 0 | 0 |
| Publication transaction | 21 | 0 | 0 |
| Publication counterexamples | 19 | 0 | 0 |
| Publication repair controls | 10 | 0 | 0 |
| Cloud snapshot controls | 61 | 0 | 0 |
| Registered original boundary controls | 15 | 0 | 0 |
| **Packet population subtotal** | **138** | **0** | **0 for all six files** |
| Unchanged original portable population, separately rerun | 15 | 0 | 0 |
| Fresh adjacent repair population | 4 | 3 | 1 |

The portable rerun duplicates the original 15 cases and is not counted as 15 additional unique controls. The adjacent positive cases are P1 (reentrant stage capture), P2 (unsuccessful removal retains custody), P3-current and P3-isReady (resource callback disposal refuses logical readiness). The only adjacent failures are R1, R2 and R3.

`preservation-and-original-runs.json` and `adjacent-discriminators-run.json` retain the exact commands, source hashes, exits, counts and output hashes. All stdout/stderr streams are preserved. Original timing controls retain their own original deadlines; the new adjacent tests introduce no timing policy and use deterministic callbacks.

Runtime: Node **24.22.3**, V8 **13.6.233.17-node.63**, Linux x64. Binary SHA256: `acbe4b8d9153b841ed0697cbfc4f93e767386620edb745ab9358306c0a6f31aa`. Node used a 128 MiB old-space cap; all subprocesses were bounded at 8 or 15 seconds within 45-second commands. No browser, build, network effect, repository mutation, commit, push or comment was performed.

## Portable reproduction

The adjacent test file accepts the same single absolute-path candidate override as the original portable population:

```bash
A2_REVIEW_COMPOSITION=/absolute/path/to/real-sky/native-composition.mjs \
timeout 45s node --max-old-space-size=128 --test --test-reporter=tap \
adjacent-discriminators.test.mjs
```

Its source SHA256 is `953ca64e64803769ca8911228430052d25d57eaea365b17d3424fbe7a16f699b`; original stdout SHA256 is `c2d4e6a02360b71aaba845d0eba529a938340b27629d66b247bef6cb5ffc04b2`; stderr is empty (`e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`). The actual class/helper are imported; no implementation is embedded in the adapters.

## Nonclaims and next decision

Preview/refined integration, canonical Moon behavior, generated source admission, repository-wide regression/census verdict, native filter loading and pixels, Safari, physical fidelity, experiential fidelity, timing/appearance acceptance, and final acceptance remain unassessed. Both physical and experiential fidelity remain **NONVERDICT**. The packet's optional research-only cloud seam remains exactly that scope.

The root owns reconciliation and repair. Preserve this repair subject and its new failing population alongside the original GAP evidence, then provide a new immutable candidate identity for targeted re-review. No readiness or acceptance decision follows from the 138 passing controls while the two residual findings remain open.

## Exact execution identities

The table below is generated from the preserved run records.

| Population | Input SHA256 | Exit | Stdout SHA256 |
|---|---|---:|---|
| native-solar-publication | `b174455d71500ad1e69745f2ce4b050fa9e16cb061355114e92f322dae577803` | 0 | `2f000fd28d0d6f3a26bba990d53284f779fc5c135dc7fbb5bf23b7225e502724` |
| native-publication-transaction | `ba61ec68899725721fcb8324d91d094a627cc0751d6f13c531b0979f8e313f8a` | 0 | `2f6c9e455fed6de00fea90c25fb2860f5f0dc2e405d169f52ae58df761b44f25` |
| native-publication-counterexamples | `09abf5bfc64f637c858626217fc0825f52bb05dc8024e10fc11b8ea650cdef41` | 0 | `16d69afa141dc2726e9d7f4a18460a14940e49aadbf5ff8e4fa391008a1e79be` |
| native-publication-repair | `f533bcada427d714352c86ec044255d017207c3ee11c2dc075f212f02a6752ae` | 0 | `f132a610354e5dc6722f6c876b4d276334c6bfffbb9f675a242a5a6346c7440f` |
| native-cloud-snapshot | `e251676bfa0dfe33838fb7104bdf046458e407e3bcf5a4e6a9621079ce41dc49` | 0 | `21adce056dc1573ce390eedf98c10bd3c2863cb24dac8ef04b5b5d3fd12832ae` |
| native-publication-cloud-boundaries | `b1e1f49c1e5d0f52f41536249f4a3cd5c4c0eaa86969c894716260453375c632` | 0 | `7b27c6c298a0545d650893711e4d0b4f3645c575633a50b834f46a6c3dcc483a` |
| unchanged-portable-discriminators | `aacf3243eab8140fb4226ac1de5d088ad50cc731c32f2247ea0317a27bafad68` | 0 | `6db7aa675ca006ab33e14e375ab324fa2c6d95fc52bd3a865c0a191adabad02a` |
| adjacent-discriminators | `953ca64e64803769ca8911228430052d25d57eaea365b17d3424fbe7a16f699b` | 1 | `c2d4e6a02360b71aaba845d0eba529a938340b27629d66b247bef6cb5ffc04b2` |

All eight stderr streams are empty, SHA256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`.
