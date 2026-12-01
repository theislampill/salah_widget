# PR 188 (f40a6f1c) on Windows: full population VERDICT FAIL (second Windows round)

Machine: Windows 11, Python 3.11, Node 24.14, symlinks unavailable. Command: `python tools/cp9/run_native_regressions.py --output <fresh dir>` on a detached checkout of f40a6f1c. 92 result lines. Failing commands (all others as expected):

- r0009-date-mutations: FAIL {'passLines': 0, 'failLines': 0, 'unparsedOutput': True}
- py-test_regression_ledger: FAIL, 45 pass / 9 fail of 52
- vendor-scientific: FAIL {'passCases': 117, 'failCases': 0, 'notExecutedCases': 1}
- py-test_r0028_outcome_model: FAIL, 119 pass / 7 fail of 126
- py-test_r0028_scientific_binding: FAIL, 5 pass / 28 fail of 33

On aae42329 (PR 184) the same machine failed only outcome_model, unittest_outcomes and scientific_binding; r0009-date-mutations, py-test_regression_ledger and vendor-scientific are NEW failures on this stack (unittest_outcomes now passes).

## Checks already made on the owner's machine (so they need not be repeated)

- Same failures when the runner is started from PowerShell 7 instead of Git Bash: not a shell or MSYS path-conversion effect.
- Same failures with a short output directory; Windows long paths are enabled (LongPathsEnabled = 1): not path length.
- The hosted job "Six controllers (Windows, Python 3.11, Node 24.14)" PASSES on this head, so the difference is between that job and a FULL-population (or `--select`) run on a real checkout. The checkout here is a `git worktree` (its `.git` is a file, not a directory) on a machine where symlinks are unavailable.
- Decisive line for `r0009-date-mutations` (run alone with `--select`, short output path): the child dies immediately with
  `Error: ENOENT: no such file or directory, mkdtemp '<OUT>/tmp/r0009-date-mutations/date-mutations-XXXXXX'` at `tests/r0009-date-mutations.cjs:41` - the per-command temporary root the runner hands to the child does not exist when the child starts. On PR 184 (aae42329) this command passed on the same machine, so the stack's later commits regress it (the "isolate temporary-root control" change is the obvious suspect).

Below: per command, every ERROR/FAIL block (each cut to 45 lines) or, where there are none, the first 60 and last 25 lines of its log. Paths redacted (<OUT> = runner output directory, <REPO> = checkout).

## r0009-date-mutations

### r0009-date-mutations.log

```text
node:fs:3038
  return binding.mkdtemp(prefix, options.encoding);
                 ^

Error: ENOENT: no such file or directory, mkdtemp 'C:\Users\<user>\AppData\Local\Temp\claude\3a624686b9d4bc78\91953d09-ef73-4d15-a6a8-05a873a078b1\scratchpad\runner-pr188-f40a6f1c\tmp\r0009-date-mutations\date-mutations-XXXXXX'
    at Object.mkdtempSync (node:fs:3038:18)
    at Object.<anonymous> (C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\r0009-date-mutations.cjs:41:22)
    at Module._compile (node:internal/modules/cjs/loader:1812:14)
    at Object..js (node:internal/modules/cjs/loader:1943:10)
    at Module.load (node:internal/modules/cjs/loader:1533:32)
    at Module._load (node:internal/modules/cjs/loader:1335:12)
    at wrapModuleLoad (node:internal/modules/cjs/loader:255:19)
    at Module.executeUserEntryPoint [as runMain] (node:internal/modules/run_main:154:5)
    at node:internal/main/run_main_module:33:47 {
  errno: -4058,
  code: 'ENOENT',
  syscall: 'mkdtemp',
  path: 'C:\\Users\\<user>\\AppData\\Local\\Temp\\claude\\3a624686b9d4bc78\\91953d09-ef73-4d15-a6a8-05a873a078b1\\scratchpad\\runner-pr188-f40a6f1c\\tmp\\r0009-date-mutations\\date-mutations-XXXXXX'
}

Node.js v24.14.0

...
node:fs:3038
  return binding.mkdtemp(prefix, options.encoding);
                 ^

Error: ENOENT: no such file or directory, mkdtemp 'C:\Users\<user>\AppData\Local\Temp\claude\3a624686b9d4bc78\91953d09-ef73-4d15-a6a8-05a873a078b1\scratchpad\runner-pr188-f40a6f1c\tmp\r0009-date-mutations\date-mutations-XXXXXX'
    at Object.mkdtempSync (node:fs:3038:18)
    at Object.<anonymous> (C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\r0009-date-mutations.cjs:41:22)
    at Module._compile (node:internal/modules/cjs/loader:1812:14)
    at Object..js (node:internal/modules/cjs/loader:1943:10)
    at Module.load (node:internal/modules/cjs/loader:1533:32)
    at Module._load (node:internal/modules/cjs/loader:1335:12)
    at wrapModuleLoad (node:internal/modules/cjs/loader:255:19)
    at Module.executeUserEntryPoint [as runMain] (node:internal/modules/run_main:154:5)
    at node:internal/main/run_main_module:33:47 {
  errno: -4058,
  code: 'ENOENT',
  syscall: 'mkdtemp',
  path: 'C:\\Users\\<user>\\AppData\\Local\\Temp\\claude\\3a624686b9d4bc78\\91953d09-ef73-4d15-a6a8-05a873a078b1\\scratchpad\\runner-pr188-f40a6f1c\\tmp\\r0009-date-mutations\\date-mutations-XXXXXX'
}

Node.js v24.14.0

```

## py-test_regression_ledger

### py-test_regression_ledger.log

