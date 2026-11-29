# R003F Firefox protocol source — independent implementation review

Report state: FINAL. Reviewer: `/root/protocol_review`. Subject: the frozen cell 2A/2B packet authored under `intake/firefox-protocol-source/` for R003F / issue #140.

## Disposition

**GAP for acceptance of the current source projector.** The exact submitted suite reproduces **89 tests / 89 PASS / 0 FAIL**, and the source custody, raw-retention controls, boundedness and explicit authority limits are substantial. Three additional, small controls nevertheless produce an incorrect `complete: true` result: an execution-context event naming an unknown frame, a worker-directed command, and a reentrant monotonic receipt-clock callback that creates duplicate record ordinals. Each counterexample retains its raw data and keeps the native/runtime/process/durable flags false. These are defects in the claimed source-completeness boundary; they are not evidence of native execution or an issued page permit.

**PASS for the verified packet identities, the reproduced submitted controls and the narrow public-logger source seam.** That limited PASS does not accept the projector despite the counterexamples. Correct the source, preserve these failed controls and freeze a new packet for independent receiving before treating the component as an accepted source increment. Do not edit or relabel this frozen packet to erase its failure history.

This is ordinary non-author source review, not a formal `audit-assess` route, a blind review, canonical maintainer receiving, native qualification, owner acceptance or closure authority. The reviewer received the common parent task context and inspected the actual source separately from its author. The supplied prior plan review established the available source cells; it was not reused as approval of this implementation.

## Exact subject and evidence bindings

All following identities were independently recomputed from actual bytes. The plan, plan binding and plan review match the task's supplied identities.

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| Author `FINAL.md` | 16,738 | `e880659e2b297a7b85e964739f672d7c1f61d223246d899cb4d8a2fec1726ee2` |
| `firefox-adapter-plan.md` | 28,187 | `4c762384a9452958769bf56829fb8aa955936874dd2068db22002f9f70781b1e` |
| `firefox-adapter-bindings.json` | 15,172 | `31a72a3c50b18e1e33daff18ef7a13eef6665276a006d0d9febc02e6f4e139f0` |
| `firefox-adapter-plan-review.md` | 23,277 | `cdc5108c1501332e35aadc35c68d594d20735c7075926d172ac5ae33565f7646` |
| `r003f-firefox-protocol.cjs` | 29,843 | `307ee6973a55fe3e8831cd52b248c1f28f8f2387f372f33bcabc5fc3c5b9d2d5` |
| `r003f-firefox-protocol-fixtures.cjs` | 2,944 | `b6089dfdbd26bf2b135ae1b8cd9e93ef5625f8b6955855b26fcbdfc689f112e1` |
| `r003f-firefox-protocol.test.cjs` | 30,573 | `fe5a8d91477b91b93e8f5b8fd4158a7556eda32fdae3a9de357b074a34c94f51` |
| `r003f-firefox-protocol-bindings.json` | 5,666 | `7a4cb5905cd65fc6c542a64608f4a44358d956286064829d8a94d5c39352fad1` |
| `source-inventory.json` | 810 | `9c0be9d128566f435ea3fe1bef2ae093ace6cb08ebdc0f953a401f42648744c1` |

The source verification receipt, `firefox-protocol-source-review-evidence/binding-review.json`, is 18,159 bytes, SHA-256 `1ef542eb0ef80ad6950f66fab2871d90ed1b0e9610d0437948e13c60125711a1`. Its 35 file checks all match. The eight submitted Playwright source spans match both their exact byte ranges and declared inclusive line ranges. The installed files were read as source only: core bundle 3,425,603 bytes / `9393fa79e1c67c74edc26b610d65a4f7ed73d345a762465cc88340a33a2454ac`; types 1,110,840 bytes / `6c688250f2b7061cec3a17ab8797671137b653f8c4e81a6df3190cb112a7579a`.

The exact source bridge accepts `isEnabled('protocol','verbose')` and calls `log` with literal direction prefix plus `JSON.stringify(message)`, empty args and empty hints. The public nonpersistent `launchServer` branch passes that bridge into launch, and FFConnection invokes it before send and receive dispatch. Ordinary launch omits that logger argument. The exact source also retains its specific startup retry. This review confirms that narrow static seam and does not infer ordinary-launch equivalence, a complete generic Logger, a single executed browser attempt, wire identity or an admitted runtime.

