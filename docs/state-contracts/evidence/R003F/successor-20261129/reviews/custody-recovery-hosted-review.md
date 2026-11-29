> **Portable historical transcription.** Original report: `custody-recovery-hosted-review.md`; original bytes: 13246; original SHA-256: `ea3e6b2dab591bf76cd7a3ba37641f669df0d8c79b4f9a732a22b1e55a3d622b`.
>
> The complete original report follows. Within that report body, only the declared host-path substitutions were made. This public rendition does **not** have the original byte identity and expresses **no new independent review or approval**. Original findings, outcomes, hashes and subject limits remain historical.
>
> Portable roots: `{repository}` is the review repository, `{intake}` its external evidence directory, `{workspace}` their workspace parent, and `{temporary}` the absolute temporary directory. Exact rules, counts and both content identities are in [TRANSCRIPTION-MANIFEST.json](TRANSCRIPTION-MANIFEST.json).
>
> Substitution counts: repository_root=0, intake_root=1, workspace_root=0, temporary_root=0.

<!-- Original report body begins; only declared host-path substitutions follow. -->
# R003F recovery v2 — actual hosted source-transport receiving

**Disposition: PASS for the actual attempt-1 recovery source import and bounded smoke.**

Actual import **`f7bb69c35393a5c6804dfc4ab5ccc97574fc2232`** is independently received at the authorized successor ref, with exact import tree **`ce80f884b76ab8517da53406b6a37b724aa8dffe`**, ordered parents **`[0b698fa3c89382165437b328aeb54802dba1bfe6, 4386670fbcb72b399f8e108cf574940faf45da14]`**, and the reviewed recovery's whole `.github` unchanged. Both terminal jobs, both original artifact ZIPs, actual scripts and outcomes, source metadata/closure, preimage receipt, and API/native Git ref readbacks agree.

This receives the successful source transport. App source finalization remains pending at the time of these observations. The report does not perform or independently authorize finalization, another run, qualification changes, native/browser work, owner acceptance, release, or wider closure.

## Actual run and commit graph