```text
======================================================================
FAIL: test_runner_ledger_mutants_fail_their_named_controls (test_regression_ledger.LedgerMutationTests.test_runner_ledger_mutants_fail_their_named_controls)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_regression_ledger.py", line 1563, in test_runner_ledger_mutants_fail_their_named_controls
    self.assertEqual(healthy.returncode, 0, healthy.stdout + healthy.stderr)
AssertionError: 1 != 0 : test_g09_same_case_with_different_message_prefix_fails (__main__.LedgerTests.test_g09_same_case_with_different_message_prefix_fails) ... ok
test_g06_repaired_case_with_active_entry_is_unexpected_pass (__main__.LedgerTests.test_g06_repaired_case_with_active_entry_is_unexpected_pass) ... ok
test_g08_malformed_wildcard_or_duplicate_entries_are_setup_errors (__main__.LedgerTests.test_g08_malformed_wildcard_or_duplicate_entries_are_setup_errors) ... ok
test_g07_abort_before_terminal_is_never_expected_fail (__main__.LedgerTests.test_g07_abort_before_terminal_is_never_expected_fail) ... ok
test_g10_new_unregistered_instrument_is_a_setup_error (__main__.PopulationTests.test_g10_new_unregistered_instrument_is_a_setup_error) ... ok
test_g10_deleted_or_unlisted_glob_member_is_a_setup_error (__main__.PopulationTests.test_g10_deleted_or_unlisted_glob_member_is_a_setup_error) ... ok
test_g10_registered_population_has_no_census_error (__main__.PopulationTests.test_g10_registered_population_has_no_census_error) ... ok
test_changed_retained_log_cannot_replace_classified_evidence (__main__.LedgerTests.test_changed_retained_log_cannot_replace_classified_evidence) ... ok
test_verdict_bearing_json_must_agree_with_inner_tap (__main__.LedgerTests.test_verdict_bearing_json_must_agree_with_inner_tap) ... ok
test_tap_and_named_json_compare_exact_titles_before_ledger_trimming (__main__.LedgerTests.test_tap_and_named_json_compare_exact_titles_before_ledger_trimming) ... ok
test_scoped_parser_refuses_source_changed_after_child_exit (__main__.PopulationTests.test_scoped_parser_refuses_source_changed_after_child_exit) ... ok
test_scientific_process_reports_must_agree_before_ledger_matching (__main__.PopulationTests.test_scientific_process_reports_must_agree_before_ledger_matching) ... 
  test_scientific_process_reports_must_agree_before_ledger_matching (__main__.PopulationTests.test_scientific_process_reports_must_agree_before_ledger_matching) (mode='matching') ... FAIL
test_scoped_parser_cannot_execute_helper_bytes_other_than_the_bound_snapshot (__main__.PopulationTests.test_scoped_parser_cannot_execute_helper_bytes_other_than_the_bound_snapshot) ... ok
test_scoped_title_matches_utf8_tap_for_lone_and_paired_surrogates (__main__.PopulationTests.test_scoped_title_matches_utf8_tap_for_lone_and_paired_surrogates) ... ok
test_unittest_typed_summary_must_match_named_observations (__main__.PopulationTests.test_unittest_typed_summary_must_match_named_observations) ... ok
test_unittest_observed_unfinished_start_cannot_pass_with_a_smaller_footer (__main__.PopulationTests.test_unittest_observed_unfinished_start_cannot_pass_with_a_smaller_footer) ... ok
test_unittest_typed_run_stop_cannot_precede_later_observations (__main__.PopulationTests.test_unittest_typed_run_stop_cannot_precede_later_observations) ... ok

```

```text
======================================================================
FAIL: test_scientific_process_reports_must_agree_before_ledger_matching (__main__.PopulationTests.test_scientific_process_reports_must_agree_before_ledger_matching) (mode='matching')
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\Users\<user>\AppData\Local\Temp\claude\3a624686b9d4bc78\91953d09-ef73-4d15-a6a8-05a873a078b1\scratchpad\runner-pr188-f40a6f1c\tmp\c-3f094a34af39\tmpx1s_830p\tests\test_regression_ledger.py", line 1329, in test_scientific_process_reports_must_agree_before_ledger_matching
    self.assertEqual(row["status"], "FAIL" if reason else runner.DECLARED, row["output"])
AssertionError: 'FAIL' != 'PASS_WITH_DECLARED_FAILURES'
- FAIL
+ PASS_WITH_DECLARED_FAILURES
 : {'format': 'scientific', 'status': 'FAIL', 'executionProven': False, 'counts': {'passCases': 1, 'failCases': 1, 'notExecutedCases': 0}, 'reason': 'scientific child exit code 0 disagrees with execution or runtime terminal: scientific-js; node: typed runtime channel is incomplete; javascript: reporter lifecycle is unfinished; javascript: reporter root plan does not reconcile with the observed population; javascript: reporter global summary is missing; javascript: missing expected test: tests/pr

----------------------------------------------------------------------
Ran 17 tests in 19.492s

FAILED (failures=1)


```

```text
======================================================================
FAIL: test_malformed_scientific_process_facts_preserve_terminal_receipt_without_credit (test_regression_ledger.PopulationTests.test_malformed_scientific_process_facts_preserve_terminal_receipt_without_credit) (mode='integer')
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_regression_ledger.py", line 1429, in test_malformed_scientific_process_facts_preserve_terminal_receipt_without_credit
    self.assertEqual(result["verdict"], "PASS_WITH_DECLARED_FAILURES (1)")
AssertionError: 'FAIL' != 'PASS_WITH_DECLARED_FAILURES (1)'
- FAIL
+ PASS_WITH_DECLARED_FAILURES (1)


```

```text
======================================================================
FAIL: test_scientific_cancelled_child_cannot_satisfy_an_exact_failure_declaration (test_regression_ledger.PopulationTests.test_scientific_cancelled_child_cannot_satisfy_an_exact_failure_declaration)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_regression_ledger.py", line 1200, in test_scientific_cancelled_child_cannot_satisfy_an_exact_failure_declaration
    self.assertEqual(output["scientificJs"], {"exitCode": child.returncode, "counts": tap["counts"]})
AssertionError: {'exi[26 chars]ts': 0, 'pass': 0, 'fail': 0, 'cancelled': 0, [20 chars]: 0}} != {'exi[26 chars]ts': 1, 'pass': 0, 'fail': 0, 'cancelled': 1, [20 chars]: 0}}
- {'counts': {'cancelled': 0,
?                          ^

+ {'counts': {'cancelled': 1,
?                          ^

              'fail': 0,
              'pass': 0,
              'skipped': 0,
-             'tests': 0,
?                      ^

+             'tests': 1,
?                      ^

              'todo': 0},
   'exitCode': 1}

```

```text
======================================================================
FAIL: test_scientific_denominator_is_relative_to_the_child_terminal (test_regression_ledger.PopulationTests.test_scientific_denominator_is_relative_to_the_child_terminal) (label='full')
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_regression_ledger.py", line 1172, in test_scientific_denominator_is_relative_to_the_child_terminal
    self.assertEqual((output["status"], output["counts"]["passCases"]), ("PASS", expected), output)
AssertionError: Tuples differ: ('FAIL', 2) != ('PASS', 4)

First differing element 0:
'FAIL'
'PASS'

- ('FAIL', 2)
+ ('PASS', 4) : {'format': 'scientific', 'status': 'FAIL', 'executionProven': False, 'counts': {'passCases': 2, 'failCases': 0, 'notExecutedCases': 0}, 'reason': 'scientific child exit code 0 disagrees with execution or runtime terminal: scientific-js; node: typed runtime channel is incomplete; javascript: reporter lifecycle is unfinished; javascript: reporter root plan does not reconcile with the observed population; javascript: reporter global summary is missing; javascript: missing expected t

```

