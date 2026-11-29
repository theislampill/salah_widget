# Independent source-publication transport review

## Disposition

**Mechanism: GAP-REVISE. Candidate publication: BLOCKED pending the exact sealed candidate and its binding review.**

The authorization and ordinary fast-forward controls in this six-file mechanism passed the bounded local review. One reproduced resource-control gap must be revised before claiming that the hosted materializer bounds untrusted pack processing. This report grants no external-effect authority, product qualification, or owner acceptance. The user's existing authorization for the named successor branch is not in question.

The immutable review subject is `/workspace/scratch/b36a38df86ff/source-publication-proposal/REVIEW-MANIFEST.json`, SHA-256 `a5d5caf27934be9a1dc96c00d14a8e828d6c435f4d0d720c9320bc3178913c55`. The manifest and all six files matched before and after the review. No proposal file changed, and no extra entry was created in the proposal directory. The source binding, commands, counts, and output hashes are recorded in `TEST-EVIDENCE.json` and the two source-verification JSON files.

## GAP-01 — inflation occurs before resource validation

**Required revision; availability/resource boundary, not a ref-authorization bypass.**

Relevant source: `materialize.py` lines 143–154, 158–174, 182–193, and 105–119. `MAX_PACK` and `index-pack --max-input-size` constrain the compressed incoming pack. The manifest constrains declared changed-file sizes to 100,000,000 bytes. Neither establishes an enforced bound on the object's actual expanded size before `index-pack --strict --fix-thin`, on aggregate expanded objects, or on subprocess address space. The actual blob-size check in `describe()` runs after indexing and object-reachability processing.

The independent control constructed a **97,331-byte** valid Git pack containing a **100,000,001-byte** blob and its target tree. Its manifest had the correct pack digest, object inventory, and target tree; the product row deliberately declared one byte and an incorrect content digest. This schema-valid manifest was pinned by its recomputed digest. Indexing and reachability completed; only the subsequent `describe()` check rejected the actual blob size. The quarantine index independently reported the 100,000,001-byte blob. The fixture occupied 1,276,513 bytes on disk; no expanded product file was written to the worktree and no ref was pushed by this control.

This is approximately 1,027 times the compressed input size. It demonstrates expensive processing before rejection, while the final content/ref safety checks still fail closed. The manifest digest prevents an unauthenticated byte substitution; the test intentionally supplies the corresponding digest to examine the mechanism's handling of a pinned but invalid payload. It does not demonstrate bypass of the digest pin or successful publication of the invalid content.

The existing 15-minute job timeout and 300-second Git-command timeout limit elapsed operation time. They do not supply an explicit memory or aggregate inflation ceiling. The independent test process itself used a 768 MiB address-space ceiling and 8 MiB per-file size limit as reviewer containment; those limits are not present in the reviewed production mechanism.

The revision should bound object-header sizes and delta-result sizes before indexing, enforce a deliberate aggregate inflation ceiling (including trees, delta processing, and appended bases), and impose a suitable subprocess memory ceiling. Malformed/overflowing size encodings and cumulative work must fail before unbounded decompression. The new limits must accommodate the independently verified legitimate target and remain a fail-closed publication gate. The author should return a new sealed source packet and focused evidence showing this witness is rejected before indexing, with valid bounded full and thin packs still accepted.

The original temporary fixture was cleaned after the test. `resource-gap-observation.json` is the original test observation. `resource-gap-witness.pack` was deterministically reconstructed from the same constant blob/tree bytes and zlib call sequence; the original run did not separately record its pack digest. Its preservation provenance is explicit in `resource-gap-witness.json`. The preserved pack is 97,331 bytes, SHA-256 `2eb09c37bb333b170886061e4fc3c01edded7e3b78aa942733b92d5557ab42aa`. No additional test was run during preservation.

## PASS — controls actually supported by this review

The fixed hosted entry point restricts the repository, complete ref, push event, first run attempt, exact previous base, and bootstrap commit format. The bootstrap must have exactly the fixed base as its sole parent and exactly four new ordinary-file additions. Product preparation requires an independently supplied exact path list, and hosted verification recomputes the complete base-to-target delta. The path envelope, regular-file mode restrictions, content lengths, SHA-256 digests, and object identities reject an omitted or altered product delta. The independent controls also rejected symlink/deletion changes and an unapproved target path.

The pack digest, header/trailer, original object inventory, tree/blob-only policy, exact target reachability, and baseline-only appended delta bases work in the exercised fixtures. Additional controls rejected a valid pack containing a commit, an unreachable extra blob, and a thin pack using a bootstrap-only blob as an external base. The valid receiver was independently shown to lack the target before verification. Constructing the verified child preserved the original receiving checkout's object-store files, index, and refs; new objects and the index remained in quarantine.

