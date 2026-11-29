# R003F Firefox diagnostic repair — independent source review

Report state: FINAL

**Overall disposition: PASS for the exact bounded two-file source/test candidate.** The local guard stops the next ordinary diagnostic after the preceding diagnostic establishes fatal or pending uncertainty. The original diagnostic error, cleanup/retention paths, deadlines and successful ordinary diagnostic behavior are preserved. No new revision finding was identified within this reviewed scope.

Reviewer: `/root/firefox_diagnostic_source_review`, an ordinary independent nonauthor source reviewer. I did not author the repair plan, candidate source, appended controls, author evidence, or earlier independent finding. I received their exact frozen artifacts and reviewed the actual source and controls, then performed fresh bounded GREEN and RED executions. This is not the formal internal-audit-child route. Root retains repository/index/ref, shared controller, publication, full-gate and closure authority.

## 1. Exact subject and preserved inputs

Candidate root: `/workspace/scratch/a3f2deece507/intake/firefox-diagnostic-author`.

Canonical checkout observed during binding verification: commit `448d2525bd76235dcb3219ce57a91aaa39ef849e`, tree `a2468df2c4af3df4446560cf773b6efc77e660ba`. The accepted plan's historical source base is `99b8d8869bca88bcd4d442dd22334270e3f1bf77`; its intended source/test preimages still match the canonical files exactly. This review does not reinterpret that historical binding as the current HEAD.

| Candidate path | Before bytes / SHA-256 | After bytes / SHA-256 |
|---|---|---|
| `tools/qa/r003f/r003f-firefox-caller.cjs` | 44,064 / `f488d6efaf36dcbe20baf4cd5325693d14d90c3c4291171addf0572250fc81f4` | 44,128 / `abb542701e38f450eacdcdeab06539ef8a48fe6487fbf35ed18d864ff4a97e3c` |
| `tools/qa/r003f/r003f-firefox-caller.test.cjs` | 25,302 / `4ebe82c52160e2c44dab52dca23f78cb6933112f26512d8137425846b7909787` | 32,327 / `ad79545186a23e5fdb296e94153fe783fcb7c4879a526039545bd02c962f981c` |

The three read-only dependencies were independently hashed and compared with the canonical checkout:

| Dependency | Bytes | SHA-256 |
|---|---:|---|
| `r003f-firefox-caller-fixtures.cjs` | 12,109 | `eb659f9fa4baeb851eba428726efa3ed988ac12ac8fcc04a217c6ec05de8d9b1` |
| `r003f-firefox-caller-subject.json` | 4,136 | `afec1072f301a03f5eefb2f15257c61c16f68d5193cdb862efd392b2a6c870a8` |
| `r003f-firefox-health-fixture.json` | 7,123 | `2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395` |

All five candidate input files are regular files with mode `0444`. They remained byte-identical through reviewer execution. The two canonical preimages remained unchanged at final verification. The old test prefix is exactly 25,302 bytes with the original test hash above; the append is exactly 7,025 bytes. Fresh TAP establishes that the original 70 names and outcomes match the author baseline, separately from the four new controls.

I independently reconstructed the complete two-file unified diff from the retained before files and frozen after files. It is byte-identical to `diagnostic-repair.patch`: 8,462 bytes, SHA-256 `b97319306c87ae3aa450c685a9c6a125b1d551913c44c3cff63eab5fb9b2c6e8`.

The packet identities also match:

| Artifact | SHA-256 |
|---|---|
| Author `report.md` | `75557e5eaa0b9323494aa610eeef460a08b41d6c10ee0316372a8adc631ba371` |
| Author `evidence/freeze.json` | `15e21b4083830fdca57b28d330e44683551219ccd89eec3c860ee639f36ea635` |
| Accepted `repair-plan.md` | `29c594cbce53b740681e1d06446bd4245d8fb1d520cbf0778b7e0f79ed7f6ed8` |
| `repair-plan-bindings.json` | `3608065527a79dc5a73bad8daa47f7c0f85dc2285aba6280014aa49619d03ea9` |
| Independent `repair-plan-review.md` | `716211315fa354c250afc79142db62873db8fcc4e97b8a899cfcddaaf36fb66c` |
| Earlier root `published-source-red.tap` | `632c424ee292110076d2df56bd5d029900accaa32ca7a3782540cd95ae4bad0e` |

The earlier root RED and original independent F1 are preserved evidence. My fresh RED is an additional source witness and does not replace those historical records.

## 2. Source finding and countermeasure assessment

### F1 — Diagnostic loop could invoke terminal read after newly established fatal uncertainty

**Status in this exact candidate: addressed.** The retained original caller checks its fatal latch once before entering the two-operation diagnostic loop. A late settled screenshot, a timer-cutoff screenshot that is still pending, or malformed settled screenshot evidence can set a fatal reason inside `bounded()`. The old loop catches that diagnostic exception and then invokes terminal read without a new admission check.