```text
======================================================================
FAIL: test_scientific_process_reports_must_agree_before_ledger_matching (test_regression_ledger.PopulationTests.test_scientific_process_reports_must_agree_before_ledger_matching) (mode='matching')
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_regression_ledger.py", line 1329, in test_scientific_process_reports_must_agree_before_ledger_matching
    self.assertEqual(row["status"], "FAIL" if reason else runner.DECLARED, row["output"])
AssertionError: 'FAIL' != 'PASS_WITH_DECLARED_FAILURES'
- FAIL
+ PASS_WITH_DECLARED_FAILURES
 : {'format': 'scientific', 'status': 'FAIL', 'executionProven': False, 'counts': {'passCases': 1, 'failCases': 1, 'notExecutedCases': 0}, 'reason': 'scientific child exit code 0 disagrees with execution or runtime terminal: scientific-js; node: typed runtime channel is incomplete; javascript: reporter lifecycle is unfinished; javascript: reporter root plan does not reconcile with the observed population; javascript: reporter global summary is missing; javascript: missing expected test: tests/pr

```

```text
======================================================================
FAIL: test_scientific_setup_and_abnormal_exit_cannot_earn_case_credit (test_regression_ledger.PopulationTests.test_scientific_setup_and_abnormal_exit_cannot_earn_case_credit) (child='ordinary')
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_regression_ledger.py", line 1365, in test_scientific_setup_and_abnormal_exit_cannot_earn_case_credit
    self.assertEqual(row["status"], runner.DECLARED)
AssertionError: 'FAIL' != 'PASS_WITH_DECLARED_FAILURES'
- FAIL
+ PASS_WITH_DECLARED_FAILURES


```

```text
======================================================================
FAIL: test_scientific_setup_and_abnormal_exit_cannot_earn_case_credit (test_regression_ledger.PopulationTests.test_scientific_setup_and_abnormal_exit_cannot_earn_case_credit) (child='setup')
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_regression_ledger.py", line 1371, in test_scientific_setup_and_abnormal_exit_cannot_earn_case_credit
    self.assertIn("setup" if label == "setup" else "exit code 2", row["output"]["reason"])
AssertionError: 'setup' not found in 'scientific child exit code 1 disagrees with execution or runtime terminal: scientific-js; node: typed runtime channel is incomplete; javascript: reporter lifecycle is unfinished; javascript: reporter root plan does not reconcile with the observed population; javascript: reporter global summary is missing; scientific JavaScript typed outcomes disagree with child exit code 1; javascript: missing expected test: tests/probe.test.cjs :: ["diffuse-off is bit-ident

```

```text
======================================================================
FAIL: test_scientific_setup_and_abnormal_exit_cannot_earn_case_credit (test_regression_ledger.PopulationTests.test_scientific_setup_and_abnormal_exit_cannot_earn_case_credit) (child='abnormal')
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_regression_ledger.py", line 1377, in test_scientific_setup_and_abnormal_exit_cannot_earn_case_credit
    self.assertEqual(row["output"]["scientificJs"]["counts"], tap["counts"])
AssertionError: {'tests': 0, 'pass': 0, 'fail': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0} != {'tests': 1, 'pass': 0, 'fail': 1, 'cancelled': 0, 'skipped': 0, 'todo': 0}
- {'cancelled': 0, 'fail': 0, 'pass': 0, 'skipped': 0, 'tests': 0, 'todo': 0}
?                          ^                                    ^

+ {'cancelled': 0, 'fail': 1, 'pass': 0, 'skipped': 0, 'tests': 1, 'todo': 0}
?                          ^                                    ^


```

```text
======================================================================
FAIL: test_unreadable_logs_keep_exited_rows_in_the_persisted_receipt (test_regression_ledger.PopulationTests.test_unreadable_logs_keep_exited_rows_in_the_persisted_receipt) (index=2)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_regression_ledger.py", line 1466, in test_unreadable_logs_keep_exited_rows_in_the_persisted_receipt
    self.assertEqual(row["output"]["scientificJs"],
AssertionError: {'exi[26 chars]ts': 0, 'pass': 0, 'fail': 0, 'cancelled': 0, [20 chars]: 0}} != {'exi[26 chars]ts': 1, 'pass': 0, 'fail': 1, 'cancelled': 0, [20 chars]: 0}}
  {'counts': {'cancelled': 0,
-             'fail': 0,
?                     ^

+             'fail': 1,
?                     ^

              'pass': 0,
              'skipped': 0,
-             'tests': 0,
?                      ^

+             'tests': 1,
?                      ^

              'todo': 0},
   'exitCode': 1}

----------------------------------------------------------------------
Ran 52 tests in 61.769s

FAILED (failures=9)

```

## vendor-scientific

### vendor-scientific.log

```text
viewer-build 0
scientific-js 7
scientific-python 0

...
viewer-build 0
scientific-js 7
scientific-python 0

```

### scientific-js.log

```text
node:internal/test_runner/harness:121
      throw err;
      ^

Error [ERR_UNSUPPORTED_ESM_URL_SCHEME]: Only URLs with a scheme in: file, data, and node are supported by the default ESM loader. On Windows, absolute paths must be valid file:// URLs. Received protocol 'c:'
    at throwIfUnsupportedURLScheme (node:internal/modules/esm/load:195:11)
    at defaultLoadSync (node:internal/modules/esm/load:142:3)
    at #loadAndMaybeBlockOnLoaderThread (node:internal/modules/esm/loader:796:12)
    at #loadSync (node:internal/modules/esm/loader:816:49)
    at ModuleLoader.load (node:internal/modules/esm/loader:781:26)
    at ModuleLoader.loadAndTranslate (node:internal/modules/esm/loader:526:31)
    at #getOrCreateModuleJobAfterResolve (node:internal/modules/esm/loader:577:36)
    at afterResolve (node:internal/modules/esm/loader:625:52)
    at ModuleLoader.getOrCreateModuleJob (node:internal/modules/esm/loader:631:12)
    at onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:650:32) {
  code: 'ERR_UNSUPPORTED_ESM_URL_SCHEME'
}

Node.js v24.14.0

...
node:internal/test_runner/harness:121
      throw err;
      ^

Error [ERR_UNSUPPORTED_ESM_URL_SCHEME]: Only URLs with a scheme in: file, data, and node are supported by the default ESM loader. On Windows, absolute paths must be valid file:// URLs. Received protocol 'c:'
    at throwIfUnsupportedURLScheme (node:internal/modules/esm/load:195:11)
    at defaultLoadSync (node:internal/modules/esm/load:142:3)
    at #loadAndMaybeBlockOnLoaderThread (node:internal/modules/esm/loader:796:12)
    at #loadSync (node:internal/modules/esm/loader:816:49)
    at ModuleLoader.load (node:internal/modules/esm/loader:781:26)
    at ModuleLoader.loadAndTranslate (node:internal/modules/esm/loader:526:31)
    at #getOrCreateModuleJobAfterResolve (node:internal/modules/esm/loader:577:36)
    at afterResolve (node:internal/modules/esm/loader:625:52)
    at ModuleLoader.getOrCreateModuleJob (node:internal/modules/esm/loader:631:12)
    at onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:650:32) {
  code: 'ERR_UNSUPPORTED_ESM_URL_SCHEME'
}

Node.js v24.14.0

```

