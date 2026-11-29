# R0040 physical interpretation and Canvas findings

This record advances the physical-width and liquid-volume questions in
[issue 145](https://github.com/theislampill/salah_widget/issues/145). No renderer
is selected. The approved gain, exposure, cap, weather authority, recurrence
threshold and human/physical gates remain unchanged. Raw captures and private
model artifacts remain in private custody; this is a sanitized receiving record.

## What the physical baseline establishes

The retained private physical-streak model is SHA-256
`6165f2caa462df0e31decc4a60d79a3577b3269bc8f8211af2d98f46d127befc`.
With `D` and `z` in metres, `v` in metres per second, `T` in seconds
and `f` in pixels, its projected width is `w=fD/z`, and its selected
baseline alpha is `A0=fD²/(z v T)`. The Canvas arm uses physical width `w` and capped alpha
`min(G A0,.92)`; the layered arm applies an additional fractional-width coverage
factor. Those are realized conventions, not an independent radiometric calibration.

Garg and Nayar distinguish resolved and subpixel drops. Their subpixel expression
already includes the drop's fractional coverage of a pixel; it is not a general
material-opacity coefficient to which the same coverage can be applied again.
See [ICCV 2005, equations 3–4 and appendix 6.1](https://www1.cs.columbia.edu/CAVE/publications/pdfs/Garg_ICCV05.pdf)
and [IJCV 2007, equation 22 and footnote 22](https://cave.cs.columbia.edu/Statics/publications/pdfs/Garg_IJCV07.pdf).

The independently reproduced analytical discriminator holds a square footprint,
depth, brightness and transverse motion fixed. Integrating its pixel coverage
over exposure preserves total support `w²`; the uncapped G=1 analytical rectangle
gives `A0 × w × L = w³` when `L=f v T/z`. The extra factor varies with width. This is an
isolated normalized coverage calculation, not whole-scene radiometry, actual
45-degree windy-scene motion, a perceptual threshold or a new depiction rule.
The circular-footprint prefactor cannot remove a width-dependent discrepancy.
The earlier 56 numerical controls and independent quadrature remain scoped to
that analytical result. Independent report SHA-256:
`732dd0afd750d08392061a5ae36d88c33f9bac226059e5ca07ea31bdfd235067`.

**C1 interpretation:** the current G=1 arm is an ablation of the selected
convention. It is not yet an independently calibrated physical-visibility oracle.
Literal gain/cap checks remain valid checks of the declared multiplication.
They do not derive the supplied baseline alpha from a complete exposure model.
No inverse-width alpha, width floor, density normalization or new gain is adopted.

## Actual native primitive obtained

A separately identified software-browser experiment executed all 384 registered
cells: widths .25/.5/1/2 pixels, gains 1/100, horizontal/vertical/45-degree
orientations and 16 fractional phases. Each compares a 32-pixel physical-width
butt stroke with a same-alpha one-pixel control. The model operands remain
focal length 265 pixels, depth .53 metres, exposure 1/60 second and cap .92.
There are 770 native PNG/alpha arms, including the transparent control.

| Observation | Retained result |
| --- | --- |
| G=1, width .25 | All 48 physical-width arms empty; 45 controls empty |
| G=1, width .5 | 45 of 48 physical-width arms empty |
| Width 1 | All 96 paired alpha arrays byte-identical |
| G=100, width .25 | Current/control ratios .230805–.244681 across the registered orientations/phases |
| G=100, width .5 | Ratios .492019–.499767 |
| G=100, width 2, axis-aligned | Ratios 1.995745–2.004274 |
| G=100, width 2, diagonal | Ratios 2.785553–2.920820; one-pixel denominator is only .707854–.708786 of its continuous reference |

Zero denominators remain undefined; no favorable phases replace zeros. The
diagonal two-pixel numerator is approximately .98625–1.03434 of its continuous
reference. The dominant ratio inflation is therefore in the one-pixel control,
not an unequal Euclidean segment length or clipping. These observations qualify
neither the layered WebGL path nor a complete rain renderer.

The actual venue was HeadlessChrome 158.0.8127.88, revision
`0cefb18236a23db1ebb6b2bc040fbbaf8cbe759e`, Playwright 1.62.1, Node 24.14.0,
DPR 1, software rendering. Driver exit was zero, with no cleanup intervention
and no remaining observed owned processes. All 100 original instrument controls
passed. The initialized non-loopback counter is not a process-wide network
monitor; the supported network observations are the installed page route and
document/request evidence. No physical display or hardware equivalence is claimed.

| Evidence identity | SHA-256 |
| --- | --- |
| Frozen primitive instrument | `f7992ae5af16b1823853ca00cb2db6db6c28153eaf5e5d351c13bf04d4e4ddb9` |
| Browser executable | `ff725c1ed878243206416340acd981e9f60bb8265557f927967c782cfa480db4` |
| Native receipt | `0eab6b10bce0e3ab542c1910e6999b465ab5a3e69c5e71ce450518d2b3cbc703` |
| Raw alpha archive, 12,615,680 bytes | `130d72cb7be2a3262f00f8fbad0b915a7f234d8d06760bb3b0db89b039593450` |
| Complete 790-file experiment seal | `48965aea8d208e21188030041d1f9461cd8a8299aa9ff648e0752eea45767216` |
| Independent result review | `2dfc9b1f4b68bfc8bc72eb6b329e6cf752797e4396e19458229a8a3d951ed8e4` |

Two scoped non-author receiving checks, using Pillow and the later strict Node
receiver, each compared all 770 PNGs' decoded alpha with their indexed raw-alpha
slices and found exact matches. Both checks read the same acquired population;
they add no independent native population or product/physical-display evidence. The original failed zero-cell acquisition and
superseded process-supervisor race remain preserved separately.

## Source-supported cause hypothesis, not executed-path proof

The actual browser revision's [Chromium DEPS](https://chromium.googlesource.com/chromium/src/+/0cefb18236a23db1ebb6b2bc040fbbaf8cbe759e/DEPS)
pins Skia `3279352fdf1fbbd01a6dd024a52d3f178a6d5f07`. The exact sources
[SkDraw.cpp](https://skia.googlesource.com/skia/+/3279352fdf1fbbd01a6dd024a52d3f178a6d5f07/src/core/SkDraw.cpp),
[SkPaint.h](https://skia.googlesource.com/skia/+/3279352fdf1fbbd01a6dd024a52d3f178a6d5f07/include/core/SkPaint.h)
and [SkScan_Antihair.cpp](https://skia.googlesource.com/skia/+/3279352fdf1fbbd01a6dd024a52d3f178a6d5f07/src/core/SkScan_Antihair.cpp)
were retrieved directly by the analysis author from upstream at this pinned revision.

In the CPU drawing implementation, an eligible antialiased stroke with identity
transform and width at most one can take a hairline path. Subpixel coverage
scales an already rounded alpha byte with integer truncation. The hairline
blitters accumulate coverage along the segment's major axis. Those are source
facts; the primitive receipt does not record an executed C++ stack or prove that
this branch handled each Canvas operation.

The conditional alpha predictions agree with the existing measured bounds:

| Width | Gain | Rounded paint alpha | Conditional scaled alpha | Range of per-cell maximum alpha (48 cells) | Nonempty cells |
| ---: | ---: | ---: | ---: | ---: | ---: |
| .25 | 1 | 1 | 0 | 0 | 0 |
| .25 | 100 | 95 | 23 | 11–23 | 48 |
| .5 | 1 | 2 | 1 | 0–1 | 3 |
| .5 | 100 | 191 | 95 | 47–95 | 48 |

For a 45-degree segment, major-axis length divided by Euclidean length is
`1/sqrt(2) = .7071067812`. The observed one-pixel diagonal control is
.7078537937–.7087862319 of its continuous reference. Every signed difference
(.0007470125–.0016794507) is retained; no fitted tolerance declares agreement.
The horizontal/vertical controls instead range .9974424552–1.0017050298 around
the major-axis prediction of one. This is a more specific causal hypothesis
than a generic claim of raster rounding. It is not a pixel-exact Skia simulation.

Offline analysis source SHA-256
`1272517f2b952ade8bd6758d8471187d89710744db79596016f5d6387bd62157`;
output `32ba790432a51251d8d2488b2ce1029773fffe2d48fc547be0d83e639565cae6`.
The analysis used the existing native receipt; it launched no browser, changed
no pixels and added no measured population. A targeted intervention around the
one-pixel path threshold, or an actual backend trace, could discriminate this
hypothesis. Such a new experiment requires its own frozen design and review;
the successful original primitive should not be repeated for familiarization.

## Liquid-volume accounting remains distinct

Number-flux accounting does not establish liquid-volume calibration. For the
selected stratiform drop-size distribution and terminal-speed fit, integrating
the unchanged laws from D=.5 mm upward gives the following previously
independently reproduced liquid-volume moment:

| Admitted rate, mm/h | Modeled liquid flux, mm/h | Excess |
| ---: | ---: | ---: |
| 1.2 | 1.3479447609 | 12.328730% |
| 2 | 2.2889836874 | 14.449184% |
| 5 | 5.7923750162 | 15.847500% |
| 12 | 13.7710408691 | 14.758674% |

This is the continuous law's volume moment, not measured finite-particle water
throughput or a universal bound over other rates. The independently refined
quadrature agrees with the closed form to approximately 2.6e-13 mm/h at these
points. The known small-drop drizzle hypothesis accounts for only about
.156 mm/h of its 1.2 mm/h parameter and remains uncalibrated. No weather input
error, new tolerance or population rescale is inferred.

## Contractual disposition

Physical moderate/heavy D1 peaks remain .13682/.19548 against the unchanged
limit .1. Layered peaks remain .52410/.67276/.89414/.98012; its column-entry
criterion is still unobtained. Prior source/transport interventions do not
qualify those rows. Native alpha zeros must not be relabeled physically justified
invisibility while the optical baseline and quantization are unresolved.

The present evidence supports correcting C1 interpretation and designing a
separately reviewed exposure-integral reference. It does not support another
unchanged recurrence run, a tuned seed, new gain/width/alpha, a selected renderer
or a perceptual conclusion. Any new physical model must bind projected velocity,
footprint, finite exposure, changing depth, scene light, quantization and cap
semantics before a new native trial is justified. A corrected model might worsen
the registered occupancy statistic; the criterion is not redefined.

Phase 1 correction qualification, the missing natural expiry pairs, a qualifying
lossless display-rate pack, real low-end/GPU measurements, human H1/H2 and the
reserved owner decisions remain separate. G-10 allows a truthful no-adoption
decision; this report neither makes that decision nor closes the work order.
