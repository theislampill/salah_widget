# Related boundaries in the inspected colour and presentation paths

Source identity for every line reference: `004339e4741a4478c49dc963489f4ad50f3cf20d`. Read-only inventory; no repair authority or browser visibility claim is implied. This distinguishes literal nonzero-at-gate operations, related state replacements, intentional geometry and continuous controls. It is not a universal audit of every branch in the repository.

## Nonzero or potentially unequal branch limits

| File:line | Mechanism | Evidence and qualification |
|---|---|---|
| `real-sky/native-preview.mjs:227–238` | Red/blue threshold activates full RGB pull toward the twilight reference | Confirmed primary defect; shared with refined via `native-host.mjs:245–264`; measured in `numerical/results.json`. |
| `real-sky/core/src/sky-background.mjs:75–76,85–86`; `real-sky/core/src/spectral.mjs:23,38–42` | A fitted B−V outside the supported continuum falls back wholesale to a 6500 K spectrum | Independently reproduced: the excess-twilight B−V crosses the 200000 K support at Sun −14.883602563666°. Y-normalized RGB changes from approximately (0.6703,0.9774,2.1950) to (1.0432,0.9836,1.0352). This is later twilight, separate from the current repair; core authority is reserved. See `other-boundary-probes.json`. |
| `real-sky/native-preview.mjs:45,49,62–63` | Solar registration target must lie strictly inside the card, but correction need not vanish at that target boundary | Synthetic Sun +30°, az 180°, target y 100: moving x from 0 to 10⁻⁹ changes sampled gain 1→34.388. The default target stays inside; this is a conditional boundary, not a reported twilight occurrence. |
| `src/native/index.html:3392` | `moonStrength>0.01` activates a finite RGB mix | Literal pattern in the legacy gradient; broad CSS sky is suppressed by generated `real-sky/native-sky.css:4,11`. Do not misattribute a live canvas seam to it. |
| `src/native/index.html:3420` | `moonObject>0.05` replaces the clear-sky accent with a lunar palette | Palette targets need not meet. Typed CSS transitions at 48–49 may soften the final UI change; browser output not tested. |
| `src/native/index.html:3270–3273` | Eligibility depends on `moonUp*darkness*phaseVis`, while ensuing wash/glow omit some vanishing factors | Source target can jump at eligibility. Native group opacity and hidden layers can conceal the effect; no final-pixel claim. |
| `src/native/index.html:3464–3466,3478` | Moon optics gate on eligibility, while `moonLume` omits phaseVis | Nonzero target possible at the near-new eligibility boundary. Different owner from atmospheric chroma. |
| `src/native/index.html:3217–3220,3235–3236` and CSS 75 | At Sun 40°, remove sampled custom Sun gradient and use a different CSS stop interpolation | Profiles are not equal by construction even though a preceding blend weight vanishes. A small representation-boundary risk; final browser colour/blur not measured. |
| `real-sky/native-cloud-transfer.mjs:28–30` | Exact alpha 0 bypasses inverse-map saturation cap used for any positive alpha | Synthetic base 20, E 1: returned linear 20→11.783502 at alpha 10⁻¹², but both encode 255. Internal saturated-value discontinuity, not an output seam in this control. |

## Related state replacements and discrete physical boundaries

| File:line | Boundary | Interpretation |
|---|---|---|
| `real-sky/native-host.mjs:119–129,164–175`; `real-sky/native-sky.css:6`; `native-preview-host.mjs:133–138` | Immediate preview/refined visible-owner replacement, without a crossfade | Different mechanism: the admitted images need not match. The matched-UTC atmosphere comparison shows up to 9 codes where limiter support differs, versus ≤2 with the limiter disabled. Full foreground/compositor handoff remains unobserved. |
| `real-sky/native-preview.mjs:348–349`; `native-preview-host.mjs:201–203` | At abs(timeScale)>10, change preview grid and raster to 12×20/65×106, then upsample | Deliberate quality-tier replacement; not the normal 1× seam. Do not fix this by silently changing the tier policy. |
| `real-sky/core/src/sky-background.mjs:49,61–62` | Finite quadrature samples enter/leave Earth shadow as a binary gate | Individual nonzero sample contributions can switch out. A discretized physical shadow, distinct from the large presentation discontinuity; not a copied-core repair commission. |
| `real-sky/core/src/registered-starlight.mjs:57–58`; `diffuse-transport.mjs:68–76` | With estimates forbidden, a finite diffuse result can become unsupported across the estimated-fraction gate | Evidence-admission policy, not a chroma correction. Native defaults permit estimates. Smoothing unsupported evidence into validity would be wrong. |
| `sky-background.mjs:41,58,89`; `atmosphere.mjs:29`; `spectral.mjs:52`; `physical-sky-renderer.mjs:63`; `diffuse-transport.mjs:37–42,63–64` under `real-sky/core/src/` | Ground/horizon and physical occultation | Intentional removals of light. Boundary antialiasing/sampling can matter, but a branch alone is not a defect. |

The `Sun<-20°` short-circuit is not classified as another demonstrated finite colour jump: the inspected default-atmosphere comparison had zero single-scattered solar output on both sides. It remains outside this −3…−9° diagnosis.

## Nearby controls that meet at their boundary

- Solar highlight shoulder, `native-preview.mjs:208–215`: `K+e/(1+e/H)` equals Y at e=0 and removed light tends to 0; the −3° activation weight also vanishes.
- White-point gain activation, `native-preview.mjs:333–338`: smoothstep tends to 0 at +10°, gains tend to 1.
- Daytime registration release, `native-preview.mjs:62–63`: weight tends to 0 at +10°; the target/card gate above is a separate problem.
- Exposure crossover, `native-preview.mjs:193`: `max(m,sqrt(mR))` has matching values at m=R; derivative kink only.
- Luminance mapping/gamut scaling, `native-preview.mjs:243–266`: continuous exponential and common RGB normalization over the admitted domain. Ordinary derivative changes and rounding do not establish this defect.
- Lunar shoulder, `native-preview.mjs:86,107,426`: identity and the soft shoulder meet in value and first derivative.
- Empirical twilight addition, `core/src/sky-background.mjs:86`: `max(0,empirical-singleScatterY)` vanishes at its gate.
- Ordinary foreground alpha joins and cloud-mask breakpoints, `native-composition.mjs:16,85–86`: correction vanishes with alpha, mask endpoints meet. Saturated internal inverse mapping is qualified separately above.
- Standard sRGB rounded knee, `core/src/photometry.mjs:53–54`: about −0.000007272 output codes forward and 2.33×10⁻⁹ linear inverse, far below this defect's measured size. Exact byte quantization remains a separate expected discontinuity.

## Audit attribution and limits

A delegated source auditor inspected the requested paths independently and returned this inventory; the primary analyst inspected the relevant source and independently reran the spectral, target-boundary, cloud-saturation and sRGB probes retained in JSON. The review is model analysis, not a human visual panel or a full-browser run. These findings do not authorize changes to neighbouring owners, copied core or accepted policy.

## Later spectral measurement

The separate [spectral-fallback draft](SPECTRAL-FALLBACK.md) quantifies the second boundary using the full native display map and a continuous causal control. The approximately one-code whole-field output change is distinct from the earlier curved chroma seam. No copied-core repair is selected or included.