### scientific-python.log

```text
test_actual_primary_hash_and_count (authenticated_import_test.AuthenticatedImportTests.test_actual_primary_hash_and_count) ... ok
test_catalogue_measured_field_coverage (authenticated_import_test.AuthenticatedImportTests.test_catalogue_measured_field_coverage) ... ok
test_distance_sentinel_is_not_a_hundred_kiloparsec_star (authenticated_import_test.AuthenticatedImportTests.test_distance_sentinel_is_not_a_hundred_kiloparsec_star) ... ok
test_faint_records_excluded_unless_required (authenticated_import_test.AuthenticatedImportTests.test_faint_records_excluded_unless_required) ... ok
test_full_source_selection_includes_all_fifty_non_hip_records (authenticated_import_test.AuthenticatedImportTests.test_full_source_selection_includes_all_fifty_non_hip_records) ... ok
test_invalid_ra_and_nan_fail (authenticated_import_test.AuthenticatedImportTests.test_invalid_ra_and_nan_fail) ... ok
test_mismatched_high_precision_angles_reject (authenticated_import_test.AuthenticatedImportTests.test_mismatched_high_precision_angles_reject) ... ok
test_missing_colour_not_spectral_fabrication (authenticated_import_test.AuthenticatedImportTests.test_missing_colour_not_spectral_fabrication) ... ok
test_motion_convention_is_tangent_not_ra_coordinate_rate (authenticated_import_test.AuthenticatedImportTests.test_motion_convention_is_tangent_not_ra_coordinate_rate) ... ok
test_no_hip_still_has_stable_identity (authenticated_import_test.AuthenticatedImportTests.test_no_hip_still_has_stable_identity) ... ok
test_raw_constellation_error_not_silently_relabelled (authenticated_import_test.AuthenticatedImportTests.test_raw_constellation_error_not_silently_relabelled) ... ok
test_source_rv_zero_is_ambiguous_not_observed_zero (authenticated_import_test.AuthenticatedImportTests.test_source_rv_zero_is_ambiguous_not_observed_zero) ... ok
test_stable_sorted_unique_ids (authenticated_import_test.AuthenticatedImportTests.test_stable_sorted_unique_ids) ... ok
test_sun_never_becomes_fixed_star (authenticated_import_test.AuthenticatedImportTests.test_sun_never_becomes_fixed_star) ... ok
test_variable_magnitude_order_not_brightness_word_order (authenticated_import_test.AuthenticatedImportTests.test_variable_magnitude_order_not_brightness_word_order) ... ok
test_wrong_input_hash_rejected_before_output (authenticated_import_test.AuthenticatedImportTests.test_wrong_input_hash_rejected_before_output) ... ok
test_zero_bv_and_zero_dec_motion_are_values (authenticated_import_test.AuthenticatedImportTests.test_zero_bv_and_zero_dec_motion_are_values) ... ok
test_conditions_not_measured_weather (cp6_data_test.CP6DataTests.test_conditions_not_measured_weather) ... ok
test_fixture_matrix (cp6_data_test.CP6DataTests.test_fixture_matrix) ... ok
test_fixture_numbers (cp6_data_test.CP6DataTests.test_fixture_numbers) ... ok
test_no_new_generated_point_source_dataset (cp6_data_test.CP6DataTests.test_no_new_generated_point_source_dataset) ... ok
test_builder_exists_and_source_bundle_is_offline (cp74_viewer_test.CP74ViewerTests.test_builder_exists_and_source_bundle_is_offline) ... ok
test_scene_definitions_are_retained_and_explicit (cp74_viewer_test.CP74ViewerTests.test_scene_definitions_are_retained_and_explicit) ... ok
test_manifest_rejects_changed_payload (cp75_seal_test.SealTests.test_manifest_rejects_changed_payload) ... ok
test_manifest_rejects_missing_and_unlisted_payload (cp75_seal_test.SealTests.test_manifest_rejects_missing_and_unlisted_payload) ... ok
test_payload_excludes_caches_fonts_and_uncompressed_duplicate (cp75_seal_test.SealTests.test_payload_excludes_caches_fonts_and_uncompressed_duplicate) ... ok
test_symlinks_never_pull_external_bytes_into_archive (cp75_seal_test.SealTests.test_symlinks_never_pull_external_bytes_into_archive) ... skipped 'host cannot create symlinks'
test_current_viewer_and_worker_builder_exist (cp75_viewer_test.CP75ViewerTests.test_current_viewer_and_worker_builder_exist) ... ok
test_default_tier_keeps_fine_structure (cp75_viewer_test.CP75ViewerTests.test_default_tier_keeps_fine_structure) ... ok
test_manifest_pins_every_runtime_asset_byte (cp75_viewer_test.CP75ViewerTests.test_manifest_pins_every_runtime_asset_byte) ... ok
test_viewer_includes_explicit_fallback_fault_status_and_no_remote_scripts (cp75_viewer_test.CP75ViewerTests.test_viewer_includes_explicit_fallback_fault_status_and_no_remote_scripts) ... ok
test_alias_shared_with_runtime_is_not_faint_background (cp7_diffuse_builder_test.DiffuseBuilderTests.test_alias_shared_with_runtime_is_not_faint_background) ... ok
test_area_rebin_preserves_flux_and_constant_field (cp7_diffuse_builder_test.DiffuseBuilderTests.test_area_rebin_preserves_flux_and_constant_field) ... ok
test_asset_cannot_call_itself_a_survey (cp7_diffuse_builder_test.DiffuseBuilderTests.test_asset_cannot_call_itself_a_survey) ... ok
test_components_linked_transitively_to_runtime_are_excluded (cp7_diffuse_builder_test.DiffuseBuilderTests.test_components_linked_transitively_to_runtime_are_excluded) ... ok
test_deposition_conserves_flux_at_wrap_and_poles (cp7_diffuse_builder_test.DiffuseBuilderTests.test_deposition_conserves_flux_at_wrap_and_poles) ... ok
test_duplicate_hyg_identity_refused (cp7_diffuse_builder_test.DiffuseBuilderTests.test_duplicate_hyg_identity_refused) ... ok
test_missing_component_primary_is_withheld (cp7_diffuse_builder_test.DiffuseBuilderTests.test_missing_component_primary_is_withheld) ... ok
test_photometric_drift_is_refused (cp7_diffuse_builder_test.DiffuseBuilderTests.test_photometric_drift_is_refused) ... ok
test_ra_periodicity (cp7_diffuse_builder_test.DiffuseBuilderTests.test_ra_periodicity) ... ok
test_rebin_rejects_nondividing_factor (cp7_diffuse_builder_test.DiffuseBuilderTests.test_rebin_rejects_nondividing_factor) ... ok
test_rejects_negative_flux_and_invalid_filter (cp7_diffuse_builder_test.DiffuseBuilderTests.test_rejects_negative_flux_and_invalid_filter) ... ok
test_runtime_emitter_and_withheld_both_excluded (cp7_diffuse_builder_test.DiffuseBuilderTests.test_runtime_emitter_and_withheld_both_excluded) ... ok
test_smoothing_azimuth_rotation_commutes (cp7_diffuse_builder_test.DiffuseBuilderTests.test_smoothing_azimuth_rotation_commutes) ... ok
test_smoothing_conserves_flux (cp7_diffuse_builder_test.DiffuseBuilderTests.test_smoothing_conserves_flux) ... ok
test_smoothing_preserves_constant_surface_brightness (cp7_diffuse_builder_test.DiffuseBuilderTests.test_smoothing_preserves_constant_surface_brightness) ... ok
test_source_only_ambiguous_groups_not_invented_deblending (cp7_diffuse_builder_test.DiffuseBuilderTests.test_source_only_ambiguous_groups_not_invented_deblending) ... ok
test_spherical_cell_areas_cover_sphere (cp7_diffuse_builder_test.DiffuseBuilderTests.test_spherical_cell_areas_cover_sphere) ... ok
test_sun_not_stellar_field (cp7_diffuse_builder_test.DiffuseBuilderTests.test_sun_not_stellar_field) ... ok
test_all_runtime_rows_absent_not_just_bright_emitters (cp7_diffuse_builder_test.RetainedAssetTests.test_all_runtime_rows_absent_not_just_bright_emitters) ... ok
test_all_tiers_have_same_source_flux_and_closed_production_gate (cp7_diffuse_builder_test.RetainedAssetTests.test_all_tiers_have_same_source_flux_and_closed_production_gate) ... ok
test_asset_hashes_and_finite_nonnegative_values (cp7_diffuse_builder_test.RetainedAssetTests.test_asset_hashes_and_finite_nonnegative_values) ... ok
test_full_source_partition_counts (cp7_diffuse_builder_test.RetainedAssetTests.test_full_source_partition_counts) ... ok
test_partition_trace_has_unique_ids_and_no_point_rows_as_residual (cp7_diffuse_builder_test.RetainedAssetTests.test_partition_trace_has_unique_ids_and_no_point_rows_as_residual) ... ok
test_all_centres_roundtrip (cp7_real_source_test.Geometry.test_all_centres_roundtrip) ... ok
test_bad_parameters (cp7_real_source_test.Geometry.test_bad_parameters) ... ok
test_base_faces (cp7_real_source_test.Geometry.test_base_faces) ... ok
test_nested_parent (cp7_real_source_test.Geometry.test_nested_parent) ... ok
test_unit_vectors_and_area (cp7_real_source_test.Geometry.test_unit_vectors_and_area) ... ok
test_wrap (cp7_real_source_test.Geometry.test_wrap) ... ok
...
test_faint_required_endpoint_retained (importer_test.ImportTests.test_faint_required_endpoint_retained) ... ok
test_missing_colour_preserved (importer_test.ImportTests.test_missing_colour_preserved) ... ok
test_nan_coordinates_raise_not_silently_ignored (importer_test.ImportTests.test_nan_coordinates_raise_not_silently_ignored) ... ok
test_reject_out_of_range_ra (importer_test.ImportTests.test_reject_out_of_range_ra) ... ok
test_sol_excluded_even_if_named_oddly (importer_test.ImportTests.test_sol_excluded_even_if_named_oddly) ... ok
test_uncertain_zero_rv_preserved_as_unknown (importer_test.ImportTests.test_uncertain_zero_rv_preserved_as_unknown) ... ok
test_units_hours_to_degrees_and_motion (importer_test.ImportTests.test_units_hours_to_degrees_and_motion) ... ok
test_zero_bv_is_measurement_not_falsy_default (importer_test.ImportTests.test_zero_bv_is_measurement_not_falsy_default) ... ok
test_all_source_blobs_authenticate (ontology_builder_test.OntologyBuilderTests.test_all_source_blobs_authenticate) ... ok
test_bad_pair_count_rejected (ontology_builder_test.OntologyBuilderTests.test_bad_pair_count_rejected) ... ok
test_boundary_adjacent_regions_are_distinct (ontology_builder_test.OntologyBuilderTests.test_boundary_adjacent_regions_are_distinct) ... ok
test_faint_anchor_is_exception_not_brightened (ontology_builder_test.OntologyBuilderTests.test_faint_anchor_is_exception_not_brightened) ... ok
test_incomplete_pattern_population_rejected (ontology_builder_test.OntologyBuilderTests.test_incomplete_pattern_population_rejected) ... ok
test_table_incomplete_rejected (ontology_builder_test.OntologyBuilderTests.test_table_incomplete_rejected) ... ok
test_tampered_source_rejected (ontology_builder_test.OntologyBuilderTests.test_tampered_source_rejected) ... ok
test_normalised_spectral_shapes (spectral_assets_test.SpectralAssets.test_normalised_spectral_shapes) ... ok
test_quality_rejection_is_preserved (spectral_assets_test.SpectralAssets.test_quality_rejection_is_preserved) ... ok
test_retained_inputs_are_authenticated (spectral_assets_test.SpectralAssets.test_retained_inputs_are_authenticated) ... ok
test_runtime_retains_actual_spectral_metadata (spectral_assets_test.SpectralAssets.test_runtime_retains_actual_spectral_metadata) ... ok

----------------------------------------------------------------------
Ran 117 tests in 5.292s

OK (skipped=1)

```

