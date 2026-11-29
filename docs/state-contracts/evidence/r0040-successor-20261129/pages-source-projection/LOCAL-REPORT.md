# Local Pages source-metadata attempt — ADVISORY ONLY

**Disposition: STOP_MISSING_INCLUDED_OBJECTS. No complete source-byte projection or Pages payload verdict.**

This is a later, materially safer local attempt after the separate API transport failure. Git2.56.1 advertises `--no-lazy-fetch` and describes `cat-file --batch-all-objects` as ignoring stdin and enumerating all known objects. The attempt used that flag, `--no-optional-locks`, `--no-replace-objects`, closed stdin, and a64MiB output bound. It did not supply missing object IDs.

## What was obtained

- `cat-file --batch-check --batch-all-objects --unordered` returned8,317 metadata rows/421,560bytes, exit0. Stderr explicitly warned that this promisor repository may not have all objects; the warning is retained.
- Exact `git ls-tree -r -z` inventories were read without `-l`, with lazy fetch disabled. They retain path, mode, type and blobSHA only.
- The already-present `_config.yml` blob was read and its size/Git hash verified. It is identical in all three subjects:46b26333ef7835a4a2d210d56050b9513558d077.
- The original `config_excludes` and `jekyll_excluded` functions were extracted from the unchanged instrument AST, without executing the module CLI or any Git/network functions. These exact functions selected included paths before any metadata size lookup. The instrument blob and SHA match the earlier report.

| Subject | Exact tree | Tree blob paths | Included source paths | Missing included paths |
|---|---|---:|---:|---:|
| `70c77f69191153cd6da2d63280936c67e8a1c3f6` | `1e8080e1b3d8f212d50fc2e4827571af941b8ad1` | 18238 | 1139 | 10 |
| `c8a13b05b73bd46c4c6912012e838770e4e0bf6f` | `df16aeb9fef3ec40daf12edbc12effc98abdd0d1` | 18293 | 1169 | 10 |
| `64aa930964db59fc4c1daa99b8b826adb394e1ce` | `d462d6e768a85942538772be13998c54b52a1175` | 18312 | 1170 | 10 |

All included entries are regular100644 files except the single already-present100755 A2 shim in c8/64. No submodule or symlink leaf is present. The same ten absent blobs occur in each subject; 30 commit/path rows represent ten unique paths. Their identity equality does not supply their sizes.

## Exact missing included inventory

| Path | Mode/type | Blob SHA |
|---|---|---|
| `docs/real-sky/archive/CHECKPOINT.md` | `100644 blob` | `080b65f698451a6c496a338b93cd1bb47e080d38` |
| `docs/real-sky/archive/CODEX_START_HERE.md` | `100644 blob` | `97b1fbcd96dc29bb21a9f114a72c3d982ac3ef17` |
| `docs/real-sky/archive/CP8_3_REGRESSION_SCOPE.md` | `100644 blob` | `320c115099b0fadce32b5c4e5140372cbb7b4a7a` |
| `docs/real-sky/archive/CP9_CROSS_FORK_DISPOSITIONS.md` | `100644 blob` | `c97caf5c72fcb25e47cf15e9a339829da538e42b` |
| `docs/real-sky/archive/CP9_REPORT.md` | `100644 blob` | `bf98ed8b05ec51062c9001ecd82eb022237b404a` |
| `docs/real-sky/archive/CP9_RUNTIME_IDENTITY.json` | `100644 blob` | `119922a2f8b8200cce43c425120dafd294a0c37e` |
| `docs/real-sky/archive/POST_CP9_ACCEPTANCE_MATRIX.json` | `100644 blob` | `cdf7129b040297160ee31ab8717eecb3acc770bd` |
| `docs/real-sky/archive/POST_CP9_FINDINGS.json` | `100644 blob` | `a81fa8223914d160bd7f0803bdaed8182ae6ece6` |
| `docs/real-sky/archive/POST_CP9_IMPLEMENTATION_DAG.md` | `100644 blob` | `704e37fcaa0e7cd3454e15583e0939b8b7a40321` |
| `docs/real-sky/archive/SOURCE_IDENTITY.json` | `100644 blob` | `fafc835ad6cdcb21853d0ea32706997fd29a55dd` |

The missing-path stop condition was honored. No `cat-file` size/content request was made for any missing ID, and no lazy fetch, checkout hydration, API retry, artifact/media download, build, deploy or browser followed. No kept-source total or path-size digest was computed for any subject. Excluded-media totals and all-tree totals remain unknown. No full project-mode invocation, measured-site result, PASS or within/exceeds verdict is asserted.

## Retained evidence and separate failures

[local-kept-source-advisory.json](local-kept-source-advisory.json) records exact subject inventories, exclusions and all30 missing rows. [present-objects-receipt.json](present-objects-receipt.json), [present-objects.tsv](present-objects.tsv) and [present-objects.stderr](present-objects.stderr) preserve the local enumeration. Each commit has its own raw `.ls-tree-z` inventory and exact config text in this directory.

The original parent-reported `git ls-tree -r -l` disk-exhaustion attempt remains separate. The subsequent GitHub recursive-tree request remains a transport failure with no returned metadata, as recorded in [REPORT.md](REPORT.md) and [attempt.json](attempt.json). This local result neither erases those attempts nor establishes API/local inventory equality.

No repository content or configuration was changed.
