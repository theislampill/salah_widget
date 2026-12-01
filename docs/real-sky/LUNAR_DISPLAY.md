# R0022 lunar atmosphere display

The selected contract is `R0022-L1-H1-K003-H020-v1`. The owner accepted
H1 and the canonical Orlando clear-night full card. The selection is a
calendar display adaptation, not a calibration of lunar-sky photometry.
H2, which registered a compact contribution to the calendar Moon, was rejected.

## Physical and display ownership

`real-sky/native-preview.mjs` owns the lunar-only mapping and the native
atmospheric decomposition. `real-sky/native-host.mjs` supplies that decomposition
at full worker admission on the same grid as its original background. The
existing first-paint and preview callers consume the shared preview function;
`native-first-paint.mjs` needs no separate treatment or startup-branch import.
`tools/build_native.py` generates the root entries and native bundle.

Below solar altitude −20°, the accepted physical model has an exactly zero
solar source. Refined admission samples only the lunar component at the same
worker grid nodes, retaining the worker's full raw sky and exposure. It omits
the additional zero solar/aerosol planes and inactive twilight metadata; it
does not remove any original worker field. At −20° and above, the complete
decomposition remains in use. Preview retains its complete field set.

The input lunar field uses the existing reference-pixel flux convention:
physical sky luminance times the camera pixel solid angle, divided by the
V-band zero-illuminance reference. Fast preview preserves flux per 325×530
reference pixel, including its existing area normalization. This change does
not modify the scientific sky model, physical camera, exposure, catalogue,
diffuse data, or lunar surface.

For the raw lunar RGB vector `L` and original effective exposure `E`, define
`Y = 0.2126 Lr + 0.7152 Lg + 0.0722 Lb`, `z = E Y`, `K = 0.003`, and `H = 0.020`.

```
t(z) = z                                      when z <= K
t(z) = K + H * (z - K) / (H + z - K)           otherwise
Ldisplay = L * t(z) / z                        (zero remains zero)
```

One common RGB scale preserves chromaticity and angular ordering. The shoulder
is identity below the knee, positive above it, and smoothly approaches `K+H`.
Finite floating-point values can tie at the asymptote. It neither relocates the
physical lunar field nor changes the approved enlarged calendar-Moon slot.

The policy changes only the existing night leg of atmospheric presentation.
It has full weight at solar altitude ≤−18°, smoothly fades with the existing
cubic blend over −18° to −12°, and is absent at ≥−12°. The solar/daytime
presentation leg retains its original inputs and mapping. Cloud transmission
still occurs once in the native foreground composition.

`lunarBackgroundLinear` retains the raw physical lunar component.
`physicalSkyBackgroundLinear` retains the raw atmospheric background whenever
presentation changes it. `lunarNightDisplayLinear` holds the original H1
night-shoulder lunar component before compact-aureole attenuation. The final
joined presentation is carried by `linear`, `skyBackgroundLinear`, and
`backgroundLinear`. These arrays describe separate stages of the display
calculation and have no measured local photometry authority.

Deep-night mapping and output assembly share one pass with the same ordered
arithmetic. The operation runs at existing preview construction or worker
admission, not on each foreground paint. Its temporary arrays have fixed native
dimensions; it adds no provider, controller, render chain, canvas or readback.

Refined admission retains at most four camera/grid geometry entries. They hold
directions, their finite three-component vectors, solid angles and interpolation
coordinates, never physical samples,
UTC, atmosphere or exposure. Each call validates the current physical model and
uses its exported lunar luminance and cloud-transmission functions. The display
partition repeats the model’s KS1991 angular branch formulas, coefficients,
minimum angle and blend to calculate the compact share of that existing lunar
field. The physical model still owns the full luminance and attenuation.
The host encoder uses a fixed 26,624-byte search table to locate the original
binary64 encoding thresholds; it does not approximate or change their output
codes. Within one encoding call, a preceding RGB code is reused only while
the current value remains in that exact oracle interval. The composed prefix
and untouched raw tail write into one private final RGBA buffer; validation
and the final publication fence precede visible output. This removes bounded
temporary encoding copies without caching pixels or physical light.
The geometry and encoder caches are included in the scoped resource observation.
The host also retains the last published solar-obstruction URL. It reuses that
URL only when captured cloud alpha and row support match exactly, and clears it
with the previous presentation. This avoids identical PNG encoding; changed
alpha still reaches the original mask producer before publication.

## Compact-aureole display adjustment (candidate, issue 34)

**Status: candidate. It awaits the owner's final visual acceptance and is not
approved for merge.** It also remains subject to the existing review and
qualification requirements.

