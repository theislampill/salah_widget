# Firefox selected-B0 capture checks — source candidate

Status: **implemented source candidate; independent source review and root census pending**.

This increment extracts four literal selected-B0 readiness/assertion spans. It does not complete full cell 1C. Context/page operations, original clock binding, PNG byte retention and cleanup remain blocked on the same-caller production constructor and actual receiving contracts. No browser, server, Playwright, runtime acquisition or product build ran for this work.

## Subject and scope

The accepted v2 plan is SHA-256 `d57cf38e82c5e07faedb3032f89886eba9f3612d4949cf4ddff5d45149e08835`; its bindings are `be21c5f24792697bd190136e569ce19d60f4fb0bebfd1d8545d0043b4b2c20df`. Independent plan rereview `afc0ee00cb253507065404cd7dcc214958a1a15c61014c5867f6fda3d20319ea` accepted this narrow source scope. That plan acceptance is not review of this implementation.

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

## Actual source controls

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

The original preimplementation oracle attempt was 38/46 because eight test expectations incorrectly assumed Node would omit its appended deep-equality diffs. The initial result is retained. After correcting that test-host assumption, the oracle was 46/46. The corrected preimplementation full population was 46 PASS / 84 FAIL of 130, exit 1, solely because the new API/module was absent; log SHA-256 `1fffc22c75b7d33015ecf89cd844c705fd5a43fb9860a5de4e09fe4ebed21bc5`. Absence is an availability baseline, never an original semantic failure. The final test source is byte-identical to the preimplementation test snapshot.

All ten old outputs were generated by both old and new generator exports and compared byte for byte with the retained original files. The full old 23-control file, caller70 source/test, protocol104 source/test and fixtures are unchanged. Caller70 remains the historical `f488d6efaf36dcbe20baf4cd5325693d14d90c3c4291171addf0572250fc81f4` source. A separately reviewed caller repair must be bound and reported by root with its actual enlarged population before composition; this work does not consume an unseen repair.

## Registration and pending root gates

The author prepared an exact registry proposal against `tests/regression-population.json` SHA-256 `7a1a67074be5711cfe41f3f94ddcb13e3ea3182a7dde368ccbf9db17d5da0f19`: add the new test once to `nativeTestGlob`, add the new imported module once to `modules`, and update the existing generator's reason. No new runtime command or expected-failure change is proposed. The author did not apply this shared registry change.

Root must serialize that edit against its current tree and run the whole-tree census through:

```text
python tools/cp9/run_native_regressions.py --output <fresh-root-owned-dir> --select native-runner-contract
```

This command was **not executed in the minimal authoring mirror**. No native regression verdict is claimed. The exact candidate and controls still require independent source review, composition/currentness receiving and root-controlled publication.

## Remaining integration and authority limits

The original pre-fixed-time start is not reset. Canonical navigation adds an explicit 30,000 ms bound; original `goto` omitted a timeout. Readiness remains 150,000 ms from the original start; PNG 15,000 ms; failure screenshot 5,000 ms; terminal read and settle 2,500 ms. Health/pair bounds remain 90,000/390,000 ms, caller cleanup 5,000 ms, and the separately owned supervisor TERM/KILL bounds 5,000 ms each. Zero retries are introduced. The canonical whole-capture callback is bounded more tightly than the original screenshot-only call, and observers/setup consume the same original budget. Its pre-entry exhausted-budget refusal is also stricter than the original do/while first observation. Distinct source/browser/containment clocks cannot be substituted for each other.

Original PNG retention precedes census; original result persistence precedes close. Actual page closure then original held release, passive finalization, integrity/pending checks, timely final persistence and the canonical next-page conjunction remain the integration order. The source checks perform none of those operations. The original diagnostic screenshot is exactly `page.screenshot({ timeout: 5000 })`; no `fullPage:true` promise exists. The canonical error-path terminal read is an added treatment; selected B0 had no unconditional original turnover-terminal branch.

No new live operation after a pending or late timeout remains a required production invariant. The separately identified caller diagnostic-loop F1 and its exact reviewed repair are outside this extraction. A successful cleanup or later receipt cannot erase original failure, create a retry, or qualify a page.

Full 1C, 2C actual raw/public/server joins, 3A production construction/record schema, real held request/prayer identities, source-known CSS/generation expectations, exact R0040 retained-descriptor/original-clock/held-time receiving, runtime/profile/argv/common-lock witnesses and native/physical/experiential/human/owner/RLGWO acceptance remain open. Historical helper and protocol source results retain their original subjects. No product-owned bytes were changed, so this increment provides no new scene, transition or visual-fidelity observation.
