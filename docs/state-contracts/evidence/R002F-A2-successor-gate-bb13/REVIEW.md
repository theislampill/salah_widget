# Exact bb13 hosted source gate — independent receiving

## Disposition

**RECEIVING CONSISTENT. The source gate's literal result is `PASS_WITH_DECLARED_FAILURES (10)`, with runner exit 3.** GitHub run **46253024035, attempt 1** completed successfully for commit **`bb13ad870ae2a8d2fee38d94620783f265171e99`**, tree **`bbf39d18cae8399c8813636f4f026910e3c03674`**. All four hosted jobs completed successfully. The gate deliberately maps the `DECLARED` wrapper state to exit 0; it preserves the runner's literal verdict and does not report a plain source `PASS`.

This is an independent receiving opinion on that exact hosted source run and its retained artifacts. No unresolved receiving discrepancy was found. It grants no owner acceptance, native/browser or physical qualification, S1 or selected-producer qualification, human judgment, parent-installation approval, integration approval, delivery, merge, or lifecycle closure. No product test, build, browser, server, or workflow was launched by this receiver.

The earlier `d4b665ae9bffb9c457661b7f51013ec78c42c821` run remains separate. This report receives the new `bb13` run's own original archives, job logs, result rows, and source bindings. It does not substitute the earlier outcome.

## Exact subject and observation

| Item | Observed value |
|---|---|
| Repository | `theislampill/salah_widget` |
| Workflow | `Qualification gate`, `.github/workflows/qualification.yml` |
| Hosted run | <https://github.com/theislampill/salah_widget/actions/runs/46253024035> |
| Run / attempt | `46253024035` / `1` |
| Event / branch | `push` / `pro/successor-r002f-a2-20261129` |
| Head | `bb13ad870ae2a8d2fee38d94620783f265171e99` |
| Tree | `bbf39d18cae8399c8813636f4f026910e3c03674` |
| Parent | `d4b665ae9bffb9c457661b7f51013ec78c42c821` |
| Created / updated | `2026-11-29T10:34:57Z` / `2026-11-29T10:52:13Z` |
| Hosted conclusion | `completed` / `success` |
| Runner invocation | `787a4efe-8be3-418e-af98-3447cbbc8f7e` |
| Hosted runner runtime | Node `v24.14.0`; Python `3.11.18`; Linux x86-64 |

The first status observation was already terminal. No polling, rerun, or replacement run was requested. Raw GitHub run and Git-data commit records, the complete four-job response, normalized tool records, artifact metadata, and decoded full job logs are retained under `observations/`. The Git commit and root tree were independently hashed from local immutable object bytes, then joined to the remote head/tree/parent records. Inspection used `bb13` object locators, not the moving worktree or its cleanliness.

The complete `bb13` versus `d4` tree comparison has 30 added documentation/evidence paths beneath `docs/state-contracts/`. The 237 distinct required source inputs for this population have the same Git blobs at both commits. This equality is a source association fact; the current result is independently established by the new run's evidence.

## Hosted jobs and exit semantics

| Job | Job ID | Hosted conclusion | Exact received source result |
|---|---:|---|---|
| J1 parity | 141315326694 | success | `PASS`; both builds exit 0, write/remove 0, leave 117 outputs unchanged |
| J2 + J3 suites | 141315326881 | success | `PASS_WITH_DECLARED_FAILURES (10)`; runner 3, wrapper `DECLARED` → 0 |
| J4 V1 | 141315326911 | success | `PASS`; negative tamper control and Pages inclusion preflight exit 0 |
| J5 pins | 141315326886 | success | `PASS`; all three docs pins and both installer blobs agree |

Every job and step is terminal `completed` / `success`. Each job log records checkout of the exact head, the same literal verdict as its receipt, and the artifact's name, ID, byte count, and SHA-256. Those upload records agree with the GitHub artifact metadata and the original ZIP bytes retained here.

The exact source in `source/tools/qualification/qualification_gate.py` defines `EXIT = {'PASS': 0, 'DECLARED': 0, 'FAIL': 1, 'INCOMPLETE': 1}`. Its suites path expects runner exit 3 for a declared result and treats a mismatch as incomplete. The receiver parsed the data mapping and inspected that return path without importing or executing the gate. The actual run supplied exit 3, `status: DECLARED`, and `verdict: PASS_WITH_DECLARED_FAILURES (10)`. Thus the green hosted step and the declared-failure source result agree.

The wrapper's own qualification instrument completed **54 tests, 54 pass, exit 0** in this hosted population. The earlier locally incomplete full-history attempts are not relabeled or replaced by that fact; their negative records remain in the prior evidence. This hosted run reports all eight required historical references available, representing six unique commit/path locators, with consistent blob identities and no missing-history precondition.

## Complete population and raw terminal reconciliation

