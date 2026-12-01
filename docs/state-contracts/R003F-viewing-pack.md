# R003F — Private viewing pack specification

**PROPOSED / NOT YET OBSERVED. Refs #140.** This specifies the evidence for
F-OWN-1, F-OWN-2 and F-REV. No pack, native viewing, panel result or owner choice
is claimed by this document. The [contract](R003F.md) and the issue body's P1
definitions govern the measurements; a sheet cannot replace their raw captures.

## 1. Custody and presentation

Generate the pack locally from the registered campaign's hash-bound captures.
Keep all full cards, crops, clips, sheets, local manifests and private reviewer
notes private. Do not commit, attach to a PR, post to an issue or publish them
through Pages. The owner's original screenshot is neither a fixture nor a
source for this pack. Controlled reproductions use the public scene recipe.

The private manifest must bind each original capture, derived crop, clip and
sheet by SHA-256 and byte length. Each record includes:

- Exact Git commit/tree, generated-runtime manifest and actual served-entry
  digest; candidate transform ID, gain constants, tone flag and worker digest.
- Campaign/cell/attempt ID, all mapped acceptance rows, paired B0/reference IDs,
  fixture identity, phase, sense, altitude, profile, geometry and surface tier.
- Engine and version, Playwright version, OS/display scale, DPR, viewport/card
  size, headed/headless and GPU/raster mode, colour-space metadata if available.
- Capture UTC and monotonic time; geometry-minute identity for sequences;
  freshness/readiness observations, initial-only timeouts and capture gaps.
- P1 masks/aperture and their hashes, mask-admission result, fallback disclosure,
  network-log digest and zero-allowed-external-request verdict.
- Exact crop rectangle in CSS and device pixels, scale factor, resampling rule,
  source image/clip digests and sheet ordering. A missing input yields an explicit
  NOT_RUN/INCONCLUSIVE tile with reason; never reuse a nearby successful cell.

Show the full card at its native **325×530 CSS-pixel** geometry. Keep the original
DPR-1 or DPR-2 raster for scoring. Alongside it, provide unresampled crops at
one captured device pixel per display pixel and a **3× nearest-neighbour** copy
of that same crop, labelled with DPR and scaling. Do not smooth, sharpen, denoise,
auto-level, change gamma or re-encode a scored PNG through a lossy format.
Never compare downscaled DPR-2 pixels to an unscaled DPR-1 threshold. Record the
viewing display's scaling; this is not calibrated display photometry.

## 2. Exact crop inventory

Coordinates are relative to the observed `.c` border box. Rectangles use
half-open bounds `[left, right) × [top, bottom)` and are clipped to the card.
For the raster use `floor(left*DPR)`, `floor(top*DPR)`,
`ceil(right*DPR)`, `ceil(bottom*DPR)`. Store those actual integers. For dynamic
Moon crops, `cx`, `cy` and `R` come from the captured `.moccluder` geometry, not
from a hardcoded expected position.

| View | Exact rectangle or derivation | Purpose / required companion |
|---|---|---|
| Full card | `[0,325) × [0,530)` | Whole-scene composition, all prayer rows, footer and header; raw unannotated original retained |
| Moon and local sky | `[cx−1.35R,cx+1.35R) × [cy−1.35R,cy+1.35R)`, clipped | Phase, terrain, Earthshine, opaque limb and P1 annulus context; separate mask/aperture overlay |
| Moon/header context | `[150,325) × [0,175)` | Disc, strap and buckle in one view; use the dynamic Moon crop as well if any Moon support falls outside this rectangle |
| Header/straps | `[0,325) × [10,47)` | Both strap filters and cut-out geometry, including the 128px weather-strap fixture |
| Weather-strap detail | `[160,303) × [14,43)` | Fixture-width and maximum-width `.wt`; show measured DOM bounds on a separate annotation layer |
| Buckle rim | `[145,180) × [11,45)` | Includes the filed x=151–173/y=17–39 signature; raw pair, absolute difference and occurrence label |
| Outside-disc changes | Full card plus every connected changed-pixel component's bounding box, grown by 2 CSS px | All pixels outside 1.06R, count/max delta, limb distance and observed `elementsFromPoint` owner; no cropping away a changed component |
| Terrain/terminator | Dynamic Moon crop plus each measured scanline's crossing plot | Reference/candidate normalised independently; every row/crossing accounted; excluded rows carry reasons |
| Opacity control | Dynamic Moon crop at identical geometry, Moon shown and test-copy Moon hidden | Dark mask versus underlying star field; coverage ×0.9 mutant shown separately and labelled CONTROL |

Annotations must not alter the scored source. Pair every annotated view with an
unannotated one and bind both to the same original. A mask overlay is a diagnostic
image, not a native capture.

## 3. Viewing order

Use one shared loopback preview server. Run live reviewers **sequentially**;
each session locks its scene until its own records are complete. No parallel
reviewer may reset the clock, profile, weather, phase or variant during another
session. A failed or unobserved cell stays visible in its fixed position.

### Block A — Phase 1: baseline and causal controls first

