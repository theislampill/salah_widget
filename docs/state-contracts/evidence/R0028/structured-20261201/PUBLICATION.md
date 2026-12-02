# Publication checks and evidence navigation

The implementation tested by the complete 91-command replay is
`0024b26ddc7b4ff25829575faf303b19bfe89865`. Compared with that frozen implementation,
the published tree adds or updates only contract/plan documentation and this evidence directory.
Test and qualification-tool bytes are identical to the frozen implementation.

The final documentation and registration check ran one selected invocation after the
report and archive were copied into the branch:

```text
python -B tools/cp9/run_native_regressions.py --output <fresh directory> --select native-runner-contract rlgwo-docs-contract
native-runner-contract: PASS, 46 tests
rlgwo-docs-contract: PASS, 71 cases
VERDICT PASS
sourceUnchanged: true
setupErrors: []
```

Its raw receipt, logs and typed runtime streams are in `publication-checks/`.
This is a two-command publication check, separate from the complete frozen-source replay.
The canonical 91-command result is **PASS_WITH_DECLARED_FAILURES (10)**, exit 3.

## Readable entry points

- [Implementation and evidence report](REPORT.md)
- [Archive verification and reproduction instructions](README.md)
- [All 91 baseline/head comparisons and timing](structured-head-comparison.md)
- [Portable b4/final-head comparison](portable-comparison.md)
- [Registration census](structured-census.json)
- [Behavioural mutation inventory](structured-mutation-inventory.json)
- [Exact intentional-specimen event accounting](structured-native-fixture-evidence.json)
- [Source/product/ledger scope](structured-source-scope.json)

`SHA256SUMS.txt` covers every published file below this directory except itself.
`archive-manifest.json` independently maps all 4,562 files in `raw-evidence.tar.gz` to
original paths, byte lengths and SHA-256 hashes. The archive was reopened and verified
against its member manifest, and the original evidence files were rehashed afterwards.
The raw archive SHA-256 is
`227c19dadbccf0e5be0d1fb996560f5240b47116fbb7cd635db786fbb406df68`.

Only the commissioned branch is published. The PR targets main as a draft and uses
`Refs #89`; no product acceptance or issue closure is asserted. Windows, actual browser
rendering and a completed hosted job require their own execution evidence.

## Publication transport and exact frozen commits

The ordinary Git transport had no configured CLI credentials. The authorized connected GitHub
service publishes an equivalent tree under a server-created commit identity, with b4 as its parent.
Before moving the commissioned branch, each uploaded blob and the complete tree are checked against
the local Git object identities. The final PR names its actual remote head; it does not describe the
local publication commit as a completed remote push.

The 91,351-byte `frozen-implementation.bundle` preserves the original local implementation history
from b4 through `0024b26d`. It was checked by `git bundle verify`; SHA-256:
`733cf3cc80e7e03e96dda26b7e816aac5a5d641428c6390de394358d3d8f6099`.
The top-level README shows its read-only-to-branches import before reproducing the frozen checkout.
Its inclusion changes only documentation/evidence bytes. The complete replay and final portable
receipts remain bound to their original implementation commit, whose test/tool blobs match the
published source. Historical archive bytes and their hashes are unchanged.