After the receiving run and adversarial controls, all four source/declaration files and author `FINAL.md` still match their frozen identities. This is recorded in `post-review-source-check.json`, SHA-256 `e481d00b82800046e63be688e95cb6d83f267c97070e9a2fc97a6c6bc36dc8a2`. No frozen source was rewritten.

## Concrete findings

### F1 — unknown execution-context frame is promoted to ordinary page evidence

**GAP.** `Runtime.executionContextCreated` is in the unconditional passive-event set at source lines 379–381. The main-frame ownership check is never applied to its actual `params.auxData.frameId`; at lines 497–498, membership in that passive set is enough to avoid a refusal. The narrow source contract says unknown frames and unsupported ownership must fail closed.

The independent control inserts this single event before the original close command in the otherwise unchanged 24-message literal fixture:

```json
{"sessionId":"session-A","method":"Runtime.executionContextCreated","params":{"executionContextId":"exec-foreign","auxData":{"frameId":"frame-unseen","name":""}}}
```

Only `frame-A` was attached. Actual output is `complete: true`, `rawMessages: 25`, `faults: []`; inserted ordinal 22 is classified `{ "kind": "page" }`. The exact foreign frame string remains in the raw record, so this is an incorrect projection decision, not raw-data omission.

This field is a real source ownership seam. In the pinned Playwright core, `_onExecutionContextCreated` reads `auxData.frameId`, looks it up in the frame manager, and returns early if unknown (lines 44871–44875). The unknown-frame behavior should therefore not be hidden by the new passive whitelist. The additional source excerpt is bound in `additional-source-spans.json`.

Required correction: validate the frame ownership carried by this admitted event against the observed, live supported frame, or explicitly classify/refuse the unsupported event. Keep its complete raw record. Do not fabricate a frame or infer ownership merely from the containing target session. A bounded known-frame control and this unknown-frame control should discriminate the correction; no runtime experiment is needed.

### F2 — worker-directed commands bypass the worker refusal

**GAP.** Worker detection exists only inside the received-event branch at lines 426–428. Commands other than `Page.navigate` and `Page.close` fall through the command branch at lines 409–425 and remain ordinary page records, including an observed `Page.sendMessageToWorker`.

The independent control inserts one command and its matching response before the original close:

```json
{"id":66,"sessionId":"session-A","method":"Page.sendMessageToWorker","params":{"frameId":"frame-A","workerId":"worker-unobserved","message":"{\"id\":1,\"method\":\"Runtime.enable\",\"params\":{}}"}}
{"id":66,"sessionId":"session-A","result":{}}
```

Actual output is `complete: true`, `rawMessages: 26`, `faults: []`; both inserted records are classified `page`. The worker owner is unobserved, and worker traffic is expressly outside the supported projection. The raw strings survive, but classification and completeness are incorrect.

This is an actual protocol command, not an invented spelling: the pinned `_onWorkerCreated` constructs an FFSession whose outbound messages call `Page.sendMessageToWorker` with `frameId`, `workerId` and serialized `message` (core lines 44982–44990). A normal full worker trace would already be refused by `Page.workerCreated`; the counterexample specifically proves that an unsupported worker-directed command with missing worker ownership can pass independently. It does not claim that a browser was observed producing this trace.

Required correction: recognize the worker-directed command and preserve its unsupported classification/refusal, with the matching response still exactly paired to it. Do not add general worker execution support or parse the nested message into invented page ownership. A small positive normal-command control and this refusal are sufficient for this defect.

### F3 — reentrant clock sampling creates duplicate owned ordinals without fault

**GAP.** The logger increments the closure-wide `ordinal` at lines 121–124, calls the injected `now` function through `stamp`, and later reads that shared counter when writing the retained record at lines 160–161. There is no reentrancy guard or locally captured ordinal. `project` trusts those retained ordinal values and does not refuse the resulting inconsistent ordinal sequence.