The intermediate retains the four original bootstrap entries and the complete bootstrap workflow subtree. Its single parent is the bootstrap. The provided fixture proved that deleting those four entries reconstructs exactly the target tree and final product bytes. This is a local tree equation and a local ref-operation demonstration; it is not proof that a GitHub connector has the required workflow-modification rights or atomic expected-SHA behavior.

The normal push uses the literal destination ref, no force option, no followed tags, and no submodule recursion. The private pre-push hook validates the actual one-ref advertisement and the exact old/new IDs. The provided rewind-between-preflight-and-advertisement control passed. Independent controls additionally preserved a deletion at that boundary and a rewind injected after the hook had accepted the advertisement: the receiver's old-ID check prevented the stale update. An independent successful push changed only the literal successor ref and did not follow an enabled tag-push configuration. A spent or ambiguous run requires reconciliation, as documented.

The reviewed transport does not invoke product builders, test runners, candidate scripts, package installation, or product-code imports. It constructs Git argument arrays; the generated shell hook has fixed code and quotes its validated environment values. The workflow's digest substitutions are computed hexadecimal values, and its event data is passed as environment data. Git diagnostic streams are captured, the hosted exception output is generic, inherited Git trace environment variables are omitted, and the hosted config check consumes only an exit status. No credential values were inspected during this review. These observations do not certify every Git configuration or every third-party checkout action implementation.

The credential-shaped-content check is explicitly limited to its documented recognizable key/token patterns. Approval of the exact changed contents remains necessary; this scanner is not a complete secret detector. Malformed manifest types, duplicate keys, altered pack bytes/trailer, mismatched inventory, and incorrect content digests failed closed in the exercised controls.

## Evidence counts and limits

| Evidence | Actual result | SHA-256 |
|---|---|---|
| Supplied suite, `provided-tests.log` | 10 test methods; exit 0 | `cdc942681f1b25bdabd160297ad453c0a5c37a9fe7f25f9bd072a593820f16eb` |
| Independent suite, `contrary-tests.log` | 14 test methods; exit 0 | `b9ffa78aac80b5fcf92a03a26bb43ad2f55d32605e80cdb9e63d421416cb43a9` |
| Independent test source, `contrary_tests.py` | Executed as recorded | `e448dd0d867eb9cf6832c5f3022cfdb21b3881d551944db8c78d94e8a3736e8b` |

**24 test methods passed their assertions. One deliberately proves GAP-01; the green test result is not a clean mechanism disposition.** Runtime: Python 3.12.14 and Git 2.56.1. Tests used tiny self-created local repositories and filesystem bare remotes; the supplied fixture's local clone was used. No project clone, remote fetch, GitHub call, live push, browser action, credential inspection, or production-code execution occurred. All review writes are under `transport-review-output`, well below 10 MB. No additional test expansion occurred after root requested the final gap report.

## Required final-packet assessment

After the mechanism is revised and independently rebound, the exact production packet still requires the complete authorized path list; all before/after modes, blob IDs, lengths and content digests; target/base trees; complete object inventory; exact pack bytes/digest; rendered workflow; verifier identity; four bootstrap blob identities; and a clean-base-plus-bootstrap rehearsal that cannot read target objects from another local store. The exact target, 82 MB generated payload, production pack size, production object availability, and clean-base rehearsal were not part of this review.

The final packet must also bind the effects of **each planned push origin** and its exact changed-path set to the workflows present at base `93b5d033c01aa3c394734817622b92315f29cc7b`. This includes connector bootstrap/finalization and the hosted intermediate publication. It must establish that the planned events do not trigger prohibited product qualification, PC/Codex-quota work, Fable, or Opus execution, and identify any permitted automatic work. Root separately reported examining 36 base workflow triggers and finding none eligible for successor pushes changing only the four transport paths. This reviewer did not inspect those 36 files; bind that assessment to the exact baseline and separately evaluate the actual final target path list. The six-file mechanism alone cannot prove these repository-wide event effects.

Live permissions, pinned checkout action behavior/authentication, branch rules, and the connector's expected-SHA contract remain external capability/effect checks. Root must independently verify bootstrap ancestry/tree before advancement; read back the actual intermediate; require the four deletions to return the exact target tree before constructing finalization; use the exact intermediate as expected SHA with `force=false`; and read back final ref, commit, parent, tree and affected blobs. A changed head or ambiguous operation requires reconciliation. No live effect is approved by this report or by the generic local fixtures.
