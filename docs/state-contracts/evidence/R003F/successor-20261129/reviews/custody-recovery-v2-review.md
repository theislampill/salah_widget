> **Portable historical transcription.** Original report: `custody-recovery-v2-review.md`; original bytes: 13621; original SHA-256: `95a6ee96fffc7d1b362be8187c695557faefcec31fa8e3be1fa99244c824edb8`.
>
> The complete original report follows. Within that report body, only the declared host-path substitutions were made. This public rendition does **not** have the original byte identity and expresses **no new independent review or approval**. Original findings, outcomes, hashes and subject limits remain historical.
>
> Portable roots: `{repository}` is the review repository, `{intake}` its external evidence directory, `{workspace}` their workspace parent, and `{temporary}` the absolute temporary directory. Exact rules, counts and both content identities are in [TRANSCRIPTION-MANIFEST.json](TRANSCRIPTION-MANIFEST.json).
>
> Substitution counts: repository_root=0, intake_root=1, workspace_root=0, temporary_root=0.

<!-- Original report body begins; only declared host-path substitutions follow. -->
# R003F recovery v2 — exact independent review

**Disposition: PASS for this exact frozen forward recovery packet and its public payload scope.**

No material gap remains in the reviewed v2 packet after independent exact-tree reconstruction, changed-guard controls, successful receiving of the three public blobs with the exact v2 body, and a successful local push using the precise v2 graph while the old workflow blob remains absent. This PASS is bounded to the existing owner-authorized source transport on `pro/successor-r003f-20261129`. It is not a claim that the recovery has already been published or that an actual hosted import/finalization has succeeded.

Recovery v1 remains immutable **GAP-REVISE**, recorded in `custody-recovery-review.md`, SHA-256 `4757d48eaf1d92afadf3e45271105779885b967e2ba41fddb01af15568049c49`. The first hosted run remains FAIL, recorded in `custody-hosted-review.md`, SHA-256 `a7244a7692d489a559efa7335e79f3bdab1664b7f3b7e07eb477d6b63ba3fc67`.

## Exact frozen publication subject

Directory: `{intake}/custody-recovery-v2-rendered/`.

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| `r003f-successor-source-custody.yml` | 54,235 | `051b885659c2517ba323e96abe6616285eb1f2b0cdff51e7cb859951648f5f62` |
| `r003f-successor-public-source.bundle.b64` | 82,257 | `0ec572d64ae28b6bd97bdc9d61b909c31af6ecf01fb9524602a455d65cfdf395` |
| `local-render.json` | 2,401 | `972035cec1c05e14228432dd2c666199671f4e9c8e3d8c6928aab3e2f6bac64b` |
| `expected-trees.json` | 706 | `da13cd7816b80378cababcd074ec5d47f52aa0b6e176f0d9f37a530e88596262` |
| `bootstrap-message.txt` | 1,362 | `bf44f2a5422d685351c6e0f3280aa72145166a994beeb7a9b27e1523aa194bc0` |

The API message may omit only its final newline: normalized length **1,361 bytes**, SHA-256 **`f063c37d18aa591afea79275d5ac8218a2af13728f1eae389e175356895b6b44`**.

The workflow's sole code difference from v1 is the 39-byte command-local `-c fetch.negotiationAlgorithm=noop` addition to the exact three public-object fetches. The bundle bytes, metadata, source, verifier, smoke, topology, and push guards are unchanged from the reviewed v1 scope. The revised public commit message accurately preserves the first hosted failure and the unpublished v1 receiving failure and limits its claims to source transport.

## Independently recomputed Git identities and public scope

| Property | Required exact identity |
| --- | --- |
| Source base | `b706f090feab1ef0f36fbc0a66fc7d2a50046157` |
| Base tree | `3b30066a81c7d89f92e5be74409d408e91bf3152` |
| Previous bootstrap / sole recovery parent | `107c16dd5d2cab6ea373c5726041df06d0a3d2ee` |
| Previous bootstrap tree | `f8391e69346d9874081598a7d5b135f18b754626` |
| Recovery bootstrap tree | `7af6a9aa26413e8997963ea7316b59c5e7a037fb` |
| Recovery whole `.github` | `64eee763c8f882c3a7e7d2ef7607418680d0c59d` |
| Recovery workflow blob, mode | `1d2cfde2b6c40e606fba81d1a8f79b1eeb3d3380`, `100644` |
| Unchanged encoded-bundle blob, mode | `721b7037979472b4ea7d191fd86c2dad1541d673`, `100644` |
| Source commit | `4386670fbcb72b399f8e108cf574940faf45da14` |
| Source / eventual final tree | `adc4c432493563be3f160daee35b1c74ae88cc17` |
| Expected import tree | `ce80f884b76ab8517da53406b6a37b724aa8dffe` |
| Expected import parents | Ordered `[actual recovery bootstrap, 4386670fbcb72b399f8e108cf574940faf45da14]` |

