# R0028 Windows repair implementation plan

**Goal:** repair the structured regression runner and its controls on the owner's
Windows baseline without changing product bytes, declarations or acceptance cells.

**Base:** PR 187 `0014622399610dfcce78b617f3e46f41b5d5f4c5`, including PR 184.
**Branch:** `pro/r0028-windows-20261202`; draft target:
`pro/r0028-coverage-checks-structured-20261201`. Refs #89.

**Architecture:** retain private file-path channels, typed lifecycle authority and
atomic ledger credit. Repair launch/environment transport; bound temporary path
growth inside the original receipt; keep damaged-log and interruption controls at
observable lifecycle boundaries. Linux execution cannot establish a Windows PASS.

## Constraints and review focus

- Tests, tools, workflow and documents only; unchanged expected-failure ledger.
- No failure waiver, text crash fallback, new skipped obligation or closure claim.
- Explicit environment replacement must retain private evidence and user options.
- Every negative child must actually reach its intended failure; a failed healthy
  baseline earns no mutation credit.
- Missing/damaged human logs must conserve already observed typed failures.
- Timeout cleanup must cover descendants and retain any cleanup error.
- Debug output exposes channel/preload paths and environment key names, not values.
- Windows qualification must identify its own head, runtime versions and receipt.

## Tasks

1. **Node transport:** reproduce missing observer and environment failures with real
   children; repair option token handling, Windows key handling and shell controls;
   prove marker, exit and typed failure independently. Own files:
   `node_runtime_evidence.cjs`, `test_r0028_node_runtime.py`.
2. **Runner launch:** add real controls for quoted preload paths, contained compact
   temporary roots, debug output and timeout tree cleanup. Repair
   `runtime_evidence.py` and `run_native_regressions.py`; preserve the six existing
   controller commands and lifecycle assertions.
3. **Scientific path:** retain working directory and structured launch errors;
   exercise real nested receipt launch and `[0,1,0]` / `[1,0,0]` vectors. Repair
   `run_scientific_regressions.py` and scientific binding controls.
4. **Control assumptions:** damage logs after writer closure, gate timeout controls
   on child readiness, compact mutation working directories and report baseline
   failure separately from assertion kills. Preserve full diagnostic logs.
5. **Qualification and delivery:** run the six controllers and relevant complete
   registered regression checks on the frozen patch; add a bounded Windows job for
   the same six controllers; independently review the diff; record source-bound
   results, unresolved Windows evidence and exact owner rerun commands; publish
   commits and the authorized stacked draft PR.

Each implementation task begins with a reproducible failing control where this
Linux host can exercise the behavior. Windows-only controls execute in the hosted
job; they do not receive inferred pass credit here. The final report distinguishes
confirmed source/reproduction causes from hypotheses requiring the owner's raw
Windows execution record.
