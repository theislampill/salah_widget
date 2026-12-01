# Twilight chroma seam — numerical diagnosis

**Baseline:** `004339e4741a4478c49dc963489f4ad50f3cf20d` (`main` verified at intake). The original diagnosis below is retained on that subject. The current branch adds isolated, opt-in A/B/C comparison arms; absent and invalid diagnostic values retain the original output. **No production repair or width is selected.** The work order remains unfiled. See [diagnostic contract](DIAGNOSTIC-OVERRIDE.md) and [code verification](validation/diagnostic-step1.json).

- [Complete draft work order](DRAFT-WORK-ORDER.md)
- [Other boundary inventory](OTHER-BOUNDARIES.md)
- [Full numerical results](numerical/results.json) and [run log](numerical/run.log)
- [Paired spatial residuals](numerical/spatial-paired-residuals.json)
- [Original focused runner-contract receipt](validation/results.json)
- [Other numerical probes](other-boundary-probes.json)
- [Actual failed browser setup](browser/setup.json)

## Conclusion

The reported mechanism is confirmed algebraically and in Node on both normal preview and refined-atmosphere lattices. This one mid-latitude fixture reproduces multi-code spatial seams and four-second numerical changes, but not a universal 6–15-code range. Browser visibility through the lower card and actual refresh motion remain INCOMPLETE.

## Operator and finite jump

Write the post-white-balance, post-shoulder solar vector as `s=(R,G,B)`, luminance `Y=k·s`, `k=(.2126,.7152,.0722)`, reference `w` with `k·w=1`, gate `q=R*wB-B*wR`, and original smooth angular/altitude weight `beta`.

`F(s) = s` for `Y<=0` or `q<=0`; otherwise `F(s)=s+beta*(Y*w-s)`.

At a boundary point `s0`, the left value is `s0` and the right limit is `s0+beta*(Y0*w-s0)`. Thus the jump is `beta*(Y0*w-s0)`, which only vanishes when beta=0 or all three channels are proportional to w. Red/blue equality is insufficient. More explicitly, write `s0=a*w+d*(0,1,0)`. Then `Y0=a+.7152*d`, and the jump is `beta*d*(.7152*wR, .7152*wG-1, .7152*wB)`. It can change all channels while preserving luminance.

The surrounding display copy is `c=s+n`. In these twilight samples strength=1. Its display-linear value is `(1-exp(-Ed*Yc))*c/Yc`, followed by common gamut scaling if needed, then sRGB encoding and rounding. The retained witnesses are below that gamut cap, so the finite linear colour jump survives as a finite encoded jump. `nativeSkyPresentation`'s inverse exponential is undone by the normal shared encoder; the source's raw-physical exposure E does not erase the jump.

At the −6° refined-atmosphere worst boundary, w=(0.737269,0.988276,1.889774), s=(6.839526,7.150416,17.531128), Y=7.833808 and beta=1. The linear correction is (−1.063903,+0.591548,−2.727004). Display-linear channels change (0.065612,0.068602,0.168193)→(0.055409,0.074275,0.142038); rounded codes (72,74,114)→(67,77,105). The float-code difference tends to (−5.880622,+2.965390,−8.704139) as the input approaches the gate. These are analytic one-sided limits on an interpolated boundary colour, not a browser pixel pair.

## Executed scene population

Node v24.22.3; 40° N, 75° W, 0 m; evening 2026-03-20; standard camera az 180°, alt 45°, FOV 90°, roll 0°; visibility 20000 m, 10°C, lp 0; ordinary 1×. UTC was solved using the shipped geometric ephemeris, not forced Sun coordinates. The actual ephemeris Moon is retained. Preview 24×40 cells; refined-atmosphere 41×67 cells. Each output 325×530. Catalogue/registered diffuse/native foreground are omitted, so these are atmosphere results rather than complete browser frames.

Positions are logical raster coordinates, origin at top left. The listed contour positions are linear interpolations between pre-gate neighbours. The lower-contour range includes only y≥265 and inferred jumps ≥1 code; that is a descriptive selection, not a perceptual threshold. The last column is the largest actual integer neighbour difference across any gate edge; it includes the ordinary sky gradient.

| Sun | UTC | Lower contour y range | Centre-column lower y | Largest inferred jump | Actual adjacent max, refined / preview |
|---|---|---|---|---|---|
| -3° | 23:23:29.163 | none | none | none | 0 / 0 |
| -4° | 23:28:43.159 | 500.9–525.8 | 522.3 | 4.820 | 6 / 6 |
| -5° | 23:33:57.444 | 459.7–524.1 | 516.0 | 9.017 | 10 / 10 |
| -6° | 23:39:12.089 | 413.5–525.2 | 511.8 | 8.704 | 8 / 9 |
| -7° | 23:44:27.168 | 265.1–524.9 | 497.6 | 7.707 | 9 / 9 |
| -8° | 23:49:42.754 | 384.5–526.9 | 455.6 | 4.790 | 5 / 5 |
| -9° | 23:54:58.926 | 528.8–529.5 | none | 1.435 | 2 / 2 |