- Repository and branch: `theislampill/salah_widget`, `pro/successor-r003f-20261129`.
- Run: [46253339393](https://github.com/theislampill/salah_widget/actions/runs/46253339393), **attempt 1**, event `push`, workflow run number 2.
- Head: `0b698fa3c89382165437b328aeb54802dba1bfe6`; created `2026-11-29T10:38:48Z`; terminal API update `2026-11-29T10:40:51Z`.
- Terminal run verdict: **completed / success**.
- Smoke job `141316314460`: completed/success; import job `141316627247`: completed/success. Every reported setup, checkout, metadata, main, artifact, and cleanup step succeeded.
- Post-import API ref readback points to `f7bb69c35393a5c6804dfc4ab5ccc97574fc2232`. Credential-free native Git `ls-remote`, initiated `2026-11-29T10:41:54.695361+00:00`, independently returns that exact OID and authorized ref, exit 0, with empty stderr.

| Binding | Actual received identity |
| --- | --- |
| Recovery bootstrap | `0b698fa3c89382165437b328aeb54802dba1bfe6` |
| Recovery sole parent | `107c16dd5d2cab6ea373c5726041df06d0a3d2ee` |
| Recovery tree | `7af6a9aa26413e8997963ea7316b59c5e7a037fb` |
| Actual import | `f7bb69c35393a5c6804dfc4ab5ccc97574fc2232` |
| Actual import tree | `ce80f884b76ab8517da53406b6a37b724aa8dffe` |
| Import parent 1 | `0b698fa3c89382165437b328aeb54802dba1bfe6` |
| Import parent 2 / exact source | `4386670fbcb72b399f8e108cf574940faf45da14` |
| Source sole parent | `b706f090feab1ef0f36fbc0a66fc7d2a50046157` |
| Source / eventual final tree | `adc4c432493563be3f160daee35b1c74ae88cc17` |
| Recovery and import whole `.github` | `64eee763c8f882c3a7e7d2ef7607418680d0c59d` |
| `.github/workflows` | `533ae32b00168386105ef0a1e4644bcd728cba52` |
| Workflow blob / mode | `1d2cfde2b6c40e606fba81d1a8f79b1eeb3d3380` / `100644` |
| Encoded-bundle blob / mode | `721b7037979472b4ea7d191fd86c2dad1541d673` / `100644` |

The recovery commit message matches the reviewed message with only its terminal newline omitted. The source, recovery, import, `.github`, and workflows API trees were each independently serialized and their Git tree OIDs recomputed. None of the tree responses was truncated. All source-root entries other than `.github` equal the actual import root exactly; the replacement `.github` equals the entire recovery subtree. The source retains original base `.github` `caa87f67bb7687ad4b4d369b2b2c03823f84506d`.

These are received published objects and bounded ref observations, not local diagnostic commit identities or a perpetual branch lock.

## Artifact and evidence custody

Evidence directory: `{intake}/custody-recovery-hosted/`.

The original ZIP bytes were downloaded through GitHub's artifact tool, checked against API length and digest, then extracted with bounded member/count/size/path/symlink checks. Both artifact entries bind run `46253339393`, branch, bootstrap head, and attempt-specific name. Both were unexpired when received and have 14-day expiry. Stable download file references are retained; temporary signed URLs are excluded.

| Artifact | ID | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `r003f-successor-smoke-0b698fa3c89382165437b328aeb54802dba1bfe6-1` | 15306094727 | 7,287 | `74ae08a5604302313827e4530e3c2fae8a6d2cc2855fd040ae2a3ce1ca20697d` |
| `r003f-successor-import-0b698fa3c89382165437b328aeb54802dba1bfe6-1` | 15306369080 | 5,788 | `11fb8f556371ed2e84eee2016065bbdda72e434d2505a721762a28b7b040ff9b` |

`evidence-manifest.json` binds **50 evidence files**, excluding itself and this external report. Manifest SHA-256: **`46db2a25b2e5cb6e7b812659d5bb47de545be428b8b7f43f94b26a2478019eca`**.

`reviewer-checks.json` records the successful independent receiving comparisons; SHA-256: **`43bc64b56c21af960217f7ec04d9d1413781c8077138e7ad8dc85f277685fdc1`**.

| Evidence | Bytes | SHA-256 |
| --- | ---: | --- |
| `smoke-job.log` | 90,692 | `1b888d29dca20e7db04776b00921c7bf7457c0839f6cd780a7daa115fb0b9554` |
| `import-job.log` | 68,973 | `06b9507476e2bb8519a2b1f19ad6d88470ab60b65166a70da3ce421d214932de` |
| Each `verified-source.json` | 9,953 | `c75150a5531c4d66af286a709417bda9067913d771ac4d94ee8c99f35a4dda0a` |
| `import-artifact/outgoing-preimages.json` | 857 | `d3920a660389b9c1009afa321e4f691e762f8639431767411d2cac7100d62bec` |
| `import-artifact/imported.json` | 404 | `d9a7752c1b40f09c9e5c8f90599a3105e5de4bacc5324064b9a4453d92620e43` |
| `import-artifact/push.log` | 476 | `5374ef5fb9b0a9dca32329096e6fafdef67b3693223a49c3457f68c7f55fa4af` |

Decoded log strings are preserved as UTF-8. Derived `*-job-actual-output.txt` files separate output from the echoed shell program. An initial receiver-helper group-selector error was corrected to select the two exact shell step headers; its explanation is preserved in `reviewer-extraction-correction.txt`. This was a receiver parsing issue; it did not run product code or change the hosted result.

## Exact program and source binding

Both metadata-binding steps and both main shell programs extracted from the actual job logs match the frozen v2 YAML byte for byte after removal of only runner timestamps and ANSI color encoding.

| Run-step script | Bytes | SHA-256 |
| --- | ---: | --- |
| Metadata binding, each job | 6,556 | `654797345b9ba4d269f53ecca6ebef919eb0dba0cad05033ae7ee7e6e59bef4a` |
| Smoke main | 14,270 | `8546c6b6d985e8f96e7e40f109c4fdac914f9bbba1bca50fba191b54010799c2` |
| Import main | 17,618 | `aa76ae0e3a1cfd731181e6c452702f66073a2c99791f94fc73f615f34f1fb2da` |

The frozen workflow remains 54,235 bytes, SHA-256 `051b885659c2517ba323e96abe6616285eb1f2b0cdff51e7cb859951648f5f62`, and hashes to the actual workflow Git blob above. The encoded bundle remains 82,257 bytes, SHA-256 `0ec572d64ae28b6bd97bdc9d61b909c31af6ecf01fb9524602a455d65cfdf395`, and hashes to the actual retained Git blob.

Canonical base64 decoding again gives **61,690 raw bytes**, SHA-256 **`2ed80fb6bb736652432bb15f77743aeac17ae97c66ea23edb5a4bca77b7de5cf`**. Both jobs' source receipts are byte-identical and contain the exact frozen metadata. The **20-row** canonical inventory hashes to **`b75a0169d9baf5391ce89742fc4a6095f0d831a046fbed01de20659fbcec45cb`**. Their **30 packed object IDs** equal the independently read source-minus-base reachable object set under no-lazy-fetch/no-replacement settings. Incoming bundle verification and import logs agree in both jobs.

The successful exact fail-fast programs passed their repository/ref/event/attempt, recovery-parent, predecessor-parent/tree, one-workflow forward scope, two-file base scope, file-mode, source/tree/postimage, canonical metadata, bundle and closure guards before the reported terminal stages. The separate frozen review remains the authority for the already exercised guard controls; no old product tests or transport experiments were rerun for this receipt.

## Actual bounded smoke: PASS

The actual token log says **Contents: read; Metadata: read**, and the exact smoke checkout disables credential persistence. Source execution occurs only after detached checkout of the verified source in this separate runner job.

| Check | Actual result |
| --- | --- |
| Build 1 | `written=0`, `removed=0`, `unchanged=117` |
| Build 2 | `written=0`, `removed=0`, `unchanged=117` |
| Build identity | Both 399-byte logs identical; SHA-256 `0cd6ea95183a5c31b2a60e476e3bc728a960761797765ac70ed80bd077a1686c` |
| Build index SHA-256 | `914335e18b9a9e639cf070b15e45f7c740f56ee3b96e1c3805fdc825bb24ade2` |
| Build inventory SHA-256 | `ebc376b9660a429c8f5c30c87f45b21e429dd40cf3e1e06a1e962e874d5a31e3` |
| V1 | `PASS: frozen V1 payload and anchored manifest` |
| Composition TAP | **34 tests, 34 pass**, 0 fail/cancelled/skipped/todo |
| Transport TAP | **12 tests, 12 pass**, 0 fail/cancelled/skipped/todo |
| Terminal artifact status | `exit=0`, `stage=smoke-complete` |

Build, V1, and TAP artifact contents also occur exactly in the actual main-step output. Reaching the terminal stage through the verified fail-fast script establishes all **six clean-source checks** passed: after source checkout, each build, V1, composition, and transport. Each checks exact source HEAD, exact index tree, and empty tracked/untracked porcelain status. This conclusion uses the actual successful control flow; no separate after-job runner-filesystem snapshot is claimed.

This is the bounded 34/12 smoke and builder/V1 result. It is not the separate full qualification gate, native-device rendering evidence, browser evidence, or owner acceptance.

## Actual outgoing preimages and import: PASS

The import job follows smoke success on a fresh bootstrap checkout. Its actual token log says **Contents: write; Metadata: read**. Its entire received program is the reviewed bootstrap-owned verification, Git-data construction, bounded preimage receiving, and guarded push. It never checks out or executes candidate source programs, builders, tests, or V1 in the write-token job.

The received preimage body hashes to **`930e49c9cefd29d0caec28fe95d14acdb66a859c06bed51cf24e86ad82ac13ab`** and exactly matches reviewed v2, including command-local `fetch.negotiationAlgorithm=noop`, `gc.auto=0`, fixed origin/OID, no tags/submodules/FETCH_HEAD, and the existing bounded timeout. `GIT_NO_LAZY_FETCH=1` remains exported continuously. Its successful receipt contains exactly:

| Public base preimage | Blob | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| `REQUIREMENTS.md` | `2b5a4b5d64fcc31ad9a3ff26417e5370c6e70048` | 11,150 | `2e632fb227bfafa4023078810844fa9ecdc9c9e579adf2e90f4e79a33640fb40` |
| `STATUS.md` | `36a094c3d9e96f68bfdac9ed873abbf33576dd69` | 11,466 | `4fa3fdcfc68231463abb244d5d0c0c53e9cee78062451d6477a3b28a0b4f5332` |
| `SUCCESSOR-PLAN.md` | `3be1430b40e63b1132aad449a4da78ac310828ea` | 9,234 | `dd54d7f42e497a0d38558a727909eb5e95b20edcb90dbb49709870c23e7d2e60` |

All paths are under `docs/rlgwo-execution/r003f-pro-completion/` at exact base `b706f090feab1ef0f36fbc0a66fc7d2a50046157`. The **31,850-byte** total, all content checks, and `lazyFetchingEnabled=false` match the independent frozen preimage constants and source old-blob rows.

Guard and pre-push artifact ref readings both contain the exact recovery head. The normal non-force push then succeeds through the frozen single-ref/expected-old/expected-new pre-push guard. `push.log` ends with the actual `0b698fa..f7bb69c` update and `Done`; its large-file advisory concerns the expected source `offline.html` and does not change the successful result.

The job's remote readback contains the actual import OID and authorized ref. Only afterward it writes `imported.json` with verdict **`PUBLIC_SOURCE_IMPORTED_FINALIZATION_PENDING`**, exact source/import trees and ordered parents, then reaches **`exit=0`, `stage=imported`**. Independent commit/tree/API ref and native Git ref receipt corroborate this, rather than relying solely on the success color or construction expectations.

## Preservation and boundary

The frozen v2 review remains SHA-256 **`95a6ee96fffc7d1b362be8187c695557faefcec31fa8e3be1fa99244c824edb8`**. First hosted run `46242627665` remains **FAIL**, with unchanged report SHA-256 **`a7244a7692d489a559efa7335e79f3bdab1664b7f3b7e07eb477d6b63ba3fc67`**. Unpublished recovery v1 remains **GAP-REVISE**, report SHA-256 **`4757d48eaf1d92afadf3e45271105779885b967e2ba41fddb01af15568049c49`**. Source/public reviews, metadata, and every frozen v2 render artifact were rehashed and preserved; details are in `reviewer-checks.json`.

This reviewer performed API reads, artifact receiving, log/byte/tree comparisons, credential-free ref reading, and read-only Git object enumeration. Evidence files were written only in the assigned intake locations. No workflow rerun, GitHub write, repository/index/ref edit, candidate program execution, browser/server/supervisor action, user-PC work, or full/native/owner qualification was performed.

**Final receiving judgment: PASS for the actual v2 recovery source transport.** The root may use this independently received actual import as evidence in the already authorized app-only finalization sequence, with a fresh exact-ref lease and the observed import as sole parent. Finalization itself and the separate qualification change/full gate are subsequent work; this receipt conveys no expanded authority or closure.
