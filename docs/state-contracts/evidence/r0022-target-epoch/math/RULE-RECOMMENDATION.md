# Target registration rule: bounded numerical decision

## Recommendation

Retain the existing 0.025 logical-pixel-per-accepted-second registration slew
inside a structurally continuous target epoch. Remove the independent
`gap > 120000 ms` snap. Begin a new registration only when the owner establishes
a new valid target epoch, with no predecessor admitted across that boundary.
The structural epoch implementation is outside this numerical experiment.

The ordinary tenth-pixel rounding witness by itself is small: removing the
slew adds at most one encoded RGB code in the tested held V5 and exterior
samples. The existing 3-pixel hour-angle-wrap witness is different: removing
the slew adds a 0.1402130126947827 factor jump and a 7-code change in both
the actual initial-V5 join and the encoded production sky at the *same physical
UTC*. Retaining the slew makes that factor, held-V5 and sky change exactly zero
at the geometry write. The elapsed-time snap reproduces the same added 7-code
boundary at a 120001 ms gap. These observations support retaining the speed
law and replacing its reset condition with structural currentness.

This is a bounded engineering choice, not a proof that 0.025 is an optimal
speed or that every software transition is visually invisible. No subjective
browser observation or owner visual approval was performed.

## Source identity and method

The experiment runs against exact base
`8fb2ed0ed200161a5aedc33a7aa66d145c660c3f`. It leaves all source files unchanged.
Each policy gets an isolated native VM realm. The `noSlew` alternative overrides
only `moonRegistrationPoint` to return the painted rounded centre; the
`slewNoGapSnap` alternative overrides only `moonTargetContinues` to accept every
nonnegative elapsed gap inside the existing identity. These are explicitly
experimental substitutions, not evidence that the final epoch repair passes.

All skies run `renderNativeBackgroundPreview`, the generated real bootstrap
star catalogue, `joinNativeStarPreview`, and the production encoder. Moon
patches run `composeNativeHeadMoon` with decoded production compact initial-V5
receiver assets and `joinLunarPixel`. The initial V5 quality is a valid
production tier; it is not the full terrain-refinement worker output.

The controls use exact main
`004339e4741a4478c49dc963489f4ad50f3cf20d` and exact accepted
`f090bf9531487d3fe3fc31a8e3caee0dc9f9f9e1` numerical modules extracted by the
retained `reassessment-8fb2/prepare-review.py` procedure. The f090 comparison
evaluates that implementation at the freshly computed rounded native centre,
which is what its original native capture used. It matches the incoming V5
geometry and surface; it is not a complete original-browser replay.

The native painter runs at `UTC - gap`. At the witness UTC it captures once,
runs the real `renderMoon` geometry writer, and captures again without advancing
physical time. The fixed-UTC pair therefore isolates the geometry-write
boundary. DPR is 2; camera/card geometry is 325 by 530 logical pixels. Weather
is admitted synthetic clear, 68 F, visibility 20000 m; height and light pollution
are zero. The native PBR DOM export is disabled, but the actual production V5
surface is decoded and composed independently.

Two metrics are retained. `nativeGeometry` lets the patch follow both rounded
native centres. `heldIncomingV5` uses identical incoming geometry and surface on
both sides, which isolates the target factor/display boundary. Neither replaces
the other. Lunar maximum scans every output sample with alpha 255 on both sides,
including partial material-coverage limb samples. A separate normalized-radius
0.9 interior is recorded. Exterior scans use a conservative 55 logical-pixel
radius about both centres, not a complete census immediately outside the disc.

## Completed results

| Witness | Rule | Factor change at fixed UTC | Held V5 max | All sky max | Exterior max |
|---|---|---:|---:|---:|---:|
| Hour-angle wrap, 1 ms since prior write | Base 8fb2 | 0 | 0 | 0 | 0 |
| Hour-angle wrap, 1 ms | No slew | -0.1402130126947827 | 7 | 7 | 1 |
| Hour-angle wrap, 1 ms | Slew, no gap snap | 0 | 0 | 0 | 0 |
| Hour-angle wrap, 120001 ms | Base 8fb2 | -0.1402130126947827 | 7 | 7 | 1 |
| Hour-angle wrap, 120001 ms | No slew | -0.1402130126947827 | 7 | 7 | 1 |
| Hour-angle wrap, 120001 ms | Slew, no gap snap | 0 | 0 | 0 | 0 |
| Tenth-pixel rounding, 1 ms | Base 8fb2 | 0 | 0 | 0 | 0 |
| Tenth-pixel rounding, 1 ms | No slew | +0.004319057853851338 | 1 | 1 | 1 |
| Tenth-pixel rounding, 1 ms | Slew, no gap snap | 0 | 0 | 0 | 0 |

