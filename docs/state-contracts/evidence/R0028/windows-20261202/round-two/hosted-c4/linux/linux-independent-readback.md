# Independent Linux readback — c4a18fa5

**Result: MATCHED; no readback issues.**

This note derives from the four fresh GitHub Actions artifacts for run [46721622198](https://github.com/theislampill/salah_widget/actions/runs/46721622198). No tests or subject commands were rerun during readback. It is Linux evidence, not Windows, deployment, or audit-closure evidence.

- Commit: `c4a18fa5ff7d431742c7a6c2c37119bc0c3070ed`
- Tree: `dc844961f68e668658b3782e824ec059a4b2f92d`
- Host: `Linux-7.0.0-1018-aws-x86_64-with-glibc2.39`; Python `3.11.18`; Node `v24.14.0`.

## Full registered population

The actual runner verdict is **`PASS_WITH_DECLARED_FAILURES (10)`**, process exit **3**. All **91** planned commands completed: **86 PASS** and **5 PASS_WITH_DECLARED_FAILURES**. `setupErrors` is empty, source identity has no working overlay, and `sourceUnchanged` is true. Runtime duration: 1105.221 seconds.

Runner receipt SHA-256: `9bdc1fb28ed97b14b0c241f65ab1939dabb780c5bcc23d81835cdf730efa74ee`.

The unchanged ledger is Git blob `914d03fd9f32edec4184e8e2a1fdd2ea3721279f`, SHA-256 `6e952b6b73be6589a8e8433b82420a67666ec11abd4dd159292894a68b34d968`. There are 13 active entries, with 10 applicable on this Linux host. `symlink-unavailable` is false; R28-L12/L14/L17 remain inert, with no ledger change.

| Declared row | Actual exit | Matched entries |
|---|---:|---|
| `native-test-glob` | 0 | R28-L01, R28-L02, R28-L03, R28-L04 |
| `r0022-lunar-consumers` | 0 | R28-L08, R28-L09 |
| `r001d-mutations` | 1 | R28-L10 |
| `r0022-lunar-consumers-direct` | 1 | R28-L15, R28-L16 |
| `vendor-scientific` | 1 | R28-L13 |

All 91 row outcomes, counts, and individual ledger results are retained in `linux-independent-readback.json`; the original full result remains in `suites.zip`.

## Controller and updated-suite counts

| Suite | Started | Passed | Failed / unexecuted / incomplete |
|---|---:|---:|---|
| `native-runner-contract` | 61 | 61 | 0 / 0 / 0 |
| `py-test_regression_ledger` | 52 | 52 | 0 / 0 / 0 |
| `py-test_r0028_outcome_model` | 128 | 128 | 0 / 0 / 0 |
| `py-test_r0028_unittest_outcomes` | 42 | 42 | 0 / 0 / 0 |
| `py-test_r0028_scientific_binding` | 44 | 44 | 0 / 0 / 0 |
| `py-test_r0028_source_binding` | 3 | 3 | 0 / 0 / 0 |
| `py-test_r002a_qualification` | 75 | 75 | 0 / 0 / 0 |
| `py-test_r0007_native_request` | 25 | 25 | 0 / 0 / 0 |

The six R0028 controller suites total **330/330 passing root tests**. The updated R002A suite has **75/75**, and native-request has **25/25**. All **430** root testcase start → success → stop lifecycles were independently matched to their retained, hash-verified JSONL event files. The new native-request newline regression includes successful `pair` and `recipe` subtest callbacks.

## Launch and scientific evidence

All **94** launch-preparation records—91 outer commands and 3 scientific children—report verified preparation and an actual child attempt, with no preparation errors. Their **946** path observations contain the required roles, `existsAtLaunch: true`, matching prepared/observed identities, and matching recorded file digests. This is evidence of the prelaunch state; cleaned temporary paths need not exist now.

Scientific children retain the actual ordered exit vector **[0, 1, 0]** for viewer-build, scientific-js, and scientific-python. The scientific producer remains **FAIL**, with complete evidence and unchanged oracle bytes. Its one JS assertion failure is the exact existing **R28-L13** declaration; the builder and Python child succeeded. Journal invocation and SHA-256 match the outer binding, and all three runtime captures are complete with matching root exits.

Scientific journal SHA-256: `baf81991d8bdbbda7979733a619ac617dc20b91b6cd5a13c071494a77eb69640`.

All **506** setup-input hash comparisons (**274** unique paths) match the exact c4 Git blob bytes. All **810** retained log/runtime/helper digest references (**715** unique files) match. Detailed comparison rows are in `setup-input-checks.json` and `retained-hash-checks.json`.

## Other gate receipts

- **Parity: PASS.** Both real builds exited 0, wrote 0 files, kept 117 unchanged, and removed 0. Inventory/index hashes match the c4 Git bytes; status and diff are clean.
- **V1: PASS.** The retained negative-control command rejects disposable payload tampering; the Pages inclusion preflight passes. The receipt explicitly does not claim deployment verification.
- **Pins: PASS.** All three documentation-receipt hashes and both installer Git blobs match. No divergence or errors are declared.

## Raw artifact identities

Each ZIP size and SHA-256 was checked against fresh GitHub artifact metadata before extraction. Extraction rejected absolute/traversing paths, duplicate names, symlink entries, and paths outside the destination. Each retained member has a SHA-256 entry in its corresponding `*-artifact.json` index.

| Artifact | GitHub ID | ZIP bytes | SHA-256 |
|---|---:|---:|---|
| `gate-v1-c4a18fa5ff7d431742c7a6c2c37119bc0c3070ed-1` | 15525799170 | 1112 | `e146c106f7238cb1141889404662d125265ffcd82e00e0f710e48c976c60617a` |
| `gate-pins-c4a18fa5ff7d431742c7a6c2c37119bc0c3070ed-1` | 15525424465 | 1139 | `df3eba6e1113f40691cc27f2e886b0cd261928672c4855ed0267bcc80c5e81a4` |
| `gate-parity-c4a18fa5ff7d431742c7a6c2c37119bc0c3070ed-1` | 15524994797 | 1780 | `b284f0c66872afcb595a894b0ebb6708dd2da8c19c244f65b1850cd88dcaa810` |
| `gate-suites-c4a18fa5ff7d431742c7a6c2c37119bc0c3070ed-1` | 15529081936 | 3277587 | `d6b217e40de488bff5c15e03286725850da67175dfaa445014faa7ed149aec68` |

The raw archives, metadata, member indexes, original receipts, and independent readback script are retained together in this directory. No repository source edits, commits, pushes, or publication were performed by this readback.
