# Firefox selected-B0 capture checks — reviewed source and root receiving

Status: **selected-B0 source independently reviewed; root composition controls and registration census PASS**.

This increment extracts four literal selected-B0 readiness/assertion spans. It does not complete full cell 1C. Context/page operations, original clock binding, PNG byte retention and cleanup remain blocked on the same-caller production constructor and actual receiving contracts. No browser, server, Playwright, runtime acquisition or product build ran for this work.

## Subject and scope

The [accepted v2 plan](firefox-b0-capture-checks/plan/firefox-capture-plan-v2.md) is SHA-256 `d57cf38e82c5e07faedb3032f89886eba9f3612d4949cf4ddff5d45149e08835`; its [bindings](firefox-b0-capture-checks/plan/firefox-capture-plan-v2.bindings.json) are `be21c5f24792697bd190136e569ce19d60f4fb0bebfd1d8545d0043b4b2c20df`. The [independent plan rereview](firefox-b0-capture-checks/plan/firefox-capture-plan-v2-review.md), `afc0ee00cb253507065404cd7dcc214958a1a15c61014c5867f6fda3d20319ea`, accepted this narrow source scope. The complete [original plan](firefox-b0-capture-checks/plan/firefox-capture-plan.md), [original bindings](firefox-b0-capture-checks/plan/firefox-capture-plan.bindings.json), and [initial GAP-REVISE review](firefox-b0-capture-checks/plan/firefox-capture-plan-review.md) remain retained at `59a53e28c514f16c03903966c55e1d32f28f534c9699749aa7faa04a28afea84`, `2802f90b75fdbbef6271ea7681698b677351cfc4703816e832799af54d32d512`, and `64a58b26b83184fa2abf7ed97e8a9e5d2d5e340ff9af9d3e81869fa3192995f2`, respectively. The later PASS preserves that earlier disposition and its F1/F2 findings.

Implementation has its own complete [author report](firefox-b0-capture-checks/author/REPORT.md), [frozen CANDIDATE](firefox-b0-capture-checks/author/CANDIDATE.json), and [independent source review](firefox-b0-capture-checks/source-review/report.md). Their original identities are 16,294 bytes / `f16398a9fd2236fadcb10185018cf960eac83fd3870d9f278ec4d38349879913`, 10,029 bytes / `1fc517c3020a16f880164801e44f2255fb71cf79e6139bd43eae8010c5c84168`, and 28,104 bytes / `69d854ec9df4cef1b72a3a007a0091f344e80744bd383e9ac772e70b0c92b648`. The source review's disposition is **PASS for the exact frozen six-path source proposal**, with separate actual 130/23/70/104 results. Its original pending-root observations remain historical; the completed root receiving is recorded below.

Evidence copies preserve complete content and original failure history. Only the exact workspace root is replaced by `<workspace-root>` where needed. The [transcription manifest](firefox-b0-capture-checks/transcription-manifest.json) records original and portable bytes, SHA-256, Git blobs, substitution counts and reversible equality, plus every omitted duplicate or historical probe identity. Hashes in historical reports and in this overview name the original artifacts unless expressly described as portable. No newline, TAP indentation, trailing whitespace, result, denominator or historical status was silently changed. The [original author overview](firefox-b0-capture-checks/author/FIREFOX-CAPTURE-CHECKS.original.md) preserves the reviewed documentation preimage; this overview adds current root receiving and navigation.

The authoring baseline is successor HEAD `448d2525bd76235dcb3219ce57a91aaa39ef849e`, tree `a2468df2c4af3df4446560cf773b6efc77e660ba`. All 23 baseline input pins, 41 original source spans and ten old generated artifacts matched the accepted bindings before mutation. The author used a small isolated mirror. Root remains the repository, registry, review and publication owner.

The generator adds `buildB0CaptureCheckArtifacts({captureSource, callerSubject, productManifest})` while keeping the complete old `buildSourceArtifacts` body (9,167 bytes; `cd65cba54b2b9372226a336f792f7b15f9cb2d0ca89eaca8bf1b3f4a1858bc3b`), its dependency block and its ten outputs unchanged. The two generation channels remain separate.

The new entry reads each named property once and immediately copies its Buffer before reading any later property. It verifies all three full lengths and SHA-256 identities, checks selected-scene agreement and the original span identities, and returns only the check module and its manifest. It performs no filesystem read/write, source evaluation or process operation.

## Exact API and byte custody

