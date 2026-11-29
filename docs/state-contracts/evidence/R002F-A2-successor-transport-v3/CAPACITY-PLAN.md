# Complete generated-output publication capacity plan

> **For agentic workers:** Use the established successor execution method. This is a bounded operational plan, not execution authority or a new payload review. Implement the applicable steps with the existing subagent-driven-development or executing-plans process; preserve the owner's current restrictions.

**Goal:** Make the later bridge/host installation executable with all canonical generated outputs, without duplicating retained assets or Git history.

**Architecture:** Build the complete candidate in a disposable view on the already available `/dev/shm` tmpfs. Borrow immutable large inputs through links used only for reads, keep new Git objects and receiving quarantine on tmpfs, and publish a newly bound version of the reviewed four-file transport after exact-payload receiving. Install generated files sequentially and retain local Git objects only after independently verified remote publication.

**Tech stack:** Existing Python builders; Git object/tree plumbing; the exposed GitHub Git Data connector; a narrowly scoped GitHub Actions transport.

**Spec:** Root commission for this planning task; `AGENTS.md`; `docs/state-contracts/evidence/R002F-A2-successor-host-plan/PLAN.md`, especially the complete-build requirement. This plan changes no product or transport code.

## Recommendation and present feasibility

The existing machine has enough **separate temporary capacity** for this route. The shared `/workspace` filesystem need not hold another asset checkout, another history pack, a second full generated tree, or the receiving quarantine. This is conditional feasibility: the next candidate's actual changed paths, sizes, pack and memory use still have to satisfy the gates below.

At the captured measurement, canonical HEAD was `bb13ad870ae2a8d2fee38d94620783f265171e99`, tree `bbf39d18cae8399c8813636f4f026910e3c03674`. Root was independently publishing a new source increment; **do not reuse this HEAD as the future transport base**. Freeze the then-current, remotely verified successor HEAD after that publication and the intended host source is ready.

| Resource / material | Observed bytes | Consequence |
|---|---:|---|
| `/workspace` available | 279,429,120 | Shared and changing; measure again before every disk-writing phase |
| `/tmp` available | 1,017,384,960 | Separate tmpfs; already substantially occupied |
| `/dev/shm` available | 5,225,709,568 | Separate, currently empty tmpfs; preferred task-owned staging venue |
| All 116 generated outputs | 165,852,067 | Entire set was streamed and rehashed against `GENERATED.json`, with no mismatch |
| Inventory | 16,650 | Full generated set plus inventory is 165,868,717 bytes |
| Prior four changed generated files | 84,199,522 | Historical sizing reference, not a prediction of the new delta |
| Current `offline.html` | 81,953,804 raw / 57,206,664 stored Git object | Large output is present locally and must remain part of generation/publication |
| Current `index.html` | 1,787,626 | Present and matches inventory/HEAD |
| Current `real-sky/native-sky.js` | 441,442 | Present and matches inventory/HEAD |

The four named current files each have link count 1. Their exact SHA-256, Git IDs, stored sizes, source hashes, filesystem devices and observation time are in `OBSERVATIONS.json`. The `/tmp`, `/dev/shm` and `/workspace` devices differ. The build currently selects `/tmp` unless explicitly given another `TMPDIR`.

## Global constraints

- Only the commissioned successor ref may advance; no force push, original/main/integration rewrite, PC, Codex quota, Fable or Opus.
- No cleanup of existing workspace material is part of this plan. No clone/fetch, copied history pack, copied asset tree or repeated broad qualification run is needed for preparation.
- Full `python -B tools/build_native.py` generation remains mandatory. Never generate only convenient outputs, patch generated HTML, or substitute a toy-IIFE test for the actual generated topology.
- Use one build per tree. Freeze authored inputs throughout both builds, receiving and installation.
- New publication is bound to its own base/tree/path list/manifest/pack/workflow/program identities. Existing PASS reports retain their exact historical subjects.
- The known zero-controller discrepancy is not repaired by this plan; no lifecycle, controller, product-fidelity or owner-acceptance receipt is asserted.

## Review focus

1. A linked output directory could cause the disposable builder to write into canonical source. Require real directories for every generated destination.
2. A symlinked `tools/build_native.py` resolves its root to the canonical checkout. The builder and local helper files must be real copies in the disposable view.
3. A private object store that exposes the producer's new objects to the receiver can make thin-pack receiving appear successful without transport. Prove introduced-target-object absence before receiving.
4. A changed successor head or an ambiguous push result can invalidate the whole payload binding. Reconcile actual ref/ancestry/tree before any next write; never replay a spent hosted run.
5. A nearly full shared disk or tmpfs exhaustion during sequential publication can leave a partial install. Check actual capacities immediately before mutation and retain precise replaced-path receipts on failure.

