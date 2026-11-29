# R002F-A2 combined publication/cloud component review

## Disposition: GAP-REVISE

The exact combined source has four independently reproduced component gaps. The included controls pass **123/123**; the fresh review population has **15 tests, 3 pass, 12 fail, exit 1**. The 12 failures map to four findings below. No implementation was edited. The immutable packet and all 13 listed files match their supplied identities before and after review.

This is a fresh non-author engineering assessment of the optional publisher and immutable-cloud helper. It is not a formal IMPLEMENTAUDIT lifecycle verdict, native/browser qualification, parent integration approval, merge decision, owner acceptance, or closure. No governor route envelope was supplied; the packet's successor plan also records that it has no inherited controller. The reviewer has no delegated mutation or acceptance authority.

## Exact subject and evidence

- Base commit: `0c111f478272d613c202d91772d56a8c16525b01`.
- Manifest SHA256: `98cc7e69f2a002f3f781d873615e93ca32d0b47f9a3b572c684e999cf8b174ff`.
- Composition SHA256: `f1b0ab9ccad53611003213341c58d907a4109aaecd35bcd0bf8ba57447666e40` (41,831 bytes).
- Primary specification: `docs/state-contracts/R002F-A2-publication-interface.md`, SHA256 `e99baa6fef6fc3c817dc25f3ac7b65d487b02564f5a3b883c815d7c057fbc6a0`.
- Runtime: Node `24.22.3`, V8 `13.6.233.17-node.63`, Linux x64. Node binary SHA256: `acbe4b8d9153b841ed0697cbfc4f93e767386620edb745ab9358306c0a6f31aa`.
- `packet-before.json` and `packet-after.json` contain identical, complete 13-file verification records. `patch-verification.json` confirms that all four source-patch hunks, applied in memory to the supplied baseline with every context/removal line checked, reconstruct the exact composition bytes above.
- `included-test-runs.json`, `fresh-discriminators-run.json`, and `portable-discriminators-run.json` retain exact commands, exit codes, input hashes, stdout hashes and stderr hashes. All stderr files are empty. Raw outputs remain intact.

Source anchors below refer to the immutable packet's `real-sky/native-composition.mjs`. Contract anchors refer to its publication-interface document. Observations come from `fresh-discriminators.stdout.txt` and the extracted `fresh-observations.json`; they are recording-adapter evidence, not native pixels.

## F1 — Publication callback capture can substitute original predicates

**Requires revision.** Source anchors: owner validation/binding at **119–120**, retirement validation/binding at **155–156**, recovery validation/binding at **169–171**. Contract anchors: original predicates at **58–63**, captured-method agreement at **74–79**, actual retirement at **104–106**, original predecessor eligibility at **108–114**.

The publication API validates methods through property reads, then reads the properties again to bind them. It also calls each function's own `.bind` property. An accessor can therefore replace the validated method, and a callable with an own `bind` property can return a different predicate without ever invoking the supplied original predicate. These are accepted inputs under the current callable checks; no consumer implementation was embedded or substituted in the test.

| Fresh case | Observed behavior on this subject | Result |
|---|---|---|
| A1 | `owner.current` was read twice. Its first method, returning false, was called zero times; the replacement was called five times. One controlled visible effect ran and the receipt became `committed`. | FAIL |
| A2 | The supplied current function returned false, but its own `bind` hook returned a true predicate. Original calls: 0; bind-hook calls: 1; visible effects: 1; receipt: `committed`. | FAIL |
| A3 | The first `retired` observation returned false but was never called. The second accessor value was used, and completion returned true with status `complete`. | FAIL |
| A4 | The predecessor's supplied current function returned false. Its own `bind` hook substituted true; restoration ran once, withdrawal never ran, and abort returned true with status `aborted`. | FAIL |

The matched positive A0 rejects a normal false current predicate before any write. The failures are thus not an assertion that all ordinary guards are absent. They show that the API can discard the exact predicates it was required to use.

**Repair boundary:** capture every owner, retirement and recovery field once; validate and invoke only the captured values; bind without consulting a function-owned `.bind`. Recheck phase/reservation after potentially reentrant capture before authorizing effects. Preserve TypeError handling for malformed explicit calls, and retain the original predicate/deadline semantics. The cloud resource admission code already uses captured fields and intrinsic binding at 455–465, but that protection is absent here.

## F2 — Ordinary completion and recovery do not enforce retained-tile custody

**Requires revision.** Source anchors: reattachment at **78–84**, unconditional owned discard at **86**, completion cleanup at **161**, restoration/withdrawal cleanup at **177–188**. Compare the explicit foreign-parent check in cancellation at **89–99**. Contract anchors: exact owned restoration/withdrawal and successor protection at **108–121**.