### viewer-build.log

```text
{
  "path": "dist\\accepted-physical-sky-viewer.html",
  "bytes": 11472411,
  "sha256": "8b2b9feb92ac4afd6b8a2b9478c49a9cc88b51f366d450f32f3b69e10e7a31dc",
  "worker": true,
  "networkRequired": false
}

...
{
  "path": "dist\\accepted-physical-sky-viewer.html",
  "bytes": 11472411,
  "sha256": "8b2b9feb92ac4afd6b8a2b9478c49a9cc88b51f366d450f32f3b69e10e7a31dc",
  "worker": true,
  "networkRequired": false
}

```

## py-test_r0028_outcome_model

### py-test_r0028_outcome_model.log

```text
======================================================================
FAIL: test_scientific_timeout_retains_a_completed_viewer_failure (test_r0028_interruption_evidence.InterruptionEvidenceTests.test_scientific_timeout_retains_a_completed_viewer_failure)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_interruption_evidence.py", line 252, in test_scientific_timeout_retains_a_completed_viewer_failure
    self.assertTrue(ready, 'the timeout must be armed only after the intended JS child is ready')
AssertionError: False is not true : the timeout must be armed only after the intended JS child is ready

```

```text
======================================================================
FAIL: test_scientific_viewer_exit_contradiction_cannot_invent_a_passing_builder (test_r0028_interruption_evidence.InterruptionEvidenceTests.test_scientific_viewer_exit_contradiction_cannot_invent_a_passing_builder)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_interruption_evidence.py", line 277, in test_scientific_viewer_exit_contradiction_cannot_invent_a_passing_builder
    self.assertEqual([child['exitCode'] for child in actual['commands']], [1, 0, 0])
AssertionError: Lists differ: [1, 7, 0] != [1, 0, 0]

First differing element 1:
7
0

- [1, 7, 0]
?     ^

+ [1, 0, 0]
?     ^


```

