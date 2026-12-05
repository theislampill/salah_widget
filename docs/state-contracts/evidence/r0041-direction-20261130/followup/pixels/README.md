# R0041: quantified healthy initial-Moon pixels

Research follow-up against product `004339e4741a4478c49dc963489f4ad50f3cf20d`. These experiments use the **actual shipped compact initial V5 material and renderer**, not the fault-only plain disc. No product source, asset bytes, generated entry or default is changed.

## Findings and evidence boundary

The full-lead sign switch is bounded by **.0832 device pixels in the repository's phase-angle displacement metric**, but this is **not a one-output-code bound**. At the 25 Schlyter turning phases, the tested healthy initial renderer produced differences up to **12 codes at both DPR 1 and DPR 2** with native fraction. With coherent Schlyter fraction, the maxima were **10 codes at each DPR**. The fraction migration is broader: selected native-versus-Schlyter scenes reached **70 codes at DPR 1 and 101 codes at DPR 2**.

A smooth taper does **not** make residual wrong-direction intervals byte-invisible. One-code differences occur even when main is already correctly directed. A direct no-taper-versus-main comparison also produces **two-code differences outside W_DE** when main is already correct.

These are **maxima in the specified matrices**, not certified global maxima. **Annual hours of changed real-card pixels and global annual pixel maxima remain UNVERIFIED.** Taper-support hours and accepted-target divergence hours are not substitutes. Actual annual sky/cloud/opacity/geometry histories, converged terrain records and browser presentation were not replayed here.

The numerical path is the unchanged compact decoder, `createInitialMoon`, 540-square receiver grid, 196,435 physical receivers, 16-source solar quadrature, analytic Earth illumination and V5 map, followed by the actual `boxSurface`, `joinLunarPixel`, `nativeCloudChannel` and `encodeNativeFrame` functions. Compact SHA-256: `dc131b3858aa20ddc858ccf1058fdcba533ec70d98f5d3bb28d1afc77b307269`. Decoded receiver SHA-256: `25755b217ec6da7401740b3d4df06d23c917e4bfc447d5667938b7b960a69331`.

The reconstructed projection is byte-identical to the actual `composeNativeHeadMoon` function in **18 controlled comparisons** spanning DPR 1/2, `up=0/.3/1`, fractions .0001/.5/.9996 and opacity .731. Controlled callbacks supply the already rendered scene: this checks projection/composition/encoding, not the head's direction or startup lifecycle. **Ten repeated-render controls** have zero differing bytes.

Primary geometry: a **104 CSS-pixel square image rectangle**, hence `D104` or `D208` device pixels, with `Dmax=D`. The nominal sphere is .96 of this image rectangle. Placements `(0,0)` and `(.5,.5)` are device-pixel placements. Fixed composition: gas encoding to RGB `[4,8,16]`, exposure 12, opacity 1, no catalogue/diffuse direct light and no clouds. `up=1` uses normal material; `up=0` uses the actual calendar token. These controlled conditions are not claims about the physical conditions at every listed UTC.

Every same-instant scene starts with a fresh native fraction at its stated UTC. Main's direction uses the actual minute-memoized rule, including zero fallback. Both alternatives retain the native lit limb. Running-host minute-held fractions and accepted-record histories are separate. A code difference is an absolute 8-bit RGB-channel difference; changed-pixel counts count any differing RGB channel. Mean/RMS figures include all covered channels. Alpha does not change in these phase comparisons.

## No taper: geometry, DPR and pixels

Let `B=.0416`, current image-rectangle device diameter `D`, maximum presentation diameter `Dmax`, and lead amplitude `A=(2B/Dmax)*(1-1e-9)` radians. Unclipped opposite full leads differ by `2A`; the conservative displacement is:

`J=(D/2)*2A=2B*(D/Dmax)*(1-1e-9)` device pixels.