At −6° the strong lower crossing curves through approximately (x,y)=(0.5,413.5),(81.5,468.6),(162.5,511.8),(243.5,521.4),(324.5,525.2). Weak additional gate contours occur elsewhere. The curve is not a painted horizontal dawn band.

![Numerical atmosphere and causal control; not browser screenshots](numerical/comparison-minus6.png)

## Temporal and tier checks

Two numerical frames 4000 ms apart at −4, −5, −6, −7, −8° give 188, 103, 900, 1113, 122 gate-changing pixels respectively. Their largest per-channel temporal changes are 6, 10, 7, 8, 5 codes; with only the limiter disabled, the same pixels change by at most 1 code. These are simulated frame pairs, not an observed four-second paint cadence or a 60-second clip.

Matched-UTC preview/refined atmosphere pairs differ by up to 5, 9, 8, 8, 5 codes at support-disagreement pixels for −4…−8°. The limiter-disabled differences there are at most 2, 2, 2, 2, 1. No full-frame/tier continuity PASS is claimed.

The refined scheduler's default 4000 ms is a request interval, with pending-job/currentness effects. Preview-only atmosphere normally ages 20000 accepted-UTC ms before recomputation. The shared function name does not make those schedulers identical.

## Instrument qualification and actual limits

Run `node tools/cp9/measure_twilight_chroma_seam.mjs <fresh-output-dir>`. The instrument loads the exact source with two anchored array-copy insertions; all 14 baseline outputs are compared channel-for-channel using Object.is with the unchanged imported owner. The causal arm changes only the limiter's outer condition. Source drift at an instrumentation anchor rejects the run. The diagnostic emits data, not a product PASS.

The source auditor independently checked the original measurement code, recalculated the boundary arithmetic and decoded all 42 rasters: mask counts, crossing counts and adjacent-code maxima matched, with no arithmetic discrepancy beyond 1.29e−14 encoded codes. The final diagnostic adds descriptive metric labels and native PNG serialization without changing the sampled arithmetic. It was rerun; PNGs were decoded successfully. This is independent model review with known context exposure, not human or browser qualification.

Important healthy control: limiter-disabled spatial neighbours can differ by up to 7 codes. A blanket maximum-neighbour-difference ≤1 test is invalid. The ≤1 result above concerns precisely the same gate-changing pixels across a four-second temporal pair.

The actual Chromium launch failed before page creation because its wrapper targets a missing binary. Managed Chromium/Firefox/WebKit binaries are absent. No browser screenshot, measured card/canvas geometry, glass-capability result, human judgment or refresh clip exists. Existing source/registry suggests the 325×530 canvas scales into 323×528 CSS content; this task did not remeasure that browser geometry.

## Source binding and preservation

The shared owner SHA-256 is `e4f70bd5935b31ffd56deff017e854b0afcd192f8937090b8140773af61fce0f`. `numerical/results.json` binds the product source and Node version. The declared diagnostic exclusion in `tests/regression-population.json` prevents measurement output from masquerading as a passing regression suite. The retained original focused runner-contract receipt records **PASS**, 46 tests, with the script and manifest unchanged. It is not a final full-tree regression result or the full product regression population.

The draft's proposed registry invariants/statuses remain unadopted. A diagnostic cross-reference was added to existing ISM-SKY-033 without status promotion. The original diagnosis commit changed no generated entry or product behaviour. The later opt-in comparison build changes authored display/consumer code and rebuilt entries; copied core, vendor and V1 stay unchanged, and default raster identity is tested. Historical R0034-A1 acceptance concerns a different daylight lattice mismatch and is preserved.

## Completed diagnostic comparisons

[COMPARISON-RESULTS.md](COMPARISON-RESULTS.md) records TC1–TC4 for main and all seven isolated candidate settings, width sensitivity, unaffected byte controls, full-frame change statistics and ten four-panel PNG comparisons. Every tested setting fails the proposed finite spatial bound; no product repair is selected. Browser and owner acceptance remain pending. This section adds results without changing the historical diagnosis above.

[COLOUR-CONSEQUENCES.md](COLOUR-CONSEQUENCES.md) explains the direction, location and size of each arm’s colour changes. C at the nominal comparison width is the first suggested owner review because it changes fewer pixels; its spatial failure remains explicit, and no treatment is adopted.

[BROWSER-RECIPE.md](BROWSER-RECIPE.md) supplies the exact owner-machine fixture matrix, capture commands, clock controls, geometry checks, lower-panel method and 60-second publication criteria. It is prepared but NOT RUN. [SPECTRAL-FALLBACK.md](SPECTRAL-FALLBACK.md) separately quantifies the later whole-field colour step; no scientific-core repair is included.
