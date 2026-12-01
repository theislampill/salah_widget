# R003C S4 physical assessment — proposed V0

**PROPOSED research ruling; Refs #126.** Recommend **V0**, the body's documentation-only exit. The current painter is a broad sunward-face/lining display approximation. The measured alternatives do not establish that adding or substituting a single-scattering lobe would correct its physics within the authorized model. This is a recommendation for independent physical assessment, not an accepted owner decision.

This conclusion does not deny forward scattering at cloud edges. It distinguishes a real optical phenomenon from evidence that the particular per-puff color operation, deck assignments, angular window and amplitude proposed here represent that phenomenon. The body permits geometric and display approximations; the problem is that their proposed numerical choices and their benefit have not been established by the fetched sources or these measurements.

The [measurement contract](R003C-S4.md) identifies the exact issue body, source anchor, reproducible commands, controls and limits. The [retained JSON](../real-sky/evidence/R003C/offline-closure-20261202/r003c-s4-evidence.json) contains the full observations and computations. All tables below summarize that JSON, unless an external source is explicitly cited.

## 1. What the authored painter represents

The actual [painter and `_drawPuff`](https://github.com/theislampill/salah_widget/blob/16aede7e211cdf74a2b5dd6fb7e3504ea2053cb6/src/native/index.html#L3076-L3156) and [physical lighting hook](https://github.com/theislampill/salah_widget/blob/16aede7e211cdf74a2b5dd6fb7e3504ea2053cb6/real-sky/native-preview.mjs#L71-L79) establish the following mapping.

| Executed term | Defensible description | Physical limit |
|---|---|---|
| Vertical puff-color interpolation | Display shading that gives the cluster a brighter top and darker base | There is no reconstructed three-dimensional cloud surface or illumination transport. |
| Warm mix, weighted by `warmth * facing` | Broad, Sun-directed warm-color treatment | The color and gain are display values, not a spectral scattering calculation. |
| `facing = max(0, ray dot Sun)` | Positive cosine of the physical scattering angle | This is not the cosine between a cloud surface normal and illumination. Calling it Lambertian surface lighting would be inaccurate. |
| `sCos` | Directional selection of puffs on the projected solar side of their cluster | It is a two-dimensional offset/tangent relation, not the physical scattering angle or particle phase function. |
| `rim = 0.85 * facing * sunUp * max(0,sCos)` | Broad sunward-face/lining display approximation | One RGB color is used throughout the puff's gradient. This operation does not separately select optically thin cloud edges. |
| Alpha gradient and overlap | Painted opacity and the existing obstruction/transmission input | No measured particle optical depth, radius distribution, habit or multiple-scattering solution is present. The source itself calls the opacity an unmeasured display input. |
| Moon rim | Existing screen-directed lunar color contribution | It is a separate term, not the proposed solar forward-scattering correction. |

Multiple scattering is material to ordinary cloud brightness. Bohren's two-stream treatment shows how reflected and transmitted cloud light depend on optical thickness and anisotropy, with behavior that cannot be inferred from a single-scattering angular weight alone. It also gives g≈0.85 as a representative visible-water-droplet value under its stated illustrative assumptions. This supports the distinction between bulk cloud illumination and a thin-path phase-function contribution; it does not derive the product's cosine law. [Bohren 1987, pp. 526–528](https://www.patarnott.com/atms749/pdf/BohrenMultipleScattOpus.pdf#page=3).

Hansen and Travis define the phase function and its mean-cosine characterization, and show the narrow forward diffraction contribution for large particles, alongside other angular scattering structure. Their treatment supports a forward-scattering interpretation near the Sun, but supplies no universal 15°/25° cutoff for this screen painter. [Hansen & Travis 1974, pp. 534, 536–539](https://www.giss.nasa.gov/pubs/docs/1974/1974_Hansen_ha09500o.pdf#page=8).

## 2. Source-bound baseline and angular census

The native host's real `capture(false)` supplies observer, UTC and camera values. Its defaults are azimuth 180°, altitude 45°, vertical field of view 90° and roll 0°. The tool executes that host code instead of copying those defaults into the census. It obtains the three deck centers from the executed painter's deck array. Its altered-host-camera control proves that a changed default changes the measurements and fails the original target.

Every `u = 0, 0.025, ..., 1` ray is unprojected through the actual rigid camera. The physical Sun and the observer-to-cloud ray are both outward directions, so their dot product equals the dot product of the two photon propagation directions after both signs are reversed. Looking toward the Sun is therefore the forward-scattering case. Full signed dot products produce the census angle; the clamped `facing` value alone cannot recover angles above 90°.

The scenes are explicitly interpreted as 2026. All 24 body minima are reproduced within **0.497593°**, without fitting the camera or changing the table tolerance.

| Local scene | Actual Sun altitude / azimuth | High minimum θ | Mid minimum θ | Low minimum θ |
|---|---:|---:|---:|---:|
| Madinah, 14 Nov, 07:30 | 10.396° / 115.640° | 55.530° | 52.256° | 48.502° |
| Madinah, 14 Nov, 12:00 | 47.238° / 177.906° | 38.427° | 33.862° | 28.274° |
| Madinah, 14 Nov, 15:15 | 27.162° / 231.590° | 41.899° | 37.815° | 33.017° |
| Madinah, 14 Nov, 17:15 | 3.469° / 248.061° | 61.937° | 58.933° | 55.490° |
| Madinah, 21 Jun, 12:20 | 88.708° / 143.009° | 3.319° | 7.863° | 13.445° |
| London, 21 Dec, 12:00 | 15.054° / 180.332° | 70.639° | 66.074° | 60.487° |
| London, 21 Jun, 13:00 | 61.924° / 178.848° | 23.773° | 19.208° | 13.623° |
| Sydney, 21 Dec, 12:00 | 74.399° / 51.475° | 13.859° | 18.304° | 23.747° |

The negative Sun-vector control fails all 24 original minima targets. It also satisfies `theta_flipped(u) + theta(u) = 180°` to a maximum error of `5.69e-14°`. For an entire band, the correct extremum identity is `min(theta_flipped) = 180° - max(theta)`. The body's shorthand involving a flipped minimum must not be used to assert the mathematically false `180° - min(theta)` identity.

S4-01 observes **897 puff attempts and 884 actual gradient draws**. The 13 skipped attempts occur in the London summer scene and are retained in the raw record, with their draw status. A source mutation from 0.85 to 0.425 changes 51 noon-Madinah rim values and the corresponding 51 gradient color sets, with no alpha change. An observation-disabled control has the same actual Canvas commands, cloud state and rain density. These controls establish that the baseline responds to the executed consumer, rather than to a copied rim formula.

The fixture rebinds its synthetic timetable record to each requested date/zone while retaining its documented fixture prayer clocks. The physical Sun and all `facing`, `sCos`, rim and color observations use the real lighting hook. The baseline is a repeatable painter experiment, not a claim that those fixture prayer times are astronomical observations or that a browser admitted those scenes.

## 3. Cloud g and atmospheric aerosol g are different inputs

The [atmosphere module](https://github.com/theislampill/salah_widget/blob/16aede7e211cdf74a2b5dd6fb7e3504ea2053cb6/real-sky/core/src/atmosphere.mjs#L13-L19) supplies aerosol g=0.76 as an explicit atmospheric model default. That code value is not a measurement of droplets in the painted clouds. Reusing an angular-function implementation does not require reusing its material parameter.

| Material/model | Sourced finding | Decision for these decks |
|---|---|---|
| Visible water droplets | Bohren p. 527 supports g≈0.85 as representative for its cloud example. Slingo's parameterization depends on droplet effective radius, spectral treatment and cloud liquid-water information. | Use 0.85 as a clearly labeled sensitivity example. Do not assert a universal 0.85–0.87 range or treat it as measured low/mid-deck input. |
| Ice crystals | Macke et al. find habit/aspect-ratio-dependent scattering and narrow angular features. Yang et al. provide size-, wavelength-, habit- and roughness-dependent properties; roughening changes both the phase function and g. | No single g is established for the synthetic high deck. The body's universal 0.74–0.80 range and “0.76 coincides only with ice” statement are not sustained by the retrieved evidence. |
| Sky aerosol | The current product default is 0.76, with its own owner and modeled medium. | Keep it separate. A future cloud-specific value would require its own declared material approximation; agreement of the two numbers is not an acceptance principle. |

Sources: [Slingo 1989, abstract](https://journals.ametsoc.org/view/journals/atsc/46/10/1520-0469_1989_046_1419_agpfts_2_0_co_2.xml); [Macke, Mueller & Raschke 1996, abstract](https://journals.ametsoc.org/view/journals/atsc/53/19/1520-0469_1996_053_2813_sspoai_2_0_co_2.xml); [Yang et al. 2013, abstract and §3/Fig. 13 discussion](https://journals.ametsoc.org/view/journals/atsc/70/1/jas-d-12-039.1.xml). The source-verification table below distinguishes full-paper inspection from retrieved abstracts/sections.

Low/mid/high are placement and styling categories in the current painter. Its high-deck comment describes wisps; neither that comment nor the height category assigns a particle habit, effective radius or thermodynamic phase. **Selected production values for V0: g_low, g_mid, g_high are not introduced.** This is not a choice to reuse aerosol g by default.

## 4. HG adequacy and the thin-edge oracle

For the product's forward-positive convention,

\[
P_{HG}(\theta;g)=\frac{1-g^2}{4\pi(1+g^2-2g\cos\theta)^{3/2}},\qquad
H(\theta;g)=P_{HG}(\theta;g)/P_{HG}(0;g).
\]

The source `phaseHG` is used for these calculations. A separate 50-digit Decimal calculation at `cos(30°)=sqrt(3)/2` checks the reported normalized values. The implementation's direction convention matters: PBRT's published function uses two directions pointing away from the scattering location, which changes the cosine sign in its denominator. Its authors also explain that a mean cosine does not uniquely specify the scattering distribution. [PBRT, Phase Functions §11.3.1](https://www.pbr-book.org/4ed/Volume_Scattering/Phase_Functions).

| θ | Current positive cosine | H, g=0.76 | H, g=0.85 |
|---|---:|---:|---:|
| 5° | 0.996195 | 0.866291 | 0.684500 |
| 10° | 0.984808 | 0.603096 | 0.317681 |
| 20° | 0.939693 | 0.239711 | 0.076347 |
| 30° | 0.866025 | 0.103531 | 0.026958 |
| 45° | 0.707107 | 0.038774 | 0.008990 |
| 60° | 0.500000 | 0.018699 | 0.004141 |
| 90° | 0 | 0.006977 | 0.001493 |

For an optically thin, singly scattering path, the first-order angular source term is proportional to `incident irradiance * omega * P(theta) * tau`. This follows by keeping the first scattering contribution and neglecting higher optical-depth terms. The retained oracle fixes omega=1 and tau=0.001 or 0.01, keeps the per-steradian phase value, and records its peak-normalized shape alongside the candidate weight. It deliberately does not infer tau from the painted alpha, or infer particle properties from the weather code.

This is an **analytic shape oracle using HG as the stated example phase function**, not an independent Mie calculation or proof that HG matches a particular cloud. For positive g, HG decreases monotonically with angle and has a strictly positive tail. Multiplying it by the provisional smooth window gives compact support at 25° but deliberately removes part of that physical example's tail. The compact window is a display-localization condition from the work order, not a theorem about where all cloud scattering stops.

The shape assessor accepts the provisional compact example and rejects an untruncated HG weight as noncompact. A seeded secondary angular lobe is rejected as nonmonotone. The grid is 0–180° in 0.125° steps; analytic endpoint/monotonic properties of the stated formula support the interpretation. These are research checks of specified functions, not S4-03 qualification of a product candidate.

HG is useful here as a simple, declared monotone comparison. It cannot express all the diffraction, halo, rainbow and habit-dependent structure illustrated by the fetched particle-scattering papers. No retrieved comparison establishes the draft's blanket claim that one HG lobe is adequate at every angle above 3°. That assertion should be withdrawn or restricted to a separately justified approximation. Peak normalization also removes physical amplitude information, so neither g nor a normalized weight calibrates a color-mix gain.

The retained raw phase values make the normalization issue concrete. At 20°, `P_HG` is 0.582864 sr⁻¹ for g=0.76 and 0.499540 sr⁻¹ for g=0.85, while the peak-normalized weights differ by about 3.14 times. Their respective peaks are 2.431534 and 6.543037 sr⁻¹. The large normalized-weight ratio is therefore not a measured threefold difference in physical cloud brightness.

## 5. What the alternatives do to the measured puffs

The comparison reuses each actually drawn puff's recorded `facing`, `sCos`, `sunUp` and baseline rim. V1 and the example V3 use the hook's allowed clamped cosine. V2 also applies the body's compact window. The numbers below are ratios of sums of dimensionless rim weights. They are **not** ratios of radiance, pixel brightness or perceived lining strength.

| Scene | Drawn puffs | V1 retained rim sum, g=0.76 | V1 retained rim sum, g=0.85 | V2 largest added rim, g=0.85 |
|---|---:|---:|---:|---:|
| Madinah Nov 14, 07:30 | 104 | 4.682% | 1.036% | 0 |
| Madinah Nov 14, 12:00 | 104 | 7.442% | 1.798% | 0 |
| Madinah Nov 14, 15:15 | 117 | 5.146% | 1.184% | 0 |
| Madinah Nov 14, 17:15 | 117 | 8.847% | 1.920% | 0 |
| Madinah Jun 21, 12:20 | 130 | 34.957% | 20.186% | 0.060493 |
| London Dec 21, 12:00 | 91 | 3.731% | 0.815% | 0 |
| London Jun 21, 13:00 | 91 | 18.547% | 6.012% | 0.014628 |
| Sydney Dec 21, 12:00 | 130 | 19.436% | 6.126% | 0.006974 |

**V1 — reject.** It removes most of the broad existing term, including in the body's golden-hour scenes. It also treats the unmodeled bulk-cloud illumination as if replacing its shape with a normalized single-scattering function were a correction. The source-bound results confirm the body's central objection to V1.

**V2 — not justified for selection on this evidence.** It preserves the broad term and the five sampled low-Sun scenes. For the g=0.85 example it affects 41 drawn Madinah summer puffs, 19 London summer puffs, and 33 Sydney summer puffs. These are source-level differences in the proposed color operation; they establish neither a distinct thin-edge effect nor an appearance improvement. A representative water g can be motivated, but this does not establish the high deck's phase, the 15°/25° window, or why a cap of 0.25 is the appropriate physical/display compromise.

The provisional V2 bounds can nevertheless be checked. Set `x = sunUp * max(0,sCos)`, `f = cos(theta)` and `w = H(theta)*window(theta)`. Then `delta = 0.25*w*x*(1-0.85*f*x)`. The tool analytically maximizes this quadratic over `0 <= x <= 1` at each 0.01° angle step through 25°. Both comparison g values give a maximum of **0.073529412**, at theta=0 and x=0.588235294. The largest total rim is **0.8875**, at theta=0 and x=1. These confirm the draft arithmetic for this coupled physical-angle domain. They do not establish that the resulting change looks small to the owner or that the amplitude is physical.

**V3 — no demonstrated reason to prefer it.** The JSON evaluates a declared illustrative split of 25% HG and 75% current rim. In the low-Sun examples it retains about 75% of the original rim sum; changing the split merely chooses another degree of broad-term suppression. A blend fraction would require a justified role and would still face the body's applicable bounds/support conditions. No fraction is selected. The raw quarter-blend comparison is not represented as a qualifying product candidate.

**V0 — recommend.** The meaningful supported correction is to the description of the existing effect and the unsupported parameter claims. Neither replacement nor addition has established a physical correction within the permitted whole-puff color model. V0 preserves the observed display approximation without claiming it is a radiative-transfer solution.

### Displayed-Sun ruling

The [native solar-registration code](https://github.com/theislampill/salah_widget/blob/16aede7e211cdf74a2b5dd6fb7e3504ea2053cb6/real-sky/native-preview.mjs#L32-L64) explicitly distinguishes the physical Sun from the stylized display slot. The cloud-lighting hook uses the physical direction. A new narrow forward lobe could therefore increase the visual importance of a direction that differs from the visible corner body. Moving the physical lobe to that decorative body would change the modeled direction. This assessment selects neither relocation nor a candidate with a new conflict. If a V2/V3 candidate survives a later ruling, its existing S4-05b displayed-Sun condition remains applicable; no such native appearance proof is claimed here.

## 6. Verification of the body’s scientific citations

The following is a verification ledger, not a claim that every full paper was retrievable. A source's existence is insufficient to validate a numerical claim attributed to it.

| Body citation | Retrieved and checked | Supported use and limit |
|---|---|---|
| Hansen & Travis, 1974, *Space Science Reviews* 16, 527–610, DOI 10.1007/BF00168069 | [NASA bibliographic page](https://www.giss.nasa.gov/pubs/abs/ha09500o.html) and NASA's full scanned PDF; relevant phase-function/diffraction passages inspected from the scan. | Particle scattering and angular dependence; no universal cutoff or exact body water-g interval established. |
| Bohren, 1987, *American Journal of Physics* 55, 524–533 | [Full paper PDF](https://www.patarnott.com/atms749/pdf/BohrenMultipleScattOpus.pdf), especially pp. 526–528; p. 527 visually checked. | Multiple-scattering distinction and representative water g≈0.85. Its thin-cloud/edge discussion includes iridescence; it must not be relabeled as an empirical calibration of this silver-lining candidate. |
| Slingo, 1989, *Journal of the Atmospheric Sciences* 46, 1419–1427 | Official publisher metadata and abstract retrieved through search; direct full text/PDF returned 403. | Dependencies and scope of the parameterization are verified. Its coefficients or a universal g range are not certified from the inaccessible full text. |
| Macke, Mueller & Raschke, 1996, *Journal of the Atmospheric Sciences* 53, 2813–2825 | Official publisher abstract and [author-institution bibliographic record](https://publications.hereon.de/id/12617/); direct PDF returned 403. | Habit-dependent scattering is supported by the abstract. A universal ice range is not verified. The institutional/publisher volume is 53; a NASA secondary metadata entry's volume 52 is not used. |
| Yang et al., 2013, *Journal of the Atmospheric Sciences* 70, 330–347, DOI 10.1175/JAS-D-12-039.1 | [NASA author abstract](https://www.giss.nasa.gov/pubs/abs/ya07100h.html), publisher-indexed text and §3/Fig. 13 discussion; the author-hosted PDF request returned 503. | Dependence on size, habit, wavelength and roughness is verified. No single g is extracted for the painter's high deck. |
| Lynch & Livingston, 2001, *Color and Light in Nature*, 2nd ed. | Edition/year/ISBN corroborated in the [Isaac Newton Group institutional catalog](https://astro.ing.iac.es/library/showentry.php?entryflag=book&refnr=4537). Relevant book pages were not accessible. | Bibliography only. No physical or quantitative ruling rests on an uninspected passage from this book. The fetched papers above supply the relevant scientific support. |

The other S3-specific Lynch paper belongs to the S3 physical assessment; it is not used as authority for this S4 decision. No issue-comment history or personal-memory claim is used as evidence.

## 7. Assessment disposition and remaining authority

The proposed parameter ruling is: **theta_c — not selected; g per deck — not selected; cap — not selected; blend split — not selected; displayed-Sun relocation — not selected.** The existing code values remain the baseline, and the provisional numbers remain labeled research comparisons.

S4-01 and S4-02 have reproducible offline evidence and working negative controls. S4-R has this written proposed assessment; its **independent physical review is pending**. A reviewer can sustain or overturn the V0 recommendation against the cited sources and recorded observations. A sustained V0 decision leads to the body's documentation-only terminal change, without inventing product-candidate gates for that branch. Owner acceptance, registry acceptance, native qualification and delivery remain distinct claims and are not made by this assessment.
