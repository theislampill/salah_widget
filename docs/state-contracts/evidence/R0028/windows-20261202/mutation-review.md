# Mutation and interruption repair: development evidence

This note records the fixture/mutation worker's source inspection and actual Linux
development commands. It supplements the [Windows repair record](../../../R0028-windows.md)
and [outcome contract](../../../R0028-outcome-model.md). It is not a frozen-head
qualification receipt, a Windows execution claim, or native-rendering evidence.

## Original Windows baselines

The supplied Windows 11 / Python 3.11 / Node 24.14.0 excerpts reported an untouched
baseline exit of 1 for `typed-runtime-failure-ignored`,
`ignore-valid-fixture-consumption`, and `continuation-counted-as-new-start`.
Their complete baseline logs were not available to this worker.

Source inspection at exact PR 187 head
`0014622399610dfcce78b617f3e46f41b5d5f4c5` confirmed that all three `run_mutations()`
implementations required baseline exit 0 before setting `passed: true`. Thus the
reported baseline failures establish neither a killed nor a surviving mutation.
The old loops nevertheless ran the mutant after a failed baseline; the new shared
harness stops before changing the copied source and reports `baseline-failed`.

The copied-source and retained-fixture paths added long seed/test-name components
to nested receipt paths. This is a confirmed source exposure, not a recovered OS
error for any particular reported Windows baseline. The repaired harness uses a
compact workspace only beneath a validated containing temporary root, retaining
actual paths and lengths, raw logs, hashes, phase states and an 8,192-character
diagnostic tail. Root reuse requires the marker/token proof supplied by
`inherited_temporary_root()`; an ambient path string alone is insufficient.

## Typed mutation authority and review controls

The [shared harness](../../../../../tools/cp9/mutation_harness.py) prepares an
independent Python channel using the current unmutated orchestration code. The
selected copied/mutated evaluator remains the inner subject. A baseline needs
normal exit 0 and a complete typed PASS. A kill needs normal exit 1, one completed
requested unittest run/root test, an exact `.Class.method` identity suffix, owned
root/subtest outcomes, actual failure callbacks, no error callbacks, and no
independent runtime issue. Human output supplies diagnostics only.

One witness-file SHA-256 is captured before the baseline and checked before and
after each phase. Source drift denies credit while preserving the observed facts.
Each phase retains a `salah-mutation-witness/1` JSON receipt containing execution,
runtime records and classified unittest outcomes, including messages and
tracebacks. Its report includes a typed summary and receipt path/hash.

The following RED/GREEN observations were made with real subprocesses:

| Control | Observed RED | Repaired GREEN |
| --- | --- | --- |
| Failed untouched baseline | The old loop proceeded to mutate its copied target after a real baseline import error. The new control failed because no `baseline-failed` state existed. | Baseline error retained, mutant `not-run`, target bytes unchanged, and full-log hash plus bounded diagnostic tail checked. |
| Forged error text, ordinary unittest error | A real `RuntimeError` printed `AssertionError:` and `FAILED (failures=1)` while a custom human stream omitted the `ERROR` heading. The interim text predicate incorrectly returned `killed`. | The exact requested test's error callback prevents assertion-kill credit. |
| Forged error text, late uncaught error | The requested test passed, then a real uncaught `RuntimeError` printed the same misleading strings. The interim text predicate incorrectly returned `killed`. | The independent typed process exception prevents credit. |
| Witness changes its own source | With the initial typed-only gate, a real assertion after the witness modified its own file incorrectly returned `killed`. | The retained typed failure remains visible, but the differing witness digest prevents credit. |

The two forged-text modes ran as one test with two failing subtests before the
typed change (`FAILED (failures=2)`, command exit 1). The source-drift control ran
as one failing test before the digest guard (`FAILED (failures=1)`, command exit
1). These REDs exercised successive development versions of the shared harness;
they were not full executions of frozen PR 187. Their original temporary fixture
directories were removed by the test cleanup. This note records observed tool
output; it does not manufacture missing raw RED logs or replay artifacts.

## Four actual seeds after the final witness guard

These exact commands ran in the shared working tree after the final witness-source
guard was applied and before publication commits. Each finished with exit 0:

| Command | Observed result |
| --- | --- |
| `python -B tests/test_r0028_python_runtime.py -v` | 29 tests, `OK`, 9.847 s; includes the continuation seed, both forged-text modes, failed-baseline refusal and source-drift refusal. |
| `python -B tests/test_r0028_fixture_evaluations.py FixtureEvaluationTests.test_consumption_mutation_is_killed_by_the_real_owner_verdict -v` | 1 test, `OK`, 3.555 s. |
| `python -B tests/test_r0028_node_runtime.py NodeRuntimeMutationTests.test_runtime_authority_mutations_are_killed -v` | 1 test covering two seeds, `OK`, 5.094 s. |

The actual seeds `continuation-counted-as-new-start`,
`ignore-valid-fixture-consumption`, `typed-runtime-failure-ignored`, and
`node-preload-omitted` all retained a healthy typed baseline and a genuine typed
assertion kill. The count of four names seed experiments, not four separately
reported unittest methods. These development commands did not capture an immutable
Git identity at launch and do not substitute for the root worker's frozen six-suite
or complete-population receipts.

## Interruption control repairs

The missing-log fixture formerly attempted deletion while the parent's log writer
remained open. The control now performs a real alpha failure and a real
`os._exit(0)` from beta, then removes the human log at the parent's first read after
writer closure. Both unittest routes assert that beta has only its typed start,
alpha's failure survives, the log is absent, and no declaration receives credit.

The scientific timeout fixture formerly assumed that viewer and JS startup fit
inside two seconds. It now observes a marker written inside the actual waiting JS
test before arming the short timeout. A separate watchdog bounds failure to start.
The runner owns termination; the control checks its `rootReaped` and cleanup-error
facts rather than later signaling a PID that may already have been reaped/reused.

After the readiness and stale-PID cleanup repairs,
`python -B tests/test_r0028_interruption_evidence.py -v` reported 7 tests, `OK`, exit
0, in 4.026 s. That command preceded the later typed-witness and temporary-root
binding refinements. It is development evidence for its stated stage, not a final
head qualification. The original Windows scientific launch error and failed
baseline causes remain unproved without their full OS/error/channel records.

## Reviewed source snapshot and remaining limits

At note creation, read-only comparison found the six files below identical between
implementation `1123db282ed33f6426a4a23d43986a0d48997b3c` and documentation head
`f40a6f1cc7d9c837aed1b55abfd15e1398bbaca5`. These are current reviewed source hashes,
not a retroactively captured identity for the development commands above.

| File | SHA-256 |
| --- | --- |
| `tools/cp9/mutation_harness.py` | `d54e42ac720325fd58d614e5e413832e9693c6afd4c3482761ec7c4b86f28ce5` |
| `tools/cp9/runtime_evidence.py` | `8729da1331c94b0dcc3cb20ac89a3c62ad856ae85aacc845e44a5c7ff07dfbaf` |
| `tests/test_r0028_python_runtime.py` | `44f6b18773179cfcc17e13389a1a7b4231de57d2ffffa848f84024fcab72aae7` |
| `tests/test_r0028_fixture_evaluations.py` | `00c5011af60ffccd888f95577fa6b7f03e0f4a4c6f6fd66002487f543f77b926` |
| `tests/test_r0028_node_runtime.py` | `ff7d2a6cbaec82aeb3639379d6c14692faa236774e4876ee6f59128326b99ba7` |
| `tests/test_r0028_interruption_evidence.py` | `526e43a9e41bce4bf5499165b65f7c6cc9a3a7f76de9c68679e443c16c7bd0f3` |

The root worker's retained controller fixtures and frozen 91-command execution
have separate provenance and publication records. No result from an ongoing run
is asserted here. Windows Server, the owner's Windows 11 host, native rendering,
ledger acceptance and work-order closure require their own evidence.

## Addendum: hosted Windows specimen-newline failures and repair