The generated module imports only `node:assert/strict`, has a private frozen `{tier:'initial', twilight:false, skyOnly:false}`, and exports exactly these four functions:

| Export | Original behavior |
|---|---|
| `readyB0(state)` | Exact original readiness expression result, including truthiness and short-circuit reads. |
| `assertB0BeforeCapture(state)` | Original pre-capture readiness assertion. |
| `assertB0AfterCapture(state, after)` | Original readiness, disc, strap, and strap-filter assertions in that order. |
| `assertB0AfterCensus(after, censusAfter)` | Original disc then header deep equality. |

Successful assertions return `undefined`. Failures retain the original Node assertion type, authored message, ordering and error fields. Node may append a structural diff to a deep-equality message; the controls compare complete generated/original errors on the same host in addition to the exact authored message line.

The readiness predicate remains permissive where the original is permissive: truthy flags and positive coercible or infinite widths retain their original result; refined quality, reference `up`, twilight fields and calendar opacity are not new initial-tier prerequisites. Null/undefined state retains its original exception. These functions do not admit a native record, sanitize getters/proxies, establish browser provenance or return permission/qualification objects.

The 1,642-byte module is fully covered without gaps or overlaps: four copied spans total 998 bytes and eleven new wrapper regions total 644 bytes. Exact offsets, hashes, 13 reference-only spans, 24 omitted-branch spans, the closure map, production reference constraints and treatment differences are in `original-b0-capture-checks.manifest.json`.

| Copied span | Original offset | Generated offset | Bytes |
|---|---:|---:|---:|
| Readiness declaration | 25,203 | 376 | 339 |
| Before capture | 28,940 | 756 | 68 |
| After capture | 33,755 | 873 | 390 |
| After census | 36,911 | 1,317 | 201 |

## Source identities

| File | Bytes | SHA-256 |
|---|---:|---|
| `tools/qa/r003f/r003f-extracted-source-generator.cjs` | 39,189 | `ccab2943980b31af5124758575be7fa4a0e34945e55b21cf6bb39fe3b1233649` |
| `tools/qa/r003f/original-b0-capture-checks.cjs` | 1,642 | `7d7445d74048f3c1f67877fb1b6a28979e7625b8894e4e1db9aa4791aa104e8b` |
| `tools/qa/r003f/original-b0-capture-checks.manifest.json` | 26,657 | `0d45a08a857ddfeaceee1d39cf36251c48a8f15f02e164650dcabfdcde7bf6a1` |
| `tests/r003f-b0-capture-checks.test.cjs` | 24,293 | `946e5c10033e91c3eca9f74b2c5ff7d1edb7fbe5a74cdecee85e3cbd966dc34a` |
| `tests/regression-population.json` | 80,253 | `407cfa49ed0692ed09014b966a9933cca2b3c8b97f640b0bc96759aa92e7f037` |

The four source/generated/test files and registry above are the exact independently reviewed postimages. This publication preparation modifies only this overview among the original six paths; it does not rewrite the generator or generated manifest.

## Historical author source controls

Each command used a 60-second external bound. The protocol command also used its registered 256 MiB heap limit. Populations are reported separately; no aggregate stands in for an old control.

| Population | Actual result | Exit | TAP SHA-256 |
|---|---|---:|---|
| `final-checks130` | 130/130 PASS; 0 FAIL | 0 | `24860683bb1cd2c3d067a2c48a6a4d2758876f34f87cfb55bf629b3c8aace96f` |
| `final-extraction23-bound` | 23/23 PASS; 0 FAIL | 0 | `27ed620b426232470d571c19c7323c84e98d61ec4c8d23c413f5a15ff706a1f5` |
| `final-caller70` | 70/70 PASS; 0 FAIL | 0 | `067de5f54c88a41aa0ab40425210ad416bd9cb819f5e29d10f0d18f298d717cc` |
| `final-protocol104` | 104/104 PASS; 0 FAIL | 0 | `c76b2114d3edd1ff9f2091dc209c51183f3f87d05bb11befa2fc04b32e265bc8` |

Exact argv:

```text
node --test --test-reporter=tap --test-concurrency=1 tests/r003f-b0-capture-checks.test.cjs
node --test --test-reporter=tap --test-concurrency=1 tests/r003f-extracted-source.test.cjs
node --test --test-reporter=tap --test-concurrency=1 tools/qa/r003f/r003f-firefox-caller.test.cjs
node --max-old-space-size=256 --test --test-reporter=tap --test-concurrency=1 tools/qa/r003f/r003f-firefox-protocol.test.cjs
```