Main's held incoming V5 result is zero in every row. All maxima are absolute
per-pixel RGB-channel code changes, not image means.

The wrap witness is 2026-11-28T15:43:10.805Z, latitude 80, longitude 0,
camera azimuth 341.1053759472153 degrees, altitude -17.845838052307514 degrees,
FOV 70 degrees, roll 0. Painted centre changes (269.5, 57.7) to (266.5, 57.7).
At fixed physical UTC the direct target factor changes from
0.5701050633856678 to 0.4298920506908851. The 7-code V5 witness is CSS
(297.75, 52.25), [77,77,78] to [71,71,71], inside the 0.9-radius region.
13995 of 34142 covered V5 pixels change; 12620 of 29649 interior pixels change.

The rounding witness is 2026-11-29T11:20:02.061Z, Orlando 28.54/-81.38,
default 180/45/90/0 camera. Painted centre changes (268.3,55.3) to (268.3,55.4).
The direct target factor change is 0.004319057853851338. This is a small
quantized boundary, but not exact continuity.

## Limits of the f090 preservation claim

At the wrap, retained slew initially differs from fresh f090 by 7 V5 codes and
one exterior code. No-slew agrees exactly with f090 immediately after the write.
The retained 3-pixel displacement takes 120 accepted seconds to close if the
destination remains fixed. A claim that playback always stays within one code
of f090 is therefore false. The limited ordinary September/April evidence may
still support a one-code result for its particular sampled frames.

The broad native-motion step is also real. Letting V5 follow the 3-pixel wrap
gives a covered maximum of 152 codes in both candidate and main, even when the
factor remains continuous. Retaining registration slew does not repair that
native patch-motion boundary. At the tenth-pixel rounding write the native
covered maximum is 68 candidate versus 67 main. These are separate from the
held-V5 target/display measurements and must not be hidden by reporting only
the smaller metric.

For the unchanged smoothstep law, the Lipschitz bound is 1.5/32 per logical
pixel. The retained speed therefore bounds *the registration contribution*,
holding the physical projected source fixed, by 0.001171875 factor units per
accepted second. It does not bound full physical motion or encoded pixels.

For actual cold versus playback at the same physical UTC, the valid bound is

`abs(f_play - f_fresh) <= (1.5/32) * distance(registration_play, fresh_centre)`

and, by the triangle inequality,

`<= (1.5/32) * (slew_lag + distance(painted_centre, fresh_centre))`.

Using slew lag alone is invalid because the native writer is minute-latched.
The retained 272-frame September and 240-frame April sequences have maximum
actual-fresh factor gaps 0.0019553788025430396 and 0.002741175368811244, both at
zero slew lag. Removing the slew does not eliminate those discrepancies.
Their exact witness UTCs are September 2 10:44:48 and April 24 01:03:42.

A coarse factor bound can be stated without extrapolating these pixel results.
All valid native rounded centres lie in x=[266.5,269.5], y=[55,58], and linear
in-epoch interpolation stays in that convex rectangle. The same-UTC fresh
factor difference is therefore at most `(1.5/32)*sqrt(18)`, approximately
0.1988737822. This is a deliberately loose mathematical factor bound, not an
RGB bound or a claim of perceptual equivalence.

## Reproduction and raw evidence

From the repository root, prepare the exact historical comparison trees using
only the existing local Git objects, then choose a new output path:

```sh
python docs/state-contracts/evidence/r0022-target-epoch/math/prepare-controls.py
LOG_FILE=/tmp/r0022-geometry-rules-rerun.jsonl node docs/state-contracts/evidence/r0022-target-epoch/math/geometry-rules.mjs
```

The log uses synchronous append and refuses an existing output filename.
A successful run has exactly nine `geometry-rule`
records and prints three case summaries. The retained complete result is
`geometry-rules.jsonl`; the exact VM override is recorded per row.

Production source references at 8fb2: `src/native/index.html` 2291-2300
(elapsed-gap reset and speed law), 2356-2374 (native snapshot and rounded slot),
2375-2386 (actual writer); `real-sky/native-preview.mjs` 27-42 (factor law and
registration read), 433-449 (preview producer); `moon/src/moon-first-paint.mjs`
32-60 and `moon/src/moon-detail.mjs` 31-41 (actual V5 composition).

This packet does not observe browser CSS easing, canvas resampling, decoded
mask publication ordering, page visibility, cloud/precipitation motion or
full terrain refinement. It decides the bounded numerical target policy;
the structural epoch and publication repair require their own tests.
