# Inherited Moon timeout diagnosis

## Facts

The full `population-bound` run ended **INCOMPLETE**. `moon-tests-cjs` reached its unchanged 600-second bound at 600.045 seconds. Its log contains 210 completed TAP cases, ending with `R41-RET-2`, whose per-case durations sum to 335.578 seconds. The later registry commands were withheld; none of this evidence upgrades that verdict.

The next two unchanged files (`r0041-phase-disc.test.cjs`, `worker-pump.test.cjs`) completed in a separate targeted diagnostic: **36/36 PASS**, exit 0, 327.421 seconds wall time, 326.197 seconds summed case time. Their stdout remained at the TAP header during most synchronous execution and was emitted on completion, explaining why no later case name need have appeared before the full-run timeout.

The preceding unchanged `r0041-direction.test.cjs` separately completed **15/15 PASS**, exit 0, 26.949 seconds. A persistent process-exit hang was not reproduced.

Both diagnostics used the same `--max-old-space-size=512`, `NODE_USE_ENV_PROXY=0`, Linux Node 24.22.3 environment. The tail overlapped a separate remainder run, so its time is not a dedicated-host benchmark. The three test files and `moon/src` have no diff from the parent.

## Actionable cause and scope

The observed completed work adds to 661.775 seconds across the full-run prefix and independent tail, already over the registered bound before process overhead. This supports cumulative runtime exhaustion on this host, not a reproducible stalled test or a demonstrated R003D product regression. It does not prove the exact time each unpublished tail case spent during the original run, or a cross-host/systemic runtime defect.

## Countermeasure

Run the unchanged exact-head full qualification on the hosted pinned runtime and preserve this local **INCOMPLETE** receipt. If a green local gate is required, use a suitable local environment and rerun the complete unchanged registered population. Do not widen the bound, modify inherited assertions, or stitch the targeted diagnostics into a claimed aggregate PASS.

## Evidence

`targeted-tail.json` and `.log`; `direction-exit.json` and `.log`; `diagnosis.json` binds both logs by SHA-256. These are diagnostic records only, not closure evidence for the full population.
