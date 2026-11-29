# Independent exact-payload receiving and publication-binding review

## Disposition

**PASS — exact local source custody, packet binding, clean receiving, workflow preservation and final-tree reconstruction.** The remaining steps are the actual authorized connector advancement, hosted observation and remote readbacks. This report does not claim that those external operations have happened or grant product/native qualification, owner acceptance or audit lifecycle state.

The reviewed target is `e7e127ccf00b427728e7cf312ff0c0bb3d82da79` over base commit `93b5d033c01aa3c394734817622b92315f29cc7b`. The actual payload manifest is SHA-256 `58f46d6774485051a833d59859c4e66ff24d53cf73bc03bc52faed9f16cadf8e`. It was received by the unchanged v2 verifier previously reviewed under mechanism manifest `6ec30000e804cef5a9ebf69102e43c34ff8d1729bdae5b74097e43f1a51929ee`.

The exact verifier returned successfully, the complete received content matched the frozen inventory, and removing exactly the four transport paths produced the reviewed target tree. No payload, mechanism, source-code or target-tree change was made during this review. A disclosed incidental filesystem effect arose from the disk-saving rehearsal technique: Git refreshed one shared baseline pack's modification time during synthetic cleanup. Its complete bytes remained exact. The two timestamp-related reviewer failures and final byte-preservation continuation are retained below.

## Exact custody and scope

The independently supplied frozen-target record has SHA-256 `770b5f0362f36108071d2b40821fe38a42eb8587b3060935084e6349c00cf3b2`; the separate exact path list has SHA-256 `e78bfae00a8e216167fd03010631bc35d2c13316b65545a5bab2ad597aaf0129`. Both matched their supplied identities and remained unchanged.

The complete target delta is **72 ordinary files: 60 additions and 12 modifications, with no deletion or mode conversion**. Every old/new mode and blob ID was independently compared with the actual baseline and target tree entries. Every old/new blob's byte length, SHA-256 and Git object identity was computed; every after-row matched both the payload manifest and the separately frozen record. All 72 canonical working files still matched those digests at the end. `exact-inventory.json` contains the full inventory, including before-content hashes.

There is **no `.github` target delta**, including no hidden workflow or action change. The entire `.github` tree remains `64ef8717653492587de93275832112a52db8df2c`; the existing workflow subtree remains `3aa9666c076a900765f6297ee1af19539ba2c891`. The introduced target population is exactly the 78 tree/blob objects named in the manifest. The actual verifier independently enforced exact reachability and the pinned object inventory on receipt.

The target's reviewed composition has SHA-256 `794bcfc44694a75f8d7171b7efc70ff11134a706a259b5191674b6d6023d00e1`. Its final source-component report, generated-association report, evidence manifests, three admitted test-map changes, registry format identity and four generated outputs match the independently accepted identities. The source and generated-association reports were read; this review binds their accepted bytes and does not rerun or expand their product claims. Seventeen explicit accepted bindings are recorded in `source-custody-binding.json`.

| Generated artifact | Bytes | SHA-256 |
|---|---:|---|
| `GENERATED.json` | 16,650 | `1481083bf537d1fbb491835cc0f650c3bb6959d2dd0148cd341abf0e7cb97943` |
| `index.html` | 1,787,626 | `876eb9ebd2c6d3e1cc48f5d040af289bdd58687762c7d435084e982fdc6cd4d6` |
| `offline.html` | 81,953,804 | `6973e79e98b4c6c17850c9e421cf25048e80734ef609ec64f0afb83c2fdb2c08` |
| `real-sky/native-sky.js` | 441,442 | `d75fbd7897047ffde322946dd41152c287b8fe6abc9fa1fcd1c800df93b9d56c` |

The retained v1 transport report and manifest match the original negative review byte for byte; the retained v2 report and manifest likewise match the completed mechanism review. No historical failure has been rescored. The disclosed trailing blank EOF line in the received cloud-snapshot test is retained exactly. No test or acceptance assertion was changed here.

The mechanism's recognizable credential-marker check found no match in the changed blobs. This is the documented limited marker check, not a claim that it can identify every secret or inspect every compressed archive member. No credential values were inspected or printed.

## Exact four-file packet

All four files were independently hashed as both raw bytes and Git blobs, compared with the root's effect packet and retained under `packet/`. Their combined size is **2,851,440 bytes**, below the 5 MB seed limit. The workflow is exactly the reviewed template rendered with the actual manifest and verifier SHA-256 values.

| Path relative to `.github/` | Bytes | Git blob ID |
|---|---:|---|
| `r002f-a2-successor-pack/manifest.json` | 26,915 | `b17744948a97c81a940bd29713b53c4965d8f94d` |
| `r002f-a2-successor-pack/materialize.py` | 20,585 | `7f5bbf99f4d7c55dacbb02de6d953ce011c8c0de` |
| `r002f-a2-successor-pack/objects.pack` | 2,802,725 | `4eef2742c7db5f4552939d08c62a325c0a026ec6` |
| `workflows/r002f-a2-successor-pack.yml` | 1,215 | `a739cc8e45c25249fc64720348d7e3fe014f8785` |

