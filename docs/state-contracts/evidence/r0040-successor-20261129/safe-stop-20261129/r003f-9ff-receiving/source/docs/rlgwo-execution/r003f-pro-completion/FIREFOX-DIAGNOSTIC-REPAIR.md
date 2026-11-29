# R003F Firefox diagnostic repair — exact source and evidence

**The exact diagnostic guard has passed independent source review and root's selected registered caller command.** This record is prepared for publication on `pro/successor-r003f-20261129` under [issue #140](https://github.com/theislampill/salah_widget/issues/140). Root owns final packet receiving and publication, and assigns the publication commit identity. This preparation record claims no completed publication or new full hosted qualification.

## Scope and source identities

The canonical preimage is commit `448d2525bd76235dcb3219ce57a91aaa39ef849e`, tree `a2468df2c4af3df4446560cf773b6efc77e660ba`. The accepted plan's earlier `99b8d8869bca88bcd4d442dd22334270e3f1bf77` binding is preserved as historical context; its two relevant preimages match this canonical base exactly.

| Canonical path | Before: bytes / SHA-256 | Reviewed after: bytes / SHA-256 |
|---|---|---|
| [Caller](../../../tools/qa/r003f/r003f-firefox-caller.cjs) | 44,064 / `f488d6efaf36dcbe20baf4cd5325693d14d90c3c4291171addf0572250fc81f4` | 44,128 / `abb542701e38f450eacdcdeab06539ef8a48fe6487fbf35ed18d864ff4a97e3c` |
| [Existing caller test](../../../tools/qa/r003f/r003f-firefox-caller.test.cjs) | 25,302 / `4ebe82c52160e2c44dab52dca23f78cb6933112f26512d8137425846b7909787` | 32,327 / `ad79545186a23e5fdb296e94153fe783fcb7c4879a526039545bd02c962f981c` |

The source change is one 64-byte line, including indentation and newline, immediately before each invocation in the existing diagnostic loop:

```js
if(receipt.fatalReasons.length||pending.size)break;
```

Removing that line reproduces the entire source preimage. The test preserves its original 25,302-byte, 70-control prefix and appends 7,025 bytes containing four controls. The fixture, subject JSON, health fixture and registration remain unchanged. The source pair is retained only at its two canonical paths; the evidence tree introduces no new executable test instrument.

## Actual failure and reviewed repair

The original caller checked fatal state before entering the `failureScreenshot` / `terminalRead` loop. A screenshot could then establish fatal deadline or snapshot uncertainty, or remain pending after its real timer cutoff, while the loop still invoked the terminal read. Root's original two-case probe returned **0 PASS / 2 FAIL** against the unchanged caller. Its complete [RED TAP](firefox-diagnostic-repair/firefox-diagnostic-boundary/published-source-red.tap) and [receipt](firefox-diagnostic-repair/firefox-diagnostic-boundary/published-source-red.json) remain retained.

The local per-iteration guard stops that next ordinary diagnostic. It leaves shared `bounded()`, original error precedence, the 5,000/2,500 ms diagnostic deadlines, clocks, retention and cleanup owners unchanged. Breaking the diagnostic loop still enters the existing close, release, finalization, integrity and teardown paths. Synthetic cleanup requests establish neither process exit nor lock release.

| Appended control | Original caller → repaired caller | Discrimination |
|---|---|---|
| Settled screenshot after deadline | FAIL → PASS; terminal reads 1 → 0 | Retains the actual `operation-deadline` reason and original capture error. |
| Still-pending screenshot at real 5,000 ms cutoff | FAIL → PASS; terminal reads 1 → 0 | Retains pending/deadline uncertainty without shortening or mocking the timer. |
| Malformed settled screenshot snapshot | FAIL → PASS; terminal reads 1 → 0 | Reaches the actual `record-snapshot` rejection. |
| Ordinary settled screenshot rejection | PASS → PASS; terminal reads 1 → 1 | Preserves permitted terminal-read order and clean advancement to page two; defeats a blanket diagnostic refusal. |

The complete [accepted plan](firefox-diagnostic-repair/firefox-diagnostic-boundary/repair-plan.md), [bindings](firefox-diagnostic-repair/firefox-diagnostic-boundary/repair-plan-bindings.json), [independent plan review](firefox-diagnostic-repair/firefox-diagnostic-boundary/repair-plan-review.md), [author report](firefox-diagnostic-repair/firefox-diagnostic-author/report.md), [author freeze](firefox-diagnostic-repair/firefox-diagnostic-author/evidence/freeze.json) and [independent source review](firefox-diagnostic-repair/firefox-diagnostic-source-review.md) preserve the exact scope, reasoning, controls, original findings and authority limits. They are complete historical records. Statements about pending review or unchanged canonical source describe their respective recording times.

## Recorded executions and registered receiving

