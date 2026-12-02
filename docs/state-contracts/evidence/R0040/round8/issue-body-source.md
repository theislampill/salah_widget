**RLGWO R0040** (repository `theislampill/salah_widget`). It originates in the owner's precipitation finding of
2026-11-15 and the owner's direction, feedback and clarification of 2026-11-15/16 (quoted in §A.3). It is a research,
correction and qualification work order. **It selects no renderer. On present evidence no prototype has qualified.**
Production adoption of any rain depiction is a later, separately gated phase (§J).

**Two evidence warnings, stated plainly.** (1) The prototype clips behind every earlier legibility statement — that
M2 was "the most legible", that heavy rain was "unmistakable", the light/moderate separability, the 5–10 % clock-band
contrast loss and the five-axis verdicts of the research records — were rendered with an **undeclared effective gain
up to 755× per texture stroke** (M2/M5 heavy rain), up to ×29 near the Sun and ×1.74 from a line-width floor, not the
declared G = 100 (§C.4). Those statements describe a stronger, undeclared depiction; they do not qualify the declared
convention and are superseded until re-measured on the declared-gain pack (§C.1). (2) The first 90-clip blind pack is
**invalid as a recognition test** (scene fixtures differed per regime) and is **preserved unmodified** with its
limitation note (§C.1).