## Task 1: Freeze inputs and allocate a bounded disposable view

**Produces:** An exact authored-input manifest, an actual verified base commit/tree, and a build view containing no duplicate retained assets or history.

- [ ] After root's current publication, read back the successor head and select the new base. Check local source bytes, base tree and allowed host delta. Record all borrowed input identities and verify them again after the builds. Disable lazy fetching for local Git reads (`GIT_NO_LAZY_FETCH=1`) and use non-mutating reads (`GIT_OPTIONAL_LOCKS=0`).
- [ ] Recheck free bytes/inodes on all three filesystems and available memory. Use a new task-owned `/dev/shm` directory; set `TMPDIR` to a real directory on that same tmpfs for the builder, preparer and local receiver. Do not overwrite any existing directory.
- [ ] Copy only small builder/authored inputs into the view. The existing builder helper set is `build_native.py`, `build_moon.py`, `generated_outputs.py`, `native_core_horizon.py`, `native_core_spectral_cache.py`, `native_star_bootstrap.py`, and `compact_receivers.py`; include any newly required helper explicitly. Copy the frozen small native/host sources needed by the candidate.
- [ ] Link immutable vendor and Moon asset inputs to their retained bytes, with a recorded digest binding. `vendor/real-sky` is read-only to this builder and may be linked. A symlink does not enforce read-only access; this safety property depends on the inspected, frozen builder's declared write set. Make `moon/assets` a real directory and link its immutable **input files individually**, excluding generated `initial-compact.bin`. Likewise keep all generated `real-sky/core`, `real-sky/notices`, `moon/file-data`, entry and bundle destinations inside the view. Do not symlink a generated destination directory. No `.git` checkout is needed for generation.

**Capacity rule:** For this candidate family, reserve at least 1.25 GiB free on the selected tmpfs and an operational floor of 3 GiB `MemAvailable` before the combined preparation/receiving sequence. These are conservative working allowances, not a measured global memory bound. Record the first candidate build's peak RSS and stop before a later phase if the observed use invalidates the allowance. Tmpfs consumes memory; its nominal filesystem capacity is not additional RAM.

The current full output set is about 166 MB. With an initially empty generated view and staging on the same filesystem, the builder stages the complete output population and renames it into place; it need not store a second 166 MB copy. Allow another 192 MiB for private producer objects, up to 448 MiB for repaired quarantine/index overhead, 128 MiB for the helper's captured stdout, and small source/packet/receipt overhead. These allowances are deliberately above the historical candidate's actual sizes. The existing child limits still apply; do not raise them to fit an unreviewed payload.

## Task 2: Generate and associate every output

**Produces:** Complete generated inventory and exact candidate path/mode/blob/size/SHA-256 bindings.

- [ ] Run the canonical builder twice, sequentially, inside the disposable view. Record argv, input hashes, stdout/stderr, exit code, output inventory and peak RSS. The second unchanged-input build must write/remove zero outputs. In a fresh view the first build will write the full declared set, so do not require the earlier historical `4 written / 113 unchanged` count.
- [ ] Independently stream and compare **every** generated inventory row, verify inventory ownership, and derive the complete actual delta against the frozen base. The current baseline has 116 outputs plus inventory; derive the new count from the actual builder rather than assuming it cannot change. Include `offline.html` and every changed bundle, worker, Moon output, CSS or inventory entry.
- [ ] Perform the new installation's required generated-topology/source-association checks on these actual outputs. Preserve the accepted earlier source tests as historical evidence; run only the newly needed checks and required gates for this changed subject.
- [ ] Calculate installation space from the actual generated delta before copying anything to canonical. Prefer complete generated-byte association before publication; no hand-authored replacement is permitted.

**Workspace install bound:** Let `C` be the sum of the new bytes of all changed generated paths, `L` their largest new file, and `G` the total positive growth/new-file bytes. An intentionally conservative check is `free > C + 16 MiB`. If this fails but all replaced originals still have link count 1, a serial copy-beside-target then atomic replacement permits the tighter bound `free > L + G + 16 MiB`, because old files are released after each replacement. Recheck the link counts and identities immediately before use. The reserve is an operational margin, not permission to ignore other writers. At the historical sizes, `C + 16 MiB` is 100,976,738 bytes and the largest replacement is about 82 MB.

