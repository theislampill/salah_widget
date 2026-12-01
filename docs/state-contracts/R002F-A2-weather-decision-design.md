# R002F-A2 — one weather-facts decision (draft)

**Status:** design and executable investigation; no production implementation, visual approval, R002F acceptance, or closure. The owner requested this analysis and a draft PR on `pro/r002f-a2-weather-decision-20261130`, with no issue comments or writes to main. This proposal leaves the activation choice open for the owner. It recommends independent factual publication with the existing particle-specific permissions.

**Source:** `main` at `004339e4741a4478c49dc963489f4ad50f3cf20d`, tree `8f86fb543152de9912ad1c0c92b39ca154dd4b4b`. The issue **body** of [R002F / #96](https://github.com/theislampill/salah_widget/issues/96) was read; no comment history or private fix branch was used. Source references below are to that commit, not to the historical line numbers embedded in the issue/registry. `S` means `src/native/index.html`; `G` means generated `index.html`. Generated runtime blob: `bac8ad890f9b6fe3150e01c97ddfc864d029760c`; SHA-256 `9b9036e443fcaee8bc0f7f2ffd5e78edd433d87136e60672cf13511cdad55b61`.

## 1. Finding and scope

The existing `weatherDecision` already reconciles much of the evidence. The defect is that a decision is not the sole owner of all immediate publication. `paint` writes related facts in a sequence that is interspersed with optional work. Other entrances recalculate eligibility at different instants. Successful writes, cloud authority, whole-theme success, last-header receipt and the frame scheduling markers have different meanings. An exception can commit a prefix; an unchanged cloud receipt can then prevent repair; a consumed second/dirty marker can postpone another full render.

The immediate scope is current condition/temperature, their title and accessible descriptions, and rain/snow/lightning authority and its truthful receipt. Inventorying a weather-dependent optical or palette consumer below does **not** authorize changing that art, cloud coverage, sky identity, renderer, scientific core, TTL, provider, acquisition cadence, prayer policy or Snow rendering rules.

The owner rule is preserved: source and receipt ages are each eligible in **[0, 900000] ms**, and unavailable at **900001 ms**; a future value is ineligible. A ready eligible replacement is selected directly. No intermediate unavailable publication is needed simply because the previous record expired. A failed provider attempt does not erase a still-eligible accepted record. Explicit synthetic and forecast preview retain their separate provenance and existing policies.

### Exact-main counterexamples and controls

The Node probe executes the actual generated native script through the existing admitted VM adapter, holding the final boot call. Optional sky/Moon modules and the CSS compositor do not execute; their host boundaries are controlled. It substitutes DOM/canvas/clock/network boundaries; it is not a screenshot or a claim about browser compositing. It checks direct sink values and receipts rather than treating `qaState()` as an atomic snapshot.

| Sequence | Observed on this pin | Interpretation |
|---|---|---|
| Rain 24 accepted and displayed; accept Clear 27; throw once at lunar `--mcorona`; deliver two callbacks in the same second | Header remains Rain 24; weather has accepted Clear 27; later next-second full render repairs it | Optional paint can block a factual writer, and scheduling has no factual mismatch retry |
| Same admitted Snow record and clock; throw at `--accent` versus `--mcorona` | Early prefix retains precipitation off; late prefix has Snow/on and `--rain-op = 0.560` | Deterministic inputs do not determine current output without accidental paint progress |
| Adopt America/New_York for an explicit 2026-03-08 02:30 scene previously resolved in Asia/Riyadh | Overcast 20 remains beside the unavailable simulation-time status | Invalid-clock early returns bypass the weather owner |
| Hide while Rain is valid; advance beyond TTL; resume, with successor absent or already accepted | At the end of the native resume task prayer is current but old weather can remain; the next callback repairs it | S1 only owns prayer; optional renderer reconciliation is not a weather publication guarantee |
| Start at TTL; the final optional sky-preview call advances the wall clock 1 ms after loop reconciliation | Callback returns with expired Rain 24 and precipitation still enabled; following callback withdraws | A fence before the last optional work is too early |
| Cross TTL inside the final header lookup on the normal timetable path | Direct render retains both captured old outputs; the visible-loop reconciliation withdraws both | The reported unavailable-temperature/active-rain combination is not reproduced at a returned native-owner VM callback by these daytime, with-model paths |
| No-timetable branch: sample between temperature withdrawal and subsequent effects withdrawal | Temperature is empty while precipitation is still on inside the synchronous writer prefix; both are off at task end | Internal non-atomicity, not evidence of a painted mismatched frame |

**Opacity correction:** `0.560` is the shared `--rain-op` target computed from a 1.5 mm Snow record (S3495–3502). Rain keyframes read it (S252); Snow keyframes use their own `.95` stops (S253). Neither a dataset nor that custom property proves actual flake alpha or visible pixels.

## 2. Source and publication inventory

All ranges in this table are in the pinned authored `S` unless marked `G`. The table includes subordinate presentations so that a future fix cannot accidentally call a new clock or retain a stale memo through a helper.

| Presented fact / consumer | Writer and input | Opportunities today | Cached or latched intermediates from record to presentation |
|---|---|---|---|
| Current condition, icon and temperature | `weatherHeader` 2068–2080; `paintWeatherHeader` 2082–2090; raw/model/effect codes, admitted temperature, day/night | End of complete `paint` 3646; no-timetable 3864; invalid-simulation `render` 3857; withdrawal 3013; target reset 4223 | `weather` 1434–1510; `selectedWeather` 1521–1526; target cache 1540–1547; decision cache 1956–1993; captured `A.info` 3366; `#wi.textContent`, `#wt.textContent`; `_lastWeatherHeader` assigned only after the whole header writer |
| Accessible condition and source/quantity claim | Same header writer: `#wi.title`, role, `aria-label` 2085; `weatherInformation` 1996–2059 | Same entrances as visual header | `_weatherInformationCache` keyed by decision/day/zone 1996–1999,2058–2059; strings include interval amount/rate, source time, model/preview/direct distinction; separate DOM writes can stop at different prefixes |
| Detailed current/nearby/approach/forecast explanation | `#weather-information.textContent` 2087; `describeWeatherInformation` 2061–2065 for icon and local settings buckle 2088–2089 | Header publication | Current model, optional QA-only present fixture, spatial expiry, approach interval and hourly track are separate evidence inputs 1901–1944,2036–2057; header/decision memos; retained `aria-describedby` token lists. A current record alone cannot reproduce all these facts |
| Immediate rain/snow type and permission | `paint` dataset `fx`, `precip`, `lightning` 3638–3641; `withdrawWeatherEffects` 2996–3002 | Complete theme prefix; cloud withdrawal; no-timetable withdrawal 3869 | `visualPermissions`, render/appearance codes, rate 1962–1987; `A.cls`; previous dataset values; `_lastWeatherEffects` 2988–2995. Dataset `fx` also changes non-particle veil/contrast; it is not exclusively a factual gate |
| Particle ink, lean and light gate | `--wind-dir`, `--rain-slant`, `--rain-angle`, `data-rain-light`, `--snow-slant`, `--rain-op` 3618–3623; amount/rate, admitted wind, camera, solar altitude | Before cloud authority and precipitation enable in `paint`; zero on withdrawal | `A` 3495–3509; actual CSS animations 248–278; rain-only day and reduced-motion display guards 163–166,237–240; existing Snow behavior differs. Target opacity is not computed opacity |
| Which individual drops/flakes appear and originate under a column | `buildWeather` 2517–2531; `tieRainToClouds` 3155–3167 | Scene establishment 2501–2514, then cloud cadence / reduced-motion dirty painter 4404–4408 | One retained 32-drop/40-flake pool, inline positions and display masks, `_rainTiedFx`, mutable `_colDens`, column maximum. Dense profile: relative density strictly > .16; absent/weak max < 2: existing ungated fallback. A current input receipt is not a completed raster/mask receipt |
| Lightning enable, strike geometry and flash | Dataset 3640; `_lastBolt` and `.bolt path` 3817,3893–3895; bucket from scene time | `render` finally, including after a theme failure; CSS flash cadence 254–261,277–278 | Separate lightning permission; retained `_lastBolt`, path, CSS animation phase. Model thunder is never direct lightning authority |
| Cloud/weather authority consumed by effects and refined sky | `applyCloudState` 3555–3574; `publishCloudAuthority` 2980–2986; `withdrawCloudState` 3004–3014 | `paint`; every visible callback 4403; generated host capture; scene/reset paths | `_cloudPublication` decision/record/scene/mode/receipt 2960–2986; `cloudState` targets and eased coverage; `_cloudReady`, `_cloudDirty`, density/canvas 3091–3150. Valid A→B handoff permits the still-eligible A publication while B awaits ordinary paint 2973–2978. `changed` at 3006 gates whether header/effects are rewritten; it is not fact-sink pending |
| Solar optical permissions and targets | `atmosphere` 3444–3479; `paintSolarPresentation` 3225–3264; `--ray`, halo, sundogs, pillar, anticrep targets 3625–3636 | Complete theme; zeroed on weather withdrawal 3000 | Selected cloud layers/humidity/temperature, physical Sun or retained arc fallback, diagnostic override; `A`; CSS targets and transitions 100–115,228–232. Visibility/opacity after fade is distinct from authority. No artwork change proposed |
| Lunar halo, corona, paraselenae and cloud-related optical permission | `lunarPresentation` 3266–3295; `paintLunarOptic` 3296–3307; targets 3637,3642–3643 | Complete theme; withdrawal 3001; no-timetable celestial 3310–3327 | Current weather layers + one Moon-light permission; `_moonLightSurface`; `A`; inline `visibility:inherit` held until a later computed-opacity read reaches zero; CSS fades 198–200. A failure here presently prevents the later header |
| Weather tint, accent, text/contrast, veil/fog and scene mood | `WX` table 2916–2927; `atmosphere` 3388–3442; palette writer 3585–3594 and thermal targets 3614–3617 | Early theme prefix; data-fx selectors also react to gate writes | Solar palette `S`, admitted weather drivers `D`, class and `A`; typed colour transitions 27–49; `data-fx` affects scrim/veil/contrast 141–143,264–273,406–409; accents affect prayer UI 379,388–430. Palette is outside immediate factual repair; preserve its owner and continuity |
| Refined weather inputs and cloud/solar mask publication | Generated host weather capture `G9004–9051`; cloud capture `G2680–2718`; final guards `G3330–3489`; authored `cloudPublicationCurrent` 3023–3025 | Worker/capture/preview opportunities, including optional last `sky-preview` 4413 | Captured eligible weather subset, scene identity, cloud receipt and raster, pending decoded mask/preview pixels. Some capture calls reconcile clouds as a side effect. This is not a guarantee that every resume path repairs facts |
| Last-presented diagnostics | `_lastWeatherHeader` 2090; `_lastWeatherEffects` 2992; `_lastMoonPaint` 3666–3673; `_lastRender` 3887–3894; `qaState` 3970–4108 | At each respective writer/attempt; read on demand | Four different receipts plus freshly recomputed candidates and actual dataset values. Theme `fx:null` means theme did not finish, not that particles are off. None proves the entire weather DOM matches one current decision |
| Optional diagnostic and SIM text | DEBUGLAYERS 3647–3657; debugMotion/history 4123–4142; SIM label 3962–3965,4401,4430 | End of theme; elapsed-second telemetry; advancing clock/initial loop | Prior text, ring history, separate clock reads; invalid simulation hides/restores elements using `_simHidden` 1049–1065. Debug output is not ordinary weather authority |
| Settings location-fix age (related, outside current-weather facts) | Pin title/ARIA 4534–4547 | Form population and edits/fix 4578,4620,4651,4717,4750 | Location-evidence acquisition timestamp and last painted title; no continuous minute updater. This is not the current-weather TTL |

Admission and retained state remain separate from all writers: live fetch 1618–1646, cache 1549–1556, source/receipt eligibility 1511–1520, explicit/forecast substitution 1766–1805, and record/code gate 2883–2898. Cache storage may survive six hours; it never renews current authority. The decision memo's upper bound already includes both current ages, fixture/spatial/arrival boundaries and forecast expiry (1989–1993). Fixing the publication defect does not require removing these correct rules.

Relevant registry entries: ISM-WX-001/002/005/009, ISM-SKY-003/004/005/032/035. Some registry prose retains historical observations and old line numbers; the executable source above takes precedence for this investigation. `R002F.md` §3a and §4 preserve the no-timetable header/withheld-effects policy and the weak-profile fallback. `R0040.md` preserves label/amount distinctions, daylight rain suppression and motion policy. Its generic word “particles” must not silently widen the actual Snow-specific scope in this repair.

## 3. One pure decision, independently published

### Input boundary

Proposed interface:

```js
decideWeatherFacts(stored, clockSample, permissions, overrides) -> WeatherFacts
```

This is a pure projection: no DOM, storage, network, mutable memo, `Date.now()`, `simNow()`, global timezone lookup, receipt adoption, or optional renderer call. Repeating identical value inputs gives identical semantic outputs. Freeze or copy the admitted primitives; never retain a mutable producer object as the only identity.

The four input groups must actually contain the following information; concealing these dependencies in helpers would recreate the defect:

1. **Stored evidence:** admitted current record or none; original source/receipt timestamps, interval, units, target/generation, quantities and provenance. For the existing detailed accessible summary, supply the already-existing hourly-track and QA-present/spatial/approach envelopes as explicit read-only inputs as well. A lone current record cannot determine those independent claims. This proposes no replacement store or new source.
2. **One coherent clock sample:** real UTC for live freshness; scene UTC derived from the same clock read/anchor; zone; readiness including an invalid gap/fold; runtime/clock/zone epoch. Monotonic time remains the scheduler's input, not evidence freshness. A zone adoption produces a new sample before publication, including failure to resolve an explicit scene time.
3. **Existing permission inputs:** target and lane; day/night choice used by the header; no-timetable policy; daylight or current permitted solar fallback; reduced/full-motion choice; camera and admitted wind when deriving lean; valid scene/origin identity and completed profile/mask status. Preserve allowed A→B cloud handoffs and current absent/weak-profile behavior. A stale or partially rewritten profile is not the same as a current deliberately absent profile.
4. **Simulation overrides:** explicit weather and amount, held/advancing preview mode, admitted track range/no-track fallback, declared diagnostic provenance. A forecast preview does not become a live current observation. No live model thunder grants lightning.

For the alternative policy only, permissions additionally contain an explicit atmosphere-completion receipt for the **same relevant inputs and scene**. A last-success Boolean from a previous Rain scene cannot authorize a new Snow scene.

### Complete immediate output

Return one immutable value containing the selected authority identity and expiry bound of currently consumed evidence; the intended condition/icon/temperature; title, ARIA label, detailed description and owned description associations; precipitation type and permission, supported rate/amount, opacity **target**, lean/light/motion/origin controls or their retained narrow input contract; lightning permission; and reasons for absence. Preserve raw code, rendered label, appearance category, model-effect permission and direct-observation authority as distinct fields.

An unknown condition is not Clear. A valid rain category with missing amount can be labelled while its particles stay off. Zero amount follows the already accepted dry-cover rule. A permitted effect suppressed for darkness, reduced motion, missing timetable or its own scene inputs remains a valid label-only decision. Its correct off state is not perpetually pending. The function does not choose sky colours, cloud coverage, optional optical intensity or new art.

The executable model in this PR is a specification over normalized semantic fields, not a second production icon/ARIA formatter or a scientific renderer. Its explicit abstraction limits and any retained simplifications are listed with the generated plan; production integration must reuse/rehome the existing exact label and evidence rules rather than treating test text as new copy.

### Publication opportunities and writer ownership

Evaluate at every opportunity that can expose or invalidate facts: accepted current/track/fixture adoption; cache adoption; boot and configuration reset; clock/zone/mode adoption, including failure; every visible callback regardless of `_lastSec` or `_renderDirty`; expiry reconciliation; explicit control renders; and resume/restoration before exposure. Keep S1 prayer first on resume, then weather facts, then optional Moon/sky work. Recheck after the last optional work before returning to the event loop. A provider failure is an opportunity to reconsider the accepted evidence, not a reason to delete it.

Each factual sink has one idempotent writer, its own exception boundary and a direct readback. At minimum distinguish icon, title/ARIA role/name, temperature, detailed description, owned description references, effect type/controls, precipitation enable and lightning enable. Prepare strings and control values before committing. Write dependent particle controls while their common reveal is closed, verify them, and open the reveal last. The existing shared `data-fx` also controls scene artwork: either retain that side effect explicitly or separate particle type from appearance before granting it an independent owner. Do not accidentally turn a factual repair into a palette change.

Remove the old authoritative writes from optional `paint`/withdrawal callers when integrating; a late paint must not overwrite the new decision with an older captured value. Optional painters can consume the decision, and an optical failure can be recorded, without calling or skipping the factual writers.

For writer `i`, derive `pending[i]` from **intended semantic payload, lineage and validity versus actual exposed/read-back payload and suppression state**. Do not derive it from “changed”, a successful cloud receipt, a remembered attempted write, the second bucket, or a pre-cleared dirty flag. A valid result hidden because its writer failed remains pending. A correctly unavailable/off result is complete. After a successful write, update only that writer's acknowledgement; a whole-facts receipt is complete only when every applicable sink agrees. Retry pending sinks at the next existing opportunity without waiting for a second change and without adding a timer manager.

Independent writers do not by themselves guarantee that a failing setter cannot leave obsolete text. The proposed model therefore makes its independent safety-suppression primitive explicit. A real implementation must prove it covers visual text, title, accessible name and descriptions referenced by **both** the icon and the settings buckle. CSS hiding or `aria-hidden` on a referenced description alone is insufficient. Preserve unrelated description IDs, the buckle's settings name/role/focus and persistence message. Do not write “Weather unavailable” as a generic fault fallback while the successor is eligible; suppress the unpublishable claim and record pending instead. This fault-only suppression can produce a temporary omission, and is not a claim of uninterrupted presentation.

If both the writer and its independent suppression path fail, no software model can honestly assert that the exposed DOM is safe. Report unknown/unverified presentation and retain pending; do not fabricate a successful receipt. This is an explicit limit, not a waived invariant.

### Time crossing during synchronous work

“One sample” means one sample per **publication attempt**, not one early sample for an arbitrarily long frame. After the final optional work, always take a new shared sample and rederive the **entire** factual decision before exposure. This also detects an initially future record becoming eligible: an expiry bound for consumed evidence does not enumerate all future eligibility starts. Apply only changed semantic outputs. Never re-read the clock separately inside header and particle writers.

Only semantic boundary/version changes cause a repeat; ordinary advancement within the same valid interval must not create an endless equality failure. Bound same-task recovery; if inputs keep changing or the publication itself fails, independently suppress affected claims and leave them pending. The existing next opportunity provides the retry. A valid successor already present is included before the decision is derived, so the old expiry cannot force an intermediate unavailable state.

The Node model proves state at script-controlled boundaries. It cannot prove compositor behavior while JavaScript is blocked, pixel-level fades, accessibility event timing, or correctness under arbitrary simultaneous failure of all write/withdraw paths. Those require native qualification and, for unbounded main-thread blockage, a separate claim about what the platform can guarantee. This draft does not add timers or a general clock manager to disguise that limit.

## 4. The activation decision

| Policy | Same Snow and its own valid inputs; early vs late optional fault | What the user sees / trade-off | Required deterministic rule |
|---|---|---|---|
| **Independent particle publication — recommended** | On/on, subject to the same existing Snow and origin gates | Current Snow label and falling Snow can remain truthful while an unrelated halo/accent update fails. A genuinely missing particle input can still withhold particles. This avoids making an artwork fault look like Snow stopped | Selected authority + particle-specific amount/type, valid scene/timetable/origin, applicable light/motion/geometry rules. No dependency on success of unrelated paints |
| **Whole atmosphere completion** | Off/off | Current Snow label, no particles for the failed attempt. Simple conservative composition rule, but a persistent corona failure can prevent Snow indefinitely; unrelated software faults can make precipitation disappear/reappear | Explicit completion for this exact scene/input snapshot; final fail-off dominates all earlier prefixes and runs before lightning. Next successful eligible completion restores particles |

Both policies must publish the header and accessible information independently. Neither may retain expired particles, borrow a completion from another scene, infer authority from `--rain-op`, or use whether a particular statement happened to execute as the rule.

The physically required coupling is to precipitation's own source, type/quantity, movement, light where applicable, and permitted cloud-origin/scene relationship. Lunar corona, colour accents, debug text and unrelated sky publication have no physical authority over whether admitted Snow exists. Preserving coherent atmosphere is a real visual objective; requiring **every** optional paint to succeed is a software composition policy, not a weather fact. The smallest deterministic factual rule is independent activation with explicit narrow readiness. The whole-theme choice is also implementable if the owner prefers its conservative failure appearance.

No new stricter cloud-density rule, Snow daylight suppression, Snow reduced-motion rule, sky redraw or cloud redesign is silently included. Cloud-input receipt versus completed raster/masks remains a critical integration check whichever policy is chosen.

## 5. Executable model, generated plan and verification

The [generated plan](evidence/R002F-A2-weather-decision-20261130/model-plan.json), [actual-source traces](evidence/R002F-A2-weather-decision-20261130/baseline-results.json) and [verification receipt](evidence/R002F-A2-weather-decision-20261130/verification.json) contain the exact alphabet, bounded counts, runtime pins, instrument hashes and command outcomes. There are two deliberately separate experiments:

- `tests/r002f-weather-publication-baseline.cjs`: actual pinned-main VM characterization; its normative mode deliberately fails for retained defects. It is a registered historical experiment, outside the generic changing-source native test glob. Its exact historical input can be supplied with `R2F_A2_BASELINE_ROOT`.
- `tests/r002f-weather-decision-model.cjs` and its Node test: a pure executable specification and bounded state-transition generator for both activation policies. It does not install itself into the product.

| Run | Result and scope |
|---|---|
| Proposed model: `node --test tests/r002f-weather-decision-model.test.cjs` | **10/10 PASS**, including finite-derived-rate overflow cases, independent semantic examples, fault recovery, negative controls and the bounded generator; [TAP](evidence/R002F-A2-weather-decision-20261130/model.tap) |
| Actual main characterization: `node --test tests/r002f-weather-publication-baseline.cjs` | **14/14 PASS** at preserving the historical observations; nine recorded traces, **74/74** legacy-paint sites and **8/8** actual header sites individually triggered; [TAP](evidence/R002F-A2-weather-decision-20261130/baseline-characterization.tap) |
| Same actual main with `R2F_A2_REQUIRE_COHERENCE=1` | **8 FAIL / 6 PASS**, the intended negative experiment against the unchanged product; [TAP with failing sequences](evidence/R002F-A2-weather-decision-20261130/baseline-coherence.tap) |
| Existing focused weather/information/cloud-expiry/remaining-amount/S1-resume tests | **162/162 PASS**; exact five-file command in the verification receipt |
| Registered runner: `python tools/cp9/run_native_regressions.py --output <fresh-dir> --select native-runner-contract` | **PASS**, 46 tests, `setupErrors: []`, `sourceUnchanged: true`; [log](evidence/R002F-A2-weather-decision-20261130/runner-contract.log). This selected source-contract gate is not a complete registered regression run |

The generator uses **218 named events**: 60 ordinary time/source/mode/input events, 74 legacy-paint-site failures, and 84 factual-writer failures (**21 modeled sinks × four fault modes**: before, partial, after and persistent). Its six populations are **Rain, Snow and no record × both activation policies**. It explores **6 × 218² = 285,144 ordered event pairs**, plus **6 × 119 = 714 targeted triples**: **285,858 bounded sequences** and **572,430 logical transitions**. Shared prefixes reduce execution to 288,594 transition edges. These are finite combination counts, not independent weather facts or native-frame counts.

To reproduce and regenerate the plan:

```sh
node --test tests/r002f-weather-decision-model.test.cjs
node tests/r002f-weather-decision-model.cjs --plan > model-plan.json
R2F_A2_BASELINE_REPORT=baseline-results.json node --test tests/r002f-weather-publication-baseline.cjs
R2F_A2_REQUIRE_COHERENCE=1 node --test tests/r002f-weather-publication-baseline.cjs
python tools/cp9/run_native_regressions.py --output <fresh-dir> --select native-runner-contract
```

The fourth command is expected to exit 1 on the pin. When replaying after product changes, set `R2F_A2_BASELINE_ROOT` to a checkout of `004339e4741a4478c49dc963489f4ad50f3cf20d`; the experiment checks its five input hashes before executing. Do not update the historical pin merely to turn these observations green. The model is registered in the ordinary test glob; the historical experiment has an explicit registered exclusion, owner and replay recipe. The full remote instrument-name census covered 292 baseline paths with no unregistered paths. Execution used a fetched, byte-verified partial source snapshot; the complete registered regression/build/native-browser qualification was not run. The receipt records two initial runner attempts that failed on unfetched baseline dependencies before the final selected gate passed.

The event alphabet includes each of source/receipt TTL−1, TTL and TTL+1; future dates; hide/resume; successor already ready/absent; each named factual writer fault and each enumerated optional-paint fault; long work across expiry, including after the ordinary loop reconciliation; clock forward/backward and zone adoption/gap; provider failure; explicit, held and advancing simulation, including track range. Named helper-entry faults are not an assertion of exhaustive instruction-level exception coverage inside those helpers.

After every event the proposed model checks: exposed facts equal the current decision or are safely suppressed; expired authority grants nothing; pending is exactly the decision/presentation mismatch; healthy independent writers still advance; a valid successor never causes an unavailable flash; another healthy opportunity repairs pending state; optional faults cannot change the independent policy's factual output. The whole-theme policy checks the corresponding explicit failed-completion off state. Broken safety-gate and stale-clock controls expose limits rather than count as accepted behavior.

The generated bound is a finite systematic exploration of the publication protocol, not a proof over every possible trace, numeric value, browser or provider. Generated expected sink values come from the model decision itself; independent hand-specified examples and negative controls, not the pair count, check weather-selection semantics. The 74 legacy paint sites include setters that a real extraction would move into the factual owner; legacy-site faults do not substitute for faults at the new owner's own control writers. Focused longer sequences complement ordered combinations for hide/expiry/resume, successor/fault/retry, source/receipt asymmetry and repeated optional faults. Native follow-up should observe the resume task end, first returned frame, actual particle masks/computed visibility and accessibility output, then recovery; measuring only datasets or `qaState` is insufficient. Reuse the existing stubbed native instruments and clips. No live provider access is required or used.

## 6. Prayer: analogous pattern locations, no fixes

The existing prayer model already shares one accepted UTC across current/next selection and countdown; it checks date/zone/generation and withholds a precise countdown when the inverse timezone mapping is ambiguous. S1 already publishes prayer before Moon on ordinary pause-clearing resume. The following list respects those protections; “risk” below is not a claim of an observed browser failure.

| Location in `S` | Same publication risk and retained intermediate | Evidence / boundary |
|---|---|---|
| 1041–1068,1249–1254,1319–1339,3905–3908,3943–3958,4394–4401 | Readiness, civil-day maintenance, prefetch, model and scheduler each sample time; a boundary/jump can split them | Source-derived; model itself uses one accepted epoch |
| 2541–2551,3849–3853,3908–3935 | Name, next time, countdown, bar, arc, row HTML, calendar and stale flag are sequential; a primary and withdrawal fault can leave mixed sinks | Offline focused VM: `fitCn` fault withdraws otherwise valid hero/timetable; previous `data-stale=prayer` survives |
| 3740–3787,3917–3927 | Optional arc/font measurement lies between factual writers, so a geometry/layout fault can prevent later facts | Source ordering; fit success marker itself advances only after successful writes |
| 886–941,2277–2281,3988 | Calendar reads selected model plus global record/zone/stale and resamples Moon preview; `_lastDateTruth` is assigned before CE/AH/title/ARIA/dialog writes | Offline VM: AH setter fault leaves new CE, old AH/dialog and receipt naming new AH |
| 581–593,1052–1065,3857,3947–3950,4394 | Invalid simulation hides/restores listed elements using `_simHidden`, but a separate open date dialog and old receipts can remain; loop/resume early-return differs from full render withdrawal | Source-derived risk; not a browser accessibility claim |
| 1279–1299,1326–1339,4166–4205,4215–4227,4246–4264 | Zone adoption precedes corrected-day wait; maintenance reclassifies dates; reset withdraws hero/rows/arc/bar but not calendar/modal/date receipt | Source-derived; existing ownership/deadline guards still prevent obsolete request adoption |
| 4176–4180,4198–4205,4381–4401 | `_lastSec`/dirty are consumed before render; contained factual failure does not itself derive pending | Offline frozen-clock loop: four callbacks, only one failed render attempt; frame scheduling stays alive |
| 964–975,997–1026,1249–1254 | Loose local-time fallback versus strict civil-day failure; `_zoneDays` caches a day-profile entry before successful construction | Offline extraction: a one-shot formatter fault leaves unresolved epoch cached despite a healthy subsequent formatter |
| 893,2568–2666,2750–2772 | Maghrib date/current/progress use wall minutes while countdown requires unique epoch; arc can combine successor clock with today's method metadata | Source-derived fold/metadata risk, not a reproduced routine defect |
| 193,404,3912–3916 | Bar target width and visible width differ during retained CSS transition | Readback target is not pixel progress evidence |
| 3962–3965,4271–4287,4401,4430 | Paused clock seek can change prayer model without refreshing advancing-only SIM label | Source-derived retained-label risk |
| 3887–3894,3943–3958,3983–3992,4025–4026,4074–4079,4419–4431 | Live clock/model, date receipt, last-full-render and resume receipt describe different instants; resume keeps full-render receipt by design; no independent native `pageshow` prayer handler without pause transition | Source-derived diagnostic/restoration risk; S1's verified ordinary visibility/intersection ordering is retained |

These prayer probes used source extraction/VM boundaries and identify engineering candidates, not qualification or scope expansion. Frozen V1 is separately documented in ISM-V1 and was not changed or requalified.

## 7. Small integration plan after the owner's activation choice

1. Extract the existing evidence and label rules into the pure projection with explicit inputs. Add healthy output comparisons against the current implementation, covering live/preview/fixture, missing/zero/positive amount, source/receipt asymmetry and target reset. Preserve exact formatting and permission fences.
2. Install one factual publisher and actual per-sink readback/pending, with independent exception handling and a proven safety path. Remove duplicate authoritative writes from optional paint. Preserve settings accessibility and the shared appearance owner; avoid a new timer.
3. Wire every opportunity, including invalid-clock/zone and resume, plus the final fence after optional work. Validate TTL crossing at early, mid and final work; source/clock version changes rederive the whole batch. Wire the chosen explicit activation policy and origin-currentness contract.
4. Turn the retained actual-source counterexamples into candidate conformance checks without deleting their baseline characterization. Run the focused native daylight/twilight/night, Rain/Snow, no-timetable, hide/resume and fault/recovery observations; compare actual pixels and accessible facts. Run registered regression and builder gates on the final product tree if production code changes. Seek owner visual/merge decisions only on that concrete candidate.

The present draft ends before step 1 changes product behavior. It supplies the proposed rule, both policy consequences and executable discrimination needed to choose it.