This block can decisively stop the candidate campaign. It cannot by itself
authorise G-F1. For each engine (Chromium, Firefox, WebKit), show DPR 1 followed
by DPR 2, and initial followed by refined where the row requires both.

1. **B0 owner scene:** two same-session full cards, Moon/sky crops and state
   readout. Use the filed no-Moon-override Orlando recipe at
   `2026-11-15T09:42:00Z`; retain the measured f/altitude/light values beside the
   body's approximate f=0.314 waxing, altitude −81.9°, moonlight 0. Then show
   the separately labelled +20° positive control.
2. **Aperture and hidden-sky controls:** the same-altitude physical reference,
   G0 new-Moon capture, admitted lit/dark/sky masks, and the sky-only/hidden-Moon
   negative capture. Show the shifted-on-sky lit mask and its ±1 L* verdict.
   A hidden or absent native sky must not produce a valid legibility PASS.
   Include the deliberate invalid/nonpositive reference, overlapping-mask and
   insufficient-aperture cases as labelled diagnostic controls.
3. **F-OUT-2 strap mechanism:** partly cloudy and clear-full cases, in that order.
   Within each case show: (a) shipped style, (e) `.wt` at its measured 128px
   maximum, (b) `.e,.wt` filters removed in both B0 and the comparison copy,
   (b′) Moon group moved 60 CSS px from the header, (c) `simMoonH=-180` and
   `simMoonH=+180`,
   then (d) all **ten paired repeats per variant** with occurrence counts.
   Pair the full-card diff census with the strap/context crops. State whether
   one mechanism explains both cloudy presence and clear-full absence; an
   unexplained effect or unbounded proposed E-S stays INCONCLUSIVE/FAIL.
4. **F-OUT-3 buckle mechanism:** gibbous B1-equivalent, thin, full and owner cells,
   in that order. Show at least **20 B0/B0 pairs and 20 B0/candidate pairs per
   type**, first with normal GPU rasterisation and then with it disabled under
   a verified supported engine launch mode. Show the no-op `.h` style-toggle
   control and occurrence counts for the filed 51-pixel/max-16-code signature.
   Report the two-proportion test, denominators and p-value, or the separately
   evidenced explanation that places the mechanism outside the change. A
   non-significant result is not an independently invented equivalence claim;
   the filed `p > 0.05` rule and its limitations remain explicit.

The Phase-1 comparison/control copies are labelled as diagnostic witnesses, not
selected product candidates. If a browser cannot provide a required raster
mode or observation, keep that cell NOT_RUN with its limit; a Chromium-only
control does not silently stand in for Firefox or WebKit.

### Block B — Full eight-variant phase sheets

Every phase sheet uses this **fixed left-to-right display order**:

| 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|
| B0 | B1c | B4 | B6 | B0-T | B1c-T | B4-T | B6-T | Same-altitude reference | Physical at +20° |

`-T` means the filed tone cue is applied, not subtraction. Show the exact
candidate ID and transform digest. The physical +20° image is a labelled
contextual control with changed geometry/eligibility; it is not substituted for
the same-altitude reference used by P1. Give T variants their actual D1 and
colour verdicts, including protected-byte failures. Do not remove a failed T
column or replace it with a redesigned candidate.

Use phase order **0.01, 0.04, 0.08, 0.15, 0.314, 0.5, 0.75, 0.85, 0.99**; at
each phase show **waxing, then waning**. Within each sense show Chromium,
Firefox, WebKit; within each engine DPR 1, then DPR 2; within each DPR initial,
then refined. Each capture has 1× and 3× crops. The owner receives matching
full-card context sheets. For f≤0.02 show disc statistics and the reported D2
value with "not applied: no sunlit part"; do not invent a lit-mask pass.

Every panel also carries the same-session B0/B0 envelope, gain, ΔL*(lit−sky),
ΔL*(phys−candidate), D1/2/3, terrain CV, dark standard deviation and all
terminator crossings. Threshold-dependent judgments remain OWNER until F_L,
optional F_U and M_D are recorded. Pixel measurements and experiential verdicts
are separate fields.

### Block C — Owner scene, weather and twilight

Repeat all ten columns with the same native crop/scale rules:

- The real owner scene without Moon overrides, full cards at all three engines
  and both DPRs, separately initial/refined; include the no-light state readout.
- F-LEG-4 at f=0.314, f=0.85 waning and f=0.99: partly cloudy (code 2, 50%),
  overcast (3, 100%), fog (45), haze (code 0, visibility 5,000m, RH 90%), late
  twilight (`2026-11-15T11:05:00Z`) and deep night, in that order, 3E at DPR 1.
  Use the manifest's declared senses and the same cells for every candidate.
  Show the disc cloud mask and the captured cloud-RGBA equality result; an
  occluded disc is identified, never silently replaced with a clear cell.
- Controls for Sun ≥−3°, f≤0.02 and unavailable surface, plus an eligible
  reference: physical light and every lunar optic remain separately visible in
  the readout/crop evidence. Simulated Moon/real-sky ephemeris divergence is
  disclosed under the unchanged R0033 contract.

### Block D — Horizon strips and real-time clips

