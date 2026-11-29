# Parent proposal V2 — independent source review

Report state: FINAL

## Disposition: GAP-REVISE — PR1 addressed under the revised contract; new PR2 admission regression

V2's permanent exclusive publisher owner addresses the original **PR1/Q06 aliasing mechanism** in the reviewed source/API scope. A second parent cannot obtain the same exact publisher before any publisher getter or method acquisition. Constructor failures release only their own provisional claim; successful claims survive withdrawal, cleanup, unregister and publisher disposal. The unchanged publisher stays unchanged. The ownership restriction is compatible with the pinned current hosts, which instantiate separate publishers.

The received V2 candidate nevertheless has one newly observed source/API regression, **PR2 / B01**. The new `disposed` observation in `busy` runs before `stage` establishes its private reading guard. A supported, constructor-admitted publisher accessor can reenter `stage`, successfully prepare an inner capture, and return false. The outer call then admits a second capture and overwrites the single pending entry. Withdrawal and all exposed cleanup/recovery routes subsequently report completion while the inner capture remains unreleased. The identical case passes on V1. A source revision is required before this reviewer can recommend receiving the complete V2 API proposal.

This is a separate worker's bounded source review, not an installed-host result, independent scientific replication, native qualification, physical or experiential judgment, acceptance, or audit lifecycle transition. The worker did not author V1/V2 or the retained author controls. It intentionally read the previous review, author reports, API plans and source, and authored the separate B-series instrumentation. Model selection was inherited; actual model identity was not programmatically observed. No formal internal `audit-assess` route is asserted because the full verified-package routing envelope was not part of the dispatch.

## Exact subject, custody and scope

| Item | SHA-256 |
| --- | --- |
| Received V2 manifest | `ebe7b626dfa9df0587f0f22a6133118e9c2ac779e9dc1aa7447a511c6e60049a` |
| V2 parent module | `5a9dedd78e793eabb6c39270989f1a474c5f0fa24a4d2d2ebcce8252ea5f5ad7` |
| V1 parent module | `25f8ea86b3886160765e7fc72b56bf983129869a589f6847eb66209e6f9c215b` |
| Recovered pre-V1 parent | `2687dd6f9d40c25102aa04552cd1fb4d6195be6301ff3674136cbcd63ba77ff9` |
| Unchanged publisher | `794bcfc44694a75f8d7171b7efc70ff11134a706a259b5191674b6d6023d00e1` |
| Original V1 proposal manifest | `a4424021629332ded309a5b668f185b24255b0d574810070db479adb248140e2` |
| Original V1 review manifest | `5086f7b43a802ec6a89b0cce3fe8238fa1fd5daf9b43e6ccaa2453ad1c040e78` |
| Original V1 review report | `4322b4b5832203563448c327db1520ad7ee7caed8c4f5324ef7eb123656afefa` |
| Observed and supplied V1→V2 patch | `c5dc597faa21431546703bed1f7204c5e569b1f3c2287b16dac3d651f56a3b61` |
| Node executable | `acbe4b8d9153b841ed0697cbfc4f93e767386620edb745ab9358306c0a6f31aa` |

All three original packets passed exact manifest digests, every listed size/hash and the complete member census before execution and again at final stability. Their populations are V1 proposal **54 members / 754,026 bytes**, V1 review **72 / 870,976**, and V2 proposal **50 / 419,238**. `subject/` is a byte-identical copy of the complete small V2 packet. Tests target task-owned copies only. The original six-case test has separate private V1/V2 directories because it writes an observation file beside its fixture. The sealed input directories were never used for new output.

At dispatch the repository was clean at commit `d4b665ae9bffb9c457661b7f51013ec78c42c821`, tree `870681ec4b8cb439eb05809b20c1a8008f2a3e75`. During bootstrap, a clean-worktree assertion observed four untracked document/evidence paths. Root immediately identified its concurrent gate/nonblank receipt overlay and instructed the reviewer to preserve that root-owned overlay. The stopped setup is retained in `attempts/init-01.json`, its initial runner source, and raw repository-read receipts. The assertion was narrowed to immutable source identity, with actual dirty status recorded. No failed product test was changed or discarded. Final HEAD/tree remain the same, and the exact canonical publisher and two host files still match their supplied snapshots.

This worker changed only its assigned review directory. It performed no browser/server/shared-lock/network action, no canonical edit, no Git mutation, no installation, and no publication. Root's separate evidence overlay and any later receiving/publication decision are outside this worker's authority.

