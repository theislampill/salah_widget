# Frozen head replay and timing comparison

Source: `0024b26ddc7b4ff25829575faf303b19bfe89865`. Canonical verdict: **PASS_WITH_DECLARED_FAILURES (10)**. Command distribution: `{"PASS": 86, "PASS_WITH_DECLARED_FAILURES": 5}`.

All 91 commands have canonical and direct timing rows. Canonical source unchanged: `True`; direct: `True`; paired: `True`. All process executions comparable: `True`.

## Full replay elapsed time

| Measurement | Seconds |
| --- | ---: |
| Canonical whole replay | 1403.967 |
| Direct diagnostic whole replay | 1411.788 |
| Whole replay elapsed difference | -7.821 |
| Canonical command-time sum | 1390.730 |
| Direct command-time sum | 1410.933 |
| Outer runtime-boundary difference | -20.203 |

Only the canonical receipt grants verdicts. Full same-source timing compares the outer runtime boundary; explicit nested instrumentation is common to both modes. Whole-driver elapsed differences include parent-side work. A single chronological full pair remains sensitive to load and cache variation; three alternating selected pairs expose local variability.

Baseline-to-head timing changes also include implementation and control-population changes. The direct results above execute the same frozen head and never receive an adjudicated verdict.

## Root runtime command times

The grouping uses the captured runtime of each registered command. A Python scientific command retains its nested Node and Python work in this group. Explicit nested instrumentation remains common to both replay modes.

| Root runtime | Commands | Canonical seconds | Direct seconds | Canonical minus direct | Difference / direct |
| --- | ---: | ---: | ---: | ---: | ---: |
| node | 57 | 1151.877 | 1176.075 | -24.198 | -2.058% |
| python | 34 | 238.853 | 234.858 | +3.995 | +1.701% |

The negative full-replay differences are observations from one chronological pair and do not establish a speedup or negative intrinsic instrumentation cost. The repeated pairs below show both local variation and workload-specific positive costs. No pair is excluded from the reported ranges.

## Alternating pairs

| Registered command | All three differences (seconds) | Median | Range |
| --- | --- | ---: | --- |
| r0001-date-sinks | +0.050460, +0.000481, -0.203656 | +0.000481 | -0.203656 to +0.050460 |
| r0012-effects | +0.000290, -0.001470, +0.002318 | +0.000290 | -0.001470 to +0.002318 |
| r0040-phase1-rain | +0.383055, +0.253193, +0.156605 | +0.253193 | +0.156605 to +0.383055 |
| native-test-glob-mjs | -0.000392, +0.000382, +0.000094 | +0.000094 | -0.000392 to +0.000382 |
| real-sky-cjs | -0.214999, -0.014161, +0.006285 | -0.014161 | -0.214999 to +0.006285 |
| py-test_solar_continuity | +0.032989, +0.006258, +0.054930 | +0.032989 | +0.006258 to +0.054930 |
| py-real-sky-native_spectral_cache_build_test | +0.002383, +0.006566, -0.152264 | +0.002383 | -0.152264 to +0.006566 |
| py-test_r0007_public_delivery | +0.107476, +0.005335, +0.004058 | +0.005335 | +0.004058 to +0.107476 |

## All registered commands