The actual pack SHA-256 is `ea9185029c0e33b488bf599e7c28444ab1a0d6b406f8ede82f1eb210bd429d58`; the verifier SHA-256 is `8f9f7478c1df893321831dfd8be53c3ba2d32e19bd37d0bb93433d980d54accb`; the rendered workflow SHA-256 is `b3f2f9b91fff03fb7c7d5571543f20705c71c304f6725147b4b7ffc96680b1b9`. There are no other files in the payload directory.

## Clean receiving and resource accounting

The receiver had no configured remote, no filesystem alternate and no HTTP alternate. Git's child environment disabled global/system configuration and lazy fetching as specified by the reviewed mechanism. No clone or fetch occurred.

To avoid copying a 1.82 GB pack into a nearly full workspace, the reviewer hardlinked one existing candidate-free baseline-history pack and its index, plus eleven small baseline loose objects. The resulting receiver had all **12,252 baseline objects**, including the baseline commit. That pack also held **five older objects**: the immediate baseline parent commit `0c111f478272d613c202d91772d56a8c16525b01` and four of its tree objects. Their exact identities are preserved in `clean-receiver-before.json`; their ancestry/tree provenance was checked. The receiver's shallow boundary was the exact required baseline.

This was not asserted to be a store containing literally no older history. The stronger relevant absence check was performed: **all 78 introduced target objects, including the target tree itself, were missing from the receiver before verification, both before and after the exact bootstrap was added**. Git's complete object inventory and individual missing-object responses are retained. The source checkout, its candidate objects and its other packs were never configured as alternates. The verifier's quarantine alternate pointed only to this independently established candidate-free receiver.

The actual payload verifier was imported from the four-file payload after its byte identity was checked. Its `verified_child` routine received the full real pack and manifest. The hosted entry point and `normal_push` were not called.

| Actual resource measure | Observed | Reviewed ceiling |
|---|---:|---:|
| Compressed incoming pack | 2,802,725 bytes | 4,500,000 bytes |
| Sum of result representations | 88,255,143 bytes | 160,000,000 bytes |
| Charged representation/result/source/repair work | 261,603,122 bytes | 512,000,000 bytes |
| Introduced objects | 78 | 1,000 |
| External baseline objects appended during thin repair | 19 | Baseline-only plus the accounting limits |

The successful exact-verifier call took approximately 11.89 seconds. All 19 appended objects were independently identified as baseline objects. All 78 received original objects matched the manifest. Every received changed blob was independently hashed again against the separate frozen inventory. The original receiver still lacked the introduced target objects afterward; those objects and the constructed child remained in quarantine.

This closes the actual 82 MB payload and clean-receiver gate left open by the mechanism-only review. No new mechanism test suite was added. The prior 36-method mechanism evidence remains separately scoped to its frozen source.

## Tree equations and synthetic ancestry

| Role | Exact tree ID |
|---|---|
| Required baseline | `782e5dbafc5020a8083ea05c625068f13762f19c` |
| Baseline plus exactly four bootstrap additions | `b17246600e83a238e602613f4601c7b452ea28ab` |
| Reviewed target plus the same four bootstrap entries | `d5f6d3bdccfe2cff07c4d24ee0609cf023025d5d` |
| Intermediate after exactly four deletions | **`e7e127ccf00b427728e7cf312ff0c0bb3d82da79`** |

The reviewer independently constructed the bootstrap tree, and it matched the root's separately supplied bootstrap receipt. The bootstrap added exactly the four ordinary files with their sealed blob IDs. The intermediate changed exactly the 72 approved product paths from that bootstrap, retained all four transport entries unchanged, and preserved the complete bootstrap workflow subtree. The final synthetic step deleted exactly those four entries and returned the target identity above. Its `.github` subtree consequently returned to the exact baseline subtree.

The retained synthetic commits are bootstrap `92f5cc5cbd6c82fd1e21ff17313ff5ced51d74a5`, intermediate `eec762f06749208580fa927ce231e695f359ee27` and final `9069790315fd06d2d79ddcc4dca5331844ebfd26`. Their parent/tree relationships and raw commit object identities were verified. They are fixture identities; actual remote commits will depend on actual authorship, timestamps and the actual bootstrap parent chain. The tree identities above are suitable expected values for the real operations.

## Independent workflow-effect binding

The root's effect packet SHA-256 is `ec78cc214296891bef080af99d8c6e48cca9a888b0bdaa11af248ead674f84f5`. The reviewer read and parsed every actual baseline workflow blob, checked its digest and event definitions against that packet, and evaluated all three exact changed-path sets for the literal successor branch.