| Geometry | D | Dmax | Angular separation | Device-pixel bound | CSS-pixel bound |
|---|---:|---:|---:|---:|---:|
| 104 CSS px, DPR 1, no growth reserve | 104 | 104 | .0015999999984 rad | .0831999999168 | .0831999999168 |
| 104 CSS px, DPR 2, no growth reserve | 208 | 208 | .0007999999992 rad | .0831999999168 | .0415999999584 |
| D104, growth ratio 1.13/1.11 | 104 | 106 | .0015698113192 rad | .0816301885976 | .0816301885976 |
| D208, growth ratio 1.13/1.11 | 208 | 212 | .0007849056596 rad | .0816301885976 | .0408150942988 |

Clamping at alpha 0/pi can only reduce separation. The actual smooth-sphere horizontal terminator displacement is `.96*D/2*abs(cos(alpha1)-cos(alpha2)) = .96*D*abs(f1-f2)`. Its maximum in the turn matrix is **.007236179 device pixels**. Terrain horizons, finite source sampling, tone mapping and quantization do not inherit a one-code bound from these geometric values.

`flip-results.json`: **400 comparisons** = 25 turns × two fraction authorities × two DPRs × two placements × two `up` values. These are fresh one-sided target limits, **not an observed cached handoff**.

| Fraction authority | Presentation | DPR 1 maximum | DPR 2 maximum |
|---|---|---:|---:|
| Native | Normal material | 12 codes | 12 codes |
| Native | Calendar token | 8 codes | 6 codes |
| Coherent Schlyter | Normal material | 10 codes | 10 codes |
| Coherent Schlyter | Calendar token | 8 codes | 10 codes |

Native D104 maximum: **2026-05-31 08:51:25.559 UTC**, half-pixel placement; **1,049 changed pixels**, **71 exceeding one code**, covered-channel mean absolute difference **.07410 code**, peak channel 24→12. Native D208 maximum: **2026-11-24 15:07:22.821 UTC**; **2,116 changed**, **112 exceeding one code**, mean **.03350 code**, peak 64→52.

### Direct no-taper counterexample outside W_DE

At **2026-12-24 01:54:26.101 UTC**, main and the reference both indicate **-1**, while Schlyter indicates **+1**. This is **71.607 seconds after the DE441 maximum** and **62.192 seconds after the series maximum**, outside both retained 60-second bands. Native fraction and limb stay fixed; the candidate is compared directly to main.

| Footprint / placement | Changed pixels | Pixels exceeding one code | Maximum |
|---|---:|---:|---:|
| D104 / `(0,0)` | 962 | 1 | 2 codes |
| D104 / `(.5,.5)` | 977 | 4 | 2 codes |
| D208 / `(0,0)` | 2,002 | 1 | 2 codes |
| D208 / `(.5,.5)` | 1,998 | 2 | 2 codes |

Thus a strict W_DE-only fresh-pixel exception fails for this no-taper Schlyter alternative. `no-taper-oracle-counterexample.json` retains the vectors and directions. The PNG panels are main, Schlyter, and absolute RGB difference ×16 from left to right, at ordinary D104/DPR-1 size.

### Actual head geometry

The head rounds x/y to .1 and scale to .001, then applies inner-card scales 323/325 and 528/530 and one-pixel borders. At `up=1`, the rectangle is **107.81243 × 108.07064 CSS pixels**, producing rounded phase diameters **109 at DPR 1 and 217 at DPR 2**. At `up=0`, current diameters are 107/213 and reserved maxima 109/217. See `geometry-results.json`.

Seven turns were also rendered with the actual head geometry function: normal-material full-flip maxima **11 codes at DPR 1** and **10 codes at DPR 2** (`head-results.json`). Positions come from native Madinah snapshots; `up` and scale are controlled explicitly. This remains a source rendering, not a live-page capture.

Stationary cache-key quantum is `4B/max(104,D)`: .0016 rad at D104 and .0008 rad at D208. Advancing targets are constructed continuously; they are not rounded to this key quantum. The key cannot be cited as suppressing the output differences.

## Taper: differences and residual wrong signs