The earlier sections describe development evidence available before the first
hosted Windows result. This addendum records a later, distinct failure family
from [run 46680111319](https://github.com/theislampill/salah_widget/actions/runs/46680111319),
head `f40a6f1cc7d9c837aed1b55abfd15e1398bbaca5`, job `142758769198`.
Its [retained summary](windows-first-summary.json) records Python 3.11.9,
Node v24.14.0, platform `Windows-10-10.0.26100-SP0`, and overall `FAIL`.
The original artifact is `15503054155`, 4,684,009 bytes, SHA-256
`a48a2986184a64ca1760ec0226ee4a0b11b8bb1f75ae13f39779dc3296ef36c2`.
The [selected hosted receipt archive](windows-first-receipt.zip) preserves the
outcome controller's actual log and typed channel.

Four of that controller's seven failures were copied-product mutation controls:
the mask comparison, stale-pending comparison, projection followed by an uncaught
exception, and extra-runtime-error negative control. All four reported
`SetupError` for the runtime reveal cases; the registered suites using the original
checkout passed. These four inner temporary specimen logs were not retained by
the first workflow, so their exact inner exception text is not claimed as a
recovered Windows observation.

Source inspection and a controlled real-child reproduction identified the copy
boundary: `.gitattributes` keeps `index.html` LF, but both specimen writers used
`Path.write_text()` with the Windows newline default. That expands LF to CRLF
throughout the HTML, changing unrelated, digest-pinned prerequisite scripts.
Forcing only this text-write boundary on Linux reproduced all four failures;
the retained local child output reports
`SETUP_INCOMPLETE: First-paint source identity mismatch`.
The untouched specimen from the new regression contains 9,081 CRLF pairs before
repair and zero after repair. Its first-paint body digest changes from
`b306ed43f09cad616e9f18c0bd396ed64330228516221f6fc38f5f25363f4d97`
back to the unchanged pin
`f78bcd7a73b3d489e5138b9d2831e45347e1f9800649da4bb551b933e947afe8`.

The repair makes both specimen writers preserve UTF-8 bytes and makes the four
mutation-source reads explicitly decode UTF-8 bytes. The new regression exercises
both real-child paths under the forced Windows newline default: the unchanged
reveal suite must retain exact specimen bytes and all 19 passing cases, while the
isolated negative control must retain the intended result. Native source pins,
assertion inventory, product source and mutation-credit rules are unchanged.

[Exact executed commands](red-green/newline/commands.md) and the
[machine-readable evidence summary](red-green/newline/summary.json) separate the
three local stages:

| Stage | Actual local result |
| --- | --- |
| Original four controls, forced CRLF writes, before repair | Exit 1; 4 tests, 4 failures, 0 errors; 6.538 s. |
| Added regression before writer repair | Exit 1; 1 test, both route subtests failed; 1.747 s. Its child artifacts survive; its outer unittest output was observed but not separately saved. |
| Original four controls plus added regression, same forced boundary, after repair | Exit 0; 5 tests, 0 failures/errors; 34.545 s. |

The local host was Linux/Python 3.12.14. These executions were development runs,
not native Windows or frozen-head qualification. The original test-file hash
below is read from the first hosted head; the GREEN command itself recorded the
repaired test-file hash, which matches the subsequently published repair.
The intermediate test-file digest for the added-regression RED was not captured.

| Source | SHA-256 |
| --- | --- |
| Original `tests/test_r0028_mutation_sites.py` at the first hosted head | `a8c72f60c5617b0a5f9370103eeceb18f8563f5c91e8b5200002be8717c78229` |
| Repaired `tests/test_r0028_mutation_sites.py` | `3c1fcfe4ff7244f418f2907a5a02a83299e04beb95500e271f766551dd544b22` |
| Unchanged `index.html`; also the GREEN untouched specimen | `9b9036e443fcaee8bc0f7f2ffd5e78edd433d87136e60672cf13511cdad55b61` |
| Unchanged `tests/native-script-contract.js` | `76d8dd59ad050e8daf94fc91a6c4cbcda68598844e0438d274623a4b92468370` |

The [raw evidence archive](red-green/newline/raw-evidence.tar.xz) keeps all local
specimen HTML, logs, observations, runtime records and retained helper copies,
plus selected source blobs read from Git at packaging. It contains 133 members,
27,413,821 uncompressed bytes, compressed to 919,684 bytes; SHA-256
`861c41fd09a32c238e117ae3293a998319f2f8eb2376b2fa3bc46a1802b7a36f`.
Every extracted member's size and SHA-256 was checked against the
[member index](red-green/newline/member-index.json). Raw content and its original
absolute references are unchanged; the index identifies the packaging-time Git
snapshots separately from retained execution files.

Both the specimen repair and the separately reviewed reporter-URL repair were
published at `cf69ab4994e603fb7ccb8cd37d0fd508d5bd62c8`. A second hosted run,
`46682810466`, was launched for that head. This addendum assigns it no result;
the root worker's subsequent hosted and complete-population receipts carry their
own provenance and verdicts.
