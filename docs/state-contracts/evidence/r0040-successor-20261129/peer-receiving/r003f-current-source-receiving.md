# R003F current public source receiving for R0040

Report state: FINAL  
Receiver: `/root/peer_refresh`, bounded public-source receiving for R0040.  
Public state last refreshed: **2026-11-29 11:19:46 UTC**.  
Authority ceiling: verified file custody, metadata reduction and source assessment. No repository/controller mutation, peer-code execution, browser/process launch, test execution, native acquisition, publication, acceptance or lifecycle authority.

## Result

**The missing explicit source file for the Firefox health fixture's empty 404 now exists and has been independently received.** Commit `b28e699d2fd27e6fc331404d6bb9f752342fbea5` publishes seven body files, 1,002 bytes, with an exact mapping to ten local request instances and one separate external abort. Their bytes agree with the unchanged 7,123-byte inline fixture, including the real zero-byte file. This resolves the materialized-source custody question. It does not install the canonical R0040 route/observation join or establish an actual HTTP response.

**Published Firefox caller `7232ab40` remains explicitly synthetic. It supplies no production `launchServer` capability or runtime admission.** Its source permits only a branded inert session and synthetic-memory sink, and always records `productionAdapter: 'BLOCKED'`, `nativeQualified: false`, `GF0Satisfied: false`, `wrapperProcessQualification: 'NOT_ESTABLISHED'`, `lockReleased: false` and `durableCustody: false`. The source contains no actual `launchServer` call. The public contract's future Firefox adapter is a remaining implementation dependency, not an available capability established by these source-control results.

The byte receipt is [source-byte-receipt.json](r003f-current-source/source-byte-receipt.json), SHA-256 **`45e0a4870c4fcdefdfd9087adffd6ecb5f9dc92d4ef425ed8ce19950af92e577`**. The independently written reducer is [check_received_bytes.py](r003f-current-source/check_received_bytes.py), SHA-256 **`004467c00a7c48bf4c177b1e63a06e862f53381f7b2de5529c0a4491614072b5`**. It performs byte, JSON, Git-blob and span arithmetic; it does not import or execute peer source.

## Exact source and publication state

| Public subject | Commit | Tree | Sole parent |
|---|---|---|---|
| Firefox caller, complete 15-file delta received | `7232ab40f4866ffcffbd5b010b30bfd2b745e671` | `d9fd2bbd7debeaa558601e8f851da98315578c25` | `eb953d51ee882bd6d749a01d62bf146a96a80456` |
| Original helper and health materialization, complete 21-file delta received | `b28e699d2fd27e6fc331404d6bb9f752342fbea5` | `bc1ef2f68a161edf184bcbf068058e78e29c052e` | `7232ab40f4866ffcffbd5b010b30bfd2b745e671` |
| Latest PR169 head at final refresh | `5885dbd0173196e8fd25d57a9c14977b85cfa66d` | `03339b5cea42428f70bc3e328122f6faf7b563db` | `b28e699d2fd27e6fc331404d6bb9f752342fbea5` |
| Public R0040 mapping source inspected | `709914c9a53074b1e23b7346c02be35fdfd493fa` | `5c04e3eeeda68547f7a41abe9c14974bce470327` | `64aa930964db59fc4c1daa99b8b826adb394e1ce` |

