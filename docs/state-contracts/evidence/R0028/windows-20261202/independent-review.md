# R0028 Windows repair — independent scoped review

Refs [#89](https://github.com/theislampill/salah_widget/issues/89) and
[PR 188](https://github.com/theislampill/salah_widget/pull/188).

**Result:** no remaining concrete blocking finding in the reviewed implementation
and the subsequent temporary-owner control correction. This is a source review
with focused Linux executions. It supplies no Windows, whole-population, rendering,
merge, deployment or closure verdict.

## Source identity and scope

| Role | Exact identity |
| --- | --- |
| Immutable investigation base, PR 187 | `0014622399610dfcce78b617f3e46f41b5d5f4c5` |
| Original frozen implementation reviewed and exercised | `b212d149e891e36a344f54a687dd7444ad44f49e` |
| Published equivalent implementation | `2be4b651be9e12ceb5a82a7991437c7dc3eb792b` |
| Verified common tree of the preceding two implementations | `9f7e3ba51028c170dd326b550e4ea99eff0b0afb` |
| Reviewed temporary-owner control correction | `1123db282ed33f6426a4a23d43986a0d48997b3c` |
| Corrected implementation tree | `7874fdab904bdb2d45b2973dbb5be9d9cd6e2de8` |
| Documentation head present when this review record was prepared | `f40a6f1cc7d9c837aed1b55abfd15e1398bbaca5` |

The independent review covered Node option/environment transport, shell controls,
runtime launch and timeout ownership, scientific journaling and damaged evidence,
temporary-root containment, mutation baseline and assertion attribution, source-byte
identity, manifest changes and the bounded Windows workflow. Repository contents
were not edited during that review; this Markdown record is the reviewer's only
requested file addition. The reviewer made no commit or push.

Git verified exact tree equality between `b212d149` and `2be4b65`. The only file
changed by `2be4b65..1123db2` is `tests/test_native_regression_runner.py`.
The correction does not change production or qualification-tool code. A scoped
Git comparison also found no difference in `tools`, `tests`, or the Windows
controller workflow between `1123db2` and the documentation head above.
The expected-failure ledger has no change from PR 187. Whitespace checks on the
reviewed implementation and correction completed without errors.

## Findings and their disposition

| Finding | Independent evidence and inspected repair |
| --- | --- |
| **Early repair regression: optional Node debug output changed protocol verdicts.** | A real Node child that spawned another Node process and emitted a valid `json-cases` result produced PASS with debugging off and INCOMPLETE with it on, despite exit 0. The diagnostic prefix also conflicted with `json-lines`. Diagnostics now use separate per-stream sidecars outside stdout, stderr and runtime-event membership. Repeating the original probe produced PASS in both modes with byte-identical protocol logs and one enabled diagnostic sidecar. Both protocol parity controls subsequently passed. |
| **Early repair regression: an ambient temporary-root path could redirect work outside the initial receipt.** | Supplying an arbitrary ancestor in `SALAH_REGRESSION_TEMP_ROOT` initially created a sibling of the requested receipt. Root reuse now requires a valid receipt marker, matching inherited token and containing output path. Independent probes confirmed ambient-root rejection, valid inherited reuse, wrong-token rejection and mismatched-receipt-marker rejection. The runner and mutation harness share that validation. |
| **Inherited mutation-harness weakness: text could impersonate an assertion kill.** | The prior predicate accepted a real `RuntimeError` whose text contained `AssertionError:` and `FAILED (failures=1)`. This weakness preceded the repair. The shared harness now uses an independent current Python observer and requires a complete requested witness, owned outcomes, actual failure callbacks, exit 1 and no error callback or independent runtime issue. Typed test-error and late-uncaught forgeries received no kill credit. |
| **Typed-harness follow-up: witness source needed an enforced common identity.** | A Python `boundInputs` entry alone did not enforce unchanged witness bytes, and separate per-phase digest capture would not establish a common witness. One digest is now captured before the baseline and checked before launch and after each phase. Source drift gates completion, baseline health and assertion credit. The real self-modifying witness control passed: its actual assertion was retained but earned no kill. |
| **Cleanup control after shared process-tree ownership.** | The scientific timeout fixture's old second PID signal was removed after the runner became responsible for terminating the tree. The fixture now checks termination facts and conserves the completed viewer failure. Its focused execution passed. Windows-specific cleanup behavior remains unexecuted by this reviewer. |
| **Evaluator-test source loading.** | The new scientific temporary-root control initially used loader execution that could consult bytecode. It now explicitly compiles captured runner bytes, consistent with the existing source-identity contract. |

These observations distinguish defects found during the repair from the original
Windows report. They do not establish the exact cause of the owner's missing
scientific launches or unhealthy mutation baselines. Those causes remain bounded
by the original logs and OS errors actually available.

## Focused independent executions on the original frozen implementation

Environment: **Linux, Python 3.12.14, Node 24.22.3**. The following commands were
run against frozen `b212d149`, whose tree is identical to published `2be4b65`.
All exited 0. Together they ran **13 unittest methods**, including the four actual
mutation seeds exercised inside the mutation-control methods.

```text
python -B tests/test_native_regression_runner.py RuntimeLaunchPortabilityTests -v
```

Result: **3 tests, OK, 0.351 s**. Includes a real ready descendant, inherited-root
reuse and ambient-root rejection in this standalone invocation context.

```text
python -B tests/test_r0028_node_runtime.py NodeRuntimeRunnerTests.test_sanitized_shell_environment_keeps_descendant_failure_evidence NodeRuntimeRunnerTests.test_preload_text_inside_user_option_cannot_hide_descendant_failure NodeRuntimeRunnerTests.test_nested_debug_preserves_json_protocol_verdicts NodeRuntimeMutationTests.test_runtime_authority_mutations_are_killed -v
```

Result: **4 tests, OK, 5.257 s**. Includes both actual Node authority mutation seeds.

```text
python -B tests/test_r0028_python_runtime.py PythonRuntimeTests.test_error_text_cannot_forge_a_behavioral_mutation_kill PythonRuntimeTests.test_mutation_cannot_credit_an_assertion_from_a_changed_witness PythonRuntimeTests.test_mutation_baseline_error_stops_before_the_source_is_mutated PythonRuntimeTests.test_continuation_mutation_is_detected_by_the_real_parent_count -v
```

Result: **4 tests, OK, 2.248 s**. Includes the actual continuation-count mutation,
failed-baseline blocking, forged-error rejection and witness-drift rejection.

```text
python -B tests/test_r0028_interruption_evidence.py InterruptionEvidenceTests.test_scientific_timeout_retains_a_completed_viewer_failure -v
```

Result: **1 test, OK, 0.804 s**.

```text
python -B tests/test_r0028_fixture_evaluations.py FixtureEvaluationTests.test_consumption_mutation_is_killed_by_the_real_owner_verdict -v
```

Result: **1 test, OK, 3.042 s**. Includes the actual fixture-consumption mutation.

These are focused reviewer executions, not a registered six-controller or
91-command qualification receipt. The temporary fixtures used by these commands
were subject to their normal cleanup; this record does not claim a retained raw
whole-population receipt for them.

## Follow-up: inherited-owner control correction

The initial standalone portability test passed, but that did not exercise its own
execution beneath an already valid registered-runner temporary root. In that
context, its first `command_env()` legitimately reused the outer owner. The path
the test called "outside" was still beneath that owner, so its assertion expected
the wrong temporary directory. The parent investigation found this while running
the registered controller.

Commit `1123db2` clears only `SALAH_REGRESSION_TEMP_ROOT` and
`SALAH_REGRESSION_TEMP_TOKEN` around the test's initial `command_env()` call. This
establishes the independent owner required by the test. Its later nested reuse and
outside-path assertions remain intact; production containment behavior is unchanged.

The reviewer independently reproduced the distinction using a real outer binding
created by `command_env()`. A fresh `python -B -c` child inherited that environment,
read each immutable test module with `git show <commit>:tests/test_native_regression_runner.py`,
compiled the captured bytes, and ran only
`RuntimeLaunchPortabilityTests.test_nested_temporary_workspaces_stay_in_initial_receipt_without_path_growth`.
The runner/helper source was the unchanged implementation in the documentation
checkout, verified equal to `1123db2` for the relevant code paths.

| Captured test source | Actual result under the same valid outer owner |
| --- | --- |
| `2be4b651be9e12ceb5a82a7991437c7dc3eb792b` | **Exit 1; 1 test, FAIL**, 0.004 s. The asserted independent temporary-root path differed from the legitimately inherited outer root. |
| `1123db282ed33f6426a4a23d43986a0d48997b3c` | **Exit 0; 1 test, OK**, 0.006 s. |

This RED/GREEN replay qualifies the sole test correction. It does not promote the
earlier standalone results into a full registered-runner verdict.

## Selected final content bindings

The following SHA-256 values were read from the corrected implementation bytes in
the documentation checkout after the scoped Git equality check.

| Path | SHA-256 |
| --- | --- |
| `tests/test_native_regression_runner.py` | `189d57f6ea4766b11e75c0fa5509f2c82085d72c4eb0bc21ca8d94ad31ae77fd` |
| `tools/cp9/run_native_regressions.py` | `6a1a662dbb451a46c51158172d94d0338b2f276fa8ebf25a8ba0e12923ef99c1` |
| `tools/cp9/runtime_evidence.py` | `8729da1331c94b0dcc3cb20ac89a3c62ad856ae85aacc845e44a5c7ff07dfbaf` |
| `tools/cp9/node_runtime_evidence.cjs` | `5b790ab4dc374a01ed9cb43ff194cb1e56498e4e6ccbf8bd1b95d00391f9e656` |
| `tools/cp9/run_scientific_regressions.py` | `f28a1aa7124422d2949e04a3e23e149cce4ea6cb70281b39523071c79541d9b1` |
| `tools/cp9/mutation_harness.py` | `d54e42ac720325fd58d614e5e413832e9693c6afd4c3482761ec7c4b86f28ce5` |
| `tests/regression-population.json` | `13ad0fc5116d6a3def13cf264087fe8964f2e1062edae3bc5b14edee5aa6507d` |
| `.github/workflows/r0028-windows-controllers.yml` | `8ed9296717d7789ed8efbae8501d8e62bcd178f924538e9301992259b69ab999` |

## Remaining boundaries

- This reviewer did not execute Windows 11, Windows Server 2025, Python 3.11 or
  Node 24.14.0. The hosted workflow's Server image remains distinct from the
  owner's Windows 11 environment and symlink capability.
- Process-tree cleanup is bounded best effort. The ready-descendant controls do
  not establish general containment for detached, reparented or concurrently
  created descendants. Timeout still withholds completion and ledger credit;
  cleanup errors remain explicit.
- The typed witness and raw traceback identify the actual mutation assertion.
  A summary label such as `killed` should not replace that evidence when explaining
  a seed's behavior.
- Frozen six-controller and full-population qualification, final retained receipt
  hashes and hosted/owner Windows results are separate parent-workflow evidence.
  They were not supplied to this reviewer as completed results for this record.
- The reviewer also checked the Windows documentation's causal and platform
  boundaries. Corrections distinguished top-level stderr from scientific/mutation
  phase logs, scoped structured launch fields to scientific journals, and described
  their cwd as the resolved requested cwd with separate real-child corroboration.
  No acceptance, FINAL or closure cell is promoted by this review.

## Addendum — Node custom reporter import URL

Subsequent hosted evidence exposed a reporter-startup defect not reached by the
earlier local path fixtures. This addendum reviews only the two-file reporter URL
delta after documentation head `f40a6f1cc7d9c837aed1b55abfd15e1398bbaca5`.
It does not revise the earlier reviewed commits, hashes or execution scope.

### Observed failure and source diagnosis

The reviewer inspected the first hosted artifact at
`/workspace/scratch/0cd4750fea45/r28-windows-first/receipt with spaces/`.
Its `results.json` has SHA-256
`9d2d3f481219675e8f6ccc7459d65012f3fee9a13e6c69121bde8f73d9a352b9` and records:

- Source head `f40a6f1cc7d9c837aed1b55abfd15e1398bbaca5`, no working changes,
  and `sourceUnchanged: true`.
- Host platform string `Windows-10-10.0.26100-SP0`, Python 3.11.9 and Node v24.14.0.
- Aggregate **FAIL**. The native runner, unittest-outcomes and source-binding
  controllers passed; ledger, outcome-model and scientific-binding controllers failed.
- The outcome/scientific logs contain `ERR_UNSUPPORTED_ESM_URL_SCHEME`, explicitly
  identify the received `d:` protocol, and include the observed scientific child
  vector `[1, 7, 0]`.

The custom reporter was supplied as a native absolute path to Node's import-based
reporter loader. This hosted error establishes the reporter-specifier boundary for
that attempted run. It does not establish that the owner's earlier `[null]`
scientific observations had the same cause, or explain every failed hosted controller.

The reviewer also inspected the supplied local RED/GREEN logs. The real channel
path `channel with spaces # ü` failed before the change with child exit 7 and
`ERR_MODULE_NOT_FOUND`: the unescaped `#` was interpreted as URL syntax. The same
control passed after the change. These exercise the same import-specifier boundary
through a reserved path character on Linux; they are not Windows execution.

| Supplied development log | SHA-256 |
| --- | --- |
| `/workspace/scratch/0cd4750fea45/reporter-url-red.log` | `c7649814d9825862b7b0f61e263d7f7cf79fc8f8d3790d9cf7df54f3cefbfec4` |
| `/workspace/scratch/0cd4750fea45/reporter-url-green.log` | `63450b54cf1717f1caacfc2368efbc4e45d98eec332f71a4945e6d3417329986` |

### Inspected change and independent execution

`prepare_runtime()` now passes `reporter.as_uri()` only in the custom
`--test-reporter=` argument. The helper descriptor and
`SALAH_EVIDENCE_NODE_REPORTER` still contain the native filesystem path. Reporter
bytes, their digest, the exact helper-path validator, the Node producer's
`readFileSync()` digest check, and retained-byte verification are unchanged.
No text fallback, event waiver, ledger change or broadened evidence admission was
introduced. The real-channel test now includes spaces, `#` and Unicode in its path;
the argument-shape control expects the encoded file URI while still checking native
descriptor/environment identities.

The reviewer independently ran:

```text
python -B tests/test_r0028_channel_scopes.py ChannelScopeTests.test_node_reporter_typed_events_complete_with_tap_diagnostics -v
```

Result: **exit 0; 1 test, OK, 0.290 s**, on the local Linux runtime. The test launches
a real Node child, requires successful exit and complete runtime capture, finds the
named typed outcome and TAP result, and verifies retained runtime bytes.

| Reviewed working-tree file | SHA-256 |
| --- | --- |
| `tools/cp9/runtime_evidence.py` | `955cc026dbbf0bd58f2d4d991f9b1344f41ebdbe780f0aa810694f8ffd27fe8d` |
| `tests/test_r0028_channel_scopes.py` | `121c1a327b6d1b4fd2c112e8e153fd39caf35039d28d971ae287dc61b232c39e` |

No remaining concrete defect was found in this bounded reporter URL delta.
Post-fix hosted Windows and fresh final-source qualification remain required.
Any run frozen at `1123db2` remains evidence for its older bytes, even if it finishes
after this fix. The separately developing mutation-site fixture newline repair is
outside this addendum. No source file was edited or committed by this reviewer.
