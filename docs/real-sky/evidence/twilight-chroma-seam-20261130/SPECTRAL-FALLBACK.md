# DRAFT — Later-twilight spectral fallback

**Separate finding; no core repair or production treatment selected.** This is a bounded numerical diagnosis of the fallback listed in [OTHER-BOUNDARIES.md](OTHER-BOUNDARIES.md), distinct from the −3…−9° chroma-limiter comparisons. No vendor/copied-core file was edited. Browser visibility and owner acceptance remain unmeasured.

The [standalone script](../../../../tools/cp9/measure_twilight_spectral_fallback.mjs) ran after STEP 2 was published, on `9a3e14c88c9d2988de0a811a9af7cd2cf2dcfb03`, and exited 0. [Compact results](numerical/spectral-fallback.json) retain source hashes, signed summaries, exact replay inputs and controls. The unflagged onset outputs on both lattices were bit-identical to the pinned main display/field owner at `004339e4741a4478c49dc963489f4ad50f3cf20d`.

## Boundary and causal control

Fixture: 40° N, 75° W, sea level, geometric ephemeris; camera azimuth 180°, altitude 45°, FOV 90°, roll 0°; clear visibility 20000 m, 10°C, lp 0, ordinary 1× clock, actual ephemeris Moon. Each atmosphere raster is 325×530 (172,250 pixels).

`sky-background.mjs` uses the Patat **excess**-twilight B−V to select a spectrum. Its continuum reaches the 200000 K support endpoint at B−V **−0.2736126163102475**, corresponding to model Sun altitude **−14.883602563666°**. Replay brackets the switch within **1 ms**: `2026-03-21T00:26:15.462Z` remains supported; `.463Z` selects the 6500 K `unknown-neutral-display` proxy. This is a model timestamp bracket, not submillisecond observational precision.

The limiting Y-normalized RGB changes from **(0.670301, 0.977372, 2.194980)** to **(1.043217, 0.983598, 1.035218)**: signed jump **(+0.372916, +0.006226, −1.159761)**. Native presentation's separate **total**-B−V reference does not undergo this switch.

The diagnostic control keeps supported selection unchanged, then holds its 200000 K endpoint below the supported B−V. Only this excess-spectrum call is replaced in memory. Geometry, empirical radiance amplitude, total-B−V reference, the complete native deep-twilight display map and production encoder are retained. The hold is continuous at this boundary; it is a causal counterfactual, not an adopted physical extrapolation.

For each channel and pixel, the temporal residual is **(actual₁−actual₀)−(control₁−control₀)**, before taking absolute values or maxima. Integer residuals use four separately encoded values. Percentiles include every raster pixel; the JSON also gives separate R/G/B percentiles.

## Final output at the 1 ms crossing

| Lattice | Pixels with rounded residual | Max / p95 rounded code | Max / p95 floating code | Floating R / G / B p95 |
|---|---:|---:|---:|---|
| Preview, 24×40 | 105,742 | 1 / 1 | 0.959595 / 0.743121 | 0.240098 / 0.010309 / 0.743121 |
| Refined atmosphere, 41×67 | 105,719 | 1 / 1 | 0.959435 / 0.742980 | 0.240067 / 0.010307 / 0.742980 |

Thus about **61.4%** of pixels change a rounded channel, although no channel changes by more than one code. This is a broad field effect: both integer populations span **x=0…324, y=0…529** and occupy all ten 53-row bands. All pixels have a nonzero floating residual. Red and green increase; blue decreases. The floating maximum is at **(0,0)**, with preview residual **(+0.315430,+0.012848,−0.959595)**. The corresponding ray is altitude 66.603°, azimuth 90.125°. No lower-card-only or perceptual visibility claim follows from these coordinates.

The spatial check covers **all 343,645 horizontal/vertical adjacent edges** at the first-fallback UTC, with no q-contour mask. Its signed residual is `(actual(n)−actual(p))−(control(n)−control(p))`. Floating maximum / edge-p95 are **0.002749 / 0.002166 code** for preview and **0.002712 / 0.002161** for refined atmosphere. Rounded maximum / p95 are **1 / 1** for both. The floating maximum edges are (0,132)→(1,132) and (0,134)→(1,134), respectively. Signed channel extrema and exact witnesses are retained in JSON; integer rounding is distinguished from these much smaller floating spatial changes.

## Cadence and duration

Straddling pairs at 16 ms, 1 s, 4 s, 20 s and 60 s all retain a maximum **one-code paired residual** on both lattices. Preview floating maxima are respectively **0.959579, 0.958627, 0.955714, 0.939862 and 0.897990**; refined values are close and retained in JSON. At 60 s, raw actual and control changes each reach two codes: the signed subtraction separates ordinary sky evolution from the fallback contribution. These are numerical sample intervals, not measured browser publication rates.

The source branch has no temporal blend. Its difference from the endpoint-hold control persists while the empirical residual fades:

| Sun | Seconds after switch | Rounded changed pixels, preview / refined | Preview maximum floating code |
|---|---:|---:|---:|
| −15° | 37.480 | 97,308 / 97,425 | 0.881481 |
| −17° | 684.238 | 29,498 / 29,466 | 0.315190 |
| −18° | 1,009.750 | 11,161 / 11,157 | 0.126084 |
| −19° | 1,336.854 | 2,270 / 2,278 | 0.027051 |
| −19.9° | 1,632.726 | 18 / 17 | 0.000227 |
| −20° | 1,665.691 | 0 / 0 | 0 |

The empirical tail reaches zero at **00:54:01.154Z**, **27 min 45.691 s** after the switch. That is model-support duration, not a 27-minute flash or measured perceptual duration. Sparse samples do not locate the last individual rounding event; near-threshold quantization explains isolated one-code differences even when the floating difference is tiny.

## Consumers, controls and limits

Ordinary preview assembly was checked directly against `renderNativeBackgroundPreview`. First paint calls that same function for an ordinary wall-clock head, but explicit `simTime`, `simDate` or `timeScale` suppress the head path; startup/generated-bundle execution was not exercised. Refined admission reconstructs atmosphere on 41×67 cells before the same native display function. These results measure that atmosphere lattice, **not a complete worker/refined frame**: registered diffuse light can change full refined exposure, and stars, Moon/solar foreground, clouds, CSS scaling and glass are omitted. Accelerated preview's 65×106 raster is outside this fixture.

Every computed floating code rounded to the production encoder byte. Supported-side control and passthrough instrumentation were bit-identical; disabling empirical twilight (`twilightScale=0`) removed the difference, as did the −20° and −21° controls. Raw pixel luminance differed only by at most **1.09×10⁻¹⁸** in native flux units. The maximum fallback-induced preview/refined floating residual is **0.001435 code**; integer tier residuals still reach one code because rounding is separate.

The large source-spectrum jump is confirmed, with a sub-code floating onset effect in this atmosphere fixture. No composited-browser visibility, refresh/handoff behavior, universal one-code bound or repair acceptance is established. Keep any scientific-core treatment separate from the current chroma-limiter work.