[PR169](https://github.com/theislampill/salah_widget/pull/169) is open and draft, head branch `pro/successor-r003f-20261129`, base branch `pro/successor-integration-four-lane-20261129` at `57399549a2808eca631fc19fbfe1876df1cc81c7`. Commit5885 adds seventeen documentation/review paths and changes none of the caller, helper or health bodies. This intake receives two of its files: the Firefox integration review and transcription manifest; it does not claim all seventeen files were received.

Across the bounded intake, **42 exact file versions / 657,908 bytes** were received. Every actual byte sequence matches its Git blob identity; all paths and blob identities in the 15-file and 21-file deltas are accounted for. The raw connector text bundle has SHA-256 `769d4a6cecfa88b5d486b98b41058c204c5815ed1af8945484b380a710837bad`. No product media or large Moon asset was downloaded.

The starting public receipts were [#102 comment7254905791](https://github.com/theislampill/salah_widget/issues/102#issuecomment-7254905791), [#145 comment7254935498](https://github.com/theislampill/salah_widget/issues/145#issuecomment-7254935498), and [#140 comment7254851076](https://github.com/theislampill/salah_widget/issues/140#issuecomment-7254851076). The final bounded refresh found no new #145 comment and unchanged PR169 head. The one new [#140 comment7255004905](https://github.com/theislampill/salah_widget/issues/140#issuecomment-7255004905) accepts A2's exact-selection ownership/retirement dependency and says canonical Moon API design/implementation will follow. It grants no Firefox capability and does not invalidate the prior scoped Moon writer controls.

## Health body custody and exact negative mapping

The [published inventory](https://github.com/theislampill/salah_widget/blob/b28e699d2fd27e6fc331404d6bb9f752342fbea5/tools/qa/r003f/firefox-health-bodies.inventory.json) is 9,149 bytes, SHA-256 `81bd99d01abaf9397092a8b403becbd9e89d2f119fbf195793ecdbe629cd8f4f`. Its original inline input remains `tools/qa/r003f/r003f-firefox-health-fixture.json`, 7,123 bytes, SHA-256 **`2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395`**, Git blob `c81a5167381a39a371899dff7d08a9101abf6d06`. The inline file is not modified in b28.

All paths below are relative to `tools/qa/r003f/firefox-health-bodies/` at b28. Each received body equals the corresponding original inline UTF-8 string exactly.

| File | Bytes | SHA-256 |
|---|---:|---|
| `health-1.html` | 426 | `5437cda20148a1f877a19a8920d585dd067dc79699ed184ae02fbc142aaf4ae5` |
| `config.js.body` | 44 | `bcb0f939e637a2a1798c989f367b8bf7b19254f4ed4da273f7745da392503042` |
| `native-sky.css.body` | 59 | `c546ce2fd7b8ecea5f7754916b95fc0f294a980c019bf07ee5bb92d6b65cf67f` |
| `native-sky.js.body` | 92 | `31e5be8e72497bb0ccad8fdac50eff4148e6abc6d896c82ebd29f9dbc3b66b71` |
| `native-data-404.empty` | **0** | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `health-2.html` | 339 | `5806a7ffcffaa56e84329f0531aba5cfe372179c19d837fddadea8b5068ace32` |
| `native-data-200.js.body` | 42 | `5c9982733d7326fe6a5625053216350f166847440c3f6bc3953cfdc5600f2f69` |

The empty file's Git blob is `e69de29bb2d1d6434b8b29ae775ad8c2e48c5391`: it contains no newline. All eleven inventory request entries match the original fixture's page/request indices, identity, URL, method, resource type, status, MIME, bytes, hash, disposition and terminal expectation.

| Instance | Exact declaration | Canonical receiving implication |
|---|---|---|
| `new-health-1`, pageIndex0/requestIndex4 | GET `http://127.0.0.1:43991/real-sky/native-data.js`, script, **404**, `text/javascript`, 0 bytes, empty SHA, `fulfill-local`, `requestfinished`, source `native-data-404.empty` | A genuine source-file pin is now available for the narrowly scoped canonical health404 exception. It remains an expected response, not an observed response. |
| `new-health-2`, pageIndex1/requestIndex4 | Same URL/method/type, **200**, `text/javascript`, 42 bytes, SHA `5c998273…`, `fulfill-local`, `requestfinished`, source `native-data-200.js.body` | Distinct document/request binding. Deduplicating by URL across the pair would silently substitute a different status/body. |
| `new-health-1`, requestIndex5 | GET `https://r003f-health.invalid/declared-negative`, fetch, `abort-declared`, `requestfailed`; status, MIME, hash and source path all null; bytes0 | Preserve absence of a response. Do not invent an empty response digest, source file, MIME or status. |

Each page has five local requests: entry, config, CSS, native JS and native-data. Page1 expects config/native markers; page2 adds the data marker. Both retain expected page error `R003F_EXPECTED_HEALTH_ERROR`; CSS expects `#r003f-health` at absolute left3px/top4px. None of these expected values is a newly observed DOM, CSS, error or network result. These are newly reviewed materializations, not recovered private historical body files.

## Original helper and generator ownership

The [helper/source manifest](https://github.com/theislampill/salah_widget/blob/b28e699d2fd27e6fc331404d6bb9f752342fbea5/tools/qa/r003f/original-source.manifest.json) is 10,542 bytes, SHA-256 `18dacd22a91e5a03c25e7f41ee14d534be5cc3d830a445b941d371224b563a54`. Generated `original-page-functions.cjs` is 9,284 bytes, SHA-256 **`a846837106defa1923764105e22705d411ec30cee46cdd54dcd17bfc9eaada1e`**. The generator is 12,619 bytes, SHA-256 `417915beb836cd14da4736a877e75005789a55e84cb636a5b7b4070f27eae1bd`.

The receiver checked the actual four input files: capture recipe54,327B/SHA `bef7d68f46112993d3790e6fa9538668c891ed6d6e694b2553a40a63acfcf662`; health fixture7,123B/2fc9; serving manifest15,953B/SHA `fc29743b1f40d19b6b5cd043ecfff3a16ca8adb1c952f8aab41e3e1a77d34304`; prayer template347B/SHA `40c6412a36a4644ec9db9a5c92ae2e682aa22dfd6bac45be249886cfe7e76282`. All ten copied source spans have matching original/generated bytes, offsets, lengths, hashes and line ranges; all thirteen explicit wrapper spans match their hashes. These 23 ranges cover the complete helper without gaps or overlap. The selected context reference and twelve extraction source-file pins also agree. The generator was not executed.

The extraction preserves `weatherFixture`, `readState`, `readTurnoverSky`, `readPixelContext`, the original context/instant, and explicit prayer/held/hash wrappers. It supplies no capture constructor, readiness owner, provider transport, browser/process capability, permission witness or PNG decoder. The frozen original context is Firefox B0, DPR1,325×530,reduced motion, `2026-11-15T09:42:00Z`, America/New_York, Orlando28.54/-81.38/method2 and the original Moon parameters. New A2 source or geometry must not silently replace this subject.

**Generator F1 remains a distinct instrument defect.** The original generator passed nineteen controls but could re-read a supplied input getter after pin validation, substituting health200 content while retaining the original2fc9 pin. The revised generator reads each input property once, immediately owns a `Buffer.from` copy, verifies that copy and uses only copies for slicing/parsing. Public evidence reports old19pass/4fail and repaired23pass/0fail. This receiver inspected the repair and verified output bytes; it did not replay those controls. This history is neither a product response defect nor native evidence.

The extracted held-release function preserves original `res.destroy()` behavior. Construction does not release responses; the function itself does not establish page closure or permission. The frozen held assets are:

| Held path | Pinned bytes | SHA-256 |
|---|---:|---|
| `moon/assets/dem.bin.gz` | 20,137,935 | `ecd3a8e941edc7050e1e6c51e87f9084466e1ccfadf1eb57297302191de82960` |
| `moon/assets/colour.bin.gz` | 32,272,181 | `29948c38c12c4b9733789fa9ea1c13fb12b0b00035169876651f7a2ef3b6af34` |

Their original held requests deliver no headers/body; after actual owned page closure, original release destroys them and terminal observations must be collected. Serving stored buffers or recasting them as health404 would change the original intervention. `readTurnoverSky` also carries no intrinsic timeout/cancellation; the old caller's 2,500ms race is separate caller ownership.

## Firefox caller source and review boundaries

The exact [published caller](https://github.com/theislampill/salah_widget/blob/7232ab40f4866ffcffbd5b010b30bfd2b745e671/tools/qa/r003f/r003f-firefox-caller.cjs) is 44,064 bytes, SHA-256 **`f488d6efaf36dcbe20baf4cd5325693d14d90c3c4291171addf0572250fc81f4`**; subject JSON SHA `afec1072f301a03f5eefb2f15257c61c16f68d5193cdb862efd392b2a6c870a8`; caller receipt SHA `5f1ef6f90d1b3f4204f524b8583cf6ce817d19a86a6271a0c476983acfc16bdc`.

`SOURCE_KIND` is `synthetic-source-control`; binding requires `R003F/inert-caller-session/1`. Plans require the exact hashes/context, two pages, no automatic retry and source bounds. Sessions are one-use, sinks explicitly synthetic, and apparent native capture is rejected unless `NOT_OBTAINED_SYNTHETIC`. There is no import of the canonical R0040 caller contract or implementation of a production Firefox launch/connect path.

At source scope, it checks document evidence before tier/capture, consumes page permits before factory calls, rejects late/duplicate creation, retains original outcomes, observes exact-page closure before original held release, finalizes observer evidence and requires timely persistence before admitting page2. These operations are abstract synthetic adapter methods, not independently established browser/process effects.

The four original source-review findings remain distinct: late final persistence could admit page2; mutable adapter records could change after checking; clock failure could prevent cleanup retention; and load-before-DOMContentLoaded could satisfy count-only checks. The revised source checks persistence deadlines after acknowledgment, owns immutable snapshots, permanently latches source-clock failure while using a separate containment clock, and checks commit→DOMContentLoaded→load order with blank-document events kept separate. Synthetic source success does not certify arbitrary adapter code.

| Review/evidence population | Exact custody and scope |
|---|---|
| Original caller review | Exact SHA `f1da8cc7aa1362bc8fb4fed88a4a7dc1038200a974d7190da15ae7c548d84f9d`; original caller `3d23150bccafb848870ca90a2f369256099f65da4a277738e537b095d6d56963`; GAP preserved. |
| Revised caller review | Exact SHA `49951d060bd6024c3171b8b24caf672fa82abcd147d9b8985b82635d70b1b33a`; subject f488; `PASS_SOURCE_ONLY`. Peer-reported70/70 registered controls, with original58/12-fail history preserved. Not rerun here. |
| Original extraction review public rendition | Public SHA `e814285f7e3c6ec9fec49143cf1b16dc9d9217b550747b8c2253bcd5cae68b41`; declared historical original `64fc3c0d9da01618f714093a6371f9db632c05a4f6d53cce4f23430134bf5389`. Public path transcription is not original byte identity. |
| Revised extraction review public rendition | Public SHA `652f41a0ab0dd587eb419e1b499d5f2708868f49332678b1fae1c3956dc8e881`; declared historical original `3b8d8ede6fe2e9b5ff6b76c541b5e139784e222065359d834cdd23dfb5cf8f9f`. Covers source cells1A/1B/1D. Historical private report bytes were not received. |
| Fifteen-path caller integration review at5885 | Public SHA `e7906dca454b83057f84b8f78f3340210a6d0fd8f4c392dc7b4cd678155ffb49`; 1,008-byte disclosure envelope plus exact14,074-byte body SHA `0555eac7f558f927d69c7d93604323a2a9da881150359a929949ac4e49eeec2c`. It covers caller7232, not the later21-file extraction integration. |
| Extraction repository receipt | SHA `aa9e052d66ba2762059098f541801d43e90ec052bd11881b65692b5f1968a8e2`; records23passing source controls and88-command census with zero census errors. The88 commands were counted, not executed as a complete gate. |

Public #145 reports independent PASS for the21-file integration. The distinct fifteen-path report and narrower extraction rereview must not be relabeled as that21-file attestation. The peer's protocol104/104, original4 and additional5 reviewer cases remain public reports of a separate increment whose exact new publication was not received in this intake.

## Mapping to canonical R0040 and remaining dependencies

The public709 caller-contract source SHA is `d8190b1e7bade2138cd815ec2948bedace64f90460e8c8be49eaecc5aa3f4637`; its Markdown contract SHA is `47985cd1011292c28ccf6a2a28e663a302b7c270c901bea8b9489f9111d2f15e`. Both actual files were read. Current private R0040 author/reviewer work was not inspected.

| Canonical requirement | What is now available | What still must be established |
|---|---|---|
| Exact `source.files` and route body/status/MIME pins | Seven actual health bodies, including zero-byte source; all11 instance mappings | Canonical fixture/route adapter join and actual public/raw/server identity and response observations. Translate `fulfill-local` into the canonical `serve` declaration without changing source/status/MIME. |
| Health404 exception | Exact non-main script404, zero bytes/empty SHA | Trusted `purpose: health`, proper document/request identity and actual matching response. Positive CSS remains a separate200–299 CSS witness; other product/main4xx/5xx remain refused. |
| Complete request populations | Exact expected10local+1abort inventory | Actual attempts/redirects, one document's multiset and terminal rows; no cross-document URL collapse or fabricated response for abort. Retain actual HTTP Content-Type, including parameters. |
| Original held intervention | Exact two asset declarations and original release function | Reviewed current held-route owner, no-header/body observation, actual owned-page closure→original destroy→terminal collection, with applicable capability and deadline witnesses. Public709 itself does not implement this held API. |
| Runtime/cleanup/capture custody | Synthetic source contracts and independent source review | Production Firefox adapter, trusted runtime/profile/argv, initial PID-fd/deadline witness, lease/common lock, durable sink, and distinct supervision/lease/lock-terminal file witnesses. Source validators remain `runtimeAdmitted: false`. |
| Product scene and raw inputs | Frozen eight-file serving declaration and exact helper/prayer template pins | Actual product bytes/serving and date-specific prayer response hashes. A template hash cannot stand in for a transformed served body. Canonical PNG/supervisor pins and older runtime findings are unchanged. |

The frozen product manifest binds source `df644ef60156b67b5c487395176369bcec7a0d7b`, tree `11117a0ba83c3db632bf4482c2db8feb5d52a769`, eight files/64,347,669 bytes (seven HTTP bodies and one driver prayer fixture). Its eight pins agree with the caller subject. The health files were not added to that product population. Large assets were not independently received here. Unknown historical13-file pins/fifteen-file closure remain unresolved and must not be replaced by the new eight-file declaration.

The public hosted-custody recovery is a distinct peer-reported result: run46253339393 imported original438 throughf7bb; finalizationeb953 has the original438 tree and removes two temporary transport files. The original outgoing-pack failure and recovery-v1 GAP remain. This receiver did not fetch that run's jobs/artifacts and does not independently claim its runtime outcome. Older87/90-group gate results do not qualify7232/b28; full qualification and separate CI activation remain reported pending.

## Concrete R0040 action and retained limits

R0040 can now receive the seven health source files into an exact canonical source/route fixture and preserve the real empty404 versus separate page2-200 mapping. It can use the verified original helper spans to review its held-response owner against the original intervention. Both are source engineering actions; neither requires pretending the Firefox adapter already exists.

The next runtime dependency is a separately reviewed production capability adapter joined to the canonical current caller, actual source/status/MIME/public/raw/server observations, original helper behavior and durable process/lease/lock witnesses. The A2 exact-selection cleanup API remains owned by canonical Moon. No new runtime is admitted by this receipt.

The only metadata retrieval limitation was a rejected encoded branch endpoint; PR169 and exact commit API metadata supplied the observed head without retry or mutation. This is a connector read limitation, not a product negative. No target tests or peer source were run, no original branches were changed, and no controller custody was touched. No native Firefox, PNG acquisition, physical-device result, human judgment, G-F0, whole-lane acceptance or owner proportionality waiver follows from this receiving.

The sealing manifest accompanies this report. Prior receiving reports and all negative histories remain intact.
