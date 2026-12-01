# Bounded numerical evidence for the target-epoch repair

## Result

The repaired owner preserves the accepted fixed images and the measured
uninterrupted playback results. All 24 exact `f090bf95` comparisons passed:
six scenes in normal preview, fast preview, refined and actual startup. Every
sky comparison is byte-identical; all five visible startup V5 patches are
byte-identical, and the sixth is absent in both versions.

The completed cadence evidence contains 343 unique frames and 338 unique pairs
in five continuous runs, reconstructing all seven earlier windows without
rerendering their overlaps. Five additional direct witnesses contain ten
endpoints. A final native-producer replay matches the recorded factor, distance,
registration lag and target epoch at all 353 endpoints. The 512-sample factor
histories and four fixed-UTC geometry/reset rows were refreshed after the
producer changes and are byte-identical to the retained original receipts.

Keeping the existing 0.025 logical px/s registration slew is supported by the
hour-angle-wrap control. Dropping it adds a 0.140213 factor jump and a 7-code
initial-V5/sky step at unchanged physical UTC. Removing the elapsed two-minute
reset while keeping structural epoch resets eliminates that added boundary
from the continuing 120001 ms-gap witness. An explicit native clock reset
instead advances the epoch and establishes the fresh target; its measured
7-code difference is retained as a reset result.

These are numerical and finite-fixture results. They do not establish a
universal one-code playback bound, candidate <= main at every pixel, an
invisible browser transition, or a whole-PR qualification verdict.

## Sources, production paths and populations

The historical controls are exact commits:

| Role | Commit |
|---|---|
| Repair input and experimental policy alternatives | `8fb2ed0ed200161a5aedc33a7aa66d145c660c3f` |
| Accepted fixed visual control | `f090bf9531487d3fe3fc31a8e3caee0dc9f9f9e1` |
| Main control | `004339e4741a4478c49dc963489f4ad50f3cf20d` |

The candidate is identified by its actual working-source hashes in
`source-before.json`, `source-next-start.json` and `source-after.json`, not by
mistaking the unchanged baseline Git HEAD for the edited implementation.
The final source comparison is explained below.

Cadence fixtures use Orlando 28.54/-81.38, America/New_York, default
180/45/90/0 camera, height 0, synthetic clear weather, 68 F, visibility 20000 m,
and light pollution 0. The native `renderMoon()` writer executes at every
intervening UTC minute, starting with a cold initial write. Capture occurs at
each listed publication UTC. The 21-second preview spacing and four-second
refined spacing are numerical accepted-UTC fixtures; they do not measure
browser rendering latency or device throughput.

Preview uses actual `renderNativeBackgroundPreview`, the real generated
bootstrap star catalogue, `joinNativeStarPreview` and the production encoder.
Refined uses actual `NativeSkyEngine` with registered catalogue/diffuse data
and the real host `accept()` body. V5 uses `composeNativeHeadMoon`, production
decoded compact initial receivers and `joinLunarPixel`, with matched native
geometry and incoming surface. This is the real initial-V5 tier, not the
full finite-terrain refinement worker.

For each pixel the reported step is `max(abs(delta R), abs(delta G), abs(delta B))`.
The covered V5 population includes every output-patch sample whose alpha is
255 in both frames. It includes limb and partial material-coverage samples;
alpha 255 here is not a claim of unit lunar material coverage. The separate
interior statistic uses normalized radius <= 0.9 in both patch geometries.

Every new pair has two separate exterior scans. The nominal scan includes
**every logical sky sample centre outside radius 52.0704 about both native
centres**. The buffered scan uses radius 55 for direct comparison with the
earlier evidence. The buffered population is not described as the full
nominal exterior. Their maxima and matched excess agree in all seven windows
and all five direct witnesses, but their included pixel counts differ.

The bounded long scans reuse only the unchanged physical raw field, then
execute main's actual display/catalogue/encoding or host admission. The direct
witnesses use separate complete candidate/main producers. No approximation,
rescaled texture or patch-mean criterion is substituted for the measured
pixels. Source owners and complete commands are in `COMMANDS.md` and
`RULE-RECOMMENDATION.md`.