The independent control supplies one original clock function whose returned numbers strictly increase. When sampling the original `Network.requestWillBeSent` callback, that function calls the same logger once with an ordinary `Page.ready` event, then returns its next numeric time. Both synchronous callbacks return normally. The observed receipt times are exactly 101 through 125, and `clockValid` remains true.

Actual output nevertheless has `seen: 25`, `retained: 25`, only 24 unique ordinals, and this record sequence:

```text
1,2,3,4,5,6,7,8,9,10,11,12,14,14,15,16,17,18,19,20,21,22,23,24,25
```

The final projection is `complete: true` with no faults. Ordinal 13 is absent; ordinal 14 identifies two different raw messages. That contradicts the claimed owned ordinal and exact event-order attribution. The API accepts this clock function today; it does not enforce a non-reentrant input premise. This control does not establish that Node's built-in monotonic clock reenters. It establishes the incorrect completeness result for a currently admitted injected source-control clock.

Required correction: contain reentry with a permanent collector fault while preserving bounded raw evidence and original clock ownership. Capture callback-local identity before external clock code where appropriate; merely changing the number written after reentry is insufficient if it leaves record order ambiguous. Do not recover by substituting another clock, restarting the original clock or filtering the nested record. Retain a concise negative assertion for this exact accepted-input case.

## Independent control receipts

The submitted suite was executed once, unchanged, from its frozen directory with:

```sh
node --max-old-space-size=256 --test --test-reporter=tap --test-concurrency=1 r003f-firefox-protocol.test.cjs
```

The outer subprocess timeout was 60 seconds. Actual result: **89 tests / 89 PASS / 0 FAIL / 0 cancelled / 0 skipped / 0 todo**, exit 0, 3.79 seconds, empty stderr. `received-suite.tap` is 18,016 bytes, SHA-256 `286c856fcab3625751b723fb5dab2fed154281a67d53660880ec2996ed1eb908`; its invocation receipt is `received-suite.json`, SHA-256 `a8c11655d6005be5428042437a2a4eafa91a2115dc6083352608322e2ab174af`.

The independent mini-suite contains the unchanged positive fixture and exactly the three additional cases above. It uses the actual exported collector/projector, not a replacement implementation. It imports no Playwright or native producer and uses concise Boolean assertions. With the same 256 MiB heap and serial TAP settings, and a 20-second outer child timeout, its actual result is **4 tests / 1 PASS / 3 FAIL / 0 cancelled / 0 skipped / 0 todo**, exit 1, approximately 0.24 seconds, empty stderr. Each failure is `true !== false`, following an actual false-complete projection. The unchanged positive trace passes.

| Review artifact, under `firefox-protocol-source-review-evidence/` | Bytes | SHA-256 |
|---|---:|---|
| `adversarial.test.cjs` | 3,932 | `432669592fe7515bfd41c4a32c3f056bd510e592fc62a462461b1069b7fa50cc` |
| `adversarial.tap` | 5,235 | `fe9d0a009c02ee0b26d1795fbf791708a079f50c4fff7ce3550badace10410cf` |
| `adversarial.json` | 648 | `72eb57598b3c81c889cd1c42763a1fd67a556dd5cffd17a9d34b5c5ad6bfb81d` |
| `additional-source-spans.json` | 3,482 | `192d044d7d9a8cbcdc38c15fb9717fceb55aa5adc97153bbf1faf390b411eb17` |

The bound development receipts listed below remain received on their original subjects. The two initial SIGKILL receipts are **INCOMPLETE**, not behaviorally red or qualified tests. The subsequent concise run actually records 24 tests / 14 PASS / 10 FAIL; the later final bounds-red receipt records 25 tests / 14 PASS / 11 FAIL. The other bound stage results also match their retained TAP: entry 0/5 then 5/0; bounds green 25/0; projection red 25/49 then green 74/0; custody-schema red 79/10 then final green 89/0. The new review failures do not alter any of those denominators or subjects.