```text
======================================================================
FAIL: test_extra_runtime_event_does_not_pass_a_negative_harness_control (test_r0028_mutation_sites.MutationAssertionSiteTests.test_extra_runtime_event_does_not_pass_a_negative_harness_control)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_mutation_sites.py", line 248, in test_extra_runtime_event_does_not_pass_a_negative_harness_control
    self.assertTrue(result['control']['passed'], result)
AssertionError: False is not true : {'result': {'detected': False, 'category': 'harness', 'reason': 'fixture or case error: ordinary held star positions remain stable across a healthy render (SetupError) | first accepted target cannot retain the unresolved-coordinate projection (SetupError) | same-day explicit preview anchor correction reprojects accepted stars (SetupError) | ordinary twilight requires occlusion outside the fading lunar group (SetupError) | accepted sky/UI does not wait for unkn

```

```text
======================================================================
FAIL: test_real_mask_fault_cannot_credit_the_moon_ready_comparison (test_r0028_mutation_sites.MutationAssertionSiteTests.test_real_mask_fault_cannot_credit_the_moon_ready_comparison)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_mutation_sites.py", line 142, in test_real_mask_fault_cannot_credit_the_moon_ready_comparison
    self.assertEqual(result['result']['category'], 'wrong-assertion')
AssertionError: 'harness' != 'wrong-assertion'
- harness
+ wrong-assertion


```

```text
======================================================================
FAIL: test_real_projection_failure_retains_a_later_uncaught_exception (test_r0028_mutation_sites.MutationAssertionSiteTests.test_real_projection_failure_retains_a_later_uncaught_exception)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_mutation_sites.py", line 193, in test_real_projection_failure_retains_a_later_uncaught_exception
    self.assertTrue(verdict['result']['detected'], verdict)
AssertionError: False is not true : {'result': {'detected': False, 'category': 'harness', 'reason': 'fixture or case error: ordinary held star positions remain stable across a healthy render (SetupError) | first accepted target cannot retain the unresolved-coordinate projection (SetupError) | same-day explicit preview anchor correction reprojects accepted stars (SetupError) | ordinary twilight requires occlusion outside the fading lunar group (SetupError) | accepted sky/UI does not wait for unkn

```

```text
======================================================================
FAIL: test_real_stale_pending_fault_cannot_credit_the_commit_comparison (test_r0028_mutation_sites.MutationAssertionSiteTests.test_real_stale_pending_fault_cannot_credit_the_commit_comparison)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_mutation_sites.py", line 179, in test_real_stale_pending_fault_cannot_credit_the_commit_comparison
    self.assertEqual(result['result']['category'], 'wrong-assertion')
AssertionError: 'harness' != 'wrong-assertion'
- harness
+ wrong-assertion


```

```text
======================================================================
FAIL: test_node_reporter_typed_events_complete_with_tap_diagnostics (test_r0028_channel_scopes.ChannelScopeTests.test_node_reporter_typed_events_complete_with_tap_diagnostics)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_channel_scopes.py", line 139, in test_node_reporter_typed_events_complete_with_tap_diagnostics
    self.assertEqual(result.returncode, 0, result.stderr.decode())
AssertionError: 7 != 0 : node:internal/test_runner/harness:121

      throw err;

      ^



Error [ERR_UNSUPPORTED_ESM_URL_SCHEME]: Only URLs with a scheme in: file, data, and node are supported by the default ESM loader. On Windows, absolute paths must be valid file:// URLs. Received protocol 'c:'

    at throwIfUnsupportedURLScheme (node:internal/modules/esm/load:195:11)

    at defaultLoadSync (node:internal/modules/esm/load:142:3)

    at #loadAndMaybeBlockOnLoaderThread (node:internal/modules/esm/loader:796:12)

    at #loadSync (node:internal/modules/esm/loader:816:49)

    at ModuleLoader.load (node:internal/modules/esm/loader:781:26)

    at ModuleLoader.loadAndTranslate (node:internal/modules/esm/loader:526:31)

    at #getOrCreateModuleJobAfterResolve (node:internal/modules/esm/loader:577:36)

    at afterResolve (node:internal/modules/esm/loader:625:52)

    at ModuleLoader.getOrCreateModuleJob (node:internal/modules/esm/loader:631:12)

    at onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:650:32) {

  code: 'ERR_UNSUPPORTED_ESM_URL_SCHEME'

}



Node.js v24.14.0


```

## py-test_r0028_scientific_binding

### py-test_r0028_scientific_binding.log