## Fixed identities against f090

| Scene | UTC | Normal / fast / refined sky | Actual startup |
|---|---|---|---|
| Proxy | 2026-11-30 11:08 | Exact / exact / exact | Exact sky and V5 |
| Aligned | 2026-11-23 05:00 | Exact / exact / exact | Exact sky and V5 |
| New fixture | 2026-01-17 11:50 | Exact / exact / exact | Exact sky and V5 |
| Below horizon | 2026-11-30 02:00 | Exact / exact / exact | Exact sky and V5 |
| Outside fixture | 2026-11-30 05:00 | Exact / exact / exact | Exact sky and V5 |
| Day fixture | 2026-11-30 17:13 | Exact / exact / exact | Exact sky; both V5 absent |

The actual startup comparison executes each version's authored
`prepareNativeFirstPaint()` and own catalogue implementation. It does not
infer startup identity from a preview-only call. Its real startup snapshot has
no accepted weather, whereas the separate numerical fixtures use their stated
synthetic clear snapshot. DPR is 1 for the startup comparison. Raw hashes,
channel counts, patch differences and geometry equality are retained in
`fixed-identity.jsonl`. The final authored startup was also refreshed separately
after subsequent target-metadata edits in `fixed-startup-final-refresh.jsonl`.

## Entire factor histories and the correct cold bound

| Track | Samples | Full band, d <= 8 | Detached band, d >= 40 | Maximum registration lag | Maximum actual-fresh factor gap | Maximum full-history factor step |
|---|---:|---:|---:|---:|---:|---:|
| September 2, 10:00–11:34:51, 21 s | 272 | 29, all exactly 1 | 124, all exactly 0 | 0.10000000000000142 px | 0.0019553788025430396 | 0.02669182461717512 |
| April 24, 00:28–01:51:39, 21 s | 240 | 0 samples | 99, all exactly 0 | 0.024999999999991473 px | 0.002741175368811244 | 0.024320938204165476 |

Both uninterrupted tracks remain in target epoch 1. There is no
publication-dependent factor history. The original September 10:30:48
accumulation witness now agrees with f090, and its direct endpoint images are
identical. The sampled April departure at 01:17:21 already has factor 0 when
d = 40.4536216470; the removed limiter's extra light retention is absent.

For the unchanged smoothstep, `L = 1.5/32` is the factor's Lipschitz constant
per logical pixel. The valid comparison at the same physical UTC is:

```
abs(f_play - f_fresh) <= L * distance(registration_play, fresh_centre)
                    <= L * (slew_lag + distance(painted_centre, fresh_centre))
```

The cold referent matters. At September 2 10:44:48, the played centre and
registration are (268.2,55.2), with zero slew lag; the actual fresh centre is
(268.3,55.2). Factors are 0.9545417930437311 and 0.9564971718462741. At April 24
01:03:42, the played centre is (268.3,55.2), fresh is (268.3,55.3), again with
zero slew lag; factors are 0.7102421277456314 and 0.7075009523768202. Bounding
actual cold solely by slew lag is false. All 512 refreshed samples satisfy the
correct full-distance bound; the logs retain the three distinct bound terms.

Holding the physical projected source fixed, the retained 0.025 px/s speed
bounds only the registration contribution by 0.001171875 factor units per
accepted second. It does not bound the moving physical source or output codes.
For valid native centres within x=[266.5,269.5], y=[55,58], the convex slew
rectangle gives the deliberately **coarse** same-UTC factor bound
`(1.5/32)*sqrt(18) = 0.1988737822`. It is not an RGB or perceptual bound.

## Completed cadence tables

All times are UTC in 2026. September means September 2; April means April 24.
Each paired value below is candidate/main. The exterior column is the complete
stated nominal-radius population; the independently recorded radius-55 maxima
are the same for these windows.

