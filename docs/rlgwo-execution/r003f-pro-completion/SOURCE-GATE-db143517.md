# R003F hosted qualification receiving

Report state: FINAL

**Receiving verdict: PASS at the exact-source evidence-receiving scope.** The actual regression verdict is **PASS_WITH_DECLARED_FAILURES (10)**, never plain PASS. All 87 registered command groups reached terminal state: **82 PASS, five PASS_WITH_DECLARED_FAILURES, zero FAIL and zero INCOMPLETE**. This report grants no integration, native acquisition, physical, owner-acceptance, deployment, issue-closure or other lifecycle authority.

## Reviewer identity and separation

Reviewer: `/root/hosted_receiving`, a read-only ChatGPT subagent. Host-provided model identity: GPT-6 Astra Pro; this is a self-report, not an independent model-runtime attestation. I did not author or change db143517, its two-literal repair, its tests or its workflow. I received the parent’s bounded task and prior-result claims, then independently read exact-commit source and GitHub APIs, downloaded existing artifacts, recomputed artifact/source digests, and classified their actual contents. This is a separate receiving analysis, not a blind or human review. No Actions run, builder, test suite, browser, private computer, Fable, Opus, or external coding quota was invoked. No repository or GitHub mutation was performed.

AGENTS.md was the first repository source read and was read at the exact head. Repository, issue and PR content was treated as evidence within the assigned scope. No overriding prompt-injection instruction was followed. Raw archives and logs were retained separately in the local intake area; this report contains only sanitized findings and evidence identities.

## Exact binding

