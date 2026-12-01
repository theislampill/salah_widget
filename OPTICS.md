# salah_widget — Atmospheric Optics Taxonomy

Every atmospheric phenomenon is classified by **physical family** and **gated by physical drivers before it
renders** — this is a truthfulness + optical-coherence reference, not a VFX catalogue. If an effect cannot be made
physically plausible inside a 2-D canvas/CSS widget, it is **removed from production or made debug-only** rather
than left as a pretty lie. Gate formulas live in `atmosphere()` (index.html); DOM writes in `paint()`. The art is
"realism-adjacent": believable and physics-gated, never random, never decorative.

**What ships.** The anticrepuscular element is computed and published but hidden in both generated entries by
the generated stylesheet (`tools/build_native.py`; `real-sky/native-sky.css`, inlined in `offline.html`); see its
section below. Approximations are classified in DESIGN.md › "Known approximations".

**Families:** molecular (Rayleigh) · aerosol/haze (Mie) · volumetric water/ice cloud · ice-crystal geometric
optics · precipitation · thermal/material cues · celestial · visual-only UI. These are **not** interchangeable
"glow effects."

Contract per phenomenon: **family · inputs · gate · shape · NOT-shape · off-conditions · prod/debug · verdict**.

The native calendar-derived lunar optics retain their shared eligibility gate.
Independent astronomical moonlight does not use decorative SIM phase/day flags
as a zero gate. The selected R0022 atmospheric display shoulder maps only that
physical lunar contribution, retaining its raw field and direction; it is not
a new halo, corona, calibrated radiance model or change to Moon material.
See [the exact display contract and acceptance scope](docs/real-sky/LUNAR_DISPLAY.md).

## Diagnostic recipes

Configuration and diagnostics are read from the fragment after #. Append &debugMotion=1 or &motion=full to that same fragment. A query-only ?debugMotion=1 is not read. The six debugOptic force names are halo, sundogs, pillar, anticrep, paraselene and lunarhalo. Corona, earthshine, refraction and the crepuscular ray require controlled physical scene inputs; no dedicated debugOptic switch forces them.

Append `&debugOptic=anticrep` to force the computed scalar. Both generated entries continue to hide the fan.

Real-time motion diagnostic:

```text
index.html#lat=24.47&lon=39.61&label=Madinah&method=4&debugMotion=1
```

Full-motion override (the normal default respects reduced motion):

```text
index.html#lat=24.47&lon=39.61&label=Madinah&method=4&debugMotion=1&motion=full
```

Solar noon halo diagnostic:

```text
index.html#lat=24.47&lon=39.61&label=Madinah&method=4&simTime=12:30&debugOptic=halo
```

Query-only negative control: these flags are not read from before #.

```text
index.html?debugMotion=1&motion=full#lat=24.47&lon=39.61
```

simTime without timeScale freezes the clock-driven scene. Use the real-time recipe above for a 15–60 second motion check. Flag activation alone does not prove visible motion or correct optical pixels.

Lunar force checks require an eligible night Moon. Near-new, below-horizon, daylight and unavailable-surface cases cannot gain moonlight from a diagnostic flag. Retain the physical scene inputs and crops for optics, and the real 15–60 second watch/clip/delta for motion; never use `qaState().clouds.hash` as motion proof.

---

## Group 1 — Diffuse (participating media + thermal)

### Base sky / twilight — *production*
- **Family:** molecular (Rayleigh) gradient + aerosol (Mie) sun-bloom.
- **Inputs:** solar elevation `sm.altDeg`, screen sun pos, `skyLum(e)`, haze, `airDrift`, weather class (tint
  applied *after* the physical gradient).
- **Gate:** colour derived from **solar elevation only** (`physSky`/`skyLum`) — **no prayer-name palette**. Warm
  horizon `clamp((e+12)/11)·(1−clamp((e−1)/9))`; bloom `clamp((e+5)/11)·0.30`.
- **Shape:** smooth night→day 3-stop gradient; Mie bloom at the sun; warm Rayleigh band under the sun's azimuth;
  exposure breathes ±~9% via the slow air-mass drift.
- **NOT:** a flat prayer-keyed swatch; discrete rays in clear sky; warm glow at noon/deep night; a painted dawn.
- **Off:** warm/glow → 0 at high sun & deep night.  **Verdict:** already-correct.

### True dawn — *production (physical, not a layer)*
- **Family:** molecular/aerosol twilight (the base sky itself).  **It is NOT a painted overlay.**
- **Gate/shape:** the real `skyLum` astronomical→nautical→civil brightening + the warm horizon scatter at the
  sun's azimuth, plus the Fajr marker/time on the arc. Genuinely dark at Fajr depth (~−15…−18°).
