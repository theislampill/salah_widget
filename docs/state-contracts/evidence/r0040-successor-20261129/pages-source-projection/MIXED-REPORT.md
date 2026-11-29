# Mixed local/API Pages source projection — ADVISORY ONLY

**The included source-size metadata is now complete for the three exact subjects. This is a source projection, not a built-site measurement or Pages payload verdict.**

The scoped nonrecursive API request returned exactly ten immediate blob entries with `truncated:false`. Its parent directory tree `ea883b07adb350ea8eb649e6b878e6a9a63ba7fe` matches metadata-only local `ls-tree` at70c77,c8 and64aa. Every path/mode/type/blobSHA matches the earlier ten missing included entries. Each size is a nonnegative integer. Independently rebuilding the Git tree object from the returned names/modes/blob IDs reproduces the exact directory-tree SHA. No blob contents were downloaded.

## Included source projection

| Exact commit | Included source paths | Advisory source bytes |
|---|---:|---:|
| `70c77f69191153cd6da2d63280936c67e8a1c3f6` | 1,139 | 339,907,521 |
| `c8a13b05b73bd46c4c6912012e838770e4e0bf6f` | 1,169 | 340,293,616 |
| `64aa930964db59fc4c1daa99b8b826adb394e1ce` | 1,170 | 340,313,386 |

| Comparison | Path-count change | Advisory source-byte change | Removed included paths |
|---|---:|---:|---:|
| `70c77f69` → `c8a13b05` | +30 | +386,095 | 0 |
| `c8a13b05` → `64aa9309` | +1 | +19,770 | 0 |
| `70c77f69` → `64aa9309` | +31 | +405,865 | 0 |

The64aa increment overc8 adds the7,523-byte volume-law research document and changes four previously included caller/source records by12,247bytes, for19,770bytes net. Baseline70c77→64aa adds31 included paths and405,865 source bytes. The full path-level additions/changes and exact blob identities are in the JSON receipt.

## Exact path-size digests

These SHA-256 values cover sorted canonical lines `<bytes>  <path>\n` for the complete included source population. They do not describe rendered Jekyll output.

| Commit | Included path-size SHA-256 |
|---|---|
| `70c77f69` | `a01e11cf24cea34ea6a4f2373c95093e095a7909522cb04dc8dd9ea2db6dbba3` |
| `c8a13b05` | `0eae8521ac46eef66b8d189c8fee8f7f68bb721731eb4ec6991e26e2a7ff4e96` |
| `64aa9309` | `a1342c90d4c8575d7735282aa6810ce081ec933d2a0eff48e8397690d2bf5293` |

## Method and evidence boundary

1. The earlier safe enumeration produced metadata for8,317 objects already present locally, using Git2.56.1 `--no-lazy-fetch` and `cat-file --batch-check --batch-all-objects`; no missing object IDs were requested.
2. Exact local `git ls-tree -r -z` outputs, without `-l`, supplied immutable path/mode/type/blob IDs. The already-present config blob was identical across all three subjects.
3. The unchanged `config_excludes` and `jekyll_excluded` selected included paths before sizes were resolved. The instrument SHA remains `c1946826919dbd0e92dac4db5c7b79166a4889558b44863634e2fedae73a393c`.
4. One small GET of `/git/trees/ea883b07adb350ea8eb649e6b878e6a9a63ba7fe`, without `recursive`, supplied the ten absent blob sizes totaling158,839bytes. The sizes are GitHub API metadata, not independently measured blob-content lengths.
5. Each complete included listing was passed to unchanged `project_listing`. Its included file/byte totals are reported. Because only included paths were supplied, its empty removed subset is not presented as the repository-wide exclusion result. The entire full-project CLI was never invoked.

For70c77,1,129 included paths use present-object metadata and10 use API metadata. Forc8 the counts are1,159+10; for64aa they are1,160+10. Excluded-source/media byte totals and total repository bytes remain unknown. The whole recursive root API inventory was never obtained, so no complete remote/local tree equality is asserted.

The exact directory response is [directory-tree-api.json](directory-tree-api.json). [mixed-kept-source-advisory.json](mixed-kept-source-advisory.json) binds all subject trees, configs, metadata sources, directory checks, path-size and published-source digests, and the full comparisons. Each subject has a `.mixed-included-path-sizes.txt` file beside the receipt.

## Preserved earlier attempts and limits

The parent-reported full blob-size command exhausted disk while hydrating excluded media. The later full recursive-tree API attempt returned `Transport closed`. The local-only attempt then stopped at ten missing included blobs. Their original [API report](REPORT.md), [local report](LOCAL-REPORT.md) and receipts remain unchanged; this small metadata join is a distinct subsequent result.

No missing blob content, excluded media or large artifact was fetched. No source/config/workflow mutation, test, site build, deployment, browser or delivered-artifact measurement occurred. Markdown rendering, Jekyll transformations and output generation are not modeled. There is no measured-site `within`/`exceeds` verdict, PASS claim or payload-gate closure.