| Field | Received value |
|---|---|
| Run | [46220102412](https://github.com/theislampill/salah_widget/actions/runs/46220102412), Qualification gate, number 116, attempt 1 |
| Trigger | push; pro/completion-r003f |
| Head | [db143517662128c0d95502e6d85bff1325df91e2](https://github.com/theislampill/salah_widget/commit/db143517662128c0d95502e6d85bff1325df91e2) |
| Tree | `5ab1578ae5d65f0c09b273e2120ff03927454fa3` |
| Sole parent | `41d8a5f434c5fc4227beb231296c381cd9fe6387` |
| Started / last updated | 2026-11-29T03:22:59Z / 2026-11-29T03:42:19Z |
| GitHub status / conclusion | completed / success; check color was not used as the regression verdict |
| Workflow | [.github/workflows/qualification.yml](https://github.com/theislampill/salah_widget/blob/db143517662128c0d95502e6d85bff1325df91e2/.github/workflows/qualification.yml) |
| Exact governing source | [AGENTS.md](https://github.com/theislampill/salah_widget/blob/db143517662128c0d95502e6d85bff1325df91e2/AGENTS.md) |

The run API, attempt-1 jobs API, all four artifact metadata records, all four gate receipts, and runner results agree on the exact head. Gate and runner receipts agree on the tree. The Git commit API independently returns the same tree and sole parent. The attempt-specific jobs response contains all four jobs (`total_count=4`); there is no pagination ambiguity.

## Job verdicts and evidence

| Job | Actual receipt verdict | Material evidence |
|---|---|---|
| [J1 parity](https://github.com/theislampill/salah_widget/actions/runs/46220102412/job/141212642081) | `PASS` | Both builds exit 0. Each reports written=0, unchanged=117, removed=0. First/second build wrote-nothing flags true; statusPorcelain=[]; diffExitCode=0. |
| [J2+J3 suites](https://github.com/theislampill/salah_widget/actions/runs/46220102412/job/141212641832) | `PASS_WITH_DECLARED_FAILURES (10)` | 87 terminal groups; runner exit 3 (the declared-result code); elapsed 1038.727 s. J2: 55 groups, `PASS_WITH_DECLARED_FAILURES (9)`; J3: 32 groups, `PASS_WITH_DECLARED_FAILURES (1)`. |
| [J4 V1](https://github.com/theislampill/salah_widget/actions/runs/46220102412/job/141212641970) | `PASS` | Frozen payload and anchored manifest verify. Disposable tamper rejected. Pages inclusion preflight passes; deployment was not checked. |
| [J5 pins](https://github.com/theislampill/salah_widget/actions/runs/46220102412/job/141212642006) | `PASS` | Three docs-receipt hashes equal. Both README installer pins equal current blobs; no declared divergence or errors. |

J1 index SHA-256 is `338c0c8834c7c329a0353fcdaa216409fca3bf8ab3a980e0ab61e9ce0da97b14` on both builds. Inventory SHA-256 is `54069fa3d9be40b001125c5a66eef7723cf0651588f3c5f929b814300f7e6768` on both builds.

## Archive custody and receipt digests

All four downloaded archives match the API byte count and advertised SHA-256. Every archive passes ZIP CRC checking, and every member path was checked for an absolute path or traversal before extraction.

| Artifact | ID | Bytes | Members | SHA-256 |
|---|---:|---:|---:|---|
| [pins](https://api.github.com/repos/theislampill/salah_widget/actions/artifacts/15293725383) | 15293725383 | 1,123 | 2 | `100f532f20e4e99603b33ef8202392784ebf449dacd0bb1888eb6838b6d1f980` |
| [suites](https://api.github.com/repos/theislampill/salah_widget/actions/artifacts/15293534241) | 15293534241 | 263,827 | 95 | `ddd65a43aa8a81ac6ce691204210af42b5404ba1d51e77874373edb42d0493d0` |
| [v1](https://api.github.com/repos/theislampill/salah_widget/actions/artifacts/15293248887) | 15293248887 | 1,091 | 2 | `ae2904f5fdf39d41e63d1aa3f77fe032adc236937eef17cf05737447c5ece7c9` |
| [parity](https://api.github.com/repos/theislampill/salah_widget/actions/artifacts/15292909042) | 15292909042 | 1,757 | 4 | `da800e48f0a9a5904a4e931a763600e4edf89852875f322ad9d1e3768a08bfc2` |

The runner `results.json` SHA-256 is `d837e83acdb91337c0400c0e8a4c60f660962bd23c0c7942193d0f1b1406786b`. All 87 command log paths in that result are present. The artifacts are retained by GitHub for 14 days; metadata reports expiration on 2026-12-13, so these remote artifact links are time-limited evidence availability.

| Receipt | SHA-256 |
|---|---|
| parity/parity.json | `9464906b2ae3f124364ce9893b0ab07fbc4951005c5c807583d70f3129fb97d2` |
| suites/suites.json | `0c4f3691a128317394117ebfa87cfd346f8e9aea403fbd0d4a139503fba7941e` |
| v1/v1.json | `3d3e502f315c50302f0d4c0c9ee02f3664354a0d992765ed586cf36544182427` |
| pins/pins.json | `b44f0deb22076d4f11e50eac24e9633bb152cd8f7b1c7317d5fc8a3c0f1fda97` |

## Source immutability and registration

Runner source is available as `git-tree-with-working-overlay` with `workingChanges=[]`. `sourceUnchanged=true` compares the source identity before and after the invocation; it is not a claim that disposable mutant workspaces were never written. There are no top-level setup errors, all eight accepted-history object checks report available, every planned group ran, and no group contains unexpected-failure, unexpected-nonexecution, unexpected-pass, unadjudicated or residual nonexecuted ledger rows.

The exact source API contents were independently hashed, and their Git blob IDs recomputed. All agree with the API. The three identities below also equal the hashes embedded in the actual runner receipt:

| Source | SHA-256 |
|---|---|
| [tests/expected-failures.json](https://github.com/theislampill/salah_widget/blob/db143517662128c0d95502e6d85bff1325df91e2/tests/expected-failures.json) | `6e952b6b73be6589a8e8433b82420a67666ec11abd4dd159292894a68b34d968` |
| [tests/regression-population.json](https://github.com/theislampill/salah_widget/blob/db143517662128c0d95502e6d85bff1325df91e2/tests/regression-population.json) | `bc306d22583977634ebc378d8d514402c4769abe9176cb3d59ee84d9b2a9e0f0` |
| [tools/cp9/run_native_regressions.py](https://github.com/theislampill/salah_widget/blob/db143517662128c0d95502e6d85bff1325df91e2/tools/cp9/run_native_regressions.py) | `f9d1e2763716b380ba7498c549bcb3a7a853f58fc225ec124f41c98575ecebdc` |

## Exact declarations

There are 13 active ledger entries, of which ten apply on this Linux host; R28-R10 is retired. Six applicable cases are declared not executed, and four are expected failures. These remain limitations, not successful case execution.

| Group | Actual counts | Applicable entries | Classification |
|---|---|---|
| native-test-glob | 1,613 pass, four TODO, 1,617 total; exit 0 | R28-L01, L02, L03, L04 | Four declared not executed |
| r0022-lunar-consumers | 24 pass lines; exit 0 | R28-L08, L09 | Two declared not executed |
| r001d-mutations | Six pass, one fail; exit 1 | R28-L10 | Expected failure: omit held-position appearance refresh |
| r0022-lunar-consumers-direct | 24 pass lines, two fail lines; exit 1 | R28-L15, L16 | Expected failures in held-projection glint/appearance refresh |
| vendor-scientific | 422 pass, one fail; exit 1 | R28-L13 | Expected failure: diffuse-off bit identity to 12 captured CP6 cases |

`symlink-unavailable=false`. R28-L12, R28-L14 and R28-L17 each explicitly report “case passed (entry inert on this host)” and are excluded from the declared count. The exact applicable declaration set is R28-L01/L02/L03/L04/L08/L09/L10/L13/L15/L16.

## Comparison with the retained 41d8 failure

The existing [41d8 run 46216354993](https://github.com/theislampill/salah_widget/actions/runs/46216354993) suites archive was read, not rerun. Its 278,520 bytes, 95 members, CRC, advertised SHA-256 `9ccf74a63e940991846a50619ee13d80bbe5deded941587c4f711c005ca10eab`, and results SHA-256 `3e855f019874c1337b755d7687312cc44eec761abd2054f24bd64381f32aade7` match the recorded prior evidence. It remains **FAIL: 58 PASS / 14 FAIL / 14 INCOMPLETE / one PASS_WITH_DECLARED_FAILURES**, source unchanged, no top-level setup errors.

Both actual results have the same 87 command names in the same order and identical population, ledger and runner hashes. Exactly 28 group statuses change: 13 FAIL→PASS; 11 INCOMPLETE→PASS; one FAIL→PASS_WITH_DECLARED_FAILURES; three INCOMPLETE→PASS_WITH_DECLARED_FAILURES. The prior 58 PASS groups retain PASS and the scientific declared group retains its declared status. No old result is rescored.

| Group | 41d8 original | db143517 actual |
|---|---|---|
| native-test-glob | `FAIL` | `PASS_WITH_DECLARED_FAILURES` |
| r0001-date-sinks | `INCOMPLETE` | `PASS` |
| r0009-date-selection | `INCOMPLETE` | `PASS` |
| r000f-intent | `FAIL` | `PASS` |
| r000f-reset | `FAIL` | `PASS` |
| r0010-preferences | `FAIL` | `PASS` |
| r0011-storage | `FAIL` | `PASS` |
| r0017-transport | `FAIL` | `PASS` |
| r0017-weather | `INCOMPLETE` | `PASS` |
| r0018-appearance | `INCOMPLETE` | `PASS` |
| r0019-date-disclosure | `INCOMPLETE` | `PASS` |
| r001d-lifecycle | `FAIL` | `PASS` |
| r001f-deadline | `FAIL` | `PASS` |
| r0021-reveal | `INCOMPLETE` | `PASS` |
| r0022-baseline-balance | `FAIL` | `PASS` |
| r0022-lunar-consumers | `INCOMPLETE` | `PASS_WITH_DECLARED_FAILURES` |
| r0023-metadata | `FAIL` | `PASS` |
| r0025-continuity | `INCOMPLETE` | `PASS` |
| r0025-lifecycle | `INCOMPLETE` | `PASS` |
| r0009-date-mutations | `FAIL` | `PASS` |
| r0036-mutations | `FAIL` | `PASS` |
| r0018-appearance-mutations | `INCOMPLETE` | `PASS` |
| r001d-diagnostics | `INCOMPLETE` | `PASS` |
| r001d-mutations | `INCOMPLETE` | `PASS_WITH_DECLARED_FAILURES` |
| r0022-native-navigation | `INCOMPLETE` | `PASS` |
| r0025-mutations | `FAIL` | `PASS` |
| rlgwo-docs-contract | `FAIL` | `PASS` |
| r0022-lunar-consumers-direct | `INCOMPLETE` | `PASS_WITH_DECLARED_FAILURES` |

The Git commit API reports exactly five changed paths relative to sole parent 41d8: three progress documents and `tests/native-script-contract.js` plus `tests/rlgwo-docs-contract.cjs`. The inspected executable diff consists of exactly two SHA-256 literal replacements plus genealogy comments preserving the old hashes. No product, generated, workflow, population, ledger or runner file is changed by this commit. The current hosted transport group passes 32/32 and docs group 71/71; Moon tests pass 260/260; raw hidden consumer passes 90/90, exit 0, in 22.514379823 s against its 180 s bound. These remain source/instrument scopes.

This report does not independently reproduce the private two-literal repair’s negative probes or authorize rebinding combined-tree pins. The committed [source-pin note](https://github.com/theislampill/salah_widget/blob/db143517662128c0d95502e6d85bff1325df91e2/docs/rlgwo-execution/r003f-pro-completion/SOURCE-PIN-REBIND.md) records that narrower historical review. The new complete hosted result is separate evidence for the exact new tree.

## R0036 healthy controls and mutation receiving

The new `r0036-mutations` command reports PASS, exit 0, 28/28 rows, in 34.251361748 s against 600 s. All four unmodified controls have PASS/exit 0/no failed cases: diagnostic purity, outcome records, acquisition flags, and Moon observe. All 24 mutant rows have KILLED, exit 1 and a failed case containing their named discriminator; zero survived and zero setup failures. These fresh kills are usable as source mutation evidence at db143517.

The original 41d8 R0036 receipt still has two INCOMPLETE unmodified controls (diagnostic purity and acquisition flags), setup=2, and 24 printed KILLED labels. The 15 associated unhealthy-control kills remain unusable at that old identity. Fresh healthy controls do not repair or rescore them.

## Limits and unresolved obligations

- Overall hosted source regression is `PASS_WITH_DECLARED_FAILURES (10)` and must remain quoted that way. Excluded instruments and declared nonexecuted cases are not passes.
- This source-run receipt does not execute or accept the required three-engine native populations, acquisition/process/network behavior, live provider behavior, native pixels, UI geometry, full motion, physical photometry, cadence/performance, hidden/protected/exterior criteria, physical display, F-REV human judgment, or owner choices.
- Historical hidden-sky `+2.8540091560 L*` versus unchanged ±1 remains FAIL. Prior protected-tone/F-OUT, original document-loading/Firefox, old Windows overlay and other native negatives are not erased. The original reference/offset PNG dependency and G-F0/G-F1/G-F2 remain outside this receiving.
- The R0035 combined integration tree needs its own union, regeneration, explicit source-pin review and exact-tree qualification. This branch result does not qualify that tree or establish served/public byte identity. J4 is inclusion preflight only, and the workflow is advisory.
- No mutation, commit, push, PR update, issue comment, Actions rerun, merge, deployment or closure was performed by this reviewer. No readiness or closure authority is claimed.

## Stable evidence endpoints

- Run API: https://api.github.com/repos/theislampill/salah_widget/actions/runs/46220102412
- Attempt-1 jobs API: https://api.github.com/repos/theislampill/salah_widget/actions/runs/46220102412/attempts/1/jobs?per_page=100
- Artifact metadata: https://api.github.com/repos/theislampill/salah_widget/actions/runs/46220102412/artifacts
- Exact commit object: https://api.github.com/repos/theislampill/salah_widget/git/commits/db143517662128c0d95502e6d85bff1325df91e2
- Exact changed-file response: https://api.github.com/repos/theislampill/salah_widget/commits/db143517662128c0d95502e6d85bff1325df91e2

## Complete terminal group census

Counts below are the instrument’s descriptive counts. They are not summed as independent tests because commands and protocols can overlap.

| # | Command group | Verdict | Exit | Counts |
|---:|---|---|---:|---|
| 1 | native-runner-contract | `PASS` | 0 | tests=46 |
| 2 | native-test-glob | `PASS_WITH_DECLARED_FAILURES` | 0 | tests=1617, pass=1613, fail=0, cancelled=0, skipped=0, todo=4 |
| 3 | r0001-date-sinks | `PASS` | 0 | passCases=13, failCases=0 |
| 4 | r0007-countdown | `PASS` | 0 | tests=23, pass=23, fail=0, cancelled=0, skipped=0, todo=0 |
| 5 | r0008-timezone | `PASS` | 0 | tests=37, pass=37, fail=0, cancelled=0, skipped=0, todo=0 |
| 6 | r0009-date-selection | `PASS` | 0 | passCases=22, failCases=0 |
| 7 | r000f-intent | `PASS` | 0 | passLines=21, failLines=0 |
| 8 | r000f-reset | `PASS` | 0 | passLines=9, failLines=0 |
| 9 | r0010-preferences | `PASS` | 0 | passLines=9, failLines=0 |
| 10 | r0011-storage | `PASS` | 0 | passLines=18, failLines=0 |
| 11 | r0012-clipboard | `PASS` | 0 | passLines=11, failLines=0 |
| 12 | r0012-effects | `PASS` | 0 | passLines=3, failLines=0 |
| 13 | r0017-cloud-visibility | `PASS` | 0 | passCases=39, failCases=0 |
| 14 | r0017-contract | `PASS` | 0 | passCases=35, failCases=0 |
| 15 | r0017-transport | `PASS` | 0 | passCases=32, failCases=0 |
| 16 | r0017-weather | `PASS` | 0 | passCases=6, failCases=0 |
| 17 | r0018-appearance | `PASS` | 0 | passCases=17, failCases=0 |
| 18 | r0018-timetable-contrast | `PASS` | 0 | passCases=11, failCases=0 |
| 19 | r0019-date-disclosure | `PASS` | 0 | passCases=16, failCases=0 |
| 20 | r001a-radio | `PASS` | 0 | passLines=8, failLines=0 |
| 21 | r001d-lifecycle | `PASS` | 0 | passLines=11, failLines=0 |
| 22 | r001f-deadline | `PASS` | 0 | passLines=13, failLines=0 |
| 23 | r0020-clock | `PASS` | 0 | tests=44, pass=44, fail=0, cancelled=0, skipped=0, todo=0 |
| 24 | r0021-reveal | `PASS` | 0 | passLines=18, failLines=0 |
| 25 | r0022-baseline-balance | `PASS` | 0 | passCases=37, failCases=0, notExecutedCases=0 |
| 26 | r0022-lunar-consumers | `PASS_WITH_DECLARED_FAILURES` | 0 | passLines=24, failLines=0 |
| 27 | r0023-metadata | `PASS` | 0 | passLines=31, failLines=0 |
| 28 | r0025-continuity | `PASS` | 0 | passLines=9, failLines=0 |
| 29 | r0025-lifecycle | `PASS` | 0 | passLines=16, failLines=0 |
| 30 | native-test-glob-mjs | `PASS` | 0 | tests=19, pass=19, fail=0, cancelled=0, skipped=0, todo=0 |
| 31 | r0009-date-mutations | `PASS` | 0 | passCases=10, failCases=0 |
| 32 | r000f-mutations | `PASS` | 0 | passCases=7, failCases=0, notExecutedCases=0 |
| 33 | r000f-reset-mutations | `PASS` | 0 | passCases=3, failCases=0, notExecutedCases=0 |
| 34 | r0010-mutations | `PASS` | 0 | passCases=2, failCases=0, notExecutedCases=0 |
| 35 | r0036-mutations | `PASS` | 0 | passCases=28, failCases=0 |
| 36 | r0011-mutations | `PASS` | 0 | passCases=7, failCases=0, notExecutedCases=0 |
| 37 | r0012-effects-mutations | `PASS` | 0 | passCases=1, failCases=0, notExecutedCases=0 |
| 38 | r0012-mutations | `PASS` | 0 | passCases=3, failCases=0, notExecutedCases=0 |
| 39 | r0018-appearance-mutations | `PASS` | 0 | passCases=6, failCases=0 |
| 40 | r001a-mutations | `PASS` | 0 | passCases=2, failCases=0, notExecutedCases=0 |
| 41 | r001d-diagnostics | `PASS` | 0 | passLines=21, failLines=0 |
| 42 | r001d-mutations | `PASS_WITH_DECLARED_FAILURES` | 1 | passCases=6, failCases=1, notExecutedCases=0 |
| 43 | r001f-mutations | `PASS` | 0 | passCases=2, failCases=0, notExecutedCases=0 |
| 44 | r0022-native-navigation | `PASS` | 0 | passLines=2, failLines=0 |
| 45 | r0023-mutations | `PASS` | 0 | passCases=5, failCases=0, notExecutedCases=0 |
| 46 | r0025-mutations | `PASS` | 0 | passCases=12, failCases=0, notExecutedCases=0 |
| 47 | rlgwo-docs-contract | `PASS` | 0 | passCases=71, failCases=0, notExecutedCases=0 |
| 48 | v1_storage | `PASS` | 0 | passCases=10, failCases=0, notExecutedCases=0 |
| 49 | r0022-lunar-consumers-direct | `PASS_WITH_DECLARED_FAILURES` | 1 | passLines=24, failLines=2 |
| 50 | tools-qa-r0021-native-sanitize | `PASS` | 0 | passCases=1, failCases=0, notExecutedCases=0 |
| 51 | real-sky-moon-projection-cache | `PASS` | 0 | tests=1, pass=1, fail=0, cancelled=0, skipped=0, todo=0 |
| 52 | real-sky-native-lunar-boundaries | `PASS` | 0 | tests=1, pass=1, fail=0, cancelled=0, skipped=0, todo=0 |
| 53 | real-sky-mjs | `PASS` | 0 | tests=380, pass=380, fail=0, cancelled=0, skipped=0, todo=0 |
| 54 | real-sky-cjs | `PASS` | 0 | tests=18, pass=18, fail=0, cancelled=0, skipped=0, todo=0 |
| 55 | real-sky-native-head-handoff | `PASS` | 0 | passCases=6, failCases=0, notExecutedCases=0 |
| 56 | moon-tests-cjs | `PASS` | 0 | tests=260, pass=260, fail=0, cancelled=0, skipped=0, todo=0 |
| 57 | py-real-sky-chromium_startup_defaults_test | `PASS` | 0 | passCases=2, failCases=0, notExecutedCases=0 |
| 58 | py-real-sky-cp9_browser_runtime_test | `PASS` | 0 | passCases=5, failCases=0, notExecutedCases=0 |
| 59 | py-real-sky-first_complete_scene_test | `PASS` | 0 | passCases=13, failCases=0, notExecutedCases=0 |
| 60 | py-real-sky-generator_atomicity_test | `PASS` | 0 | passCases=12, failCases=0, notExecutedCases=0 |
| 61 | py-real-sky-geography_harness_test | `PASS` | 0 | passCases=2, failCases=0, notExecutedCases=0 |
| 62 | py-real-sky-initial_source_association_test | `PASS` | 0 | passCases=7, failCases=0, notExecutedCases=0 |
| 63 | py-real-sky-moon_build_guard_test | `PASS` | 0 | passCases=8, failCases=0, notExecutedCases=0 |
| 64 | py-real-sky-moon_runtime_identity_test | `PASS` | 0 | passCases=1, failCases=0, notExecutedCases=0 |
| 65 | py-real-sky-native_entry_order_test | `PASS` | 0 | passCases=1, failCases=0, notExecutedCases=0 |
| 66 | py-real-sky-native_horizon_build_test | `PASS` | 0 | passCases=1, failCases=0, notExecutedCases=0 |
| 67 | py-real-sky-native_spectral_cache_build_test | `PASS` | 0 | passCases=8, failCases=0, notExecutedCases=0 |
| 68 | py-real-sky-platform_acceptance_test | `PASS` | 0 | passCases=11, failCases=0, notExecutedCases=0 |
| 69 | py-moon-build | `PASS` | 0 | passCases=2, failCases=0, notExecutedCases=0 |
| 70 | py-test_installer_preview_normal_profile | `PASS` | 0 | passCases=11, failCases=0, notExecutedCases=0 |
| 71 | py-test_install_select_asset | `PASS` | 0 | passCases=6, failCases=0, notExecutedCases=0 |
| 72 | py-test_r0007_native_qualification | `PASS` | 0 | passCases=24, failCases=0, notExecutedCases=0 |
| 73 | py-test_r0007_native_request | `PASS` | 0 | passCases=24, failCases=0, notExecutedCases=0 |
| 74 | py-test_r0007_operation_timing | `PASS` | 0 | passCases=6, failCases=0, notExecutedCases=0 |
| 75 | py-test_r0007_public_delivery | `PASS` | 0 | passCases=23, failCases=0, notExecutedCases=0 |
| 76 | py-test_r000f_native_helpers | `PASS` | 0 | passCases=7, failCases=0, notExecutedCases=0 |
| 77 | py-test_r002a_qualification | `PASS` | 0 | passCases=54, failCases=0, notExecutedCases=0 |
| 78 | py-test_regression_ledger | `PASS` | 0 | passCases=20, failCases=0, notExecutedCases=0 |
| 79 | py-test_solar_continuity | `PASS` | 0 | passCases=6, failCases=0, notExecutedCases=0 |
| 80 | py-test_verify_v1_pages | `PASS` | 0 | passCases=21, failCases=0, notExecutedCases=0 |
| 81 | py-r0022-paint-cost | `PASS` | 0 | passCases=32, failCases=0, notExecutedCases=0 |
| 82 | py-weather-no-timetable-assembly | `PASS` | 0 | passCases=9, failCases=0, notExecutedCases=0 |
| 83 | py-weather-no-timetable-native-oracles | `PASS` | 0 | passCases=78, failCases=0, notExecutedCases=0 |
| 84 | vendor-scientific | `PASS_WITH_DECLARED_FAILURES` | 1 | passCases=422, failCases=1, notExecutedCases=0 |
| 85 | real-sky-r0034-a1-aureole-lattice | `PASS` | 0 | tests=7, pass=7, fail=0, cancelled=0, skipped=0, todo=0 |
| 86 | r003f-observation-schema | `PASS` | 0 | passCases=9, failCases=0, notExecutedCases=0 |
| 87 | r003f-hidden-raw | `PASS` | 0 | passCases=90, failCases=0, notExecutedCases=0 |

Received at 2026-11-29T06:41:35.223677+00:00.