- **NOT:** a horizontal "true-dawn band/strip" painted on the sky.  **Verdict:** already-correct (band removed).
- A diagnostic-only scalar `trueDawnTwilight` exists in qaState; it paints nothing.

### False dawn (zodiacal light) — *NOT rendered (future work)*
- **Family:** sunlight scattered by interplanetary dust along the ecliptic.
- **Status:** **disabled in production.** A generic CSS cone read as a lens-flare/godray slash and showed under a
  bright moon, so it was removed (fail-closed).  **Verdict:** removed.
- A faithful future implementation must use: projected ecliptic orientation (not a fixed diagonal), eastern
  pre-sunrise anchor, triangular/wedge falloff, strict dark-sky + low/no-moon + low-light-pollution + clear/haze
  gating, very low opacity, no foreground-crossing slash, and no effect on Fajr/UI state.

### Belt of Venus — *production*
- **Family:** anti-solar back-scatter (twilight).
- **Inputs:** `sm.altDeg`, anti-solar x (`--antix`), weather class.
- **Gate:** `max(0, 1−|e+4|/5) · (clear||cloud ? 1 : 0)` — peaks at e≈−4°, **off under overcast/precip/fog**
  (tightened this pass from a 0.25 fallback, which let a faint band bleed through solid cloud).
- **Shape:** faint pink band on the anti-solar horizon at civil twilight.  **NOT:** on the sun side; through a
  solid deck; saturated.  **Verdict:** gated-tighter (done).

### Clouds — *production*
- **Family:** volumetric water/ice bodies, approximated as canvas puff-clusters with a time-noise lifecycle.
- **Inputs:** low/mid/high cover, wind, humidity, sun/moon dir + up-ness, `cloudBase` tint, `simNow()`, a
  location+day **stable seed**.
- **Gate:** clear (`cov<0.02`) paints nothing; lit-top/shaded-base volume; sun-side silver-lining rim
  (`sl·max(0,sCos)·0.85`); moon rim is **physical-only** (`moonLit`); per-class transmittance attenuates *flux*,
  not colour; bounded top brightness; coverage eases (no reseed/slideshow); advection ~25–30%/min at moderate
  wind + slow morph.
- **NOT:** a scrolled static texture; a uniform grey blanket; pop-in on refresh; lamp-bright blobs; the moon
  showing through a heavy deck.  **Verdict:** keep (advection/continuity load-bearing).
- *Improved (2026-06-16):* overcast now reads as a leaden ceiling — the sky tint behind the deck was neutralised +
  strengthened (`WX.overcast`), the overcast `cloudBase` darkened, and high-coverage puff opacity raised (all
  overcast/coverage-gated; broken & clear unchanged, motion preserved, moon stays opaque). Final aesthetic dial is
  the maintainer's.
- **Current approximation; PROPOSED R003C finding.** The `0.85` multiplier is a display-rim
  coefficient, not a cloud-droplet asymmetry parameter. `facing` is the positive camera-ray/Sun
  cosine; `sCos` describes the puff-side direction toward the projected light. Neither the existing
  cosine rim nor a substituted aerosol HG parameter establishes thin-edge radiative transfer.
  The [S4 research record](docs/state-contracts/R003C-S4-research.md) recommends V0, retaining
  this disclosed approximation. That recommendation awaits independent physical review and a
  recorded disposition; no phase-function candidate is adopted here.

### Fog / haze / humidity — *production*
- **Family:** aerosol / water-droplet participating media.
- **Gate:** haze **desaturates** + softens (stars, Milky Way, `starBlur`, aerial perspective) and warms the
  night airglow dome (`nightness·(0.06 + 0.20·haze + 0.10·humid + 0.55·LPOLL)`); fog is a distinct low CSS band
  shown only under `data-fx=fog`.
- **NOT:** a second cloud deck; haze that *adds* saturation; decorative directional inscattering cones (those
  create fake godrays — only the gated crepuscular shafts may use a cone).  **Verdict:** keep.

### Heat / cold / material cues — *production*
- **Family:** thermal/material state.
- **Inputs:** apparent temperature `feels` (which already folds in humidity + wind), via `wxDrivers`.
- **Gate:** `heat=r(feelsC,27,40)`, `cold=r(feelsC,8,−8)` → `warm=0.20·heat`, `cool=0.22·cold`, `frost=0.5·cold`;
  soft-light, **sky only (z-index 0), never the prayer panel.**
- **NOT:** a strong cast; a shimmer wobble loop; tinting the panel; keyed to raw air temp.  **Off:** warm→0 below
  27 °C, cool/frost→0 above 8 °C.  **Verdict:** keep (feels-like already incorporates humidity/wind).

---

## Group 2 — Discrete optics (gated, registered to the visible sun/moon)