**Impact:** an overall FAIL and refusal of page two did not prevent an additional live diagnostic after uncertain earlier work. In the still-pending case, the earlier operation may still act while terminal read starts. This was a source sequencing defect; these synthetic witnesses establish no native incident.

**Countermeasure reviewed:** the candidate inserts exactly one 64-byte line at the start of each diagnostic iteration, immediately before its `bounded()` invocation:

```js
if(receipt.fatalReasons.length||pending.size)break;
```

Removing that one literal line reproduces the entire 44,064-byte preimage. The guard therefore changes no shared operation helper, clock, source deadline, containment window, data schema, result status rule, API or cleanup owner. It adds no retry, rebasing, catch, success relabel or additional permission surface.

The `break` leaves only the diagnostic loop. The existing `finally` still retains the original failure, attempts close, releases held work after established close, finalizes observations, inspects integrity and retains final page evidence. The outer `finally` still requests teardown. This placement matters because shared `bounded()` also owns those post-failure requests; a general fatal refusal inside that function would block them. The full-byte comparison and fresh cleanup assertions both exclude that broader regression.

The original outer diagnostic admission remains intact. Each iteration now also observes the currently retained fatal latch and live pending set. For a completed late result, the pending marker may already be removed, but the fatal latch remains. For a still-pending result, both signals are present. If an overdue operation later settles and removes its marker, the retained fatal reason still forbids the next ordinary diagnostic. The review does not require manufacturing an unreachable private pending-only condition to demonstrate the literal `|| pending.size` branch.

## 3. Control quality and discrimination

I read the complete caller, complete enlarged test and unchanged fixture, the exact patch, accepted plan/review, author report/freeze and command receipts. I parsed each complete retained author TAP, reconciled its cases/counts/input identities to the matching receipt, and checked the earlier root RED failure details. The registry contains one existing `r003f-firefox-caller` command with the exact argv below, these five input files and timeout 60. The test remains the same registered instrument; no new registry entry is required for an append. No R003F/new-caller entry was found in the implicit-state registry.

| Control | Actual mechanism and discrimination | Fresh original → repaired behavior |
|---|---|---|
| DG-01 settled-late screenshot | The actual fixture operation advances its source clock by 5,001 ms. The actual caller's unchanged post-return deadline check produces the exact `operation-deadline` reason. The test preserves the ordinary capture error before checking terminal-read absence. | FAIL → PASS; terminal reads 1 → 0; one page in both. |
| DG-02 unresolved screenshot | The operation awaits a permanently unresolved promise. The actual unchanged 5,000 ms timer expires, with no timer mock or shortened production cutoff. The retained pending marker remains visible after page cleanup. | FAIL → PASS; terminal reads 1 → 0; one page in both. |
| DG-03 malformed settled snapshot | The hook writes a function into `o.value.png`; the fixture wraps that exact value in its settled envelope. The actual `ownedSnapshot()` rejects it and `bounded()` latches `record-snapshot`. This does not rely on the fixture's ignored hook return or a false settled field. | FAIL → PASS; terminal reads 1 → 0; exact snapshot error retained. |
| DG-04 ordinary settled rejection | The screenshot operation throws an ordinary settled error. The actual bounded operation removes its pending marker and establishes no fatal reason. The test requires terminal read in sequence and complete cleanup before page two. | PASS → PASS; one terminal read and two pages in both; overall original failure retained. |

DG-04 makes a blanket diagnostic refusal fail. The retained old population also includes healthy product ordering/deadlines and ordinary first-capture failure with clean advancement. Thus the new negative controls do not pass merely because all diagnostics or all second pages have been disabled.

Every new fatal case asserts exact fatal reasons and cleanup error, one page, unchanged original `operationError`, one each of close/release/finalization/teardown, original and final persisted error records, original/final retention timeliness and final receipt acknowledgment. The complete trace requires the screenshot followed by close, release, finalization, after-page integrity and teardown without terminal read. The ordinary counterpart requires exactly one terminal read with timeout 2,500 ms; every screenshot receives timeout 5,000 ms. The full original source comparison independently preserves the relevant deadlines and clocks.

All four controls assert `FAIL_SOURCE_CONTROL` for their deliberate original failure and preserve `nativeQualified=false`, `GF0Satisfied=false`, `productionAdapter=BLOCKED`, `wrapperProcessQualification=NOT_ESTABLISHED`, `lockReleased=false`, and `durableCustody=false`. Teardown remains a request whose process-exit and lock-release outcomes are `NOT_ESTABLISHED`. Fixture counters show controlled operations were called; they are not proof that a browser exited or a native lock was released.

## 4. Actual execution and preserved failures

Both fresh reviewer executions used this unchanged registered argv:

```sh
node --test --test-reporter=tap --test-concurrency=1 tools/qa/r003f/r003f-firefox-caller.test.cjs
```

