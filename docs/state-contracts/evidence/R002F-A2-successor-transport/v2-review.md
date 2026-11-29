# Independent review of the v2 Git-object publication mechanism

## Disposition

**Mechanism: PASS within the reviewed fixed-ref, pinned-payload profile. Final candidate publication: PENDING the exact payload binding and external effect checks below.**

No concrete mechanism gap remained in the bounded review. The v2 repair rejects the preserved oversized-object witness before any decompression or indexing, and the resource boundaries behaved as specified. This is a fresh non-author assessment of the mechanism. It grants no live publication approval, product qualification, audit lifecycle state, or owner acceptance. The user's existing successor-branch authorization remains the source of authority for later actions.

The immutable subject is `source-publication-proposal-v2/REVIEW-MANIFEST.json`, SHA-256 **`6ec30000e804cef5a9ebf69102e43c34ff8d1729bdae5b74097e43f1a51929ee`**. All 13 listed files matched before and after this review, with no additional subject files. The reviewer inspected the complete verifier, preparer, workflow template, tests and accompanying history. No subject or canonical checkout file was changed. Source and historical-evidence checks are recorded in `source-verification-before.json` and `source-verification-after.json`.

## Earlier GAP-01 and the observed repair

The v1 review remains **GAP-REVISE** on its original source. Its 24 historical test methods are not rescored by this report. The original test observation and the explicitly reconstructed witness remain byte-for-byte unchanged, together with all 12 files currently in the previous review directory.

The retained pack is 97,331 bytes, SHA-256 `2eb09c37bb333b170886061e4fc3c01edded7e3b78aa942733b92d5557ab42aa`. Its first object expands to a 100,000,001-byte blob. In v1 it reached indexing before the deliberately understated product metadata was rejected. The witness preservation record states that the pack was reconstructed after fixture cleanup; the first historical run did not separately hash its pack. This provenance has not been altered.

The new independent control installed that same pack and a freshly pinned, schema-valid manifest declaring a one-byte product blob in a synthetic bootstrap. It then invoked the complete v2 `verified_child` route. The outcome was `pack representation size ceiling`: **zero calls to the inflater, zero `index-pack` calls, and zero indexed pack files**. The separate supplied v2 witness control also passed. This directly closes the reproduced v1 failure for the v2 subject; it does not retroactively change the earlier verdict.

The relevant implementation is `materialize.py` lines 186–313. Header parsing caps normal blobs, trees and delta representations before the decoder runs. A decoder call returns at most 65,536 bytes, retains at most a 16-byte prefix, and rejects expansion beyond the declared representation length after at most one extra byte. Delta source/result lengths, actual external-base type/size, aggregate accounting and depth are checked before `index-pack`. Internal delta bases must be previous object boundaries. External references must be members of the fixed baseline tree population.

## Fresh verification evidence

All commands completed with exit status 0. Logs include every test method and the unittest totals.

| Fresh execution on v2 | Methods | Scope |
|---|---:|---|
| Supplied transport suite | 10 | Tree equations, exact payload authorization, manifest/pack identity, ordinary push and stale-advertisement refusal |
| Unchanged prior independent controls | 13 | Quarantine, manifest/pack negatives, unauthorized objects/paths, ref deletion and post-hook receiver race, literal one-ref push, wrong hosted event |
| Supplied resource suite | 8 | Preserved witness, bounded full/thin/OFS packs, source/result accounting, malformed encodings, subprocess limits and three eligible literal paths |
| New independent directed suite | 5 | Complete-route witness, decoder length/chunk bounds, actual aggregate result/work ceilings and actual depth ceiling |
| **Total fresh methods** | **36** | **All assertions passed** |

The old method that expected an actual oversized quarantine index was deliberately excluded from the 13-control replay. Its negative evidence remains intact, and its counterexample was tested anew under the new behavior. Historical and fresh counts must not be merged as if they described one source revision.

The independent directed controls established the following exact observations:

| Boundary | Observation |
|---|---|
| Normal blob and aggregate results | A 155,590-byte pack with actual 100,000,000-byte and 60,000,000-byte representations passed preflight at 160,000,000 total result bytes and 320,000,000 charged work bytes. Adding a one-byte third object was rejected before its inflater was called. |
| Decoder output | An actual 131,079-byte stream returned chunks of 65,536, 65,536 and 7 bytes with a 16-byte retained prefix. Declaring only one byte caused rejection after two output bytes. A declaration one byte longer than the actual stream also failed. |
| Charged work | An accounting fixture reached exactly 512,000,000 work bytes: 111,999,948 result bytes, 52 representation bytes, a 100,000,000-byte distinct external-base charge and 300,000,000 bytes of delta-source charges. Increasing a result by one byte was rejected before indexing. The baseline type/size query was mocked in this narrow accounting unit; it is not a clean-receiver or real-candidate demonstration. |
| Internal delta depth | A validly encoded chain with 16 links passed preflight. A seventeenth link was rejected before the offending member's inflater was called. |

The supplied controls separately exercised actual Git full packs, thin external deltas and internally offset deltas. The fresh subprocess-limit test observed installed hard/soft limits no higher than 1,536 MiB address space, 384 MiB per file and 240 CPU seconds. Static inspection confirmed that `Git.run` and the hosted config-name check install those limits, preserving stricter inherited limits (`materialize.py` lines 60–85 and 398–400). Git output is captured in a temporary file and limited before the parent reads it; diagnostics are not emitted.

Charged work is an explicit accounting policy, not a measurement of every byte touched by Git's internals. Per-process OS limits and command timeouts constrain the Git processes independently. The parent preflight uses bounded input, bounded output chunks, bounded object count and bounded length parsing; the workflow also has a 15-minute job timeout. This review does not claim a single global memory or CPU ceiling across all processes in a hosted runner.