The new population is 46 bounded original-span oracle controls, the same 46 independent expected-state controls against the generated module, 28 custody/export/generation/preservation controls, and ten actual mutation discriminators. The oracle reads the original owner as bytes and evaluates only the four separately pinned spans inside a finite inert closure. The complete guarded capture is never required or evaluated.

The ten generated-source mutants were composed-only readiness, always-ready readiness, wrong tier selection, and omission of each of the seven original assertions. Every mutant caused its independent expected-state control to fail; the unmutated source passed. These are discrimination results, not defects in the original capture.

The complete [author command receipts](firefox-b0-capture-checks/author/command-receipts.json) bind actual argv, bounds, elapsed times, exits, output counts and hashes. The retained failures and correction are:

| Historical author stage | Actual result | Interpretation and full log |
|---|---|---|
| Original-span oracle attempt | 38 PASS / 8 FAIL of 46; exit 1 | Eight test-host message expectations rejected Node's appended deep-equality diff: [original log](firefox-b0-capture-checks/author/original-oracle-baseline.tap), `68b4b8e75c9fc19c17916facb13e6bef1633fc326b1366bc493fd98f36232b1c`. |
| Initial complete availability run | 38 PASS / 91 FAIL of 129; exit 1 | Eight instrument failures plus 26 absent-generator and 57 absent-module failures: [original log](firefox-b0-capture-checks/author/checks-availability-red.tap), `b52e3d542990f47bf7803841a5ed4a202b066999dd7d36b83263a6e114733ddd`. |
| Corrected original oracle | 46 PASS / 0 FAIL of 46; exit 0 | Exact authored-message line and complete same-host error parity: [original log](firefox-b0-capture-checks/author/original-oracle-corrected.tap), `b9c9cca0920f718a99357a1aba5d59ca93da840561e8824ee6cee405d1c3f2be`. |
| Corrected complete preimplementation run | 46 PASS / 84 FAIL of 130; exit 1 | All 84 are availability failures: 26 absent-generator and 58 absent-module cases: [original log](firefox-b0-capture-checks/author/checks-availability-red-corrected.tap), `1fffc22c75b7d33015ecf89cd844c705fd5a43fb9860a5de4e09fe4ebed21bc5`. |

The [independent failure classification](firefox-b0-capture-checks/source-review/preserved-failure-classification.json) retains every failing case. An absent API/module is an availability baseline, not an original semantic failure. The final test source is byte-identical to the corrected preimplementation test snapshot. Author [final 130 TAP](firefox-b0-capture-checks/author/final-checks130.tap), [extraction23 TAP](firefox-b0-capture-checks/author/final-extraction23-bound.tap), [caller70 TAP](firefox-b0-capture-checks/author/final-caller70.tap) and [protocol104 TAP](firefox-b0-capture-checks/author/final-protocol104.tap) remain separate complete records. The [preservation proof](firefox-b0-capture-checks/author/preservation-proof.json), [byte accounting](firefox-b0-capture-checks/author/accounting.json) and [actual mutant observations](firefox-b0-capture-checks/author/mutation-discrimination.json) are retained in full.

All ten old outputs were generated by both old and new generator exports and compared byte for byte with the retained original files. The author's and B0 reviewer's full old 23-control file, caller70 source/test, protocol104 source/test and fixtures were unchanged. Caller70 remains the historical `f488d6efaf36dcbe20baf4cd5325693d14d90c3c4291171addf0572250fc81f4` source with test `4ebe82c52160e2c44dab52dca23f78cb6933112f26512d8137425846b7909787`. The separate current caller is bound below; the historical 70-case evidence is never relabeled as 74.

## Independent source review and preserved subjects

The independent reviewer executed the exact frozen source proposal and retained the following complete receipts and logs. These executions were against the author mirror, not the later root caller repair.

