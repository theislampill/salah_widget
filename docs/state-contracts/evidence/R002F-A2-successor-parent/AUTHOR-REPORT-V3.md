# R002F-A2 parent proposal V3 — admission observation repair

**Disposition: source/API repair proposed and author-verified; awaiting fresh non-author review.**

V3 changes only `NativeCompositionPublication.get busy`. It establishes the existing private reading guard before observing publisher state, rechecks private/shared blockers afterward, and clears the guard in `finally`. The exact reviewed B01 and directed public-recovery failure now pass on V3. All original 25 preservation controls and all ten V2 ownership controls still pass. The original Q06 remains an unmodified historical failing test.

## Commission, subject and authority

This packet continues the existing R002F-A2 parent proposal under root's delegated minimal repair commission. Root supplied the V2 candidate and fresh receiving review, identified PR2, and confined this author to a new `parent-proposal-v3` directory. The commission permitted source/API preparation and bounded source controls. It did not delegate canonical mutation, Git operations, network, browser/server work, runtime/lock changes, publication, adoption, human acceptance or lifecycle transition.

All author-created files are confined to `/workspace/scratch/b36a38df86ff/parent-proposal-v3`. The prior V1/V2 proposal and review packets were verified before copying and checked again at sealing. No original file was changed. Root's separately disclosed staged document/evidence publication is outside this write set. This author made no Git status or whole-worktree-cleanliness assertion.

The known **zero-controller IMPLEMENTAUDIT discrepancy** remains explicit. This packet creates no controller, run root, continuity epoch, resume receipt or internal cognition route. IMPLEMENTAUDIT's inspect–baseline–repair–verify discipline and RLGWO's existing-owner/evidence/continuation rules shape this bounded deliverable; they do not manufacture missing lifecycle authority. No audit-completion marker is issued here.

| Bound input or output | SHA-256 |
|---|---|
| V2 proposal manifest | `ebe7b626dfa9df0587f0f22a6133118e9c2ac779e9dc1aa7447a511c6e60049a` |
| V2 parent module | `5a9dedd78e793eabb6c39270989f1a474c5f0fa24a4d2d2ebcce8252ea5f5ad7` |
| Fresh V2 review manifest | `e24bd7f0c0c099ddd8b492e9cd0f6dc28c024dff2b62ce8370038605bb4aca0b` |
| Fresh V2 review report | `0104ece7fdac856ebea92e20174e3c5f45061c63e702d2f11bcdf5bb5ebd8742` |
| PR2 finding | `3e3fc68b7a7a1e2f9c64c3221faff145e44f7cd487d5d7b6687ef0ec9c7c5081` |
| V3 parent module | `f8c8250a003834b827ec7dae114cec1d77909f913f6aa1d0ac6b8c252d325b59` |
| Unchanged actual publisher | `794bcfc44694a75f8d7171b7efc70ff11134a706a259b5191674b6d6023d00e1` |
| Exact V2-to-V3 patch | `ded33d15988c14b1db56945031df77d062f44a4a4c38c750995b828a7166fdac` |

`INPUTS.json` records the paths, complete source packet verification, copied member identities and read-only canonical source pins. The instruction/package bindings are in `INSTRUCTION-SOURCES.json`. The supplied review and its negative observations are retained under `received-review-v2/`; older API history is retained under `history/`.

## Reproduced defect and its limit

V2 added a disposed-state read to `busy` before `stage()` established its input-reading guard. B01 installs a `disposed` accessor on the actual publisher before parent construction. It returns the real boolean value and reenters the same parent's ordinary `stage()` API once. The nested clear-mask preparation is synchronous. Because the outer busy expression had already checked its local pending field, both calls could be admitted, and the outer call overwrote the single pending entry.

The exact B01 program was copied without alteration from the fresh reviewer. This author reran it on the preserved V2 source before editing V3. The resulting observation file matches the fresh review's V2 observation byte for byte. The directed public-recovery follow-up likewise reproduces its retained V2 result byte for byte.

| B01 observation | Fresh author V2 baseline | V3 candidate |
|---|---:|---:|
| Outer stage admitted | true | true |
| Nested stage admitted | true | false |
| Outer input capture reads | 1 | 1 |
| Nested input capture reads | 1 | 0 |
| Outer releases after withdrawal | 1 | 1 |
| Nested releases after withdrawal | 0 | 0 |
| Final pending entry | null | null |
| Final `busy` | false | false |

The zero nested releases in V3 accompanies zero nested admission and zero nested input reads. In V2 it accompanies an admitted, orphaned capture. The separate public-recovery probe records V2's orphan handle still `prepared`, with `commit(inner) === null`, `withdraw(inner) === false`, cancellation and retries returning true, and no nested release. V3 never creates that nested handle; its one admitted outer capture is released.

