# Diagnostic A/B/C comparison — numerical results

**No product repair or width is selected.** All seven candidate settings pass the operator-continuity check. Every setting fails the proposed finite spatial bound. Nominal δ=0.1 and double width pass the numerical temporal and tier checks; half width fails the tier check. No tested arm/width meets all four numerical rows. Browser acquisition and owner visual acceptance are **NOT RUN**.

## Binding, scope and reproduction

Product subject: `ed73ce1286311078d1ad052a87b390b6c5cab6fb`; pinned main: `004339e4741a4478c49dc963489f4ad50f3cf20d`. Node `v24.22.3`. Actual presenter SHA-256 `996f620e39146c8462adec7e119e3152b9329b0d35612f629a0c58ae9930fd87`. Instrument SHA-256 `6050f97e38178cae7c5c9cb7393d19597e5e958c643189ba9f16e6185fae1cde`.

Run `node tools/cp9/compare_twilight_chroma_arms.mjs <fresh-output-dir>` in this checkout with the pinned main Git object available. Exit 0 means acquisition completed, not that all criteria passed. The script imports the actual presenter, checks its instrumented output against uninstrumented output, asserts absent-parameter floating rasters and encoded bytes against pinned main, and compares signed differences with a matched limiter-disabled control before taking maxima. It does not subtract independently computed maxima.

The fixture is 40° N, 75° W, 0 m, evening 2026-03-20; seven geometric elevations −3…−9°; camera 180°/45°/90°/0°; visibility 20000 m, 10°C, lp 0 and the actual ephemeris Moon. Output is 325×530. Preview uses 24×40 cells; refined atmosphere uses 41×67. Catalogue, registered diffuse, foreground, browser composition and glass are outside these rasters. The exact UTCs remain in `numerical/results.json`.

### Width choice

Use δ=0.1 as the declared comparison width: the ramp spans normalized red excess `(R−K·B)/Y` from zero to 10% of solar luminance. This gives an explicit, moderate trial span while retaining the legacy target beyond it. It is a display-policy choice, not a measured physical constant or a fitted acceptance result. Test δ/2=0.05 and 2δ=0.2 against exactly the same bounds; neither sensitivity result is discarded. B has no width.

### Metric and retention conventions

For TC2–TC4, cells below are **maximum absolute floating residual / maximum absolute integer residual**, in encoded output codes. The two maxima may occur at different samples/channels. Spatial edges include all baseline gate crossings plus every edge intersecting each A/C transition band; B includes the positive-excess support. Temporal masks are the predeclared main gate-changing pixels. Tier masks are the main preview/refined gate-disagreement pixels.

Each compact JSON retains signed per-channel extrema and a signed worst-vector witness before the maximum, plus all per-scene summaries. The latest owner instruction supersedes the earlier raw-array retention request: no raw residual arrays, bundles or archives are committed. Full values are reproducible from the instrument and pinned inputs. Four JSONs total about 29 KB; TC2 is about 15 KB because it includes 112 frame/settings, controls and colour summaries.

## TC1 — boundary limit and ownership

Bounds: normalized linear difference ≤1e−6 and floating encoded difference ≤0.01 at both ε=1e−8 and 1e−10; analytic boundary limit zero. Values are maxima over all recovered q=0 boundaries and, for A/C, q=δ joins.

| Metric | main | A (δ=0.1) | B | C (δ=0.1) |
| --- | --- | --- | --- | --- |
| Analytic limit | nonzero generally | zero at q=0; A/C also join continuously at q=delta | zero at q=0; A/C also join continuously at q=delta | zero at q=0; A/C also join continuously at q=delta |
| Normalized linear, ε=1e−8 | 0.382403 | 2e-08 | 1.78254e-08 | 2e-08 |
| Normalized linear, ε=1e−10 | 0.382403 | 2e-10 | 1.78255e-10 | 2e-10 |
| Floating codes, ε=1e−8 | 9.01699 | 1.84545e-06 | 1.31627e-06 | 1.84545e-06 |
| Floating codes, ε=1e−10 | 9.01699 | 1.84546e-08 | 1.31627e-08 | 1.84546e-08 |
| Boundary samples | 9306 | 20818 | 9306 | 20818 |
| Numeric verdict | **FAIL** | PASS | PASS | PASS |