Install the verified generated outputs sequentially only when this gate passes, with `GENERATED.json` last. Borrowing the existing `generated_outputs.publish` semantics is appropriate; any new installation wrapper needs its own small, exact review. The existing builder documents `failed-during-publish`: filesystem failure after a replacement is not rolled back automatically. Preserve the changed-path record and stop to reconcile.

## Task 3: Correct and bind the four-file transport

**Produces:** A new reviewed mechanism delta and independently received exact payload. The historical v2 payload is not reusable approval.

The v2 transport is a useful starting point but **cannot run unchanged** for the next installation:

- `materialize.py:BASE` and the workflow's `github.event.before` are fixed to `93b5d033…`.
- `product_path()` permits the earlier composition/cloud files and selected tests/docs, but excludes `tools/build_native.py`, `real-sky/native-composition-selection.mjs`, the proposed bridge/host-input modules, and host/preview/first-paint hook changes.
- Its old effect assessment said none of 36 workflows was eligible. Current `qualification.yml` explicitly includes the successor branch. Bootstrap and final connector pushes are therefore eligible for qualification; assess all three proposed events and observe actual runs without assuming token-trigger suppression.

- [ ] Make a new transport revision with only the required new exact base guard and a narrowly enumerated extension for the independently reviewed installation paths. Keep repository/ref, one normal push, ancestry/advertisement guards, quarantine, object/resource limits, four-path preservation/finalization and no-retry behavior. Update the workflow guard and any source-bound control fixtures consistently. Do not broaden the path policy to an unrestricted prefix.
- [ ] Receive a fresh independent review of that mechanism delta and its relevant controls. Existing review proves the old 36-method mechanism subject; it does not bless the changed base/path envelope.
- [ ] Create the target objects and index in a private tmpfs Git object store with read-only baseline-object availability through an alternate. Write no new large object to canonical `.git` yet. Do not copy the 1.82 GB baseline pack or repack history. Ensure only private index/object writes are used.
- [ ] Freeze the exact target tree and complete approved path list, then use the reviewed preparer. Keep the pack at or below 4,500,000 bytes, all four carriers below 5,000,000 bytes, no more than 100 changed files / 1,000 introduced objects, each blob at most 100,000,000 bytes, results at most 160,000,000 bytes, charged work at most 512,000,000 bytes, and delta depth at most 16. A future value is not inferred from the old 2,802,725-byte pack.
- [ ] Independently receive the exact packet in a fresh private receiver. Its baseline availability may borrow the canonical store only after proving every introduced target object is absent there. Never alternate to the producer's private candidate store. If that absence proof fails, establish a genuinely candidate-free baseline view before proceeding; do not count a contaminated receiver as clean. No new history download is required.
- [ ] Verify all changed path/mode/blob/size/SHA-256 rows, exact introduced-object inventory, pre-index resource accounting, bootstrap/intermediate/final tree equations, and all four actual carrier identities. Reassess every current workflow against the exact three events. Retain actual negative observations separately.

The historical incoming pack of 2,802,725 bytes reconstructed an 81,953,804-byte offline output and 78 introduced objects, with 88,255,143 result bytes / 261,603,122 charged work bytes. That is positive evidence that a small delta pack can transport the full large output. It is not a size guarantee for a later candidate.

## Task 4: Publish and reconcile without a large fetch

- [ ] Through the existing connector, create exactly the four sealed blobs, then the bootstrap tree/commit as a sole child of the freshly verified base. Verify returned identities and the exact four additions before `update_ref(expected_sha=base, force=false)`.
- [ ] Receive the actual hosted attempt, log and terminal remote state. The hosted materializer imports the exact objects and performs one guarded normal push; it does not build the product. If state is ambiguous or the ref moved, reconcile without retry, force or scope expansion.
- [ ] Read the actual intermediate commit, sole parent, tree and four retained carriers. Create finalization from that intermediate with exactly the four deletions, require the returned tree to equal the frozen target, then advance with the actual intermediate as `expected_sha` and `force=false`.
- [ ] Independently read back the final ref/commit/parent/tree and every affected path's blob/mode/size. Bind local exact bytes to those identities, including the complete generated inventory and the large offline blob. Retain the actual qualification run receipts at their own scope; no transport result substitutes for them.
- [ ] After verified publication, retain the necessary new target objects locally without a broad fetch/repack. Use the existing bounded exact-object association approach, with the private already verified objects and raw commit/tree readbacks. First measure the new objects' actual compressed storage requirement plus a 16 MiB reserve. The current offline object alone uses about 57.2 MB; do not assume a tiny compressed payload means tiny retained storage. Install generated files **before** this local retention if that ordering is needed to keep the workspace peak bounded.