| Field | Value |
|---|---|
| Classification | (1) Corrections of proven defects (§B.1), each behind a failing-on-main control and a declared, reviewed target (§D.5). (2) Qualified prototyping of a small set of candidate families (§E) under one declared depiction convention, judged on five separate axes, including a human evaluation no AI judgment may replace. (3) Owner decision gates (§J), none with a default that proceeds on silence. |
| Priority | Medium-high. `AGENTS.md` gate H ("Rain/lightning originate from cloud systems and vary by weather type/intensity") is not met for intensity; night streaks are an invented light; the live gate collapses an unavailable amount into zero. No prayer-correctness constraint is involved. |
| Baseline | `main` `47faae32b21e08adc8928f139f0c5387c7316e71`; `S:Lnn` = `src/native/index.html` line `nn` there. Research evidence: published branch `claude/precipitation-presentation-eval-20261115` at `19dc5eb06f2ccb5d97999c183507c52d19501661` (`E:` below = a path at that commit); commit `7ceaea74` (`tools/qa/precip_r0040_calc.py`) is on origin; commit `4029d2f6` (declared-gain overrides `tools/qa/precip_declared_gain.json`, moonless block, pack builder) is published on that branch (pushed 2026-11-16) and the declared-gain pack depends on it. |
| Evidence class | **Demonstrated** (source + native measurement): §B.1. **Demonstrated — model-parameterised**: the depictability arithmetic of §C.3 (relations verified, parameters stated, script cited). **Hypothesis**: every candidate's naturalness and recognisability, and the cause of the "hatching" impression (§C.5). No human test has been run. |
| Machines | ISM-SKY-004 ([L1720](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/IMPLICIT_STATES.md#L1720)), ISM-SKY-032 ([L2534](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/IMPLICIT_STATES.md#L2534)), ISM-WX-002 ([L775](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/IMPLICIT_STATES.md#L775)), ISM-SKY-003 ([L1651](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/IMPLICIT_STATES.md#L1651); read-only: cloud motion unchanged). |
| Canonical owners | `src/native/index.html` (rain CSS L236–L277, `buildWeather` L2487, `gateWeatherCode` L2855, `tieRainToClouds` L3125, `rainOp` L3443, `rainSlant` L3469, weather decision L1945–L1960); any new authored rain module (phase 4 only); `tests/*`; `IMPLICIT_STATES.md`; `docs/state-contracts/R0040.md`; `DESIGN.md` weather passages; `AGENTS.md` gate H wording only if the owner amends it. Generated files rebuilt, never hand-edited. |
| Authorisation | Filing authorises nothing further. Each phase (§F), any production change, each gate (§J), merge to `main` (= GitHub Pages deploy), delivery readback and closure each need the owner's separate commission or decision. |

## A. Obligation, scope, non-goals and hard boundaries

### A.1 Obligation

0. Phase 0: secure the evidence (§C.1 custody).
1. Phase 1: correct the defects of §B.1 against declared targets (§D.5), each behind its failing-on-main control,
   without choosing a new depiction; gates G-3, G-5, G-5b, G-6, G-8 and G-11a–c are decided first.
2. Phase 2: build the instruments — fixture-controlled real-time capture in three engines with one time reference,
   the human evaluation protocol including a moonless-night block, five-axis reporting, the parameter-class check.
3. Phase 3: re-develop and qualify the candidate families of §E under one declared convention (G-1); run the human
   evaluation with people (G-12); report "no family qualifies" if that is the result.
4. Phase 4 (separate commission): carry out only what the owner decides under G-10.

### A.2 Non-goals

Snow (§H.3); cloud motion and its camera awareness (issue 124, §H.2); lightning policy; the R002F expiry contract and
its A2 candidate (coordinated, never modified from here, §H.1); aerosol optical depth and the visibility mapping
(R003E); refined-sky identity (R0034); Sun body attenuation (§H.4); any new provider field, request or radar use;
card geometry, glass, header, footer, typography, Sun or Moon physics.

### A.3 Owner texts (binding; verbatim)

Finding, 2026-11-15:

> In the native-size comparisons, light, moderate and heavy rainfall remain insufficiently differentiated. The
> combined prototype is especially subdued: rain becomes difficult to perceive, and the environment still does not
> convincingly communicate distinct precipitation regimes.

> Distinguish drizzle, light steady rain, moderate rain, heavy rain and scattered showers through their actual
> physical and visual characteristics. Intensity must not be represented merely by changing the speed or opacity of
> otherwise identical particles.

> Rain should appear to inhabit the atmosphere rather than being composited as a faint overlay. However, do not
> compensate with arbitrary fog, global dimming, exaggerated streaks or invented atmospheric scattering.

> **I authorize further controlled research and prototype comparison, not production adoption.**

Direction, 2026-11-15:

> **Do not authorize newly emitted rain particles from an expired weather record.** However, investigate whether
> already-emitted droplets can complete physically plausible, bounded trajectories rather than disappearing
> unnaturally in one frame.

> An unavailable precipitation amount is **not equivalent to measured or modeled zero precipitation**.

> If an eligible current weather model reports a rain category but its quantitative precipitation field is
> unavailable, the category may remain presented as a clearly identified **model estimate**, with the amount
> explicitly unavailable.

> Equally, the categorical condition must not automatically authorize quantitatively unsupported particle intensity
> or imply that rain was directly observed.

> Streak orientation must follow the actual camera projection and wind convention, with tests across opposing wind
> directions and different camera orientations.

> Do not introduce arbitrary nighttime illumination, global fog, unqualified atmospheric extinction or an
> unsupported precipitation rate simply to improve visibility.

Feedback, 2026-11-16:

> Importantly, do not classify physically justified invisibility as an automatic failure. Drizzle and moonless-night
> precipitation may legitimately be invisible at this scale and illumination. Do not invent lighting, increase
> unsupported rainfall rates or force contrast simply to satisfy recognition.

> Return a comparison that separates physical correctness, perceptual naturalness, regime recognition, compositional
> coherence and performance.
> No model is selected. If none qualifies, report that plainly. I prefer a truthful, restrained atmosphere over
> conspicuous artificial rain.

Clarification, 2026-11-16:

> If human evaluation is unavailable, leave that acceptance requirement outstanding rather than substituting an AI
> judgment.

> Immediate withdrawal remains the current permitted behaviour. Bounded in-flight completion remains a research
> alternative requiring an explicit owner amendment. Neither should be declared accepted on the present evidence.

> Do not conceal arbitrary contrast enhancement inside a supposedly physical parameterization.

Issue 96 hard constraint and the A2 conditions ([issue 96](https://github.com/theislampill/salah_widget/issues/96);
[comment 6901664735](https://github.com/theislampill/salah_widget/issues/96#issuecomment-6901664735)):

> A record whose source or receipt age leaves 0…900 000 ms (inclusive) must not drive the header, clouds, particles
> or optics for a single frame.

> 8. Any remaining conflict between animated precipitation and the prohibition on representing expired weather must
> be disclosed and resolved explicitly, not hidden through terminology.

The same comment affirms gate B1 (a bounded hold of the atmospheric presentation) as a deliberate amendment of that
constraint; it does not extend to particles, which the A2 candidate withdraws in the expiry frame.

### A.4 Hard boundaries

- **No unsupported intensity and no implied observation.** Particles, any rate-dependent element (rate-scaled veil,
  rate-scaled streaks) or any wording that states a rate or an observation require an admitted supporting quantity.
  A rain **category** from an eligible current model may be presented as a labelled model estimate with the amount
  stated as unavailable (owner ruling); how it looks is G-5.
- No invented light (a drop refracts its environment; it emits nothing).
- No global fog or dimming; extinction only from the computed σ(R) over a declared path, separate from R003E.
- 325×530 geometry, glass, header, footer, typography, prayer hierarchy unchanged; readability within G-7.
- Reduced motion honoured; no network request added; every browser harness routes all requests before any page
  exists and fails on any non-loopback escape.

## B. Problem

### B.1 Proven defects (demonstrated; RED controls in §G)

| ID | Defect | Source |
|---|---|---|
| D-1 | Fixed overlay of 32 drops, built once, no randomness: each falls in the same column forever; 13 of 32 repeat every 4.2 s | [S:L2487–L2493](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L2487-L2493) |
| D-2 | Intensity by opacity only: count, length 12–21 px, width 1.5 px, speed (0.60–0.92 s per 132 px) identical for every class and rate | [S:L236](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L236), [S:L250](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L250), [S:L3443](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L3443) |
| D-3 | `rainOp` maps the raw interval amount (mm per interval) while the label shows mm/h | [S:L3443](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L3443), [S:L1921](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L1921) |
| D-4 | Lean sign opposite to cloud drift: `windX = −sin θ`, slant `+windX·…`; at az 180° screen-right is west, so a west wind must lean streaks toward screen-LEFT like the clouds | [S:L3469](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L3469), [S:L3030](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L3030), [S:L1817](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L1817) |
| D-5 | Lean identical for drizzle and downpour; ramp saturates at 14 m/s | [S:L3469](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L3469), [S:L1816–L1817](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L1816-L1817) |
| D-6 | Gust admitted and normalised, read by nothing | [S:L1816](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L1816) |
| D-7 | Streaks translated, never rotated: vertical sticks moving diagonally | [S:L250](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L250) |
| D-8 | Dead CSS: drizzle `.85s` and thunder `.4s` lose to inline durations; drizzle `opacity:.6` loses to the keyframe | [S:L273–L274](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L273-L274) |
| D-9 | Reduced motion freezes 32 streaks in a row at the deck base at default opacity | [S:L164](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L164) |
| D-10 | Invented light: fixed pale `#b9dcf5` streaks at moonless night and twilight | [S:L236](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L236) |
| D-11 | Live gate: an UNAVAILABLE amount takes the same branch as ZERO (`!has`); `renderCode` stays the raw code, so label, icon and class look remain while the note reads "→ overcast"; the SIM lane cannot express "unavailable" (`defP`) and turns zero into the cover class | [S:L2855–L2868](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L2855-L2868), [S:L1945–L1960](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L1945-L1960), [S:L4047](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L4047) |
| D-12 | Sun body radiance ignores cloud and rain; the per-class ray transmittance orders rain 0.40 above overcast 0.35 | [S:L3161](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L3161), [S:L3179](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/src/native/index.html#L3179) |

D-11's defect is the collapse and the incoherent label, not the presentation of a category as such. D-12 is recorded
only; it belongs to a Sun work order (§H.4).

### B.2 Visual shortcomings and B.3 why protections fail

Rain reads as a canned overlay; regimes poorly differentiated; no rate-dependent visibility; no gust or sheet
structure; showers (codes 80–82) share the rain class; the admitted `rain` and `showers` fields are unread. The tests
([`r0024-particle-origin`](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/tests/r0024-particle-origin.test.cjs),
[`weather-effects-contract`](https://github.com/theislampill/salah_widget/blob/47faae32b21e08adc8928f139f0c5387c7316e71/tests/weather-effects-contract.test.cjs))
pin presence, the 0.16 column gate, permission and withdrawal — not appearance, rate, lean or reduced motion; gate H has
no executable check; ISM-SKY-004 records presence and gating only.

## C. Evidence and research foundation

### C.1 Research evidence and custody

Published (pinned): the presentation evaluation `E:docs/audit/precipitation-presentation-20261115/README.md`; the model
comparison, revision 2 `E:docs/audit/precipitation-presentation-20261115/models/README.md` and its metrics
`E:…/models/models-summary-rev2.json` (expiry timing, convention sweep, layer separation, contrast, cost); the
harness `E:tools/qa/precip_eval_lib.cjs` (network guard), `E:tools/qa/precip_models_capture.cjs`,
`E:tools/qa/precip_models.js` (prototypes, parameter object `P`), `E:tools/qa/precip_models_post.py`,
`E:tools/qa/precip_models_geom.js` and `E:tests/precip-eval-direction.test.cjs`. Local, to be published:
`tools/qa/precip_r0040_calc.py` (commit `7ceaea74`). Permalinks:
`https://github.com/theislampill/salah_widget/blob/19dc5eb06f2ccb5d97999c183507c52d19501661/<path>`.

**Untracked only** (the owner's working folder `plans/precipitation-evidence/models/`, not in git): all clips and three
packs, each with its key in a separate folder (manifest = sha256 of the sorted per-file hashes):

| Pack | Status | Manifest / key sha256 |
|---|---|---|
| `blind-pack/` (90 clips + `LIMITATION.md`) | **invalid** as a recognition test (scene confound); preserved unmodified | `73138cb4…6edf67` / `62a91be3…11231` |
| `blind-pack-controlled/` (144 clips + `SUPERSEDED.md`) | scene-controlled but rendered with the undeclared gain; superseded, kept | `563cdac2…c4eb62` / `4bfabf5d…b7559` |
| `blind-pack-controlled-declared-gain/` (180 clips) | **current**: declared convention only (G = 100; Sun and Moon kernels 0; no stroke rescale; no width floor; frustum factor 0.4505); five held-scene blocks — day calm, day windy, twilight, moonlit night, **moonless night** — × 6 conditions incl. a no-rain control × 6 presentations | `4da9a3b0…1664d3` / `06c33cc2…63babe` |

The human test protocol (`HUMAN-TEST-PROTOCOL.md`) refers to the current pack. No human test has been run.

**Limits of the current pack (it is a proxy, not the test material).** Its clips are a **second lossy encoding**: real-time
screencasts at 36–60 fps (1/60 s streaks) were resampled to 25 fps and encoded as WebP quality 80, and the 3 s clips were
cut from those and re-encoded (WebP quality 85). That conflicts with §E's display-rate requirement: fine, short streaks
are dropped or smeared and motion is sub-sampled. **R40-H1 and R40-H2 cannot be discharged on this pack**; a lossless
display-rate pack must be generated first (row R40-L1, NOT RUN). The no-rain control and the applied parameters are
**author-asserted** (recorded in each scene's capture metadata, not embedded in or verifiable from the clips).
**Phase 0 obligation:** the integrator archives all three packs, the keys (sealed) and the protocol under a retained-evidence
tree excluded from Pages (R002B policy) or as a release asset, records the manifests above, and keeps the invalid pack
**unmodified with its limitation note until R0040 is closed**; deleting or editing it is an Andon stop. Every number
quoted from the research is to be re-measured under §G before reliance.

### C.2 Physics established (independently verified)

Rectilinear camera f = 265 px (530 px, 90°), 13.0′/px at centre, 5.5–6.5′ at edges; zenith on the top edge.
Marshall–Palmer N(D) = 8000·e^(−ΛD), Λ = 4.1·R^−0.21 (stratiform mean). Atlas v = 9.65 − 10.3·e^(−0.6D) for D ≥ 0.5 mm.
Image fall speed × cos(ray altitude) (0.71 at centre). Lean tan φ = u_⊥/v_t(D), u_⊥ = S·sin(a − θ). σ = 0.365·R^0.63
km⁻¹ (range 10.7 / 3.9 / 1.6 km at 1 / 5 / 20 mm/h); deck-detail retention to a 600 m base 76–80 / 47–54 / 16–23 %.
Per-streak contrast 4·f·a²/(z·v·T)·(L_env − L_b), ∝ 1/T.

### C.3 Depictability (model-parameterised; `precip_r0040_calc.py`, T = 1/60 s, foreshortening 0.71 at centre)

| D, z | Width px | Length px (raw / centre) | Per-streak contrast |
|---|---|---|---|
| 0.3 mm, 1 m (drizzle; v 1.17 m/s Gunn–Kinzer, recalled) | 0.08 | 5.2 / 3.7 | 0.12 % |
| 1 mm, 1 m (light-rain median; v 4.0) | 0.27 | 17.7 / 12.5 | 0.40 % |
| 1 mm, 3 m | 0.09 | 5.9 / 4.2 | 0.13 % |
| 2 mm, 1 m (moderate/heavy tail; v 6.55) | 0.53 | 28.9 / 20.5 | 0.97 % |
| 4 mm, 1 m | 1.06 | 38.5 / 27.3 | 2.9 % |

Percentages are of the environment–background difference, which over a uniform overcast is itself a few per cent of
the background. Consequences: drizzle drops are physically sub-threshold at every depth (**physically justified
absence**; only the provider-visibility contrast loss is real). With no lit source the environment–background
difference is ~0 (**physically justified absence at moonless night**) — conditional: lightning, the modelled sky glow
(`LPOLL`), twilight and the Moon are lit sources and change the answer. Light rain by day sits between: per-streak
contrast ~0.4 % at 1 m is below a glance threshold without a gain; whether that is "justified absence" or a failure
of the convention is **undetermined pending the human test**.

### C.4 Depiction conventions examined

Legibility requires a declared licence: exposure T, gain G, and drawn depth shells. Sweep (M1 only; shell 0.5–1,
1–3, 3–10 m × G 25/50/100/400; same scene; real time; `models-summary-rev2.json`):

- 0.5–1 m: streaks 4–12 px; changing-structure energy rises with G (0.37 → 0.80 moderate, 0.42 → 0.97 heavy; dry 0.22).
- 1–3 m: 1.6–4 px; energy flat above G 50. 3–10 m: sub-pixel (0.5 px); energy ~2× floor at every G.

**Preserved:** number density per shell (from the DSD), the order of fall speeds and lengths, lean from u/v_t(D) per
drop, environment-coloured contrast sign, no light source invented. **Distorted:** width (≥ 1 px against 0.1–0.5 px;
aspect 3–6× too thick); contrast (×G makes the physically faintest elements prominent); depth (raising G creates no
parallax; far rain is shimmer and veil). Not swept: the M2 texture's own shells and gain.

**The convention the clips used was not the declared G = 100.** Hidden gain terms (`precip_r0040_calc.py`):

| Layer | Effective per-element gain | Source of the excess |
|---|---|---|
| Near streaks (M1, M3, M4) and large-drop tail (M2, M5) | G × width factor 1.0–1.74 | drawn width max(1, f·D/z + 0.6) px; energy ×1.13 at 2 mm/1 m, ×1.74 at 3 mm/0.7 m |
| M2/M5 mid texture, per stroke | G × rescale = 100 (drizzle, light near slab, moderate near slab), 114 (light far), 138 / 755 (heavy near / far), 386 (moderate far), 142 (showers far) | strokes capped at 9000 per tile, alpha × (physical count / 9000), clipped at 0.9; the MEAN energy stays G, each stroke is that many times brighter than one drop |
| Every streak near the Sun | up to ×8.8 at 85 % cover, ×29 under clear sky (for a 5-code environment–background difference), decaying over ~120 px | Sun kernel 0.55·sunamt·(1 − cloud²) added to the drop environment |
| Veil, shafts, fibres | no G | — |

The declared-gain pack (§C.1) sets every one of these hidden terms to its declared value (Sun kernel 0, no stroke
rescale, no width floor), so its effective per-element gain equals G = 100 in every layer. Exposure 1/60 s is itself
×4 against an eye-like 1/15 s. These are contrast enhancements and must be declared as such
(§D.3); none may sit inside a parameter presented as physical.

### C.5 Results: failed prototypes, negative results, evidence failures

Five models were built (M1 drop-size streak field; M2 near streaks + mid texture + computed veil; M3 deck-bound rain
field with shower shafts; M4 veil + cloud-base fibres + few streaks; M5 M3 × M2 + M4). **No model has qualified.**
Negative results, each in exactly one of the owner's four categories:

| Result | Category |
|---|---|
| Drizzle invisible in every model at every gain | physically justified absence (§C.3) |
| Nothing at moonless night without a lit source | physically justified absence (conditional, §C.3) |
| M2 mid texture reads as parallel hatching (frame analysis + owner impression on undeclared-gain clips, up to 755× per stroke; no human test; not re-judged at the declared gain) | perceptual naturalness |
| M4/M5 cloud-base fibres read as smudges | perceptual naturalness |
| M3 shafts not localised at 45 % cover | physical modelling |
| Revision-1 showers veil from a cell mean over the whole view; revision-1 Moon kernel (+2.4–2.8 L*) | physical modelling |
| Light vs moderate weak in every model (judged on undeclared-gain clips; at the declared gain it can only be weaker or equal, unverified); heavy vs thunderstorm not separable by rain | regime discrimination |

Not negative results and not in the four categories: **evidence failures** — the 90-clip blind pack (scene fixtures
differed per regime; a classifier scored 60 % on the unmodified product from the scene), the revision-1 expiry clips
(500 ms authority cache and frame-time-only alignment; superseded by one-clock evidence); **undetermined** — M1 light
rain by day (§C.3); **inconclusive comparisons carried to phase 3** — parallel vs perspective (fanning) streaks and
1/15 s vs 1/60 s exposure showed no difference in frame analysis; no human has compared them.

**The "hatching" cause is an unablated hypothesis.** Supported: the texture applies one lean and one speed per layer
(zero angle dispersion) and covers clear sky ungated; layer separation gives texture-alone energy 1.25 (moderate) /
1.79 (heavy) against near-only 0.46 / 0.61 and veil-only 0.21 / 0.25 (dry 0.22). Not established: that dispersion is
the cause — the texture's per-stroke gain (×1.4–7.6, above) and width are competing candidates, the texture's energy
exceeds M1's same-gain far shells, and the isolated layers are not additive (full M2 0.92). Row R40-A1 ablates it.

Reviewer–author disagreements preserved: M3/M4 add less motion energy than the product's ticks (reviewer) where the
author called M3 present; M5's field localises showers statistically (reviewer) where the author saw no legible
shafts; the owner's impression that M2's wash substitutes haze is not supported by layer separation (veil alone:
band L* +0.05 … +0.3, motion at the floor).

Measured costs on the drafting host (ms/frame; 4× CPU throttle): M1 0.3–1.2 (0.2–4), M2 2.9–5.5 (18–33), M3 0.4–2.6
(2–15), M4 0.6–1.6 (0.4–17), M5 3.9–5.8 (17–32). Clock-band luminance ratio 1.73 → 1.56–1.70 under M2–M5 in moderate
and heavy daylight; prayer rows unchanged. These costs and the clock-band figure were measured on the undeclared-gain
clips and must be re-measured on the declared convention. No real low-end device was measured.

### C.6 Not established (owner of each question)

| Question | Owner |
|---|---|
| Provider meaning of `rain`, `showers`, the 15-minute `precipitation` (inferred from the product's conversion only) | phase 2, documentation research without contacting the API; ISM-WX-001 entry |
| Drizzle and convective drop-size constants (recalled) | phase 2 literature verification; until then "unverified" |
| Cloud-base height for rain-bearing stratiform cloud | phase 2 literature; until then the 125 m/°C approximation is "unverified for rain" |
| Appearance in Firefox/WebKit (only lossy video was available) | phase 2 lossless capture or canvas readback (R40-X1) |
| Performance on a real low-end device | phase 3 (R40-P2); outstanding if unavailable |
| Human recognisability and naturalness | phase 3 (R40-H1/H2); who runs it is G-12 |

## D. Desired contracts

### D.1 Rain presentation machine (ISM-SKY-004, extended)

Dimensions: **authority** {withheld, model-permitted (amount ≥ threshold), fixture-supported}; **amount state**
{positive, zero, unavailable}, never collapsed; **regime** {none, drizzle, light, moderate, heavy, showers} from class +
admitted rate only; **emission** {emitting, stopped}; **reduced motion** {full, reduced}; **expiry policy** {immediate
(current), in-flight completion (only under an amendment, G-4)}.

Guards: emission only while authority is model-permitted or fixture-supported; parameters only from the admitted rate
converted with the record's own interval; nothing renewed from an expired record (emission, intensity, label,
evidence); element luminance only from the existing scene; no particle where no cloud lies overhead (restore the
product's column gating, gate H). Effects: authority off → emission stops in that frame. Failure/recovery: a missing
or invalid amount is "unavailable", never zero. Diagnostics: the decision exposes amount state, regime, emission and
policy (pure `qaState` readout, R0036 rules). Invariants: dry scenes draw no particle and are pixel-identical to
main; geometry and glass DOM-identical; lean follows §C.2 at every azimuth.

### D.2 Evidence state (ISM-WX-002)

| Amount | Presented (live and SIM must agree) |
|---|---|
| positive (≥ threshold) | category, label "Model estimate: rain … mm/h interval average; not observed", regime depiction |
| unavailable | category as a model estimate, label "Model estimate: rain — amount unavailable; not observed"; **no particles, no rate-dependent element**; look per G-5 |
| zero (a modelled or measured zero) | per G-5b |

G-5 options: **T-A** category look = the class's categorical (rate-independent) icon, tint and accent; any veil kept
only if it is categorical (today's per-class veil is rate-independent) — T-A is not a rate claim because nothing in it
varies with or implies an amount; **T-B** the admitted cloud-cover look, icon still rain. A minimum-rate depiction is
an unsupported rate and is excluded. The label is `title`/`aria-label` only (hover, assistive); a visible wording
change is a layout decision (G-5). G-6: the SIM lane must express "unavailable"; both lanes then follow G-5 and G-5b.

### D.3 Parameter integrity (ISM-SKY-032)

Every parameter of the prototypes (`E:tools/qa/precip_models.js`, object `P` and inline constants; declared-gain
overrides `tools/qa/precip_declared_gain.json`). Class: **PJ** physically justified, **PC** perceptual convention
(declared licence), **UE** unsupported effect; author / reviewer where they differ (phase 3 adopts the stricter unless a
derivation is supplied). **Owner** = owner-selectable, with its gate; "no" = fixed by physics or geometry; "by name" = a
UE that may enter a depiction only if the owner approves that exact parameter.

| Parameter | Value (declared-gain pack) | Unit | Source / derivation | Class | Owner |
|---|---|---|---|---|---|
| f (focal length) | 265 | px | 530/(2·tan 45°), projection.mjs | PJ | no |
| T (exposure) | 1/60 (variant 1/15) | s | display frame interval; contrast ∝ 1/T | PC (acts as gain ×4 vs 1/15) | G-1 |
| G (contrast gain) | 100 (sweep 25–400) | × | chosen; 0.4 % → 40 % per streak | PC — contrast enhancement | G-1 |
| nearShell / nearDmin | 0.5–1.0 / 0.3 | m / mm | chosen: streaks ≥ 1–3 px | PC | G-1 |
| tailShell / tailDmin / cap | 0.7–1.5 / 1.5 / 300 | m / mm / drops | chosen | PC | G-1 (cap: G-9) |
| midSlabs / midDmin / resolvablePx | 1.5–3 and 3–10 / 0.3 / 3 | m / mm / px | chosen; slab ends where a streak < 3 px | PC | G-1 |
| near cap / slot cycle | 600 / 180 | drops / ms | chosen (cost) | PC | G-9 |
| frustumK | 0.4505 (prototype clips: 0.355) | m³ per m³ of z³ | rows 8–300 × width: 325·292/265²/3; 0.355 was rows 40–270 (counts 21 % low) | PJ | no |
| rateFactor | 4 (= 3600/900) | — | the product's own interval conversion | PJ | no |
| DSD Marshall–Palmer | N0 8000, Λ 4.1·R^−0.21 | m⁻³ mm⁻¹, mm⁻¹ | verified (stratiform mean) | PJ | no |
| DSD drizzle / convective | 30000, 5.7·R^−0.21 / 1400, 3.0·R^−0.21 | as above | recalled (Joss–Waldvogel type) | PJ-unverified / unverified | no (phase 2 verifies) |
| v_t | Atlas 9.65 − 10.3·e^(−0.6D), D ≥ 0.5; Gunn–Kinzer 0.27–2.06 at 0.1–0.5 | m/s | Atlas verified; GK recalled | PJ / PJ-unverified | no |
| baseMPerC / clamp | 125 / 100–2000 | m/°C / m | lifting-condensation approximation; clamp chosen | PJ-approx / unverified for rain | no |
| eyeLevel k | 0.8 | — | 1/7 power law to 2 m (recalled) | PJ-unverified / recalled | G-11a |
| gustPeak / gustScaleS / normalisation | 3 / 8 / ×1.7 | — / s / — | peak factor recalled; others chosen | UE | G-11c by name |
| drizzleSigmaZero | true | — | avoids double counting with the visibility path; makes a drizzle→light step | PC | G-2 |
| struct (M3/M5) | 0.05/0.1/0.2/0.45; 8/3.5; sheets 0.35 @ 2.5; thresholds 2.5/7.6 | —; s; —, s; mm/h | chosen | UE | by name |
| field | 65 columns; smoothing σ ≈ 4 columns; gate (d/max − 0.12)/0.3; spawn 5 tries ÷ 2.5 | — | chosen | PC (gate) / UE | gate: no (gate H); rest by name |
| shafts | peak > 0.55·max; width 3.2 columns; ρ ≥ 0.6; path 1.5; trail 0.21 (~12°) | —; —; —; km; — | chosen; trail from a recalled shear estimate | UE | by name |
| showersVeil | field-only | — | a cell mean is not a local rate | PJ | no |
| m4StreakFrac | 0.15 | — | chosen | UE | by name |
| fibres | 70; length log10(1+R)/1.7·60 + 10; width 2–5; colour ×0.8; path 0.6 | —; px; px; —; km | chosen | UE | by name |
| sunKernel | 0 (prototype clips: 0.55·sunamt·(1 − cloud²), σ 120 px) | — | shape ~ the drop's 30° neighbourhood; amplitude chosen; hidden gain up to ×29 | PC / **UE** | by name, only with a derived amplitude |
| moonKernel | 0 (revision 1: 0.35, undeclared) | — | not derived | UE | G-3, only derived |
| env blur | 12 px at 1/8 scale, ×3 (~96 px) | px | approximates the 30° neighbourhood | PC | no |
| alphaCap | 0.92 | — | chosen (saturation) | PC | G-1 |
| line width | max(lineMin 1, min(2.2, f·D/z + lineFloor)); declared pack lineFloor 0 (clips: 0.6) | px | 1 px keeps the per-pixel energy; the 0.6 floor adds ×1–1.74 | PC / UE (floor) | G-1 |
| tile | 352×320; cap 100000 (clips: 9000 with alpha × count/9000) | px; strokes | cap removes the per-stroke rescale (×1–7.55 in the clips) | PC / UE (rescale) | no (rescale excluded) |
| texture speed / depth | v_t(max(0.6, D0)); 0.8 × slab mid-depth | m/s; m | chosen | PC | G-1 |
| band rows / fade / Sun-dim floor | 8–300 / 255–300 / 3 | px / px / ° | chosen (keeps rain off the prayer list) | PC | G-7 |
| minRateMmH | 0.1 (T-C, excluded) | mm/h | invented | UE | no (excluded) |
| sheet mask (M5) | field × 1/1.5 | — | chosen (normalises ρ peaks) | PC | G-1 |
| shaft colour / gradient | env at base × 0.86; stops 0 → α at 0.15 → 0.8α at 0.75 → 0 | —; fraction of height | chosen | UE | by name |
| fibre gradient | α at base → 0 at tip | — | chosen | UE | by name |
| sunDim (M2, M4, M5) | Sun body and corona opacity × e^(−σ·H/sin(max(3°, e_sun))) | — | Beer–Lambert through rain to the base; **a residual non-declared effect in the clips**: it dims the Sun beyond the product's own treatment, overlapping a Sun work order (§H.4) | PJ-form / UE-scope | G-1 by name |
| deckBase | lowest row with mean alpha > 40, × 0.95, clamp 60–200 | px | chosen | PC | no |
| colBases | per-column lowest row with alpha > 60 | — | chosen | PC | no |
| soft layer | 82×133 (quarter resolution), smoothed upscale | px | chosen (replaces a blur filter) | PC | no |
| gust lag | v_t/g per drop (g = 9.81) | s | drop relaxation time (verified arithmetic) | PJ | no |
| alpha cap residual | 0.92 clips near streaks with D ≥ 2 mm at G = 100 (physical 0.97 % → 97 %) | — | **a residual non-declared effect**: it reduces, not raises, contrast of the largest drops | PC (declared here) | G-1 |

### D.4 Proposed registry text (effective on acceptance; not achieved)

ISM-SKY-004: §D.1 dimensions, guards, reduced-motion and expiry states, parameter-table owner. ISM-SKY-032: rate
conversion (interval → mm/h), the three-valued amount hand-off, gust as a declared lean input (if G-11c adopts it),
the parameter-class table. ISM-WX-002: §D.2 and the live/SIM agreement. ISM-SKY-003: record (no change) that cloud
drift ignores the camera azimuth; after the D-4 correction rain and clouds agree at az 180° only (issue 124).

### D.5 Phase-1 targets (declared; reviewed before implementation)

- **D-3 rate unit.** Input R = amount × 3600 / interval (mm/h). Target mapping: opacity = 0.42 + 0.6·clamp((R/4 − 0.1)/6),
  which is byte-identical to main on the live 900 s lane and gives the preview (3600 s) lane the same opacity for the
  same rate. Any other mapping is a depiction change (phase 3), not phase 1.
- **D-4 sign.** u_⊥ = S·sin(a − θ) with the refined-sky camera azimuth a (default 180°); streak displacement in the
  direction of u_⊥ (west wind → screen-left at a = 180°).
- **D-5 class-aware lean.** tan φ = k·u_⊥ / v_t(D0), D0 = 3.67/Λ(R) (Marshall–Palmer; PJ), v_t from the Atlas fit; for
  drizzle and showers v_t from the families of §D.3 (unverified). k (0.8 recalled vs 1.0 = the 10 m input) and any
  display cap are **G-11a** and **G-11b**. Reference values at k = 0.8: 1.2 mm/h 23 / 47 / 65° at 2 / 5 / 10 m/s; 5 mm/h 18 / 40 / 59°;
  12 mm/h 16 / 36 / 56° (k = 1.0: 28/53/69, 23/46/64, 20/42/61). Acceptance within ±3° of the declared table at the screen
  centre, not ordering alone.
- **D-6 gust.** No physically derived time series exists (gust is a maximum statistic). Options under **G-11c**: adopt
  σ_u = k·(gust − wind)/3 with a declared scale (constants classed UE until derived), or record "gust documented,
  not used". Phase 1 implements only the decided option.
- **D-7 rotation**: streak axis = image velocity direction. **D-8**: remove or make effective each dead rule with no
  other pixel change. **D-9**: per G-8. **D-10**: per G-3 (environment colour or none). **D-11**: §D.2 with G-5/G-5b/G-6.

## E. Candidate families for further qualified prototyping (unranked; none selected)

Judged on five separate axes — physical correctness, perceptual naturalness, regime recognition, compositional
coherence (depth, coherence with the existing sky, natural motion, prayer readability), performance; **"no family
qualifies" is a valid outcome.**

**(a) Physical-streak family** (M1 lineage): per-drop DSD sampling; length, width, lean, speed from D, depth and
wind; environment colour. Unproven: whether any declared G short of exaggeration is legible; physically it shows
little by day and nothing without light. Cost ≤ 1.2 ms (≤ 4 ms at 4×). Risks: exaggerated streaks if G rises; needs
column gating.

**(b) Layered texture with computed extinction** (M2 lineage; M5 field without fibres): near tail, mid texture,
veil 1 − e^(−σ(R)·L) coloured from the local sky. Unproven: whether a texture with per-stroke angle/speed dispersion,
independent motion, no hidden per-stroke gain and column gating stops reading as hatching (R40-A1). Cost 3–6 ms (18–33
at 4×), over a 16.7 ms frame on a slow device — a performance redesign is a precondition. Risks: fog-like veil (must
stay computed), global dimming, readability (clock band 1.73 → 1.56–1.70 measured on the undeclared-gain clips, to be re-measured at the declared gain; judged under G-7).

**(c) Shower shafts, only if redeveloped** (M3 idea): rain under deck clusters travelling with the deck. As built
it failed; a research direction, not a candidate to judge yet.

Not candidates: the product's canned ticks; cloud-base fibres; any minimum-rate depiction; any night light.

Required of every family before owner review: native-size real-time clips at the display rate (day, twilight,
moonlit night, moonless night; calm and windy) in Chromium, Firefox, WebKit with lossless capture or canvas
readback (R40-X1); the parallel-versus-fanning and exposure comparisons carried forward (R40-A2); the human tests
(R40-H1/H2); per-row and clock-band readability; frame cost at 4× throttle and on a real low-end device; reduced
motion. A model classifier may be reported only as "model frame analysis, not human perception".

## F. Execution and integration plan

Phases as §A.1; gates G-3, G-5, G-5b, G-6, G-8, G-11a–c decided before phase 1; G-1, G-7, G-9, G-12 before phase 3; G-2,
G-4, G-10 on phase-3 evidence. Phase 1 changes pixels only where a defect is corrected; every other scene is
byte-identical to main. Build: `python tools/build_native.py` twice → clean tree; `python tools/verify_v1.py`;
registered population via `python tools/cp9/run_native_regressions.py`. Documents: `docs/state-contracts/R0040.md`,
`IMPLICIT_STATES.md` (§D.4), `DESIGN.md` weather passages. Rollback: revert the phase's commits; the RED control of
any reverted correction is kept and marked.

## G. Verification and qualification: acceptance matrix (future recipes; nothing here executed for this body)

Fields: ID | Phase | Property | Cells | Method | RED on main | Accept | Control | Evidence | Verdict. Engines: 3E
(Chromium, Firefox, WebKit) unless stated; appearance judgements in Firefox/WebKit only through lossless capture or
canvas/DOM readback, otherwise labelled "execution only".

| ID | Ph | Property | Cells | Method | RED on main | Accept | Control | Evidence | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| R40-D3 | 1 | Rate unit | 0.3/1.25/3 mm at 900 s and 3600 s | depiction input vs §D.5 | input = raw mm | §D.5 mapping; live byte-identical | 3600 s record | node test | PASS/FAIL |
| R40-D4 | 1 | Lean sign | W/E/N/S × az 180, 90; calm | streak geometry + table test | W leans right at az 180 | §C.2 table at both azimuths | sign-flip mutant fails | test + clip | PASS/FAIL |
| R40-D5 | 1 | Lean magnitude | 1.2/5/12 mm/h × 2/5/10 m/s | centre lean | identical 32.5° at 10 m/s | within ±3° of the §D.5 table (k per G-11a, cap per G-11b) | ordinal-only mutant (correct order, wrong magnitude) fails | JSON | PASS/FAIL |
| R40-D6 | 1 | Gust | gust = wind vs ≫ wind | lean variance 30 s | identical | per G-11c: declared variance and scale, or documented unused | gust null → 0 | JSON | PASS/FAIL |
| R40-D7 | 1 | Orientation | 20 m/s | axis vs motion | vertical sticks | ≤ 5° difference | rotation-off mutant | crops | PASS/FAIL |
| R40-D8 | 1 | No dead rule | drizzle, thunder | computed style | ineffective rules | none ineffective | — | test | PASS/FAIL |
| R40-D9 | 1 | Reduced motion | every regime, OS reduce | stills | full-opacity comb | per G-8; no flash | `motion=full` animates | stills | PASS/FAIL |
| R40-D10 | 1 | No invented light | moonless night, twilight | element luminance vs environment | luminous streaks | none brighter than its environment without a lit source | moonlit and lightning cells | crops + JSON | PASS/FAIL (Andon) |
| R40-D11 | 1 | Amount states | 63 × {positive, 0, null} × live/SIM | decision, label, look, particles | null ≡ 0; SIM cannot express null | §D.2 per G-5/G-5b/G-6; lanes agree | non-precip code + null stays "unknown" | test + JSON | PASS/FAIL |
| R40-T1 | 1 | No unsupported intensity or observation | null, zero, expired, positive | particles, rate-dependent elements, wording | label "→ overcast" with rain category (incoherent) | none without a quantity; category per G-5 | positive shows rain | JSON | PASS/FAIL (Andon) |
| R40-T2 | 1 | Expiry | moderate, heavy, provider failure at the boundary | authority + pixels on ONE clock (50 ms polling, frame timestamps), claim frame marked | immediate | immediate: 0 drawn after the claim; amended only: ≤ declared bound, no emission, no renewal | after-expiry mutant fails | clip + JSON | PASS/FAIL |
| R40-G1 | 1–3 | Geometry, glass | every cell | DOM boxes, backdrop filter | — | identical to main | — | JSON | PASS/FAIL (Andon) |
| R40-G2 | 1–3 | No-rain control | dry per block | full-card compare | — | identical to main | — | diff | PASS/FAIL |
| R40-C1 | 2–3 | Parameter integrity | the depiction under test | §D.3 table complete, with effective gains | hidden gains (§C.4) | every number classed with value, unit, source and owner-selectability; no enhancement inside a PJ parameter; effective gain per layer equals the declared G | a re-introduced stroke rescale or width floor must be detected | table + script | PASS/FAIL |
| R40-X1 | 2 | Capture fidelity | Firefox, WebKit | lossless capture or canvas readback | lossy video only | appearance rows decidable in 3E, else labelled execution-only | — | method note | PASS/FAIL |
| R40-N1 | 2 | Moonless-night block | controlled pack | block present with no-rain control | absent in the 144-clip pack | present (research pack `4da9a3b0…` has it; re-made in phase 2 on the registered recipe) | — | manifest | PASS/FAIL |
| R40-A1 | 3 | Hatching ablation | family (b) moderate/heavy | dispersion on/off × G × width floor × rescale | n/a (hypothesis) | the factor(s) that change the impression identified by human judgement; energy reported | full factorial vs baseline | clips + JSON | REPORT |
| R40-A2 | 3 | Projection and exposure | moderate 5 m/s cross | parallel vs fanning; 1/60 vs 1/15 s | n/a | human comparison recorded | — | answers | REPORT |
| R40-D1 | 3 | No fixed columns, no loop | 4 rates, 60 s | column histogram; mask correlation ≥ 0.4 s | 32 columns; 0.37–0.41 at 4.2 s | no column reuse beyond chance; < 0.1 | fixed-column mutant | JSON + clip | PASS/FAIL |
| R40-D2 | 3 | Intensity not by opacity alone | light/moderate/heavy, same scene | count, length, width distributions | identical geometry | as the §C.3 physics predicts; no regime-specific gain | opacity-only mutant | JSON | PASS/FAIL |
| R40-P1 | 3 | Readability | every regime × time | per-row and clock-band ratio vs main, dry drift subtracted | — | within G-7 | dry control | JSON | PASS/FAIL |
| R40-P2 | 3 | Performance | heaviest cell | mean/p95 ms at 1× and 4×; one real low-end device | — | ≤ G-9 | — | JSON | PASS/FAIL; device run **OUTSTANDING if no device is available** |
| R40-L1 | 2 | Lossless display-rate test material | every block × condition × presentation | lossless frames at the display rate (≥ 60 fps) and no re-encoding below it; parameters and no-rain control embedded in a signed manifest | 25 fps lossy proxy only | pack exists and is verified frame-exact against its capture log | a re-encoded clip must fail the manifest | manifest | **NOT RUN — prerequisite of H1/H2** |
| R40-H1 | 3 | **Human recognition** | controlled pack incl. moonless night | protocol, ≥ 5 independent people (G-12) | — | thresholds fixed before unblinding | dry false-alarm rate | answer sheets | **OUTSTANDING until people have run it; no AI judgment substitutes; no wording may imply it is met** |
| R40-H2 | 3 | **Human naturalness** | same | separate 1–5 question | — | owner threshold | — | answer sheets | **OUTSTANDING (as H1)** |
| R40-O1 | 0–4 | Owner gates | §J | recorded decisions | — | recorded | — | comments | OWNER |

## H. Dependencies and overlap

1. **R002F / A2** (issue 96): owns expiry and the bounded atmospheric hold (gate B1, an amendment for atmospheric
   presentation only). The A2 candidate withdraws particles in the expiry frame; it has no rain-fade of particles.
   R0040 supplies G-4 evidence only and never modifies A2. Any depiction keys on A2's presented-precipitation state,
   with one weight and one clock.
2. **Issue 124** (cloud motion): cloud drift ignores the camera azimuth. After D-4, rain and clouds agree at az 180°
   only; at any other `skyAz` an interim mismatch remains until issue 124 decides cloud camera awareness — stated, not
   fixed here. Phase 1 may proceed with that disclosed mismatch.
3. **Snow** excluded: fall ~0.5–1.5 m/s nearly independent of size; flakes diffuse reflectors, not lenses; flutter;
   far higher extinction per unit water.
4. **R003E**: rain extinction neutral, below the base, in the weather layer, not in the aerosol depth; never counted
   twice with a rain-lowered provider visibility. **R0034**: no weather field in the refined identity.
   **R003C/R003D**: anything on or under the deck follows their contracts. D-12 to a Sun work order.

## I. Risks, Andon and rollback

Andon (instant stop): particles or rate-dependent elements without an admitted quantity, or wording implying
observation; any invented light; any change to card geometry, glass, header or footer; any non-loopback request from
a harness; any human-evaluation row reported as met without people; deletion or edit of the preserved invalid pack.
Risks: exaggerated streaks, fog-like veils, readability loss, slow-device frame drops — each a measured row.

## J. Owner decision gates, acceptance and truthful closure

No gate has a default that proceeds on silence.

| Gate | Question | Options |
|---|---|---|
| G-1 | Depiction convention | declare T, G, shells once (with the effective gains of §C.4 made explicit and bounded), or no depiction beyond physics. Regime-specific gain excluded. |
| G-2 | Drizzle | nothing beyond the visibility path (physically justified); a declared stipple (a visibility aid, labelled); "not depictable" |
| G-3 | Night | label only without a lit source; faint environment-coloured streaks only where a lit source exists (Moon, twilight, sky glow, lightning); whether D-10 lands in phase 1 |
| G-4 | Expiry | immediate withdrawal (current permitted behaviour, no amendment) or bounded in-flight completion (research alternative: 0.18–1.15 s of particles after the claim, measured; requires an explicit amendment of R002F's constraint by its owner). Neither accepted on present evidence. |
| G-5 | Amount unavailable | T-A or T-B (§D.2); whether "amount unavailable" must become visible (layout decision) |
| G-5b | Amount zero (modelled/measured zero) | present as dry (cover class), as SIM does today; or as the model category with "no measurable amount" and no particles |
| G-6 | Lanes | SIM expresses "unavailable"; both lanes follow G-5/G-5b |
| G-7 | Readability | maximum clock-band and row change against main |
| G-8 | Reduced motion | one frozen alpha-bounded frame, or no particles |
| G-9 | Performance | ms/frame budget on the slow-device reference |
| G-10 | Adoption | adopt a family, adopt none, or continue research; production is a separate commission |
| G-11a | Eye-level wind factor | k = 0.8 (recalled 1/7 law) or k = 1.0 (the admitted 10 m wind) |
| G-11b | Lean display cap | none (pure tan φ = k·u/v_t) or a declared maximum angle, stated as a display limit |
| G-11c | Gust | adopted with declared σ and time scale (UE constants, by name) or documented as unused |
| G-12 | Human evaluation | who runs it (≥ 5 independent people), on which devices, with which thresholds |

**Closure.** Planned → implemented (per phase) → tested → independently reviewed → merged → delivered (public Pages
bytes read back) → accepted and closed. Whole completion needs every phase-1 row PASS, phases 0–3 complete, R40-H1/H2
run by people with recorded results, and every gate decided. Partial states, none of which is completion: "phase 1
complete"; "research complete, awaiting human data". If no family qualifies, the corrections stand and the work order
closes with "no depiction adopted" only on the owner's explicit decision under G-10.