The tests complete mask A, commit mask B, and move A's retained tile to a separate foreign parent before completion or recovery. The original transaction remains the publisher's reservation, but that does not establish custody of a node now attached elsewhere. Ordinary cleanup calls `discard`, which removes it without checking its parent; restoration calls `append`, which reparents it from that foreign owner.

| Fresh case | Observed behavior on this subject | Result |
|---|---|---|
| B1 | Completion removed A from the foreign parent, returned true, and reported `complete`. | FAIL |
| B2 | Restoration appended A back into the old mask, changed its opacity, removed B, returned true, and reported `aborted`. The foreign parent lost its node. | FAIL |
| B3 | Withdrawal removed A from the foreign parent, returned true, and reported `aborted`. | FAIL |

The matched positive B0 completes an ordinary handoff, releases only its actual predecessor, and leaves one live image tile. The existing cancellation R07 control also passes its foreign-parent rejection. The gap is specifically that the normal completion and recovery paths lack equivalent custody enforcement.

**Repair boundary:** treat an unknown foreign parent as failed custody in every path, not only cancellation. Preserve intentional recovery of an actually detached tile, while refusing to reparent or remove a tile attached to another owner. Do not release the transaction/recovery evidence merely because an attempted callback returned true. No proposed fix authorizes changes to another component's nodes.

## F3 — Cloud currentness can survive terminal disposal during its predicate

**Requires revision.** Source anchors: `valid` at **414–418**, terminal disposal at **420–428**, final raw-sample check/return at **499–502**. Contract anchor: captured original currentness and private-source reads at **125–130**.

`valid()` checks `disposed` and `revoked` only before invoking the external current predicate. If that predicate synchronously disposes the snapshot but returns true for its unchanged source eligibility, the helper returns true without rechecking its own terminal state.

| Fresh case | Observed behavior on this subject | Result |
|---|---|---|
| C1 | Disposal succeeded and both private canvases were released. The in-flight `snapshot.current()` still returned true; the immediately following call returned false. | FAIL |
| C2 | The readback adapter armed disposal in the final current predicate. Disposal succeeded, but `sampleRaw` returned a 64-byte buffer without error. The snapshot was terminally non-current at return. | FAIL |

The matched positive C0 uses the private source, returns distinct arrays, and becomes non-current after ordinary disposal.

**Repair boundary:** after external currentness evaluation, apply cheap terminal/revocation fences before returning true or releasing a result. A reentrant callback must not resurrect a terminally disposed or revoked snapshot. This requires no replacement clock or eligibility allowance.

## F4 — Final cloud resource observations can spend original source eligibility

**Requires revision; the affected two-axis route is explicitly research-only.** Source anchors: `logicalReady` ordering at **477–480**, wait continuation at **505–508**, final logical sampling gate at **520–524**. Contract anchors: original currentness at **125–130**, research-only admission at **137–143**; the selected publication's observation ordering at **81–86** describes the same underlying original-eligibility constraint.

`logicalReady()` checks source currentness first, then invokes the filter's `current` and `isReady` observations. It does not check the original source eligibility after those calls. Both `sampleLogical()` and `whenLogicalReady()` use that ordering as their last gate before returning.

The fresh controls use a deterministic adapter for observation cost: the existing owner's clock is 0 with deadline 10; the last resource observation advances that same clock to 11 and returns true. This is a test of an already supplied original predicate, not a proposed production clock, timeout, tolerance, grace period or retry allowance.

| Fresh case | Observed behavior on this subject | Result |
|---|---|---|
| C3 | The second readiness observation spent the original deadline. `sampleLogical` nevertheless returned 64 bytes with no error at clock 11. | FAIL |
| C4 | `logicalReady` returned true at clock 11 after its resource observation spent deadline 10. | FAIL |
| C5 | `whenLogicalReady` resolved true at clock 11 after its final resource observation spent deadline 10. | FAIL |

**Repair boundary:** finish the potentially costly resource observations before the final original-source eligibility decision, then apply only cheap terminal/custody fences before returning a result. Preserve refusal when the two-axis resource is absent and preserve its research-only status. Passing these controls would still not qualify a browser filter resource or native pixels.

## Passing and preserved component evidence

The legacy solar publication tests pass 12/12. Three source regions are byte-identical to the supplied baseline: the initial foreground helpers (2,590 bytes), foreground/calendar/support-row mathematics (3,187 bytes), and the complete legacy capture/dirty-guard tail (6,383 bytes). Their exact hashes are in `preservation.json`. This supports focused legacy preservation; it is not an assertion that every legacy behavior or generated caller has been requalified.

