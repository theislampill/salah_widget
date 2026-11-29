# R003F Firefox protocol source receiving

The bounded Firefox protocol collector has independent **PASS for its exact four-file source revision** and an actual registered **104/104 source-control PASS**. This increment supplies the pure logger/parser and deterministic projection for approved cells 2A/2B of [issue #140](https://github.com/theislampill/salah_widget/issues/140). Production and native receiving remain open.

[FIREFOX-PROTOCOL.json](FIREFOX-PROTOCOL.json) binds the source, review history, actual registry and recorded invocation. The [independent rereview](../../state-contracts/evidence/R003F/successor-20261129/reviews/firefox-protocol-source-rereview.md) accepts these exact bytes; the [original GAP report](../../state-contracts/evidence/R003F/successor-20261129/reviews/firefox-protocol-source-review.md) retains its original subject and disposition.

## Exact source and API

All four sibling files live under `tools/qa/r003f/`. Their relative imports are unchanged.

| File | Bytes | SHA-256 |
|---|---:|---|
| `r003f-firefox-protocol.cjs` | 30,996 | `60d3f19bf1d27fbc143726ead4c8b89e8b3a267d6ab27842c39e8c7f777f7cc9` |
| `r003f-firefox-protocol-fixtures.cjs` | 2,944 | `b6089dfdbd26bf2b135ae1b8cd9e93ef5625f8b6955855b26fcbdfc689f112e1` |
| `r003f-firefox-protocol.test.cjs` | 38,763 | `90e4f0b89f5bf850f1ad122e8fcdd7803e27a870f998a2670d3ba850ab723f56` |
| `r003f-firefox-protocol-bindings.json` | 5,666 | `7a4cb5905cd65fc6c542a64608f4a44358d956286064829d8a94d5c39352fad1` |

The module exports `createCollector`, `project`, `SOURCE_IDENTITY` and `BOUNDS`. It imports only Node crypto/util. The static seam remains the pinned Playwright 1.62.1 public `firefox.launchServer({logger})` route described by the [source bindings](../../../tools/qa/r003f/r003f-firefox-protocol-bindings.json). Ordinary launch is not assigned that hook. These controls do not import Playwright or establish an executed browser hook.

The collector retains owned raw protocol strings, parsed records, exact IDs and receipt order. Projection remains limited to the current retained inert interval and supported ownership/lifecycle rules. Root absent/empty session forms remain legitimate for supported root operations; raw absence versus an explicit empty value survives.

## Three repaired findings

| Finding | Original false-complete behavior | Accepted correction |
|---|---|---|
| F1: passive frame ownership | An execution-context event named `frame-unseen` and remained ordinary page evidence. | Validate the observed live main frame carried in `auxData.frameId` and any direct passive `frameId`; retain unknown or detached ownership as `unowned` failure. |
| F2: worker traffic | An outgoing `Page.sendMessageToWorker` command and its response bypassed refusal. | Classify worker operations and exactly paired replies before session ownership branching, including root envelopes; retain raw worker traffic as unsupported. |
| F3: clock/log reentry | A strictly increasing injected clock reentered logging, producing two ordinal-14 records and no ordinal 13. | Capture each entry's identity and position, retain bounded nested raw records without recursive clock reads, and permanently latch clock/reentry failure. |

The exact reviewer reentry case now retains all 25 raw records with ordinals 1–25, `complete: false` and `clockValid: false`. No nested record is filtered to recover completeness. Worker payloads remain opaque; no worker execution or new projection operation is supported.

## Separate control denominators and retained failure history

| Evidence subject | Actual result | Meaning |
|---|---|---|
| Original submitted source suite | 89 PASS / 0 FAIL | Still a historical **GAP** because the additional reviewer controls exposed false completeness. |
| Original independent counterexamples | 1 PASS / 3 FAIL across 4 tests | The three defects above; original raw receipt identities remain bound. |
| Revised submitted suite, independently received | 104 PASS / 0 FAIL | The unchanged 89-control prefix plus 15 appended controls. |
| Original reviewer bodies replayed independently | 4 PASS / 0 FAIL | Separate reviewer denominator on the accepted module. |
| Additional independent controls | 5 PASS / 0 FAIL | Adjacent ownership and reentry boundaries; a separate denominator. |
| Actual registered command | 104 PASS / 0 FAIL | One repository command executing the submitted suite. |
| Pure complete census | 89 planned commands, zero errors | Enumeration only; those 89 commands were not executed by this selected run. |

These results are not summed into 113 registered tests. The first 13 appended revision controls produced 3 PASS / 10 FAIL against the original collector before repair. An interim root-worker escape then produced 0 PASS / 2 FAIL before that branch was corrected. Both red subjects and receipts remain preserved. The two earlier SIGKILL runs remain **INCOMPLETE**, without usable behavioral case qualification; their file-level TAP failures are not recast as behavioral-red evidence. The complete reports and JSON history retain these distinctions and exact receipt hashes.

Both public review files are complete, byte-identical copies of their originals. The [transcription manifest](../../state-contracts/evidence/R003F/successor-20261129/reviews/firefox-protocol-transcriptions.json) declares the allowed host-prefix rules by hash/token and records **zero substitutions**. Logical `/root` reviewer IDs remain unchanged. No report wrapper, editorial deletion or disposition change was added.

## Actual registered execution

[The registry](../../../tests/regression-population.json) contains exactly one `r003f-firefox-protocol` command, all four source files as setup inputs, the single test in `covers`, `protocol: auto` and a 60-second outer bound. It adds no duplicate module entry or native-glob entry. Its exact argv is:

```sh
node --max-old-space-size=256 --test --test-reporter=tap --test-concurrency=1 tools/qa/r003f/r003f-firefox-protocol.test.cjs
```

The [actual receipt reduction](../../state-contracts/evidence/R003F/successor-20261129/firefox-protocol-registered-receipt.json) and [exact TAP log](../../state-contracts/evidence/R003F/successor-20261129/r003f-firefox-protocol.log) record exit 0, 104 PASS, zero failures/cancellations/skips/todos, `setupErrors: []` and `sourceUnchanged: true`. The literal selected-command verdict is `PASS`; its command ledger arrays are empty. The expected-failure ledger identity and retired `R28-R10` entry remain unchanged.

The raw receipt is 36,980 bytes, SHA-256 `e05c324cb82efc5395bd642b8dd7a117c860b756fc84e197c6c008ad65d4c7b7`. The public JSON explicitly reduces that receipt: it omits host metadata and unrelated full population exclusions/modules while preserving the exact command, all four setup inputs, runner hash, ledger, verdict and **all eight working-change entries**. The TAP is copied byte-for-byte, SHA-256 `af9504acc2734d7a0140b02d62254a0c71b9e4e67b81997374c252cd480bddfb`.

The run's recorded source is `git-tree-with-working-overlay`, base commit `b28e699d2fd27e6fc331404d6bb9f752342fbea5`, tree `bc1ef2f68a161edf184bcbf068058e78e29c052e`. The overlay includes the four protocol files, the registry and three CI3 paths. CI3's presence is retained explicitly; this selected command did not exercise or qualify that treatment. This receipt is not attributed to a later publication commit. Exact integration/publication receiving and a later full hosted gate require their own evidence.

## Preserved bounds and open joins

The existing limits remain 16/32/64 MiB per message/page/attempt, 4,096/8,192 page/attempt events, two pages and two pending attachments, 128-event attach lag, depth 64 and 65,536 parsed nodes, a 1,000 ms persistence window and 128 retained projection-fault details. Raw caps do not bound earlier runtime allocation, total JavaScript heap or arbitrary synchronous callback execution.

Native/runtime/process/durable flags remain false; `pagePermit` remains null. A source-complete observed request lifetime is not a native or successful-rendering result. The same-caller production constructor, canonical R0040 receiving, raw/public/server identity joins, held-response lifecycle, actual runtime/profile/argv admission, original PID-fd/deadline witnesses, common lock/process terminal evidence, canonical PNG decoding and native/physical/human/owner acceptance remain separate open joins. This source increment clears none of those gates.
