# Full selected-population replay comparison

Baseline `aae42329918c1e43caa9e509cd329cd123bb9793`: **PASS_WITH_DECLARED_FAILURES (10)**, exit 3.
Implementation `d247330f32e7f1914a1081e91ccd9c331c6f0e4c`: **PASS_WITH_DECLARED_FAILURES (10)**, exit 3.

Both executed the same ordered 91 commands with no setup errors and unchanged source.

The table quotes each receipt’s command status and process exit. Full counts and ledger arrays are retained in `replay-comparison.json`.

| Command | PR 184 verdict | New verdict | Exit, old → new | Seconds, old → new | Counts / ledger |
|---|---|---|---|---|---|
| `native-runner-contract` | PASS | PASS | 0 → 0 | 2.303 → 3.171 | same; same ledger |
| `native-test-glob` | PASS_WITH_DECLARED_FAILURES | PASS_WITH_DECLARED_FAILURES | 0 → 0 | 265.801 → 281.018 | same; same ledger |
| `r0001-date-sinks` | PASS | PASS | 0 → 0 | 0.767 → 0.767 | same; same ledger |
| `r0007-countdown` | PASS | PASS | 0 → 0 | 1.627 → 1.729 | same; same ledger |
| `r0008-timezone` | PASS | PASS | 0 → 0 | 1.473 → 1.734 | same; same ledger |
| `r0009-date-selection` | PASS | PASS | 0 → 0 | 1.932 → 1.986 | same; same ledger |
| `r000f-intent` | PASS | PASS | 0 → 0 | 0.316 → 0.366 | same; same ledger |
| `r000f-reset` | PASS | PASS | 0 → 0 | 0.216 → 0.215 | same; same ledger |
| `r0010-preferences` | PASS | PASS | 0 → 0 | 1.279 → 1.279 | same; same ledger |
| `r0011-storage` | PASS | PASS | 0 → 0 | 0.517 → 0.566 | same; same ledger |
| `r0012-clipboard` | PASS | PASS | 0 → 0 | 0.115 → 0.166 | same; same ledger |
| `r0012-effects` | PASS | PASS | 0 → 0 | 0.115 → 0.115 | same; same ledger |
| `r0017-cloud-visibility` | PASS | PASS | 0 → 0 | 0.165 → 0.374 | same; same ledger |
| `r0017-contract` | PASS | PASS | 0 → 0 | 0.115 → 0.166 | same; same ledger |
| `r0017-transport` | PASS | PASS | 0 → 0 | 0.723 → 0.567 | same; same ledger |
| `r0017-weather` | PASS | PASS | 0 → 0 | 5.358 → 5.593 | same; same ledger |
| `r0018-appearance` | PASS | PASS | 0 → 0 | 0.883 → 0.617 | same; same ledger |
| `r0018-timetable-contrast` | PASS | PASS | 0 → 0 | 0.115 → 0.115 | same; same ledger |
| `r0019-date-disclosure` | PASS | PASS | 0 → 0 | 1.268 → 1.572 | same; same ledger |
| `r001a-radio` | PASS | PASS | 0 → 0 | 0.168 → 0.116 | same; same ledger |
| `r001d-lifecycle` | PASS | PASS | 0 → 0 | 1.023 → 1.505 | same; same ledger |
| `r001f-deadline` | PASS | PASS | 0 → 0 | 0.165 → 0.165 | same; same ledger |
| `r0020-clock` | PASS | PASS | 0 → 0 | 1.045 → 0.716 | same; same ledger |
| `r0021-reveal` | PASS | PASS | 0 → 0 | 3.184 → 3.658 | counts changed; same ledger |
| `r0022-baseline-balance` | PASS | PASS | 0 → 0 | 3.494 → 3.227 | same; same ledger |
| `r0022-lunar-consumers` | PASS_WITH_DECLARED_FAILURES | PASS_WITH_DECLARED_FAILURES | 0 → 0 | 2.794 → 3.352 | same; same ledger |
| `r0023-metadata` | PASS | PASS | 0 → 0 | 1.627 → 1.627 | same; same ledger |
| `r0025-continuity` | PASS | PASS | 0 → 0 | 1.581 → 1.537 | same; same ledger |
| `r0025-lifecycle` | PASS | PASS | 0 → 0 | 2.135 → 2.125 | same; same ledger |
| `r0040-phase1-rain` | PASS | PASS | 0 → 0 | 3.641 → 3.685 | same; same ledger |
| `native-test-glob-mjs` | PASS | PASS | 0 → 0 | 0.215 → 0.266 | same; same ledger |
| `r0009-date-mutations` | PASS | PASS | 0 → 0 | 14.849 → 15.618 | same; same ledger |
| `r000f-mutations` | PASS | PASS | 0 → 0 | 2.478 → 2.666 | same; same ledger |
| `r000f-reset-mutations` | PASS | PASS | 0 → 0 | 0.674 → 0.667 | same; same ledger |
| `r0010-mutations` | PASS | PASS | 0 → 0 | 1.520 → 1.373 | same; same ledger |
| `r0036-mutations` | PASS | PASS | 0 → 0 | 43.993 → 41.417 | same; same ledger |
| `r0011-mutations` | PASS | PASS | 0 → 0 | 4.092 → 4.241 | same; same ledger |
| `r0012-effects-mutations` | PASS | PASS | 0 → 0 | 0.165 → 0.165 | same; same ledger |
| `r0012-mutations` | PASS | PASS | 0 → 0 | 0.416 → 0.570 | same; same ledger |
| `r0018-appearance-mutations` | PASS | PASS | 0 → 0 | 0.366 → 0.366 | same; same ledger |
| `r001a-mutations` | PASS | PASS | 0 → 0 | 0.216 → 0.215 | same; same ledger |
| `r001d-diagnostics` | PASS | PASS | 0 → 0 | 3.295 → 2.784 | same; same ledger |
| `r001d-mutations` | PASS_WITH_DECLARED_FAILURES | PASS_WITH_DECLARED_FAILURES | 1 → 1 | 1.424 → 1.322 | same; same ledger |
| `r001f-mutations` | PASS | PASS | 0 → 0 | 0.366 → 0.629 | same; same ledger |
| `r0022-native-navigation` | PASS | PASS | 0 → 0 | 1.119 → 1.068 | same; same ledger |
| `r0023-mutations` | PASS | PASS | 0 → 0 | 6.817 → 6.640 | same; same ledger |
| `r0025-mutations` | PASS | PASS | 0 → 0 | 33.237 → 92.744 | counts changed; same ledger |
| `rlgwo-docs-contract` | PASS | PASS | 0 → 0 | 0.524 → 0.416 | same; same ledger |
| `v1_storage` | PASS | PASS | 0 → 0 | 0.065 → 0.065 | same; same ledger |
| `r0022-lunar-consumers-direct` | PASS_WITH_DECLARED_FAILURES | PASS_WITH_DECLARED_FAILURES | 1 → 1 | 2.924 → 2.927 | same; same ledger |
| `tools-qa-r0021-native-sanitize` | PASS | PASS | 0 → 0 | 0.119 → 0.170 | same; same ledger |
| `real-sky-moon-projection-cache` | PASS | PASS | 0 → 0 | 6.163 → 6.555 | same; same ledger |
| `real-sky-native-lunar-boundaries` | PASS | PASS | 0 → 0 | 1.731 → 1.624 | same; same ledger |
| `real-sky-mjs` | PASS | PASS | 0 → 0 | 306.582 → 318.614 | same; same ledger |
| `real-sky-cjs` | PASS | PASS | 0 → 0 | 1.908 → 1.572 | same; same ledger |
| `real-sky-native-head-handoff` | PASS | PASS | 0 → 0 | 0.065 → 0.065 | same; same ledger |
| `moon-tests-cjs` | PASS | PASS | 0 → 0 | 376.357 → 381.349 | same; same ledger |
| `py-real-sky-chromium_startup_defaults_test` | PASS | PASS | 0 → 0 | 0.071 → 0.070 | same; same ledger |
| `py-real-sky-cp9_browser_runtime_test` | PASS | PASS | 0 → 0 | 0.744 → 0.120 | same; same ledger |
| `py-real-sky-first_complete_scene_test` | PASS | PASS | 0 → 0 | 0.121 → 0.069 | same; same ledger |
| `py-real-sky-generator_atomicity_test` | PASS | PASS | 0 → 0 | 49.354 → 51.581 | same; same ledger |
| `py-real-sky-geography_harness_test` | PASS | PASS | 0 → 0 | 0.069 → 0.122 | same; same ledger |
| `py-real-sky-initial_source_association_test` | PASS | PASS | 0 → 0 | 0.119 → 0.121 | same; same ledger |
| `py-real-sky-moon_build_guard_test` | PASS | PASS | 0 → 0 | 0.169 → 0.171 | same; same ledger |
| `py-real-sky-moon_runtime_identity_test` | PASS | PASS | 0 → 0 | 0.120 → 0.070 | same; same ledger |
| `py-real-sky-native_entry_order_test` | PASS | PASS | 0 → 0 | 1.675 → 2.083 | same; same ledger |
| `py-real-sky-native_horizon_build_test` | PASS | PASS | 0 → 0 | 0.069 → 0.069 | same; same ledger |
| `py-real-sky-native_spectral_cache_build_test` | PASS | PASS | 0 → 0 | 0.321 → 0.320 | same; same ledger |
| `py-real-sky-platform_acceptance_test` | PASS | PASS | 0 → 0 | 0.120 → 0.122 | same; same ledger |
| `py-moon-build` | PASS | PASS | 0 → 0 | 0.173 → 0.173 | same; same ledger |
| `py-test_installer_preview_normal_profile` | PASS | PASS | 0 → 0 | 0.120 → 0.121 | same; same ledger |
| `py-test_install_select_asset` | PASS | PASS | 0 → 0 | 0.170 → 0.172 | same; same ledger |
| `py-test_r0007_native_qualification` | PASS | PASS | 0 → 0 | 0.320 → 0.765 | same; same ledger |
| `py-test_r0007_native_request` | PASS | PASS | 0 → 0 | 0.520 → 0.676 | same; same ledger |
| `py-test_r0007_operation_timing` | PASS | PASS | 0 → 0 | 0.617 → 0.271 | same; same ledger |
| `py-test_r0007_public_delivery` | PASS | PASS | 0 → 0 | 0.322 → 0.423 | same; same ledger |
| `py-test_r000f_native_helpers` | PASS | PASS | 0 → 0 | 0.120 → 0.119 | same; same ledger |
| `py-test_r002a_qualification` | PASS | PASS | 0 → 0 | 2.256 → 2.345 | same; same ledger |
| `py-test_regression_ledger` | PASS | PASS | 0 → 0 | 83.179 → 89.009 | same; same ledger |
| `py-test_solar_continuity` | PASS | PASS | 0 → 0 | 0.069 → 0.070 | same; same ledger |
| `py-test_verify_v1_pages` | PASS | PASS | 0 → 0 | 0.774 → 1.129 | same; same ledger |
| `py-r0022-paint-cost` | PASS | PASS | 0 → 0 | 0.270 → 0.271 | same; same ledger |
| `py-weather-no-timetable-assembly` | PASS | PASS | 0 → 0 | 0.119 → 0.122 | same; same ledger |
| `py-weather-no-timetable-native-oracles` | PASS | PASS | 0 → 0 | 22.173 → 25.450 | same; same ledger |
| `vendor-scientific` | PASS_WITH_DECLARED_FAILURES | PASS_WITH_DECLARED_FAILURES | 1 → 1 | 28.848 → 29.171 | same; same ledger |
| `real-sky-r0034-a1-aureole-lattice` | PASS | PASS | 0 → 0 | 1.672 → 2.031 | same; same ledger |
| `real-sky-r0035-scintillation` | PASS | PASS | 0 → 0 | 1.982 → 2.207 | same; same ledger |
| `py-test_r0028_outcome_model` | PASS | PASS | 0 → 0 | 28.562 → 74.417 | counts changed; same ledger |
| `py-test_r0028_unittest_outcomes` | PASS | PASS | 0 → 0 | 5.340 → 6.015 | same; same ledger |
| `py-test_r0028_scientific_binding` | PASS | PASS | 0 → 0 | 3.235 → 37.865 | counts changed; same ledger |
| `py-test_r0028_source_binding` | PASS | PASS | 0 → 0 | 1.975 → 2.186 | same; same ledger |

## Timing boundary

Sequential whole-population observations on the same Linux host with identical runtime binaries, driver and explicitly controlled settings. The broader normalized environment fingerprints differ; raw environment values were intentionally not retained. Includes the changed test population and evaluator controls; not a pure preload/launcher overhead experiment or a performance qualification.

Baseline wall time: 1365.602 seconds. New wall time: 1567.397 seconds. Difference: +201.795 seconds (+14.78%).

## Changes requiring explanation

- Verdicts: none.
- Process outcomes: none.
- Ledger results: none.
- Descriptive counts: r0021-reveal, r0025-mutations, py-test_r0028_outcome_model, py-test_r0028_scientific_binding.
