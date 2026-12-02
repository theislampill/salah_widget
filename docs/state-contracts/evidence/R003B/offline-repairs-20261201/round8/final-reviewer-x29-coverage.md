# Independent provisional X29 preparation coverage review

Scope: read-only source/inventory review on 2026-12-01, before final committed candidate binding. This is a preparation finding, not native evidence, visual acceptance, an amendment, or closure authority. The exact final report must rebind these findings to the immutable candidate. The original broad X29 row remains applicable; the 27 watches per engine plus nine delta sequences are one subset of its evidence.

## Blocking missing S1 preparations

The S1 product changes the rectangle through which both preview and refined sky raster are presented. The change can affect the sky and the backdrop used by visible screen-blended native optics even when those optics' own source is unchanged. The existing S1 inventory has owner/day/near-Fajr/clear-night, four daytime weather cells, forced halo and natural cirrus, five clear-night Moon phases, handoffs, performance and the new watch/delta supplement. It does not yet provide the following nine named still preparations:

| Named case | Existing gap | Required bounded preparation |
|---|---|---|
| Sunrise with visible low-left Sun | Near-Fajr is not a demonstrated sunrise scene; no distinct sunrise S1 recipe | Fixed physically eligible low-Sun instant and inputs, A/A2/B raw/composite capture, retained body/solar altitude and effective scene readback |
| Warm sunset | No S1 dusk recipe; owner15:15 is not sunset | Fixed sunset instant and inputs with the same identity/capture custody |
| Moonlit night clouds | S1 night and all Moon-phase recipes are clear; supplemental night watch is also clear | Eligible presentable bright Moon plus actual cloud layers and lunar-light permission, retained native/refined inputs and any simulation divergence |
| Forced sundogs | S1 registration forces only halo | Named `debugOptic=sundogs` fixture, actual permitted opacity/visibility and visible-Sun context |
| Forced pillar | No S1 pillar fixture | Named `debugOptic=pillar` fixture with actual readback and visible low-Sun context |
| Crepuscular ray | Neither S1 cirrus nor generic cloud50 is an admitted named ray stimulus | Controlled broken-cloud/haze/daylight input; read actual `--ray` and visible `.godray`. No nonexistent debug force switch |
| Lunar halo | Clear Moon phases do not establish a halo | Eligible night Moon with `debugOptic=lunarhalo`, actual light eligibility/presentability and `.mhalo` visibility/opacity |
| Lunar paraselene | Clear Moon phases do not establish paraselenae | Eligible night Moon with `debugOptic=paraselene`, corresponding actual permission/visibility/opacity |
| Lunar corona | No water-droplet Moon scene | Controlled thin water cloud/fog inputs and actual lunar-corona permission/visibility/opacity. No nonexistent corona force switch |

Every new route needs a fixed, listed finite recipe and actual captured stimulus readback. Merely adding the name to prose, force flag, or inventory cannot establish that the required phenomenon was available. Unavailable stimulus must withhold its visual evidence; no numerical visual PASS should be introduced. Native acquisition and owner/panel judgment stay pending.

## Source-domain basis and genuine no-effect case

- `tools/build_native.py` lines106/110 and generated `real-sky/native-sky.css` change the sky canvas rectangle. Lines112–123 retain native discrete optical layers while hiding superseded diffuse surfaces.
- `src/native/index.html` lines100–110 and228 place halo, sundogs, pillar and godray on `--sunvx`/`--sunvy` and use `mix-blend-mode:screen`. Their visible composite can depend on the changed S1 backdrop.
- The same authored source lines198–200 gives lunar halo, paraselene and corona screen blending. Their initial `visibility:hidden` is **not** a permanent exclusion: `paintLunarOptic` at3296 writes `visibility:inherit` when the admitted optical value is positive, subject to existing ancestor guards. Lines3460–3479 derive lunar eligibility and distinguish ice/water cloud inputs. They are applicable S1 composite scenes.
- Anticrepuscular is different. The native generated CSS unconditionally applies `display:none!important` to `.atmo .anticrep` (builder116; generated CSS11), and the product changes do not alter that rule. Its authored force flag cannot make this hidden native layer a visible fixture. Retain a hidden-preservation observation and the existing ownership/limitation; do not claim a visible anticrep proof or implement the separate R003C phenomenon here.
- Similarly, a painted false-dawn band/cone is not a supported feature to acquire: native source has deliberately removed it. The existing near-Fajr physical-sky capture is the appropriate regression observation that no such artificial layer appears. This is not permission to omit the sunrise/sunset physical sky.

The S2 product changes only the four solar anchor positions/transitions and their exact writer values; it does not change Moon phase/material/light calculations or lunar-optic inputs. Existing S2 gate-C recipes cover forced halo/sundogs/pillar at the three filed times plus native cirrus/crepuscular; healthy cells cover owner/day/sunset/cirrus. Existing S2 whole-scene watches/deltas now provide night/reduced/full context. Unchanged lunar-domain combinations can be treated proportionately for the isolated S2 change only with that source basis and verified absence of an affected solar presentation in the chosen night context. This does not excuse S1's changed night backdrop, and separate S2 adoption cannot borrow S1 campaign execution.

## Existing preparation mappings

| AGENTS case | Existing route before the above additions | Scope of the evidence |
|---|---|---|
| Clear-day apex | S1 primary-day, owner; S2 healthy-day | Whole raw/composite scene; visual nucleus judgment remains pending |
| Overcast warm-white Sun | S1 weather-overcast; new delta forecast also includes overcast | Eligibility and actual Sun appearance must be judged; a weather code alone is not a visual verdict |
| Halo | S1 registration-halo and cirrus; S2 gate-C halo/cirrus | Existing forced/natural scenes and numeric registration controls |
| Crescent/half/gibbous/full/new Moon | S1 registration phase cells | Existing retained raw/full-card frames, separate actual opacity interventions; actual eligibility and native/refined divergence remain disclosed |
| Moon opacity | S1 actual-presenter series with opaque-disc and planted-star discriminators | Instrument qualification is not an observed campaign PASS |
| Day clouds/rain/thunder | S1 cloud50/overcast/rain63/thunder95precip5 | Existing weather admission and origin/pixel captures |
| Star twinkle | S1 scintillation/R0035 join plus real-time night supplement | Actual pixels/native timing required, never qaState hash |
| Header buckle zoom/header/footer | S1 geometry whole cards and 4x upper-card crop (covers header), 8x corners; whole-scene raw captures | Existing geometry and visible crops support review; the panel still must inspect cut-out and readability |
| Near-Fajr | S1 primary-fajr plus new near-Fajr watches | Physical twilight/no painted dawn, not a substitute for sunrise |
| Real15–60s motion,5m/15m/60m/day deltas, reduced/full | New listed20s watches and discrete clock-target sequences, each A/A2/B and3E | No≥30fps or continuous day/live-renewal proof. S2 required native return clips remain separate |
| Sequential specialist roles and≥5 skeptics | Proposed viewing pack names seats and verdict fields | Preparation exists; no judge/owner execution or acceptance exists |

The current supplement's explicit limitation that it covers only its named watches/deltas is correct. Contracts, inventories and the after-work matrix must not imply complete X29 visual evidence or every named still is provided by that subset. Once the nine applicable preparation gaps are concretely addressed, a new immutable candidate review is required; all native, panel, owner and release gates remain separately pending.