Runtime was Python 3.12.14 and Git 2.56.1. Tests used small self-created repositories and filesystem bare remotes. The result-boundary control streamed highly compressible bytes without materializing large fixture files. All temporary test repositories were removed after receipts were written. No project clone, remote fetch, GitHub operation, live push, credential inspection, browser use, product build, qualification test or product-code import occurred.

## Scope, object and ref controls

The hosted entry point binds `theislampill/salah_widget`, `refs/heads/pro/successor-r002f-a2-20261129`, the push event, attempt 1 and exact previous base `93b5d033c01aa3c394734817622b92315f29cc7b`. The bootstrap must have that base as its sole parent and must add exactly four ordinary files. The workflow template uses a fixed checkout action commit, a two-commit checkout, only `contents: write`, a digest-checked verifier and no product execution.

The four transport paths are `.github/workflows/r002f-a2-successor-pack.yml` and `.github/r002f-a2-successor-pack/{materialize.py,manifest.json,objects.pack}`. The preparer derives the complete base-to-target difference and requires an independently provided exact path list. The hosted verifier recomputes changed paths, modes, object identities, lengths and SHA-256 digests. The path envelope itself is not authorization. Its three newly eligible literals—`IMPLICIT_STATES.md`, `tests/r0017-transport.cjs` and `tests/rlgwo-docs-contract.cjs`—still require final explicit path/content binding.

The pack is bound by size, SHA-256, Git trailer, count and original object inventory. Only trees and blobs are admitted. Indexed original objects must equal the pinned inventory, appended thin-pack bases must come from the baseline, and the introduced target-reachable population must match exactly. The fresh retained controls rejected a commit object, an unreachable blob, an external delta base available only in bootstrap, hidden target changes, symlinks and deletions. The receiving fixture lacked the target before verification, and its original object store, index and refs were unchanged by constructing the quarantined child.

The intermediate is a single child of the exact bootstrap and contains the target plus the same four bootstrap entries at their original modes and blob IDs. Its entire workflow subtree must equal the bootstrap's. The local cleanup equation showed that deleting exactly those four entries reconstructs the target tree and bytes. The mechanism intentionally retains transport bytes in bootstrap history; final-tree cleanup does not erase that history.

The publication helper performs one ordinary push to the literal successor ref, with no force option, no followed tags and no submodule recursion. Its private pre-push hook checks the actual one-ref advertisement and exact old/new IDs, and the remote receiver must still accept the old ID. Fresh controls preserved a stale head, a deleted ref and a race injected after the hook accepted its advertisement. Another control changed only the successor ref even with `push.followTags` configured. The helper reads the ref back and treats an uncertain outcome as requiring reconciliation; it does not retry.

These conclusions are supported by complete source inspection and the fresh controls, not by observation of GitHub credentials or a hosted run. The recognizable key/token scanner remains deliberately limited. The final changed content must be reviewed for disclosure independently of its scanner result.

## Remaining final-payload and live-effect requirements

This report does not bind a production target. The separately sealed author one-path control was inspected but not independently rerun. It reports an 81,953,804-byte offline blob and a 12,170-byte thin pack; that synthetic one-path result does not prove the full combined payload's packaging or clean-base acceptance.

Before publication, the root must complete the following binding under the existing user authority:

1. **Exact candidate.** Freeze the complete reviewed target tree against the exact baseline. Independently approve the full changed-path list and every old/new mode, blob ID, length and content digest, including generated objects. Confirm content disclosure scope and that every intended source/generated change is present.
2. **Exact transport packet.** Seal the production manifest, complete object inventory, actual pack bytes/digest and resource accounting, rendered workflow, verifier bytes/hash, and the identities/modes of all four bootstrap blobs. The verifier must remain the v2 source reviewed here; a mechanism change requires a new binding.
3. **Clean receiver.** Rehearse that exact packet using only baseline plus bootstrap objects, without access to preexisting candidate objects or an alternate store containing them. Verify the complete target, quarantined intermediate, unchanged workflow subtree and four-deletion final-tree equation. The generic fixtures and one-path author control do not substitute for this gate.
4. **Event effects.** Bind every planned push origin and its exact changed paths to the workflows at the exact baseline and intermediate/final states. Include connector bootstrap, hosted intermediate publication and connector finalization. Establish permitted automatic work and exclude prohibited product qualification, PC/Codex-quota work, Fable and Opus execution. Repository-wide workflow eligibility is not established by this mechanism-only review.
5. **External capability and state.** Verify live checkout/runner behavior, workflow-file rights, branch rules and the connector's expected-SHA contract. Before the bootstrap advance, require the current head to equal the fixed base and verify the returned bootstrap parent/tree and exact four additions. Use the exact expected head with `force=false`.
6. **Observed intermediate and finalization.** Read back the actual intermediate ref, commit, parent and tree. Construct cleanup from that observed intermediate with exactly four deletions; require the returned tree to equal the frozen target before constructing or advancing finalization. Use the intermediate as expected SHA with `force=false`, then independently read back final ref, parent, tree and affected blob identities. A changed head, interrupted run or ambiguous update requires reconciliation rather than replay.

These are concrete remaining evidence and effect gates, not a request to reauthorize work already authorized by the user. No source, main, donor or unrelated ref rewrite is covered by this review.

## Evidence files

`TEST-EVIDENCE.json` binds all four fresh command/log records, source checks, directed source and observations. `REVIEW-OUTPUT-MANIFEST.json` binds this report and every retained review artifact. The report output contains no temporary repositories or candidate payload. The full report, machine-readable disposition and manifest hashes are returned separately to the root.