For each of f=0.08, 0.314, 0.5, 0.85, 0.99, show F-TR-1 strips in altitude order
**−30, −6, −4, −3, −2, −1.5, −1, −0.5, 0, 1, 2, 3, 4, 6, 10 degrees**.
Include the extra DB2 points **−2.05, −2.00 and −1.95 degrees**, with −1.5
already in the strip. Preserve the fixed eight-variant ordering and show
same-altitude references. Label measured L*, centre/radius, beam, sky L*,
convexity and eligibility at every point.

Then show the F-TR-2 clips for **f=0.314 and f=0.99**, **Chromium and one other
recorded engine**, **DPR 1**, once with OS reduced motion off and once on.
Use `timeScale=60` and an actual continuous scene path across −2° to +4°;
retain its source instant and phase/ephemeris relationship. Capture from just
before onset until after +4°, with a native full-card clip and a synchronized
Moon/header crop. Retain the **1 fps original frame sequence**, monotonic frame
timestamps and geometry-minute identifiers. No mocked Playwright clock is used
for these timings, and no missing frame is interpolated or edited out.

Show each candidate next to its same-phase B0 clip at the original rate, then
the measured minute sequence and largest rise. Display start/end altitude,
duration, every capture gap and the DB3 comparison. Finally show the step-blend
and skipped-geometry-minute controls. A too-short clip, missing geometry minute
or initial-only interval is marked with its actual evidential limit. Reviewers
record abruptness and co-onset independently of the numeric DB verdict.

### Block E — Regression and whole-scene judgment

The regression judge sees old/new whole cards, the Moon opacity controls,
header/buckle/footer crops and the contract's D/E/I/J scene witnesses, including
clear/cloudy night and twilight. Use real 15–60 second full-motion evidence
where the scene allows motion, with reduced-motion truthfulness beside it.
Numeric `qaState()` hashes are not motion evidence. Record prayer correctness,
325×530 geometry, lunar optics and sky/cloud identity separately from phase
legibility. Cite the full registered regression receipt; this block does not
convert a partial Linux suite or an old hosted run into a fresh gate.

## 4. Review roles and verdict form

Obtain a physical-fidelity review, at least **five separate skeptical visual
reviews**, a regression review, and the owner's decision. Each person/context
gets its own record bound to the exact pack digest. The five visual sessions
run sequentially on the one preview server; do not count five crops, engines or
test suites as five judges. Physical and regression review are additional named
roles. A review on earlier bytes is labelled historical and does not qualify a
changed candidate.

Every verdict records:

| Field | Required content |
|---|---|
| Subject and custody | Reviewer public/owner-private identifier as appropriate, date, exact commit/tree, private manifest digest and capture IDs seen |
| Completion of viewing | Start/end, actual block/variant order, all omitted or interrupted cells and why; no claim to unseen cells |
| Physical fidelity | PASS/FAIL/INCONCLUSIVE, evidence IDs and reasons for illumination, D/DB, opacity, Earthshine, terrain, terminator, eligibility and outside-disc effects |
| Experiential fidelity | Separate PASS/FAIL/INCONCLUSIVE with phase reading, whole-scene coherence, abruptness, artifacts and prayer/header readability |
| Regression | Explicit worse/unchanged/better observations with before/after IDs and required failures retained |
| Limits and disagreement | Every residual approximation, ambiguity, display limitation and dissent; a majority cannot waive a failed requirement |
| Authority boundary | Reviewer recommendation only; owner choice/amendment/residual is recorded solely in the owner's separate dated receipt |

The owner sees the same ordered pack after its completeness and controls have
been checked, together with the [one-page decision sheet](R003F-owner-decisions-proposed.md).
The owner receipt names G-F0's full population, G-F1 rule/values/E-S, the G-F2
D1 conflict, G-F3 applicability, inherited composition ownership, and any exact
accepted residual or approved text. Silence is not acceptance.

## 5. Sharing the owner's sitting with other sky orders

Book a single sequential sitting with explicit source/pack boundaries: R003F
baseline/phase/transition blocks first, then related Moon-presence (R0041), star
motion (R0035), presentation-registration/optics (R003B/R003C) or quantisation
(R003D) blocks already ready for their own review. Reuse a capture only if its
exact product bytes, scene, transform, timing, DPR and provenance satisfy both
orders; name both row IDs. Otherwise reuse the sitting, not the evidence.
Pause between orders to restore and verify the subject/scene. Each order keeps
its own physical/experiential verdicts, owner choices and acceptance boundary.

For a prepared decision sitting after the required evidence has been reviewed,
allow **45–75 minutes** per skeptical visual reviewer, **60–90 minutes** for the
physical reviewer, **30–60 minutes** for the regression judge and **45–75
minutes** for the owner, with breaks. These allowances cover focused comparison
and recording decisions; they do **not** cover inspection of the complete filed
corpus, and are not measured runtimes. Budget that larger review separately from
the actual manifest, clip lengths and per-reviewer coverage ledger. Record what
each reviewer actually saw; grouping or a short sitting does not authorise
sampling away required observations. Missing captures and new controls add
acquisition time before review. An incomplete evidence placeholder cannot be
approved as the complete pack.
