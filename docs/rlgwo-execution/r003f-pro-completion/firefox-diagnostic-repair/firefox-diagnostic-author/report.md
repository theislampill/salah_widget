# R003F Firefox diagnostic loop repair — author handback

Report state: FINAL

Disposition: isolated two-file repair authored and verified; return to root for independent exact-source review. No canonical application, publication, hosted qualification, native qualification or closure is claimed.

## Scope and received basis

The accepted plan (`29c594cbce53b740681e1d06446bd4245d8fb1d520cbf0778b7e0f79ed7f6ed8`), binding packet (`3608065527a79dc5a73bad8daa47f7c0f85dc2285aba6280014aa49619d03ea9`) and independent plan review (`716211315fa354c250afc79142db62873db8fcc4e97b8a899cfcddaaf36fb66c`) were read in full and matched their identities. The plan binds historical source base `99b8d8869bca88bcd4d442dd22334270e3f1bf77` / tree `d59cce690e70761fbcd64e3a8a47b15bcd56d5b2`; the read-only canonical checkout observed here is `448d2525bd76235dcb3219ce57a91aaa39ef849e` / tree `a2468df2c4af3df4446560cf773b6efc77e660ba`. All three specified source/test/fixture preimages match exactly.

The repository AGENTS and executing implementaudit spine were read. No nested AGENTS exists under the affected tools/tests paths. The implicit-state registry has no R003F or new-caller entry. The registered command has a 60-second bound. The existing test and fixture were read in full: their relative dependencies are exactly the five regular files copied into this small mirror. The original strict-rejection child process still resolves its modules from the mirrored test directory and passes.

Only `tools/qa/r003f/r003f-firefox-caller.cjs` and its existing `r003f-firefox-caller.test.cjs` are candidate changes. Fixture, subject JSON and health JSON remain read-only regular copies. The sole canonical run-root write was the pre-creation `RESOURCES-firefox-diagnostic-author.md` declaration. Root owns controllers, STATE, ROADMAP, custody, canonical source, index/refs, generated files, documentation/publication and closure. No controller or continuity receipt was created, invalidated or reverified.

## Exact repair

The only source edit is this line immediately before each invocation in the existing failureScreenshot/terminalRead loop:

```js
if(receipt.fatalReasons.length||pending.size)break;
```

Removing exactly that inserted 64-byte line reproduces every byte of the original caller. Thus shared `bounded()`, existing outer diagnostic admission, original error precedence, fixed 5000/2500 limits, all clocks and budgets, retention, close, release, finalization, integrity and outer teardown are unchanged. The guard breaks only the diagnostic loop.

The appended four controls run the actual mirrored caller through the unchanged inert fixture and memory sink. The malformed case replaces `o.value.png` with a function so the real returned envelope fails ownedSnapshot with `record-snapshot`; it does not rely on an ignored hook return or a merely false settled field. The pending case returns an unresolved promise and uses the real unchanged 5000 ms timer without mocks, fake timers, shortened cutoffs or retries.

## Exact candidate identities

| Path | Before bytes | Before SHA-256 | After bytes | After SHA-256 |
|---|---:|---|---:|---|
| `tools/qa/r003f/r003f-firefox-caller.cjs` | 44064 | `f488d6efaf36dcbe20baf4cd5325693d14d90c3c4291171addf0572250fc81f4` | 44128 | `abb542701e38f450eacdcdeab06539ef8a48fe6487fbf35ed18d864ff4a97e3c` |
| `tools/qa/r003f/r003f-firefox-caller.test.cjs` | 25302 | `4ebe82c52160e2c44dab52dca23f78cb6933112f26512d8137425846b7909787` | 32327 | `ad79545186a23e5fdb296e94153fe783fcb7c4879a526039545bd02c962f981c` |

The original test prefix is exactly 25,302 bytes, SHA-256 `4ebe82c52160e2c44dab52dca23f78cb6933112f26512d8137425846b7909787`, preserved byte for byte. TAP confirms its unchanged 70 names and outcomes in all three executions. The append is 7,025 bytes. There is no new registered instrument and no registry change.

Read-only dependencies:

| Path | Bytes | SHA-256 |
|---|---:|---|
| `tools/qa/r003f/r003f-firefox-caller-fixtures.cjs` | 12109 | `eb659f9fa4baeb851eba428726efa3ed988ac12ac8fcc04a217c6ec05de8d9b1` |
| `tools/qa/r003f/r003f-firefox-caller-subject.json` | 4136 | `afec1072f301a03f5eefb2f15257c61c16f68d5193cdb862efd392b2a6c870a8` |
| `tools/qa/r003f/r003f-firefox-health-fixture.json` | 7123 | `2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395` |

## Actual commands and results

Each execution used this exact registered argv from cwd `<author-mirror>`:

```sh
node --test --test-reporter=tap --test-concurrency=1 tools/qa/r003f/r003f-firefox-caller.test.cjs
```

A Python subprocess wrapper bounded each owned process group at 60 seconds and retained stdout/stderr as TAP plus a JSON receipt. No bound was reached; all groups exited normally. The wrapper exit is not the test verdict: the receipt records the actual Node exit below. No retry occurred.