The displayed halo, sundogs, pillar and crepuscular shafts register to the **visible corner-sun**
screen position (`--sunvx/--sunvy`). A halo centred mid-screen away from the sun is a bug.

### Crepuscular rays — *production (shipped)*
- **Family:** geometric shadowing / Mie shafts through broken-deck gaps.
- **Gate:** `broken=clamp(1−|clMid−0.45|/0.42)`; `ray = min(0.5, clamp(e/8)·broken·(1−0.8·clLow)·clamp(0.3+0.7·
  humid)·directional·(fog?0.25:1))` with `directional = 1 − cloud²` (total cover) and `humid = clamp((dewC − 8)/(22 − 8))` (dew point, °C) —
  needs a **sun above the horizon + broken mid cloud + participating haze**; 0 in clear-dry and 0 in solid overcast.
  A heuristic gate, not shadowed-beam transfer; `clamp(e/8)` is 0 for e ≤ 0, so twilight rays (Sun just below the
  horizon) are not shown.
- **Shape:** soft radial shafts from the visible sun, fading from source.  **NOT:** a hard conic sticker; a single
  diagonal slash; a lens flare.  **Verdict:** keep.

### Anticrepuscular rays — *computed and hidden*
- **Family:** the far end of the same shafts, converging by perspective at the physical antisolar point.
- **Display:** the CP9 rule (`7fe3ba1d`) in `tools/build_native.py` applies `display:none!important` to
  `.atmo .anticrep` in both generated entries. The fan is retained hidden pending the owner's R003C
  disposition selection. `debugOptic=anticrep` forces the hidden value. For this optic, the override
  affects the hidden scalar and is recorded in diagnostic provenance. An anticrepuscular crop requires
  a comparison build that exposes the layer.
- **Gate:** the natural producer inherits the crepuscular gate and halves its scalar (`antiCrep = ray·0.5`).
  `paint()` publishes `--anticrep = 0.8·antiCrep` (up to 0.20 naturally and 0.64 when forced).
  These values are inputs to compositing.
- **Geometry:** the authored fan converges below the card at `--antix = 100 − sm.x` (mirrored timetable
  arc x). That point differs from both the physical antisolar projection and screen-space opposition to
  the corner Sun. AGENTS gate C includes this optic in its visible-Sun registration requirement.
  R003C G-C owns the decision about how that requirement would apply if the fan were shown.
  See [the S3 contract](docs/state-contracts/R003C-S3.md).

### 22° sun halo — *production + `&debugOptic=halo`*
- **Family:** ice-crystal refraction (cirrus).
- **Gate:** `cirrus=clamp((clHigh−.06)/.34)·clamp((.72−clHigh)/.42)·(1−clLow)·(1−0.55·clMid)`; `sunHalo=cirrus·
  sunUpO`.
- **Shape:** a discrete ring at the visible sun, **dark inner gap**, red-inner→blue-outer.  **NOT:** a filled
  glow; a saturated rainbow; a centred no-gap bloom.  **Off:** no cirrus, thick low/mid cloud, sun down.
  **Verdict:** keep (registered to visible sun).

### 22° moon halo — *production*
- **Family:** ice-crystal refraction around a bright moon.
- **Gate:** `lunarHalo = clamp((clHigh−.06)/.34)·clamp((.66−clHigh)/.42)·(1−clLow)·(1−0.7·clMid)·moonLume`.
- **NOT:** an aureole hugging the disc (that is the droplet corona); by day / new moon / thick cloud.  **Verdict:**
  keep. **`&debugOptic=lunarhalo`** now forces the moon halo independently for QA (the sun `halo` key is unchanged).
  *Geometric limit (accepted by design):* the moon sits in the top-right pocket ~56 px from the top/right card edges,
  so a true-to-scale ring (r≈135 px) necessarily extends past them; the card's `overflow:hidden` clips it to a clean
  **partial arc**. A radius small enough to fit fully (≤~56 px) would collapse into a corona/aureole and break the
  "distinct 22° ring" contract, so the partial arc is kept — it reads as a coherent halo curving around the moon.

### Parhelia / sundogs (+ parhelic band) — *production + `&debugOptic=sundogs`*
- **Family:** plate-ice refraction; two spots flanking the sun at the **same elevation**, a low-sun phenomenon.
- **Gate:** `sunDogs = cirrus·sunUpO·clamp((12−e)/12)`.
- **NOT:** vertical; a full ring; saturated blobs; present at high sun.  **Verdict:** keep.