All settings preserve Y to relative error ≤5.59e−16. Solar output remains finite and nonnegative. Raw input arrays, including non-solar arrays, are unchanged; cancellation error in recovering the non-solar share is ≤3.26e−16 relative. Zero-solar and reference-colour controls pass. The half/double-width details are retained in [tc1.json](comparison/tc1.json).

## TC2 — paired spatial residual

Both bounds are required: floating ≤1 and integer ≤2. **Every active twilight frame below fails for every arm**, including −4°. The −3° control passes; values below 1e−9 display as zero.

| Sun | Tier | main | A (δ=0.1) | B | C (δ=0.1) |
| --- | --- | --- | --- | --- | --- |
| -3° | preview | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| -3° | refined | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| -4° | preview | 4.734 / 5 | 4.043 / 5 | 2.733 / 4 | 3.996 / 5 |
| -4° | refined | 4.753 / 5 | 4.081 / 5 | 2.870 / 4 | 4.032 / 5 |
| -5° | preview | 8.646 / 9 | 7.884 / 9 | 3.782 / 5 | 7.694 / 9 |
| -5° | refined | 8.730 / 9 | 7.903 / 9 | 3.861 / 5 | 7.700 / 9 |
| -6° | preview | 8.188 / 8 | 7.505 / 8 | 3.610 / 4 | 7.507 / 8 |
| -6° | refined | 8.273 / 8 | 7.304 / 8 | 3.487 / 4 | 7.230 / 7 |
| -7° | preview | 7.334 / 8 | 6.090 / 7 | 2.797 / 4 | 6.035 / 6 |
| -7° | refined | 7.535 / 8 | 6.157 / 7 | 2.732 / 4 | 6.056 / 6 |
| -8° | preview | 4.404 / 4 | 4.153 / 5 | 2.536 / 3 | 4.092 / 5 |
| -8° | refined | 4.491 / 4 | 4.191 / 4 | 2.450 / 3 | 4.130 / 4 |
| -9° | preview | 2.124 / 2 | 2.380 / 3 | 2.167 / 3 | 2.197 / 3 |
| -9° | refined | 2.023 / 2 | 2.336 / 3 | 2.043 / 3 | 2.155 / 3 |

All eight settings retain byte identity for all eight unaffected control frames: −3°, +20°, −21° and non-solar-only, in both tiers. At −3° the valid diagnostic arithmetic can differ below rounding in floating values, while encoded bytes are identical; absent/invalid selection retains the original arithmetic path. See [tc2.json](comparison/tc2.json) for hashes and separate byte/float flags.

## TC3 — five four-second pairs

Bound: extra temporal residual ≤2 integer codes/channel. These are numerical pairs, not a measured browser publication cadence. All candidate settings pass this numerical component. The required 60-second clips remain NOT RUN.

| Sun | Gate-changing pixels | main | A (δ=0.1) | B | C (δ=0.1) |
| --- | --- | --- | --- | --- | --- |
| -4° | 188 | 4.753 / 5 | 0.240 / 1 | 0.269 / 1 | 0.327 / 1 |
| -5° | 103 | 8.742 / 9 | 0.153 / 1 | 0.272 / 1 | 0.254 / 1 |
| -6° | 900 | 8.018 / 8 | 0.292 / 1 | 0.474 / 1 | 0.490 / 1 |
| -7° | 1113 | 7.535 / 8 | 0.507 / 1 | 0.532 / 1 | 0.623 / 1 |
| -8° | 122 | 4.478 / 5 | 0.147 / 1 | 0.260 / 1 | 0.264 / 1 |

The original 6/10/7/8/5 numbers described raw temporal changes. This row subtracts the signed matched limiter-disabled change at each same pixel first, so main is 5/9/8/8/5 here. This is a different metric, not a revision that discards the original observations. [tc3.json](comparison/tc3.json).

## TC4 — preview/refined join

