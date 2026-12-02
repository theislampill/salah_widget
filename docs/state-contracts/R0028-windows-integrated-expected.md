# Integrated R0028 Windows expectations — NOT RUN

Refs #89. This is the expected **92-command** result after integrating the closure instruments with PR188’s launch and checkout-byte repairs. It is not a Windows observation or an acceptance record. Bind the actual reviewed source commit, tree, manifest, ledger and host identity in the eventual receipt.

The full population on Windows 11 with Python 3.11, Node 24.14.0, a linked Git worktree and genuinely unavailable symlinks must return `PASS_WITH_DECLARED_FAILURES (13)`, exit 3, with every command exiting normally, empty setup errors and unchanged source. Expected command statuses are **86 PASS and six declared rows**. Declared failure and nonexecution categories remain separate. The scientific child exit vector remains `[0, 1, 0]`.

The exact integrated ledger Git blob is `1769bbf05cc2faff981d37974db6908392b33309`. Its 13 active predicates are unchanged; its recovered first-red metadata and retired history differ from the predecessor. The comparator therefore keeps a separate immutable baseline profile: `f40a6f1cc7d9c837aed1b55abfd15e1398bbaca5`, 91 commands, ledger blob `914d03fd9f32edec4184e8e2a1fdd2ea3721279f`. A matched five-failure baseline remains FAIL and never qualifies that subject. The [91-command predecessor expectations](R0028-windows-expected.md) are historical and do not qualify this union.

PR189 automatically runs only its separately commissioned six-controller hosted subset. Its full Windows population is deliberately **NOT RUN** by that PR workflow. Other pull requests and explicit full-workflow dispatch retain the full job. A subset PASS cannot satisfy this table or the distinct owner Windows 11 observation.

The [machine-readable expectations](R0028-windows-integrated-expected.json) list every required row. Missing, duplicate, reordered or substituted command identities, a stale profile, a wrong ledger/source binding, or unfinished execution must be rejected. The added aureole diagnostic must PASS with exit 0 and no declared debt.

