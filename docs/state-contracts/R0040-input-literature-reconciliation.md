# R0040 input and literature reconciliation

**Documentation research only; 2026-12-01. Refs #145.** This is the bounded phase-2 literature pass for issue-body §C.6 and parameter rows 9, 11–13. The body snapshot is [retained verbatim](https://github.com/theislampill/salah_widget/blob/3875f67917cbe749eea0b343e6550fae8045c2f9/docs/state-contracts/evidence/R0040/round8/issue-body-source.md); its SHA-256 is `2bbc299e7154cf3dea755a266510fbae7e6ee1b37e91507edcd8b1880cdc167e`. Current-product statements are scoped to main `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3` and [its retained contract](https://github.com/theislampill/salah_widget/blob/7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3/docs/state-contracts/R0040.md).

The pass read public documentation, papers and agency technical publications. It made no Open-Meteo weather-data/API request, acquired no native/browser/display population and reran no private experiment. No product coefficient, sampling law, gain, cap, threshold, authority or owner gate is changed. The resource amendment remains PROPOSED, not effective.

## 1. Dispositions

These are source-specific research dispositions, not whole-row acceptance or owner decisions. “Published” does not mean calibrated for this renderer or for a particular model forecast.

| Issue-body obligation | What this pass establishes | What remains unestablished | Disposition |
|---|---|---|---|
| §C.6 provider meanings, body line 289; `R40-PARAM-09` | Official documentation specifies the interval semantics and the rain/showers distinction; §2 records the applicable contract. | No observation of the provider's current output or proof of a particular model/grid cell. The [ISM-WX-001 receiving entry](../../IMPLICIT_STATES.md#ism-wx-001) links these documentation findings to the acquisition contract. | Documentation question resolved within the cited API contract. |
| §C.6 recalled drizzle/convective constants, line 290; §D.3 line 347, `R40-PARAM-11` | The exact numerical tuples occur in published agency tables, with consistent units; §3 distinguishes this from direct inspection of their original measurement paper. | Original 1968 numerical pages were not obtained. Transfer from those empirical families to a model shower code, local instantaneous rain and a finite renderer population is unverified. | Numeric recall corroborated; application remains a declared model approximation. |
| §D.3 recalled small-drop speeds, line 348, `R40-PARAM-12` | All five values match the agency-hosted research paper's explicit table under stated laboratory conditions. | The original 1949 numerical table was inaccessible. The renderer's interpolation, zero anchor and atmospheric application are not verified by matching five entries. | Tabulated recall corroborated; interpolation/application require separate justification. |
| §C.6 stratiform cloud-base question, line 291; §D.3 line 349, `R40-PARAM-13` | The 125 m/K coefficient is a documented approximation for a specified parcel's lifting condensation level (LCL). | Actual rain-cloud base, layer depth and a 100–2000 m clamp are not established from surface temperature/dewpoint. | Inapplicable as an unconditional measured stratiform rain-base rule; retain “unverified for rain.” |
| Other §C.6 questions, lines 292–294 | No new Firefox/WebKit appearance, real-device performance or human response evidence is supplied here. | R40-X1, R40-P2 and R40-H1/H2 retain their separate acquisition/population requirements. | Unchanged by literature research. |

## 2. Provider input contract