| Owner / stage | Tests | PASS | FAIL | Exit | Wall seconds | Complete evidence |
|---|---:|---:|---:|---:|---:|---|
| Root original RED | 2 | 0 | 2 | 1 | 5.31 | [TAP](firefox-diagnostic-repair/firefox-diagnostic-boundary/published-source-red.tap) · [receipt](firefox-diagnostic-repair/firefox-diagnostic-boundary/published-source-red.json) |
| Author original baseline | 70 | 70 | 0 | 0 | 0.880957 | [TAP](firefox-diagnostic-repair/firefox-diagnostic-author/evidence/smoke-a-original70.tap) · [receipt](firefox-diagnostic-repair/firefox-diagnostic-author/evidence/smoke-a-original70.json) |
| Author enlarged RED | 74 | 71 | 3 | 1 | 5.857178 | [TAP](firefox-diagnostic-repair/firefox-diagnostic-author/evidence/red-appended74-original-source.tap) · [receipt](firefox-diagnostic-repair/firefox-diagnostic-author/evidence/red-appended74-original-source.json) |
| Author repaired GREEN | 74 | 74 | 0 | 0 | 5.819071 | [TAP](firefox-diagnostic-repair/firefox-diagnostic-author/evidence/green-enlarged74-repaired-source.tap) · [receipt](firefox-diagnostic-repair/firefox-diagnostic-author/evidence/green-enlarged74-repaired-source.json) |
| Independent reviewer GREEN | 74 | 74 | 0 | 0 | 5.984515 | [TAP](firefox-diagnostic-repair/firefox-diagnostic-source-review/green.tap) · [receipt](firefox-diagnostic-repair/firefox-diagnostic-source-review/green.json) |
| Independent reviewer RED | 74 | 71 | 3 | 1 | 5.909212 | [TAP](firefox-diagnostic-repair/firefox-diagnostic-source-review/red.tap) · [receipt](firefox-diagnostic-repair/firefox-diagnostic-source-review/red.json) |
| Root canonical selected registered command | 74 | 74 | 0 | 0 | 6.032764 | [TAP](firefox-diagnostic-repair/firefox-diagnostic-canonical-registration/r003f-firefox-caller.tap) · [results](firefox-diagnostic-repair/firefox-diagnostic-canonical-registration/results.json) |

All rows have zero cancelled, skipped and TODO tests. In both enlarged RED executions, the failures are exactly tests 71–73: terminal-read count 1 where 0 is required. Test 74 already passes in RED, and the original 70 names and PASS outcomes remain unchanged. The [full author observations](firefox-diagnostic-repair/firefox-diagnostic-author/evidence/diagnostic-observations.json), [reviewer bindings](firefox-diagnostic-repair/firefox-diagnostic-source-review/identities-and-author-evidence.json) and [final reviewer verification](firefox-diagnostic-repair/firefox-diagnostic-source-review/final-verification.json) preserve the detailed trace and input comparisons.

The registered receipt's literal verdict is **`PASS`**, with `sourceUnchanged: true` and `setupErrors: []`. It identifies canonical HEAD/tree above plus exactly the two reviewed working-overlay hashes. Its one selected command was:

```sh
node --test --test-reporter=tap --test-concurrency=1 tools/qa/r003f/r003f-firefox-caller.test.cjs
```

The runner's registration census covers the whole tree; only this selected command executed, under its 60-second bound. This establishes the selected registered result, not a new full registered-population qualification. No build, browser, native run or suite was executed to prepare this documentation packet.

## Portability and remaining obligations

The [transcription manifest](firefox-diagnostic-repair/transcription-manifest.json) records every retained original and portable byte count, SHA-256 and Git blob identity, plus every exact root substitution and its occurrence count. Already portable files are byte-identical. Transcribed reports and receipts retain all remaining bytes, including historical newlines, recorded failures and original input hashes. The canonical log is retained byte-identically as `.tap`; its receipt's original `.log` field is preserved. The manifest explicitly lists the original helper/probe/diff/preimage/partial/empty-stderr artifacts not republished in this compact packet.

The earlier [run 46257762450](https://github.com/theislampill/salah_widget/actions/runs/46257762450) remains bound to activation `1b985855c5d4b770c1b74b935610be836e103ac8`, tree `168393de005b7c43d118c77059bda394a25326c9`: **`PASS_WITH_DECLARED_FAILURES (10)`**, 89 terminal groups, 84 PASS and five declared groups, zero FAIL/INCOMPLETE. Its [full receiving report](SOURCE-GATE-1b985855.md) and [exact census](SOURCE-GATE-1b985855.json) remain separate historical evidence. That result does not qualify this new repair, and no historical failure or denominator is rescored.

A fresh full hosted qualification must attach to the exact published repair subject. Production Firefox construction, route/body/public/raw and held-response admission, initial supervision witnesses, native runtime/stream/held-time joins, physical fidelity, human visual acceptance, reserved owner decisions and overall R003F closure remain open. The deliberately failing source controls still report `FAIL_SOURCE_CONTROL`, `nativeQualified=false`, `GF0Satisfied=false`, `productionAdapter=BLOCKED`, unestablished wrapper/process qualification, `lockReleased=false` and `durableCustody=false`. Source acceptance grants no native or owner acceptance. [STATUS.md](STATUS.md) retains the wider contractual frontier.