| # | Command | Expected status | Exit | Declared IDs |
|---|---|---|---|---|
| 1 | `native-runner-contract` | PASS | 0 | — |
| 2 | `native-test-glob` | PASS_WITH_DECLARED_FAILURES | 0 | R28-L01, R28-L02, R28-L03, R28-L04, R28-L17 |
| 3 | `r0001-date-sinks` | PASS | 0 | — |
| 4 | `r0007-countdown` | PASS | 0 | — |
| 5 | `r0008-timezone` | PASS | 0 | — |
| 6 | `r0009-date-selection` | PASS | 0 | — |
| 7 | `r000f-intent` | PASS | 0 | — |
| 8 | `r000f-reset` | PASS | 0 | — |
| 9 | `r0010-preferences` | PASS | 0 | — |
| 10 | `r0011-storage` | PASS | 0 | — |
| 11 | `r0012-clipboard` | PASS | 0 | — |
| 12 | `r0012-effects` | PASS | 0 | — |
| 13 | `r0017-cloud-visibility` | PASS | 0 | — |
| 14 | `r0017-contract` | PASS | 0 | — |
| 15 | `r0017-transport` | PASS | 0 | — |
| 16 | `r0017-weather` | PASS | 0 | — |
| 17 | `r0018-appearance` | PASS | 0 | — |
| 18 | `r0018-timetable-contrast` | PASS | 0 | — |
| 19 | `r0019-date-disclosure` | PASS | 0 | — |
| 20 | `r001a-radio` | PASS | 0 | — |
| 21 | `r001d-lifecycle` | PASS | 0 | — |
| 22 | `r001f-deadline` | PASS | 0 | — |
| 23 | `r0020-clock` | PASS | 0 | — |
| 24 | `r0021-reveal` | PASS | 0 | — |
| 25 | `r0022-baseline-balance` | PASS | 0 | — |
| 26 | `r0022-lunar-consumers` | PASS_WITH_DECLARED_FAILURES | 0 | R28-L08, R28-L09 |
| 27 | `r0023-metadata` | PASS | 0 | — |
| 28 | `r0025-continuity` | PASS | 0 | — |
| 29 | `r0025-lifecycle` | PASS | 0 | — |
| 30 | `r0040-phase1-rain` | PASS | 0 | — |
| 31 | `native-test-glob-mjs` | PASS | 0 | — |
| 32 | `r0009-date-mutations` | PASS | 0 | — |
| 33 | `r000f-mutations` | PASS | 0 | — |
| 34 | `r000f-reset-mutations` | PASS | 0 | — |
| 35 | `r0010-mutations` | PASS | 0 | — |
| 36 | `r0036-mutations` | PASS | 0 | — |
| 37 | `r0011-mutations` | PASS | 0 | — |
| 38 | `r0012-effects-mutations` | PASS | 0 | — |
| 39 | `r0012-mutations` | PASS | 0 | — |
| 40 | `r0018-appearance-mutations` | PASS | 0 | — |
| 41 | `r001a-mutations` | PASS | 0 | — |
| 42 | `r001d-diagnostics` | PASS | 0 | — |
| 43 | `r001d-mutations` | PASS_WITH_DECLARED_FAILURES | 1 | R28-L10 |
| 44 | `r001f-mutations` | PASS | 0 | — |
| 45 | `r0022-native-navigation` | PASS | 0 | — |
| 46 | `r0023-mutations` | PASS | 0 | — |
| 47 | `r0025-mutations` | PASS | 0 | — |
| 48 | `rlgwo-docs-contract` | PASS | 0 | — |
| 49 | `v1_storage` | PASS | 0 | — |
| 50 | `r0022-lunar-consumers-direct` | PASS_WITH_DECLARED_FAILURES | 1 | R28-L15, R28-L16 |
| 51 | `tools-qa-r0021-native-sanitize` | PASS | 0 | — |
| 52 | `real-sky-moon-projection-cache` | PASS | 0 | — |
| 53 | `real-sky-native-lunar-boundaries` | PASS | 0 | — |
| 54 | `real-sky-mjs` | PASS | 0 | — |
| 55 | `real-sky-cjs` | PASS | 0 | — |
| 56 | `real-sky-native-head-handoff` | PASS | 0 | — |
| 57 | `moon-tests-cjs` | PASS | 0 | — |
| 58 | `py-real-sky-chromium_startup_defaults_test` | PASS | 0 | — |
| 59 | `py-real-sky-cp9_browser_runtime_test` | PASS | 0 | — |
| 60 | `py-real-sky-first_complete_scene_test` | PASS | 0 | — |
| 61 | `py-real-sky-generator_atomicity_test` | PASS | 0 | — |
| 62 | `py-real-sky-geography_harness_test` | PASS | 0 | — |
| 63 | `py-real-sky-initial_source_association_test` | PASS | 0 | — |
| 64 | `py-real-sky-moon_build_guard_test` | PASS | 0 | — |
| 65 | `py-real-sky-moon_runtime_identity_test` | PASS | 0 | — |
| 66 | `py-real-sky-native_entry_order_test` | PASS | 0 | — |
| 67 | `py-real-sky-native_horizon_build_test` | PASS | 0 | — |
| 68 | `py-real-sky-native_spectral_cache_build_test` | PASS | 0 | — |
| 69 | `py-real-sky-platform_acceptance_test` | PASS | 0 | — |
| 70 | `py-moon-build` | PASS | 0 | — |
| 71 | `py-test_installer_preview_normal_profile` | PASS | 0 | — |
| 72 | `py-test_install_select_asset` | PASS | 0 | — |
| 73 | `py-test_r0007_native_qualification` | PASS | 0 | — |
| 74 | `py-test_r0007_native_request` | PASS_WITH_DECLARED_FAILURES | 1 | R28-L12 |
| 75 | `py-test_r0007_operation_timing` | PASS | 0 | — |
| 76 | `py-test_r0007_public_delivery` | PASS | 0 | — |
| 77 | `py-test_r000f_native_helpers` | PASS | 0 | — |
| 78 | `py-test_r002a_qualification` | PASS | 0 | — |
| 79 | `py-test_regression_ledger` | PASS | 0 | — |
| 80 | `py-test_solar_continuity` | PASS | 0 | — |
| 81 | `py-test_verify_v1_pages` | PASS | 0 | — |
| 82 | `py-r0022-paint-cost` | PASS | 0 | — |
| 83 | `py-weather-no-timetable-assembly` | PASS | 0 | — |
| 84 | `py-weather-no-timetable-native-oracles` | PASS | 0 | — |
| 85 | `vendor-scientific` | PASS_WITH_DECLARED_FAILURES | 1 | R28-L13, R28-L14 |
| 86 | `real-sky-r0022-aureole-diagnostic` | PASS | 0 | — |
| 87 | `real-sky-r0034-a1-aureole-lattice` | PASS | 0 | — |
| 88 | `real-sky-r0035-scintillation` | PASS | 0 | — |
| 89 | `py-test_r0028_outcome_model` | PASS | 0 | — |
| 90 | `py-test_r0028_unittest_outcomes` | PASS | 0 | — |
| 91 | `py-test_r0028_scientific_binding` | PASS | 0 | — |
| 92 | `py-test_r0028_source_binding` | PASS | 0 | — |