| Window | Frames / pairs | Tier, cadence, DPR | Covered V5 max | Interior max | Nominal exterior max |
|---|---:|---|---:|---:|---:|
| Sep 10:00:00–10:15:45 | 46 / 45 | Preview, 21 s, 1 | 40 / 34 | 10 / 10 | 220 / 220 |
| Sep 10:15:45–10:36:03 | 59 / 58 | Preview, 21 s, 1 | 41 / 41 | 20 / 21 | 186 / 186 |
| Apr 00:28:00–00:43:45 | 46 / 45 | Preview, 21 s, 1 | 37 / 37 | 8 / 9 | 139 / 139 |
| Apr 00:36:45–00:45:30 | 26 / 25 | Preview, 21 s, 1 | 37 / 37 | 8 / 9 | 139 / 139 |
| Apr 00:56:00–01:18:45 | 66 / 65 | Preview, 21 s, 1 | 44 / 44 | 13 / 13 | 234 / 234 |
| Sep 10:28:00–10:34:00 | 91 / 90 | Refined, 4 s, 2 | 6 / 6 | 6 / 6 | 34 / 34 |
| Apr 00:36:00–00:38:00 | 31 / 30 | Refined, 4 s, 2 | 6 / 7 | 6 / 7 | 136 / 136 |

Equal window maxima do not imply equal steps at every pixel. Matched excess is
`candidate_step - main_step` at the same sample. The next table reports the
maximum RGB-pixel excess / maximum same-channel excess. The channel maximum is
found independently and may be at another pair or sample. Exterior excess is
the same in the nominal and buffered populations for each of these windows.

| Window | Covered excess, pixel / channel | Interior excess, pixel / channel | Exterior excess, pixel / channel |
|---|---:|---:|---:|
| Sep first preview | 6 / 6 | 2 / 3 | 2 / 2 |
| Sep focused preview | 2 / 2 | 2 / 2 | 2 / 2 |
| Apr first preview | 2 / 3 | 2 / 3 | 1 / 1 |
| Apr focused preview | 2 / 3 | 2 / 3 | 1 / 1 |
| Apr exit preview | 2 / 2 | 2 / 2 | 1 / 1 |
| Sep refined | 1 / 1 | 1 / 1 | 1 / 1 |
| Apr refined | 1 / 1 | 1 / 1 | 1 / 1 |

The old first-pilot receipts lacked a complete matched-excess census. The new
continuous runs include it, including the six-code covered excess in the
first September preview window. `cadence-summary.json` preserves the actual
UTC pair and RGB witness for every maximum. `summarise.py` verifies all counts,
spacing, predecessor references, completion records and overlapping windows.

## Direct DPR 2 controls

Each held-V5 control pins the incoming geometry and surface for both skies.
Each factor-only control holds the physical UTC/scene and varies just the
factor using the real production law. Values below are candidate/main except
the single candidate factor-only column.

| Pair | Native covered max | Held incoming V5 max | Factor-only max | Nominal exterior max | Covered matched pixel / channel excess |
|---|---:|---:|---:|---:|---:|
| Sep 10:11:54 → 10:12:15 | 69 / 65 | 1 / 3 | 1 | 88 / 88 | 12 / 14 |
| Sep 10:30:48 → 10:31:09 | 21 / 21 | 21 / 21 | 1 | 51 / 51 | 1 / 1 |
| Apr 00:37:06 → 00:37:27 | 4 / 3 | 4 / 3 | 2 | 82 / 82 | 2 / 2 |
| Sep 10:16:06 → 10:16:27 | 1 / 3 | 1 / 3 | 1 | 90 / 90 | 1 / 1 |
| Sep refined 10:32:08 → 10:32:12 | 6 / 6 | 6 / 6 | 0 | 8 / 8 | 0 / 0 |

At the September edge witness, the strongest matched excess is CSS
(218.25,72.25): candidate [102,100,99] → [36,35,37], main
[109,107,107] → [55,56,58]. Candidate component changes are [66,65,62], main
[54,51,49]; RGB-max excess is 12 and green-channel excess is 14. This is an
alpha-255 limb/area-coverage sample. The same pair's 0.9 interior has maxima
34/34 and maximum matched excess 4. Against fresh f090 with matched incoming
V5 geometry, the before endpoint differs by one code and the after endpoint
is exact. This native-motion/contrast result substantially predates this repair.