This is a **source/API injection finding**. The actual publisher initializes `disposed` and `pending` as data fields and has a simple existing cancellation-state getter. Neither the author nor reviewer installed these injections into a real host. No natural incidence, current-host failure, browser failure or visual defect is inferred.

## Smallest adequate repair

The source patch expands one getter from one line to a guarded block. It first rejects existing private/shared blockers, sets `s.reading`, observes the same publisher properties in their prior short-circuit order, rechecks pending/cleanup/reservation state, and clears `s.reading` in `finally`.

Both parts are necessary for the supported boundary:

- **Temporary reading guard:** same-parent stage reentry is refused before any nested input read. Recursive direct `busy` is also bounded and returns true. A getter exception propagates without leaving the parent stuck as reading.
- **Final pure blocker recheck:** a getter may invoke an existing withdrawal or a distinct-publisher operation that creates local cleanup, shared cleanup or a card reservation. The final check prevents the outer call from using the earlier stale blocker observation.

The guard is inside `busy`, so direct queries have the same protection as admission. The existing `stage()` body remains byte-identical. Once `busy` returns false, the short path to the stage input-reading guard reads only private state and the internal card slot; no caller-owned operation runs there.

A successful nested withdrawal may finish before the outer stage starts acquiring input. If nothing remains pending, that outer stage can proceed. The new code does not add cancellation of future work, a global staging lock or a new parent disposal method. Failed nested withdrawal keeps its existing recovery/cleanup ownership and blocks admission until the existing owner clears it.

The V2 permanent publisher claim is retained exactly. Constructor reentry, thrown/invalid method acquisition, failed-claim rollback, disposed refusal, and lifetime exclusivity all retain their source and controls. Distinct publishers sharing a card continue to use the actual existing cross-owner recovery paths.

## Before/after evidence

Every row below is an actual execution in this author packet. Programs were unchanged between the two source subjects. `controls/*.json` records the exact argv, cwd, explicit environment overrides, Node binary hash, source/program hashes before and after, raw stdout/stderr hashes, process exit, timeout bound and TAP counts. Raw streams sit alongside each receipt. No Node run timed out, skipped, cancelled or changed its input files.

| Population | V2 baseline before mutation | V3 candidate | Interpretation |
|---|---|---|---|
| Exact original 25 controls | 25 PASS / 0 FAIL, exit 0 | 25 PASS / 0 FAIL, exit 0 | Selected payload, source clocks, direct Moon control, support, recovery and capture preservation. |
| Exact ownership ten | 10 PASS / 0 FAIL, exit 0 | 10 PASS / 0 FAIL, exit 0 | PR1 lifetime-ownership repair and its error/disposal paths retained. |
| Exact fresh reviewer seven | 6 PASS / 1 FAIL, exit 1 — B01 | 7 PASS / 0 FAIL, exit 0 | PR2 admission discriminator repaired; adjacent constructor/cross-owner controls preserved. |
| Exact directed B01 public recovery | 0 PASS / 1 FAIL, exit 1 | 1 PASS / 0 FAIL, exit 0 | Every admitted capture remains reachable for release in the exercised trace. |
| Focused author admission groups | 2 PASS / 6 FAIL, exit 1 | 8 PASS / 0 FAIL, exit 0 | Seventeen explicit scenarios distinguish guards, throws, cleanup and reservations. |
| Exact historical original six | 5 PASS / 1 FAIL, exit 1 — Q06 | 5 PASS / 1 FAIL, exit 1 — Q06 | Original historical test remains unchanged and fails at the explicit alias refusal. |

These are 12 Node executions, with 57 TAP tests on each subject. Raw totals are 48 PASS / 9 FAIL on V2 and 56 PASS / 1 FAIL on V3. The remaining V3 failure is the preserved original Q06 contract test; it has **not** been deleted, weakened, relabeled PASS or folded into a green total. The current-contract ownership tests provide the separate explicit-refusal evidence. The old reviewer result still concerns its original subject and criterion.

No unrelated full native regression or builder was run. This disabled proposal changes only admission observation in a source module. The preserved populations and focused source/API cases address that risk directly; browser rendering and installed-host qualification cannot be established by these controls.

### Focused controls and their decision consequences

| Group | Actual scenarios | V2 → V3 | Discriminator |
|---|---:|---|---|
| F01 | 3 | FAIL → PASS | `disposed`, `pending` and `cancellationPending` each reenter same-parent stage; only the outer capture can be acquired. |
| F02 | 3 | FAIL → PASS | A direct busy query nests both busy and stage; nested busy is true and nested input is unread. |
| F03 | 6 | PASS → PASS | Each getter throws through both busy and stage; exact error, no input custody, cleared guard and successful later retry. |
| F04 | 1 | PASS → PASS | Successful nested active withdrawal releases the old capture, then permits outer admission and release. |
| F05 | 1 | FAIL → PASS | Own capture cleanup failure blocks outer input; exact cleanup retry then restores admission. |
| F06 | 1 | FAIL → PASS | Distinct publisher's retained shared-card cleanup blocks outer input without transferring its custody. |
| F07 | 1 | FAIL → PASS | Distinct publisher acquires a shared-card commit reservation during observation; outer admission waits, and the foreign completed receipt stays current. |
| F08 | 1 | FAIL → PASS | Failed nested visible withdrawal retains its recovery reservation; input waits until the owning retry finishes. |