Bound: extra tier residual ≤2 integer codes/channel at identical UTC/input. Nominal and double width pass this numerical component; half width fails. Actual handoff, currentness and visible replacement clips remain NOT RUN.

| Sun | Gate-disagreement pixels | main | A (δ=0.1) | B | C (δ=0.1) |
| --- | --- | --- | --- | --- | --- |
| -3° | 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| -4° | 124 | 4.711 / 5 | 0.436 / 1 | 0.452 / 1 | 0.588 / 1 |
| -5° | 114 | 8.646 / 9 | 1.171 / 2 | 1.007 / 1 | 1.484 / 1 |
| -6° | 141 | 8.188 / 8 | 1.641 / 2 | 1.010 / 1 | 1.915 / 2 |
| -7° | 151 | 7.334 / 8 | 1.207 / 2 | 0.819 / 1 | 1.392 / 1 |
| -8° | 70 | 4.404 / 4 | 0.539 / 1 | 0.559 / 1 | 0.753 / 1 |
| -9° | 55 | 0.867 / 1 | 0.022 / 0 | 0.179 / 1 | 0.152 / 1 |

[tc4.json](comparison/tc4.json) retains every width and signed witness.

## Width sensitivity and combined result

| Setting | TC1 | TC2 floating / integer | TC3 integer max | TC4 integer max | TC2 verdict | All four pass? |
| --- | --- | --- | --- | --- | --- | --- |
| main | **FAIL** | 8.730 / 9 | 9 | 9 | **FAIL** | NO |
| A:0.05 | PASS | 7.957 / 8 | 2 | 5 | **FAIL** | NO |
| A:0.1 | PASS | 7.903 / 9 | 1 | 2 | **FAIL** | NO |
| A:0.2 | PASS | 5.997 / 7 | 1 | 1 | **FAIL** | NO |
| B | PASS | 3.861 / 5 | 1 | 1 | **FAIL** | NO |
| C:0.05 | PASS | 7.936 / 8 | 2 | 5 | **FAIL** | NO |
| C:0.1 | PASS | 7.700 / 9 | 1 | 2 | **FAIL** | NO |
| C:0.2 | PASS | 5.391 / 6 | 1 | 1 | **FAIL** | NO |

The narrow ramps can still produce a five-code tier residual. Doubling width reduces the spatial residual but leaves maxima of 5.997 (A) and 5.391 (C) floating codes. B has no ramp and still reaches 3.861. Thus continuity is necessary but insufficient on this finite sampling lattice. These results do not prove that every possible width fails, that the bound is wrong, or that the lattice must change. They show that the tested ramp/support shapes and sampling do not satisfy the proposed bound. A subsequent authorized investigation must distinguish correction gradients, ramp shape and sampling effects before proposing adoption; this comparison does not lower the bound or change the lattice.

### Signed spatial witnesses

These are signed R/G/B vectors at each setting’s floating maximum (p→n), before absolute value. Integer vectors at the same witness need not equal the independently reported integer maximum.

| Setting | Frame | [px,py,nx,ny] | Signed floating RGB | Signed integer RGB |
| --- | --- | --- | --- | --- |
| main | -5° refined | [301, 523, 302, 523] | -6.317, +3.034, -8.730 | [-6, 3, -9] |
| A:0.1 | -5° refined | [306, 522, 306, 523] | +7.903, -2.797, +4.232 | [8, -2, 5] |
| B | -5° refined | [324, 520, 324, 521] | +1.796, +0.000, -3.861 | [2, 0, -3] |
| C:0.1 | -5° refined | [305, 522, 305, 523] | +7.700, -2.817, +4.718 | [8, -3, 5] |

## Full-frame colour changes against pinned main

Each cell is **changed pixels / maximum channel change / p95 pixel change / [p95 R,G,B]**. The percentile population is all 172250 output pixels, including unchanged pixels; pixel change is max(|ΔR|,|ΔG|,|ΔB|). Main is 0 / 0 / 0 / [0,0,0] throughout. The JSON also retains the percentile restricted to changed pixels and every half/double-width setting. These are whole-frame differences, not the paired residual metric.