These trees were recomputed in a new reviewer-owned object store using independently fetched public predecessor/source objects, not accepted from the author's expected-tree file. The results exactly match that file.

The **only forward change over the previous bootstrap** is:

```text
M .github/workflows/r003f-successor-source-custody.yml
```

Relative to the original source base, the recovery bootstrap still contains exactly the two original transport additions. The encoded bundle is byte-identical to the previous bootstrap's bundle. The expected import replaces only the source root's `.github` entry with the recovery bootstrap's complete `.github`; removing those two transport additions afterward yields exactly source tree `adc4...`.

The reviewed workflow and message contain no private captures, keys, browser traces, private workspace paths, or native-result claims. Embedded source metadata and the three old documentation preimages are the previously reviewed public data. No other branch, tag, release, native evidence, or original/main-branch rewrite is included.

The actual recovery commit SHA is not known at review time. The app-created commit must be read back before ref advancement and must bind the exact tree, sole parent, and reviewed normalized message above. Local diagnostic commit IDs are not publication candidates.

## Source and bundle binding carried forward

Raw bundle: **61,690 bytes**, SHA-256 `2ed80fb6bb736652432bb15f77743aeac17ae97c66ea23edb5a4bca77b7de5cf`. Strict canonical-base64 decoding reproduced those exact bytes. The prior bounded pre-index scan, cold public reconstruction, and 30-object source-minus-base closure therefore remain applicable to this unchanged raw subject.

Canonical 20-row inventory SHA-256: `b75a0169d9baf5391ce89742fc4a6095f0d831a046fbed01de20659fbcec45cb`.

External metadata SHA-256: `7c59aab564bf6e1cf3d7a803e701f06304aed7a26d1bb14b1e7be5901cb4da07`. Embedded canonical metadata SHA-256: `1d082cccd45e6e3f40efd9383f77b966ccc4d5afe8e82f496dbcc51f2f5c0d7a`.

The source review remains `e8c3d0b84000317a71e7016a45d2d7217f05fd2c11b99bd057dbfef83943f45d`; the public-scope review remains `af2f26c963cb80e1d36827e74ffed9de99a2d87e82301770e1edd569847e34b7`. Source remains the exact sole-parent child of the original base. Its `.github` remains the base `.github`. The separate three qualification files remain excluded from this source/publication subject.

## Event, graph, capability, and refusal review

Both jobs are restricted to the exact repository, successor branch, push event, and **attempt 1**. The event payload must have `before=107c...`, `after=GITHUB_SHA`, and explicit false values for created/deleted/forced. The checkout must be clean and at that exact pushed head.

The recovery commit must have the previous bootstrap as its sole parent; that previous bootstrap must have the original base as its sole parent and the exact previous tree. Its forward diff must be exactly one workflow modification. The base tree and base-to-recovery two-addition scope remain checked, including transport file modes. Checkout depth three supplies the recovery/previous/base chain.

Permissions stay globally empty, then explicitly `contents: read` for smoke and `contents: write` for import. Smoke uses a fresh runner with checkout credential persistence disabled. Import requires smoke success, uses its own fresh runner, stays on the bootstrap, and executes no candidate source programs. Its Python is the reviewed bootstrap-owned verifier/tree/receiving machinery. Action pins, endpoint checks, source DAG/tree/path checks, canonical metadata, bundle header/hash/length, closure verification, and no-replacement/no-lazy-fetch guards remain intact.

Smoke still binds composition **34**, transport **12**, two zero-write builds, frozen V1, and clean-source checks immediately after checkout, each build, V1, and both test suites. The first hosted run's actual bounded smoke passed; the recovery has not yet run. This review does not substitute for the full separate qualification gate or native/browser/human evidence.

## Exact public receiving correction

The v2 body requests only the three immutable base-document blobs in the independent diagnosis, totaling **31,850 bytes**. It verifies the original base constant, each `base:path` OID, type `blob`, exact size before reading content, actual byte length, and SHA-256. The constants match both source old-blob rows and independent public receiving.

Each fetch uses command-local `gc.auto=0` and `fetch.negotiationAlgorithm=noop`, explicit origin/OID, no tags, no submodules, and no FETCH_HEAD write. Each is bounded by TERM at 60 seconds and a further five-second kill interval; the existing step/job timeouts remain. No persistent Git configuration change or opportunistic lazy fetching is introduced.

The exact v2 preimage body, SHA-256 `930e49c9cefd29d0caec28fe95d14acdb66a859c06bed51cf24e86ad82ac13ab`, succeeded against the real public endpoint with bootstrap HEAD already present and all three objects initially absent. All exact content checks passed with `GIT_NO_LAZY_FETCH=1` continuously set. This specifically closes REC-01; a filter-only change did not.