## PR2 / B01 — stale admission observation loses capture custody

### Concrete sequence and matched observation

The fixture uses the actual `NativeSolarMaskPublication` class. Before parent construction it replaces `disposed` with an accessor that returns the stored boolean. Construction succeeds with false. The accessor is then armed once to call that same parent's ordinary `stage` method with a second valid input. This is the same admitted accessor category that V2 explicitly protects during constructor acquisition. It is not a wrapper/proxy, second module instance, direct publisher cancel, altered eligibility predicate, simulated clock, or implementation copy. The accessor does not change publisher state.

Both inputs use a synchronously ready clear mask, a legitimate publisher path. Their capture reads and releases are counted independently. The original B01 program and a separate public-custody follow-up run unchanged on both V1 and V2.

| Observation | V1 | V2 |
| --- | --- | --- |
| Outer stage admitted | true | true |
| Reentrant inner stage admitted | false | **true** |
| Outer / inner capture input reads | 1 / 0 | **1 / 1** |
| Pending entry after outer returns | outer | outer |
| `withdraw()` | true | true |
| `retryCleanup()` | true | true |
| Final `busy` | false | false |
| Outer / inner release calls | 1 / 0; only outer admitted | **1 / 0; both admitted** |

The directed follow-up preserves the exact inner handle and tries the exposed owner routes after withdrawal. In V2 the inner handle remains `prepared`; `commit(inner)` returns null and `withdraw(inner)` returns false. `cancelPreparation()`, `retryRecovery()` and `retryCleanup()` all return true. `pending` is null and `busy` is false, yet the admitted inner capture's release count is still zero. This establishes the missing public recovery path directly rather than inferring it solely from the source.

### Source cause

At candidate line 227, `busy` evaluates `s.reading`, `s.pending`, `s.cleanup`, the card reservation and cleanup set before evaluating the newly added `s.publication.disposed`. At lines 244–247, `stage` calls this getter before setting `s.reading = true`. The disposed accessor's nested call can therefore prepare its entry. A clear mask leaves no pending publisher image, so the outer getter's remaining publisher checks are false. It does not recheck the parent pending slot. The outer call proceeds and replaces the nested entry at line 271.

V1 has no early disposed read in `busy`. The same accessor first runs inside the actual publisher's `prepare`/`publish` path, after the outer parent has assigned its pending entry. The nested call is refused by that pending guard before reading its capture. This one changed fact discriminates the V2 admission regression from a pre-existing general callback concern.

### Consequence, repair and scope

The review blocks receiving the complete source/API proposal because a successful stage transfer can lose the capture release obligation. The smallest adequate repair is to make the admission observation safe across reentry before it reads caller input: hold an appropriate private admission reservation while observing publisher state, or revalidate the affected private/shared state after those observations and before admission. Preserve exclusive lifetime ownership, disposed refusal before input custody, normal retry behavior, and the old clocks. This reviewer has made no repair.

Retain the negative B01 output, the distinct V1/V2 inputs and the public-custody follow-up. Qualification of a revision must establish that at most one pending stage is admitted, refused input is untouched, and every admitted capture remains releasable. The author/root owns that revision and its later receiving decision.

The actual canonical publisher initializes `disposed` as a boolean data field. This review does not claim current preview/refined hosts naturally install this accessor or execute the failure. The finding is an admitted source/API counterexample and directed injection, consistent with the proposal's explicit constructor-getter reentry treatment. No native, appearance or user-visible occurrence follows from it.

Machine-readable finding: `finding-PR2.json`. Fresh program SHA-256: `be8e6ca727652ec222c9cddea2f1b7e682a844518d955d2668ca24593acb5d61`. V2 observations: `d30ce6ae03462efa1b09c5767a79973424efb94d4e6ef75053edcdab480a8d37`. Follow-up program: `7233dc75950cdb7e1b54e36736bcde17673eb87efc1e05d19504ff7981b174d8`.

## Original PR1 and the constructor contract

The original six-case reviewer program remains byte-identical at `f023ba16ffd3787d318f2bd4573590d0e0a9d82eb6eccd717b2ce556c119d41d`. Fresh V1 execution reproduces **5 PASS / 1 FAIL**, exit 1, including the original Q06 observation that B's pending cancellation invalidates A's still-visible completed receipt. Its observation file is byte-identical to the original retained file, `d42cb91817b85147146a21758037dab8c1275a539757d535787c36426371ff49`.

