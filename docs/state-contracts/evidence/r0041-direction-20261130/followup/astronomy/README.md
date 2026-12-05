# R0041: exact-time analytic phase research

This directory is research evidence for Draft PR 177. It does not change a product default, vendor scientific core, copied core, admission rule, or acceptance decision. Research head: `b66be7822796b1a10a2e65fb1746246e8ffb9d09`; product baseline: `004339e4741a4478c49dc963489f4ad50f3cf20d`.

## Recovery and evidence status

The shared scratch workspace disappeared during final review on 2026-12-01. `recovery-ledger.json` records prior-run findings and hashes retained in the conversation. Those entries are not substituted for regenerated raw evidence. Replacement scripts and outputs are identified as recovery artifacts; their new hashes must not be described as the old source hashes. The consolidated follow-up report survived.

The astronomy evidence has now been regenerated. `recovery-verification.json` binds the current sources and outputs. The full 525,600-row minute grid is byte-for-byte identical to the earlier gzip (SHA-256 `9bb561b1870feb0f080d9e3bbfecbc3e168d68f36267b9e5a4e8d97209145bc0`). All minute-level fraction values, rates, distribution statistics, Schlyter roots and taper totals therefore recover the earlier numerical evidence. The packed Meeus coefficient binary is also byte-identical, and the all-hourly/fractional JavaScript validation maxima reproduce the earlier values. The separately reconstructed flat-band bisection changes its annual sum by only 1.93 milliseconds, within the sub-millisecond endpoint bracket allowances; this changes no stated six-decimal-hour result.

## Reproduction and retained artifacts

Run these commands from the repository root, in order. They use the preserved core and independent inputs in the repository, Python with NumPy, and Node; they perform no product build or source mutation outside this research directory.

```sh
node docs/state-contracts/evidence/r0041-direction-20261130/followup/astronomy/census.mjs
node docs/state-contracts/evidence/r0041-direction-20261130/followup/astronomy/stationary-bands.mjs
python3 docs/state-contracts/evidence/r0041-direction-20261130/followup/astronomy/pack-meeus-coefficients.py
python3 docs/state-contracts/evidence/r0041-direction-20261130/followup/astronomy/compare-independent.py
node docs/state-contracts/evidence/r0041-direction-20261130/followup/astronomy/validate-meeus.mjs
node docs/state-contracts/evidence/r0041-direction-20261130/followup/astronomy/record-recovery.mjs
```

The source, JSON results, coefficient binary/module, CSV and reports are retained. The large `minute-grid.f64.gz` and `hourly-model-comparison.f64.gz` files are reproducible intermediates excluded from Git. The first and fourth commands regenerate them. Their schemas and hashes are retained in the result JSON and recovery receipt; no download link assumes those intermediate files are committed. The hourly recovery grid has seven columns: UTC milliseconds, native fraction, Schlyter fraction, Schlyter rate, Meeus fraction, Meeus rate and Meeus second derivative. It covers 8,760 exact UTC hours.

## Authority and the current API boundary

The shipped Schlyter lunar model already supplies the refined real-sky phase. It can also supply the direction of change of its illuminated fraction, using an analytic derivative evaluated at the exact requested instant. No neighboring-time difference is required.

The current public `physicalSkyState` interface exposes values, not velocities or the derivative of illuminated fraction. Calling only that interface cannot recover an analytic derivative. The smallest option without a core edit is a research adapter that propagates derivatives through the same frozen equations. It introduces duplicate equations and a maintenance/digest obligation, but no new lunar theory. A zero-duplication public derivative interface requires a separately authorized change by the core owner.

`phaseAtUtcMs(ms)` returns `fraction`, `ratePerDay`, `secondPerDay2`, and `direction`; `phaseViaCoreAtUtcMs(ms)` takes the fraction from the actual unmodified core and the rate from the same-model research adapter. `compactLeadGain(rate)` evaluates the compact cubic described below. The supported research date range is 2026 plus one-day margins needed by held snapshots and forecasts. No flooring of the requested instant, deadband, fallback direction or time probe is part of the authority.

## Analytic derivative

The source is `vendor/real-sky/src/sky-state.mjs`: `skOrbit` performs exactly eight Newton updates, without a tolerance stop. The solar and lunar elements and all 12 longitude, five latitude and two range perturbations are retained in their shipped order. Phase is geocentric; topocentric coordinates elsewhere in the state do not alter illuminated fraction. The time-scale implementation uses TT minus UTC of 69.184 seconds during 2026.

For one eccentric-anomaly update, let `F=E-e*sin(E)-m` and `G=1-e*cos(E)`. Differentiate the actual update `Enew=E-F/G`:

```
F' = G*E' - e'*sin(E) - m'
G' = -e'*cos(E) + e*sin(E)*E'
Enew' = E' - (F'*G - F*G') / G^2
```

First and second derivatives propagate through all arithmetic, trigonometric functions, normalizations and phase-angle operations. This follows the finite eight-step algorithm rather than substituting an exactly solved orbit after its final step.