```text
======================================================================
FAIL: test_nested_scientific_receipt_uses_the_original_temporary_root (test_r0028_scientific_binding.ScientificBindingTests.test_nested_scientific_receipt_uses_the_original_temporary_root)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_binding.py", line 265, in test_nested_scientific_receipt_uses_the_original_temporary_root
    self.assertEqual(child.returncode, 3,
AssertionError: 1 != 3 : ("vendor-scientific 1 FAIL {'passCases': 2, 'failCases': 0, 'notExecutedCases': 0}\nVERDICT FAIL\n", [{'name': 'viewer-build', 'execution': {'state': 'exited', 'returnCode': 0}, 'workingDirectory': 'C:\\Users\\<user>\\AppData\\Local\\Temp\\claude\\3a624686b9d4bc78\\91953d09-ef73-4d15-a6a8-05a873a078b1\\scratchpad\\runner-pr188-f40a6f1c\\tmp\\c-ab2ef0d59404\\cp9-science-l18wavuu\\science', 'launchedCommand': ['C:\\Users\\<user>\\AppData\\Local\\Programs\\Python\\Python311

```

```text
======================================================================
FAIL: test_receipt_binds_invocation_and_canonical_output_directory (test_r0028_scientific_binding.ScientificBindingTests.test_receipt_binds_invocation_and_canonical_output_directory)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_binding.py", line 96, in test_receipt_binds_invocation_and_canonical_output_directory
    result = self.read_success(out, self.invoke(out))
             ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_binding.py", line 80, in read_success
    self.assertEqual(child.returncode, 0,
AssertionError: 1 != 0 : ('viewer-build 0\nscientific-js 7\nscientific-python 0\n', [{'name': 'viewer-build', 'execution': {'state': 'exited', 'returnCode': 0}, 'workingDirectory': 'C:\\Users\\<user>\\AppData\\Local\\Temp\\claude\\3a624686b9d4bc78\\91953d09-ef73-4d15-a6a8-05a873a078b1\\scratchpad\\runner-pr188-f40a6f1c\\tmp\\c-a196be51e4b2\\r0028-science-binding-srfofvqz\\child-temp\\cp9-science-l7i7y6d9\\science', 'launchedCommand': ['C:\\Users\\<user>\\AppData\\Local\\Programs\\Python\\Python3

```

```text
======================================================================
FAIL: test_receipt_hashes_every_closed_child_log (test_r0028_scientific_binding.ScientificBindingTests.test_receipt_hashes_every_closed_child_log)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_binding.py", line 130, in test_receipt_hashes_every_closed_child_log
    result = self.read_success(out, self.invoke(out))
             ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_binding.py", line 80, in read_success
    self.assertEqual(child.returncode, 0,
AssertionError: 1 != 0 : ('viewer-build 0\nscientific-js 7\nscientific-python 0\n', [{'name': 'viewer-build', 'execution': {'state': 'exited', 'returnCode': 0}, 'workingDirectory': 'C:\\Users\\<user>\\AppData\\Local\\Temp\\claude\\3a624686b9d4bc78\\91953d09-ef73-4d15-a6a8-05a873a078b1\\scratchpad\\runner-pr188-f40a6f1c\\tmp\\c-a196be51e4b2\\r0028-science-binding-namgniz_\\child-temp\\cp9-science-amqgkhfv\\science', 'launchedCommand': ['C:\\Users\\<user>\\AppData\\Local\\Programs\\Python\\Python3

```

```text
======================================================================
FAIL: test_registered_fresh_science_earns_only_its_exact_declaration (test_r0028_scientific_binding.ScientificBindingTests.test_registered_fresh_science_earns_only_its_exact_declaration)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_binding.py", line 240, in test_registered_fresh_science_earns_only_its_exact_declaration
    self.assertEqual(child.returncode, 3, child.stdout + child.stderr)
AssertionError: 1 != 3 : vendor-scientific 1 FAIL {'passCases': 2, 'failCases': 0, 'notExecutedCases': 0}
VERDICT FAIL


```

```text
======================================================================
FAIL: test_registered_prior_science_cannot_credit_a_new_failure (test_r0028_scientific_binding.ScientificBindingTests.test_registered_prior_science_cannot_credit_a_new_failure)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_binding.py", line 287, in test_registered_prior_science_cannot_credit_a_new_failure
    self.assertEqual([row['exitCode'] for row in old['commands']], [0, 1, 0], execution_diagnostics(old))
AssertionError: Lists differ: [0, 7, 0] != [0, 1, 0]

First differing element 1:
7
1

- [0, 7, 0]
?     ^

+ [0, 1, 0]
?     ^
 : [{'name': 'viewer-build', 'execution': {'state': 'exited', 'returnCode': 0}, 'workingDirectory': 'C:\\Users\\<user>\\AppData\\Local\\Temp\\claude\\3a624686b9d4bc78\\91953d09-ef73-4d15-a6a8-05a873a078b1\\scratchpad\\runner-pr188-f40a6f1c\\tmp\\c-a196be51e4b2\\r0028-science-binding-t6h8ckfn\\child-temp\\cp9-science-s7ewkehk\\science', 'launchedCommand': ['C:\\Users\\<user>\\AppData\\Local\\Programs\\Python\\Python311\\python.exe', 'C:\\Users\\<user>\\AppData\\Local\\Temp\\claude\\3a624686b9d4bc

```

```text
======================================================================
FAIL: test_standalone_run_api_does_not_invent_parent_provenance (test_r0028_scientific_binding.ScientificBindingTests.test_standalone_run_api_does_not_invent_parent_provenance)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_binding.py", line 153, in test_standalone_run_api_does_not_invent_parent_provenance
    result = self.read_success(out, self.invoke(out, token=None, direct=True))
             ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_binding.py", line 80, in read_success
    self.assertEqual(child.returncode, 0,
AssertionError: 1 != 0 : ('viewer-build 0\nscientific-js 7\nscientific-python 0\n', [{'name': 'viewer-build', 'execution': {'state': 'exited', 'returnCode': 0}, 'workingDirectory': 'C:\\Users\\<user>\\AppData\\Local\\Temp\\claude\\3a624686b9d4bc78\\91953d09-ef73-4d15-a6a8-05a873a078b1\\scratchpad\\runner-pr188-f40a6f1c\\tmp\\c-a196be51e4b2\\r0028-science-binding-jhpuw3cc\\child-temp\\cp9-science-eqpak_f6\\science', 'launchedCommand': ['C:\\Users\\<user>\\AppData\\Local\\Programs\\Python\\Python3

```

