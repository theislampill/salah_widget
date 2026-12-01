# R0034 sky-physics registry pass

Documentation only. Context: the owner-reported refined-sky artifact tracked under R0034 (issue 101) and the owner's
instruction to make every materially relevant sky/weather machine explicit in the registry. Source read on main
`91c60ed2` and re-checked on main `bf79d00f` (R0034 merged) for the files R0034 changed. No product, test, tool or generated file changed; nothing was executed in a browser.

**Status at acceptance.** The six new entries (ISM-SKY-032 to 037) and the four updates were approved by the owner (issue
101 comment 6878230967) and are admitted to the `IMPLICIT_STATES.md` index and count tables on the [R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103)
(issue 101, comment 6889716103). This document is otherwise the registry-pass record as written, with two corrections made
at acceptance: the artifact-hypothesis table (section 2) is marked superseded by the established cause, and stage 12
(the aureole-removal grid) is added to the stage table. Candidate improvement CI-01 is done; the others are not, and now
point at their work orders (issues 124 to 128; section 5).

## 1. Stages traced and entries

| # | Stage | Entry | Kind | One-line finding |
|---|---|---|---|---|
| 1 | Weather record → sky inputs; refined identity | [ISM-SKY-032](../../IMPLICIT_STATES.md#ism-sky-032) new; [ISM-SKY-006](../../IMPLICIT_STATES.md#ism-sky-006) updated; ISM-WX-001/002/005/009 linked | stateless projection | the job reads `vis`, `temp`, `src`; `91c60ed2` keyed the whole weather copy, `bf79d00f` (R0034) keys only those |
| 2 | Clouds: generation, seeding, drift, lighting, transfer, albedo | [ISM-SKY-003](../../IMPLICIT_STATES.md#ism-sky-003) updated; [ISM-SKY-034](../../IMPLICIT_STATES.md#ism-sky-034) new; ISM-WX-005, ISM-SKY-016 linked | stateful (003) + stateless transfer | cloud albedo is not physical; painted alpha is the only cloud transmission |
| 3 | Wind | ISM-SKY-003 updated; ISM-SKY-032 | stateless projection into stateful integrator | horizontal drift only; `cloudState.wy` written, never read; calm fallback still drifts |
| 4 | Godrays, crepuscular/anticrepuscular | [ISM-SKY-035](../../IMPLICIT_STATES.md#ism-sky-035) new | memoryless gates + CSS latch | anticrepuscular computed and forceable but hidden in both generated entries |
| 5 | Albedos | ISM-SKY-033, ISM-SKY-034 | constants | no ground albedo; aerosol ω = 0.9 default; no cloud albedo |
| 6 | Scattering, Mie g, aerosol, tone map, quantisation | [ISM-SKY-033](../../IMPLICIT_STATES.md#ism-sky-033) new; [ISM-SKY-023](../../IMPLICIT_STATES.md#ism-sky-023) updated | stateless + registered caches | single scattering only; HG g = 0.76 default; 8-bit rounding without dither |
| 7 | Ozone | ISM-SKY-033 | absent | not modelled; the core warns "No … ozone bands" |
| 8 | Solar disc and solar optics gating | [ISM-SKY-036](../../IMPLICIT_STATES.md#ism-sky-036) new; ISM-SKY-035 | stateless + CSS easing | `--sunvx/--sunvy` ease 1.1 s while the body eases 2.4 s (anchor leads; jumps under OS reduced motion) |
| 9 | Silver lining / SSS | ISM-SKY-034 | stateless display rim | display rim only; no subsurface or volumetric term |
| 10 | Radar geographic calculation | [ISM-WX-004](../../IMPLICIT_STATES.md#ism-wx-004) updated | stateful transport (existing) | zoom-6 Web Mercator; no tile-range check beyond finiteness |
| 11 | Presentation/compositing chain | [ISM-SKY-037](../../IMPLICIT_STATES.md#ism-sky-037) new | class/CSS-distributed | canvases 325×530 backing shown at 323×528 (measured, three engines); `.grain` noise exists but is hidden |
| 12 | Host display decomposition: solar aerosol aureole removed at the physical Sun's projected position (`accept()` in `real-sky/native-host.mjs` and `nativeSkyPresentation`) | [ISM-SKY-033](../../IMPLICIT_STATES.md#ism-sky-033) (sampling lattices, daytime aureole-removal grid) | stateless; two sampling lattices | **grid mismatch (added at acceptance, not found by this pass):** until `90cccd2f` the removed aureole was sampled on 24×40 above −3° solar altitude while the field it was subtracted from was sampled by the worker on 41×67, leaving soft vertical and horizontal ridges near the Sun (the owner-reported bars); since `90cccd2f` both use the worker grid at every altitude (R0034-A1; `tests/real-sky/r0034-a1-aureole-lattice.test.mjs`) |

Stateless stages (pure functions of inputs, with only registered caches or module tables): 1 (projection), 5, 6,
7, 8 (apart from CSS transitions), 9, and the cloud transfer in 2.

## 2. Artifact hypotheses: ownership (hypotheses, not findings) — SUPERSEDED, kept as history

**Superseded at acceptance.** The owner-reported bars were caused by none of the hypotheses below. The established cause is
the aureole-removal grid mismatch of stage 12 (24×40 against the worker's 41×67 above −3° solar altitude, fixed by
amendment R0034-A1 in main `90cccd2f`; verified independently; the owner assessed the artifact as resolved, issue 101
comment 6889661578). The table records what this pass could and could not attribute at the time; each lattice, scaling and
glass observation remains a valid measurement, not a cause of the bars. The preview-lattice third-harmonic arithmetic in
the third row did not explain them.

| Hypothesis | Page-side owner (registered machine) | Outside the page |
|---|---|---|
| Browser GPU dithering of gradients | remaining CSS gradients: glass rows/straps (ISM-SKY-037), sun/halo/godray/rays (ISM-SKY-035/036). The card's own 160° sky gradient is replaced by `#273445` in the generated stylesheet | dithering policy of the browser/GPU |
| Glass `backdrop-filter: blur(7px) saturate(135%)` over a smooth canvas | `.p` rule in `src/native/index.html` (native UI glass; layer in ISM-SKY-037) | filter implementation and its working resolution |
| Canvas quantisation with non-1:1 scaling | quantisation: ISM-SKY-023 (no dither); lattices: ISM-SKY-033 (≈13.5 px preview, ≈7.9 px refined); scaling: ISM-SKY-037 (backing/rect 1.00619 × 1.00379 at DPR 1, measured); preview lattice third harmonic ≈4.4–4.5 px (arithmetic) | resampling kernel of the browser |
| Display or colour management | none (no `colorSpace` option; sRGB codes) | OS/display colour management, panel dithering |
| A noise layer | `.grain` feTurbulence layer exists in source, removed by `.c>.grain{display:none!important}` in both generated entries (ISM-SKY-037); no encoder noise (ISM-SKY-023) | none |

Corrections: the working hypothesis list for this pass said "a noise layer (none found in code)" — a noise layer
exists in source but is hidden in the shipped app. The R0034 contract §5 says canvases are "shown at the card's CSS
size" — they are shown in the card's padding box, not its border box (measured: 323×528 in three engines, ISM-SKY-037).

## 3. Unknowns

- Canvas rect in the owner's embed, zoom and DPR (measured here only at DPR 1 in a 420×640 headless viewport).
- The owner's compositor (WebRender hardware/software), zoom and OS scale; `backdrop-filter` working resolution.
- Whether hiding the anticrepuscular element in the physical-sky build is intended.
- Vendor test coverage of the copied scattering constants (vendor suite not examined).

## 4. Not inspected

`vendor/real-sky` sources and oracles; `diffuse-*` and `registered-starlight` internals beyond their registered
entries; `moon/src/*` beyond DPR and albedo greps; star preview internals (ISM-SKY-002, R0035); `v1/`; the
installers; any live browser or provider behaviour.

## 5. Candidate improvements (not implemented)

Ranked by expected value for the owner's purposes (bug fixing, explicit machines, motion/transition clarity, PBR gaps,
presentation), smallest first where value is similar. "Pixels" = whether a healthy existing scene would change. Every
row other than CI-01 is a proposal for a future, separately authorised change; none is made here. The Owner column
names the work order that now carries each candidate (issues 124 to 128, and R0032 for CI-05); a work order owning a
candidate does not mean the candidate is done.

| ID | Entry | Class | Evidence (F = fact from source, H = hypothesis) | Smallest change | Blast radius | Pixels | Owner | Verification |
|---|---|---|---|---|---|---|---|---|
| CI-01 | ISM-SKY-032 / 006 | defect (**done**) | F: `91c60ed2` keyed `rh`, `cloud`, `code`, `wind`; R0034 merged in `bf79d00f` (pull request 121) narrows the identity (`native-contract.mjs` L9-21). The aureole-lattice defect that produced the reported bars was found afterwards and fixed in `90cccd2f` (R0034-A1) | none: R0034 accepted and closed ([R0034 final certificate](https://github.com/theislampill/salah_widget/issues/101#issuecomment-6889716103), issue 101, comment 6889716103) | — | no | R0034 (done) | ES34-01..05; R0034 native lanes; `r0034-a1-aureole-lattice.test.mjs` |
| CI-02 | ISM-SKY-037 | presentation / defect candidate (status: measured) | F (measured, 3 engines, DPR 1): backing 325×530 shown at 323×528, ratio 1.00619 × 1.00379, `image-rendering: auto` (L13, L24-33; evidence JSON); H: contributes resampling softness | if wanted, size canvases to the border box (e.g. `inset:-1px`) or the backing to the rect | preview/refined hosts, capture scaling, `.c` CSS | yes (slight) | R003B (issue 125) | native rect probe at DPR 1/1.25; crop diff at the card edge |
| CI-03 | ISM-SKY-035 | defect (historical doc/code mismatch) | F at the audit baseline: `.atmo .anticrep{display:none!important}` vs OPTICS.md "production" | prepare showing it and retaining hidden computation for the owner's selection | `tools/build_native.py` CSS, OPTICS.md, DESIGN.md | yes if shown | [R003C S3](R003C-S3.md) disposition, interim documentation R003A (issue 124) | forced crop requires the comparison build. Docs and scalar checks cover the hidden entries |
| CI-04 | ISM-SKY-035/036 | transition clarity | F: `--sunvx/--sunvy` ease 1.1 s linear (L46-50), `.suncorner` transform eases 2.4 s (L71); the anchor leads the body, and jumps under OS reduced motion (no `.c` transition) | derive the optic anchor from the same eased position or ease the optics' anchor identically | native CSS/paint | yes during lift changes | R003B (issue 125) | sunrise `&simTime=05:50&timeScale=…` clip with and without reduced motion; halo crop rings the body |
| CI-05 | ISM-WX-004 | defect (edge) | F: tile row/column unchecked beyond finiteness (φ > 85.05°, lon 180) | reject or wrap out-of-range tiles before dispatch, or rely on R0032 disabling acquisition | `fetchRadar` | no | R0032 (issue 99) | unit cases at ±86°, lon 180 |
| CI-06 | ISM-SKY-003 | implicit-machine hardening | F: `cloudState.wy` written, never read; calm fallback drifts (no record: `windX −0.7`; record without `windDir`: +0.707 from 225°) | document as decorative (DESIGN) or remove the dead field | native cloud state | no (removal) | R003A (issue 124) | `r0025-*` continuity tests unchanged |
| CI-07 | ISM-SKY-035 | hardening | F: `--ray`/`--anticrep` not zeroed by `beginSkyScene`/no-timetable paint; zeroed by the next reconcile | zero them with the other optics in `paintCelestialWithoutTimetable` | native paint | no (≤1 frame) | R003A (issue 124) | `weather-no-timetable-withdrawal` extension |
| CI-08 | ISM-SKY-037 | presentation | F: `.p` `blur(7px) saturate(135%)`, `.e,.wt` `blur(8px) saturate(1.2)` sample the canvases; H: amplifies 1-LSB contours | no change authorised (owner decision); the owner check of §5 step (2) of the R0034 contract is superseded now the bars' cause is established | native glass CSS | unknown | not to be changed (owner decision; R003B standing prohibition, issue 125) | owner DevTools toggle; headed Firefox crop |
| CI-09 | ISM-SKY-023 | PBR/presentation gap | F: 8-bit rounding, no dither; H: contours visible on some displays | an ordered/blue-noise ±0.5 LSB dither in the encoders, behind an owner decision (visual change) | both encoders, byte-pinned tests | yes | R003D (issue 127; evaluation only, no product change) | encoding tests rebound; periodicity analysis; crops |
| CI-10 | ISM-SKY-033 | PBR gap (missing) | F: no ozone absorption anywhere (core warning L95) | Chappuis-band ozone τ(λ) term in the copied core — requires a vendor/core transform decision | copied core, vendor policy | yes (twilight blue) | R003E (issue 128; assessment only) | vendor oracle; sunset/twilight crops |
| CI-11 | ISM-SKY-033 | PBR gap (approximated) | F: single scattering + Patat empirical twilight residual; no multiple scattering | none small; a precomputed multiple-scattering LUT would be a core change | copied core | yes | R003E (issue 128; assessment only) | vendor oracle; near-Fajr crop (gate F) |
| CI-12 | ISM-SKY-033 | PBR (modelled, fixed) | F: Mie HG g = 0.76, ω = 0.9, Ångström 1.3 core defaults; aerosol τ from visibility only | none required; optionally derive g/ω from humidity — owner decision | `nativeJob` | yes | R003E (issue 128; assessment only) | preview tests; hazy-day crop |
| CI-13 | ISM-SKY-034 | PBR gap (approximated); PROPOSED research disposition | F: display rim `0.85·facing·sunUp·max(0,sCos)`; `sCos` is puff-side geometry, while `facing` uses the physical camera-ray/Sun cosine; no optical-depth or multiple-scattering model | PROPOSED V0: retain and disclose the cosine approximation; do not reuse aerosol HG g as a cloud-deck parameter. V2/V3 require a separately justified physical model, candidate review and approval | `paintClouds` unchanged | none for V0; yes for a later approved candidate | [R003C S4](R003C-S4.md), research only; selection NOT OBSERVED | source-bound per-puff recorder, 0.85 discriminator, 984-ray census and [physical research](R003C-S4-research.md); independent review pending |
| CI-14 | ISM-SKY-035 | gating clarity | F: crepuscular gate = min(0.5, clamp(e/8)·broken(mid cover)·(1−0.8·low cover)·clamp(0.3+0.7·humid)·(1−total cover²)·(fog?0.25:1)) (~L3190-3191); corner rays have no weather gate beyond transmittance | document; optionally gate rays by transmittance only | native atmosphere | yes if changed | R003A (issue 124) | `&simWx=2&simCloud=50` low-sun crop |
| CI-15 | ISM-SKY-033/034 | PBR (missing, by design) | F: no ground albedo; no cloud albedo; aerosol ω only | none unless a ground-reflection term is wanted | core | yes | R003A (issue 124) | — |
| CI-16 | ISM-SKY-036 | PBR (approximated) | F: limb darkening u = 0.6 below 40°, flat core above; refraction flattening presentational | none; record as approximation | — | no | R003A (issue 124) | sunrise/apex crops (gates A, B) |
| CI-17 | ISM-SKY-037 | presentation (shadows, strokes, fonts) | F: `.c` `box-shadow 0 18px 50px #0008`, 1 px border `color-mix(accent 30%)`; `.p` 1 px `#ffffff2e` stroke + `--glass` inset shadows; fonts via `--font-body` and the optional web-font gate (ISM-PRAY-008) | none identified from source alone | native CSS | — | not to be changed (owner decision; R003B standing prohibition, issue 125) | UI judge crops (gate J) |

Physics status in one line each: ozone absorption **missing**; multiple scattering **missing** (empirical twilight
residual instead); Mie anisotropy **modelled** (HG, fixed g); silver lining **approximated** (display rim); godray
gating **modelled** (heuristic gate, CSS shafts); albedos: ground **missing**, aerosol ω **modelled** (fixed), cloud
**missing** (painted alpha); solar-disc limb **approximated** (linear u = 0.6 below 40°); wind-driven drift
**modelled** (horizontal, artistic rate).