An independent geometric identity checks the propagated phase derivative. With Moon vector `M`, Sun vector `S`, `u=S-M`, `v=-M`, `a=|u|`, `b=|v|`, and `c=(u dot v)/(a*b)`,

```
f = (1+c)/2
f' = 0.5 * [ (u' dot v + u dot v')/(a*b)
             - c*((u dot u')/a^2 + (v dot v')/b^2) ]
```

The original run compared all 525,600 exact-minute fraction values in 2026 with the actual core and obtained zero difference, including floating-point equality. The maximum derivative-identity residual was `1.3877787807814457e-16/day`; the second-derivative residual was `1.1102230246251565e-15/day²`. Five-point neighboring-time probes were used only as diagnostic tests, never as the authority or root solver. Julian-date quantization explains the larger cancellation residual at arbitrary second spacings. Binary-exact Julian-day spacings reduced first-derivative diagnostic differences below `7e-11/day`.

These derivatives describe the smooth real-arithmetic model evaluated along the finite numerical trajectory. They are not a literal derivative of the machine-number staircase; Julian-date spacing is about 40 microseconds in this interval.

## All-2026 roots and independent timing

The analytic rate has 25 alternating roots in 2026. The original brackets were refined below 0.5 milliseconds. Against the retained independent DE441 root schedule in `../../astronomy/horizons_comparison.json`, published and effective opposite-sign time was **0.7418644295 hours**, or **44.5118658 minutes**, with no finite zero/deadband duration. The mean absolute root residual was 106.82848 seconds, and the largest was 397.54714 seconds.

The widest interval is on November 24: DE441 turns at approximately 15:00:45.274 UTC, and Schlyter at 15:07:22.821 UTC. The maximum residual cubic lead gain while Schlyter has the wrong sign is 0.0202545744, or about 2.02546% of full lead. Smooth taper attenuates that residual; it does not make its sign correct or its lead exactly zero.

This comparison uses retained, independently calculated DE441 roots. It is not a newly evaluated continuous DE441 vector census. Numerical root brackets are not physical confidence intervals. Combined numerical bracket allowance in the original calculation was about 1.256 seconds over the annual total.

The February 1 maximum is approximately 22:31:21.278 UTC for Schlyter, 22:32:00.987 for DE441, and 22:32:09.043 for the independent Meeus calculation. At 20:30:37, Schlyter's rate is positive, approximately `0.002195801224715718/day`; at 22:30 it remains positive, about `0.00002457269894532541/day`.

## Compact taper and the stationary-band claim

The compact cubic is `H(x)=1.5*x-0.5*x^3` for `abs(x)<1` and `sign(x)` otherwise, with `x=rate/(0.01/day)`. Its support `T={abs(rate)<0.01/day}` consists of 25 intervals, totaling **511.779133733 hours**, or 5.84223% of 2026. Individual intervals range from 15.46799 to 26.84518 hours. The annual total is the sum of refined boundary roots, not a minute-count estimate.

The smooth cubic is zero only at the model's isolated stationary instant. It cannot guarantee zero requested lead throughout a plus/minus-seven-minute stationary band. The original maximum gain within the model-root bands was 0.0226688; within each independent root bracket expanded by seven minutes, it was 0.0416432.

An illustrative flat alternative uses `b=0.00028/day`: gain zero for `abs(rate)<=b`; between `b` and `0.01/day`, set `u=(abs(rate)-b)/(0.01-b)` and gain `sign(rate)*(3*u*u-2*u*u*u)`; use full sign outside. The joins are C1. In the original 2026 evaluation this covered all 25 DE441 bracket-expanded seven-minute bands; zero support totaled 14.3025355 hours, with individual widths about 25.94 to 45.04 minutes. This is an explicitly selected 2026 policy illustration, not a universal error bound or adopted product default.

Zero requested lead does not imply an identical cached scene, record history, native fraction, or pixel result. Stationary refresh and cache semantics remain a separate qualification.

## Native versus Schlyter fraction distribution

The following original-run statistics use every exact UTC minute in 2026. Fraction differences are absolute; the angular proxy is `52*abs(acos(2*fNative-1)-acos(2*fSchlyter-1))` for a nominal diameter of 104. It is a geometric angular proxy, not an observed pixel shift.

| Statistic | Absolute fraction difference | Angular proxy at D=104 |
|---|---:|---:|
| Minimum | 8.4976e-10 | 4.2979e-7 |
| Median | 0.003721091502 | 0.7564751433 |
| p90 | 0.01173653432 | 1.6303644266 |
| p95 | 0.01467720625 | 1.8385502378 |
| p99 | 0.01825300940 | 2.1453771568 |
| Maximum | 0.01983216268 | 2.2353646601 |
| Mean | 0.005039700404 | 0.8130909800 |
| RMS | 0.006759452971 | 0.9823550854 |