| Stage / log stem | Actual tests | PASS | FAIL | Exit | Wall seconds |
|---|---:|---:|---:|---:|---:|
| `smoke-a-original70` | 70 | 70 | 0 | 0 | 0.880957 |
| `red-appended74-original-source` | 74 | 71 | 3 | 1 | 5.857178 |
| `green-enlarged74-repaired-source` | 74 | 74 | 0 | 0 | 5.819071 |

All three runs have zero cancelled, skipped and todo tests. Smoke A was completed before either source or test mutation. RED used unchanged caller `f488d6efaf36dcbe20baf4cd5325693d14d90c3c4291171addf0572250fc81f4` plus the final appended test bytes; GREEN used repaired caller `abb542701e38f450eacdcdeab06539ef8a48fe6487fbf35ed18d864ff4a97e3c` with the exact same test bytes. Source/test/dependency identities were checked before and after each command. The original 70 all passed in RED; the separate positive DG-04 already passed there. The three RED failures occurred at the decisive terminal-read count (actual 1, expected 0), after the fatal-reason, original-error and cleanup assertions passed. No other test failure occurred.

| Log | Bytes | SHA-256 |
|---|---:|---|
| `evidence/smoke-a-original70.tap` | 14923 | `f853d5eb2d51ee21e403a380a68f98d399ff35a36ab1b42ea8e2544d3b4c6b5e` |
| `evidence/red-appended74-original-source.tap` | 21965 | `69f77b2a5aacd7b5a10959ad3e220e7ae55a8b8192647479d94942d6de4df43a` |
| `evidence/green-enlarged74-repaired-source.tap` | 19477 | `c01a7937dcb0ac524c9a16a6791ebdd398cb1783a9e076170d56aac0962da62e` |

## Diagnostic observations

| Control | RED → GREEN | Terminal reads | Pages created | Fatal evidence retained |
|---|---|---|---|---|
| DG-01 settled-late screenshot | FAIL → PASS | 1 → 0 | 1 → 1 | operation-deadline, unchanged deadline |
| DG-02 unresolved screenshot | FAIL → PASS | 1 → 0 | 1 → 1 | pending-operation + operation-deadline; still pending after cleanup |
| DG-03 malformed settled snapshot | FAIL → PASS | 1 → 0 | 1 → 1 | record-snapshot from the actual non-data value |
| DG-04 ordinary settled screenshot rejection | PASS → PASS | 1 → 1 | 2 → 2 | no fatal reasons; terminal read remains before cleanup |

The real pending control measured 5028.578586 ms in RED and 5023.980918 ms in GREEN; its synthetic source clock stayed 1000. The late case advanced only the fixture source clock by 5001 ms and ended at 6001. The malformed and ordinary cases retained source clock 1000. Screenshot timeout arguments remain 5000, and the positive terminal-read argument remains 2500.

Each fatal case retains exactly one original ordinary capture error (`Error: controlled original capture failure`), one page, no second page, and one each of close, release, finalization and outer teardown. Cleanup order is screenshot, close, release, finalize, after-page integrity, teardown; no terminal read remains between them. Original/final page evidence and final caller evidence are acknowledged by the synthetic memory sink. The receipt stays FAIL_SOURCE_CONTROL. The ordinary settled counterpart retains the original capture failure and overall FAIL_SOURCE_CONTROL, completes the allowed terminal read, cleans up the first page before admitting page two, and has no fatal reasons.

Every new control explicitly checks `nativeQualified=false`, `GF0Satisfied=false`, `productionAdapter=BLOCKED`, `wrapperProcessQualification=NOT_ESTABLISHED`, `lockReleased=false`, `durableCustody=false`, and the teardown response’s unestablished process-exit/lock-release fields. Passing tests do not promote synthetic cleanup attempts into native process or lock evidence. Complete retained traces/counters are in both TAP logs and `evidence/diagnostic-observations.json`.

## Frozen handback and remaining authority

The two-file patch is `diagnostic-repair.patch`, 8462 bytes, SHA-256 `b97319306c87ae3aa450c685a9c6a125b1d551913c44c3cff63eab5fb9b2c6e8`. `evidence/source-only.patch` isolates the one-line owner change. `evidence/freeze.json` records all bindings, command receipts, unchanged dependencies and prefix proof. `evidence/preimages/` retains both before files. `evidence/report-partial.md` retains the initial PARTIAL report. The candidate files and retained evidence are made read-only after verification.

The earlier root probe, published-source-red.tap/json, accepted plan/bindings and review remain at `../firefox-diagnostic-boundary/` and were not modified. The existing probe and published RED TAP still match their accepted hashes. Canonical source and test remain byte-identical to their preimages; canonical status was clean during final verification. No index/ref/registry/product/generator/browser/server/native/external/GitHub operation or additional agent occurred. No full registered-population qualification was attempted in this small mirror.

Root must independently review these exact source/test bytes, then decide canonical acceptance/publication and execute the new exact-subject full hosted gate. Prior hosted evidence does not qualify these future bytes. Production Firefox, native runtime/stream/held-time joins, physical/human/owner acceptance and overall R003F closure remain outside this handback.

Suggested commit subject for root after independent acceptance: `fix(qa): stop Firefox diagnostics after fatal uncertainty`.
