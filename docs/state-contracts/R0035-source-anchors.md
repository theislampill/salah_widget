# R0035 current source anchors — PROPOSED record

Refs #102. These are observed source:function:line locators for the frozen offline candidate. The external publication manifest must bind the final candidate head/tree and this record's SHA-256; no final Git identity is guessed here. A source anchor proves where a predicate is implemented, not that its native or visual acceptance has passed.

The audited and currently retrieved issue body differ by a single trailing blank line. Requirement text is unchanged. All 112 issue-body primary quotes, and their retained repeated quotes, occur verbatim in the retrieved body. Three further rows record repository closure duties. Raw body SHA-256 values are retained in [source-anchors.json](evidence/R0035/closure-offline/source-anchors.json).

## Current locators

| Source | Function, member or section | Line | Audit rows |
|---|---|---:|---|
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `NATIVE_SCINTILLATION_MODEL` | 38 | P13, P14, P15, P18, P19 |
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `scintillationRms` | 61 | P14, P15 |
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `stellarScintillationFactor` | 87 | P16, P17, P18 |
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `scintillationFrameGate` | 102 | P11, P12, P19 |
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `scintillationStarGate` | 115 | P06, P07, P08, P09, P13 |
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `nativeScintillationGeometry` | 134 | P09, P13, P21 |
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `planScintillationPatches` | 151 | P03, P09, P10, P20 |
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `NativeScintillationLayer.prepare` | 184 | P03, P20, P21 |
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `NativeScintillationLayer.withdraw` | 204 | P22, P23, P24 |
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `NativeScintillationLayer.restore` | 268 | P20, P22, P24 |
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `NativeScintillationLayer.apply` | 293 | P16, P19, P20, P27, P28, P29 |
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `NativeScintillationDriver.release` | 345 | P21, P22, P24 |
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `NativeScintillationDriver.adopt` | 354 | P21 |
| [real-sky/native-scintillation.mjs](../../real-sky/native-scintillation.mjs) | `NativeScintillationDriver.run` | 372 | P19, P22, P23, P24, P25, P26, P37, P38 |
| [real-sky/native-preview-host.mjs](../../real-sky/native-preview-host.mjs) | `startNativeSkyPreview` | 12 | P02, P03, P20, P21 |
| [real-sky/native-preview-host.mjs](../../real-sky/native-preview-host.mjs) | `repaintTail` | 65 | P22, P23, P24, P26 |
| [real-sky/native-preview-host.mjs](../../real-sky/native-preview-host.mjs) | `publishPreview` | 129 | P20, P21, P37 |
| [real-sky/native-preview-host.mjs](../../real-sky/native-preview-host.mjs) | `present` | 235 | P02, P12, P19, P21, P26 |
| [real-sky/native-preview-host.mjs](../../real-sky/native-preview-host.mjs) | `tick/finally successor scheduling` | 236 | P25, P26 |
| [real-sky/native-preview-host.mjs](../../real-sky/native-preview-host.mjs) | `releaseScintillation` | 242 | P21 |
| [real-sky/native-host.mjs](../../real-sky/native-host.mjs) | `nativeRefinedScintillationPixels` | 59 | P03, P09, P10, P20 |
| [real-sky/native-host.mjs](../../real-sky/native-host.mjs) | `startNativeSky` | 89 | P02, P03, P20, P21 |
| [real-sky/native-host.mjs](../../real-sky/native-host.mjs) | `clear` | 112 | P12, P21, P24 |
| [real-sky/native-host.mjs](../../real-sky/native-host.mjs) | `publishComposition` | 158 | P20, P21, P37 |
| [real-sky/native-host.mjs](../../real-sky/native-host.mjs) | `compose` | 193 | P20, P21, P37, P39 |
| [real-sky/native-star-preview.mjs](../../real-sky/native-star-preview.mjs) | `nativeStarPreviewSources` | 186 | P03, P06 |
| [real-sky/native-star-preview.mjs](../../real-sky/native-star-preview.mjs) | `nativeStarPreviewScintillationPixels` | 192 | P03, P09, P10, P20 |
| [real-sky/native-measurement.mjs](../../real-sky/native-measurement.mjs) | `createNativeMeasurement` | 12 | P37, P38, P39 |
| [real-sky/native-measurement.mjs](../../real-sky/native-measurement.mjs) | `summarizeNativeMeasurement` | 88 | P37, P38, P39 |
| [real-sky/native-contract.mjs](../../real-sky/native-contract.mjs) | `nativeJob/strength zero` | 23 | B07 |
| [real-sky/native-lifecycle.mjs](../../real-sky/native-lifecycle.mjs) | `NativeSkyLifecycle constructor/4000 ms default` | 17 | P19, E03 |
| [real-sky/native-host-hooks.js](../../real-sky/native-host-hooks.js) | `qaState wrapper/legacySyntheticStarTelemetry` | 70 | B08, P30 |
| [src/native/index.html](../../src/native/index.html) | `_qaStateRead` | 3979 | B09, P30 |
| [src/native/index.html](../../src/native/index.html) | `_qaStateRead.stars` | 4084 | P27, P28, P29, P30 |
| [src/native/index.html](../../src/native/index.html) | `_starProducerNow` | 4126 | P27, P28, P29, P30 |
| [src/native/index.html](../../src/native/index.html) | `_starSampleNow` | 4127 | P27, P28, P30, P32 |
| [src/native/index.html](../../src/native/index.html) | `updateMotionDbg` | 4128 | P27, P28, P29, P30, P32, E02 |
| [src/native/index.html](../../src/native/index.html) | `authored synthetic block header` | 2358 | B06, B01 |
| [src/native/index.html](../../src/native/index.html) | `atmosphere.starTurb legacy-only assumption` | 3523 | B01, C01 |
| [src/native/index.html](../../src/native/index.html) | `render source-owner comment` | 3875 | B01, D03 |
| [tools/build_native.py](../../tools/build_native.py) | `refined module concatenation` | 51 | B02, P02, E04 |
| [tools/build_native.py](../../tools/build_native.py) | `preview module concatenation` | 59 | B02, P02, E04 |
| [tools/build_native.py](../../tools/build_native.py) | `synthetic-block replacement` | 85 | B06 |
| [tools/qa/r0035_closure_campaign.cjs](../../tools/qa/r0035_closure_campaign.cjs) | `timingArm` | 190 | P37, P38, P39 |
| [tools/qa/r0035_closure_campaign.cjs](../../tools/qa/r0035_closure_campaign.cjs) | `cloudWitness` | 316 | P10 |
| [tools/qa/r0035_closure_campaign.cjs](../../tools/qa/r0035_closure_campaign.cjs) | `installSyntheticCounter` | 346 | B06 |
| [tools/qa/r0035_closure_campaign.cjs](../../tools/qa/r0035_closure_campaign.cjs) | `observe` | 396 | P27, P28, P29, P31, P32 |
| [tools/qa/r0035_closure_campaign.cjs](../../tools/qa/r0035_closure_campaign.cjs) | `patchRecord` | 437 | P31, P32 |
| [tools/qa/r0035_closure_campaign.cjs](../../tools/qa/r0035_closure_campaign.cjs) | `patchDelta` | 471 | P31, P32 |
| [tools/qa/r0035_closure_campaign.cjs](../../tools/qa/r0035_closure_campaign.cjs) | `nightJudge` | 482 | P31, P32 |
| [tools/qa/r0035_closure_campaign.cjs](../../tools/qa/r0035_closure_campaign.cjs) | `motionJudge` | 509 | P11, P12 |
| [tools/qa/r0035_closure_campaign.cjs](../../tools/qa/r0035_closure_campaign.cjs) | `attributeTask` | 657 | P37, P38 |
| [tools/qa/r0035_closure_campaign.cjs](../../tools/qa/r0035_closure_campaign.cjs) | `attempts` | 785 | E11, E16 |
| [tools/qa/r0035_closure_campaign.cjs](../../tools/qa/r0035_closure_campaign.cjs) | `adjudicateCell` | 866 | E11, E16 |
| [tools/qa/r0035_closure_campaign.cjs](../../tools/qa/r0035_closure_campaign.cjs) | `knownFailures` | 885 | E11, E16 |
| [tools/qa/r0035_baseline_red.cjs](../../tools/qa/r0035_baseline_red.cjs) | `verifySources` | 29 | E03 |
| [tools/qa/r0035_baseline_red.cjs](../../tools/qa/r0035_baseline_red.cjs) | `expectedRed` | 82 | E03 |
| [tests/real-sky/r0035-joined-host.test.mjs](../../tests/real-sky/r0035-joined-host.test.mjs) | `active fixture positive witness` | 105 | P21, P22, P23, P24, P25, P26 |
| [tests/real-sky/r0035-joined-host.test.mjs](../../tests/real-sky/r0035-joined-host.test.mjs) | `bootstrap continuation control` | 112 | P26 |
| [tests/real-sky/r0035-joined-host.test.mjs](../../tests/real-sky/r0035-joined-host.test.mjs) | `secondary failure and tail recovery control` | 119 | P22, P23, P24, P26 |
| [tests/real-sky/r0035-joined-host.test.mjs](../../tests/real-sky/r0035-joined-host.test.mjs) | `active measurement window control` | 242 | P37, P38 |
| [tests/real-sky/r0035-mean.test.mjs](../../tests/real-sky/r0035-mean.test.mjs) | `retained 0.005 witness` | 10 | P17 |
| [tests/real-sky/r0035-mean.test.mjs](../../tests/real-sky/r0035-mean.test.mjs) | `independent uniform grids` | 30 | P16, P17 |
| [tests/real-sky/r0035-mean.test.mjs](../../tests/real-sky/r0035-mean.test.mjs) | `boundary identity` | 35 | P17 |
| [tests/real-sky/r0035-measurement.test.mjs](../../tests/real-sky/r0035-measurement.test.mjs) | `actual scintillation span census` | 230 | P37, P38 |
| [tests/real-sky/r0035-measurement.test.mjs](../../tests/real-sky/r0035-measurement.test.mjs) | `omitted actual span mutation` | 233 | P37, P38 |
| [tests/real-sky/r0035-scintillation.test.mjs](../../tests/real-sky/r0035-scintillation.test.mjs) | `ES35-i-02 mean and bound` | 412 | P17, P18 |
| [tests/r0022-lunar-consumers.cjs](../../tests/r0022-lunar-consumers.cjs) | `R17-STAR-04` | 65 | E17 |
| [tests/r0022-lunar-consumers.cjs](../../tests/r0022-lunar-consumers.cjs) | `R17-STAR-05` | 96 | E17 |
| [tests/r001d-mutations.cjs](../../tests/r001d-mutations.cjs) | `appearanceProbe` | 18 | E17 |
| [tools/cp9/native_lifecycle_check.py](../../tools/cp9/native_lifecycle_check.py) | `historical synthetic selector` | 90 | B06 |
| [real-sky/core/src/visibility.mjs](../../real-sky/core/src/visibility.mjs) | `preserved worker scintillationFactor` | 14 | B07, E03 |
| [real-sky/core/src/physical-sky-renderer.mjs](../../real-sky/core/src/physical-sky-renderer.mjs) | `preserved physical renderer` | 39 | B03, B07 |
| [AGENTS.md](../../AGENTS.md) | `live-motion auditor` | 135 | P31, P32 |
| [AGENTS.md](../../AGENTS.md) | `star/night judge` | 145 | P33 |
| [AGENTS.md](../../AGENTS.md) | `gate I/glints` | 181 | D01 |
| [AGENTS.md](../../AGENTS.md) | `M0` | 183 | D02, P31, P32 |
| [AGENTS.md](../../AGENTS.md) | `native cycle evidence` | 190 | E09 |
| [AGENTS.md](../../AGENTS.md) | `no-visible-motion forbidden regression` | 201 | D02, E09 |
| [AGENTS.md](../../AGENTS.md) | `R001C real-time recipe` | 268 | E19 |
| [DESIGN.md](../../DESIGN.md) | `presentation producer` | 649 | B01, D03 |
| [DESIGN.md](../../DESIGN.md) | `motion pipeline` | 671 | B01, D03 |
| [DESIGN.md](../../DESIGN.md) | `night QA matrix` | 952 | D02, D03 |
| [docs/real-sky/QUALIFICATION.md](../../docs/real-sky/QUALIFICATION.md) | `historical R0035 note` | 134 | D04 |
| [docs/real-sky/QUALIFICATION.md](../../docs/real-sky/QUALIFICATION.md) | `current offline qualification note` | 142 | D04 |
| [docs/real-sky/archive/CP9_REPORT.md](../../docs/real-sky/archive/CP9_REPORT.md) | `preserved scintillation contract` | 25 | B07, E03 |
| [docs/real-sky/DAG_LEDGER.json](../../docs/real-sky/DAG_LEDGER.json) | `CP9-F007` | 417 | B07 |
| [docs/real-sky/DAG_LEDGER.json](../../docs/real-sky/DAG_LEDGER.json) | `CP9-F008` | 435 | B06, B08 |
| [docs/state-contracts/R0035.md](../../docs/state-contracts/R0035.md) | `preserved historical completion line` | 5 | D05, K02 |
| [docs/state-contracts/R0035.md](../../docs/state-contracts/R0035.md) | `current status` | 8 | D05, E16 |

## Final binding

Compare each file's SHA-256 with the final publication manifest. If any source changes after this snapshot, regenerate its symbol/line/hash together and retain the earlier packet under its original subject. The final exact-tree assessment must cover the final record delta. E01 and D05 remain PARTLY MET at this checkpoint; conditional record-scope upgrades are listed in the [complete matrix](R0035-acceptance-matrix.md).