The same unchanged program on V2 also yields **5 PASS / 1 FAIL**, exit 1. Q06 now fails at second-parent construction with the explicit owned-publisher error. It is not skipped, rescored as a passing cancellation, or called the old test passing. Q01–Q05 remain successful. The new ownership tests separately assert the revised admissibility contract and inspect the untouched completed owner.

Independent reruns reproduce the author ownership population as **V1 2 PASS / 8 FAIL**, **V2 10 PASS / 0 FAIL**. Fresh B02–B07 add consequential adjacent checks:

| Fresh control | Observed V2 result |
| --- | --- |
| B02 | Reentry and thrown acquisition at each of `prepare`, `cancel`, `retryCancellation` refuse the nested alias, propagate the same failure, release the failed provisional claim, and permit a later valid owner. |
| B03 | A failed constructor cannot erase the successful ownership claim for a different publisher acquired inside its getter. Both legitimate owners subsequently operate. |
| B04 | Attempted aliasing of A's completed publisher reads zero publisher getters, leaves revision/pending/completed identity unchanged, performs zero foreign withdrawal, and preserves A's current receipt and modeled display. |
| B05 | Three attempts to construct around an initially disposed publisher each report the disposed error, acquire no methods, and do not accumulate a false permanent owned claim. |
| B06 | B's distinct-publisher pending cancellation can fail, hold the card reservation, and retry while preserving A's completed publisher and capture. The retry releases only B; A's current receipt returns when the reservation clears. |
| B07 | A disposed getter that catches nested-constructor refusal can let the outer constructor succeed, publish normally, withdraw, and retain exclusive ownership through later disposal. |

The supported distinct-publisher/shared-card topology therefore retains both its ordinary and cancellation-retry controls. The failed B01 does not contradict that constructor evidence; it exposes a separate same-parent admission path. Permanent object identity ownership remains scoped to one imported module and actual publisher objects. The documented exclusions for proxy aliases, duplicated modules and external publisher manipulation do not create protection for those excluded cases.

`PR1-DISPOSITION.json` records this bounded opinion. Root retains acceptance and finding-lifecycle authority; the earlier PR1 failure remains historical evidence even if root receives its chosen contract repair.

## Preserved selected payload, clocks, Moon, support and recovery

The independently generated runtime diff is byte-identical to the supplied 2,644-byte patch. Among the four retained runtime modules, only `native-composition-selection.mjs` changes. `SOURCE-DELTA.json` and `commands/source-delta.*` verify that the entire capture/selected-payload prefix, method/support helpers, and every lifecycle body beginning with `get pending()` are identical. The publisher, cloud transfer and native-contract modules are identical. Read-only `git apply --check` against the private V1 directory exits 0; no patch was applied.

The original 25-case program is unchanged at `220d9e0bdccec51cb68e7a1fef5c1a0c2134f328827530d52cf2fa094de30b29`. Independent execution gives the recovered before module **2 PASS / 23 FAIL**, V1 **25 PASS / 0 FAIL**, and V2 **25 PASS / 0 FAIL**. These are 25 checks, not a claim of 25 independent original product defects.

The checks retain the original field/exposure admission, complete selected payload and preview metadata, optional diffuse behavior, copy isolation, old selection predicate closure, direct Moon effect-control transport, predecessor eligibility during recovery, same/cross-publication restoration, same-owner retirement, full support union, prepared Moon bounds, cancellation and cleanup retry, and fallback node identity. P23 still exercises original eligibility after selected-field observations; no new clock or deadline appears in the ownership diff. P04/P08/P11/P16/P24 retain the direct-control, expiry, thenable and recovery-reentry discriminators. P06/P07/P09/P25 retain shared support and candidate-only recovery coverage.

Current canonical preview and refined files are byte-identical to the pinned consumer snapshots. Preview line 26 and refined line 83 create separate `NativeSolarMaskPublication` objects. The preview's existing 200 ms foreground budget and 30-second age/reserve condition are unchanged; this proposal adds no universal refined lease. Original source/receipt/accepted-UTC/outgoing/shortened-cutoff/return predicates stay host-owned. The selected cloud return factor, actual source authority, direct Moon control and support/recovery algorithms do not change.

