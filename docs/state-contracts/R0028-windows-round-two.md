# R0028 — second Windows failure and launch-contract redesign

Refs [#89](https://github.com/theislampill/salah_widget/issues/89).
This is a draft repair record for [PR 188](https://github.com/theislampill/salah_widget/pull/188),
not a work-order acceptance or closure. The parent qualification and original Windows
failure analysis remain in [R0028-windows.md](R0028-windows.md).

## Diagnostic pause and evidence boundary

The owner supplied a second Windows 11 full-population failure at
`f40a6f1cc7d9c837aed1b55abfd15e1398bbaca5`, with Python 3.11, Node 24.14.0,
a linked Git worktree and unavailable symlink creation. The supplied redacted report
has SHA-256 `8687297b7cdd52fae4921b1f047b1ff40438a783b1367832fd185765495d87e4`.
Short-path and alternate-shell checks had already reproduced the failure.

The explicit **audit-andon** cord pull was applied as bounded diagnosis: patching
paused while three independent reviews checked the failing-command evidence,
directory ownership and qualification coverage. No audit controller, acceptance
promotion or closure authority was created. The narrow R0009 patch already in the
working tree was held during that pause. The repair adopts a shared launch
contract and a full-population Windows worktree gate as the redesign required
before a third qualification attempt. The diagnostic return is evidence, not
permission to waive any test or expected-failure rule.

Exact heads matter. The retained six-controller hosted run
[46680111319](https://github.com/theislampill/salah_widget/actions/runs/46680111319)
at **f40a6f1c failed**, with the same ledger, outcome and scientific-controller
counts as the owner's report. The six-controller **PASS** was
[46682810466](https://github.com/theislampill/salah_widget/actions/runs/46682810466)
at **cf69ab49**, after the reporter-URI and byte-preserving specimen repairs.
Neither six-controller run exercised the registered R0009 command or qualified
the owner's full-population environment.

## Facts first, then cause

| Failing command | Observed facts | Source cause and classification |
| --- | --- | --- |
| `r0009-date-mutations` | `mkdtemp` fails with `ENOENT` for `<receipt>/tmp/r0009-date-mutations/date-mutations-…`; the child has not begun its ten-case experiment. The explicit parent is absent even with a short output path and when selected alone. | **MECHANISM regression**, also reproducible on Linux. The fixture prefers `argv[3]` over `os.tmpdir()`. The manifest still passed the old named temporary parent after `command_env()` switched to a fresh compact `c-*` workspace. Commit `2be4b651` changed that allocation; `1123db28` changed a controller only. This is an invalid runner-to-child handoff, not an R0009 product failure. |
| `vendor-scientific` | The actual vector is `[0, 7, 0]`. Node reports `ERR_UNSUPPORTED_ESM_URL_SCHEME`, protocol `c:`; the viewer and Python children complete. | **MECHANISM defect introduced in PR 187.** The custom Node test reporter operand is imported as a module URL. A native Windows drive path is not that URL. `cf69ab49` changes only the CLI operand to `Path.as_uri()`; descriptor paths and byte identities stay native. |
| `py-test_regression_ledger` | Reported 45 pass / 9 fail, 52 started tests, with overlapping subtest failures. Scientific typed lifecycle/summary facts are missing, and an untouched mutation baseline fails. | **Same reporter mechanism** prevents the scientific experiments from reaching their intended assertions. An unhealthy baseline does not establish a surviving or killed mutant. Do not add these failures to the declaration ledger. |
| `py-test_r0028_outcome_model` | Reported 119 pass / 7 fail, 126 started tests. Three failures include reporter exit 7, `[1, 7, 0]`, and no JS-ready marker. Four assertion-site controls report fixture setup errors. | **Two causes.** Three failures share the reporter mechanism. Four are **CONTROL ASSUMPTIONS**: copying pinned HTML with text-mode writes changes LF bytes to CRLF on Windows. `cf69ab49` preserves exact source bytes in both specimen writers. Forced Windows-newline reproduction on Linux identifies the first-paint hash mismatch; that exact inner exception was not retained in the owner's truncated blocks. |
| `py-test_r0028_scientific_binding` | Reported 5 pass / 28 fail, 33 started tests. The actual vector is `[0, 7, 0]`, not `[0, 1, 0]`; beta and expected reporter lifecycle are absent. The report omits 22 further blocks. | The shown `[0, 7, 0]` binding probes are blocked by the **reporter mechanism**; the missing-beta inventory symptoms are consistent with that boundary. This does not establish that an already-executed beta failure was erased. No individual cause is assigned here to the 22 omitted blocks; the full hosted receipt is required for them. |

Thus four commands share the reporter defect, with the outcome controller also
having a byte-copy control defect. R0009 has a separate directory-handoff defect.
The `.git` file and unavailable symlink capability are required environment dimensions,
not established causes of these five failures. Source identity already uses Git
commands; no `.git.is_dir()` special case is required or added. The earlier PR 184
`exitCode: null` reports are a different boundary from this round's observed exit 7.

## Why this is a redesign

The old launch path had separate answers to one question: which filesystem
objects is this child entitled to use? The manifest reconstructed a path;
`command_env()` allocated another; `prepare_runtime()` made a channel; and
`run_process()` launched without comparing those prepared objects. Restoring the
one obsolete R0009 directory would leave that split contract intact.

The new boundary has two stages:

1. **Prepare and bind.** Allocate the temporary workspace, reserve scientific
   output where applicable, resolve an explicit `{temporary}` operand from the
   allocated `TMP`, create the runtime channel, and snapshot path roles,
   filesystem identities and helper hashes. Logical manifest commands remain
   visible separately from their actual launched arguments.
2. **Verify immediately before process creation.** Check directory/file type,
   identity, helper bytes, environment-path agreement, temporary ownership and
   containment. Verification does not recreate a missing directory. A refusal
   records `childAttempted: false`, actual path observations and structured errors.
   The execution record keeps a null observed child return code.

The launch record is retained as `launchPreparation`, schema
`salah-launch-preparation/1`, whether debug output is enabled or not. Directory
identity uses device and inode/file index, not modification time: legitimate
child allocations change directory timestamps. The Node preload performs the
equivalent channel/helper identity check before observed process/worker descendants;
a caught refusal remains a non-dischargeable runtime issue. Mutation witnesses and
the capture bridge use the same Python preparation/verification contract.

Scientific output directories now exist before the producer starts without
waiving fresh-output semantics. A parent creates an exclusive nonce-bearing
reservation bound to the directory and invocation. Only its current producer
can consume it, once, with no other contents present. Existing selected evidence
is never restamped or given a token; the producer still refuses reuse. Standalone
scientific execution creates its own fresh output before launching its children.
The current-gamma/stale-beta adversarial experiment remains intact.

This is an immediate prelaunch consistency check, not a claim to prevent every
concurrent filesystem race. Exclusive creation and post-execution evidence-byte
checks remain necessary. No product, oracle, threshold or ledger policy changes
are authorized by this repair.

## Controls and qualification obligations

Real filesystem controls remove, replace with a file, or rename-and-recreate
temporary directories; alter the owner marker; remove or replace channel code,
events and helpers; and remove a disposable cwd. They observe actual `Popen`
attempts and child start markers. Refusal must happen before either, with no
assertion or ledger credit. Renaming the old directory aside prevents inode reuse
from making the replacement test timing-dependent.

Scientific controls cover reservation existence before producer entry, wrong
token/invocation/path, contamination, one-use consumption, no restamping, and a
journaled attempted row when channel preparation itself fails. Existing fresh,
deep and stale scientific controls remain required. A true linked Git worktree
control verifies clean and dirty source identity with `.git` as a file.

Qualification now requires the **full registered population** in a detached
linked Windows worktree, with complete tracked source and historical objects,
Python 3.11, Node 24.14.0 and pinned scientific dependencies. The job removes
symlink creation privilege from its process token, disables Developer Mode on
the disposable VM, and proves real Python and Node file/directory symlink
creation fails while ordinary writes succeed. A mocked capability or Git setting
does not satisfy this lane.

The same workflow, under the same profile, must retain an expected-failing full run
of **f40a6f1c** in a separate matrix job
from the candidate run. The baseline's subject verdict stays **FAIL**; successful
comparison is not a baseline qualification. The candidate requires all 91 commands
to execute, unchanged source, no setup errors and the exact 13 active applicable
declarations. Baseline comparison is scoped to PR 188 or explicit dispatch;
future ordinary changes need not rerun a permanently broken historical head.

## First full hosted results and the checkout-byte countermeasure

The launch redesign was published at `a329a04c91db155ad3844cd88e6d4fe2f80b254a`.
[Linux run 46708916363](https://github.com/theislampill/salah_widget/actions/runs/46708916363)
completed all 91 commands with **PASS_WITH_DECLARED_FAILURES (10)**, exit 3,
unchanged source and ledger, no setup errors, and all four workflow jobs passing.
The six controller rows contain 330 passing tests. The independent readback checks
the actual runtime streams, human-log hashes and scientific journal, including
all 94 verified launches and 946 prepared-path observations.

[Windows run 46708916438](https://github.com/theislampill/salah_widget/actions/runs/46708916438)
completed both full populations normally in genuine linked worktrees after proving
symlink unavailability. The baseline remained **FAIL/1** with 14 failing commands;
the candidate remained **FAIL/1** with nine. The candidate's original five
owner-reported commands have their required outcomes; its six controllers contain
330 passing tests and its scientific vector is `[0, 1, 0]`. All thirteen declarations
occur, but additional failures correctly keep the aggregate FAIL. Candidate launch
evidence contains 94 verified launches and 1,040 path observations, including debug
directories. None of these facts is a Windows qualification claim.

Eight additional failures trace to a separate **qualification-host defect**:
Git converted unprotected source files from LF to CRLF. The ninth, native-request,
combines its fixture's text-mode writes with Git add-time normalization under the
same host byte policy. Its actual checkout `config.js` remains correct. A clean Git status and an
unchanged-source receipt were insufficient to prove the checkout's raw bytes equal
the committed blobs. Retained files and source hashes establish exact LF-to-CRLF
transformations for the pinned configuration, frozen lunar fixture, Moon builder
dependency and public-delivery authority files. Some helper files were not retained;
their delimiter failures are corroborated by the source and controlled conversion,
not by invented observed hashes.

| Additional failed command | Observed fact | Supported cause |
| --- | --- | --- |
| `native-test-glob` | Five closure anchors absent and the V1 configuration pin differs. | CRLF breaks LF-only anchor delimiters; the observed `_config.yml` hash equals the exact CRLF transform. |
| `r0017-cloud-visibility` | Twenty failures in cloud/helper source extraction. | Its LF-only closing-brace delimiters disappear under the checkout conversion. |
| `r0022-baseline-balance` | Frozen lunar fixture hash differs. | Observed hash is the exact CRLF transform of the committed fixture. |
| `real-sky-moon-projection-cache` | The same frozen fixture is rejected before comparison. | Same fixture bytes and hash mismatch as the preceding command. |
| `py-real-sky-generator_atomicity_test` | Rebuild changes `GENERATED.json` and `moon/BUILD.json`. | The builder hashes raw `tools/compact_receivers.py`; retained copies of that same checkout input are exact CRLF transforms of the pinned LF bytes. The atomicity fixture's own rebuilt bytes were deleted. |
| `py-test_installer_preview_normal_profile` | Its diagnostic helper source pin differs. | The source/profile supports checkout conversion; the helper's actual bytes were not retained, so its precise observed hash is not claimed. |
| `py-test_r0007_native_request` | Synthetic `config.js` raw bytes disagree with its fixture Git blob, in addition to the expected symlink refusal. | A control also writes its recipe and bound sources in text mode, then Git normalizes them on add. These two fixture writers now preserve explicit UTF-8 bytes. The separate symlink refusal remains the unchanged R28-L12 declaration. |
| `py-test_r0007_public_delivery` | Pinned authority and committed-source checks reject copied inputs. | Retained copied bytes are exact CRLF transforms; retained fixture Git blobs are the original LF bytes. The copy itself uses bytes. |
| `py-test_verify_v1_pages` | Nine configuration-pin failures. | Same observed `_config.yml` CRLF hash as the native V1 case. |

The workflow now sets global `core.autocrlf=false` and `core.eol=lf` before the
first checkout, retaining this policy for fresh fixture Git repositories. The
qualification helper verifies its own Python/PowerShell blobs and every tracked
regular subject file against immutable Git blob IDs before subject Python and
after the actual population. It retains compact scan metrics and every mismatch;
both scans must match the commit and each other. Real Git controls prove a CRLF
checkout can be Git-clean yet must be refused. This countermeasure preserves
all source pins and all declarations; it does not normalize evidence at adjudication.

The first full candidate used 1,881 seconds of a 1,906-second watchdog. The outer
Windows CI envelope now allows 60 minutes per job, 50 per step and 48 per helper,
with at most 45 for the runner and three reserved for cleanup/source verification.
Registered command timeouts and Linux limits are unchanged. Complete failed
Windows artifacts and successful Linux artifacts are retained under
`evidence/R0028/windows-20261202/round-two/hosted-a329/` with member hashes and provenance.
## Canonical-byte full comparison at c4a18fa5

The next implementation, `c4a18fa5ff7d431742c7a6c2c37119bc0c3070ed` (tree
`dc844961f68e668658b3782e824ec059a4b2f92d`), completes the required comparison in
[run 46721622211](https://github.com/theislampill/salah_widget/actions/runs/46721622211).
Both subjects run the full 91-command population in a detached linked Git worktree
with real unavailable symlinks and canonical committed source bytes.

| Subject | Actual result | Independent readback |
| --- | --- | --- |
| Exact `f40a6f1c` baseline | **FAIL / exit 1**, all 91 ordinary exits, exactly the original five failed commands. Controller counts reproduce 45 pass/9 failures over 52 ledger tests, 119/7 over 126 outcome tests and 5/28 over 33 scientific-binding tests. | Expected-negative comparison matches with no issues. Its 18,297 regular files / 2,279,170,702 bytes match the f40 Git tree before and after. The baseline stays unqualified; failed commands receive no partial declaration credit. |
| Candidate `c4a18fa5` | **PASS_WITH_DECLARED_FAILURES (13) / exit 3**, all 91 ordinary exits: 85 PASS and six declared rows, no setup errors, unchanged source. | All 91 exact expected outcomes match; all 330 controller tests pass. The 18,373 regular files / 2,305,942,217 bytes match the c4 Git tree before and after; both inventory digests match the independent reconstruction. |

The baseline's complete fresh logs now retain the previously omitted scientific
inventory/writer failures as well as the reporter exit-7 path. The original owner
excerpt is still not expanded or retrospectively rewritten. The full historical
reproduction and the repaired 44-test scientific-binding suite are separate,
source-bound observations.

The candidate's 94 launch records contain 1,040 verified path observations;
all 91 human-log hashes and the scientific journal/path/invocation/child-log
bindings match. Scientific children are `[0, 1, 0]`; their raw producer FAIL is
retained and receives only L13/L14 credit. R002A passes 75 tests. Native-request
has 24 passes plus its existing L12 failure, with no extra newline failure.
The new byte scans take about 23 seconds in total, while the complete runner
takes 1,475.407 seconds under the unchanged per-command bounds.

[Linux run 46721622198](https://github.com/theislampill/salah_widget/actions/runs/46721622198)
also completes all 91 at c4 with **PASS_WITH_DECLARED_FAILURES (10) / exit 3**.
All four jobs pass; six controllers total 330/330, R002A 75/75 and native-request
25/25. Its 94 launches contain 946 verified path observations without Windows
debug-directory additions. Product/ledger/oracle/threshold bytes are unchanged.

Complete artifacts, member indexes, independent readbacks and publication source
equality are retained in the [c4 evidence record](evidence/R0028/windows-20261202/round-two/hosted-c4/README.md).
This qualifies the recorded hosted Windows Server 2025 profile. The owner's
Windows 11 rerun still has the exact `(13)` / 91-command contract in
[R0028-windows-expected.md](R0028-windows-expected.md). No acceptance, merge,
rendering or closure status is promoted.