| Independent population | Result | Seconds | Receipt and full TAP |
|---|---|---:|---|
| B0 checks | 130 PASS / 130 tests; exit 0 | 0.826 | [receipt](firefox-b0-capture-checks/source-review/received-checks130.json), [TAP](firefox-b0-capture-checks/source-review/received-checks130.tap) |
| Original extraction | 23 PASS / 23 tests; exit 0 | 0.874 | [receipt](firefox-b0-capture-checks/source-review/preserved-extraction23.json), [TAP](firefox-b0-capture-checks/source-review/preserved-extraction23.tap) |
| Original caller | 70 PASS / 70 tests; exit 0 | 1.024 | [receipt](firefox-b0-capture-checks/source-review/preserved-caller70.json), [TAP](firefox-b0-capture-checks/source-review/preserved-caller70.tap) |
| Protocol | 104 PASS / 104 tests; exit 0 | 3.337 | [receipt](firefox-b0-capture-checks/source-review/preserved-protocol104.json), [TAP](firefox-b0-capture-checks/source-review/preserved-protocol104.tap) |

Every row has zero failures, cancellations, skips and TODOs and empty stderr. The [actual generation comparison](firefox-b0-capture-checks/source-review/generation-comparison.stdout.json), [packet verification](firefox-b0-capture-checks/source-review/packet-verification.json), [six-path patch receiving](firefox-b0-capture-checks/source-review/patch-receiving.json), and [terminal integrity record](firefox-b0-capture-checks/source-review/terminal-state.json) are retained. All 113 frozen author files were byte-identical before and after that review. These are received reviewer observations; the publication preparation did not execute them again.

## Root composition and registration receiving

Root applied the exact six-path proposal, including the registry postimage `407cfa49ed0692ed09014b966a9933cca2b3c8b97f640b0bc96759aa92e7f037`, against source preimage commit `448d2525bd76235dcb3219ce57a91aaa39ef849e`, tree `a2468df2c4af3df4446560cf773b6efc77e660ba`. The registry adds the B0 test once to `nativeTestGlob`, the imported check module once to `modules`, and updates only the existing generator reason. Commands, exclusions and the expected-failure ledger stay unchanged. Root owns this shared edit; the author and reviewer copies retain their earlier proposal-only status.

The separately accepted diagnostic repair is durably published at **`9ff1d891a7858e4a2b926625b7c84eb9af982ad3`**, tree **`8340c5ba83ed93803a31de3c4058b0bc8ef40d99`**; see [diagnostic repair receiving](FIREFOX-DIAGNOSTIC-REPAIR.md). Its caller source is **44,128 bytes / `abb542701e38f450eacdcdeab06539ef8a48fe6487fbf35ed18d864ff4a97e3c`** and test **32,327 bytes / `ad79545186a23e5fdb296e94153fe783fcb7c4879a526039545bd02c962f981c`**. Its [full independent diagnostic source review](firefox-diagnostic-repair/firefox-diagnostic-source-review.md), original SHA-256 `a3645033ff71f59fddd010240515245f8f773984be0f6a86c74fb9addfcf45f8`, accepts that exact pair. The original 25,302-byte test prefix is preserved and four controls are appended. The B0 [root currentness record](firefox-b0-capture-checks/root/currentness-receiving.json) separately binds those current files, the historical caller70 subject, the unchanged three generator inputs and the actual composed receipts. The intervening diagnostic publication leaves every B0 source preimage at `448d2525…` valid; it does not relabel the earlier B0 command execution as a run at a later commit.

**Historical manifest wording:** the generator and generated manifest retain the accepted plan's `currentCallerDiagnosticInvariantEstablished:false` and its statement about the then-published diagnostic loop. Those statements describe the frozen old caller70 subject `f488d6ef…` / `4ebe82c5…`. They are not a fresh verdict on the repaired `abb54270…` / `ad795451…` caller. The generator and manifest remain byte-identical to the reviewed extraction; current composition is recorded here and in the root receipt instead of rewriting historical generated data.

Root's actual registered outer invocation, retained in the [outer tool receipt](firefox-b0-capture-checks/root/controls/registered-outer.json), was:

```text
python tools/cp9/run_native_regressions.py --output <workspace-root>/intake/firefox-b0-canonical-registration --select native-runner-contract r003f-firefox-caller
```

The cwd was `<workspace-root>/salah_widget`. That receipt attributes the argv, terminal exit 0 and stdout to root exec session 29851; the complete [registered results](firefox-b0-capture-checks/root/registration/results.json) independently retain the exact selected child argv and observed source overlay. The original results are 39,399 bytes / `3d44d58e1d4eec8a1fad89265c05cb933167cce8b641c6a2b249d1e53209b62b`. The literal runner verdict is **`PASS`**, with **two selected commands**, `setupErrors: []`, and `sourceUnchanged: true`.