| Command | Resolved baseline | Canonical head | Baseline seconds | Head seconds | Same-head direct seconds | Head minus direct |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| native-runner-contract | PASS | PASS | 2.676 | 2.642 | 2.284 | +0.357 |
| native-test-glob | PASS_WITH_DECLARED_FAILURES | PASS_WITH_DECLARED_FAILURES | 254.273 | 267.382 | 275.145 | -7.764 |
| r0001-date-sinks | PASS | PASS | 0.767 | 0.971 | 0.667 | +0.304 |
| r0007-countdown | PASS | PASS | 1.572 | 1.518 | 1.578 | -0.060 |
| r0008-timezone | PASS | PASS | 1.572 | 1.824 | 1.630 | +0.193 |
| r0009-date-selection | PASS | PASS | 1.769 | 1.795 | 1.620 | +0.175 |
| r000f-intent | PASS | PASS | 0.315 | 0.374 | 0.527 | -0.152 |
| r000f-reset | PASS | PASS | 0.215 | 0.216 | 0.215 | +0.000 |
| r0010-preferences | PASS | PASS | 1.067 | 1.339 | 0.967 | +0.373 |
| r0011-storage | PASS | PASS | 0.566 | 0.517 | 0.566 | -0.049 |
| r0012-clipboard | PASS | PASS | 0.164 | 0.165 | 0.216 | -0.051 |
| r0012-effects | PASS | PASS | 0.114 | 0.115 | 0.330 | -0.215 |
| r0017-cloud-visibility | PASS | PASS | 0.164 | 0.165 | 0.165 | -0.000 |
| r0017-contract | PASS | PASS | 0.165 | 0.115 | 0.119 | -0.004 |
| r0017-transport | PASS | PASS | 0.516 | 1.194 | 0.566 | +0.627 |
| r0017-weather | PASS | PASS | 5.399 | 5.692 | 5.980 | -0.288 |
| r0018-appearance | PASS | PASS | 0.566 | 0.631 | 0.518 | +0.112 |
| r0018-timetable-contrast | PASS | PASS | 0.114 | 0.215 | 0.114 | +0.101 |
| r0019-date-disclosure | PASS | PASS | 1.529 | 1.426 | 1.475 | -0.049 |
| r001a-radio | PASS | PASS | 0.115 | 0.115 | 0.115 | -0.000 |
| r001d-lifecycle | PASS | PASS | 1.120 | 1.335 | 1.128 | +0.207 |
| r001f-deadline | PASS | PASS | 0.215 | 0.216 | 0.166 | +0.050 |
| r0020-clock | PASS | PASS | 0.767 | 0.717 | 0.772 | -0.054 |
| r0021-reveal | PASS | PASS | 2.782 | 3.288 | 2.991 | +0.297 |
| r0022-baseline-balance | PASS | PASS | 2.933 | 3.417 | 3.130 | +0.288 |
| r0022-lunar-consumers | PASS_WITH_DECLARED_FAILURES | PASS_WITH_DECLARED_FAILURES | 2.624 | 3.267 | 2.842 | +0.424 |
| r0023-metadata | PASS | PASS | 1.469 | 1.268 | 1.421 | -0.153 |
| r0025-continuity | PASS | PASS | 1.170 | 1.538 | 1.335 | +0.203 |
| r0025-lifecycle | PASS | PASS | 1.923 | 2.292 | 1.975 | +0.317 |
| r0040-phase1-rain | PASS | PASS | 3.685 | 3.492 | 3.657 | -0.165 |
| native-test-glob-mjs | PASS | PASS | 0.265 | 0.720 | 0.323 | +0.397 |
| r0009-date-mutations | PASS | PASS | 14.305 | 14.727 | 16.871 | -2.144 |
| r000f-mutations | PASS | PASS | 2.624 | 2.123 | 2.741 | -0.618 |
| r000f-reset-mutations | PASS | PASS | 0.870 | 0.667 | 0.717 | -0.050 |
| r0010-mutations | PASS | PASS | 1.419 | 1.318 | 1.429 | -0.111 |
| r0036-mutations | PASS | PASS | 43.371 | 44.348 | 41.444 | +2.904 |
| r0011-mutations | PASS | PASS | 4.147 | 4.668 | 3.978 | +0.689 |
| r0012-effects-mutations | PASS | PASS | 0.215 | 0.115 | 0.114 | +0.001 |
| r0012-mutations | PASS | PASS | 0.466 | 0.416 | 0.415 | +0.000 |
| r0018-appearance-mutations | PASS | PASS | 0.518 | 0.418 | 0.466 | -0.049 |
| r001a-mutations | PASS | PASS | 0.315 | 0.343 | 0.215 | +0.128 |
| r001d-diagnostics | PASS | PASS | 2.783 | 3.146 | 3.233 | -0.087 |
| r001d-mutations | PASS_WITH_DECLARED_FAILURES | PASS_WITH_DECLARED_FAILURES | 1.324 | 1.483 | 1.322 | +0.162 |
| r001f-mutations | PASS | PASS | 0.415 | 0.370 | 0.370 | +0.000 |
| r0022-native-navigation | PASS | PASS | 1.020 | 1.026 | 1.070 | -0.043 |
| r0023-mutations | PASS | PASS | 6.809 | 6.784 | 6.443 | +0.341 |
| r0025-mutations | PASS | PASS | 33.646 | 33.474 | 32.450 | +1.024 |
| rlgwo-docs-contract | PASS | PASS | 0.266 | 0.218 | 0.377 | -0.159 |
| v1_storage | PASS | PASS | 0.065 | 0.065 | 0.069 | -0.004 |
| r0022-lunar-consumers-direct | PASS_WITH_DECLARED_FAILURES | PASS_WITH_DECLARED_FAILURES | 2.883 | 3.469 | 3.038 | +0.431 |
| tools-qa-r0021-native-sanitize | PASS | PASS | 0.165 | 0.170 | 0.168 | +0.002 |
| real-sky-moon-projection-cache | PASS | PASS | 6.357 | 6.074 | 6.125 | -0.052 |
| real-sky-native-lunar-boundaries | PASS | PASS | 2.051 | 1.683 | 1.477 | +0.205 |
| real-sky-mjs | PASS | PASS | 310.901 | 326.532 | 333.665 | -7.133 |
| real-sky-cjs | PASS | PASS | 1.420 | 1.953 | 1.903 | +0.050 |
| real-sky-native-head-handoff | PASS | PASS | 0.115 | 0.065 | 0.064 | +0.000 |
| moon-tests-cjs | PASS | PASS | 361.738 | 384.943 | 399.880 | -14.937 |
| py-real-sky-chromium_startup_defaults_test | PASS | PASS | 0.064 | 0.254 | 0.066 | +0.188 |
| py-real-sky-cp9_browser_runtime_test | PASS | PASS | 0.114 | 0.120 | 0.165 | -0.045 |
| py-real-sky-first_complete_scene_test | PASS | PASS | 0.064 | 0.069 | 0.064 | +0.004 |
| py-real-sky-generator_atomicity_test | PASS | PASS | 46.481 | 51.379 | 51.238 | +0.141 |
| py-real-sky-geography_harness_test | PASS | PASS | 0.065 | 0.124 | 0.241 | -0.118 |
| py-real-sky-initial_source_association_test | PASS | PASS | 0.114 | 0.119 | 0.362 | -0.242 |
| py-real-sky-moon_build_guard_test | PASS | PASS | 0.165 | 0.169 | 0.222 | -0.053 |
| py-real-sky-moon_runtime_identity_test | PASS | PASS | 0.064 | 0.069 | 0.066 | +0.003 |
| py-real-sky-native_entry_order_test | PASS | PASS | 1.773 | 2.168 | 2.369 | -0.200 |
| py-real-sky-native_horizon_build_test | PASS | PASS | 0.064 | 0.069 | 0.064 | +0.005 |
| py-real-sky-native_spectral_cache_build_test | PASS | PASS | 0.577 | 0.322 | 0.315 | +0.007 |
| py-real-sky-platform_acceptance_test | PASS | PASS | 0.115 | 0.140 | 0.115 | +0.025 |
| py-moon-build | PASS | PASS | 0.114 | 0.175 | 0.115 | +0.059 |
| py-test_installer_preview_normal_profile | PASS | PASS | 0.114 | 0.120 | 0.115 | +0.005 |
| py-test_install_select_asset | PASS | PASS | 0.114 | 0.119 | 0.165 | -0.045 |
| py-test_r0007_native_qualification | PASS | PASS | 0.315 | 0.320 | 0.315 | +0.005 |
| py-test_r0007_native_request | PASS | PASS | 0.516 | 0.521 | 0.591 | -0.070 |
| py-test_r0007_operation_timing | PASS | PASS | 0.222 | 0.855 | 0.928 | -0.073 |
| py-test_r0007_public_delivery | PASS | PASS | 0.366 | 0.371 | 0.367 | +0.004 |
| py-test_r000f_native_helpers | PASS | PASS | 0.114 | 0.119 | 0.115 | +0.004 |
| py-test_r002a_qualification | PASS | PASS | 2.287 | 2.582 | 2.723 | -0.140 |
| py-test_regression_ledger | PASS | PASS | 35.125 | 85.252 | 84.190 | +1.062 |
| py-test_solar_continuity | PASS | PASS | 0.064 | 0.121 | 0.064 | +0.057 |
| py-test_verify_v1_pages | PASS | PASS | 0.819 | 1.090 | 0.870 | +0.219 |
| py-r0022-paint-cost | PASS | PASS | 0.164 | 0.270 | 0.165 | +0.106 |
| py-weather-no-timetable-assembly | PASS | PASS | 0.114 | 0.121 | 0.114 | +0.007 |
| py-weather-no-timetable-native-oracles | PASS | PASS | 16.573 | 22.683 | 18.644 | +4.038 |
| vendor-scientific | PASS_WITH_DECLARED_FAILURES | PASS_WITH_DECLARED_FAILURES | 26.480 | 27.911 | 26.970 | +0.941 |
| real-sky-r0034-a1-aureole-lattice | PASS | PASS | 1.569 | 1.984 | 1.993 | -0.009 |
| real-sky-r0035-scintillation | PASS | PASS | 1.732 | 2.149 | 1.952 | +0.197 |
| py-test_r0028_outcome_model | PASS | PASS | 3.644 | 26.884 | 28.552 | -1.668 |
| py-test_r0028_unittest_outcomes | PASS | PASS | 0.515 | 6.308 | 6.220 | +0.088 |
| py-test_r0028_scientific_binding | PASS | PASS | 2.626 | 3.339 | 3.807 | -0.469 |
| py-test_r0028_source_binding | PASS | PASS | 1.271 | 1.881 | 2.089 | -0.209 |

Full counts, execution states, source identities, hashes and raw log/receipt paths are retained in the machine-readable comparison and original receipts. Detailed measurement scope and limitations are in `head-replay-methodology.md`.
