# R0028 structured coverage evidence

The [report](REPORT.md) explains the implementation and limits. The full replay is
bound to local implementation `d247330f32e7f1914a1081e91ccd9c331c6f0e4c` (tree `8f1d3fbc9aee5ecf38bdb201908f4119022b99d8`) and reports
**PASS_WITH_DECLARED_FAILURES (10)**, exit 3. Publication uses the connected Git service;
[PUBLICATION.md](PUBLICATION.md) distinguishes server-assigned commit metadata from
the exact executed source.

## Readable summaries

| File | Contents |
|---|---|
| [replay-comparison.md](replay-comparison.md) / [JSON](replay-comparison.json) | All 91 PR184/head command verdicts, process exits, counts, ledger arrays and timings |
| [mutation-witnesses.md](mutation-witnesses.md) / [JSON](mutation-witnesses.json) | All 15 original product mutants, exact intended sites/member sets, donor attribution and five retained negative controls |
| [behavioral-seeds.md](behavioral-seeds.md) / [JSON](behavioral-seeds.json) | The 19 new behavioral mutation seeds and their discriminators |
| [census.json](census.json) | Whole-tree registration and setup census |
| [source-scope.json](source-scope.json) | Scoped differences and identical product/ledger hashes |
| [implementation-source-manifest.json](implementation-source-manifest.json) | Frozen changed-file SHA-256 and Git blob identities |
| [archive-manifest.json](archive-manifest.json) | Every raw archive member, length, SHA-256, original path and reconstruction mapping |

## Exact tested source

`frozen-implementation.bundle` contains the implementation commits and requires the
existing PR184 base `aae42329918c1e43caa9e509cd329cd123bb9793`. Importing its objects
does not require moving a branch:

```text
git bundle verify frozen-implementation.bundle
git fetch frozen-implementation.bundle HEAD
git cat-file -e d247330f32e7f1914a1081e91ccd9c331c6f0e4c^{commit}
```

An optional detached worktree at that commit can reproduce the execution without
altering another branch. The final publication's test/tool blobs match the bundle's
tested head. Documents and retained evidence were added after execution.

## Raw archive

[raw-evidence.tar.xz](raw-evidence.tar.xz) contains the retained receipts and source-bound control evidence. Extract it with `tar -xJf raw-evidence.tar.xz`. Its SHA-256 is `323d218306e722a508023c19c493fecc7f7dff8fbf55fce70247644d511abdcc`.
`SHA256SUMS.txt` hashes the archive, bundle and readable evidence files. The archive
contains 7906 regular members with 297043615 bytes before
compression; compressed size is 6078404 bytes. It is a retained
evidence archive, not a GitHub Pages or product build artifact.

The tar member order, permissions, ownership and timestamps are fixed. It contains
no symlinks. The builder read the archive back and verified each member's length
and SHA-256. `MANIFEST.json` inside it equals the external archive manifest; its
own recursive hash is intentionally excluded. `REFERENCE-MAP.json` maps receipt
paths to exact retained bytes, verified prefixes or pinned source snapshots.
Receipts themselves are unchanged: absolute historical paths are provenance,
not claims that those paths exist on the reader's machine.

Archive roots are `evidence/`, `source-snapshots/`, `reconstruction/` and `support/`.
The authoritative full runs are `evidence/baseline-full-aae/` and
`evidence/replay-004/`. Their canonical driver metadata and exact argv are also
included. `head-full/` and `head-full-final/` are explicitly interrupted development
attempts; their RUNNING receipts are not complete verdicts. `head-complete/` is
the first completed development replay, which reported FAIL and retains its
source/input diagnosis. It is separate from the later final replay.

Large temporary product specimens are represented by exact byte-replacement
recipes against the pinned `index.html`. After importing the bundle, verify one
without writing a product file:

```text
python -B evidence/reconstruct_product.py reconstruction/products/RESULT_SHA256.json --repo /path/to/repository
```

The verifier checks the base hash, replacement ordering/ranges, final length and
result hash. An optional fresh `--output` can retain the reconstructed specimen.
The two unresolved historical `wrapper-first` helper identities are recorded in
the manifest and report; no successor bytes are substituted for them.

## Reproduction

The registered full-population CLI is:

```text
python tools/cp9/run_native_regressions.py --output <fresh-directory>
```

The raw `evidence/port/replay-004-command.json` retains the exact explicit
91-name `--select` invocation used for this report. The unchanged native timeout
overrides and host-specific capability probe remain active. Adapt only local
checkout/output paths when replaying. The original driver and environment
fingerprints are retained, with no environment secret values serialized.

Focused committed controls, using UTF-8 consistently with their registered
command environments:

```text
python -X utf8 -B tests/test_r0028_mutation_sites.py -v
python -X utf8 -B tests/test_r0028_channel_scopes.py -v
python -X utf8 -B -m unittest discover -s tests -p test_r0028_scientific_binding.py -v
```

These focused counts overlap the full controller population. They do not replace
its ledger verdict, and passing them does not certify Windows, browser rendering,
hosted jobs or product acceptance.

## Publication checks and payload boundary

The separate [publication checks](publication-checks/results.json) report **PASS**, exit 0, for the 46 runner-contract tests and 71 documentation cases after adding the evidence package. They do not replace the 91-command replay.

The [Git-tree Pages projection](pages-projection-publication.json) is advisory: 340776847 regular-file bytes under the recorded exclusions. It is not a measurement of a built or deployed site. The retained evidence directory is excluded by the existing configuration; later additions remain entirely within that exclusion.