Studied gain: `H(x)=1.5x-.5x^3` for `abs(x)<1`, otherwise `sign(x)`, with `x=rate/.01 per day`. `taper-results.json` uses 13 equally spaced times across each of 25 support intervals plus each exact turn: **350 times, 700 DPR comparisons**. It compares main's consumed full lead to the Schlyter taper while retaining native fraction.

| Comparison | Peak difference | Changed pixels | Pixels over one code | UTC |
|---|---:|---:|---:|---|
| Main versus mixed taper, D104 | 7 codes | 351 | 22 | 2026-02-02 01:42:20.530 |
| Main versus mixed taper, D208 | 18 codes | 704 | 82 | 2026-05-01 12:49:48.720 |

Covered-channel means are .02260 and .01531 code. These are **same-instant counterfactual differences, not temporal 7/18-code jumps**. Lead continuity alone also does not establish continuity of minute-held, cached, tiered presentation.

`residual-results.json` compares smooth wrong-sign taper with zero at the 25/50/75% points of every Schlyter/DE441 root gap, with both fractions/DPRs/placements: **600 comparisons**. The sampled maximum is one code; no greater-than-one case was found, which is not a global bound. Nonzero cells: native D104 **49/150**, native D208 **62/150**, coherent D104 **45/150**, coherent D208 **57/150**.

At **2026-11-24 15:02:24.660 UTC**, Schlyter rate is +.000101281731/day and gain +.0151917401, whereas the reference sign is negative. Outside the series ±60-second band, native fraction gives **15 one-code pixels at D104** and **20 at D208**, despite only **.0006319764 device-pixel** conservative displacement.

At **2026-12-24 01:54:26.101 UTC**, main and reference are negative but gain is **+.0114818517**. Native D104 changes **10 pixels** from zero lead; coherent D208 changes **16**. Across the residual matrix, **34 cells change while main is already correct outside the 60-second band** (`residual-scope.json`). Exact invisibility therefore cannot justify a narrow exception. The cubic is zero only at its own root; an uncertainty interval with no signed lead requires a separately specified flat region or other construction.

## Fraction migration

`authority-results.json` compares native and Schlyter fraction under the **same Schlyter gain and native limb**. Forty-eight timestamps cover 25 turns, retained annual minute-grid local phase-gap maxima, fixed monthly samples and the maximum fraction-gap witness. Two DPRs/placements/`up` values give **384 comparisons**.

| Presentation | D104 maximum | D208 maximum |
|---|---:|---:|
| Normal material | 70 codes | 101 codes |
| Calendar token | 46 codes | 83 codes |

D104 maximum at **2026-03-01 15:33 UTC**, half-pixel placement: **6,259 changed pixels**, **2,032 exceeding one code**, covered-channel mean **1.69619 codes**. D208 maximum at **2026-07-09 23:12 UTC**, integral placement: **17,920 changed**, **7,401 exceeding one code**, mean **1.91974 codes**. Peaks are local terrain/edge changes, not average disc appearance. Holding the compositor fixed does not claim that other fraction-derived lunar-light consumers remain unchanged.

## Accepted histories and annual limits

Fresh-target comparisons are separate from accepted-record history. `cache-target-results.json` rerenders the actual real-host VM target vectors through initial V5. It restores only fake VM size/profile fields to 540/`MOON_PROFILE`; it does **not** recreate the fake refined payloads or real browser frames.

| Maximum initial-reraster difference from main | February primary 20:30:37 | February turn 22:30 | November 18 ordinary control |
|---|---:|---:|---:|
| Mixed full lead | 5 | 2 | 0 |
| Mixed taper, qualified dispatch | 3 | 2 | 0 |
| Coherent taper, qualified dispatch | 13 | 32 | 33 |

Each controlled primary/turn interval has differing initial-reraster pixels; mixed ordinary controls match main, while coherent fraction changes the ordinary control throughout. These are 30-minute **initial-reraster** durations, not actual refined/card durations or annual estimates.

