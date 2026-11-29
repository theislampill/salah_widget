# Canonical Moon exact-selection ownership

This increment extends the existing Moon detail/native owners with exact-selection observation, controlled withdrawal and predecessor retirement. The source review has **97 passing focused controls and eight additional passing reviewer probes**. Generated admission records two canonical builds, V1, eight passing non-Moon selected commands and an affected full Moon rerun with **345 passing tests**. The initial failed batch and every source/plan failure remain retained. A fresh full hosted gate on the published increment, actual A2 selected-host integration, native observations and owner acceptance remain separate requirements.

## Contract and canonical owner

The filed dependency is [A2's exact-selection request](https://github.com/theislampill/salah_widget/issues/140#issuecomment-7254897967). The original [Moon composition receiving](MOON-COMPOSITION.md) and its per-effect parent guards remain the predecessor contract. This change stays in `moon/src/moon-detail.mjs` and `moon/src/moon-native.mjs`; there is no second proposal implementation, decoder, parent authority or publication controller.

| Interface | Exact responsibility |
|---|---|
| `observeComposition(selection)` | Observe private custody for the exact full selection object and return a fresh frozen `lunar-composition-ownership/1` record. It does not read the selection's properties or invoke clock, currentness, material, host, layout or style observations. Structural copies and inner/outer receipts are different keys. |
| `withdrawComposition(selection, control)` | Capture the parent's `withdraw` capability and remove attributable owned output through it. Cleanup may remain possible after source publication expires; it does not renew source eligibility or acquire a write capability. Refusal, reentry and exceptions retain truthful partial custody. |
| `retireComposition(previousSelection, successorSelection, control)` | Retire the predecessor only under exact custody and successor conditions. A complete known successor requires the guarded no-op retirement path; an explicit null successor uses the parent's write guard for the corresponding hide. Unknown or self/partial successor cases cannot erase unresolved output. |

The native handle forwards all three methods without substituting arguments, receiver, result or thrown value, including after native-handle retirement. The existing compose wrapper keeps its exact185-byte body and arity2. Native capture keeps its exact3,850-byte body; inner detail capture keeps its exact1,511-byte body, including its leading space. Source helpers outside `startMoonDetail`, numerical inputs, kernel/assets, material/calendar rule and physical-light boundaries remain unchanged.

A selected or legacy writer now shares an entered-effect exclusion with cleanup and lifecycle effects. A nested clear/adopt/dispose may revoke source eligibility immediately while an older setter is still able to resume. Such a nested event does not falsely report the old output removed. A later controlled withdrawal can clean up attributable partial output. Conversely, an old failed attempt cannot restore its ownership over a newer completed output.

Success metadata and renderer labels are fenced after the final timing observation. If that observation reenters and publishes a newer selection, the stale outer attempt cannot replace the newer pixels, cache, duration, counters or renderer label. The controls observe actual surviving output and native `clearFor` behavior, not only a boolean return.

These are correlated source fixtures. They do not measure native timing, establish a browser scene, qualify an installed A2 parent or decide a lunar variant.

## Exact authored source and review chain

Authoring and generated-admission base: `448d2525bd76235dcb3219ce57a91aaa39ef849e`, tree `a2468df2c4af3df4446560cf773b6efc77e660ba`. Publication is prepared over the later diagnostic commit `9ff1d891a7858e4a2b926625b7c84eb9af982ad3`, tree `8340c5ba83ed93803a31de3c4058b0bc8ef40d99`; its intervening29 paths do not change any of these15 Moon preimages. The actual source and generated inventory identifies all before/after blobs, lengths and hashes. A working-overlay test is not relabeled as a run on a later commit.

| Canonical file | Bytes | SHA-256 |
|---|---:|---|
| `moon/src/moon-detail.mjs` | 26,358 | `721a654f8386a730679fcdb84dd86f67a777cd739725a4040e212a5f3ea212c2` |
| `moon/src/moon-native.mjs` | 46,657 | `f952d237d5a23366f8d44510e11727a5ad493f865150f6b91a1620b22b2cb518` |
| `moon/tests/r003f-composition.test.cjs` | 45,725 | `b01bacdcf165350ace731b90bef0866abf098b8a4f894e414f7e32565347fc82` |
| `moon/tests/r003f-compose-transport.test.cjs` | 11,221 | `3954d33961a549f7408ed55cd6d0e1fc573a3e3a44d45764f8c3db468da7847a` |

The full [original plan](moon-ownership/moon-ownership-plan.md) and [original bindings](moon-ownership/moon-ownership-bindings.json) remain at `afad2c96…` and `e9727893…`. The complete [first independent review](moon-ownership/moon-ownership-plan-review.md), SHA-256 `caf21cf997ccc7582afa474cd32ec17db17ad12744d2f8028726ed6aae98d123`, is **GAP-REVISE**: F1 entered-effect custody/legacy exclusion and F2 stale publication metadata. They are not erased by the later passing results.

The accepted [v2 plan](moon-ownership/moon-ownership-plan-v2.md) is `badc6805f196962bef10832b1535ec23240b53535f0d0f82b3800609c7980741`; [v2 bindings](moon-ownership/moon-ownership-bindings-v2.json) are `4c0c6d4d309752518c2fad27f45daf6268a8dc9793a3713bb79eb2af5243e407`. The [independent plan rereview](moon-ownership/moon-ownership-plan-rereview.md) is `552bd7db6dd6fbb99b53a6bdaf225b75cf6caff01a65226a816cd285738808d7`.

The complete [author report](moon-ownership/author/REPORT.md) has original SHA-256 `7e4c64fb86c5c50c801d42eba53432b93a5e5b609b23dcedd47511ad2b72628f`; its [frozen packet](moon-ownership/author/packet-bindings.json) is `e8d8ef338fc76911c7088a2353add4a1637a12c4042c28cdd7e609ed6b13fdf4`. The complete [independent source review](moon-ownership/moon-ownership-source-review.md) is originally21,354 bytes / `d895a14ec691cb9c100a736596c05fcf327bac8f24d5a8237322f9be17036270`. It accepts only the exact four-file source scope. Every original34 composition and12 transport case remains;51 new cases produce the97 aggregate. There is no separate claimed actual79/18 execution.

## Actual source controls and retained RED

| Execution | Actual result | Seconds | Complete receipt/log |
|---|---|---:|---|
| Original46-case Smoke A | 46 PASS | Bound by retained receipt | [receipt](moon-ownership/author/smoke-a.json), [TAP](moon-ownership/author/smoke-a.tap) |
| Author original enlarged RED | 97 tests:46 PASS/51 FAIL; exit1 | 60.177 | [receipt](moon-ownership/author/red-original-owners.json), [TAP](moon-ownership/author/red-original-owners.tap) |
| Author first GREEN | 97 PASS; exit0 | 60.566 | [receipt](moon-ownership/author/implementation-01.json), [TAP](moon-ownership/author/implementation-01.tap) |
| Author strengthened final RED | 97 tests:46 PASS/51 FAIL; exit1 | 61.715 | [receipt](moon-ownership/author/red-final-controls.json), [TAP](moon-ownership/author/red-final-controls.tap) |
| Author final GREEN | 97 PASS; exit0 | 58.852 | [receipt](moon-ownership/author/green-final.json), [TAP](moon-ownership/author/green-final.tap) |
| Independent exact focused reproduction | 97 PASS; exit0 | 63.181 | [receipt](moon-ownership/source-review/focused-run.json), [TAP](moon-ownership/source-review/focused-run.tap) |
| Independent additional actual-owner probes | 8 PASS; exit0 | 6.948 | [receipt](moon-ownership/source-review/independent-probes-run.json), [TAP](moon-ownership/source-review/independent-probes-run.tap) |

The reviewer97 TAP is SHA-256 `e60df14945de1f1c0740c8875522ea2092862be2d91b50506dbef8aa61d0a716`; the exact two test sources are the table above. [Packet integrity](moon-ownership/source-review/packet-integrity.json) and [final verification](moon-ownership/source-review/final-verification.json) bind protected spans, original controls and before/after source identity. The [additional probe source](moon-ownership/source-review/independent-probes-source.json) is retained as JSON data; it is not a second registered instrument or executable documentation route.

## Generator and consumer admission

The source-association update was made only after exact independent source review. `moon/initial-source-association.json` becomes3,035 bytes / `7353fd8a8d6d6f673f5d6ac7cd57f22e0c1d68514b83c2e6143394a35e9db4a0`, with the original source review digest `d895a14e…`. It retains immutable initial manifest `f1184150163bb992279fe7a4f031917cd71d8558b2951b1997bf8dd67a3705f5`, predecessor association `0ae214d1f54fac0baaf1c80ec7682b2f1e4daf73e7bf735f0bf7bf23f82d6952`, and predecessor review `fd1c4bc36238bf3f20f115e9db75f5f68f6a1137e88431249b75ed234beb18d4`. The engine/digest pairs remain unchanged. This association concerns retained receiver derivation custody; it is not physical, rendering or timing qualification.

Only the corresponding association literal changes in `tools/build_moon.py`. The canonical `tools/build_native.py` route writes six generated files on the first pass, with111 unchanged and zero removals; the second pass writes zero, removes zero and retains117 unchanged. V1 exits0. No generated file is hand edited. The generated entry SHA-256 is `70ae3a8c2d65017a541f84d3a0bf588c151bf982ee304a9775704df3b36fe378`; `GENERATED.json` is `30a28bcaea14b92cf87ef87305dfabb3c86d64079c6b90753a12027669617d17`.

Four current-expectation literals change across three existing test consumers. Native initial/refinement bodies become `08179de62a05253f3d78bf39f91c47c20ae50da10ce18ceda0920d49198fa64c` and `946d03f86f74fb82de34a9e60301967dd6deb008795c0a5648a94af34bc29439`; the docs contract receives the actual generated entry hash, and baseline balance receives the actual detail-owner hash. Other predicates, retained historical identities and generated entry bytes outside the Moon bodies remain exact. The full [pin-admission receipt](moon-ownership/admission/pin-admission.json) binds the substitutions.

[Build1](moon-ownership/admission/build-01.json), [build2](moon-ownership/admission/build-02.json), [V1](moon-ownership/admission/verify-v1.json), their complete streams, the exact source inventory and [admission report](moon-ownership/admission/REPORT.md) retain actual commands, bounds, overlays and terminal states. These controls ran in the isolated generated-admission tree at448 plus the15-file overlay, not on a future integrated tree.

## Selected registered controls, fixture failure and receiving limitation

The first invocation selected exactly nine registered commands. Its [original result](moon-ownership/admission/registered/results.json) remains **FAIL**. The eight non-Moon commands passed: native-runner46; native-script transport32; baseline37; docs71; projection-cache1; native-head6; initial-source association7; runtime identity1. The Moon command reported343 tests/342 PASS/one failure in338.562 seconds. `quality.test.cjs` failed at top-level because the sparse worktree lacked the retained `r114/RESULT.json`, so its three cases were never declared. This explains the343 versus345 denominator; it does not transform the original result.

The countermeasure received exactly three existing tracked fixtures from448, independently equal to9ff and the canonical root: the12,919-byte result JSON and two reference-projection gzip files. Their exact Git blobs and SHA-256 values are in [fixture materialization](moon-ownership/admission/quality-fixture-materialization.json). No product, test, predicate, timeout or expected-failure declaration changed. No successful non-Moon command was rerun.

Only the full affected registered `moon-tests-cjs` command was rerun. Its [result](moon-ownership/admission/registered-moon-02/results.json) is **PASS:345 tests/345 PASS/zero failures, cancellations, skips or TODOs**, actual408.642654472 seconds within600. The [outer receipt](moon-ownership/admission/registered-moon-02.json) records exit0,409.596659626 seconds, unchanged source/worktree and no remaining process-group cleanup. Its result SHA-256 is `03beff8f66a5db6ff1d3351953d6c72442530a4b233a04a9ddc1f89f91083c7c`. This one-command PASS does not relabel the preceding nine-command FAIL or constitute a new complete hosted gate.

Three receiving abnormalities are preserved:

1. The initial preflight sliced the inner capture span without its leading space. It failed before product writes. The corrected receiving slice reproduces the independently reviewed1,511-byte span; the old script, failed receipt and [ANDON-01](moon-ownership/admission/ANDON-01.md) remain.
2. The sparse quality-fixture failure above remains in the original complete batch and [ANDON-02](moon-ownership/admission/ANDON-02.md). Exact fixture receiving and the later affected result are separate records.
3. The finalizer's whole-admission raw-index equality failed: the3,139,481-byte Git index changed from `4dde9a1516c947655840815457ebf59badfb8421dad560faaf50c10140fe528e` to `9d4209d5bc4857b016c02e24ca6fd909a8b8aad9b5bfb47dffb40363c11b3f64` between fixture receiving and rerun startup. All18,320 staged path/mode/blob/stage identities remain exactly the448 base; staged diff is empty and HEAD/tree/worktree pointer are unchanged. Each command's own before/after metadata is unchanged. The precise raw serialization cause remains **UNKNOWN**, and overall raw-index byte continuity is **NOT PROVEN**. The original failed finalization and [ANDON-03](moon-ownership/admission/ANDON-03.md) are retained; no index restoration or product test rerun hides the mismatch. [Read-only diagnosis](moon-ownership/admission/index-metadata-diagnosis.json) supplies the bounded evidence.

## Independent admission receiving

The complete [independent admission review](moon-ownership/admission-review/REPORT.md)
is 32,407 original bytes, SHA-256
`202bf214379b1e78597944f309bd0c2e423681af4b871dff00e91abd6c107858`.
Its bounded disposition is **PASS** for these exact 15 source, association,
generated and consumer files and their selected local evidence. It independently
receives all 77 evidence bindings, all 1,236 materialized files, the complete
nine-file source/pin patch, generated payload relationships, and all 18,320
staged entries. Every one of the 15 preimages is identical at 448 and 9ff.
The reviewer did not execute candidate code or repeat the product tests.

The reviewer's first [receiving receipt](moon-ownership/admission-review/receiving-checks.json)
retains 443 passing integrity checks and one parser-coverage gap. A separate
[protocol closure](moon-ownership/admission-review/protocol-closure.json) adds
121 passing checks, including the complete 72-line docs output, its 71 actual
named PASS cases and their source bindings. These are receiving assertions,
not additional product tests or a newly combined all-green execution.

The review preserves the first registered batch's **FAIL**, the later complete
Moon **345/345 PASS**, and the raw-index invariant's **FAIL / UNKNOWN cause /
NOT PROVEN continuity**. It identifies no remaining source or generated mismatch
in this frozen subject. The later exact source union, public packet, transport,
fresh hosted qualification and native acceptance each retain their own gates.

## Public evidence and remaining joins

The [transcription manifest](moon-ownership/transcription-manifest.json) records every complete copied artifact's original and portable length/hash, exact reversible substitutions, and each deliberate omission. Historical statuses, outputs, TAP whitespace, failures and denominators remain unchanged. Relevant ephemeral workspace prefixes are portable labels; reversing the declared substitution recovers the original bytes. Original hashes in reviews and in the source association continue to name the original report; the portable report has its separately recorded hash. These are selected complete evidence artifacts, not a claim that every scratch directory was published.

The prior full [activation1b receiving](SOURCE-GATE-1b985855.md) remains literal **PASS_WITH_DECLARED_FAILURES (10)** on its own89-group subject. The new caller diagnostic repair is already published at9ff and has74 selected controls. The [B0 extraction](FIREFOX-CAPTURE-CHECKS.md) has its own complete source/publication review,130/23 source controls and registered46/74 receiving. None of those results supplies the new increment's complete hosted gate.

[Current peer receiving](moon-ownership/peer-receiving/current-peer-frontier.json) distinguishes actual metadata/file/report receiving from peer-reported results. A2 final4bb installs one passive document provider, while selected preview/refined hosts remain inactive and its own final-head suites failure is under diagnosis. Parent `f8c8250a…` and bridge `98f21555…` remain A2-owned. The actual host must retain the full selection key, captured publication/withdrawal authority, complete support and recovery semantics; null may only arise from the captured native/unavailable decision. No no-op may conceal attributable partial output.

R0040 owns the canonical PNG/capture/supervisor/caller relationships. Its exact3285/a151 CS1 source correction has been received narrowly with the original913f GAP and f599 correction reports; the old9594 HOLD is historical. Actual required-mode adapter, original Python-clock/time-namespace, owner/common-lock/lease/PIDfd witness, source/MIME/applied-CSS routes and held-response chronology remain open. No new browser or native capture follows from this source receiving.

R0035's PR166 remains the single semantic combined-tree route. It must derive its own registration union, generated output, current pins and exact qualification from the joined source. Draft169 is the R003F source input. Original branches, original draft162, main and the acceptance criteria remain separate and unchanged. Full Firefox1C/2C/3A/4 joins, raw original Chromium PNG dependencies, physical/experiential review, human panel, owner visual choices, merge, delivery and whole-RLGWO completion remain open.