The author mutation manifest `9b496bb0141d7f8d04f51fc71ee04b23ac8741babdf69474e32aa5ae0260dbbd` was checked against actual final source and actual stored mutants. All five are exactly the declared one-site replacement; all five bound TAP files record one selected FAIL with incorrect `true` completeness. These were read and verified, not rerun. The author's four deterministic output declarations were read from their hash-verified `source-output-receipts.json` (`db1f630e88e997590e317dfd62bff541ad7f3f6fc79dae8e33fe699048a75e8d`); this review does not claim an additional recomputation of those four digest streams.

## Requirements that remain supported by this review

The implementation imports only Node crypto/util helpers. There is no launcher, process supervisor, PNG decoder, caller permit producer, lock owner or canonical admission import. The fake launchServer/connect objects are confined to a test. The declared public seam remains pinned to Playwright 1.62.1 and the exact static sources above.

Raw input strings are primitive-owned; parsing produces new frozen data. Source inputs, selection and sink acknowledgment values use descriptor snapshots instead of rereading mutable property values. Malformed or nonobject JSON, duplicate keys including escaped equivalent keys, nonfinite numeric conversion, wrong logger envelopes and parser-depth/node excess remain visible faults. Clock exceptions, reversals and nonfinite values latch permanently in the reproduced submitted controls. The reentry defect in F3 is additional to, and does not erase, those successes.

The byte/event budgets are finite and literal: 16 MiB per raw message, 32 MiB per selected page, 64 MiB per attempt; 4,096 page records, 8,192 attempt callbacks; two selected pages, two pending attachments and 128 events of attachment/response lag; depth 64 and 65,536 parsed nodes; a 1,000 ms sink window and 128 retained projection-fault details. The submitted controls exercise exact message/attempt-byte boundaries, exact page/attempt event boundaries, overflow, page-byte excess and the complete 13,076,452-character base64 field corresponding to the declared 9,807,339-byte body size. These are source-sized controls, not proof that all future native bodies or PNGs fit. Raw bounds also do not bound the library's prior string allocation, all JavaScript heap, or arbitrary synchronous callback execution.

Command/response pairing preserves exact IDs and root absent/empty session forms without erasing the raw distinction. Context/page target/session joins use recorded IDs rather than URLs or counts. The submitted attach-before-response and attach-after-response cases pass; missing, duplicate and unmatched relationships fail. The supported main-frame navigation sequence preserves about:blank separately and uses actual navigation commit attribution for DCL/load without inventing lifecycle navigation IDs. The known missing/second/ambiguous navigation, lifecycle order, unknown request frame, missing request terminal, duplicate terminal and late target event controls fail closed. F1 and F2 identify paths outside those checked branches that still need correction.

Persistence retains immutable records before asynchronous writing, captures writer identity once, checks actual acknowledgments, latches failure/timeouts and keeps durable custody false. Stale snapshot detection prevents a later callback from making an earlier sealed snapshot current. It does not establish native process currentness or executed-source identity. `complete` is a source projection claim only; a faithfully observed request failure can still be a complete observed request lifetime.

## Limits and parent receiving action

Only this report and the new `firefox-protocol-source-review-evidence/` files were written. No browser, server, provider, Playwright import, browser runtime, supervisor, process-ownership probe, lock, installation, repository/index/ref or remote mutation was performed. No broad stress campaign, repository gate, native test or optional repeated source suite was run. No user-PC, Codex-quota, Fable or Opus resource was used.

The review cannot establish native intent/public-Page provenance, a raw/public/server bijection, exact source/MIME/body joins, held-response lifecycle, a production constructor, canonical R0040 admission, actual runtime/profile/argv identity, original PID-fd/deadline witnesses, reservation/one-browser ownership, process exit, lock release, PNG validity, native or physical quality, human approval or owner acceptance. The older blocked-owner descriptions in the frozen plan remain historical descriptions of that plan's subject; this review does not adjudicate subsequent canonical R0040 source updates. Parent receiving must use its separate current owner evidence for those joins.

Return this precise source subject for the three bounded corrections above. Reuse the source-authorized cell only; do not widen into a production launcher, worker implementation, new caller, process proof or PNG implementation. Freeze corrected bytes, run the meaningful existing and new source controls, preserve this GAP report and its failures, and receive the new packet independently. The current `307ee697…` projector is not accepted by this review.
