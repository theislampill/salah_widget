# R003C S4 offline validation provenance

Refs #126. This record describes the focused S4 tool/test work. It is not the registered full-population verdict, native-engine qualification, independent physical review, or owner acceptance.

## Final focused result

`node --test --test-reporter=tap tests/r003c-s4-measure.test.mjs` completed with **11 tests, 11 passed, 0 failed, 0 skipped** on Node v24.22.3. The exact successful output is retained in [r003c-s4-tests.tap](r003c-s4-tests.tap). The measured product source identities and current measurement-tool identity are in [r003c-s4-evidence.json](r003c-s4-evidence.json).

The core behavioral discriminators are:

| Seed or control | Observed result |
|---|---|
| Actual authored rim coefficient 0.85 → 0.425, in memory | 51 changed rim values and 51 changed gradient-color sets; zero changed alpha values; each changed rim is exactly halved. |
| Sun ENU vector sign reversed before every camera-ray dot product | All 24 body minima targets fail; every ray complements to 180° within 5.69e-14°. |
| Actual host default camera altitude changed from 45° to 20°, in memory | Captured default changes and the original census oracle rejects the result. |
| Missing, duplicate, nonfinite or arithmetically inconsistent ray/summary records | The census validator rejects them. |
| Untruncated HG weight | Shape assessor rejects its noncompact tail under the provisional support criterion. |
| HG/window weight with a seeded secondary angular lobe | Shape assessor rejects its nonmonotonicity. |
| Equivalent coefficient expression `(85 / 100)` with comments | Same baseline observations and Canvas commands; coefficient control consumes that exact alternate source and still changes the actual rim/colors. |
| Local observer absent versus present | Actual Canvas command stream, state and rain-density values are identical. |

The alternative-source control records and checks the supplied source digest. This prevents a nominal equivalent-source test from silently measuring the original source instead.

## Development RED observations and corrections

The initial test file was written before the measurement helper existed. Its missing-module result was a setup RED, not the sole evidence that the eventual instrument could reject a defect.

Behavioral RED checks were then observed while qualifying the new helper:

- An initially permissive shape assessor did not reject an untruncated HG tail. The test failed at the expected rejection assertion; the implemented finite/bounded, monotonicity and support checks now reject that actual weight.
- The initial census validator could accept a changed dot product that did not match its stored vectors. A failing malformed-observation test led to checking vector lengths/norms, recomputed dot/angle consistency and the actual positive-cosine hook relation.
- The new draw-status assertion failed before the observer associated puff attempts with their actual gradient creation. It now observes the gradient-count boundary, including the 13 guard-rejected attempts, instead of assuming every attempt drew a puff.
- The new bound-evidence assertion failed while the provisional-bound output was absent. The tool now records the analytic side maximum and 0.01° angular scan for both stated comparison g values.
- The equivalent-source coefficient-control test failed because its recorded source digest was the original source rather than the supplied equivalent source. The control now consumes the supplied source; for equivalent coefficient syntax it scales the actual consumed rim expression by the same factor. The digest and actual gradient changes are checked together.

One early HG reference-value assertion used incorrectly transcribed expected decimals. These were corrected using an independent 50-digit Decimal calculation at `cos(30°)=sqrt(3)/2`; no product criterion or body tolerance was changed.

One intermediate full test process exited 1 with only a file-level `test failed` report and no subtest assertion or diagnostic cause. That attempt is **incomplete diagnostic evidence**, not a PASS and not an identified product defect. A subsequent unchanged-source TAP run passed 11/11. After the final equivalent-source control correction, the retained exact-candidate focused run again passed 11/11. The unexplained earlier process result is not erased or relabeled.

## Evidence replay

The measurement CLI regenerates the full source-bound JSON for comparison. `--check` exits nonzero if the current rerun differs from the retained object or a required numerical/control result fails. The current replay output is retained separately as `r003c-s4-replay.json`; it is generated only from a successful replay command. Native pixels, visual preference and delivery identity remain outside this offline record.