Owner decision, 2026-11-30 (verbatim excerpt): "For the Moon comparison, take C
forward. I do not want B or a B+C combination. I want the large, textured Moon
to remain visually part of the scene, in its existing corner position and at its
existing apparent size. No box, inset panel, border or 'Moon phase' label. ...
The direction I want is A's presentation with C's treatment of the compact glow.
... Preserve the broad moonlight and the rest of the sky; keep the explanation of
the display adjustment in the technical documentation or diagnostics."

**What it amends.** This amends the October H1 arrangement in one respect only:
the compact lunar aureole is attenuated when it is detached from the displayed
Moon. The enlarged V5 calendar Moon keeps its slot, size, upright face, texture,
Earthshine and opacity, and the card layout is unchanged. H1's broad moonlight,
its soft shoulder, the original exposure meter, cloud light, the slot-registered
halo, corona and paraselenae, stars and every non-lunar term are unchanged. H2
(adding compact light at the calendar Moon) remains rejected; nothing is moved.

**Why.** The sky is lit from the Moon's physical direction, which is usually
elsewhere on the card than the corner disc. Its compact forward-scattering
aureole then reads as a separate bright patch in open sky (for example above the
Fajr label on a clear morning) with no Moon in it.

**The law** (`R0022-compact-aureole-v1`, `nativeMoonAureoleFactor` in
`real-sky/native-preview.mjs`). Let `d` be the distance in logical card pixels
between the physical Moon's projected centre and the presented target, the
slew-limited point that follows the painted disc centre:

```
u      = clamp((d - 8) / (40 - 8), 0, 1)
factor = 1 - u*u*(3 - 2u)
displayed compact share = factor * compact share
```

