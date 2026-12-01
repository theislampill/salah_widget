# Independent Linux full-population readback

**Result: MATCHED.** This is a read-only inspection of downloaded evidence; no test or subject process was run.

Run: https://github.com/theislampill/salah_widget/actions/runs/46708916363

Actual source: `a329a04c91db155ad3844cd88e6d4fe2f80b254a`, tree `ed1cf50ebbcd4da95fab780ffc2428f629bf7925`. The pull-request merge-event SHA is separately recorded as `9d8d4ed34884f6419e4a0fb417b6596a0b3f26a2`; it is not substituted for the tested source head.

Host: Linux-7.0.0-1018-aws-x86_64-with-glibc2.39; Python 3.11.18; Node v24.14.0.

## Full population and ledger

- Exact verdict: **PASS_WITH_DECLARED_FAILURES (10)**; observed runner exit **3** in the gate caller receipt.
- All **91** planned names match the source plan, in order, with one normal terminal each: **86 PASS/0** rows and **five exactly declared** rows. No setup errors or source changes.
- The unchanged ledger has **13 active entries**, of which **10 apply** on this host. The real recorded capability is `symlink-unavailable: false`; L12, L14 and L17 are inapplicable.
- Exact declarations: `R28-L01`, `R28-L02`, `R28-L03`, `R28-L04`, `R28-L08`, `R28-L09`, `R28-L10`, `R28-L13`, `R28-L15`, `R28-L16`.
- Ledger SHA-256: `6e952b6b73be6589a8e8433b82420a67666ec11abd4dd159292894a68b34d968`; unchanged Git blob: `914d03fd9f32edec4184e8e2a1fdd2ea3721279f`.

## Launch records and scientific evidence

- All **91 outer launches** and **three scientific children** have verified preparation, attempted-child facts, no preparation errors, required roles, and matching recorded type/identity/file-hash observations. All **946** recorded paths were present at launch.
- Required runtime roles include working directory, owned temporary root and all three temporary environment directories, owner marker, channel, events, code and helper. Scientific records also include the results directory; the outer scientific wrapper includes its reservation marker.
- The actual scientific journal is complete, preserves its real **FAIL** producer status, and records **[0, 1, 0]** for viewer-build, scientific-js and scientific-python. The outer row receives only the existing **R28-L13** declaration on Linux.
- Journal bytes match the outer bound-evidence SHA-256; invocation and output directory agree. All three child tokens, human-log hashes and retained runtime-source hashes agree. Oracle/copy tree hashes match.
- Scientific journal SHA-256: `0bf5389ea89e20c0e280a3182df1f8f23764f764af7cde97969b7c4d163336c2`.

These checks validate retained observations at launch. They do not claim disposable workspaces still exist after normal cleanup.

## Six controllers

| Controller | Started | Passed | Failed / incomplete / not executed | Exit |
| --- | ---: | ---: | --- | ---: |
| `native-runner-contract` | 61 | 61 | 0 / 0 / 0 | 0 |
| `py-test_regression_ledger` | 52 | 52 | 0 / 0 / 0 | 0 |
| `py-test_r0028_outcome_model` | 128 | 128 | 0 / 0 / 0 | 0 |
| `py-test_r0028_unittest_outcomes` | 42 | 42 | 0 / 0 / 0 | 0 |
| `py-test_r0028_scientific_binding` | 44 | 44 | 0 / 0 / 0 | 0 |
| `py-test_r0028_source_binding` | 3 | 3 | 0 / 0 / 0 | 0 |

**Total: 330 started, 330 passed.** Every controller case is a typed passing observation.

## Relevant previously reported controls

The ten original named control methods and 25 additional methods shown in the second report all have exactly one typed start, successful parent outcome and stop. Every emitted subtest outcome for those methods is also successful. The JSON companion records exact test IDs, stream members, stream hashes and event sequence numbers.

| Original reported method | Current Linux result | Successful subtests |
| --- | --- | ---: |
| `test_runtime_authority_mutations_are_killed` | PASS | 0 |
| `test_clean_subprocess_environments_preserve_private_and_user_options` | PASS | 0 |
| `test_sanitized_shell_environment_keeps_descendant_failure_evidence` | PASS | 0 |
| `test_consumption_mutation_is_killed_by_the_real_owner_verdict` | PASS | 0 |
| `test_continuation_mutation_is_detected_by_the_real_parent_count` | PASS | 0 |
| `test_damaged_scientific_python_log_preserves_its_typed_failure` | PASS | 2 |
| `test_missing_unittest_log_preserves_failure_before_an_unfinished_test` | PASS | 2 |
| `test_scientific_timeout_retains_a_completed_viewer_failure` | PASS | 0 |
| `test_scientific_viewer_exit_contradiction_cannot_invent_a_passing_builder` | PASS | 0 |
| `test_registered_prior_science_cannot_credit_a_new_failure` | PASS | 2 |

The later report’s seven ledger controls, four copied-HTML assertion-site controls, reporter scope control, five additional scientific-binding controls, seven inventory-conservation controls and mutation-baseline control also pass. The registered R0009 command itself is PASS/0. This does not reconstruct the 22 omitted original failure blocks.

## Retained bytes and companion jobs

- Downloaded archive SHA-256 and byte length agree with each supplied artifact metadata file.
- All **719** extracted suites archive members match archive bytes.
- All 91 outer human logs, all three scientific human logs, **620** runtime-source files and **525** event streams match their recorded SHA-256. Retained JSONL event records equal the captured runtime records.
- The parity, V1 and pins artifact reports each say PASS at the same source head/tree and run ID. The suites report preserves its declared-failure verdict.

| Artifact | ID | SHA-256 |
| --- | ---: | --- |
| gate-suites-a329.zip | 15521952479 | `7eb14caaf554a41252a69d93c5e1a44df87b1d12be87f0247e693e71d774c3aa` |
| gate-parity-a329.zip | 15520457994 | `e6611fb317c5347cfb767648bbe4dd650b60e80b75be794531ca685e25ad7805` |
| gate-v1-a329.zip | 15518458191 | `16e8f6669ebbe5b2f08d87724d58e603d4a6acce43adfdcaa2674b6301b6632a` |
| gate-pins-a329.zip | 15520052194 | `6abaad3946f34aa588c9bf55a8add6e5d8ff032c82d08344c9f4352c25085bba` |

## Boundaries

This receipt qualifies the recorded Linux profile only. It does not qualify native Windows drive paths, cmd.exe behavior, Windows privilege removal, or the unavailable-symlink profile. The non-debug Linux run did not retain every disposable nested fixture, so this readback does not claim an independent reconstruction of those deleted inner receipts. No acceptance or closure is implied.

Source receipt: `linux-full/suites/runner/results.json` (SHA-256 `d021c4b192b43359a878ab53b25e9db0074a5e5db0206dacc58c17a13965b567`).

Machine-readable detail: `linux-independent-readback.json`.

## Issues

None.
