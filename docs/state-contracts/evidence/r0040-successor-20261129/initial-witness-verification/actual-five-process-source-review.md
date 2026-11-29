# Independent review — fifth Linux process control and invocation

**Report state: FINAL**  
**Disposition: PASS — source and invocation only**

No revision finding was established in the added test or the bounded invocation. The fifth control meaningfully exercises the required initial-witness producer with two distinct real Python processes, while preserving the existing four controls. This is permission-independent source assessment: no test was executed in this review, and no five-case runtime result is claimed.

## Attestation and exact binding

Reviewer: `/root/review_engineering`, GPT-6 Astra Pro, continuing non-author reviewer. Context reuse is **yes**; this is not a fresh conversation. I did not author the test, alter repository/controller/GitHub state, consult peer private work, or modify the previous S1 PASS report. I read the frozen packet and test, compared the original Git source, inspected the pinned supervisor's relevant lifetime behavior, and statically parsed the generated driver. No test module, synthetic child, browser, socket or acquisition was executed.

| Subject | SHA-256 |
| --- | --- |
| `receiving/root-live-initial-control/review-packet.json` | `828dee53c7fa099ebaf41a235166169dc39fc3633e34e807b92b39e981b13216` |
| Added test, 13,365 bytes | `9a26b61600c01e7d348317a48fd2c044b2f91944fdf4fc317b9376499114dfce` |
| Reviewed supervisor, 35,749 bytes | `7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37` |
| Original test at `HEAD` | `9b3d8304dacd98ded970acd3a180868b7fd2f3d800402703f61d22dd53d21296` |

`HEAD` was `709914c9a53074b1e23b7346c02be35fdfd493fa`. Packet/input hashes and sizes matched. The canonical command-target test and its sibling supervisor also matched the two candidate hashes above when inspected. Static verification is retained in `receiving/root-live-initial-control/independent-source-verification.json`.

## Existing controls remain unchanged

Exact method text comparison found all original test methods unchanged:

- `test_detached_browser_group_killed_without_touching_existing_child`
- `test_reused_pid_start_identity_is_not_equal`
- `test_malformed_lease_does_not_interrupt_process_census`
- `test_vanished_or_reused_group_cannot_trigger_numeric_signal`

The shared setup and folder helpers also match. Removing the new method and the added `hashlib` and `time` imports makes the entire candidate syntax tree equal to the prior tree. Thus the prior module behavior has not otherwise changed through decorators, imports, setup, or the test entry point. The fifth method and its generated driver parse successfully without execution.

## Lifetime and ownership assessment

The supervisor launches one driver in a new session. That driver launches one direct Python child whose sole job is reading stdin until EOF. The distinct PIDs fill the driver and browser-surrogate roles; using the same Python executable for both is explicit and does not imply browser coverage.

The pipe gives the positive control a concrete live-child interval. The driver writes the initial `released:false` lease from the child's observed `/proc` identity, then waits at most four seconds for the supervisor's complete published witness. It reads and hashes that witness while the child still has the pipe open. Its `finally` closes the pipe and waits at most one second for the direct child. The terminal lease is marked released only after that wait succeeds.

If observation, parsing, or the child wait fails, the driver exits unsuccessfully rather than manufacturing a successful final lease. Closing stdin still gives the child an exit route. The canonical supervisor retains ownership of observed descendants and performs its existing PID-fd cleanup if required. The new control keeps the original eight-second active budget and separate five-second TERM and five-second KILL-verification intervals. The preexisting detached-tree control retains its .8/.2/1-second settings and its sentinel cleanup.

These are programmatic bounds and failure paths, not an independently enforced wall-clock guarantee against a wedged kernel or filesystem. This review does not broaden the existing supervisor's guarantees.

## Meaning and evidence of a passing test

The assertions join the driver's actively read witness digest to the supervisor's terminal identity; compare both original file byte counts/digests; distinguish the captured unreleased initial lease from the final released lease; and verify the observed browser-surrogate identity, direct parentage, distinct PIDs, executable, supervisor PID, owner bytes, boot/time namespace and original monotonic ordering.

The test additionally requires no cleanup intervention, no failures, retained timestamps inside the original interval, completion before the original eight-second cutoff, empty remaining-process lists and absence of both observed PIDs after completion. Consequently a passing result would demonstrate this real Python/Linux producer path and its file/clock joins. It would not qualify Chromium, Node clock behavior, DOM access, native capture, a physical display, a human observation, or the Salah product. The fixture owner directory is not a host-wide browser reservation or proof of the production lock protocol.

The test is a positive integration control. Adversarial artifact-integrity behavior remains supported by the separately reviewed pure controls; this fifth test does not claim to replace them.

## Reviewed invocation and retained output

Working directory: `/workspace/scratch/03904059ffe0/salah_widget`.

```sh
R0040_SUPERVISOR_TEST_OUTPUT=/workspace/scratch/03904059ffe0/receiving/root-live-initial-control/current-five-output python -B tools/qa/r0040/capability/test_pidfd_supervisor.py
```

This runs the current five-case file through its existing `unittest` entry point. The declared output directory was absent during review. `setUpClass()` creates it exclusively, and each case creates a fresh subdirectory. The generated driver, owner file, observed-witness record, initial and terminal leases, supervisor journal and driver stdout/stderr remain in that output tree on success or failure; the new test has no evidence-deleting teardown.

The packet's execution discipline is part of this invocation assessment: root must recheck the called test and sibling supervisor hashes before and after the run, retain the unittest stdout/stderr and exit status alongside the generated evidence, preserve failures, and never retry using the same output directory. The runner must not pre-create that directory. The command has no browser, server, Playwright or product entry point.

**Final bounded disposition: PASS.** Root may reconcile this source assessment with the separately authorized execution workflow. Only the subsequently observed outcome can establish whether the five process controls actually pass. No runtime, whole-R0040 acceptance, readiness or closure authority is conveyed by this report.