The earlier native fetch imported objects but failed local-link repacking at the intentional 64 MiB per-file limit. Preserve that negative outcome; do not repeat it as a publication strategy. Release only this future task's disposable tmpfs material after exact durable custody is established, under that task's execution authority. No deletion is performed or authorized by this read-only plan.

## Alternatives compared using observed capabilities

| Route | Actual capability and tradeoff | Decision |
|---|---|---|
| Direct GitHub blob/tree/commit/ref | The exposed `create_blob` accepts a complete string in UTF-8 or base64, with no local-path, URL, upload-handle or chunk-append argument. The current offline file would require 81,953,804 raw UTF-8 bytes or 109,271,740 base64 characters in one blob call. The connector's request ceiling and a host-file ingestion route are not advertised or demonstrated. Unchanged known remote objects can simply be reused by SHA. | Use the already proven small-blob route for small source/docs or unchanged remote objects. A large direct blob is not a proven cheaper route in this surface; do not claim that GitHub inherently cannot store it. |
| Current qualification workflow | It runs the full builder twice, has `contents: read`, uses `persist-credentials: false`, and uploads gate receipts. It detects a dirty generated tree and does not push generated outputs. No dispatch-workflow operation is exposed in the discovered GitHub connector; the current push trigger is available. | Useful verification after publication, not an existing generated-output installation service. |
| Older hosted-builder mechanisms | R0007 retains a reviewed helper that executes the real builder and requires an exact target tree, but it binds a different branch, payload shape and six-path finalization. R000B has an active assembler only for its literal owned ref and then launches browser qualification. | Historical implementation references, not callable successor authority. Rebinding either is a larger mechanism/effects change than the object-only route and still requires an independently known target. |
| Rebound four-file object transport | Successfully transported the complete old 82 MB output using a 2.8 MB incoming pack, normal single-ref advancement, exact receiver checks and final connector cleanup. Requires a new mechanism binding and exact payload review for the new installation. | Preferred route, with tmpfs preparation and all fresh checks above. |

The [official GitHub blob documentation](https://docs.github.com/en/rest/git/blobs) confirms complete `content` plus `utf-8`/`base64` encoding. Its displayed 100 MB statement is under **Get a blob**, so it should not be misquoted as a tested connector upload limit (read 2026-11-29).

## Exact source evidence

All local paths below are relative to `/workspace/scratch/b36a38df86ff/`; SHA-256 bindings are retained in `OBSERVATIONS.json` where listed.

- `salah_widget/AGENTS.md`: generator ownership, disposable builds, one build per tree, generated set and stale-owned-file handling.
- `salah_widget/tools/build_native.py`: full in-memory native/Moon plan and single final publication; `__file__.resolve()` root ownership; complete offline expansion.
- `salah_widget/tools/generated_outputs.py`: changed-only staging, same-volume rename/cross-volume sibling copy, inventory last, partial I/O-failure disclosure.
- `salah_widget/tools/build_moon.py`: Moon asset identity checks and complete chunk/offline expansion.
- `source-publication-proposal-v2/{materialize.py,prepare.py,workflow-template.yml}`: exact old base/path envelope, Git quarantine, resource ceilings, small pack and four-carrier equations.
- `salah_widget/docs/state-contracts/evidence/R002F-A2-successor-transport/v2-review.md`: bounded mechanism PASS, exact 36-method scope and original v1 resource-gap preservation.
- `salah_widget/docs/state-contracts/evidence/R002F-A2-successor-publication/payload-review.md`: exact old payload, missing-object receiving proof, resource accounting and unchanged-byte boundary.
- `salah_widget/docs/state-contracts/R002F-A2-successor-publication.md`: actual `ecf996e…` ancestry, successful hosted run, exact output bindings and fetch failure.
- `successor-evidence/final-builds.json`, `publication-native-fetch.json`, `publication-local-association.json`: retained build/output and local object-association observations.
- `salah_widget/.github/workflows/qualification.yml` and `tools/qualification/qualification_gate.py`: present successor trigger, read-only permissions, full parity build and receipt-only behavior.
- `salah_widget/docs/state-contracts/evidence/R0007/publication/git-pack-successor/helper/templates/materialize.py` and `.github/workflows/r000b-weather-withdrawal.yml`: separate, fixed-owner hosted-builder precedents.

**Work actually performed for this plan:** read-only source/evidence inspection, non-fetching Git queries, filesystem/object measurements and streaming hashes; creation of this small plan and observations only. No product build, test run, packet creation, browser action, cleanup, Git mutation or remote write occurred.