These are fixed known public objects with independent measured content. Per-object type/size checks are not represented as a generic pre-index decompression quota for arbitrary server packs. The unchanged source raw bundle retains its separate exact pre-scan. Public fetching uses the same explicitly checked origin already used for bootstrap receiving.

Failure in any receiving step exits before pre-push, records stage `outgoing-preimages`, and leaves the source/program execution boundary intact. The JSON receiving receipt is written only after all three pass.

## Outgoing graph, races, cleanup, and finalization

The definitive local control used the exact **v2** recovery and import trees, the extra previous-bootstrap ancestor, and all 1,131 current blob identities selected by the real sparse rules. It kept old first-workflow blob `40b15e9ccb4baa7a5ab83763befd94a149ff5bd8` absent.

The same local import commit failed before documentation hydration, then succeeded after executing the exact v2 receiving body. Old workflow `40b15...` remained absent after success. With public/lazy fetching disabled during both local pushes, destination readback verified the exact import tree, ordered parents, whole `.github`, both transport blobs, all **32** new reachable objects, and all **20** exact source postimages. This resolves the concrete extra-ancestor/old-workflow availability question for the frozen v2 graph.

The detailed receiving/graph diagnosis is `custody-recovery-noop-diagnosis.md`, SHA-256 **`842a1daa79ee6096870dc49114a21bc4196c9025ddd35ba6106a5093afc0969e`**. It distinguishes local diagnostic commits from actual publication and limits receiver closure to new objects relative to the known public base.

After hydration, the workflow rechecks that the authorized ref is still the actual recovery bootstrap. Its unchanged pre-push hook validates the exact origin endpoint, one expected new OID, one authorized ref, and expected advertised old OID. Push is normal and non-force, with tag following disabled. A concurrent change before advertisement is rejected by the hook; a change afterward remains subject to the server's atomic old-OID check. Successful import requires explicit remote readback before its success JSON is written.

Logs stay under the fixed runner-temp custody path, with separate head/attempt-bound artifact names, always-upload behavior, and 14-day retention. The status trap retains exit/stage on failure; checkout post-job cleanup remains. A failed push still requires actual remote readback before any new recovery decision. No attempt-2 permission is created.

**Outstanding actual receiving:** after the authorized app bootstrap publication, independently receive the actual attempt-1 job outcome, exact preimage receipt, smoke logs, import commit/ref, tree `ce80...`, ordered parents, and unchanged transport blobs. Only after successful actual import may app forward finalization set exact tree `adc4...` with that observed import as its sole parent and an exact current-ref lease. The separate three-file qualification change and full gate follow source finalization.

## Verification evidence and preservation

Independent checks included 13 shell/Python syntax checks and 18 targeted acceptance/refusal controls: seven preimage checks and eleven topology/event/scope/head checks. Both actual main scripts match the substituted templates exactly. Parsed YAML is equivalent to the original reviewed structure outside the explicitly reviewed changes. V2's sole difference from v1's workflow is the diagnosed 39-byte addition.

Final evidence directory: `intake/custody-recovery-v2-review-evidence/`.

| Evidence | SHA-256 |
| --- | --- |
| Exact static/tree/guard checks | `1961aea363cdb1973b1bd209958ebe7677e2cf6650e4da27235f8998057ae8fc` |
| Exact v2 graph control | `ae5c67e836c792f76d2d21c3ea48e04375f0b624b7219e7dc514fcbd52367406` |
| Exact preimage content receipt | `d3920a660389b9c1009afa321e4f691e762f8639431767411d2cac7100d62bec` |
| Destination new-object closure | `d705f5f56550fbf44aa02b9fadabf7401f61fc47f15087c8dce7347a0655d33c` |
| Public-tested body binding | `7c4ce6e52cc226ae45af3d38f9e825b5bf607b9efe9a8e77452684d5446656be` |
| 29-file evidence manifest | `9ae52d9f973c7fea3451b91c4a2550f9c63bc261bb124940fde0b84dc88e16ed` |

Before/after/final hashes agree for frozen subject files. V1's 48-file evidence manifest was also reverified unchanged. Original templates, first render, all source/public reviews, first hosted FAIL receipt, and prior outgoing diagnosis are preserved. No source/index/ref/template edit, candidate execution, live write, or Actions retry was performed by this reviewer.

**Final judgment: PASS for the exact v2 forward recovery bootstrap identified above.** REC-01 is resolved in the frozen bytes by a countermeasure tested against the public endpoint and precise final graph. Actual hosted publication/import/finalization outcomes remain to be received, and this receipt conveys no broader branch, qualification, native, human, or closure authority.