The receiver independently derived the population from the immutable runner and registry: the runner instrument, the native CommonJS glob, 27 named groups, and 56 registered groups, for **85 ordered groups**. The native glob's actual sorted 72-file command was reconstructed from the immutable tree and compared with the registry's set. All planned commands, exact argv, timeout bounds, setup inputs, and terminal ordering match the received result. No selection or timeout override appears in the gate invocation.

All **85 groups exited** and have exactly one final terminal lifecycle record: **80 `PASS` and 5 `PASS_WITH_DECLARED_FAILURES`**. The 85 raw logs and the aggregate log independently agree with their result rows. Required setup files cover **237 distinct paths and 396 occurrences**; every claimed input is available and its recorded SHA-256 equals the corresponding immutable `bb13` blob bytes. All setup states are `READY`; no setup error, timeout, cancellation, unexpected failure, unexpected nonexecution, unadjudicated case, or declared incomplete condition appears.

The raw receiving checks cover TAP counts and plans; unittest totals and clean terminals; named JSON results and summaries; JSON case/line populations; case-line counts; scientific child exits; exact ledger case names and message prefixes; and the aggregate's ordered 85 terminal rows. `terminal-census.json` provides a compact row-by-row index into the original logs. `suites-verification.json`, `raw-terminal-verification.json`, and `job-artifact-source-joins.json` preserve the calculations.

The source registry records **32 modules and 57 explicit exclusions**. The receiving result does not claim that excluded native/browser recipes or research computations ran. J2 contains 55 commands and nine distinct declared obligations. J3 contains 30 commands and one distinct declared obligation. Both reconstructed partitions exactly match the gate receipt.

### Declared obligations retained

| Ledger entry | Actual group | Raw outcome retained |
|---|---|---|
| R28-L01 | `native-test-glob` | TODO: R0003 obsolete-acquisition ownership join |
| R28-L02 | `native-test-glob` | TODO: R000D unresolved JSON/image-body deadline join |
| R28-L03 | `native-test-glob` | TODO: R0024 current-model eligibility versus strong-particle permission join |
| R28-L04 | `native-test-glob` | TODO: native/browser chip, zero-axis, layout/Moon/motion pixel qualification |
| R28-L08 | `r0022-lunar-consumers` | Explicit historical nonexecution: glints release wash with held star projection |
| R28-L09 | `r0022-lunar-consumers` | Explicit historical nonexecution: ordinary render refreshes appearance while projection stays fixed |
| R28-L10 | `r001d-mutations` | Failure: `healthy positive control failed` |
| R28-L15 | `r0022-lunar-consumers-direct` | Failure: `_glintEls is not defined` |
| R28-L16 | `r0022-lunar-consumers-direct` | Failure: `held projector retained previous moon wash` |
| R28-L13 | `vendor-scientific` | JavaScript failure: diffuse-off bit identity for all 12 captured CP6 cases |

All ten are exact active ledger matches, including their case identities and required raw message prefixes. The ledger itself is unchanged from `d4`, `ecf996e`, and the original `93` subject identified in `source-binding.json`. There are 13 active entries; the three capability-conditional entries **R28-L12, R28-L14, and R28-L17** are inactive because `symlink-unavailable` is false. Their corresponding raw cases visibly pass. Retired R28-R10 stays retired.

The native aggregate reports **1,600 tests: 1,596 pass, four TODO, zero failure/cancellation/skip**. A TODO remains an unexecuted obligation; its node exit 0 does not qualify those joins.

The scientific child retains literal **`FAIL`**, with child exits **0 / 1 / 0** for viewer build, scientific JavaScript, and scientific Python. JavaScript reports **305 tests: 304 pass, one fail**. Python reports **117 tests, OK**. The outer scientific group records **422 passing cases and one failing case**, with unchanged oracle bytes and the exact R28-L13 match. No scientific threshold, child status, or original failure was changed by this receiving process.

## Parity, pins, and source association

Both parity builds independently report `written: 0`, `removed: 0`, and `unchanged: 117`; their raw build logs match the receipt. The hosted tree is clean afterward, with empty porcelain, empty diff stat, and diff exit 0. The received index and generated-inventory hashes match exact local `bb13` Git objects:

| Source object | SHA-256 |
|---|---|
| `index.html` | `876eb9ebd2c6d3e1cc48f5d040af289bdd58687762c7d435084e982fdc6cd4d6` |
| `GENERATED.json` | `1481083bf537d1fbb491835cc0f650c3bb6959d2dd0148cd341abf0e7cb97943` |
| `tools/cp9/run_native_regressions.py` | `f9d1e2763716b380ba7498c549bcb3a7a853f58fc225ec124f41c98575ecebdc` |
| `tests/regression-population.json` | `854d4f2f8f7a5ab76adebd2fc6c494cc6550e8956f5d0ec90911bdb148259580` |
| `tests/expected-failures.json` | `6e952b6b73be6589a8e8433b82420a67666ec11abd4dd159292894a68b34d968` |
| `.github/workflows/qualification.yml` | `c5d000ce9c8a5b0440162f3fbce33fe09301ad5f3b1621f8938cdc585fb3aea8` |
| `tools/qualification/qualification_gate.py` | `7da798c22bd157352268993db1124b79bfdd45af693b15e6f292405c6043ba5a` |