The 69-code native-motion value above is not the old accumulated-history
69-code defect at September 10:30:48. The latter's two direct endpoint images
now agree exactly with f090. Holding V5 still gives 21/21 there, while
factor-only contributes one code: it is shared physical scene/presentation
change, not evidence that the abandoned factor limiter should return.

At the separate exterior witness, logical (229.5,5.5) changes
[22,25,33] → [40,46,59] in candidate, versus [24,27,35] → [41,47,59]
in main. Same-pixel steps are 26 versus 24. Both full exterior populations have
global maxima 90/90 and matched pixel/channel excess 2/2 for that pair.

## Continuing geometry writes versus explicit resets

At latitude 80 and the documented stress camera, the rounded hour-angle wrap
moves the native centre (269.5,57.7) → (266.5,57.7) at
2026-11-28T15:43:10.805Z. The physical UTC is identical on both sides of each
geometry-write comparison. The rounding witness is Orlando
2026-11-29T11:20:02.061Z, (268.3,55.3) → (268.3,55.4).

| Implemented boundary | Epochs | Factor step | Held V5 / sky max | Difference from fresh f090 after boundary |
|---|---|---:|---:|---:|
| Wrap, prior write 1 ms earlier | 1 → 1 | 0 | 0 / 0 | 7 V5 codes |
| Wrap, prior write 120001 ms earlier | 1 → 1 | 0 | 0 / 0 | 7 V5 codes |
| Tenth-pixel rounding, 1 ms | 1 → 1 | 0 | 0 / 0 | 1 V5 code |
| Actual `SalahClock.set` reset at the same UTC | 1 → 3 | -0.1402130126947827 | 7 / 7 | Exact |

The two-minute elapsed gap alone no longer changes the continuing rule.
The explicit reset runs the real native clock-control entry and establishes a
new target epoch. Its post-reset fresh-target identity is exact; no continuity
claim is made across that reset. State/publication tests separately determine
whether work from the predecessor epoch can publish.

The retained slew temporarily differs from fresh f090 by seven codes at the
wrap. A fixed 3-pixel destination takes 120 accepted seconds to reach at the
existing speed. Thus the result does not support a universal one-code playback
preservation statement. Also, allowing V5 geometry itself to move at this wrap
produces a 152-code covered step in both candidate and main. Registration slew
removes the added gas/display jump; it does not repair that shared native
geometry movement or certify its browser appearance.

## Final-source reconciliation and limits

The implementation was finalized while the bounded forward scans were running.
Two later process starts initially stopped at the native script admission
check because the first-paint source identity and generated pin were between
builds. They produced no numerical frames and were restarted only after the
build and pins agreed; no admission check was bypassed.

The source manifests retain all changed files. `final-input-reconciliation.json`
checks all 353 finite forward endpoints against the final native producer,
compares final numerical jobs with exact 8fb2 except for target-epoch metadata,
requires identical native snapshot/rounding/slew functions, checks the material
profile, and verifies unchanged atmosphere/catalogue/encoding/host-acceptance
and V5 source files. `final-source-refresh.json` records byte-identical
post-producer refreshes of both full factor histories and all four geometry
rows. The final startup refresh closes the actual-function comparison after
target-record metadata changed. A subsequent QA-only wording build also passed
the finite-input reconciliation; its changed source hashes remain explicit.

The final producer preparation timing change calls `renderMoon(true)` to commit
geometry and return before requesting the material/PBR work; ordinary
`renderMoon()` retains the material path. After that build and its admission
pins aligned, the 65-input source manifest was refreshed and the complete
353-endpoint finite-input reconciliation passed again. Recorded factor,
distance, lag and epoch values remain unchanged. No heavy numerical table was
rerun for this timing-only change. Material-request counts and resume ordering
belong to the separate producer and R002F regressions, not to these numerical
capture checks.

No browser CSS easing, canvas backing-store resampling, decoder timing, page
visibility sequence, cloudy/precipitating foreground, or full finite-terrain
worker output was observed here. Long scans are clear numerical accepted-UTC
sequences, not measured displayed-frame schedules. These results do not replace
the permanent epoch/publication regressions, the full registered suite or the
owner's visual judgment. The packet establishes the stated numerical
preservation, exposes the bounded differences, and supplies executable
reproduction and complete raw receipts.
