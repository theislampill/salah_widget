# Independent Windows candidate artifact readback

**VERIFIED_CANDIDATE** — 0 readback issue(s).

Pinned subject `c4a18fa5ff7d431742c7a6c2c37119bc0c3070ed`, tree `dc844961f68e668658b3782e824ec059a4b2f92d`. Run [46721622211](https://github.com/theislampill/salah_widget/actions/runs/46721622211), requested candidate job [142908277470](https://github.com/theislampill/salah_widget/actions/runs/46721622211/job/142908277470).

Read retained ZIP member bytes, compare extraction, and inspect pinned local Git objects; no subject execution or population rerun.

## Observed result

| Field | Observation |
| --- | --- |
| Aggregate verdict | `PASS_WITH_DECLARED_FAILURES (13)` |
| Actual runner exit | 3 |
| Commands / normal executions | 91 / 91 |
| Aggregate declaration IDs | R28-L01, R28-L02, R28-L03, R28-L04, R28-L08, R28-L09, R28-L10, R28-L12, R28-L13, R28-L14, R28-L15, R28-L16, R28-L17 |
| Human log hashes verified | 91 |
| Controller started tests / passing cases | 330 / 330 |
| Launch records / path observations | 94 / 1040 |
| Immutable source inventory | 18373 regular files; 2305942217 bytes |
| Reconstructed inventory SHA256 | `77082e3ec768ab6b2ced9ffc1e4ab39f51ccc6ebb1f54e8d087b60d51eeb8cc0` |

Every conclusion is conditional on the section checks below; a refused section prevents a successful independent readback.

## Verification sections

| Section | Checks | Result |
| --- | ---: | --- |
| artifact-identity | 15969 | verified |
| immutable-source-reference | 18381 | verified |
| host-process-source-identity | 53 | verified |
| raw-source-byte-identity | 60 | verified |
| exact-population-and-ledger | 1598 | verified |
| six-controller-receipts | 43 | verified |
| launch-preparation | 8222 | verified |
| scientific-receipt-binding | 26 | verified |
| real-capability-denials | 20 | verified |
| retained-comparison | 17 | verified |

## Controller receipts

| Controller | Started | Passed | State / exit |
| --- | ---: | ---: | --- |
| native-runner-contract | 61 | 61 | PASS / 0 |
| py-test_regression_ledger | 52 | 52 | PASS / 0 |
| py-test_r0028_outcome_model | 128 | 128 | PASS / 0 |
| py-test_r0028_unittest_outcomes | 42 | 42 | PASS / 0 |
| py-test_r0028_scientific_binding | 44 | 44 | PASS / 0 |
| py-test_r0028_source_binding | 3 | 3 | PASS / 0 |

## Artifact identity

ZIP: `/mnt/data/r28-hosted-c4-candidate/windows-full-candidate-c4.zip`.

Bytes: 42138488; SHA256: `b45980aa2a9cb8eb9acb0654dad74efe4b24d7ff22505ef34fae1cee8bc80c4e`.

Retained files: 3991; uncompressed bytes: 161636748; ordered member inventory SHA256: `4938e13b958eaeba032664713afe9445b52f030f5b8bac8800bf4e77f7431624`.

Outer receipt SHA256: `c59facc1dcb43cc8769375e50bb4a56c0dc115bee1b43efa04268154d9c61c74`.

## Exact command comparison

| Command | Observed state | Exit | Declarations | Matched |
| --- | --- | ---: | --- | --- |
| native-runner-contract | PASS | 0 |  | True |
| native-test-glob | PASS_WITH_DECLARED_FAILURES | 0 | R28-L01, R28-L02, R28-L03, R28-L04, R28-L17 | True |
| r0001-date-sinks | PASS | 0 |  | True |
| r0007-countdown | PASS | 0 |  | True |
| r0008-timezone | PASS | 0 |  | True |
| r0009-date-selection | PASS | 0 |  | True |
| r000f-intent | PASS | 0 |  | True |
| r000f-reset | PASS | 0 |  | True |
| r0010-preferences | PASS | 0 |  | True |
| r0011-storage | PASS | 0 |  | True |
| r0012-clipboard | PASS | 0 |  | True |
| r0012-effects | PASS | 0 |  | True |
| r0017-cloud-visibility | PASS | 0 |  | True |
| r0017-contract | PASS | 0 |  | True |
| r0017-transport | PASS | 0 |  | True |
| r0017-weather | PASS | 0 |  | True |
| r0018-appearance | PASS | 0 |  | True |
| r0018-timetable-contrast | PASS | 0 |  | True |
| r0019-date-disclosure | PASS | 0 |  | True |
| r001a-radio | PASS | 0 |  | True |
| r001d-lifecycle | PASS | 0 |  | True |
| r001f-deadline | PASS | 0 |  | True |
| r0020-clock | PASS | 0 |  | True |
| r0021-reveal | PASS | 0 |  | True |
| r0022-baseline-balance | PASS | 0 |  | True |
| r0022-lunar-consumers | PASS_WITH_DECLARED_FAILURES | 0 | R28-L08, R28-L09 | True |
| r0023-metadata | PASS | 0 |  | True |
| r0025-continuity | PASS | 0 |  | True |
| r0025-lifecycle | PASS | 0 |  | True |
| r0040-phase1-rain | PASS | 0 |  | True |
| native-test-glob-mjs | PASS | 0 |  | True |
| r0009-date-mutations | PASS | 0 |  | True |
| r000f-mutations | PASS | 0 |  | True |
| r000f-reset-mutations | PASS | 0 |  | True |
| r0010-mutations | PASS | 0 |  | True |
| r0036-mutations | PASS | 0 |  | True |
| r0011-mutations | PASS | 0 |  | True |
| r0012-effects-mutations | PASS | 0 |  | True |
| r0012-mutations | PASS | 0 |  | True |
| r0018-appearance-mutations | PASS | 0 |  | True |
| r001a-mutations | PASS | 0 |  | True |
| r001d-diagnostics | PASS | 0 |  | True |
| r001d-mutations | PASS_WITH_DECLARED_FAILURES | 1 | R28-L10 | True |
| r001f-mutations | PASS | 0 |  | True |
| r0022-native-navigation | PASS | 0 |  | True |
| r0023-mutations | PASS | 0 |  | True |
| r0025-mutations | PASS | 0 |  | True |
| rlgwo-docs-contract | PASS | 0 |  | True |
| v1_storage | PASS | 0 |  | True |
| r0022-lunar-consumers-direct | PASS_WITH_DECLARED_FAILURES | 1 | R28-L15, R28-L16 | True |
| tools-qa-r0021-native-sanitize | PASS | 0 |  | True |
| real-sky-moon-projection-cache | PASS | 0 |  | True |
| real-sky-native-lunar-boundaries | PASS | 0 |  | True |
| real-sky-mjs | PASS | 0 |  | True |
| real-sky-cjs | PASS | 0 |  | True |
| real-sky-native-head-handoff | PASS | 0 |  | True |
| moon-tests-cjs | PASS | 0 |  | True |
| py-real-sky-chromium_startup_defaults_test | PASS | 0 |  | True |
| py-real-sky-cp9_browser_runtime_test | PASS | 0 |  | True |
| py-real-sky-first_complete_scene_test | PASS | 0 |  | True |
| py-real-sky-generator_atomicity_test | PASS | 0 |  | True |
| py-real-sky-geography_harness_test | PASS | 0 |  | True |
| py-real-sky-initial_source_association_test | PASS | 0 |  | True |
| py-real-sky-moon_build_guard_test | PASS | 0 |  | True |
| py-real-sky-moon_runtime_identity_test | PASS | 0 |  | True |
| py-real-sky-native_entry_order_test | PASS | 0 |  | True |
| py-real-sky-native_horizon_build_test | PASS | 0 |  | True |
| py-real-sky-native_spectral_cache_build_test | PASS | 0 |  | True |
| py-real-sky-platform_acceptance_test | PASS | 0 |  | True |
| py-moon-build | PASS | 0 |  | True |
| py-test_installer_preview_normal_profile | PASS | 0 |  | True |
| py-test_install_select_asset | PASS | 0 |  | True |
| py-test_r0007_native_qualification | PASS | 0 |  | True |
| py-test_r0007_native_request | PASS_WITH_DECLARED_FAILURES | 1 | R28-L12 | True |
| py-test_r0007_operation_timing | PASS | 0 |  | True |
| py-test_r0007_public_delivery | PASS | 0 |  | True |
| py-test_r000f_native_helpers | PASS | 0 |  | True |
| py-test_r002a_qualification | PASS | 0 |  | True |
| py-test_regression_ledger | PASS | 0 |  | True |
| py-test_solar_continuity | PASS | 0 |  | True |
| py-test_verify_v1_pages | PASS | 0 |  | True |
| py-r0022-paint-cost | PASS | 0 |  | True |
| py-weather-no-timetable-assembly | PASS | 0 |  | True |
| py-weather-no-timetable-native-oracles | PASS | 0 |  | True |
| vendor-scientific | PASS_WITH_DECLARED_FAILURES | 1 | R28-L13, R28-L14 | True |
| real-sky-r0034-a1-aureole-lattice | PASS | 0 |  | True |
| real-sky-r0035-scintillation | PASS | 0 |  | True |
| py-test_r0028_outcome_model | PASS | 0 |  | True |
| py-test_r0028_unittest_outcomes | PASS | 0 |  | True |
| py-test_r0028_scientific_binding | PASS | 0 |  | True |
| py-test_r0028_source_binding | PASS | 0 |  | True |

## Issues

None.

## Scope and limitations

Recorded hosted Windows Server full source-contract population only. No Windows 11, native rendering, acceptance, closure, merge, or deployment claim.

- The hosted worktree is not transported in this artifact. Raw source identity is checked through the retained scan records, pinned helper identity and an independently reconstructed expected inventory.
- The requested job ID is a provenance input; the environment receipt binds run ID and source. Provider artifact metadata is recorded separately when supplied.