The largest sampled fraction difference is July 9 at 03:06 UTC. A local integer-millisecond refinement gave approximately 03:06:16.553 and 0.019832162742. The largest sampled angular proxy is July 9 at 23:12 UTC; local refinement gave approximately 23:12:03.513 and 2.235364660194. These refinements are local numerical searches, not rigorous proofs of global continuous maxima.

The reusable annual grid is three little-endian Float64 columns per row: native fraction, Schlyter fraction, and Schlyter rate per day. It has no header; row `i` is `1767225600000+i*60000`. Rows cover `[2026-01-01T00:00:00Z,2027-01-01T00:00:00Z)`. Cache and pixel fixtures must distinguish these exact-minute values from held native snapshots taken at minute :37.

## Independent Meeus plus VSOP comparison

The independent retained evaluator uses full Meeus chapter-47 lunar terms and all 2,425 VSOP87D Earth terms. Over 8,760 hourly samples, native-minus-Meeus absolute fraction difference had median 0.00375366614, p95 0.01458075493 and maximum 0.01966204645. Schlyter-minus-Meeus had median 0.00008450319, p95 0.00030970695 and maximum 0.00043069992. Schlyter-minus-Meeus angular proxy median was 0.01469532, p95 0.04540164 and maximum 0.07092169 pixels at D=104.

The original independent Meeus rate disagreed in sign with retained DE441 roots for 0.0432136394 hours, or 2.59282 minutes, with largest root residual 13.50490 seconds. Its compact-taper support was 511.9047401 hours. The higher timing accuracy does not by itself choose which product authority and scope should be adopted.

The research JavaScript port packs the exact existing coefficients: 2,640 bytes of lunar Int32 tables and 58,200 bytes of VSOP Float64 triples, 60,840 decoded bytes in total, represented by 81,120 base64 characters. The retained coefficient binary SHA-256 is `a69844e643784555373ee03f58bb6061180a1d4f3366b278ee14d980e8a967fa`. Original all-hourly JavaScript/Python maximum differences were about `3.34e-13` in fraction and `5.71e-14/day` in rate; 100 fractional-time checks differed by no more than `1.15e-14/day²` in second derivative.

## Payload and timing qualifications

The reconstructed Schlyter research module is **7,351 raw bytes / 3,285 gzip bytes**. The reconstructed Meeus evaluator is 4,563 raw bytes and its coefficient module is 81,534 bytes: **86,097 raw bytes / 45,268 gzip bytes** for coefficient-first concatenation. These current measurements use Node v24.22.3, zlib `1.3.2.1-motley-285e94b`, level 9. `gzip-provenance.json` records the engine, exact concatenation order and source digests.

The lost source formatting measured 7,466 / 3,344 bytes for Schlyter and 86,948 / 45,690 for coefficient-first Meeus. Those are historical measurements, not the current payload. Compression engine and concatenation order also matter: the current coefficient module is 42,632 gzip bytes under Node and 43,067 under Python zlib 1.3.2; current evaluator-first combined compression is 45,086 under Node, versus 45,268 coefficient-first. This research payload is not a measured generated-widget integration delta.

The fresh integration benchmark on the reconstructed sources measured warm medians of approximately 0.749 microseconds for native forward classification, 4.398 for copied core, 12.867 for core plus Schlyter analytic adapter, and 98.830 for Meeus. Isolated compile/initialize/first-call medians were 1.227 milliseconds for the Schlyter adapter with the core already loaded, and 7.556 milliseconds for Meeus. The earlier, slower shared-host observations are retained separately in the integration benchmark's `priorObservedRun`; timings are not asserted identical across recovery.

These are research-module invocation and isolated initialization measurements, not whole-browser startup or real render-job budgets. Both adapters compute second derivatives; the Schlyter adapter also computes derivative-identity diagnostics. Browser startup and generated production payload remain unverified. The exact current measurements, engine and limitations are in `../integration/cost-benchmark-node.json`.

## Scope and review limits

The mathematical results establish a possible exact-time direction authority and its measured 2026 accuracy. They do not establish a production integration, cache liveness under arbitrary latencies, or annual full-card pixel equality. The mixed fraction/rate policy retains the native fraction and can create long cache-history differences. A coherent phase/rate policy changes ordinary fractions all year and requires explicit Moon-scope and possibly outside-Moon light-consumer approval.

The independent cache review distinguishes `W_S` (main versus Schlyter forcing), `W_DE441` (baseline effective direction wrong against the independent oracle), `R` (Schlyter wrong against that oracle), `T` (predeclared taper support), and `H` (durable post-forcing state rejoin). A candidate-derived `W_S` cannot replace independent `W_DE441`. A newly added shadow-main rendezvous had a finite 598.5-second maximum H in the fixed annual fixture, but it changes the original hybrid policy and depends on a second legacy classifier/precomputed baseline schedule. Those limits, and the original hybrid's year-right-censored tails, remain substantive owner choices and implementation gaps.