```text
======================================================================
FAIL: test_changed_failed_identity_conserves_an_unbound_non_dischargeable_failure (r0028_scientific_inventory_controls.RegisteredScientificInventoryControls.test_changed_failed_identity_conserves_an_unbound_non_dischargeable_failure)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 711, in test_changed_failed_identity_conserves_an_unbound_non_dischargeable_failure
    self.assert_unbound_failure('changed-failure-identity')
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 696, in assert_unbound_failure
    self.assert_failure_conserved(result, row)
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 656, in assert_failure_conserved
    self.assertTrue(any(case['name'] == 'scientific-js: beta' and case['state'] == 'fail'
AssertionError: False is not true

```

```text
======================================================================
FAIL: test_changed_inventory_bytes_withhold_credit_and_conserve_beta (r0028_scientific_inventory_controls.RegisteredScientificInventoryControls.test_changed_inventory_bytes_withhold_credit_and_conserve_beta)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 686, in test_changed_inventory_bytes_withhold_credit_and_conserve_beta
    self.assert_failure_conserved(result, row)
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 656, in assert_failure_conserved
    self.assertTrue(any(case['name'] == 'scientific-js: beta' and case['state'] == 'fail'
AssertionError: False is not true

```

```text
======================================================================
FAIL: test_current_complete_inventory_keeps_the_exact_declared_failure_name (r0028_scientific_inventory_controls.RegisteredScientificInventoryControls.test_current_complete_inventory_keeps_the_exact_declared_failure_name)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 662, in test_current_complete_inventory_keeps_the_exact_declared_failure_name
    self.assertEqual(child.returncode, 3, child.stdout + child.stderr)
AssertionError: 1 != 3 : vendor-scientific 1 FAIL {'passCases': 3, 'failCases': 0, 'notExecutedCases': 0}
VERDICT FAIL


```

```text
======================================================================
FAIL: test_displaced_failed_outcome_conserves_an_unbound_non_dischargeable_failure (r0028_scientific_inventory_controls.RegisteredScientificInventoryControls.test_displaced_failed_outcome_conserves_an_unbound_non_dischargeable_failure)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 708, in test_displaced_failed_outcome_conserves_an_unbound_non_dischargeable_failure
    self.assert_unbound_failure('displaced-failure')
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 696, in assert_unbound_failure
    self.assert_failure_conserved(result, row)
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 656, in assert_failure_conserved
    self.assertTrue(any(case['name'] == 'scientific-js: beta' and case['state'] == 'fail'
AssertionError: False is not true

```

```text
======================================================================
FAIL: test_malformed_required_channel_withholds_credit_and_conserves_beta (r0028_scientific_inventory_controls.RegisteredScientificInventoryControls.test_malformed_required_channel_withholds_credit_and_conserves_beta)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 691, in test_malformed_required_channel_withholds_credit_and_conserves_beta
    self.assert_failure_conserved(result, row)
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 656, in assert_failure_conserved
    self.assertTrue(any(case['name'] == 'scientific-js: beta' and case['state'] == 'fail'
AssertionError: False is not true

```

```text
======================================================================
FAIL: test_missing_failed_start_conserves_an_unbound_non_dischargeable_failure (r0028_scientific_inventory_controls.RegisteredScientificInventoryControls.test_missing_failed_start_conserves_an_unbound_non_dischargeable_failure)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 705, in test_missing_failed_start_conserves_an_unbound_non_dischargeable_failure
    self.assert_unbound_failure('missing-failed-start')
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 696, in assert_unbound_failure
    self.assert_failure_conserved(result, row)
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 656, in assert_failure_conserved
    self.assertTrue(any(case['name'] == 'scientific-js: beta' and case['state'] == 'fail'
AssertionError: False is not true

```

```text
======================================================================
FAIL: test_removed_method_with_current_tree_pin_withholds_all_case_credit (r0028_scientific_inventory_controls.RegisteredScientificInventoryControls.test_removed_method_with_current_tree_pin_withholds_all_case_credit)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 672, in test_removed_method_with_current_tree_pin_withholds_all_case_credit
    self.assert_failure_conserved(result, row)
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 656, in assert_failure_conserved
    self.assertTrue(any(case['name'] == 'scientific-js: beta' and case['state'] == 'fail'
AssertionError: False is not true

```

```text
======================================================================
FAIL: test_typed_identity_and_membership_mutations_are_behaviorally_killed (r0028_scientific_inventory_controls.ScientificInventoryMutationControls.test_typed_identity_and_membership_mutations_are_behaviorally_killed)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "C:\workspace\ai\salah_widget\.claude\worktrees\f-r0028-rest\tests\test_r0028_scientific_inventory.py", line 554, in test_typed_identity_and_membership_mutations_are_behaviorally_killed
    self.assertEqual(healthy.returncode, 0, healthy.stdout + healthy.stderr)
AssertionError: 1 != 0 : test_lone_surrogate_title_keeps_exact_runtime_identity (__main__.ScientificInventoryRegressionWitnesses.test_lone_surrogate_title_keeps_exact_runtime_identity) ... FAIL
test_title_path_follows_parent_across_defining_files (__main__.ScientificInventoryRegressionWitnesses.test_title_path_follows_parent_across_defining_files) ... FAIL
test_skipped_python_subtest_is_distinct_from_its_executed_method (__main__.ScientificInventoryRegressionWitnesses.test_skipped_python_subtest_is_distinct_from_its_executed_method) ... FAIL
test_repeated_python_ids_and_subtest_parameters_keep_occurrences (__main__.ScientificInventoryRuntimeControls.test_repeated_python_ids_and_subtest_parameters_keep_occurrences) ... FAIL
test_missing_extra_repeated_and_skip_members_fail_independently_of_tree_pin (__main__.ScientificInventoryRuntimeControls.test_missing_extra_repeated_and_skip_members_fail_independently_of_tree_pin) ... FAIL
test_incomplete_and_malformed_reporter_channels_conserve_failed_members (__main__.ScientificInventoryRuntimeControls.test_incomplete_and_malformed_reporter_channels_conserve_failed_members) ... FAIL
test_official_plan_and_summary_are_independent_completion_obligations (__main__.ScientificInventoryRuntimeControls.test_official_plan_and_summary_are_independent_completion_obligations) ... FAIL
test_stale_disposable_copy_is_refused_before_any_child_launch (__main__.ScientificInventoryRuntimeControls.test_stale_disposable_copy_is_refused_before_any_child_launch) ... ok
test_unbound_failed_outcomes_survive_identity_and_lifecycle_damage (__main__.ScientificInventoryRuntimeControls.test_unbound_failed_outcomes_survive_identity_and_lifecycle_damage) ... FAIL

```

(22 further blocks omitted; same suites)