All three docs pin hashes were independently checked against exact `bb13` source bytes and the pinned literals. Both README installer pins remain commit `a4c617ebeedfb507c0cb7a472683cce47ad62522`. The current `install.sh` blob is `e2e2640eb85adf302c87305cd68d642743785bb1`; `install.ps1` is `28cfdae73305a2a2e5a58e30878bffea7b5142b8`. Each equals its accepted pin-tree blob.

The historical installer tree was verified using the unchanged original public Git commit/tree records retained in the prior sealed review. The receiver checked their original seal membership, copied only those small records and their provenance here, and reconstructed tree SHA `7f7aca595593db5014dd0932476c35a85eb8ba0c` from the full immediate tree entries. This reuses immutable historical object evidence, not the prior gate outcome. No fetch was attempted. The retained prior seal is a provenance record for that partial metadata extract; its full prior evidence directory remains separate.

V1's destructive tamper negative was performed only in the hosted disposable control as reported by its receipt; the receiver ran no tamper operation. The Pages check explicitly remains **inclusion preflight only; deployment not checked**.

## Original artifact custody

| Artifact | ID | ZIP bytes | Members | Original ZIP SHA-256 |
|---|---:|---:|---:|---|
| suites | 15307347180 | 264761 | 93 | `1632152df21188f3405c96bbe4fd06589decf4ceb4d2e5d697934d73329ae112` |
| pins | 15307120641 | 1128 | 2 | `6cf40db7f1403f9588bdde10a117985dac9f922e81b9d44e0379804f8137d17c` |
| parity | 15306698024 | 1766 | 4 | `740e6d61f9e65031272ada1919f06cc2c6b0df936ec80c7c2f7ee8b147e55812` |
| v1 | 15306648301 | 1097 | 2 | `c2deeed12a06abd0414da33ee266ad372fe6ad348db30169d1f3db3987c2205e` |

Total download was **268,752 bytes**, below the 10 MiB cap. The **101 original regular members** contain **1,523,116 uncompressed bytes**. Every original ZIP matches its API digest and upload log. Every member passed CRC checking, safe relative-path and type checks, duplicate-name checks, and exact expanded-byte/hash checks. The ZIPs were not regenerated. The extraction directory includes the ZIP's original kind prefix under the receiver's kind folder; `archive-inventory.json` records this exact `expanded/<kind>/<kind>/...` mapping.

Temporary signed download URLs are deliberately omitted from the durable acquisition record. The tool's file ID, name, MIME type, original archive bytes, API identity/digest, and explicit redaction note are retained. No artifact content or failure line was sanitized away.

## Receiver programs, records, and limits

Four bounded receiver program invocations exited 0 with empty stderr: `prepare-receivers.py`, `verify_artifacts.py`, `verify_terminals.py`, and `verify-joins.py`. The latter completed **456 explicit checks**. Exact argv, 40-second bounds, runtime intervals, program SHA-256, stdout SHA-256, stderr SHA-256, and exits are retained in `terminals/`. These are byte/record parsers, not product tests.

The two existing pure parsers were copied from the prior sealed review with their exact original bytes in `receiver-basis/`. Their new versions change the exact run/head/tree, the new extraction paths, and the already-separate archive-acquisition entry point. A new assertion makes integrity discrepancies exit nonzero. Original expectations and raw failure counts remain in force. Exact patches and digests are retained in `receiver-provenance.json`; the prior programs and prior evidence were not modified or executed against the old run.

An exploratory read-only search also named a nonexistent optional prior parser filename and exited 2. `inspection-command-note.json` retains that navigation error; filename enumeration resolved it. It was not a product or receiving verification failure and changed no artifact, source file, or claim.

This output was created at `/workspace/scratch/b36a38df86ff/source-gate-bb13-review`. Original paths inside receipts and parser provenance retain their original meanings. No location-independent replay claim is made. The source-preparation and pin-join programs refer to the original canonical Git-object store and prior sealed metadata; the raw archive and terminal parsers read this receiving directory. No runtime assets or full source tree were copied.

`REVIEW-OUTPUT-MANIFEST.json` seals the complete regular-file census, including this report, raw records, all four original archives, all 101 expanded members, copied source instruments, receiver programs, calculations, and terminal records. The manifest intentionally excludes itself to avoid a circular digest. The final readback verifies its exact member set and every member's length/hash. The previous `d4` report and seal are checked unchanged. All continuing parent/optional work, native gates, accepted-scope decisions, and formal controller/lifecycle actions remain outside this source-gate receiving disposition.