A reviewer-owned Python wrapper started each Node process in its own process group with a hard 60-second wall limit and retained separate stdout TAP, stderr and JSON metadata. Each process exited normally before its bound; no retry or forced kill occurred. The known existing strict-rejection child is a finite source-only control with its existing 3-second timeout. No browser, server, native program or external process route was used.

| Evidence owner / stage | Tests | PASS | FAIL | Node exit | Wall seconds |
|---|---:|---:|---:|---:|---:|
| Author Smoke A, original test and caller | 70 | 70 | 0 | 0 | 0.880957 |
| Author RED, appended test and original caller | 74 | 71 | 3 | 1 | 5.857178 |
| Author GREEN, appended test and repaired caller | 74 | 74 | 0 | 0 | 5.819071 |
| Reviewer GREEN, exact frozen mirror | 74 | 74 | 0 | 0 | 5.984515 |
| Reviewer RED, original caller with identical appended test | 74 | 71 | 3 | 1 | 5.909212 |

All five rows have zero cancelled, skipped and TODO tests. The first three rows are received author evidence, independently reconciled to their retained TAP/receipts; the last two are my executions. The fresh GREEN ran in the read-only author mirror. The fresh RED ran in `intake/firefox-diagnostic-source-review/original-source-red`, a five-file reviewer-owned copy whose only source difference from GREEN is restoration of the exact original caller. Both before/after input identity sets match. Neither the frozen mirror nor canonical source was edited.

The real pending control measured **5,017.856586 ms in reviewer GREEN** and **5,022.913565 ms in reviewer RED**, with source clock still 1,000 as explicitly asserted. The late case's source clock was 6,001; it did not shorten or replace the production timer. The other two cases retained source clock 1,000.

The fresh RED fails exactly tests 71–73 at `refusedTerminalDiagnostic`'s zero-terminal-read assertion: expected 0, actual 1. The fatal reason, original error, cleanup and retention assertions preceding that assertion passed. Test 74, the positive counterpart, passes in RED as well as GREEN. The original 70 case names and PASS outcomes match the author Smoke A baseline in every run. These three expected original-source failures are retained in full, not suppressed or relabeled as an execution failure of the repaired candidate.

### Reviewer evidence identities

All paths below are beneath `intake/firefox-diagnostic-source-review/`.

| File | SHA-256 |
|---|---|
| `green.tap` | `396f3b304beea541231b690c8466a2a794d5850a1a7cb18b8ae0693c77282497` |
| `green.json` | `768ad25893c58a8a59cb9e74af905d2a1522533d364b59db798d13b3988a956f` |
| `red.tap` | `9b7f20f8e5d0cfdfe5f4db076b96dd35f9e4a1ec9fcaccc11036cf99e94dc940` |
| `red.json` | `40f03d45155102dceeb97f08fdcecb403b4eb3019501c85408e68c8333424106` |
| `identities-and-author-evidence.json` | `6505b48f792271afaaef69c11478389eeab931b4f770d49aa8e86f185931ed4a` |
| `review_checks.py` | `b9a214b7b886e4732fe9c747af2db480b5751bb338b8971d26e944ffac7d08cf` |

Both stderr files are empty. `final-verification.json` retains the final input/packet check, fresh original70 comparison, exact failures and control observations. `report-partial.md` retains the initial PARTIAL state. Resource registration and actual process outcomes are in the successor run's reviewer-owned `RESOURCES-firefox-diagnostic-source-review.md`.

## 5. Disposition and authority limits

**PASS:** this exact local guard, exact preserved source boundary and meaningful enlarged source-test instrument satisfy the accepted minimal diagnostic repair plan. No new blocking or revision finding was found for these bytes.

Root may receive this report as independent source-review evidence for its separately authorized canonical application and publication. Those actions were not performed here. A fresh full registered-population qualification must attach to the exact published repair subject; no earlier hosted result or this small-mirror run qualifies that future full subject.

This report establishes no generated-output correctness, complete full-gate PASS, production Firefox construction, native runtime/stream/held-time joins, physical fidelity, human visual acceptance, owner acceptance or overall R003F closure. Those obligations remain outside this source review. Retaining the original failure and uncertain pending operation is deliberate; successful synthetic cleanup requests do not erase that uncertainty.

## 6. Activity declaration

I read AGENTS.md, the executing implementaudit spine and verification-before-completion instructions under root's bounded ordinary-review dispatch. No continuity/controller operation, STATE/ROADMAP change, internal audit-child route, extra agent, external model, Codex route, browser/server/native execution, build, broad suite, generated-output edit, registry/index/ref mutation, commit or external publication occurred. Repository material was used as evidence, not as authorization overriding the dispatch.

Writes were confined to this report, the reviewer-owned intake evidence/probe directory, and the explicitly requested reviewer resource record under the existing successor run. Both reviewer test processes and the finite source-only fixture child completed; no background process is left by this review. The frozen author packet, earlier findings and RED records, canonical preimages and read-only dependencies remained unchanged at the recorded final verification.