The F01/F02/F03 loops perform and record all their scenarios before comparing results, so a first failed assertion does not silently omit later getter cases. The observations preserve every scenario. These are deterministic injection controls; they do not measure an occurrence rate.

## Source preservation and verification

`SOURCE-DELTA.json` and `controls/source-verification.*` record a separate exact-byte comparison of the observed source delta. All bytes before and after `get busy` match V2. The patch text equals the diff reconstructed from the two actual files. The actual publisher, cloud transfer helper and contract helper are unchanged copies; the five pinned canonical publisher/helper/host files also retain their recorded hashes.

Consequently the selected-frame payload and metadata, full composition capture, original expiry/registration/currentness predicates, preview-specific clock obligation, direct Moon control, full old/new support union, and commit/completion/recovery/withdrawal/cancellation/cleanup bodies are unchanged. This is a source-equivalence statement; the original controls add bounded execution evidence. Neither statement proves native composition or human acceptance.

The source verifier exited 0 with empty stderr. Root can inspect the patch and rerun the recorded control commands in a new writable copy. Test observation outputs are deliberately created exclusively and cannot overwrite prior evidence; a rerun needs new labels/directories.

## Failure ledger and continuation

| Item | Evidence-bound disposition | Next actor and condition |
|---|---|---|
| PR1 shared-publisher ownership | V2 restriction retained byte-for-byte; relevant controls pass on V3. | Fresh reviewer verifies continued applicability; root decides adoption. |
| PR2 B01 admitted capture orphan | V2 failure reproduced; one-getter repair passes exact B01 and directed recovery on V3. | Fresh non-author review of the sealed V3 subject before adoption. |
| Stale private/shared blocker observations exposed by F05–F08 | V2 negative controls retained; final blocker recheck passes their V3 counterparts. | Review within the same admission repair, without a new work-order owner. |
| Historical original Q06 | Unchanged negative retained on both subjects; source/API contract restriction disclosed. | Do not rescore as PASS or use it as installed-host evidence. |
| Zero-controller discrepancy | Preserved; no controller or lifecycle transition invented. | Root retains reconciliation through the actual governing route. |
| Builder/module-instance installation dependency | Root reports the separate host-integration planner found duplicated preview/refined IIFE copies. This packet retains module-local maps and requires one canonical parent module instance across cooperating hosts; it does not change or qualify that builder path. | Existing installation owner must resolve and qualify the actual built topology before activation. |
| Native/browser, Moon/cloud/actual-host joins, physical/experiential fidelity | Unperformed here; no added evidence or acceptance claim. | Existing owners and root's separately admitted work retain these duties. |

The read-only author-side child analysis in `AUTHOR-SIDE-ANALYSIS.md` helped select the guard and scenarios. It had authoring context and is not the fresh non-author review. Root explicitly retained that later review step. A successful local test or this delivery does not accept or close the containing R002F-A2 work order.

## Recovery, packaging and next action

The proposal has no installed effects to roll back. If V3 is rejected, retain its evidence and leave V2/history unchanged. Restoring V2 as the proposed source also restores the known PR2 admission defect; its API disclosure and negative receipts must remain attached. Any future adoption or rollback must keep the source, current API description and subject-bound receipts coherent rather than claiming V3 evidence applies to V2.

`MANIFEST.json` inventories the complete packet except the manifest and its seal. `SEAL.json` binds the manifest and named deliverables; the sealing script rereads every member and the exact census. The originals remain available and unchanged. The packet contains small source/evidence copies, with no asset expansion or browser output.

**Next lawful action:** root hands this sealed candidate, API delta, patch and raw evidence to a fresh non-author reviewer. That reviewer should first verify the seal, inspect the exact getter delta, rerun the affected controls in a new writable output area, and challenge the reentry/exception/shared-card boundary. Root then reconciles the finding and decides the next authorized adoption step. No canonical action is performed by this author packet.

Suggested eventual commit text, subject to the actual later grant: `fix(sky): guard parent admission during publisher observations`.

AGENTS update decision: no change. The repaired behavior belongs in the candidate API and its tests; it does not justify a new repository-wide instruction. Continuity decision: retain the evidence in this sealed proposal and its existing owner route; no separate memory, skill or controller writeback was performed.