| Sun | Tier | A (δ=0.1) | B | C (δ=0.1) |
| --- | --- | --- | --- | --- |
| -3° | preview | 0 / 0 / 0 / [0, 0, 0] | 0 / 0 / 0 / [0, 0, 0] | 0 / 0 / 0 / [0, 0, 0] |
| -3° | refined | 0 / 0 / 0 / [0, 0, 0] | 0 / 0 / 0 / [0, 0, 0] | 0 / 0 / 0 / [0, 0, 0] |
| -4° | preview | 43450 / 5 / 1 / [1, 0, 1] | 96501 / 6 / 4 / [2, 1, 4] | 9340 / 5 / 1 / [0, 0, 0] |
| -4° | refined | 43409 / 5 / 1 / [1, 0, 1] | 96586 / 6 / 4 / [2, 1, 4] | 9358 / 5 / 1 / [0, 0, 0] |
| -5° | preview | 48912 / 9 / 1 / [1, 0, 1] | 105737 / 9 / 4 / [3, 1, 4] | 15873 / 9 / 1 / [0, 0, 1] |
| -5° | refined | 48881 / 9 / 1 / [1, 0, 1] | 105654 / 9 / 4 / [3, 1, 4] | 15882 / 9 / 1 / [0, 0, 1] |
| -6° | preview | 37720 / 8 / 1 / [1, 0, 1] | 85228 / 9 / 3 / [2, 1, 3] | 8856 / 9 / 1 / [0, 0, 0] |
| -6° | refined | 37696 / 8 / 1 / [1, 0, 1] | 85085 / 9 / 3 / [2, 1, 3] | 8837 / 8 / 1 / [0, 0, 0] |
| -7° | preview | 39225 / 8 / 1 / [1, 0, 1] | 80630 / 8 / 3 / [2, 1, 3] | 18599 / 8 / 1 / [0, 0, 1] |
| -7° | refined | 39165 / 8 / 1 / [1, 0, 1] | 80921 / 8 / 3 / [2, 1, 3] | 18604 / 8 / 1 / [0, 0, 1] |
| -8° | preview | 5141 / 4 / 0 / [0, 0, 0] | 79376 / 5 / 3 / [2, 1, 3] | 1603 / 5 / 0 / [0, 0, 0] |
| -8° | refined | 5176 / 4 / 0 / [0, 0, 0] | 79361 / 5 / 3 / [2, 1, 3] | 1590 / 4 / 0 / [0, 0, 0] |
| -9° | preview | 8727 / 2 / 1 / [0, 0, 0] | 37624 / 4 / 1 / [1, 1, 1] | 2521 / 1 / 0 / [0, 0, 0] |
| -9° | refined | 8705 / 2 / 1 / [0, 0, 0] | 37721 / 4 / 1 / [1, 1, 1] | 2577 / 1 / 0 / [0, 0, 0] |

## Retained PNG comparisons

Exactly ten new PNGs, each 1300×530: four untouched 325×530 panels in the order **main | A δ=0.1 | B | C δ=0.1**. View at native scale; no exaggerated differences or resized panels. These are Node atmosphere rasters, not composited card screenshots. Together they occupy about 0.8 MB.

| Sun | Preview | Refined |
| --- | --- | --- |
| −4° | [PNG](comparison/preview-minus4.png) | [PNG](comparison/refined-minus4.png) |
| −5° | [PNG](comparison/preview-minus5.png) | [PNG](comparison/refined-minus5.png) |
| −6° | [PNG](comparison/preview-minus6.png) | [PNG](comparison/refined-minus6.png) |
| −7° | [PNG](comparison/preview-minus7.png) | [PNG](comparison/refined-minus7.png) |
| −8° | [PNG](comparison/preview-minus8.png) | [PNG](comparison/refined-minus8.png) |

## Evidence limits and next owner review

Code isolation, build parity and runner evidence are recorded in [validation/diagnostic-step1.json](validation/diagnostic-step1.json). This campaign adds numerical comparisons only. No browser, glass, actual refined publication, handoff clip or human visual acceptance ran here. The previously accepted sunset exemplar set has not been recovered; preserving those appearances is not established by this controlled fixture. No product setting is recommended for adoption while TC2 fails.