`history-witness-results.json` shows why target hours cannot be renamed pixel hours. For the shadow-main rendezvous worst tail at **2026-01-19 08:04:48.500**, targets differ but the initial patch has **zero changed pixels**. Seventy seconds later **43 pixels differ by up to 3 codes**; at 08:14:46.750 **42 still differ by up to 3**; at 08:14:47.000 both targets and this deterministic reraster rejoin with zero differences. Original current-band hybrid witnesses retain differences from a February taper exit until immediately before their first July whole-year target rejoin; the cache report supplies exact domain/tail semantics. These selected witnesses do not prove every intervening pixel or actual refined-tier identity.

The astronomical support is approximately **511.779 hours in 2026**. That measures where the coefficient differs from saturation, not changed-card-pixel hours. Quantization can hide geometry differences; history can preserve differences outside support; clouds or opacity can suppress surface differences. A real pixel-duration result requires a prescribed compositor and actual history. **Annual real-card pixel hours, global annual maxima, full-terrain maxima, all-engine whole-card identity and human-visible flicker remain UNVERIFIED.** No contract acceptance or waiver follows.

## Artifacts and reproduction

- `comparison-overview.png`, `comparison-captions.json`: ordinary-footprint views, amplified deltas and peak-pixel crops; individual raw PNGs are retained.
- `flip-results.json`, `taper-results.json`, `authority-results.json`, `residual-results.json`, `head-results.json`: complete matrix inputs and metrics.
- `geometry-results.json`, `control-results.json`, `projection-verification.json`: geometry and bounded validation.
- `cache-target-results.json`, `history-witness-results.json`: explicitly labelled accepted-target initial rerasterization.
- `no-taper-oracle-counterexample.json/.png`: direct no-taper-versus-main failure outside W_DE.

Materialize the pinned compact asset/manifests and source modules at their canonical tracked paths; the research scripts never rewrite product files. From the repository root:

```sh
node docs/state-contracts/evidence/r0041-direction-20261130/followup/pixels/measure.mjs flip
node docs/state-contracts/evidence/r0041-direction-20261130/followup/pixels/measure.mjs residual
node docs/state-contracts/evidence/r0041-direction-20261130/followup/pixels/measure.mjs taper
node docs/state-contracts/evidence/r0041-direction-20261130/followup/pixels/measure.mjs authority
node docs/state-contracts/evidence/r0041-direction-20261130/followup/pixels/measure.mjs head
node docs/state-contracts/evidence/r0041-direction-20261130/followup/pixels/measure.mjs control
node docs/state-contracts/evidence/r0041-direction-20261130/followup/pixels/verify-projection.cjs
node docs/state-contracts/evidence/r0041-direction-20261130/followup/pixels/derive-summaries.cjs
node docs/state-contracts/evidence/r0041-direction-20261130/followup/pixels/cache-targets.cjs
node docs/state-contracts/evidence/r0041-direction-20261130/followup/pixels/history-witnesses.cjs
node docs/state-contracts/evidence/r0041-direction-20261130/followup/pixels/no-taper-oracle-counterexample.mjs
node docs/state-contracts/evidence/r0041-direction-20261130/followup/pixels/check-recovery.cjs
python docs/state-contracts/evidence/r0041-direction-20261130/followup/pixels/make-comparison.py
```

Research jobs overlap other computation; their wall times are not browser-startup benchmarks. Retained matrix UTCs and numerical inputs identify the comparisons. Following a workspace interruption, the research programs and this prose were reconstructed from retained tool patches/results. All six matrices (2,122 comparisons), the four-cell direct no-taper counterexample, projection checks, accepted-target fixture rerasterization and selected history witnesses were regenerated. **All 50 numerical recovery checks pass**, with no discrepancies in the retained maximum-code and changed-pixel checkpoints (`recovery-verification.json`). The compact/decoded asset hashes also match. This is numerical reproduction from retained checkpoints, not a byte comparison to the unavailable original output files.
