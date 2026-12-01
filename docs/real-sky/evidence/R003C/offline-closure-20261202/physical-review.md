# R003C — independent offline physical assessment

Assessment date: 2026-12-01 UTC. Refs #126.

**Independent model assessment, not an owner viewing or acceptance record.** This is one scientific review by a separately tasked model reviewer. It did not author the proposed S3/S4 analysis or measurement implementation. It inspected the actual source, independently retrieved scientific references, reran focused offline checks, and checked retained calculations separately. No native browser campaign, rendered widget viewing, visual panel, issue-comment inspection, or remote mutation was performed.

## Ruling

| Question | Independent ruling | Authority boundary |
|---|---|---|
| S3-08, all six body §4.3 points | The analysis is supportable with the explicit corrections and limits in §2 below. The actual geometry and gate do not establish A1 as a physically credible anticrepuscular presentation. | This is an analysis ruling, not S3-04…S3-07 native evidence or an S3-09 panel verdict. |
| S3 A1/A2/B | Recommend **B**. A1 is not physically justified as-is; A2 remains a possible separately designed and qualified display convention. | B is a recommendation. No owner selection, silent-default invocation, G-C amendment, or final-hide acceptance is recorded here. |
| S4-R and its independent physical check | **Sustain the proposed V0 research conclusion** on these exact inputs. Reject V1 as a supported replacement; the evidence does not justify selecting V2 or V3. | This is independent support for the documentation-only research exit. It is not production-candidate qualification or owner adoption. |
| S4-02 sign discriminator | The census and sign-reversal discrimination pass numerically. The body's minimum-angle shorthand needs the explicit mathematical correction in §3.3. | Do not report the false identity `min(theta') = 180 - min(theta)` as passing, or silently rewrite the governing body. |
| Experiential fidelity | **UNMEASURED in this review.** | No perceptibility, contrast, contour, motion, interference, or whole-scene visual acceptance is inferred from scalar calculations. |

No scientific blocker was found to retaining the proposed B/V0 recommendations within this offline candidate. The qualifications below are part of the ruling and must accompany any use of it. They do not dispose of the work order's owner, visual, integration, or delivery obligations.

## 1. Subject and verification boundary

The integration subject is `635ca8fa31785a77f3cf3f3d8b12afb05efe127e`, plus the exact working candidate documents/tools/evidence identified in §6. The issue-body snapshot assessed has SHA-256 `3b21e1f03530434bdb0ebafb5536716b6db61eb447fc01011c4308d55e2b4af0`. Issue comments were not read. A source's historical or current presence is not evidence of an owner decision.

The reviewer independently checked equality of the `src`, `real-sky`, `moon`, and `vendor` Git trees and the builder blob between the integration subject, main anchor `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3`, and PR 181 head `16aede7e211cdf74a2b5dd6fb7e3504ea2053cb6`. The working product paths inspected also have no diff. This establishes the assessed product-source relationship, not live delivery.

Fresh verification on Node `v24.22.3`:

| Check | Observed result |
|---|---|
| `node --test tests/r003c-s4-measure.test.mjs` | 11 tests passed; 0 failed, cancelled, skipped, or todo. |
| `node tools/qa/r003c_s4_measure.mjs --check docs/real-sky/evidence/R003C/offline-closure-20261202/r003c-s4-evidence.json` | Exit 0, `PASS`; all retained observations replayed exactly. 984 rays, 24 deck rows, 897 puff attempts, 51 coefficient-sensitive rims and gradient-color sets; sign control rejected. |
| `node --test tests/r003c-anticrep-geometry.mjs` | 3 tests passed; 0 failed, cancelled, skipped, or todo. The 8,637 source paints, 34,548 camera comparisons and 48 groups reproduce sample digest `937abe46cb11ebaf8c45d1e03d8cee41628492be57ad5aff39fc6defadba073e`. |
| Independent checks of the S3 history receipt | All 13 recorded `git log -S` commands reproduce their exit codes and matching records. All 126 document hashes at the pinned revision match. A separate search reproduces 13 matching files, 107 lines, and every retained matching line number. |
| Independent Python arithmetic over the retained S4 data | All 29 consumed-source SHA-256 values match. Recomputed ray angles differ by at most `2.14e-14` degrees; rim-formula residual is at most `1.12e-16`. All 24 body minima are within `0.497592070` degrees. |
| Isolated shape controls | A compact secondary-lobe mutant fails **only** monotonicity; untruncated HG fails **only** compactness. The stated compact HG/window function passes the assessor. |

These are focused research/instrument checks. No full build, full registered population, new empirical cloud measurement, or native frame campaign was run by this reviewer. The retained [S4 evidence](r003c-s4-evidence.json), [S3 correspondence receipt](../s3-correspondence.json), and [history receipt](../s3-history-repeat.json) remain the detailed records. The historical absence result stays bounded to the named repository paths and terms.

## 2. S3-08 — independent ruling on every §4.3 point

### Point 1: phenomenon

**Supported with ordinary geometric idealizations.** Parallel illuminated and cloud-shadowed atmospheric paths can appear to converge at the antisolar direction. Negating the Sun unit vector gives altitude `-e` and azimuth `(sunAz + 180) mod 360`. Lynch's paper treats ray visibility through the contrast between illuminated and shadowed air, including perspective and path-length effects. It supports the low-Sun tendency; it does not make low Sun a universal necessary condition. [Lynch 1987][lynch]

The code's fan is not a calculation of those cloud-shadow paths. Its regular conic pattern has no coupling to the positions, widths, or depths of the actual shadowing clouds. Describing the real phenomenon correctly therefore does not validate this particular display.

### Point 2: default field of view and other cameras

**The central geometry claim is correct.** For the actual default south-facing camera, pitch 45 degrees, vertical FOV 90 degrees and zero roll, the unnormalized vertical component of every bottom-edge ray is `sin(45) - cos(45) = 0`; the horizontal image coordinate cannot change it. The horizontal camera half-field is `atan(325/530) = 31.516939973` degrees. A strictly positive solar altitude places the angular antisolar point below this geometric horizon.

The rerun finds zero default-frame memberships among 8,637 daylight minutes. Merely changing azimuth to north preserves the horizon at the bottom and also yields zero. Lowering the camera admits 221 geometric memberships in the sampled Sydney winter case; lowering and turning north admits 262 in London winter. Those points remain below the physical horizon and fail the sky-eligibility predicate. A geometric in-frame coordinate is not proof the renderer presents a sky phenomenon there. [S3 contract][s3contract] [Projection implementation][projection]

The body's reference to shafts crossing the sky is plausible, but its east–west arcs phrase is only a qualitative sky-sphere description. Parallel straight shafts project to straight image lines in the ideal rectilinear camera; their vanishing point can be outside the image. An out-of-frame vanishing point alone does not rule out visible rays. The rejection of A1 rests on its incorrect correspondence and unsupported shape, not on an assertion that rays cannot traverse the default view.

### Point 3: CSS apex, timetable position and visible Sun

**Supported for the declared analytic layout; native used geometry remains unmeasured.** The source publishes a mirrored timetable x, not a camera-projected antisolar direction. The fan apex is at padding-coordinate y `644.16`, which is `116.16` pixels below the padding box. The retained comparison now pairs each source paint with the same civil day, zone, minute, UTC, observer and physical Sun, rather than comparing unrelated examples.

Across those corresponding inputs, all 11,384 finite physical projections differ from the CSS apex; 23,164 queries are behind the camera and remain null. The minimum finite separation is `41.133585852` pixels across the four cameras. For the default camera it is `360.348861700` pixels. The reflected-corner convention has at least `56.874` pixels of horizontal separation from the actual fan x, independent of the synthetic arc-horizon y. These are computed source-target differences, not measured pixel offsets. [Correspondence receipt][correspondence]

**Further physical clarification:** reflecting an on-card point across the card center is a possible display convention, not the perspective projection of its angular antipode. If an angular ray is in front of a perspective camera, its negative is behind it. Consequently, A2 must name whether it implements a physical-camera construction or a decorative opposite-corner convention; it cannot call them geometrically equivalent.

### Point 4: gate

**The criticism of the elevation ramp is supported; the haze requirement in the body is not.** Holding weather factors fixed, `clamp(e/8)` rises from zero at the horizon and saturates at 8 degrees. It contains no decreasing low-Sun envelope. Broken mid-layer coverage and suppression by solid total overcast are sensible heuristic ingredients, but they are not a cloud-shadow/path model.

The humidity multiplier is `clamp(0.3 + 0.7*humid)`. It remains positive at zero humidity; `haze` is not a separate threshold in this expression. Thus §4.3(4)'s wording that the gate *requires haze* is factually incorrect. The [candidate S3 contract][s3contract] already describes this correctly. Lynch's clear-air tendency also cautions against treating additional haze as an unconditional physical requirement. [Lynch 1987][lynch]

The half-factor makes the **computed gate scalar** smaller than the crepuscular scalar. It does not prove a universal natural brightness ratio, nor does it compare final pixels from the two different presentations. Retain it as a display heuristic. The forced 0.64 publication bypasses natural eligibility and is diagnostic evidence only.

### Point 5: subtlety and the Lynch attribution

**Accept the pre-blur alpha arithmetic; withhold a perceptibility finding.** The measured analytic mask maximum is about `0.416629253`; multiplication by 0.12 and the natural/forced scalar caps gives approximately `0.009999102` and `0.031997127`. The forced cap is 3.2 times the natural cap, and can exceed a particular natural scene by more. These are source-level alpha bounds before the rest of native compositing. They are not measured luminance changes, contrast thresholds, or an A1-imperceptible finding. [S3 geometry instrument][s3test]

**Correct the citation wording.** Lynch describes enhanced visibility/contrast near the antisolar direction, not a general maximum of absolute brightness there. The paper distinguishes maximum intensity contrast near the Sun from maximum color contrast near the antisolar point. The body's word *brightest* must not be carried forward as an independently verified claim. [Lynch 1987][lynch]

A fan mostly clipped below the frame plausibly weakens the intended perspective cue, but this is an inference. Neither that inference nor an alpha estimate replaces S3-05b's native measurement and controls. This review does not declare A1 imperceptible or approve an increase in opacity.

### Point 6: gate C and recorded design intent

**The conflict is real and unresolved by physics alone.** The current AGENTS gate C includes anticrepuscular optics in its visible-corner-Sun registration requirement; the source/design convention retains the timetable-driven `--antix`. The independently repeated history supports that divergence, while the hide-list comment supplies no anticrepuscular-specific disposition rationale. A grouped hide rule proves a code action; it does not prove final owner acceptance. [History repeat][s3history] [AGENTS][agents]

The work order's G-C choices have distinct consequences:

| G-C choice | Physical assessment |
|---|---|
| G-C1, gate C governs | Requires an expressly designed A2 display convention and qualification. Opposite-corner registration must be labeled as stylization if it is not the physical antisolar geometry. |
| G-C2, approve a gate-text exception | Resolves only the process conflict. It does not turn the current timetable x into a physical azimuth or validate A1's gate and regular fan. |
| G-C3, retain the hidden presentation | Avoids introducing the unsupported presentation. It is consistent with recommending B while preserving the existing gate text and recording the conflict. |

The reviewer recommends B/G-C3 for consideration but records no owner choice, waiver, or approval of a gate-text amendment. A1 remains physically unsupported as-is. A2 is a possible further design/research path, not a qualified alternative supplied by this review. The present native comparison, visual panel, and owner-viewing obligations are not waived merely because B is recommended.

## 3. S4-R — independent physical assessment

### 3.1 What the current terms can represent

The [actual painter][painter] and [lighting hook][hook] support the proposed description. The hook's `facing` is the positive camera-ray/Sun cosine sampled at a cluster-copy center; it is not a surface-normal lighting cosine. Its tangent-gradient direction feeds `sCos`, a two-dimensional puff-offset selector. The rim then changes the RGB color of the whole puff. `_drawPuff` uses that same RGB at all radial stops while alpha changes. A lower outer alpha does not independently encode cloud particle optical depth or isolate a scattering source at a thin edge.

The vertical top/base coloring, warm color mix, broad solar rim, and separate lunar rim are therefore display approximations. They can suggest an illuminated body, but the current operation does not solve thick-cloud reflection/transmission or thin-edge single scattering. Bohren's cloud discussion supports the need to distinguish bulk multiple scattering from single-scattering arguments; it does not derive this cosine law. [Bohren 1987, pp. 526–527][bohren]

The defensible V0 description is **a sunward-face/lining display approximation, linear in the positive physical ray/Sun cosine and multiplied by a screen-side selector**. Do not call it Lambertian surface lighting, calibrated cloud photometry, or an active cloud HG phase function.

### 3.2 Cloud g, aerosol g and HG adequacy

The sky's `aerosolG=0.76` is an explicit atmospheric-model input, not an observation of the painted cloud particles. No equality between it and a future cloud parameter is required. The numeric 0.85 in the existing rim is a color-mix gain and likewise is not a measured asymmetry parameter. [Atmosphere implementation][atmosphere]

| Scientific question | Independently supported finding | Ruling for this candidate |
|---|---|---|
| Water-cloud g | Bohren p. 527 gives approximately 0.85 as a representative visible-water-droplet value in its illustrative cloud estimate. Slingo's abstract describes dependencies on droplet-size and cloud/spectral modeling inputs. [Bohren][bohren] [Slingo][slingo] | The g=0.85 sensitivity example is defensible when labeled representative. A universal 0.85–0.87 deck value is not established. |
| Ice-cloud g | Macke's abstract describes habit/aspect-ratio dependence and narrow features. Yang's author abstract and publisher-indexed Fig. 13 discussion describe size, habit, wavelength and roughness dependence, including a decrease of g with roughening. [Macke][macke] [Yang][yang] | The evidence does not establish a universal 0.74–0.80 interval or the exclusive statement that 0.76 can coincide only with ice. The painted high deck has no declared particle phase/habit. |
| One HG lobe | The mean cosine does not uniquely determine a phase function. Hansen and Travis show angular structure beyond a monotone forward lobe; PBRT explicitly documents the one-parameter limitation. [Hansen & Travis, pp. 534, 536–539][hansen] [PBRT §11.3][pbrt] | HG is a declared sensitivity/shape approximation. No retrieved evidence certifies the body's blanket adequacy claim for every angle at or above 3 degrees. |

The selected production parameters under V0 remain: **no new `g_low`, `g_mid`, `g_high`, theta cutoff, additive cap, or blend split.** This is not an implicit choice to reuse aerosol g.

### 3.3 S4-02 angle and sign ruling

Let `r` point from observer to the sampled cloud and `s` toward the Sun. Incoming and outgoing photon propagation directions at the cloud are approximately `-s` and `-r`; their dot product is `s·r`. Thus looking toward the Sun corresponds to forward scattering under the product's convention. PBRT uses another direction convention and correspondingly another denominator sign; copying that sign without transforming the directions would be wrong. [Hook][hook] [PBRT][pbrt]

The full signed dot product is required for the angular census. The clamped `facing` alone loses angles above 90 degrees. The offline evidence correctly retains both quantities. All 24 minima reproduce the body's rounded targets within `0.497592070` degrees, without changing its one-degree tolerance.

**The body says a mis-signed Sun vector must produce `theta_min ≈ 180 - theta`. That is correct for individual rays only if `theta` denotes the corresponding unflipped ray angle. It is not correct for band minima unless the right-hand angle is the original maximum.** For the same sampled domain:

```text
theta'(u) = acos(-cos(theta(u))) = 180 degrees - theta(u)
min_u theta'(u) = 180 degrees - max_u theta(u)
max_u theta'(u) = 180 degrees - min_u theta(u)
```

For example, Madinah November 14 at 07:30, low deck, has minimum `48.502407930` degrees and maximum `99.534078306` degrees. Its flipped minimum is `80.465921694` degrees, not `131.497592070` degrees. Across all 24 bands the false minimum-complement equation misses by `2.010389613` to `51.861555256` degrees; the correct extrema relation agrees within `2.85e-14` degrees. The retained per-ray complement error is at most `5.69e-14` degrees, and the sign mutation fails all original table targets. [S4 evidence][s4evidence]

This review **does not amend the issue body**. It identifies the wording defect and credits the correct census and sign discrimination, as implemented and explicitly documented. Any ledger credit for S4-02 must carry that interpretation; it must not claim the mathematically false minimum relation was demonstrated. No owner waiver is inferred.

### 3.4 Analytic thin-edge shape, support and controls

For a thin, singly scattering path with the phase density normalized over solid angle, the first-order source term has shape `incident irradiance * omega * P(theta) * tau`. Attenuation and higher scattering orders are neglected in that limit. The recorded oracle takes omega 1 and tau 0.001 or 0.01 as explicit examples; it does not infer optical depth from painted alpha. The independent recalculation agrees with every retained `omega*P*tau` value. [S4 evidence][s4evidence]

For the stated HG example,

```text
P(theta;g) = (1-g*g) / [4*pi*(1+g*g-2*g*cos(theta))^(3/2)]
H(theta;g) = P(theta;g) / P(0;g)
```

For positive g, `d(log P)/d(theta) = -3*g*sin(theta)/(1+g*g-2*g*cos(theta))`, so the analytic shape decreases on 0–180 degrees and has a positive tail. The smooth 15–25 degree window is nonnegative and non-increasing, with zero endpoint slopes; its product with H is compact and C1. These properties support the numerical grid for this stated function. A finite grid by itself would not prove them for an arbitrary supplied function.

The supplied shape oracle is not independent Mie or ice-crystal truth: it deliberately uses HG as the assumed example phase function. The reviewer can nevertheless reject violations of the work order's compact/monotone display requirement. Besides rerunning the existing tests, the reviewer evaluated `H*window + 0.2*exp(-((theta-20)/2)^2)*window`: it is exactly compact, but the assessor rejects its secondary increase with the sole finding `nonmonotone`. Untruncated HG separately yields the sole finding `noncompact`. The positive function passes. This isolates both rejection mechanisms without changing product or test code.

Compactness at 25 degrees is a **display-localization requirement**, not a physical boundary where cloud scattering ceases. H at 25 degrees remains about 0.154543 for g=0.76 and 0.043548 for g=0.85. Hansen and Travis's diffraction/scattering discussion does not supply this painter's universal 15/25 degree window. No such numerical cutoff is selected by this review. [Hansen & Travis][hansen]

Peak normalization also discards amplitude information. At 20 degrees the retained normalized weights differ by about 3.14, while their actual phase densities are about 0.582864 and 0.499540 per steradian. The normalization peaks differ (2.431534 versus 6.543037 per steradian). The weight ratio is not a measured threefold difference in cloud brightness. [S4 evidence][s4evidence]

### 3.5 Variant and cap rulings

The retained baseline contains 897 attempts and 884 actual gradient draws. Thirteen guard-rejected London summer attempts are disclosed rather than counted as rendered puffs. The coefficient mutation changes 51 executed rims and 51 gradient-color sets, with zero alpha changes and exact halving. Disabling the observer leaves the actual command stream, state and rain density unchanged. These are adequate source-observation controls for this research; they do not constitute a native RGB/alpha or obstruction-mask campaign. [S4 tool][s4tool] [S4 tests][s4test]

| Variant | Independent judgment |
|---|---|
| V1 | **Reject as a justified replacement.** In the five sampled November-Madinah/December-London scenes, the g=0.85 replacement retains only 0.815%–1.920% of the original summed rim weights; g=0.76 retains 3.731%–8.847%. It removes the broad display term without a model of the bulk illumination being removed. These percentages describe dimensionless weights, not perceived brightness. |
| V2 | **Not justified for selection by this evidence.** It preserves the current term and has zero addition in those five scenes. For g=0.85 it affects 41, 19 and 33 drawn puffs in the three summer/high-Sun scenes, with maximum additions about 0.060493, 0.014628 and 0.006974. The measurements establish algebraic changes, not a separately represented thin edge, a justified high-deck phase, the chosen window, or an appearance improvement. |
| V3 | **No supported split selected.** The illustrative quarter-HG blend retains roughly three quarters of the broad term in the low-Sun cases. That is another chosen suppression of the existing approximation. A globally applied blend is not automatically compact or a qualifying candidate simply because both weights are bounded. |
| V0 | **Sustain the recommendation.** Correcting the description and unsupported parameter assertions is justified; a physical correction from these particular color-only variants has not been established. This conclusion does not deny real forward scattering or rule out a differently justified future model. |

The arithmetic of the provisional V2 cap is correct in its **coupled physical domain**. Let `x = sunUp*max(0,sCos)`, `f = cos(theta)` within 25 degrees, and `w = H*window`. Then `delta = 0.25*w*x*(1-0.85*f*x)`. The exact maximizing x is `1/(1.7*f)` over that domain. For both studied g values, `w/f` cannot exceed its value 1 at zero angle; hence the global maximum delta is `0.25/3.4 = 0.073529411765`, at theta 0 and x `0.588235294118`. Total rim is maximized at theta 0 and x 1, giving `0.8875`. This independently supports the retained scan.

The 0.075 bound is not an independent-input bound if facing is allowed to contradict theta: for example, forcing facing 0 while theta is 0 could permit an addition of 0.25. The hook supplies the coupling used here. The checked arithmetic does not establish radiometric correctness or the owner's perceptual meaning of a small change. Thus cap 0.25 is **not selected for production**, despite its correct provisional bound.

### 3.6 Displayed-Sun question

The current hook uses the physical Sun, while the solar-registration code deliberately supports a decorative corner body. A narrow new physical-direction lobe could make that separation more perceptually conspicuous. Relocating it to the displayed body changes its modeled direction and needs an explicit presentation decision; leaving it physical needs the work order's S4-05b scene comparison if a candidate proceeds. [Solar-registration and cloud-lighting code][hook]

V0 selects neither a relocation nor a new lobe and introduces no new alignment claim. This review establishes the directional distinction from source. It does not report that any actual lining looks wrong or right to a native viewer.

## 4. Source verification and limits

Scientific sources were retrieved independently during this assessment. Relevant pages were rendered and visually read for Lynch, Bohren and Hansen–Travis; a web screenshot placeholder alone was not treated as inspection.

| Source | Retrieval and checked scope | Limit |
|---|---|---|
| Lynch, 1987, JOSA A 4, 609–611, DOI 10.1364/JOSAA.4.000609 | Publisher bibliography and abstract, followed by the author-hosted three-page PDF; pp. 609 and 611 visually checked, including all six observational properties and their interpretation. PDF SHA-256 `a6e309bbb012d5fc7c3a9389ccf91e533689c78ea9bb18d51d878aa1a7923e66`. | The publisher article link did not expose the full paper, but the author's PDF did. The paper's contrast wording is distinguished from brightness. |
| Bohren, 1987, AJP 55, 524–533, DOI 10.1119/1.15109 | Full paper PDF; pp. 526–527 visually inspected, including the representative g=0.85 statement and multiple-scattering treatment. PDF SHA-256 `801201176eca717af509f9454ab818a163afb9161939d780d1b9f88a87445c11`. | Its thin-edge color passage discusses iridescence. It is not calibration of this silver-lining color mix. |
| Hansen & Travis, 1974, Space Science Reviews 16, 527–610, DOI 10.1007/BF00168069 | NASA bibliography and full scanned PDF; pp. 534, 536–539 visually inspected, including phase normalization, mean cosine, diffraction and other angular features. PDF SHA-256 `2da8cd122c9e1be88d73afc92a7555ad3f66d3e80a25d4d4f05a12d87d319267`. | No numeric cloud-deck assignment or universal painter cutoff is inferred. Their phase function normalization uses a 4-pi convention; the tool explicitly uses per-steradian density. |
| Slingo, 1989, JAS 46, 1419–1427 | Official publisher-indexed abstract and bibliographic identity. | Full-paper coefficients were not inspected or certified. |
| Macke, Mueller & Raschke, 1996, JAS 53, 2813–2825 | Official publisher-indexed abstract. | No universal g range extracted; the publisher's volume 53 is used. |
| Yang et al., 2013, JAS 70, 330–347, DOI 10.1175/JAS-D-12-039.1 | NASA author abstract and official publisher-indexed §3/Fig. 13 discussion. | No single high-deck g inferred. |
| PBRT, 4th ed., §11.3 | Authors' published phase-function documentation and code. | Used for convention and model-parameter explanation, not cloud microphysical calibration. |
| Lynch & Livingston, 2001, second edition | Bibliography independently corroborated in the Isaac Newton Group institutional catalog. | Relevant book pages were not available. No physical or quantitative conclusion rests on unseen book content. |

Primary-source links: [Lynch publisher][lynch-publisher], [Lynch author-hosted paper][lynch], [Bohren full paper][bohren], [Hansen–Travis NASA record][hansen-record] and [paper][hansen], [Slingo][slingo], [Macke][macke], [Yang publisher][yang] and [NASA author abstract][yang-nasa], [PBRT][pbrt]. Book bibliography only: [institutional catalog][book].

## 5. Corrections, residuals and handoff

The governing body is preserved. Its haze-requirement statement, absolute-brightness attribution, universal cloud-g/ice exclusivity claims, blanket HG adequacy above 3 degrees, and minimum-angle sign shorthand must not be repeated as verified findings. The reviewed S3/S4 research already corrects several of these; this ruling explicitly resolves the remaining scientific interpretation. The current source's historical comments are not themselves a physical proof.

The physical recommendation is **B for S3 and V0 for S4**. Proposed choices remain proposed until the appropriate owner record exists. This report supplies no owner adoption, no claim of comparable native viewing, no ≥5-judge panel, no final disposition acceptance, no merge, and no delivery readback. It neither waives the unresolved S3 comparison/viewing path nor invents V2/V3 candidate gates as completed for a V0 research exit.

The independent full-tool-candidate assessment, full registered-population verification, and any later integration/delivery certification remain separate records. Reuse of this review requires the same scientific inputs or an explicit evaluation of their changes; the subject commit alone is insufficient to identify these uncommitted tools/documents/evidence.

## 6. Exact assessed file identities

All hashes below are SHA-256 of exact repository bytes at final assessment. The issue-body hash is stated in §1. Historical document identities are transitively bound by the exact history-receipt hash, and were individually checked against the named pinned Git revision. The S3 receipt's own normalized-text hashes retain their documented CRLF convention; this table uses raw file bytes.

| Repository file | SHA-256 |
|---|---|
| `AGENTS.md` | `ef61d38a5513ebff556b33fbd1e82884216fe622186e40a4186dd89d7563759d` |
| `docs/real-sky/evidence/R003C/offline-closure-20261202/r003c-s4-evidence.json` | `90882149644d724289721a1070433f096d11e7c7980a9a1a74b2f00ada531e2b` |
| `docs/real-sky/evidence/R003C/offline-closure-20261202/r003c-s4-replay.json` | `fd8f861749b2e299a5de864e04588c46b0e036fee8bf1f71370849bcf8be16ee` |
| `docs/real-sky/evidence/R003C/offline-closure-20261202/r003c-s4-tests.tap` | `2b76429ac61b62cf70bcb082800ee91e8e593161e43fb0fc03ec855cb222bb60` |
| `docs/real-sky/evidence/R003C/offline-closure-20261202/r003c-s4-validation.md` | `d32e59618e7cdbd2cca60ed95593c7a9b5ce8d08840dd8a47cf7fd7cbb9379c9` |
| `docs/real-sky/evidence/R003C/s3-correspondence.json` | `ebbfb5a12612fe2ab3c0d160f3ce4dad6d6eca493ab60ed4ad9fe41ca2343b8f` |
| `docs/real-sky/evidence/R003C/s3-history-repeat.json` | `c44f7bf07b9e90d949e4cf8491a472a55f84f9c5617a4d0bf56287394cf0f58c` |
| `docs/real-sky/evidence/R003C/s3-offline-geometry-verification.json` | `f73a51a01037d4c71137a2c7a4cb100bed9db8a6c1af7b7b97c8860f275a8da0` |
| `docs/state-contracts/R003C-S3-history.md` | `95346226486d8c88e4662a87c496da8b052af6c53d0546d1423186c5b31752ec` |
| `docs/state-contracts/R003C-S3.md` | `a10073abf8f627bd785b92bb207a230cf14b6d8ea0aff917b061ccf05dca5dc5` |
| `docs/state-contracts/R003C-S4-research.md` | `6bbbb986c61b845130061ee42eda9c40e2cbc39470e1246a04434a262f947c82` |
| `docs/state-contracts/R003C-S4.md` | `f5876fb41f2dbdfb79408b0769eb64385e00a5863d8b1d4664b529e60ac05819` |
| `real-sky/core/src/astronomy.mjs` | `491c39dfc4ca12caeec3cc782d8658486f8b41d5ed543daf7e550a8ae7dffff4` |
| `real-sky/core/src/atmosphere.mjs` | `0d1f5a2c80cee47f23d6bd9ae619f003a720aba91a380d077dc84f46165aa54b` |
| `real-sky/core/src/catalogue.mjs` | `94039a57ec47ba3a610c1090b92db325b1e8f8dfa9abef0c3ef2a9fb2faf4651` |
| `real-sky/core/src/diffuse-binding.mjs` | `4f5cec34192c8d767d569e2acf2692974fa6d9b46a7dccaf4fa117b84f938847` |
| `real-sky/core/src/diffuse-map.mjs` | `b7700bd0c21412f2a61896ca8174d547de7ce3ff475bbd9fc5c935179ab320e4` |
| `real-sky/core/src/diffuse-transport.mjs` | `cb1542f765de523bbf690d7a7b1e8f68bb871bd6a0a86338390d15c4ef85f60c` |
| `real-sky/core/src/optics.mjs` | `e37c5ae9a4a415d8fecf849cc252abd4267dfeb2e10de395a45a423bab287007` |
| `real-sky/core/src/photometry.mjs` | `c8ae1c83a4fea1511dbd8ce99eb39e8cbfcf6d7745547fffc0258eb1b051d1c1` |
| `real-sky/core/src/physical-sky-renderer.mjs` | `dba25c04f0d1fa65d660fb12dd8d000b7822c38575d6d5efe676441c34da228a` |
| `real-sky/core/src/projection.mjs` | `d76857e2b12889f2848a62861aab4c089cf86fce1559a343036e096765438343` |
| `real-sky/core/src/registered-starlight.mjs` | `002756be1f560b9453505fb4ad0b0206897ce1d354e9ed9d74de6412d2d55366` |
| `real-sky/core/src/renderer.mjs` | `173283b65c4b89cd1c85067131183ad2a306199850f41ae070ede463de5add6b` |
| `real-sky/core/src/sha256.mjs` | `6888c4de48f19a3e7a7380d1c7e846dd4e70f08ce656cc82f1c5bfedcc00c4d8` |
| `real-sky/core/src/sky-background.mjs` | `7001d7cc8c68a24ea8320205bfbe297526a4e75abcc06d4f25c3ed2ca56ba6bf` |
| `real-sky/core/src/sky-state.mjs` | `4f3187db2fb967cb09c3a6a261c0fd351b5afbb9e195d7dbb3da473e0b2f2ab7` |
| `real-sky/core/src/spectral-tables.mjs` | `294dbc1e815a47883aa31c66ef22c2191a31646dfc029e79925e581c7511672a` |
| `real-sky/core/src/spectral.mjs` | `4fcda07d1fc5a210d7d748a4c33518ed3068dbbf25eacf7415fa10abaad14489` |
| `real-sky/core/src/time-scales.mjs` | `2c02d0edfff55973b7ea6fe393d9ec3c7107dce99218b98dc84ad5d6606aeb0b` |
| `real-sky/core/src/visibility.mjs` | `6434a518da871470e007869f64ca42283cb4f79c2816c5763569004ac9aebf61` |
| `real-sky/native-contract.mjs` | `571d5ae80de8917cbc981b8ed0aeb1f05458a21a634b619e026799a084514092` |
| `real-sky/native-host-hooks.js` | `a2cdc9f979ad0387cfed68a6ab6224842d525059c079ebdbf1ac9f2b5518f752` |
| `real-sky/native-preview.mjs` | `e4f70bd5935b31ffd56deff017e854b0afcd192f8937090b8140773af61fce0f` |
| `src/native/config.js` | `685bb0f001502dc9f1afbf03b4eb173a8a5b4aaf35f4b85c16e1565a1335159f` |
| `src/native/index.html` | `a9545ee8b9a1d1c71422642c0cef9893047f8c9c7ba6c55fbae71d857278afce` |
| `tests/native-inline-runtime.cjs` | `f73ee21f6e745f0e4a60ea8732caaefa5e2e367be1048affba5abed81258c5db` |
| `tests/native-script-contract.js` | `89347ec1721038b2b7ec8a048a28e467f9858af49551da8bd1c6f58773328fca` |
| `tests/r001d-harness.cjs` | `7c83c45ed757bdf7e5ae72cf0992a2aeeedbef65bf407e1a88b929deef44cf32` |
| `tests/r003c-anticrep-geometry.mjs` | `3ff85bea83267edb76b83e62e0931acdebb100f7780ac0d45e8bcb23cde824f8` |
| `tests/r003c-s4-measure.test.mjs` | `83013a7caca199b40d1aaeda061b38fd1af7892ceee1a7a4a9ae061421af3dca` |
| `tests/weather-no-timetable-fixture.cjs` | `a26b75bd596fc1cd9aff55ef3ee7c44defd4d3b848905bf04eeb309df6d0477f` |
| `tools/build_native.py` | `dc1d1064add9725a4a19bc34e51c72c8f9472d62e5a5d536a7b84a1bc8d70701` |
| `tools/qa/r003c_s3_geometry.mjs` | `0d477bcd38667641f153151173a2da8e652d179e748874879cbbb52039c9e912` |
| `tools/qa/r003c_s4_measure.mjs` | `afb097c7bd2c87a62360eec8a6c5fb1be5993fb346fb061e0853991a70150743` |

[agents]: ../../../../../AGENTS.md
[s3contract]: ../../../../state-contracts/R003C-S3.md
[s3history]: ../../../../state-contracts/R003C-S3-history.md
[correspondence]: ../s3-correspondence.json
[s3test]: ../../../../../tests/r003c-anticrep-geometry.mjs
[projection]: ../../../../../real-sky/core/src/projection.mjs
[painter]: ../../../../../src/native/index.html
[hook]: ../../../../../real-sky/native-preview.mjs
[atmosphere]: ../../../../../real-sky/core/src/atmosphere.mjs
[s4evidence]: r003c-s4-evidence.json
[s4tool]: ../../../../../tools/qa/r003c_s4_measure.mjs
[s4test]: ../../../../../tests/r003c-s4-measure.test.mjs
[lynch-publisher]: https://opg.optica.org/josaa/abstract.cfm?uri=josaa-4-3-609
[lynch]: http://www.thulescientific.com/Lynch_Sunbeams.PDF
[bohren]: https://www.patarnott.com/atms749/pdf/BohrenMultipleScattOpus.pdf
[hansen-record]: https://www.giss.nasa.gov/pubs/abs/ha09500o.html
[hansen]: https://www.giss.nasa.gov/pubs/docs/1974/1974_Hansen_ha09500o.pdf
[slingo]: https://journals.ametsoc.org/view/journals/atsc/46/10/1520-0469_1989_046_1419_agpfts_2_0_co_2.xml
[macke]: https://journals.ametsoc.org/view/journals/atsc/53/19/1520-0469_1996_053_2813_sspoai_2_0_co_2.xml
[yang]: https://journals.ametsoc.org/view/journals/atsc/70/1/jas-d-12-039.1.xml
[yang-nasa]: https://www.giss.nasa.gov/pubs/abs/ya07100h.html
[pbrt]: https://www.pbr-book.org/4ed/Volume_Scattering/Phase_Functions
[book]: https://astro.ing.iac.es/library/showentry.php?entryflag=book&refnr=4537
