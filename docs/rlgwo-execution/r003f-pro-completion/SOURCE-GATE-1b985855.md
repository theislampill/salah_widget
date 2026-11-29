# R003F actual full hosted qualification — independent receiving

Report state: FINAL

**Receiving disposition: PASS_RECEIVING. Actual suite verdict: `PASS_WITH_DECLARED_FAILURES (10)`.**

This report receives [GitHub Actions run 46257762450, attempt 1](https://github.com/theislampill/salah_widget/actions/runs/46257762450). The run is `completed` / `success`. All four actual jobs, their logs, four downloaded ZIP archives and all command records were received. The 89-command population contains **84 `PASS` and five `PASS_WITH_DECLARED_FAILURES` command results**. The ten exact ledger declarations retain **four failed cases and six unexecuted cases**. GitHub job success is not a replacement label for those findings.

## Subject and authority

Receiver: `/root/custody_hosted_receiver`, independently delegated by the successor controller. The work was read-only against GitHub and Git source objects, with writes confined to receiving evidence. No product script, test, build, browser, server or supervisor was executed by this receiver; no workflow was rerun or cancelled and no repository/index/ref was written. The evidence parser reads JSON, ZIP members, logs and immutable Git blob bytes. This receiving disposition carries no owner acceptance, publication, native qualification or audit closure authority.

The evidence root is denoted `{receipt}` below. The public census is a new machine-readable audit record; its command statuses and counters preserve the actual receipt values. It is not presented as byte-identical to the original GitHub JSON. Original receipt bytes have their own SHA-256 bindings below.

## Exact source, activation and restoration chronology

The tested head was `1b985855c5d4b770c1b74b935610be836e103ac8`, tree `168393de005b7c43d118c77059bda394a25326c9`. The source milestone was `42d87b8e7d26aad9e4eb7ab9eb20212c385fb44e`, tree `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2`. The actual activation used three sequential commits, not a direct source-to-workflow commit. The subsequent three forward restorations returned the entire tree to the source milestone.

| Actual step | Commit | Tree | Sole parent in this chain |
|---|---|---|---|
| source milestone | [42d87b8e7d26aad9e4eb7ab9eb20212c385fb44e](https://github.com/theislampill/salah_widget/commit/42d87b8e7d26aad9e4eb7ab9eb20212c385fb44e) | `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2` | `5885dbd0173196e8fd25d57a9c14977b85cfa66d` |
| activation: qualification test | [9e4ca5695847684cbfa681cfdacc2df8de19aabe](https://github.com/theislampill/salah_widget/commit/9e4ca5695847684cbfa681cfdacc2df8de19aabe) | `75f884a6fef7f7cee9e757c6d7ba103614bde58a` | `42d87b8e7d26aad9e4eb7ab9eb20212c385fb44e` |
| activation: qualification documentation | [83d943e0c299ae664f07a63963a8c2c7306f3f9d](https://github.com/theislampill/salah_widget/commit/83d943e0c299ae664f07a63963a8c2c7306f3f9d) | `4652bc0f50ad40709bef37a0e6b19aa7c5e30bdb` | `9e4ca5695847684cbfa681cfdacc2df8de19aabe` |
| activation: workflow; exact tested head | [1b985855c5d4b770c1b74b935610be836e103ac8](https://github.com/theislampill/salah_widget/commit/1b985855c5d4b770c1b74b935610be836e103ac8) | `168393de005b7c43d118c77059bda394a25326c9` | `83d943e0c299ae664f07a63963a8c2c7306f3f9d` |
| restoration: original workflow | [17e58fc689957e24709b66214d485a1409b6c371](https://github.com/theislampill/salah_widget/commit/17e58fc689957e24709b66214d485a1409b6c371) | `4652bc0f50ad40709bef37a0e6b19aa7c5e30bdb` | `1b985855c5d4b770c1b74b935610be836e103ac8` |
| restoration: original documentation | [cc820b2dff5fd0bdfc4b51509fe7d4ee2c32944f](https://github.com/theislampill/salah_widget/commit/cc820b2dff5fd0bdfc4b51509fe7d4ee2c32944f) | `75f884a6fef7f7cee9e757c6d7ba103614bde58a` | `17e58fc689957e24709b66214d485a1409b6c371` |
| restoration: original qualification test; source tree restored | [99b8d8869bca88bcd4d442dd22334270e3f1bf77](https://github.com/theislampill/salah_widget/commit/99b8d8869bca88bcd4d442dd22334270e3f1bf77) | `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2` | `cc820b2dff5fd0bdfc4b51509fe7d4ee2c32944f` |

The only activation differences from the source milestone were `.github/workflows/qualification.yml`, `docs/state-contracts/R002A.md`, and `tests/test_r002a_qualification.py`, all mode `100644`. The regression registry, expected-failure ledger, qualification program, runner and wheel requirements retained their source-milestone bytes. Exact source-to-activation blob pairs are retained in `{receipt}/activation-source-bindings.json`.

Restoration API receipts and a credential-free `ls-remote` observation at `2026-11-29T11:42:57.035839+00:00` independently bound the successor ref to `99b8d8869bca88bcd4d442dd22334270e3f1bf77`. That commit has tree `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2`; its full-tree diff from the source milestone is empty. The post-restoration run record and terminal run record both retain tested head `1b985855…`. The run was not retargeted to the restored ref. Neither source milestone `42d87b8e…` nor restoration commit `99b8d886…` is labelled the actual run head here.

Run event: `push`; branch: `pro/successor-r003f-20261129`; attempt: `1`. GitHub records creation at `2026-11-29T11:32:39Z` and terminal update at `2026-11-29T11:49:39Z`. This run qualifies the exact activation subject and its unchanged non-CI3 source bytes. It does not qualify any later Moon ownership amendment or other source change.

## Actual jobs and literal outcomes

| Job | Actual job ID | API conclusion | Receipt / actual log verdict |
|---|---:|---|---|
| J1 parity (build twice, clean tree) | [141330207841](https://github.com/theislampill/salah_widget/actions/runs/46257762450/job/141330207841) | `success` | `PASS` |
| J2+J3 suites (R0028 runner and ledger) | [141330208116](https://github.com/theislampill/salah_widget/actions/runs/46257762450/job/141330208116) | `success` | `PASS_WITH_DECLARED_FAILURES (10)` |
| J4 v1 (verify_v1 and Pages inclusion preflight) | [141330208245](https://github.com/theislampill/salah_widget/actions/runs/46257762450/job/141330208245) | `success` | `PASS` |
| J5 pin coherence (docs receipt, README installer pins) | [141330208122](https://github.com/theislampill/salah_widget/actions/runs/46257762450/job/141330208122) | `success` | `PASS` |

All steps of all four jobs are terminal and successful. The actual checkout logs bind `GATE_SHA` and checkout ref to the tested head. Each job shows `Contents: read`, `Metadata: read` and `persist-credentials: false`. All five shell `run` programs across the four jobs match the exact frozen workflow bytes, including the separate suite dependency-install step. The actual suite command selected the complete runner population; no `--select` argument was present.

The frozen workflow is 7,936 bytes, SHA-256 `012fc21bf32a9e3714761be355310ca03d48cf77c38ae84dc4665a6780a1824b`, Git blob `c51feb95223ec3c2fd863fdfa03c1d6e31f532bd`. Actual runtime identity is Ubuntu 24.04.5, Python `3.11.18`, Node `v24.14.0`; the hash-locked wheel-install log records `numpy-2.3.5` and `scipy-1.17.1`. The suite runner took `896.435` seconds. The Python patch version is an observed value, not inferred from the workflow’s `3.11` selector.

### J1 parity, J4 V1 and J5 pins

Both parity builds exited 0: **written 0, removed 0, unchanged 117**, independently matched to their two build logs. Their elapsed times are 2.936 and 2.824 seconds. `firstBuildWroteNothing` and `secondBuildWroteNothing` are true; status porcelain and diff stat are empty; diff exit is 0; reasons are empty. Both reports bind inventory SHA-256 `ebc376b9660a429c8f5c30c87f45b21e429dd40cf3e1e06a1e962e874d5a31e3` and index SHA-256 `914335e18b9a9e639cf070b15e45f7c740f56ee3b96e1c3805fdc825bb24ade2`.

V1 negative control and Pages inclusion preflight both exited 0. The negative control rejected a disposable `v1/index.html` tamper. The Pages check explicitly says “inclusion preflight only; deployment not checked”; this remains a preflight result. The three docs-receipt pins equal the actual README, native builder and native config SHA-256 values. Both installer pins equal their current Git blobs at pinned commit `a4c617ebeedfb507c0cb7a472683cce47ad62522`; pin errors and declared divergence are empty.

## Complete suite census

| Population | Actual result |
|---|---|
| Planned / terminal commands | 89 / 89, same order and exact argument vectors |
| Command statuses | 84 `PASS`; 5 `PASS_WITH_DECLARED_FAILURES` |
| J2 node instruments and docs contract | 57 commands; `PASS_WITH_DECLARED_FAILURES (9)` |
| J3 Python instruments | 32 commands; `PASS_WITH_DECLARED_FAILURES (1)` |
| Runner exit / gate mapping | Runner exit 3; receipt status `DECLARED`; literal verdict `PASS_WITH_DECLARED_FAILURES (10)`; successful gate job |
| Setup and lifecycle | All 89 `READY`, execution-proven, exited once, classified and terminal; `setupErrors: []` |
| Source identity | Exact tested head/tree, available Git source, initial `workingChanges: []`, runner-wide `sourceUnchanged: true` |
| Accepted history | Eight required command/locator checks available, six unique locators; missing list empty |
| Native test glob | Exact 80 registered files; 600-second bound; 1,640 tests: 1,636 pass, 0 fail, 0 cancelled, 0 skipped, 4 TODO |
| Population exclusions | 60 registry exclusions, plus 37 non-instrument modules; these are not commands or passes |

The expected population was derived from the immutable runner/registry data before accepting the hosted result. Every planned command appears once in the terminal records with the same argument vector and complete lifecycle. Every one of the 89 typed counter maps was independently recalculated from its actual TAP, unittest, JSON, case-line or nested scientific logs. The census intentionally does not add heterogeneous test/case/line counters into a misleading single test total.

The receiver also hashed all **262 unique setup-file preimages** against immutable Git blobs at the tested head; every hash matches the hosted setup records. The registry and ledger hashes match the exact frozen source files. `sourceUnchanged` is the actual runner-wide before/after identity flag; the census does not invent a separately sampled working-tree identity for each command. All unexpected-failure, unexpected-unexecuted, unexpected-pass, unadjudicated and declared-incomplete ledger lists are empty.

### Current R003F populations in this actual run

| Source population | Actual host evidence | Result |
|---|---|---|
| Registered Moon CJS suite | `moon-tests-cjs.log` | 294 / 294 |
| Canonical composition controls | Moon TAP records 198–231 within that 294 | 34 / 34 |
| Third-argument transport controls | Moon TAP records 186–197 within that 294 | 12 / 12 |
| Extracted helper controls | Native-glob TAP records 1215–1237, matched to 19 literal and four expanded source-drift test names | 23 / 23 |
| Registered Firefox caller | `r003f-firefox-caller.log` | 70 / 70 |
| Registered Firefox protocol | `r003f-firefox-protocol.log` | 104 / 104 |
| Docs contract | `rlgwo-docs-contract.log` | 71 / 71 |

These are populations received from this same attempt. Composition, transport and helper figures are subranges of combined commands, not separately rerun commands. The dedicated Moon/caller/protocol TAP summaries have no failures, cancellations, skips or TODOs. Their source/VM/fixture scope is unchanged by names such as “native”, “browser” or “Firefox”.

## Ten declarations, with failures and non-execution preserved

| Ledger IDs | Command | Actual disposition |
|---|---|---|
| `R28-L01`–`R28-L04` | `native-test-glob` | Four unexecuted TODO obligations: R0003 obsolete-acquisition join, R000D unresolved-body deadline join, R0024 eligibility/particle join, and native/browser pixel qualification |
| `R28-L08`, `R28-L09` | `r0022-lunar-consumers` | Two `SKIP_SUPERSEDED` cases: glint wash release and ordinary held-projection star appearance; 24 pass lines, 0 fail lines, exit 0 |
| `R28-L10` | `r001d-mutations` | Failed “omit held-position appearance refresh”; message prefix `healthy positive control failed`; six passing cases, one failed case, exit 1 |
| `R28-L15`, `R28-L16` | `r0022-lunar-consumers-direct` | Failed glint wash release (`_glintEls is not defined`) and ordinary held-projection star appearance (`held projector retained previous moon wash`); 24 pass lines, two fail lines, exit 1 |
| `R28-L13` | `vendor-scientific` | Failed `scientific-js: diffuse-off is bit-identical to all 12 captured CP6 cases`; message prefix `Expected values to be strictly equal:`; 422 passing cases, one failed case, exit 1 |

Every declaration matches the active ledger’s exact command, case, kind and first-failure message prefix in the actual output. The nested scientific receipt remains **`FAIL`**, with `oracleUnchanged: true`; its viewer build and Python subcommand exited 0, and its JavaScript subcommand exited 1. Outer ledger classification does not rewrite that nested failure.

The ledger has 13 active entries and retired entry `R28-R10`. Conditional entries `R28-L12`, `R28-L14` and `R28-L17` were inert because the actual capability is `symlink-unavailable: false`; their exact cases passed in the logs. These three were not included in the ten actual declarations. Full exact cases, owners, dispositions, typed counters and all 89 command rows are in `hosted-census.json`.

## Source program and data bindings

| Immutable source path | Bytes | SHA-256 | Same as source milestone |
|---|---:|---|---|
| `.github/workflows/qualification.yml` | 7936 | `012fc21bf32a9e3714761be355310ca03d48cf77c38ae84dc4665a6780a1824b` | false |
| `tools/qualification/qualification_gate.py` | 27005 | `7da798c22bd157352268993db1124b79bfdd45af693b15e6f292405c6043ba5a` | true |
| `tools/cp9/run_native_regressions.py` | 58805 | `f9d1e2763716b380ba7498c549bcb3a7a853f58fc225ec124f41c98575ecebdc` | true |
| `tests/expected-failures.json` | 14522 | `6e952b6b73be6589a8e8433b82420a67666ec11abd4dd159292894a68b34d968` | true |
| `tests/regression-population.json` | 79866 | `7a1a67074be5711cfe41f3f94ddcb13e3ea3182a7dde368ccbf9db17d5da0f19` | true |
| `tools/qualification/gate-requirements.txt` | 728 | `5ace0520aaa1d8c373f3e0f6f06c16a17b35e79351cdbd065e9c4d66c3f23580` | true |

## Actual archive and receipt custody

All four downloaded ZIP SHA-256 values agree with both GitHub’s API `digest` and the actual upload-log digest. Sizes also match. ZIP integrity and bounded safe extraction were checked; all extracted bytes equal their archive members. The four archives contain 105 files in total (4 parity, 2 pins, 97 suites, 2 V1). Signed download URLs were used only transiently and are absent from these public receiving records.

| Artifact | ID | ZIP bytes | SHA-256 |
|---|---:|---:|---|
| [parity](https://github.com/theislampill/salah_widget/actions/runs/46257762450/artifacts/15309290626) | 15309290626 | 1765 | `8833280e985003b1fcdc3aadc1a1d4e48aaeb296bcbf47b2af321e5a684e82f4` |
| [pins](https://github.com/theislampill/salah_widget/actions/runs/46257762450/artifacts/15308906508) | 15308906508 | 1126 | `de52bed04c0decae52e254f4b91847247548fb5dcd50c23adc4be9a45531cb0b` |
| [suites](https://github.com/theislampill/salah_widget/actions/runs/46257762450/artifacts/15308758039) | 15308758039 | 273980 | `a43bbc481dd009befd86ca353576b768e0b410e57db23fcaac4c4cf39e78fe53` |
| [v1](https://github.com/theislampill/salah_widget/actions/runs/46257762450/artifacts/15308607299) | 15308607299 | 1098 | `eb6941912de985703a34d912ebd7c0f43fe4fb4fd6bd31c0ed61ddbfd6d1cbfa` |

All six JSON receipts are bound separately:

| Archive member | Bytes | SHA-256 |
|---|---:|---|
| `parity/parity.json` | 1434 | `a50f8c9b462bee15d11b1de56abf96892aef5fa083f1196b9ba56912a3e03cc6` |
| `pins/pins.json` | 1880 | `a84e3421e903b78d6da50965cc5efd1d7d66a73dfbb5f212be33111c66840cdf` |
| `suites/runner/results.json` | 535146 | `063bd90595769c5bcfa327164ef3ccdac4e73a110de8a777827c42ffff6bbcfc` |
| `suites/runner/scientific/results.json` | 4976 | `4f8d81672edf3ce4be4252b3cab7bf90c3e07c2b77bc69d555ccc76250535fe0` |
| `suites/suites.json` | 5038 | `782103d9787d12225ff004d69591aaf57143b67e3cb34d8af7f3cf8f6857b0ac` |
| `v1/v1.json` | 1136 | `db1715830b57799a3afb138fdc518d6c3b99c88c35a562dcf7eb0cf57a569ca8` |

The public census additionally binds all four Markdown receipt summaries and the four actual job logs. The complete local evidence manifest binds every received API response, ZIP, extracted member, immutable source copy and evidence-only verification artifact. An in-progress job-log request initially returned BlobNotFound/404; the terminal job log was subsequently received and verified. That temporary log-availability response is preserved and is not labelled a job failure.

## Frozen deliverables and limits

| Deliverable | Bytes | SHA-256 |
|---|---:|---|
| `hosted-census.json` | 91762 | `0f529b3e827925e0e22cc3cf1d20e1201449353eaa33ac710c1ca02a0c8cb1c5` |
| `independent-checks.json` | 121669 | `dcaf69122b281ed821b50d308b41690cdc2435d877149b4ada3f2bd8ecc14238` |
| `evidence-manifest.json` | 28371 | `a4e6ddbe76862ea55cbb540e8a8d90433dc83938915358b12a87f98e48a17dc5` |
| `verify_received.py` | 22552 | `7e5af4b686627a65d8735bcf92031204afe04372acf9133431c4881718c69d70` |

The report and census are publication-ready receiving records, subject to root receiving and the separately required public-packet review. They do not themselves publish or approve a new source candidate.

Historical `db143517…` / run `46220102412` remains a separate 87-command historical result. The earlier transport run `46242627665` remains failed; the unpublished recovery-v1 gap remains a gap; successful recovery run `46253339393` retains its own receipt. None of those outcomes is rewritten or used as a substitute for the actual 89-command result received here.

This source qualification does not establish native browser pixels, user-PC execution, live-provider behavior, physical observation, performance acceptance, deployed Pages behavior, combined integration, owner acceptance, or full RLGWO closure. Actual A2 selected-parent integration and any later Moon ownership implementation require their own evidence. No future source or restored commit is relabelled as the tested activation head.

PASS_RECEIVING