**None of the 36 existing workflows is eligible for any of the three planned push events:** 33 exclude the successor through their branch allowlists, one broad push workflow has no matching changed path, and two have no push trigger. This conclusion does not depend on token-trigger suppression. The exact target preserves all 36 definitions.

The new transport workflow matches the connector bootstrap push. Its path filter does not match the 72-path hosted intermediate change. It is absent from the final tree; even if its prior definition were considered for finalization, its exact-base `event.before` guard would refuse the actual intermediate predecessor. The reviewed job performs the pinned object transport only. It does not invoke product builds or tests, browser/native qualification, Pages deployment, PC/Codex-quota work, Fable or Opus. The independent event receipt is `workflow-effects-independent.json`.

This is an exact-source static effect assessment. It does not claim observation of a GitHub run, undocumented service behavior or unrelated external integrations.

## Reviewer failures, metadata effect and preservation

The first orchestration invocation exited 1 **after the exact verifier returned**, because the reviewer's original object-store snapshot compared file modification times as well as identities. Git had refreshed three existing bootstrap-only tree mtimes in the disposable receiver. The first script, log, timestamp observation and receipt are retained under `attempt-1-*`.

The second invocation compared complete object-file SHA-256 values, index bytes and HEAD. Those checks passed after verification. Complete received-blob checks and the exact four-deletion final-tree equation also passed. It then exited 1 at a post-cleanup metadata assertion: synthetic `write-tree` had refreshed the mtime of the hardlinked baseline pack. The recorded delta was **one `.pack` mtime**; baseline loose-object bytes and their recorded inode/size/mtime fields stayed fixed. Hardlink creation/removal also has ordinary link-count and change-time effects, so this review does not claim preservation of every filesystem metadata field. The second script/log and original diagnostic are retained under `attempt-2-*`; this paragraph and `preservation-after.json` state the precise observed effect.

The reviewer did not run a third full rehearsal. `finish_existing_rehearsal.py` completed the remaining checks on the already successful receiver and exited 0. It hashed every receiver object file after cleanup, including the entire shared 1.82 GB pack, against the pre-verifier snapshot; all bytes, receiver index and receiver HEAD matched. The shared pack's SHA-256 remained `bf43022f21ed5f2a83a5790072ee960978a278a8f47834bf3defb57dbe39b7a3`. All linked baseline object bytes remained exact. The pack's timestamp was not restored or hidden.

Canonical HEAD remained the fixed base, all 72 working-file digests remained exact, and the complete canonical staged path/mode/blob population equaled the frozen target. **Raw canonical index byte-for-byte preservation is not claimed**, because no persisted pre-review index hash was available. The review issued no canonical index or ref write command. Packet bytes and pinned input records remained unchanged.

The successful receipt, exact packet bytes, raw synthetic commit/tree objects, source inventories, workflow assessment, missing-object proof and both failures are retained. Only this reviewer's disposable receiver and quarantine were released; roughly 522 MB was free afterward. This reviewer performed no external mutation, credential inspection, product-code execution, build, test qualification, clone or fetch.

## Precise conditions for the authorized live action

The local mechanism and exact-payload gates are satisfied for the identities in this report. Under the existing user authorization, the root can proceed with the following concrete checks; no renewed user permission is requested by this report.

1. Recheck that the live successor ref still equals `93b5d033c01aa3c394734817622b92315f29cc7b`. Use the exact four sealed blobs and require returned bootstrap tree `b17246600e83a238e602613f4601c7b452ea28ab`, the fixed base as sole parent, and no other path change before advancing. Use the exact expected old SHA and `force=false`.
2. Receive the actual service response and hosted run. Workflow-file rights, runner availability/authentication and server policy remain actual capability observations; the root's earlier metadata receipt is not a guarantee of future execution. If the operation refuses, the head changes or the result is ambiguous, preserve the observation and reconcile state rather than force, broaden scope or replay a spent run.
3. Independently read the actual hosted intermediate ref, commit, parent and tree. Require its sole parent to be the actual verified bootstrap and its tree to be `d5f6d3bdccfe2cff07c4d24ee0609cf023025d5d`. Retain the workflow logs and actual object/ref outcome separately from this local rehearsal.
4. Construct finalization from that observed intermediate with exactly the four transport deletions. Require returned tree `e7e127ccf00b427728e7cf312ff0c0bb3d82da79` before constructing the final commit. Use the actual intermediate as the expected SHA and `force=false`.
5. Read back the final ref, sole parent, tree and affected blob identities, including the four generated outputs. Associate those actual remote identities with the frozen inventory and packet. Do not substitute the synthetic commit IDs in this report for those observations.

Any target, allowed-path list, manifest, pack, workflow, verifier or bootstrap-blob change breaks this binding. Source/main/donor rewrites, additional workflows and product qualification remain outside it.
