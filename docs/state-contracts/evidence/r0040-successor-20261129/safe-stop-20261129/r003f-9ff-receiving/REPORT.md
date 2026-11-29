# R003F diagnostic repair — bounded independent receiving

**Report state: FINAL**  
**Disposition: PASS_FOR_64_BYTE_REPAIR_AND_RECORDED_SOURCE_CONTROLS**  
**Receiver: `/root/review_caller`**

The published caller contains exactly the declared **64-byte diagnostic guard**, and removing it reproduces the entire canonical preimage. The original **25,302-byte, 70-control test prefix** is unchanged. The received original command records and full TAP support the reported repaired **74/74** source-control results and preserve both enlarged **71 PASS / 3 FAIL** counterfactual RED results and the original **0 PASS / 2 FAIL** RED.

The current integration boundary remains open: **this source has not adapted the current R0040 `7acf…` initial-witness supervisor or `984…` held caller contract.** The repaired caller still admits only synthetic sessions and memory custody, rejects native PNG claims, and does not call the separate protocol recorder or canonical R0040 APIs. This is a source/data receiving PASS for the repair and its recorded controls, with no new runtime, browser, full-gate or owner acceptance.

## 1. Exact subject, inputs and independence

| Identity | Received value |
| --- | --- |
| Publication commit | `9ff1d891a7858e4a2b926625b7c84eb9af982ad3` |
| Publication tree | `8340c5ba83ed93803a31de3c4058b0bc8ef40d99` |
| Immediate parent | `f17d8ac39900b1adf01bfe82d3253c879508cf89` |
| Canonical repair preimage | `448d2525bd76235dcb3219ce57a91aaa39ef849e` |
| Preimage tree | `a2468df2c4af3df4446560cf773b6efc77e660ba` |
| Commissioning public reference | [Issue 140, comment 7256653959](https://github.com/theislampill/salah_widget/issues/140#issuecomment-7256653959) |

The two commits' Git API objects and the exact issue comment are retained. All source downloads use an immutable commit ref. The caller directory listing binds the received source files to their Git blob IDs. No current branch name was substituted for the exact requested subject.

| Canonical file | Before: bytes / SHA256 | Published: bytes / SHA256 |
| --- | --- | --- |
| `tools/qa/r003f/r003f-firefox-caller.cjs` | 44,064 / `f488d6efaf36dcbe20baf4cd5325693d14d90c3c4291171addf0572250fc81f4` | 44,128 / `abb542701e38f450eacdcdeab06539ef8a48fe6487fbf35ed18d864ff4a97e3c` |
| `tools/qa/r003f/r003f-firefox-caller.test.cjs` | 25,302 / `4ebe82c52160e2c44dab52dca23f78cb6933112f26512d8137425846b7909787` | 32,327 / `ad79545186a23e5fdb296e94153fe783fcb7c4879a526039545bd02c962f981c` |

The published caller/test Git blobs are respectively `f9101a5c1a8bbcfb0db2d7129f7daab1a73e2ae4` and `98b3057c241f471c94cb9ccf5e5a81392ea89d3c`. The preimages were downloaded independently at the canonical preimage commit, not manufactured by deleting the new line.

The received `FIREFOX-DIAGNOSTIC-REPAIR.md` is 9,765 bytes, SHA256 `1b6d0a570ec27ca5c23c104420a59907d8b7a94465a06db8f0aa7d1012ea4f3c`. It is retained as a source/evidence map; its claims are separated from the checks below. The acquisition inventory contains **37 exact downloaded inputs**, including the current source pair, preimages, seven small dependency/source files, origin metadata, this document, the transcription manifest and twenty selected historical evidence files. No product asset bodies, raw product captures or media were hydrated.

This is a continuation of the same non-author reviewer context, **not a fresh conversation**. I did not author this R003F caller, its tests, recorded peer executions or source review. Earlier independent caller/process receiving and publication-message draft work confer no authority for this subject. I received the peer review as historical evidence and formed this conclusion through my own byte comparison, source inspection and original TAP/receipt reduction. No peer program, test, process, browser or generator was executed. Only my own offline Python receiving reducer ran. All writes are under this receiving directory; the finalized `hosted-process-3285c0f3` collection was not modified. Repository/ref/comment/controller and public-receipt authority remain with root.

## 2. The repair and preserved behavior

At published caller line **487**, the new line is exactly:

```js
            if(receipt.fatalReasons.length||pending.size)break;
```

Its indentation and newline are included in the **64 bytes**. It occurs once, at the start of each iteration of the existing `failureScreenshot` / `terminalRead` diagnostic loop, immediately before `bounded()`. Removing that exact line reproduces every byte of the independently received 44,064-byte preimage. Consequently the shared operation helper, source clocks, original error handling, cleanup requests, retention, teardown, schemas and exported API are unchanged. The diagnostic limits remain **5,000 ms** for the failure screenshot and **2,500 ms** for the terminal read.

The guard prevents the next ordinary diagnostic after the screenshot adds a fatal reason or remains pending. A loop `break` does not bypass the existing page `finally` or outer teardown `finally`. The source still retains the original error, requests close, releases held work only after the required close result, finalizes observations, checks integrity, retains final page evidence and requests teardown. This is supported by the whole-source comparison and the actual diagnostic traces described below.

The test append is exactly **7,025 bytes**, with four controls. The first 25,302 bytes match the original test SHA256. Independently parsing the original70 TAP and all enlarged TAPs also establishes the same first seventy names and `ok` outcomes; the prefix claim is not inferred from a headline count.

| New control | Original caller records | Repaired caller records |
| --- | --- | --- |
| DG-01: settled screenshot after its deadline | Terminal read occurs once; test 71 fails with expected 0 / actual 1 | Terminal read absent; exact deadline reason and original capture error retained |
| DG-02: screenshot remains pending at the real 5,000 ms cutoff | Terminal read occurs once; test 72 fails with expected 0 / actual 1 | Terminal read absent; pending and timer-cutoff reasons remain, including uncertainty after cleanup |
| DG-03: malformed settled screenshot snapshot | Terminal read occurs once; test 73 fails with expected 0 / actual 1 | Terminal read absent; actual `record-snapshot` rejection and original capture error retained |
| DG-04: ordinary settled screenshot rejection | Test 74 already passes; one terminal read and two pages | Same permitted diagnostic order and two-page advancement preserved |

The registered TAP's DG-02 observation records **5,026.760423 ms** elapsed. The other enlarged records also satisfy the original real-cutoff condition. The source was not changed to shorten or mock that timer. The receiver did not rerun it.

Each retained fatal-case trace shows screenshot, close, release, finalization, after-page integrity and teardown, with one requested close/release/finalization and no terminal read in GREEN. The ordinary counterpart retains one terminal read followed by cleanup before the next page. All four diagnostics still carry `FAIL_SOURCE_CONTROL` for their deliberate original capture failure. Their teardown object says `requested: true` while process exit and lock release remain **`NOT_ESTABLISHED`**. Passing the test of this behavior does not convert the deliberate failure into product acceptance or prove actual cleanup effects.

## 3. Actual retained executions and their bindings

I parsed all seven full TAP streams, checked contiguous case numbers and terminal plans, reconciled summary counts and return codes, and matched receipt log identities to the original bytes. For author and independent-reviewer executions, the complete before/after identity rows agree and match the received source or exact preimage plus the unchanged fixture, subject and health inputs. The enlarged REDs fail exactly cases **71–73** at expected terminal-read count 0 versus actual 1; case 74 remains `ok`.

| Recorded execution | Tests | PASS | FAIL | Exit | Recorded wall seconds |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original root RED | 2 | 0 | 2 | 1 | 5.310000 |
| Author original caller/test baseline | 70 | 70 | 0 | 0 | 0.880957 |
| Author enlarged RED / original caller | 74 | 71 | 3 | 1 | 5.857178 |
| Author repaired GREEN | 74 | 74 | 0 | 0 | 5.819071 |
| Independent reviewer repaired GREEN | 74 | 74 | 0 | 0 | 5.984515 |
| Independent reviewer enlarged RED | 74 | 71 | 3 | 1 | 5.909212 |
| Root selected registered command | 74 | 74 | 0 | 0 | 6.032764 |

Every row has zero cancelled, skipped and TODO cases. These are received historical executions, not tests run by this receiver and not a newly executed whole-tree gate.

The selected registered receipt has exactly one planned and executed command:

```text
node --test --test-reporter=tap --test-concurrency=1 tools/qa/r003f/r003f-firefox-caller.test.cjs
```

Its recorded lifecycle reaches `terminal`, exit is 0, its 60-second bound is met, setup is `READY`, exclusions and unexpected-case lists are empty, and the full TAP independently contains 74 passing cases. The five setup file hashes match the received current files. The receipt records `sourceUnchanged: true` and `setupErrors: []`; unlike the author/reviewer command receipts, the registered record does not provide a separate five-row source-after array, so that flag is reported at its recorded evidence level.

**The registered source identity is the canonical `448d2525` / `a2468df2` base with exactly the repaired caller/test working overlay.** Those overlay hashes match the now-published `9ff1d891` files. The execution started at `2026-11-29T12:44:22.444755+00:00`, before the later publication. It is not relabeled as a new hosted run at `9ff1d891`, and the one selected command does not qualify the registration census as a whole.

The original registered result JSON is 35,913 bytes, SHA256 `d0ffd9cd57eb24331640c764e6fa545b7041c4cb6d02ec53758e105540f51063`. Its complete log is 19,490 bytes, SHA256 `f0c841a6028e29a7422aa85e3e8ec6b99ea35fc0ca0b1d207b0e7b7abc240b64`. The published `.tap` is byte-identical to the receipt's original `.log` locator; the transcription manifest explicitly binds that filename alias.

## 4. Portable records and recovered original identities

The transcription manifest is 42,815 bytes, SHA256 `9cf26480ec18dbb4c8bba05a8d50ceea9549c42a1caabd249e82cd6344489966`. This receiving selects **20 necessary records from its 24-file population**. Nine selected files are byte-identical originals; eleven contain declared exact root substitutions. I reversed only those declared substitutions, checked occurrence counts, and recovered the exact original byte lengths, SHA256 values and Git blobs for all twenty. Both published renditions and recovered original bytes are retained. This is explicit reconstruction of original bytes, not a claim to have downloaded a separate original execution archive.

For example, the published independent source review is 15,858 bytes with SHA256 `a758dbafa66017da04559adcdfbd85837767b1efddf44f74339171111e3f5289`; the recovered original is 15,907 bytes with SHA256 **`a3645033ff71f59fddd010240515245f8f773984be0f6a86c74fb9addfcf45f8`**, matching the original review identity cited publicly. Its verdict is preserved as historical independent-review evidence; this receiver did not simply adopt it.

All RED bytes remain intact, including **16 whitespace-only lines**: four in the original root RED and six in each enlarged RED. No TAP trimming or failure reclassification was performed. This receiving does not re-execute or certify the separate 29-file publication/diff-check process. The original two-case probe, reviewer helper source and empty stderr files were not republished; their manifest identities and command declarations remain available, but they are not represented as newly received executable or raw stderr files here.

## 5. Current dependencies and actual adaptation status

| Surface | What the exact source currently implements | Receiving consequence |
| --- | --- | --- |
| Caller/session API | Closed `synthetic-source-control` admission; only `synthetic-memory` sink; exports `validatePlan`, `evaluateHealth`, `evaluatePage`, `runHealth`, `runPair`. Its imports are only Node built-ins. | The repair preserves a synthetic caller instrument. There is no production Firefox constructor or canonical R0040 call in this module. |
| PNG/capture | The caller requires `nativeQualified === false` and `png === 'NOT_OBTAINED_SYNTHETIC'`; the fixture returns that placeholder. The original-helper manifest explicitly excludes capture orchestration and PNG decode. | A real PNG cannot be treated as admitted evidence through this current path. PNG decoding, association and native capture remain separate integration work. |
| Raw Firefox recorder | The separate `r003f-firefox-protocol.cjs` exports `createCollector` and `project` plus constants; it imports only Node crypto/util. Its source bindings name a frozen Playwright source declaration, while `runtimeAdmitted`, `productionConstructor` and `canonicalCallerJoined` are false. | This source collector/projector is not wired into the repaired caller. It does not establish executed-package identity, real raw/public/server-response joins, process qualification or page permits. |
| R0040 current initial witness (`7acf…`) | Caller source bindings do not include initial witness, original lease or supervisor artifacts. There is no supervisor import or initial-witness validation call. Teardown explicitly requires unestablished process/lock outcomes. | The current initial-witness supervisor has **not been adapted here**. A separate hosted Python process result cannot stand in for this missing caller/producer join. |
| R0040 current held caller (`984…`) | The repaired caller never imports the canonical caller contract. Its local synthetic held checks retain zero headers/bytes and local close/release ordering. The extracted original helper returns a function that invokes `response.destroy()` on supplied objects. | The canonical held-response/lifecycle and independent terminal evidence joins are **not adapted here**. The helper's destroy effects grant neither owned-page closure nor release permission. |

The three recorded caller dependencies remain at fixture SHA256 `eb659f9fa4baeb851eba428726efa3ed988ac12ac8fcc04a217c6ec05de8d9b1`, subject `afec1072f301a03f5eefb2f15257c61c16f68d5193cdb862efd392b2a6c870a8`, and health fixture `2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395`. Those values match the actual recorded five-file input sets. The received protocol module is `60d3f19bf1d27fbc143726ead4c8b89e8b3a267d6ab27842c39e8c7f777f7cc9`; its bindings are `7a4cb5905cd65fc6c542a64608f4a44358d956286064829d8a94d5c39352fad1`. These observations come from the exact current source and closed interfaces, not from absence of a hash string alone.

The same public comment discusses further Moon ownership and B0 extraction work. Those separate work packets and their claimed counts are outside this receiving and receive no credit from it. No new schema or alternate API is proposed here; the outstanding issue is actual integration with the already identified producer, recorder and canonical contracts.

## 6. Reproduction and authority limit

Actual receiver commands:

```text
python /workspace/scratch/03904059ffe0/receiving/r003f-9ff-receiving/reduce.py
python /workspace/scratch/03904059ffe0/receiving/r003f-9ff-receiving/reduce.py --output /workspace/scratch/03904059ffe0/receiving/r003f-9ff-receiving/replay-receipt.json
```

Both return **exit 0** and the bounded disposition above. The receipts are byte-identical: **93,998 bytes**, SHA256 **`872b05e09679e7dd7c95ceeaeb0224d3793449fc3a8ab81ad40d64540b140792`**. The independent reducer is **26,655 bytes**, SHA256 **`f3e3e6986b31bd1797931d3f2b74ae3ec3bc440507bb1dd1036d3b9541401552`**. `verification.json` records command results and unchanged hashes for all 37 acquired inputs. `RECEIVING-MANIFEST.json` covers the complete retained receiving population and excludes only itself.

The reducer performs offline hashing, exact byte comparisons, declared transcription reversal, JSON/TAP parsing and the stated record joins. It never imports or executes received JavaScript, launches Node, uses a browser or starts peer processes. The source repair and recorded control evidence are received; production construction, actual PNG/recorder/caller joins, current R0040 initial/held admission, native/physical/human qualification and owner/lifecycle decisions remain unestablished by this packet.