| Root execution | Actual result | Wall seconds | Complete evidence |
|---|---|---:|---|
| Registered `native-runner-contract` | 46 tests; exit 0; `PASS` | 2.582056680 | [log](firefox-b0-capture-checks/root/registration/native-runner-contract.log) |
| Registered current caller | 74 PASS / 74 tests; exit 0; `PASS` | 5.898558376 | [log](firefox-b0-capture-checks/root/registration/r003f-firefox-caller.log) |
| Direct B0 source controls | 130 PASS / 130 tests; exit 0 | 0.742423663 | [receipt](firefox-b0-capture-checks/root/controls/b0-130.json), [TAP](firefox-b0-capture-checks/root/controls/b0-130.tap) |
| Direct preserved extraction controls | 23 PASS / 23 tests; exit 0 | 0.590411363 | [receipt](firefox-b0-capture-checks/root/controls/extraction-23.json), [TAP](firefox-b0-capture-checks/root/controls/extraction-23.tap) |

Both direct receipts bind matching before/after hashes for the B0 files, registry and actual repaired caller; both have `sourceUnchanged: true`, zero failures/cancellations/skips/TODOs and empty stderr. Their exact argv are the B0 and extraction commands shown above. The selected runner performs the whole-tree registration census, but only the two named commands executed. This is not a fresh full registered-population or hosted qualification. The historical full gate at [activation `1b985855`](SOURCE-GATE-1b985855.md) retains its original subject and supplies no new source qualification for this B0/caller composition. Root controls publication and any later full qualification.

R0040's retained-descriptor/original-clock/held-contract source is now published at **`ded80791c548ebd19c4e9700a90b656791887192`**, tree **`33425cf4bba63255105ef39778ad82170287ea2c`**. The complete [root source receiving](firefox-b0-capture-checks/root/r0040-ded-receiving.json) binds nine exact R003F file joins and eleven exact route declarations. Root's acknowledgement is [issue 145, comment 7256428344](https://github.com/theislampill/salah_widget/issues/145#issuecomment-7256428344). The older plans' unpublished-dependency language remains historical. Actual adapter, process, runtime, held-request and native joins remain open; source receiving is not proof of those joins. The resolved dense-array and helper/empty404 source issues are not revived.

## Remaining integration and authority limits

The original pre-fixed-time start is not reset. Canonical navigation adds an explicit 30,000 ms bound; original `goto` omitted a timeout. Readiness remains 150,000 ms from the original start; PNG 15,000 ms; failure screenshot 5,000 ms; terminal read and settle 2,500 ms. Health/pair bounds remain 90,000/390,000 ms, caller cleanup 5,000 ms, and the separately owned supervisor TERM/KILL bounds 5,000 ms each. Zero retries are introduced. The canonical whole-capture callback is bounded more tightly than the original screenshot-only call, and observers/setup consume the same original budget. Its pre-entry exhausted-budget refusal is also stricter than the original do/while first observation. Distinct source/browser/containment clocks cannot be substituted for each other.

Original PNG retention precedes census; original result persistence precedes close. Actual page closure then original held release, passive finalization, integrity/pending checks, timely final persistence and the canonical next-page conjunction remain the integration order. The source checks perform none of those operations. The original diagnostic screenshot is exactly `page.screenshot({ timeout: 5000 })`; no `fullPage:true` promise exists. The canonical error-path terminal read is an added treatment; selected B0 had no unconditional original turnover-terminal branch.

No new live operation after a pending or late timeout remains a required production invariant. The separately identified caller diagnostic-loop F1 has its own exact reviewed source repair and actual root74 receipt above; the inert extraction does not acquire that repair's ownership or establish the full production invariant. A successful cleanup or later receipt cannot erase original failure, create a retry, or qualify a page.

Full 1C context/page/original-clock/PNG-retention/cleanup integration, 2C actual raw/public/server joins, 3A same-caller production construction and record schemas, and 4 runtime acquisition/witnesses remain open. Real held request/prayer identities, source-known CSS/generation expectations, integration of the received R0040 retained-descriptor/original-clock/held contract, runtime/profile/argv/common-lock and initial/terminal witnesses, and native/physical/experiential/human/owner/RLGWO acceptance also remain open. Historical helper and protocol source results retain their original subjects. Existing caller/protocol/page helpers and R0040's PNG decoder retain sole ownership; no competing controller, decoder or execution route is added. No product-owned bytes were changed, so this increment provides no new scene, transition or visual-fidelity observation.