The factor keeps the full aureole within 8 px of the target (the full-weight
band, well inside the disc's roughly 52 px radius) and suppresses it at 40 px
and beyond. Between them it is C1-continuous in distance, with slope at most
1.5/32 per px. A centre behind the camera counts as detached. The factor is
memoryless: each frame evaluates this law at its own target and UTC. No earlier
publication, committed factor or predecessor enters it, so a frame never
depends on the order in which earlier frames were shown.

**The presented target.** The head stages one rounded centre and uses it for
both the lunar patch and the sky. During native operation, `renderMoon()`
publishes the centre written to the SVG and its accepted UTC; captures read
that record and never recompute an hour angle or a rounded slot. Within a
scene the target advances towards a newly written centre at up to 0.025
logical px per accepted second, starting from the point reached at that
instant, including when an earlier move is still settling. It snaps to the
painted centre, with no slew, on cold start, scene reset, anchored seek,
site or zone change, and whenever no valid previous target exists, including
a write more than two accepted minutes after its predecessor (a wall-clock
jump or resume). The painted-slot receipt belongs to the current scene
identity, which includes the clock anchors. Ordinary rendering renews it from
the SVG transform actually present whenever it is absent or belongs to another
scene, in the timetable and no-timetable branches, so a same-minute seek has a
valid slot after one ordinary render. The Moon's slot law, size, material and
paint cadence are unchanged.

**Measured bounds.** Target motion changes the factor by at most
1.5/32 × 0.025 = 0.00117 per accepted second. The painted centre moves in
0.1 px rounded steps, which the target absorbs in 4 accepted seconds; the 3 px
hour-angle wrap takes 120. A cold render and a playback arriving at the same
instant differ only by this lag: |factor − cold factor| ≤ 1.5/32 × lag. At a
geometry write with physical inputs held, the factor and every resulting code
are identical across the write. Between successive preview publications 21
accepted seconds apart the factor also follows the physical Moon. On the
Orlando default-camera tracks (2026-09-02 from 10:00 UTC, 130 publications;
2026-04-24 from 00:28 UTC, 240 publications) the largest lag was 0.1 px, the
largest difference from the cold factor 0.0007 (inside 1.5/32 × lag), the
largest factor change per publication 0.024, and the encoded preview sky
differed from the `f090bf95` cold render by at most one code. There is no claim that a replacement changes
at most one output code: a fast physical approach can move several codes
between publications, as it did before this adjustment. The bound above is
on the target's contribution, not on scene change.

**Publication.** A job captured without a painted slot computed the
unattenuated aureole. It publishes only if no slot exists at publication;
otherwise it is discarded and a fresh job is requested at once. Every
publication the refined host rejects is retracted from the lifecycle's
displayed record, so the next poll requests again, also at frozen UTC
(immediately for a slotless job, after the ordinary submit throttle for a
failed composition).

**The compact share** is `max(0, (N - F) * (1 - b))`, where `N = 6.2e7/rho^2`,
`F = 10^(6.15 - rho/40)` and `b` is the existing 8–12° smoothstep. The angle
is floored at the lunar angular radius. Where `N > F`, fully withdrawing that
share leaves the Rayleigh-like term plus the continued far branch. From the
crossover near 8.45° outward, the original blend remains wherever `N <= F`.
The compact term is zero once the blend reaches 1.

**Where it is applied.** The removal happens in linear radiance, after the
solid-angle normalisation and before colour adaptation, the H1 shoulder and the
tone map. In the night branch the H1 shoulder is re-evaluated on the lunar field
without the removed share. A subtraction after the tone map, or at the full
glow's shoulder slope, leaves a dark hole; offline tests reject both.

**Physically true versus display adjustment.** The physical model, its raw
fields (`lunarBackgroundLinear`, `physicalSkyBackgroundLinear`) and the exposure
meter are unchanged; only the displayed compact share is weighted. The displayed
sky is therefore a calendar display adjustment, not photometry: at the physical
direction the real sky has a brighter aureole than is shown. `qaState().moonTruth.compactAureole`
discloses this using the displayed sky owner (refined, preview or first paint),
with that frame’s factor, separation, target lag (px) and age, and UTC. Pending mask decode and
failed composition can retain the prior pixels and their prior observation.
An unattenuated displayed frame reports factor 1. When no frame is displayed
the factor and frame UTC are null, including when the diagnostic flag is set.

**Diagnostic.** `&debugMoonAureole=1` in the fragment withholds the slot
everywhere and shows the unattenuated H1 sky, byte-identical to the prior
presentation, so the two can be captured from one build. It is listed in
`qaState().cache.overrides` and must never appear in an embed, preset or README
snippet.

**Coherence of the whole scene.** The fixed daylight, new-Moon, below-horizon and
out-of-frame fixtures in `tests/r0022-compact-aureole.test.cjs` match the prior sky.
Identity holds when the factor is 1, the physical lunar term is ineligible, or
the compact term has no sampled support in the frame. Daylight and illuminated
thin-crescent scenes can have in-frame compact radiance. Removing it before
the nonlinear display calculation can change their output codes. Clear and
thin-cloud scenes with the physical Moon within the full-weight band keep the
full aureole. Stars in the attenuated patch retain their existing contribution.

## Preserved eligibility and material contracts

The native calendar-derived illumination, beam, glow, cloud-light and registered
optics retain their shared eligibility gate. Independently computed physical
astronomical moonlight does not acquire a zero gate from decorative SIM phase or
day flags. V5 terrain/material, Earthshine, device-resolution ownership, opaque
calendar composition, outside-Moon stars, source-age and target/generation
fences are unchanged. The accepted midwater/fog corona gate is retained.

## Acceptance scope

The owner accepted canonical clear-scene left/open/lower ROI means
58.6 / 51.9 / 50.0 against the predeclared maxima 85 / 80 / 80, with the complete
prayer card present. These limits apply to that declared scene; they are not
targets for every time, weather condition or source channel. Broad positive
moonlight, weather, dawn/day, currentness, recovery and material preservation
require their own native observations and original pixels.

The six R0022 final dispositions, remaining ordinary full-scene owner acceptance,
production merge, public readback and closure are still pending in this candidate.
The scoped synchronous cost checks have independent acceptance for Chromium DPR 1
and Firefox DPR 2. The fixed allowance is the larger of 0.25 ms or 10% of each
baseline median/p95, after five-second warmups and four paired ABBA rounds.
Refined admission measures 13.8/15.8 ms against 15.84/18.70 ms limits on Chromium,
and 22.36/26.88 ms against 38.17/42.416 ms limits on Firefox. All other measured
scopes pass; Firefox full-preview p95 has only about 0.106 ms margin. Every call,
slow tail and prior failed acquisition remains retained. These are bounded CPU
results, not GPU, battery, ordinary motion or recording qualification.
PR #43 remains a separate draft with retained timing
and actual-extension-parent limitations. R0022 images do not qualify those
startup obligations. The qualified `r0022-l1-full-composition/v1` handoff will
carry only its exact accepted source and scene scope.

Owner-decision evidence: [immutable display packet](https://github.com/theislampill/salah_widget/tree/c44a4d2df44ee9eef59faba9d524f742163e1270/evidence/R0022/owner-display-20261015).

### Bounded Moon projection reuse

The owner-approved R0022 boundary includes `moon/src/moon-detail.mjs` for one
material-projection cache. The adopted prefix-table identities and complete
device projection/presentation-up inputs own its key. New atmospheric frames
still sample current gas, catalogue/diffuse light and exposure/opacity inside
the actual composition path; clouds and the final currentness fence remain
live. H1 and the material/terrain/Earthshine calculations are unchanged.

The one retained projection uses 33 bytes per device pixel, including its
coverage mask shared with the frame join; the additional retained sample array
uses 32 bytes per pixel. Adoption, clear and disposal invalidate it. Invalid
adoption fails closed instead of retaining mixed prefix tables. Canonical Moon
bundles include this source; their byte identities change without a new terrain
solver or numerical model. Exact source and scoped native cost controls pass;
affected native preservation and whole-scene acceptance remain required before
delivery.