[Open-Meteo's official documentation][OM] says current conditions use 15-minute model data. `current.interval` is the number of seconds over which backward sums/means are calculated; 900 seconds makes precipitation an accumulation over the preceding 15 minutes. The 15-minute table explicitly marks precipitation, rain and showers as preceding-period sums. Hourly precipitation includes rain, showers and snow; hourly `rain` means large-scale rain and `showers` means convective precipitation. The documentation also identifies regions/models with native 15-minute support and states that hourly data is interpolated where that support is absent. These are model quantities, not a local rain-gauge observation. [Source sections: Current Weather, 15-Minutely Parameter Definition, Hourly Parameter Definition, JSON Return Object.][OM]

Consequently, converting an admitted amount `A` in mm over a valid recorded interval `I` seconds to an interval-average rate uses `R = A × 3600 / I` mm/h. A factor of four is conditional on `I = 900`, not a universal multiplier. This dimensional inference does not supply an instantaneous rate, recover within-interval bursts or justify substituting a rate for an unavailable amount. Keep explicit SIM's existing 900-second interval and the main amount-authority/expiry contract. This document grants no new selection, mixture or fallback rule.

## 3. Drizzle and thunderstorm size-distribution constants

The [JPL handbook, §2.3.2 and Table 2.3-1, printed page 2-10][JPL] gives the exponential distribution parameters below, attributed there to Joss, Thams and Waldvogel (1968). Its discussion limits the underlying observations to one year at Locarno and says the applicable climatic regions had not been determined. The table was inspected as a page image as well as extracted text.

| Published family | `N0`, cm⁻⁴ | Published slope, cm⁻¹ | Converted `N0`, m⁻³ mm⁻¹ | Converted slope, mm⁻¹ |
|---|---:|---|---:|---|
| Drizzle | 0.3 | `57 R^-0.21` | 30000 | `5.7 R^-0.21` |
| Widespread | 0.07 | `41 R^-0.21` | 7000 | `4.1 R^-0.21` |
| Thunderstorm | 0.014 | `30 R^-0.21` | 1400 | `3.0 R^-0.21` |

Here `D` is diameter and `R` is numerically in mm/h. Conversion preserves `N(D)dD`: `N0` gains a factor of `10^5`, while the slope changes from per-centimetre to per-millimetre by division by ten. This independently checks the filed units and digits, not an empirical fit. In particular, the table's widespread `N0=7000` is not the separate Marshall–Palmer `N0=8000`; do not silently replace either law.

[Tohma et al. (1982), Table 2, printed page 31][NICT] reproduces the converted drizzle and thunderstorm tuples exactly. That is an original instrument-research article reproducing earlier distribution parameters, not the original observation set behind those coefficients. The original Joss et al. (1968) proceedings pages were not obtained in this pass. The original [Joss and Gori (1978) abstract][JG] further reports that short samples differ from an exponential and that combining samples from different conditions changes the distribution's apparent shape.

**Application limit:** a documented empirical family is insufficient to identify the local drop population from a grid-cell weather code and interval total. Inference from the cited scope: the current use of slopes 5.7/3.0 for a characteristic retained streak may be documented as an approximation; it cannot claim that every drizzle/shower event follows that spectrum. Main does not instantiate either `N0` as a physical population. No coefficient is recalibrated here, and no failed flux/visibility result is repaired by this corroboration.

## 4. Gunn–Kinzer small-drop values

[Tohma et al., Table 3, printed page 33][NICT] explicitly tabulates stagnant-air terminal speeds at 20°C and 760 mmHg. Its entries convert as follows:

| Equivalent diameter, mm | Published speed, cm/s | Converted speed, m/s |
|---:|---:|---:|
| 0.1 | 27 | 0.27 |
| 0.2 | 72 | 0.72 |
| 0.3 | 117 | 1.17 |
| 0.4 | 162 | 1.62 |
| 0.5 | 206 | 2.06 |

The [Gunn and Kinzer (1949) publisher record/abstract][GK] confirms the original experiment concerns water droplets falling in stagnant air. Its full numerical pages returned an access failure; this pass therefore claims exact agreement with the later published table, not direct recovery of the 1949 data or its individual measurement uncertainties. Table 3 was inspected visually.

Main's extra `(D,v)=(0,0)` anchor and straight-line interpolation between anchors are implementation conventions, not additional measurements in that five-row table. Main switches to the retained Atlas expression at `D=0.5 mm`; the two formulas' join, any interpolation error, pressure/density dependence and moving-air use remain distinct model questions. Retain the Atlas domain bound and do not extend it below 0.5 mm merely to avoid a missing small-drop model.

## 5. LCL is not an observed rain-layer base

The full [Romps (2017) author manuscript, Introduction, equation (1), and §3][ROMPS] was recovered from UC Berkeley's repository. It identifies `z_LCL ≈ z + 125 m/K × (T − Td)` as a historical approximate parcel-LCL expression. LCL is the saturation level of an adiabatically lifted parcel; the paper states the layer assumptions needed to turn the parcel result into a height. It does not make the expression a direct measurement of an arbitrary precipitation-bearing cloud layer. The equation was inspected as a page image.

The primary [Matrosov (2009) stratiform-rain study][MAT] illustrates the separate observational problem: it combines radar and auxiliary measurements and uses ceilometer-detected cloud bases (Figure 13). It supplies no universal 125 m/K stratiform-base identity.

**Inference for this work order:** an approximate surface-parcel LCL can only stand in for a rain-cloud base after the relevant layer/source-parcel relationship is justified. The supplied surface inputs do not establish that relationship. Nor do they measure the thickness of a rain-bearing column. A 100–2000 m clamp is a chosen bound, not a consequence of the cited LCL equation. Retain an explicitly hypothetical range for unadopted research if commissioned; do not label it measured cloud-base truth or let it determine extinction/visibility without a declared model and uncertainty. No cloud-base estimator is introduced into the retained product.

## 6. Pinned prior physics findings remain historical evidence

The following records were read from Git at PR167 head `d90d88704587d987ce47709f1d0801767d552fca`. They are receiving summaries of earlier work; exact private model/capture packs were not available to this pass. Reading them creates no new native measurement, independent receiving verification or human finding.

| Exact historical record | Git blob | SHA-256 of the read Markdown bytes |
|---|---|---|
| [R0040-physics-findings.md][PF] | `9bf440a4a9fc0d0bdf00183227e10ff6d00bbcaa` | `4f7c8ab4a775a94da3ca295b2fbae9341b04b6cf96920aa94eabed4bb9ce6646` |
| [R0040-volume-law-sensitivity.md][VS] | `9938a2f305110145658aeee54f4d006e59cb725f` | `8d2f6733b8d2470e56af06612cc9f2de1124d669d0d37eefc9de952942981532` |

[The physics record][PF] reports a selected private convention with projected width `w=fD/z` and baseline `A0=fD²/(z v T)`, capped as `min(G A0,.92)` in its Canvas arm. It separates the extra fractional-width factor, analytical footprint/exposure inconsistency, and native quantization from physical visibility. Its G=1 arm is a declared-convention ablation, not a calibrated visibility oracle. Reported physical moderate/heavy D1 peaks remain `.13682/.19548` against `.1`; layered peaks remain `.52410/.67276/.89414/.98012`, with column-entry qualification unobtained. These are pinned prior reports, not measurements performed here.

[The volume sensitivity record][VS] independently addresses the unchanged continuous Marshall–Palmer/Atlas law integrated from `D=.5 mm` upward. Its previously reported values are:

| Nominal `R`, mm/h | Reported continuous liquid flux, mm/h | Reported excess |
|---:|---:|---:|
| 1.2 | 1.3479447609 | 12.328730% |
| 2 | 2.2889836874 | 14.449184% |
| 5 | 5.7923750162 | 15.847500% |
| 12 | 13.7710408691 | 14.758674% |

That record reports a necessary two-point error bound of approximately 1.542128% for any one constant multiplier at the original 1.2 and 5 mm/h points. It does not authorize such a multiplier. Adding nonnegative small-drop flux to the same population cannot remove its existing positive excess; an altered distribution would require its own analysis. Number accounting, volume flux, optical exposure, cap saturation and perception therefore retain separate evidence obligations. This literature pass performs no rescale and cannot make the prior D1 or physical-visibility failures pass.

## 7. Receiving actions and remaining resources

| Next action | Scope and owner |
|---|---|
| Link this disposition from the candidate parameter ledger | Root integration; preserve all forty filed rows, exact filed tuples and historical classifications. Add present evidence status separately. No ledger JSON change is made by this author. |
| Resolve any demand for original numerical provenance | Obtain the 1968 proceedings pages and the full 1949 paper through lawful library/author/institution access, inspect the relevant tables and reconcile any difference. Current corroboration is usable only with its stated provenance limit; no inaccessible source is claimed read. |
| Establish a stratiform rain-column model if a candidate needs one | A declared layer model and relevant profile/cloud-base evidence are needed. A surface LCL shortcut and clamp do not supply them. This is a model/data gap, not a reason to call a production API. |
| Continue retained correction and candidate qualification separately | Existing eight phase-1 decisions, failed/incomplete research, proposed readout policy, both lean comparisons, human preregistration and L1 physical/human requirements remain under their own contracts. The owner may eventually adopt no new family; this document does not make G-10. |

## Sources and access record

Access date: 2026-12-01. Official documentation and original-paper/institution records were preferred. JPL is an agency handbook; the historical coefficient/speed tables in the NICT research paper reproduce earlier research. These distinctions are deliberate. No forum, teaching-note table or unsourced search snippet was used to establish numerical provenance.

- **OM:** [Open-Meteo official API documentation][OM], current conditions, hourly/15-minute definitions and current-object return description; full page retrieved.
- **JPL:** [Propagation Effects Handbook for Satellite Systems, Chapter II][JPL], §2.3.2, Table 2.3-1 and references; PDF text and table image retrieved. Original Joss, Thams and Waldvogel (1968), *The Variation of Raindrop Size Distributions at Locarno*, proceedings pages 369–373, is identified by this handbook but was not retrieved.
- **NICT:** [Tohma et al. (1982), *A Performance Test of a Raindrop Sizemeter of Microphonic Type by Artificial Waterdrops and Photographing of the Drop Shapes*][NICT], *Journal of the Radio Research Laboratories* 29(127), 27–52; full agency-hosted PDF and Table 3 image retrieved.
- **JG:** [Joss and Gori (1978), *Shapes of Raindrop Size Distributions*][JG], 1054–1061; publisher-indexed original abstract retrieved; direct full-text opening returned 403. This source supports sampling limits, not independent verification of the exact coefficient tuples.
- **GK:** [Gunn and Kinzer (1949), *The Terminal Velocity of Fall for Water Droplets in Stagnant Air*][GK], 243–248; publisher-indexed original abstract retrieved; direct PDF opening returned 403. Numerical data are not claimed recovered from it.
- **ROMPS:** [Romps (2017), *Exact Expression for the Lifting Condensation Level*][ROMPS], DOI `10.1175/JAS-D-17-0102.1`; complete manuscript and equation image retrieved from UC Berkeley. The author's direct PDF failed, so the institutional copy was used.
- **MAT:** [Matrosov (2009), *A Method to Estimate Vertically Integrated Amounts of Cloud Ice and Liquid and Mean Rain Rate in Stratiform Precipitation from Radar and Auxiliary Data*][MAT], DOI `10.1175/2009JAMC2106.1`; publisher-indexed article text and Figure 13 description retrieved; direct DOI opening returned 403.

[OM]: https://open-meteo.com/en/docs
[JPL]: https://descanso.jpl.nasa.gov/propagation/1082/1082ch2.pdf
[NICT]: https://www.nict.go.jp/publication/journal/29/127/Journal_Vol29_No127_pp027-052.pdf
[JG]: https://journals.ametsoc.org/view/journals/apme/17/7/1520-0450_1978_017_1054_sorsd_2_0_co_2.xml
[GK]: https://journals.ametsoc.org/doi/pdf/10.1175/1520-0469%281949%29006%3C0243%3ATTVOFF%3E2.0.CO%3B2
[ROMPS]: https://escholarship.org/content/qt0d72911v/qt0d72911v.pdf
[MAT]: https://journals.ametsoc.org/view/journals/apme/48/7/2009jamc2106.1.xml
[PF]: https://github.com/theislampill/salah_widget/blob/d90d88704587d987ce47709f1d0801767d552fca/docs/state-contracts/R0040-physics-findings.md
[VS]: https://github.com/theislampill/salah_widget/blob/d90d88704587d987ce47709f1d0801767d552fca/docs/state-contracts/R0040-volume-law-sensitivity.md