**Lunar light gate (all lunar optics).** Every lunar optic above and below multiplies by the one
`moonLightEligible` decision (`moonLume` is zero when it is false), and the `lunarhalo`/`paraselene` forces apply
only when it is true. It is false near-new, below the horizon, by day, and with no presented Moon surface
(`surface-unavailable`, R0033). Earthshine is not a light permission: it belongs to the opaque disc's material and
stays visible on the calendar Moon when `moonLightEligible` is false. The R0041 fault-path phase disc (an untextured,
disclosed renderer-failure fallback) changes none of this: the light record under it equals the record under the V5
tier for the same instant, and it never raises any lunar optic (`docs/state-contracts/R0041.md` §7.2).

### Paraselenae / moondogs — *production + `&debugOptic=paraselene`*
- **Gate:** `moonParhelia = cirrus·moonLume·clamp((14−moonSky.alt)/16)` — rare; bright moon + cirrus + low moon.
- **NOT:** vertical; a ring; rainbow.  **Verdict:** keep.

### Sun pillar — *production + `&debugOptic=pillar`*
- **Family:** reflection off oriented plate/column ice crystals (cirrus or cold diamond-dust).
- **Gate:** `D.cold · clamp((6−e)/8) · clamp((e+5)/7) · (0.45+0.55·cirrus)` — cold air (ice-crystal proxy) + a low
  sun; the 0.45 floor admits a diamond-dust pillar without cirrus (physically real in very cold air).
- **Shape:** a narrow **vertical** column through the low sun.  **NOT:** a diagonal beam; a crepuscular ray; false
  dawn.  **Verdict:** keep (cold-gated; defensible).

### Atmospheric refraction / low-sun flattening — *production (shipped; presentational)*
- **Gate:** `--sunflat = 1 − 0.20·clamp((4−e)/8)·clamp((e+3)/4)` — only near the horizon, strongest at sunrise/set:
  at most 7.7 % (scale 0.923 at e = 0.5°), none at e ≤ −3° or e ≥ 4°. Real refraction compresses a horizon-touching
  disc to about 0.84 (Bennett 1982), so this understates it; the sky astrometry itself is geometric.
- **NOT:** applied at high sun; over-ovalised.  **Verdict:** keep.

### Aurora — *production (gated, simulated)*
- **Gate:** `|lat|≳55° · deep-dark · low cloud · (1−moon) · (1−LPOLL)` — a *simulated* presence (no Kp data), so
  it never shows at low latitude.  **NOT:** at low latitude; in bright twilight.  **Verdict:** keep (honestly
  labelled a simulation).

---

## Sun white-balance / tone-mapping (the corner-sun body)
*Corner rays* (`.suncorner .rays`, shipped): opacity `--sunamt·(0.10+0.30·clamp(e/30))·T_cloud`, `T_cloud` from the
per-class table in `nativeSolarPresentation`; no other weather gate. They are a radiant-body presentation, obstructed
with the body by the painted-cloud mask, not crepuscular shafts. *Limb:* linear limb darkening `u = 0.6` below 40°
(full weight to 10°), compressed by the ACES tone map; see DESIGN.md.
Scene-referred radiance → attenuate → tone-map (not display-colour × a weather mute). Kasten–Young airmass +
Beer–Lambert + per-class cloud transmittance + CCT(elevation) blackbody → ACES. The nucleus clips to a defined
white body even through cloud; cloud desaturates toward **warm-white, never grey/purple**.  **Verdict:** keep.
*Honest limit:* headroom/constants are tuned for a pleasing clipped nucleus, not radiometric; baked per
gradient-stop in JS because CSS can't composite in linear light. Current routing is
`nativeSolarPresentation()` for the colour/flux calculation and `paintSolarPresentation()` for
publication. Both `atmosphere()`/`paint()` and `paintCelestialWithoutTimetable()` use those owners;
moving this calculation out of `paint()` is not an outstanding R003C change.

## Validation smoke matrix (screenshots / `qaState` / `tests/smoke.html`)
clear day (defined sun nucleus) · sunrise (low-left warm) · sunset (warm sky) · clear night (stars + twinkle) ·
bright-moon night (local star wash, opaque disc) · cloudy night (moonlit rim) · overcast (warm-white sun, **no
grey/purple blob**; **no Belt of Venus**) · fog/haze (desaturate, no fake cones) · rain & thunder (only with
observed precip evidence) · snow · dawn/twilight (**no painted band/cone**; bright moon → no false-dawn) ·
low-sun + cirrus (halo/sundogs ringing the **visible** sun) · debug-forced optics (`&debugOptic=…`).

## Truthfulness non-negotiables (upheld)
No forecast-only data claims live rain/thunder; no rain/lightning without observed-precip support; ambiguous/stale
→ fail safe to cloud/overcast/haze; `qaState().wxTruth` exposes the source chain; no random optics; no decorative
diagonal slashes; no "physics" claim without a gate.