The included transaction, counterexample and repair populations pass 21/21, 19/19 and 10/10 respectively. They exercise dual readiness, cache/clear stages, one-use stages, commit versus completion, actual retirement observation, guarded individual effects, partial opacity writes, predecessor recovery, withdrawal after expiry, successor protection, retained cancellation errors, cleanup retry and failed foreign custody in the cancellation path. Those passes remain credited to this exact source and their actual adapter scope.

The cloud controls pass 61/61. They establish the tested source-copy lifetime, separation of raw/logical sampling, absence of subsequent live-source/DOM reads in the tested routes, display-weight metadata without reapplication, separate axis projection, explicit ellipse refusal without a resource, quoted data-reference grammar, one-read research resource fields, intrinsic method binding, and source-safe canvas admission under their adapters. They do not compute native blur or qualify browser interpolation or filter loading.

All five files are present in the `real-sky-mjs` command's `argv`, `covers` and `inputs` arrays; `registration-entries.json` records that check. This is not execution of the repository-wide regression runner or its census.

## Reproduction and retained original population

`fresh-discriminators.test.mjs` and its first stdout/stderr/run record are unchanged. `portable-discriminators.test.mjs` changes only the import to accept one absolute-path environment override. `portability.json` records both hashes and checks that undoing that import delta exactly recovers the original test bytes. The portable run against the original candidate reproduces all 15 statuses and all 12 JSON observation records exactly (`portable-observation-comparison.json`). Neither test contains the publisher or helper implementation.

Run the portable population from the evidence directory with an exact candidate path:

```bash
A2_REVIEW_COMPOSITION=/absolute/path/to/real-sky/native-composition.mjs \
timeout 45s node --max-old-space-size=128 --test --test-reporter=tap \
portable-discriminators.test.mjs
```

All test commands used a 128 MiB Node old-space cap. Included tests had an 8-second subprocess bound; fresh and portable populations had a 15-second bound; their enclosing commands had a 45-second bound. No browser, network, build, full clone, repository write, commit, push, or comment was performed. Evidence remains far below the 10 MB budget.

## Explicit nonclaims and next decision

Preview/refined parent adoption, canonical Moon consumer behavior, selected blend fields, return-factor integration, generated outputs, full repository regression verdict, native/Safari rendering, physical fidelity, experiential fidelity, timing/appearance acceptance, and owner acceptance were not assessed. Those require artifacts or execution outside this read-only component commission. The recording canvases do not implement optical behavior, so physical and experiential fidelity both remain **NONVERDICT**.

Historical review verdicts were not used as a substitute for this review. This review adds four source findings and preserved failing discriminators; it grants no readiness or closure. The root should reconcile and repair at the actual source owner, preserve these original results, and supply a new immutable candidate identity for targeted re-review. A future corrected result must name its new source bytes and must not overwrite this subject's failures.

## Exact test and output identities

The following identity table is generated directly from the preserved run records.

| Population | Test source SHA256 | Exit | Stdout SHA256 |
|---|---|---:|---|
| native-solar-publication (12/12) | `b174455d71500ad1e69745f2ce4b050fa9e16cb061355114e92f322dae577803` | 0 | `5186ed39333ed01c32a143b6b31a7a7a64f88237934ffb14acfad61ef1705436` |
| native-publication-transaction (21/21) | `ba61ec68899725721fcb8324d91d094a627cc0751d6f13c531b0979f8e313f8a` | 0 | `3d6b50f59be29801916a694b11365213084e9da45f15be24c23c79809e7113d9` |
| native-publication-counterexamples (19/19) | `09abf5bfc64f637c858626217fc0825f52bb05dc8024e10fc11b8ea650cdef41` | 0 | `4448735bc198a0f8f0fe0de0ea8ffc315daf07d40315672b80f5fe4f74863363` |
| native-publication-repair (10/10) | `f533bcada427d714352c86ec044255d017207c3ee11c2dc075f212f02a6752ae` | 0 | `b863eddd92763ebe2dab780e8af0c3ea0d26b92e4198326d738c22777c44b848` |
| native-cloud-snapshot (61/61) | `e251676bfa0dfe33838fb7104bdf046458e407e3bcf5a4e6a9621079ce41dc49` | 0 | `0bd68db5fd1a0aaf5a0d22dafde967a605f374f1c0528dc37e3f1bdc40a95cc5` |
| Fresh discriminators (3 pass / 12 fail) | `974c9898034c854981d496f2a384865728f9abca8f48510c4a01afcb64cb550e` | 1 | `eaa9960910b242dab3a0f2e97400819ce006b33ee50dcc483a959bd137f1c3cb` |
| Portable import rerun (3 pass / 12 fail) | `aacf3243eab8140fb4226ac1de5d088ad50cc731c32f2247ea0317a27bafad68` | 1 | `79eb0ee99cedca817e7df0643323920b438e74ea203363b20040fd0328e3bbfd` |

All seven stderr hashes: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` (empty streams).
