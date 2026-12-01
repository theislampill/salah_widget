# R0022 lunar aureole registration finding

The calendar Moon photograph occupies a near-fixed corner slot. Both physical
sky tiers centre lunar scattering on the real Moon's projected direction.
On source `349b0e16`, the public synthetic clear scene places the modeled slot
at **(268.10, 55.00)** and the physical direction at **(178.48, 85.36)**, a
separation of **94.62 logical pixels**. The maximum positive RGB deltas outside
the modeled slot limb plus 2 px are **85 refined** and **67 preview** codes.
[Calendar transform](../../src/native/index.html#L2317-L2343) ·
[Physical state and scattering](../../real-sky/core/src/sky-background.mjs#L89-L93) ·
[Preview sampling](../../real-sky/native-preview.mjs#L303-L357) ·
[Refined admission](../../real-sky/native-host.mjs#L242-L268)

## Reproduce offline

```sh
node tools/qa/r0022_lunar_aureole.mjs
node tools/qa/r0022_lunar_aureole.mjs --utc 2026-11-30T02:40:00Z --lat=24.47 --lon=39.61
node tools/qa/r0022_lunar_aureole.mjs --census > lunar-aureole-census.json
node --test tests/real-sky/r0022-aureole-diagnostic.test.mjs
```

The default sample is 05:40 in Asia/Riyadh at the public synthetic site. Use
the equals form for signed coordinates, for example `--lat=40 --lon=-75`.
The diagnostic emits JSON for measured and unavailable-projection reports.
One requested observer job supplies the UTC, location, atmosphere and derived
lunar state used for both measurement and receipt. The tool derives the refined
raster locally using the product's registered diffuse asset admission, catalogue
projection, physical renderer and lunar display mapping. It derives the preview
from the same job using the product's preview sampler and display mapping. The
measurement interface rejects supplied sky, lunar or atmosphere fields and
additional arguments. Sample `utc` requires a complete date and time through
seconds, with uppercase `T` and a UTC designator (`Z`, `z`, `+00:00` or
`-00:00`). A fraction may use one to three digits, with additional digits
allowed when they are all zero beyond millisecond precision. The receipt uses
uppercase `Z` and three fractional digits for nonzero milliseconds, omitting
the fraction for whole seconds. Optional census-site `utc` follows the same
validation. The census samples its supplied interval bounds.

An optional API `zone` must be a primitive string the runtime supports. An
optional `context` may contain ordinary JSON records and dense arrays from
this or another JavaScript realm. The diagnostic copies the admitted data
before rendering and freezes the completed receipt, including nested data.
It rejects accessors, custom serialization hooks, shared storage, cycles and
values that lose information in JSON. Branded `JSON.rawJSON()` wrappers are
rejected because copying them into plain data would change their serialization.
An ordinary record may contain a `rawJSON` key. Each
`r0022-lunar-aureole/2` measurement carries SHA-256
digests of the normalized atmosphere parameters (UTF-8 JSON in product field
order) and each tier's full and lunar-removed encoded RGBA bytes.

The refined raster must have matching dimensions and positive finite exposure.
Below −20° solar altitude the authored lunar mapper prepares the display and
lunar field. The diagnostic checks that the lunar share is finite, nonnegative
and bounded by the original raw sky, including at zero display weight. In
unprepared scenes it checks the two authored raw-sky samplers agree within
floating-point rounding. In prepared scenes it checks the solar-zero display
mapping and requires distinct raw and display byte ranges when any pixel
crosses the lunar shoulder knee. Below the knee the unchanged field can serve
both roles. A rejected asset or invalid required input causes the CLI to exit
nonzero with an error and empty JSON output.
The measurement uses a 325×530 logical raster, a 28 px rounded card, a sea-level
observer, clear sky with 20 km visibility and a 72 °F scenario temperature, no
added local light, and the default camera (azimuth 180°, elevation 45°, vertical
FOV 90°, roll 0°). It compares atmosphere-only RGB buffers within 12 logical
pixels of the physical Moon. Both arms start with the same raw non-lunar fields
and numeric exposure (the physical renderer's exposure for the refined sample).
The counterfactual subtracts the whole lunar sky term from the raw raster, then
reuses the display mapping and encoder. Twilight zenith colour gains
remain fixed at their full-scene values, which include the lunar contribution
to zenith luminance and RGB. Twilight re-evaluates its display meter and
shoulder for each arm. Daytime samples use the default preview solar anchor.
A missing contrast cell is reported as `null`.

The modeled limb uses the authored boot-mask radius scaled by the rounded
native transform. The diagnostic checks that the ordinary painter computes the
same unscaled radius from the nominal photo width. Actual mask geometry
requires a capture of the presented disc.

The result measures how removing the **whole** modeled lunar sky term changes
the headless raster. The buffers omit the Moon photograph, stars, clouds, glass
and prayer UI. They cannot establish a compact glow in the composed card,
human visibility, or attribution of the reported field incident. This finding
has no browser capture. To evaluate appearance, capture the same fixed UTC in
preview and refined with actual publication IDs, then show the full card and
matched crops around both centres to the owner. Use matched clear and cloudy
scenes and the relevant dawn and tier-handoff sequences for any display change.

The census reports 90 local noon-to-noon intervals for the public site
(2026-10-01 through 11-29 and 12-01 through 12-30), sampled every 10 elapsed
minutes. It computes whole-term contrast on the refined lattice with an
atmosphere-only meter when the Sun is below −6°, the Moon is above 0°, the
physical centre is in the rounded card, and separation exceeds 40 px. The
API accepts partial intervals within local noon-to-noon bounds. It validates
all intervals before sampling and allows one interval per opening date within
the declared period. To replay a partial API census, retain the site coordinates,
time zone and exact interval bounds alongside a standalone summary. Counts
come from those sampled intervals. A night with
multiple qualifying cells counts once per threshold and band. The H1-zero
band begins at −12° solar altitude. The
morning table uses an illustrative mid-latitude grid point (40° N, 75° W,
America/New_York) with the same model and camera. It shows 06:00, 06:08, 06:10,
and five-minute samples from 60 minutes before modeled sunrise through sunrise
(geometric solar altitude −0.833°). These are sample and screening conventions. The
populations use different sites from the filed nominal comparison and cannot
establish historical incidence.

| Public-site opening-noon dates | Samples | Separated in-card samples | ≥20 codes outside the limb guard | ≥80 codes outside the limb guard |
| --- | ---: | ---: | ---: | ---: |
| Oct 1–Nov 29 | 8,640 | 436 | 426 across 27 nights | 42 across 15 nights |
| Dec 1–30 | 4,320 | 217 | 208 across 15 nights | 34 across 12 nights |

At the illustrative morning site, 06:00 moves from 10:00Z on Oct 31 to 11:00Z
on Nov 1. On Nov 30 the 06:00, 06:08 and 06:10 samples give 133, 88 and 62
codes outside the limb guard.

## Open owner decision

G1 under R0022 asks whether to revisit the accepted H1/A02 presentation.

| Option | Proposed action |
| --- | --- |
| A | Register the localized atmospheric cue to the calendar slot. |
| C | Retain both positions and suppress the localized lobe when they materially diverge. |
| D | Retain the current presentation and record the dual geometry. |
| E | Extend the H1 lunar-only display shoulder into twilight. |

A revisits H2's compact slot registration. The 2026-10-15 comparison records
that H2 exceeded the proposed brightness bounds and put glare over the
calendar Moon. The 2026-10-16 04:28Z qualification record reports the owner's
selection of H1 and rejection of H2 by that time. Moving the photograph to the
physical direction requires a separate gate D decision.
[Issue 34](https://github.com/theislampill/salah_widget/issues/34) ·
[2026-10-15 comparison packet](https://github.com/theislampill/salah_widget/blob/c44a4d2df44ee9eef59faba9d524f742163e1270/evidence/R0022/owner-display-20261015/README.md) ·
[2026-10-16 qualification record](https://github.com/theislampill/salah_widget/blob/69da62e92554264170e978dcec5b73018084b713/evidence/R0022/qualification-20261015/QUALIFICATION_STATUS.json) ·
[Accepted display contract](LUNAR_DISPLAY.md) ·
[R0033 §14](../state-contracts/R0033.md)
