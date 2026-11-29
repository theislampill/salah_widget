# Registered Moon sparse-fixture failure

State: CONTAINED; exact environment countermeasure authorized by root and not yet applied when this record was written.

## Actual abnormality and retained terminal evidence

The first nine-command registered invocation terminated with literal verdict **FAIL**, wrapper and runner exit 1, `setupErrors: []`, `sourceUnchanged: true`. The exact `moon-tests-cjs` child used the registry's 19-file argv and unchanged 600-second bound. It exited 1 after 338.562 seconds with actual TAP **343 tests, 342 pass, 1 fail, 0 cancelled, 0 skipped, 0 TODO**. The other eight commands terminated PASS. The outer invocation completed in 352.042 seconds; no timeout or cleanup signal occurred and its process group was reaped.

Preserved immutable evidence: `registered/results.json`, all `registered/*.log`, `registered-controls.start.json`, `registered-controls.json`, and both wrapper stdout/stderr logs. No result is relabelled PASS. No source, test, registry, ledger or pin changed during that invocation.

## Failure site, causal trace and denominator

`moon/tests/quality.test.cjs` synchronously opens its retained fixture before declaring any tests. Its unchanged line 6 read failed with ENOENT at:

`docs/real-sky/evidence/r0021-terminal-20261018/r114/RESULT.json`

The assigned sparse checkout deliberately excluded large retained evidence. The instrument-shaped file and declared command inputs exist, so the unmodified census/setup report remains empty; this does not establish existence of every transitive data fixture. The failure is an environment-receiving omission. No product-quality assertion in this file was reached.

The complete instrument was read. It declares three tests but failed during import, so Node reports one file-level `moon/tests/quality.test.cjs` failure in place of those three cases. That net loss of two cases explains the actual 343 against the prospective 345. The denominator 345 remains unproved until a complete rerun.

The instrument consumes only RESULT.json and the first two `reference.qualityImages` compressed arrays. It reads the coverage hash from RESULT.json but does not read a separate coverage file. Exact dependencies, byte counts, SHA-256, Git blobs and source identity are in `quality-fixture-diagnosis.json`:

| Required file under r114 | Bytes | SHA-256 | Git blob |
| --- | ---: | --- | --- |
| RESULT.json | 12,919 | `77f2110c1d267ce35d94560f21b48cc20e1859a9c242b0c4a0ba3847140b23d9` | `82b0df300f866c382b7afdfec8ce637a05ce42ff` |
| reference16384-projection0.bin.gz | 843,121 | `cff45472534ba63d6f8b646e98336ab2f33fccb4ef4e3554d958ec0a8d5fb84b` | `3041be461a1816ce57c4e6ba37ccd0f721549181` |
| reference16384-projection1.bin.gz | 843,549 | `f0a800de9e3c5ce9a22706f60b8ab6bce7e392a0e2cb23133a099446e2f7c1bd` | `021b05d06f35018024e5691eb39fdeec000dafe0` |

All three were absent from the owned tree. Their exact Git blobs are identical at admission base `448d2525bd76235dcb3219ce57a91aaa39ef849e`, later root canonical commit `9ff1d891a7858e4a2b926625b7c84eb9af982ad3`, and actual bytes in root's current checkout. These are existing tracked historical fixture files, not a new source delta or newly authored oracle.

## Authorized minimal countermeasure

Root recorded A12 and authorized materializing **only these three exact tracked files** from the already local 448 Git objects. Validate all identities before writes; use regular byte copies with no Git index/ref or sparse-configuration changes. Preserve the original failed batch and eight passing command receipts. Never substitute a fixture, rewrite its expected digest, alter a quality threshold, add an expected failure or change the owner/test/registry.

After materialization, rerun only the full affected registered `moon-tests-cjs` command through the unchanged canonical runner under its existing 600-second bound, into fresh `registered-moon-02/` evidence. Its outer process-group bound is 660 seconds. Do not rerun the other eight passing commands or a direct optional subset. A sibling wrapper will resolve the result-directory argument instead of printing the prior batch's verdict; the original wrapper remains unchanged.

## Remaining gate and stop rule

The first literal FAIL remains part of receiving. Any new assertion failure, setup failure, timeout or source drift must be preserved and returned to root before source/test repair. A passing affected rerun, if observed, supplies only the previously missing local Moon evidence. Independent composed receiving, exact publication, full hosted qualification, A2 integration and native/owner acceptance remain separate.

## Terminal resolution

Exact materialization completed with all three expected tracked identities and no Git source delta or ref change. The hydration instrument itself measured equal index bytes before/after; the later raw-index transition is separately retained in ANDON-03 with UNKNOWN exact cause and unchanged staged content. The single affected registered rerun completed with literal PASS, exit 0, actual {'tests': 345, 'pass': 345, 'fail': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0}, setupErrors [], sourceUnchanged true; all three previously undeclared quality cases have actual passing TAP records. The first nine-command FAIL and 343/342/1 terminal remain immutable. No other command was rerun and no product/test/registry/ledger/pin was changed. This closes only the bounded environment-receiving omission.
