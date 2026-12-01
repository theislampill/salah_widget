# R0028 — independent review of final hosted Windows scientific controls

Refs [#89](https://github.com/theislampill/salah_widget/issues/89). This is a bounded, read-only
review of the scientific and interruption evidence in the final six-controller artifact.
It does not certify the full regression population, reproduce the owner's original Windows 11
failure, or change acceptance or ledger policy.

## Artifact and identity

- [Run 46682810466](https://github.com/theislampill/salah_widget/actions/runs/46682810466),
  [job 142768546868](https://github.com/theislampill/salah_widget/actions/runs/46682810466/job/142768546868).
- Artifact ID: `15507686026`. The independently hashed downloaded ZIP is 4,523,627 bytes,
  with SHA-256 `97985fed12ab49d72819fa462287f4e382d5b680af55233cd250915d2d481f96`.
- `receipt with spaces/results.json` identifies head
  `cf69ab4994e603fb7ccb8cd37d0fd508d5bd62c8`, tree
  `53f5b80044e72dfe31528259b5b47ebbe4d54822`, and `workingChanges: []`.
  Its invocation began at `2026-12-01T15:45:31.577727+00:00`.
- Recorded host: `Windows-10-10.0.26100-SP0`, Python `3.11.9`, Node `v24.14.0`.
  This is the workflow's hosted `windows-2025` run; the platform string does not make it an
  observation of the owner's Windows 11 workstation.
- The receipt reports `verdict: PASS`, six commands with ordinary exit 0,
  `setupErrors: []`, and `sourceUnchanged: true`. The outcome controller records 127 tests;
  scientific binding records 33. Both have zero failures, errors, skips or unfinished tests,
  completed typed runtime channels, and no runtime or output evidence issues.

The review compared the committed interruption test, scientific binding test, scientific producer
and shared runtime helper with the receipt's `boundInputs`. For all four, applying the Windows
checkout's LF-to-CRLF conversion to the exact committed bytes reproduces the bound digest.
The differing Linux checkout hashes were therefore not treated as unexplained source drift.

## Exact artifact members and integrity

All paths below are ZIP member names, not claims that the original Windows absolute paths exist
on a reviewer's machine. Line numbers refer to the retained text; `seq` is the event's zero-based
typed sequence number.

| Alias | Exact member |
| --- | --- |
| R | `receipt with spaces/results.json` |
| O | `receipt with spaces/runtime/py-test_r0028_outcome_model/events/01192e71-5565-4f77-8035-53098c1a1609.jsonl` |
| S | `receipt with spaces/runtime/py-test_r0028_scientific_binding/events/6371f070-15e1-48e5-9aac-e6beef181779.jsonl` |
| OL | `receipt with spaces/py-test_r0028_outcome_model.log` |
| SL | `receipt with spaces/py-test_r0028_scientific_binding.log` |
| D | `receipt with spaces/tmp/nested-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/retained-yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy/receipt/scientific` |

| Member | Independently calculated SHA-256 |
| --- | --- |
| R | `3ce2fcfaef7248b802c483a178fa1790f21b39c61ad2a457b607e7c760effbcb` |
| O | `f0ca5e531b6801c392dc74eb313f1cea11f7ab73894c71704c4ee3d26732eac2` |
| S | `c94fe02a283611ee8af96bacd278c092f44a2a8ccdc731f54435b9ba2f85d1fd` |
| OL | `ddc09b5df415fbb784d0e334414cd1ad0caa471657ffd65af30ac68eb872dcd4` |
| SL | `bc20b97211ba232ad26ed543f63b65adfe0fa5878eecd54989c06542dcd0371f` |
| D `/results.json` | `c9016c2496b32a595b3c1b4ad461f47c2c90270b6a5b5be122a351faf89362ed` |

O/S hashes match the corresponding runtime `sources` entries in R; OL/SL hashes match the
command `logSha256` fields. The three child log hashes and four child event-stream hashes under
D also match D's journal. The ZIP contains 1,752 members.

## Original reported controls: what this artifact proves

The relevant source assertions were inspected at the exact head above:
[scientific binding](https://github.com/theislampill/salah_widget/blob/cf69ab4994e603fb7ccb8cd37d0fd508d5bd62c8/tests/test_r0028_scientific_binding.py)
and [interruption evidence](https://github.com/theislampill/salah_widget/blob/cf69ab4994e603fb7ccb8cd37d0fd508d5bd62c8/tests/test_r0028_interruption_evidence.py).
The table distinguishes retained observations from facts checked inside a successfully completed
control whose disposable inner receipt was subsequently removed.

| Control | Retained typed observation | Assertions exercised successfully and corroboration |
| --- | --- | --- |
| `ScientificBindingTests.test_registered_prior_science_cannot_credit_a_new_failure` | S lines 24–28 (`seq` 23–27): start, successful `stale-results-dir` and `replaced-child-log` subtests, parent success, stop. | Each mode requires fresh scientific exits **`[0, 1, 0]`**, a fresh gamma failure, outer FAIL/exit 1, no declared credit, and beta in `notAdjudicated`. The prior beta run also requires `[0, 1, 0]`. These exact vector assertions passed; the original per-mode journals are not retained in this artifact. |
| `InterruptionEvidenceTests.test_damaged_scientific_python_log_preserves_its_typed_failure` | O lines 330–334 (`seq` 329–333): start, successful `missing` and `nonutf8` subtests, parent success, stop. | Both wrappers must exit 1 and preserve the typed `scientific-python: test_beta (probe_test.Fixture.test_beta)` failure with message prefix `AssertionError: nested typed failure`, incomplete output and no declaration credit. Missing mode checks absence of the human Python log; non-UTF-8 mode checks byte `0xff`. OL lines 210–213 independently record the two wrapper launches and exits 1. No complete inner child-exit vector is retained for these two modes. |
| `InterruptionEvidenceTests.test_missing_unittest_log_preserves_failure_before_an_unfinished_test` | O lines 338–342 (`seq` 337–341): start, successful `unittest` and `unittest-cases` subtests, parent success, stop. | Both routes require the log to have been removed after the parent writer closes, alpha's typed assertion failure to survive, and beta's matching records to consist only of `unittest.test.start`. The observed child exit is 0, output remains incomplete/FAIL, `expectedFail` is empty, and `L-observed` is not adjudicated. OL lines 218–221 corroborate both child exits 0. The removed logs and inner streams were cleaned up afterward. |
| `InterruptionEvidenceTests.test_scientific_timeout_retains_a_completed_viewer_failure` | O lines 346–348 (`seq` 345–347): start, success, stop. | The test checks a readiness marker written inside the real JS test before imposing its timeout, preserves the completed viewer's failure, requires `execution.state: timed-out`, incomplete FAIL and no declaration credit. OL line 227 directly retains `phase: terminated`, `method: taskkill-tree`, `rootPid: 9572`, cleanup `returnCode: 0`, `rootReaped: true`, `errors: []`. This return code belongs to tree cleanup, not successful completion of the timed-out scientific command. The inner ready marker and journal are not retained. |
| `InterruptionEvidenceTests.test_scientific_viewer_exit_contradiction_cannot_invent_a_passing_builder` | O lines 349–351 (`seq` 348–350): start, success, stop. | The control requires the real pre-corruption child vector **`[1, 0, 0]`** and viewer runtime `rootExit: 1`, then alters claimed receipt facts. Despite wrapper exit 0, the evaluator must retain a failing viewer, incomplete output and no declaration credit. OL lines 229–230 corroborate wrapper exit 0. The vector and contradiction assertions passed; the saved pre-corruption journal was inside the cleaned fixture. |

These are actual typed successes, not an inference from `... ok` text alone. O ends with
`unittest.run.stop` at line 539 (`testsRun: 127`, failures/errors/skips all zero,
`successful: true`), followed by `exit {code: 0}`. S has its corresponding 33-test stop and
exit at lines 141–142. None of the named controls was skipped.

The additional launch-failure diagnostic control has typed success at S lines 6–8. It checks a
real absent executable, exactly one scientific child row, `launch-failed` with null exit,
requested cwd and structured `FileNotFoundError` details. Its inner journal is not retained, so
this review does not supply an invented `winerror` value. The canonical cwd control and deep
temporary-root control also have completed typed successes at S lines 9–14.

## Directly retained deep scientific launch evidence

The deep-output fixture is the exception to the cleaned-up inner fixtures: it writes below the
validated original receipt temporary root, outside the test's temporary source directory. Its
actual journal, logs and event streams survive under D.

D `/results.json` reports ordinary child exits **`[0, 1, 0]`**, `complete: true`,
`oracleUnchanged: true`, and scientific `status: FAIL` for the intentional beta assertion.
Every child runtime has `complete: true` and `issues: []`. The three requested working
directories equal the viewer's observed `viewer-cwd=` line in D `/viewer-build.log`:

```text
D:\a\_temp\r28\receipt with spaces\tmp\c-36f5b33dd911\cp9-science-ma5blecn\science
```

That cwd is 82 characters. The retained scientific output directory is 215 characters. The
fixture demonstrates separate compact execution placement and retained output placement at these
actual lengths; it is not a promise of arbitrary Windows path support.

| Member relative to D | Direct observation |
| --- | --- |
| `runtime/viewer-build/events/700cf08f-5ff7-4c64-9e7c-e5336cc53c36.jsonl` | Python start followed by exit 0. |
| `runtime/scientific-js/events/08644d6b-c36f-4d2f-8a85-6d7690bb45bf.jsonl` | At line 5, `node.test.outcome` names `beta`, `outcome: fail`, `failureType: testCodeFailure`, `errorCode: ERR_ASSERTION`, message `controlled beta`. File and overall summaries each count one failed test; the child-end event records launched true, code 1, null signal/error; the root exits 1. |
| `runtime/scientific-js/events/1b05799c-a4d0-47c6-ae01-6cac3d27604e.jsonl` | Bound Node child starts and exits 1. |
| `runtime/scientific-python/events/22ab9886-ef42-4ec9-ab0e-b5b72b46d3bf.jsonl` | `test_built_viewer_is_available` receives a success callback; the one-test run stops with no failures or errors and exits 0. |

The Node root's recorded reporter argument is a `file:///D:/…` URL with the receipt's spaces
encoded as `%20`; the official reporter produces the typed beta result on this Windows run.
The containing D `/../results.json` reports `PASS_WITH_DECLARED_FAILURES (1)` for this synthetic
fixture and credits exactly `R28-CONTROL-BETA` to `scientific-js: beta`. That fixture declaration
is separate from the repository's expected-failure ledger and the outer six-controller PASS.

## Retention and remaining limits

At this tested head, `ScientificBindingTests.setUp()` always registers temporary-directory
cleanup. The original stale-results and replaced-log receipts are removed after success or an
assertion failure. Interruption controls support `R0028_INTERRUPTION_EVIDENCE_DIR`: when set,
each test uses a fresh retained directory and does not register cleanup. The reviewed workflow
did not set that variable; this artifact contains no interruption `observed.json`,
`actual-scientific-receipt.json`, removed-log copies or ready marker. The outer typed streams and
launch diagnostics remain available as identified above. This is a retention limitation, not a
claim that those controls failed.

Separate inventory controls support `R0028_INVENTORY_EVIDENCE_OUTPUT` and
`R0028_INVENTORY_MUTATION_OUTPUT`; those keys do not retain the original scientific-binding
fixtures. Any later workflow retention enhancement must be identified separately from this
`cf69ab4994e603fb7ccb8cd37d0fd508d5bd62c8` artifact.

This hosted execution establishes that the named repaired controls complete on its native
Windows environment. It does not reconstruct the exact cause of the original Windows 11
PR 184/PR 187 reports, whose truncated receipts showed first-child null exits or missing intended
fixtures without the originating OS error. Path inflation, file-sharing assumptions and startup
timing remain distinct diagnosed mechanisms or control assumptions; this green run does not turn
an unproved original causal attribution into proof. The taskkill observation is bounded cleanup
evidence for this owned tree, not general containment of detached or concurrently created work.