These preservation observations do not establish actual host installation, real support coverage, a newly received canonical repaired Moon implementation, a qualified unequal-axis cloud operator, or end-user rendering. Typed-array and nested metadata immutability remains an explicit producer/consumer obligation; the snapshot mechanism does not detect forbidden in-place mutations. The supplied historical Moon source is interface context only. The current host effect plan, original eligibility and each controlled synchronous mutation still require their later integration evidence.

## Actual executions and raw evidence

Every Node execution uses **Node v24.22.3**, the executable digest above, `--max-old-space-size=128 --test --test-reporter=tap --test-concurrency=1`, and a 45-second external bound. Each completed before that bound; no skip, cancellation or timeout occurred. All Node stderr streams are empty. Raw TAP is retained as `.stdout.txt`, stderr separately, with actual commands, absolute paths, environment overrides, runtime/program/candidate/dependency hashes, child exit codes, elapsed time and output hashes in `commands/` and `controls/`.

| Execution label | Actual result | Node exit | Raw stdout SHA-256 |
| --- | --- | ---: | --- |
| `retained-recovered` | 2 PASS / 23 FAIL | 1 | `c7ed924def849c686e258122e960dbc76c0b785fe731e71b4874b965115c1bf4` |
| `retained-v1` | 25 PASS / 0 FAIL | 0 | `8a82bfabd58d38c5de05b590b9925e3a07aa330377dce3ff7539f82d1a033fc1` |
| `retained-v2` | 25 PASS / 0 FAIL | 0 | `66dffce4c9f39b41bea86cbcfd27b571c40f5f667e645387ee91b017fdd0b1c9` |
| `ownership-v1` | 2 PASS / 8 FAIL | 1 | `9563c6ddcb60e9c4cff8ad2169ebb8805d732e9c649787a6d4fb63a4bade57a3` |
| `ownership-v2` | 10 PASS / 0 FAIL | 0 | `52961ed6cdd32f24ffb37e8193093aaf68942d4705f412f9d714c2f293c70e79` |
| `original-six-v1` | 5 PASS / 1 FAIL | 1 | `0a67f3b126bf752c35c9bfecc36469704f13653ffd1a086e97fb84bcbf2f003a` |
| `original-six-v2` | 5 PASS / 1 FAIL | 1 | `585057169b272ebbffddcec443b7941d4b51a08a976e30ad86c8bea213ad4717` |
| `fresh-adjacent-v1` | 1 PASS / 6 FAIL | 1 | `44e3221438ec0877bdb1ed003aa2f168d21194defae54ce8176888e6554a602b` |
| `fresh-adjacent-v2` | 6 PASS / 1 FAIL | 1 | `1e6e2aa01a7494737f2cbd2025166ecea411bcc327b37878212d406185e6f92c` |
| `b01-custody-v1` | 1 PASS / 0 FAIL | 0 | `7f0f820d10caffe0e3a89277b854ccf6e6db245f9098eaf1cd5bd5e59ec5f906` |
| `b01-custody-v2` | 0 PASS / 1 FAIL | 1 | `f8cbc0b9001357916e2ae18d92a1b35e094d8e437b2647a4ae15e6756187c05c` |

The new seven-case program's V1 result is not seven original defects: B01 is the preservation control that passes on V1; B02–B07 contain the newly required ownership-contract assertions. Its V2 result is 6 PASS / 1 FAIL, and the directed one-case custody follow-up fails separately for the same PR2. Failed tests and outputs are retained without criterion edits. Original author outputs are also retained unchanged inside `subject/`; they are not counted as additional independent executions.

To repeat a control without overwriting a receipt, use a new label with `review-tools.py run LABEL PROGRAM CANDIDATE SCOPE` and a fresh task-owned observation location. The original six-case program uses exclusive output creation; a fresh copy of its directory is needed for a further replay. Do not execute it in the sealed original packet. The exact commands already executed are the authoritative receipts.

## Handoff and remaining boundary

The source-review next action is an author-owned admission repair for **PR2**, retaining the constructor restriction that addresses PR1 and the unchanged publisher. Review the exact revised source and rerun the affected B01/ownership/retained controls. No canonical host adoption, browser attempt, publication or broad test expansion is needed to establish this specific source repair.

The proposed module remains disabled and uninstalled. Actual selected-sample production, canonical Moon receiving, host effect installation, native operator/product witnesses, physical fidelity, experiential fidelity and owner acceptance remain outside this review. The reviewer returns these observations and the source/API opinion to root without changing any of those states.

GAP-REVISE
