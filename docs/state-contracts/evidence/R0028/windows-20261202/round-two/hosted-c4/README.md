# Full hosted qualification — c4a18fa5

Refs #89. This record preserves actual full-population executions, including the
expected-failing historical subject. It does not replace the earlier failed
attempts or promote acceptance, rendering, merge, deployment or closure status.

Tested implementation: **c4a18fa5ff7d431742c7a6c2c37119bc0c3070ed**, tree
**dc844961f68e668658b3782e824ec059a4b2f92d**. The draft remains stacked on exact
PR187 head `0014622399610dfcce78b617f3e46f41b5d5f4c5`.

## Actual results

| Profile and subject | Full observed result | Independent evidence |
| --- | --- | --- |
| Windows Server 2025, linked worktree, symlinks unavailable; exact f40 baseline | **FAIL / exit 1**, 91 normal executions, exactly the original five failed commands; 81 PASS and five other declared rows. Expected-negative comparison matches; the subject remains unqualified. | [Baseline readback](windows/windows-full-baseline-f40-control-c4-independent-readback.md), [full run 46721622211](https://github.com/theislampill/salah_widget/actions/runs/46721622211), job 142908277116. |
| Same Windows profile; c4 candidate | **PASS_WITH_DECLARED_FAILURES (13) / exit 3**, 91 normal executions, 85 PASS and six declared rows, no setup errors, unchanged source. | [Candidate 91-row readback](windows/windows-full-candidate-c4-independent-readback.md), same run, job 142908277470. |
| Linux; c4 candidate | **PASS_WITH_DECLARED_FAILURES (10) / exit 3**, 91 normal executions, 86 PASS and five declared rows, no setup errors, unchanged source. All four qualification jobs pass. | [Linux readback](linux/linux-independent-readback.md), [run 46721622198](https://github.com/theislampill/salah_widget/actions/runs/46721622198). |

The exact historical failure set is `r0009-date-mutations`,
`py-test_regression_ledger`, `vendor-scientific`, `py-test_r0028_outcome_model`,
and `py-test_r0028_scientific_binding`. No other command fails in that baseline.
The failed scientific baseline receives neither L13 nor L14 credit; its other
eleven exact declarations remain observed. This is consistent with the unchanged
thirteen active entries and atomic credit policy.

The candidate has 330/330 passing tests across the six controllers on both hosts.
R002A passes 75/75 on both. Native-request has 25/25 passes on Linux and 24 passes
plus the existing L12 symlink failure on Windows. The Windows scientific raw
producer remains FAIL with child exits `[0, 1, 0]`; its outer declared row contains
only L13 and L14. All these raw outcomes are retained.

## Filesystem and source-byte checks

Windows uses Python 3.11.9, Node 24.14.0, NumPy 2.3.5 and SciPy 1.17.1 on image
`win25-vs2026` / `20261123.321.1`. Actual Python and Node file/directory symlink
attempts are denied after privilege removal and Developer Mode disablement on
the disposable hosted VM; ordinary writes succeed. The subject runner independently
observes unavailable symlinks. Git resolves the common metadata directory while
the subject `.git` remains a linked-worktree file.

Before and after each full runner, all tracked regular source bytes match their
immutable Git blobs. Independent readbacks reconstruct the expected inventories
without executing subject code:

| Subject | Files | Bytes | Matching before/after/reconstructed SHA256 |
| --- | ---: | ---: | --- |
| f40 baseline | 18,297 | 2,279,170,702 | `9e3d1da9c1873d2ab9955748352c97b6a74c8dc4f7bc72011ddda98afabf5475` |
| c4 candidate | 18,373 | 2,305,942,217 | `77082e3ec768ab6b2ced9ffc1e4ab39f51ccc6ebb1f54e8d087b60d51eeb8cc0` |

Both control helpers match their Git blobs; their inventory SHA256 is
`5a08d4ae3154b42b210eea90c6a29d72ebdebe5c886ad386002ed30495029f25`.
Control and subject global/effective Git policy is `core.autocrlf=false`,
`core.eol=lf`. The candidate scans take 11.375 and 11.531 seconds; its runner
completes in 1,475.407 seconds. These source observations are independent of
Git status normalization.

The candidate records **94 verified launches / 1,040 path observations** on
Windows, and **94 / 946** on Linux. Every required temporary root/workspace,
runtime directory/helper and scientific results directory exists with the bound
identity immediately before launch. Cleaned temporary files are not required to
still exist during this later readback. Human-log hashes and the scientific
journal, invocation and child-log bindings match the retained bytes.

## Retained raw evidence

The `windows/` archives contain every original artifact member under `artifact/`
and supporting complete job logs, independent readbacks and verification scripts
under `supporting/`. Their `*-members.json` files give all member sizes and
SHA256 values; `*-provenance.json` binds the source, profile, job and original ZIP.
Every compressed archive was reopened and every member compared byte-for-byte
with its original before publication. Recompression preserves member bytes,
not the original ZIP container bytes; original ZIP digests are retained below.

| Original artifact | GitHub ID | ZIP bytes | ZIP SHA256 |
| --- | ---: | ---: | --- |
| Windows baseline | 15531087148 | 26,288,437 | `e74d83c064a239d08b3ff55817fdd94769ae6c22e7bdabc879e813338a85be5a` |
| Windows candidate | 15529744711 | 42,138,488 | `b45980aa2a9cb8eb9acb0654dad74efe4b24d7ff22505ef34fae1cee8bc80c4e` |
| Linux suites | 15529081936 | 3,277,587 | `d6b217e40de488bff5c15e03286725850da67175dfaa445014faa7ed149aec68` |

`linux/` retains all four original ZIPs, GitHub metadata, per-member indexes,
independent readback and hash-comparison rows. `qualification-summary.json`
contains the actual Windows comparison objects and Linux aggregate identity.

## Publication and remaining boundary

[implementation-blobs.json](implementation-blobs.json) identifies all 626 tested
tool, test and workflow files. [publication-equality.json](publication-equality.json)
records their equality in this documentation/evidence publication. No newly
published document bytes are claimed to have been in the earlier c4 execution.
The publication head is checked by the existing workflows; its latest check
links remain on PR188 without creating an endless self-referential receipt commit.

The owner Windows 11 rerun remains separate and must show the unchanged
**PASS_WITH_DECLARED_FAILURES (13), exit 3, all 91 commands** contract in
[R0028-windows-expected.md](../../../../../R0028-windows-expected.md).
The hosted result is Windows Server source-contract qualification, not an
observation from the owner's machine.
