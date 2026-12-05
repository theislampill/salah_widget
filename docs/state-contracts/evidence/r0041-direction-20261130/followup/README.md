# R0041 follow-up: existing authority, explicit scope, measured pixel and history tradeoffs

Research for Draft PR 177, based on product commit `004339e4741a4478c49dc963489f4ad50f3cf20d`. This addendum supersedes the earlier recommendation to introduce a third ephemeris into the product. It does not amend the filed contract, change product defaults, or claim acceptance of an unmet row. The original report remains a dated record; its Meeus calculation remains an independent reference.

## Findings that change the decision

1. **Use the existing Schlyter model as the proposed product authority.** Its exact-instant analytic rate disagrees with the retained DE441 sign schedule for **0.741864 hours (44 minutes 30.7 seconds)** in 2026. The worst wrong-sign interval is **397.547 seconds**, not strictly 6.5 minutes. Today the native published/effective direction errors are **47.195512 / 45.862179 hours against DE441**. Schlyter requires no new coefficient series, although its current public API lacks a derivative.
2. **A smooth taper is not a stationary zero band.** The studied cubic is nonzero except at its own root. Healthy initial V5 renders show one-code differences while Schlyter has the wrong sign. A separate flat-zero construction can suppress the signed lead throughout a qualified band; that construction has not inherited the cubic's cache or pixel qualifications.
3. **Coherent fraction and rate is a broader visual change.** Native versus Schlyter fraction differs by a median **0.372109 percentage points**, a 95th percentile **1.467721**, and a sampled maximum **1.983216**. On the nominal body inside the 104 CSS-pixel image rectangle these correspond to **0.371514 / 1.465372 / 1.980043 device pixels at DPR 1**, doubled at DPR 2. This is smooth-sphere terminator geometry, not a terrain-edge measurement. The healthy-renderer witness matrix reaches **70 / 101 output codes** at DPR 1 / 2.
4. **No taper does not make the narrow independent-wrong-only exception sufficient.** Schlyter is wrong while main is correct for about **17 minutes 33 seconds**, even before cache history. The mixed full-lead cache also presents different accepted targets for **3,219.686 hours** in the fixed annual replay.
5. **The requested H number exists only for an explicitly different policy.** The original hybrid has two tails still unrejoined at year-end. A new shadow-main rendezvous policy gives a **598.5-second maximum H**, **2.455069 hours of H in total**, and 25/25 rejoins before the next T. It depends on a baseline scheduling shadow, adds initial-tier residence, and has a worst T+H job increase of **43**. It is not a qualified online implementation of the strict single-classifier proposal.
6. **Annual actual-card pixel hours and the global annual output-code maximum remain UNVERIFIED.** We measured actual healthy initial V5 pixels in stated matrices and selected histories. We did not replace a pixel measurement with taper hours or target-divergence hours. Whole-card annual history also needs specified observer, weather, light, opacity, delivery, visibility and presentation histories.

## 1. One authority without another ephemeris

### 1.1 What can be called, and what must be derived

The existing core is the Schlyter orbital-element model with its shipped perturbations, in `vendor/real-sky/src/sky-state.mjs`, copied under `real-sky/core/src/sky-state.mjs`. The core files are unchanged. The published source is Paul Schlyter, [Computing planetary positions](https://stjarnhimlen.se/comp/ppcomp.html). This experiment differentiates the **shipped implementation**, including its fixed eight Newton steps and its TT convention; it does not silently substitute another implementation from that article.

`physicalSkyState` returns values, not velocities or an analytic derivative. A consumer restricted to calling that API and reading its present outputs cannot obtain the requested exact analytic rate without additional mathematics. The feasible research bridge calls the untouched core for the fraction and uses an external derivative adapter tied to the same frozen equations. This is another implementation of the derivative of the same model, **not another lunar theory**, but its maintenance and digest coupling must be acknowledged. A zero-duplication derivative API would require a separately authorized core-owner change, which this work does not make.

Let the geocentric Sun and Moon vectors be S and M, and define u=S−M, v=−M, a=|u|, b=|v| and c=(u·v)/(ab). The geometric illuminated fraction and its exact-time derivative are

```
f = (1 + c)/2
f' = 1/2 [ (u'·v + u·v')/(ab)
            − c ((u·u')/a² + (v·v')/b²) ].
```

The vector derivatives come from differentiating orbital elements, rotations and all shipped lunar perturbations at the same instant. For each of the eight actual Newton updates, with F=E−e sin(E)−m and G=1−e cos(E),

```
E_next = E − F/G
E'_next = E' − (F'G − FG')/G²
F' = G E' − e' sin(E) − m'
G' = −e' cos(E) + e sin(E) E'.
```

The implementation differentiates those exact eight updates rather than assuming a perfectly converged Kepler solution. It includes the twelve longitude, five latitude and two distance perturbations, their derivatives, and the actual phase-angle normalization path. In 2026 TT−UTC is constant in the pinned core, so derivative signs in TT and UTC agree. The research adapter is scoped to 2026 with one-day replay margins; it has not qualified the core's entire date range.

The proposed shared result is `{utcMs, fraction, ratePerDay, direction, authorityId}`, where `direction = sign(ratePerDay)`. No minute flooring, neighboring-time probe, numerical dead band or waxing fallback participates in the authority. An invalid result fails admission; it does not invent a waxing sign. Startup, head and running receivers use this one owner at the same exact instant. The native lit-limb sign remains a separate geometric input. Existing simulation/frozen-scene behavior requires its explicit G41-2 treatment, not a hidden fallback.

**Verification:** all **525,600** exact-minute fractions are bit-identical to the actual shipped core. The independent vector-dot derivative identity differs by at most **1.39×10⁻¹⁶/day**. Research-only finite-difference diagnostics validate the derivative, but are not used to produce direction. The numerical derivative refers to the smooth real-arithmetic model represented by the program, not a derivative of floating-point rounding steps. [Derivation, all roots and checks](astronomy/README.md); [adapter](astronomy/schlyter-analytic.mjs); [results](astronomy/schlyter-results.json).

### 1.2 2026 accuracy against retained DE441

The reference is the retained independent DE441 geocentric geometric position/velocity calculation, not the candidate's own rate. There are 25 alternating fraction extrema. Numerical root localization is approximately 0.1 second for the retained DE441 brackets and below 0.5 millisecond for the analytic Schlyter brackets. Those are localization bounds, **not physical confidence intervals**.

| Quantity | Existing Schlyter analytic authority |
|---|---:|
| Published direction mismatch | 0.7418644295 h/year |
| Effective nonzero lead-sign mismatch with the cubic | 0.7418644295 h/year |
| Mean absolute turning-time discrepancy | 106.828478 s |
| Maximum discrepancy / widest wrong-sign interval | 397.547136 s = 6 min 37.547 s |
| Worst interval | November 24, 15:00:45.274–15:07:22.821 UTC |
| February 1 Schlyter maximum | 22:31:21.278 UTC |
| February 1 DE441 maximum | 22:32:00.987 UTC, retained 0.1 s bracket |

The earlier adopted **22:32:09** is the independently implemented Meeus-series result, DE441-checked to about eight seconds; it is not the exact DE441 timestamp. The Moon is increasing at both 20:30:37 and 22:30. The earlier **6.452-minute** Schlyter maximum was relative to the Meeus series. Direct comparison to DE441 is **6.626 minutes**.

The 0.741864-hour figure sums the nonoverlapping sign intervals between corresponding roots. Published and effective directions coincide here because there is no dead band or zero-to-waxing fallback; isolated exact roots have zero duration. The retained numerical endpoint allowance totals about **1.26 seconds** over the annual sum. A new continuous DE441 vector evaluation at every minute was not performed; the sign schedule uses the verified alternating extrema. [Per-turn CSV](astronomy/schlyter-extrema.csv); [independent comparison](astronomy/independent-comparison.json).

### 1.3 Stationary neighborhood: small is not zero

For the studied compact cubic, with r=f' in fraction/day,

```
g(r) = 1.5 x − 0.5 x³,  x=r/.01, |x|<1;
       sign(x) otherwise.
```

The full angular lead amplitude is A=(2B/Dmax)(1−10⁻⁹), B=.0416 device pixels, and the desired alpha is clamp(alpha_base−A g(r)). This is continuous and joins saturation with zero slope. Its support **T totals 511.779133733 hours**, or **5.84223% of 2026**. Individual bands last **15.468–26.845 hours**: the taper is much broader than a ±7-minute uncertainty band.

The greatest absolute gain inside a Schlyter/DE441 wrong-sign interval is **.0202546**, about 2% of the full lead. It is not exactly zero. The measured residual matrix contains one-code changes, including cases when main already has the correct sign. Therefore the current smooth taper does **not** make the residual sign error invisible by construction.

A distinct candidate flat-zero rule is:

```
g(r)=0                                     if |r| <= b
g(r)=sign(r) (3u²−2u³), u=(|r|−b)/(.01−b) if b<|r|<.01
g(r)=sign(r)                               otherwise
b=.00028/day.
```

In the retained 2026 computation its zero-lead intervals cover every expanded DE441 ±7-minute neighborhood and total **14.302536 hours**; individual zero bands are **25.94–45.04 minutes** wide. This is an empirical 2026 calibration. It guarantees zero **requested signed lead** in those intervals. To make the sign irrelevant to all presentation history, drift/refresh consumers must also use stationary semantics there rather than consuming a hidden raw sign. It does not make differing fraction authorities equal, prove pixel identity with main, or qualify the existing cubic cache results for this new rule. [Stationary-band calculation](astronomy/stationary-bands.json).

### 1.4 Payload and cost of calling the existing copied core

`tools/build_native.py:21,43,59` already includes the core in the native head-preview closure, ordinary native sky and worker bundles. A future native bridge should expose one narrow callback from the already-loaded head closure and include the derivative adapter **once**. Appending it indiscriminately to the common `base` would duplicate it. No copied-core source or digest needs to change. The exact generated-byte delta and live startup timing remain unmeasured because no product integration was made.

| Comparison | Native today | Schlyter authority | Meeus 47 + full VSOP87D authority |
|---|---:|---:|---:|
| Published / effective error against DE441, 2026 | 47.1955 / 45.8622 h | .741864 / .741864 h | .043214 / .043214 h |
| Worst turning-time discrepancy | 237.976 min | 6.626 min | 13.505 s |
| New ephemeris coefficients | None | **None** | 60,840 decoded bytes; 2,425 Earth terms plus lunar tables |
| Measured research JS addition | 0 | 7,351 raw / 3,285 gzip bytes | 86,097 raw / 45,268 gzip bytes |
| Astronomical lunar models shipped after choice | 2 | 2 | 3 |
| Isolated cold compile + initialize + first call, median | .126 ms | 1.227 ms | 7.556 ms |
| Warm relevant call, median | 0.749 µs, forward-minute rule | 12.867 µs, unchanged core + analytic adapter | 98.830 µs, fraction + analytic rate |

Model counts exclude the existing mean-cycle footer helper, which remains in all three cases. Coherent fraction/rate does not remove native coordinates and lit-limb code. This research PR retains the independent third model as a test oracle regardless of the product choice; these counts describe shipped product authorities, not the number of research implementations in the repository.

These timing figures come from one **Node v24.22.3** Linux host, not a browser or whole-widget startup. Cold Schlyter timings assume the existing core module is loaded; both adapters include second derivatives, and Schlyter also includes derivative-identity diagnostics. The attempted Chromium run could not start because the launcher exists without its executable. All browser startup, prayer-first-paint and target-device responsiveness costs remain **UNVERIFIED**.

The unchanged core alone costs **4.398 µs/call** in that benchmark. The full Schlyter bridge costs **.0129 ms per minute at one call/minute**, **3.09 ms/minute at 250 ms polling**, or **46.32 ms/minute at 60 Hz**. Meeus costs **.0988 / 23.72 / 355.79 ms/minute** at the same call counts. These are arithmetic work estimates, not measured widget invocation rates; prospective cache forecasts add evaluations. Equal exact UTC instants can share a result, but caching direction by floored minute would violate the proposal.

Payload gzip values use Node's compressor and coefficient-first concatenation; compressor versions and concatenation order are recorded. These are the fresh measurements after source reconstruction. The earlier run measured Schlyter at 26.047 µs/call and 2.715 ms cold, and Meeus at 253.933 µs/call and 15.520 ms cold; those prior observations are retained separately. The variation reinforces why these are isolated measurements, not browser cost guarantees. The source single-file widget is already **81,899,639 bytes** at the pinned commit: the packed Meeus research evaluator is about **0.105%** of that raw size. The strongest argument for Schlyter is avoiding a third authority and its maintenance, not pretending that the measured 86 kB dominates that file. [Benchmark](integration/cost-benchmark-node.json); [packing and gzip provenance](astronomy/gzip-provenance.json).

## 2. The scopes made visible

### 2.1 Annual fraction and terminator distributions

This table is the 525,600-sample exact-minute distribution of unled native-versus-Schlyter fraction. The ideal sphere's greatest horizontal terminator displacement at fixed latitude orientation is Dbody×|delta f|. The renderer's nominal body occupies **.96** of its image rectangle, so Dbody=.96×104×DPR here.

| Statistic | Absolute fraction difference, percentage points | Ideal terminator displacement, DPR 1 | DPR 2 |
|---|---:|---:|---:|
| Mean | .503970 | .503164 px | 1.006327 px |
| Median | .372109 | .371514 px | .743028 px |
| 90th percentile | 1.173653 | 1.171776 px | 2.343551 px |
| 95th percentile | 1.467721 | 1.465372 px | 2.930745 px |
| 99th percentile | 1.825301 | 1.822380 px | 3.644761 px |
| Sampled maximum | 1.983216 | 1.980043 px | 3.960086 px |

The largest fraction difference is near **July 9 03:06 UTC**. If “104 px disc” means the actual body rather than the source image rectangle, omit .96: the maximum is **2.062545 / 4.125090 device pixels**. The separate repository angular displacement proxy, D/2×|delta alpha|, has median **.756475 px** and maximum **2.235365 px**, near **July 9 23:12 UTC**. The angular proxy is conservative geometry, not the measured location of the visible terminator. Local numerical refinement of the worst samples is retained; no rigorous continuous-year maximum is asserted.

For comparison, on the 8,760-hour grid, native-versus-Meeus fraction differs by a median **.375367** and maximum **1.966205 percentage points**. Schlyter-versus-Meeus is much smaller: median **.008450**, 95th **.030971**, maximum **.043070 percentage points**. This is a series comparison, not an annual DE441 fraction-accuracy measurement.

**Mixed scope:** the underlying native fraction stays identical. At fresh DPR-1 scene targets the switch has maximum |delta f| **.000072463** (0.007246 percentage points), with conservative angular displacement at most **.0832 device pixels**. The cubic taper reaches **.000047874** (0.004787 percentage points); its maximum smooth-body equatorial shift is **.004780 px**. Most instants have exactly the old desired target; cache history can change that statement about displayed records.

**Coherent scope:** both fraction and rate come from Schlyter. The annual migration above dominates the lead change. Every sampled fresh minute has a different target. This removes the native-fraction/Schlyter-rate mismatch in the Moon phase/cache path. It does **not** eliminate the native coordinate/limb model or mean-cycle footer, so saying “only one lunar model remains in the tree” would be false. [Fresh-target scope census](integration/scopes-results.json).

### 2.2 Actual healthy-renderer witnesses

The study uses unchanged compact initial V5 terrain/material receivers, the actual box filter, lunar join, cloud transfer and native encoder. It reproduced the complete head compositor in **18/18** controlled byte comparisons; **10/10** identical-input repeat controls were byte-identical. Matrices fix the background, opacity, up value and placements explicitly. They are not browser captures or refined-worker annual histories.

![Measured healthy Moon comparisons](pixels/comparison-overview.png)

| Comparison | Largest measured channel difference, DPR 1 | DPR 2 | Qualification |
|---|---:|---:|---|
| Full opposite leads, native fraction | 12 codes | 12 codes | 25 Schlyter turns, normal material, two placements |
| Full opposite leads, coherent fraction | 10 | 10 | Same matrix |
| Main versus mixed cubic taper | 7 | 18 | 350 instants across all T bands |
| Native versus coherent fraction, same lead | 70 | 101 | 48 selected annual witnesses |
| Wrong-sign cubic versus zero lead | 1 | 1 | 600 comparisons inside root disagreement intervals |

The fraction-migration DPR-1 maximum is **March 1 15:33 UTC**, and the DPR-2 maximum **July 9 23:12 UTC**. The corresponding covered-channel mean absolute differences are **1.69619 / 1.91974 codes**. Peak values are localized terrain/edge differences, not average whole-disc change. The no-taper DPR-1 witness changes 1,049 pixels, 71 by more than one code, with mean .07410 code. All these are sample maxima, not global annual maxima. [Complete methods and images](pixels/README.md).

### 2.3 Footer, Hijri and light consumers

| Consumer at pinned source | Mixed fraction/rate scope | Coherent phase/rate scope |
|---|---|---|
| `nativeLunarSnapshot`, `src/native/index.html:2318` | Keeps native fraction; common authority supplies rate | Takes authority fraction and rate |
| Head/startup and running Moon scene; `moon/src/moon-first-paint.mjs:18`, `moon/src/moon-native.mjs:139` | Both must share exact-time direction | Both must share exact-time fraction/rate |
| `moonNow` and `phaseEmoji`, `src/native/index.html:2277` | Existing mean-cycle readout unchanged | Still unchanged unless separately migrated |
| Calendar projection, `src/native/index.html:890`, emoji at 902 | Provider Hijri/prayer/date unchanged | Provider Hijri/prayer/date unchanged |
| Native Moon altitude/position and lit limb, `src/native/index.html:2102,2111,2322` | Unchanged | Unchanged in this proposed phase scope |
| `moonSky.frac`, glow radius, `src/native/index.html:2336` | Unchanged inputs | Changes if native snapshot fraction is migrated globally |
| `nativeLunarPresentation`, `src/native/index.html:3266` | Fraction-derived light inputs unchanged | Changes visibility factor, light intensity, local star wash and glow |
| Beam/stars/cloud light, `src/native/index.html:3329,3408,3510,3536` | No new phase input change; record/fault behavior still needs qualification | Can change pixels outside the Moon footprint |
| Refined real-sky phase, `real-sky/native-preview.mjs:344` | Already Schlyter | Aligns with this phase authority |

For example `phaseVis=clamp((f−.02)/.05)`, `moonLocalWash=clamp(f*moonUp*1.15)`, and eligible glow is `.03+.24*f*f`. Thus replacing global f can move eligibility thresholds as well as light magnitude. Keeping those inputs native while changing only the disc is possible, but retains a phase-authority split between the disc and light. The coherent scene-only pixel matrix does not establish unchanged global lighting.

### 2.4 Filed contract amendments and rows to requalify

The literal acceptance-row inventory is recorded in `docs/state-contracts/R0041.md:1960` and issue 143's body. No comment history was used for this follow-up. Existing historical owner dispositions do not silently authorize this new product behavior.

| Filed rule/row | Mixed direction-only scope | Coherent fraction/rate scope |
|---|---|---|
| C1, LE-1, G41-1 / R41-OWN | Replace forward-minute/dead-band/fallback authority with exact analytic authority; state model, date domain and error criterion | Same, and explicitly select fraction owner |
| R41-CEN | Replace the native whole-minute direction oracle; retain it as regression control, add all independent roots and exact boundary fixtures | Same; add fraction-distribution and consumer fixtures |
| LE-2, R41-VM, R41-STV, R41-CRR | Redefine taper/regime and bounded dispatch clauses if the policy changes; still prove no starvation and required retention. Current rendezvous results do not establish old job-count promises | Rebase geometry/job comparison to new fraction law; still prove liveness, no expiry churn and bounded submissions |
| R41-CTL | Preserve ordinary native control expectations where applicable; history/rendezvous cannot be waved through as identical | Exact main scene-list identity must be amended because ordinary fractions change |
| LE-5, R41-PIX | Define W/T/H and their independently measured domains; switch W-only is blocked as explained below | Ordinary phase changes need their own explicit Moon-footprint scope; W/T/H alone is insufficient |
| LE-4, R41-LGT | Do not relax light or eligibility equality just to fix direction | If fraction is global, explicitly amend fraction-dependent light equality and enumerate allowed outside-disc consumers; a disc-only migration must disclose retained split |
| R41-NAT | Preserve filed cost and below-refined budgets unless a quantified new budget is deliberately adopted; Node timing is not this row | Same; changed geometry can legitimately need different job counts, but new budget must be explicit |
| R41-REG | Update only affected source pins/instruments after owner choice, retaining regression detections | Same, plus phase/light expected outputs |

R41-SWP, R41-SWP-N, R41-VIS, R41-GD, LE-3 successor ordering, LE-6 presence, admission/stale rejection, epoch safety and the original absolute geometry budget are **requirements to preserve and requalify**, not suggested waivers. R41-LIM remains unchanged while native limb convention is retained. G41-2 changes only if override/frozen behavior is actually changed. R41-REV/DEL remain future review/delivery gates. We do not list every rerun as an amendment to weaken its criterion.

## 3. Cache policy and annual history

The cache key is not merely an astronomical direction bit. In `moon/src/moon-native.mjs:49–56`, identity includes generation, scene identity, quantized physical fraction, limb, DPR/profile/reference and display diameter; scope omits the changing geometry fraction. Every reuse still checks the original absolute angular position budget:

```
E(record,t) = D(t)/2 * |acos(2 f_current(t)−1) − acos(2 f_record−1)| <= .0416 px.
```

The record is generated near the boundary of that budget. During the February witness, Schlyter says increasing while native fraction is decreasing. Correcting only the lead moves the target to the side opposite to the trajectory the cache actually checks. The next native refresh can immediately consume its tiny remaining margin; 70-second jobs then become stale before they finish. This reproduces **30 submissions, 29 geometry cancellations, zero adoptions**.

The proposed research policies preserve identity, immutable record geometry/provenance, the absolute E guard, currentness at presentation and adoption, one pending job, stale-reply rejection and successor ordering. Within taper, refresh uses the magnitude of actual geometric drift rather than pretending the signed lead predicts monotone native motion. Record provenance avoids changing a record's scheduling meaning just because the current instant leaves T. A prospective validity check requires the dispatched target to remain within B through the assumed completion horizon. An I70 monotonic dispatch deadline survives invalidation and bounds dispatch count by **1+floor(L/70 s)**. This is a count bound, not an eventual-adoption proof. The replay forecast knows future trajectory values; production conservative forecasting remains unimplemented.

### 3.1 Same short replays under Schlyter

Each entry is submissions / actual adoptions. Windows are 30 minutes, half-open; 70-second fake jobs, D104, DPR 1, up=1, 250 ms polling. The running native snapshot refreshes each minute at the window's subminute offset.

| Policy | February 1 20:30:37 | February 1 22:30:37 | November 18 16:30:00 |
|---|---:|---:|---:|
| Main | 2 / 1 | 3 / 3 | 4 / 4 |
| Mixed full lead | 30 / 0 | 4 / 3 | 4 / 4 |
| Mixed cubic, legacy scheduler | 2 / 2 | 7 / 7 | 4 / 4 |
| Mixed cubic, original current-band hybrid | 3 / 2 | 4 / 4 | 4 / 4 |
| Mixed cubic, record provenance | 3 / 2 | 4 / 4 | 4 / 4 |
| Mixed cubic, provenance + prospective + I70 | 3 / 2 | 4 / 4 | 4 / 4 |
| Coherent full lead | 2 / 2 | 2 / 2 | 5 / 5 |
| Coherent cubic, current-band hybrid | 2 / 2 | 1 / 1 | 5 / 5 |
| Coherent cubic, provenance + prospective + I70 | 2 / 2 | 1 / 1 | 5 / 5 |

The Schlyter mixed hybrid launches at 0, 930 and 1,770 seconds; its last result is due at 1,840 seconds, outside the primary window. Thus **3/2 replaces the earlier Meeus 3/3** for this authority. The legacy mixed taper's primary 2/2 has a 70-second return to the initial tier. Coherent full lead also returns to initial for 70 seconds in the turn window. Mixed November targets exactly match main; that one control is not annual identity. [Replay traces](cache/replays.json).

### 3.2 Qualified H, and the policies that do not have it

The annual fixture is cold-started January 1, with native snapshots held from each minute's `:37`, D104/DPR1/up1, 250 ms polling and 70-second jobs. H ends only when accepted target/tier, pending target/completion, scheduling direction/regime and operative dispatch eligibility agree with main and stay equal outside forcing until its next entry. A transient equality inside a later T does not end H. No fake VM buffer is called a pixel or a human presence measurement.

| Policy | Annual submissions / adoptions | Accepted-target difference | Qualified H result |
|---|---:|---:|---|
| Main | 69,217 / 69,216 | 0 h | Reference |
| Mixed full lead | 71,144 / 69,116 | 3,219.686 h | 29 d 9 h 5 m 15.5 s maximum from **W_S** exits; not independent W_DE |
| Original mixed current-band taper | 69,018 / 69,018 | 7,098.519 h | **No qualified finite maximum established:** 2 tails year-censored |
| Mixed record-provenance / prospective-I70 taper | 69,006 / 69,006 | 7,301.617 h | 103 d 18 h 51 m 30 s; crosses seven subsequent T intervals |
| Coherent current-band taper | 74,508 / 74,508 | 8,760 h | Intrinsic model change, not a history-only exception |
| Coherent prospective-I70 taper | 74,500 / 74,499 | 8,760 h | Same qualification |
| **Changed shadow-main rendezvous** | **69,008 / 69,008** | **511.783 h** | **598.5 s maximum; 2.455069 h union; 25/25 rejoin before next T** |

The original hybrid's 20/25 locally censored tails cannot be replaced by the largest of its five short rejoins. Following later intervals eventually finds 23 rejoins, but the December 9 and December 24 tails remain unrejoined at year-end. Its longest finite observation, 177 days 19 hours 28 minutes 52 seconds, is **not** a maximum for the censored population.

The separate rendezvous experiment latches at T exit, retains valid pending work, waits for an eligible shadow-main launch, constructs the candidate target from Schlyter, verifies equality, and rejoins after actual adoption. The worst episode is **January 19 08:04:48.500 to 08:14:47.000 UTC**, with matching dispatch at 08:13:37. It preserves the absolute position budget in this fixture. Compared with provenance/I70, it adds **net two annual submissions, fifteen initial-tier replacements, and 1,710 seconds of initial-tier residence**. Its longest initial-tier residence inside an H is 310 seconds; at most one replacement occurs per H.

There are important qualifications. It uses precomputed baseline request metadata in the experiment, not an online production shadow. Reproducing that shadow online retains main's legacy neighboring-minute classifier, contrary to a strict interpretation that permits only one temporal direction algorithm. In two of 25 T+H intervals it submits more work than main; the largest is **215 versus 172 jobs (+43)** on March 3. A lower annual total does not qualify the old per-interval workload requirement. These are unresolved design/contract issues, not acceptable residuals.

The final event model matches **65 retained exact-host VM traces**. Independent review fixed pending-state metadata equivalence and event-search handling of nonmonotone prospective feasibility before the final annual run. The I70 repeated-invalidation fixture dispatches only at 0, 70 and 140 seconds across 13 invalidations. Final source and result hashes are retained. [Cache report](cache/README.md); [strict H results](cache/history-results.json); [independent review](astronomy/cache-review.md).

## 4. Two pixel-row alternatives, with their actual eligibility

### Shared definitions

- **M(t):** the union of baseline/candidate Moon footprints, including actual resampling coverage, derived before looking at the difference image. It must not expand to absorb a failed pixel.
- **W(t):** baseline *effective* direction independently shown wrong against the frozen DE441 reference, with numerical uncertainty intervals declared separately. It is not “baseline differs from candidate.”
- **R(t):** the chosen model's sign differs from DE441. Schlyter R is about .741864 h/year; .292462 h of it occurs while main is correct. This matters for any W-only row.
- **T(t):** the predeclared analytic taper support, `abs(rate)<.01/day`, not an observed difference mask. Total 511.779134 h in 2026.
- **H(t):** predeclared cache-history after-effects with the durable state-rejoin endpoint above and a qualified finite cap for each declared fixture. It cannot include permanent coherent-model differences or be enlarged after a failed image comparison.

In the exact held-`:37` domain calculation, W_DE totals **45.810790 h** and W_S totals **45.653850 h**. Both W_DE and R are contained within T in this 2026 calculation. The quarter-second replay's independent bracket-excluded main-correct/Schlyter-wrong duration is **17 min 32.25 s**. The exact midpoint-domain duration is **17 min 32.864 s**. They differ by sampling/localization, not by the definition of physical direction. [Independent domains](integration/independent-domains.json); [quarter-second oracle classification](cache/oracle-domains.json).

### Alternative A — full-magnitude switch, strict narrow exception

**Lead rule:** keep full magnitude A and use `sign(rate(t))`, switching exactly at the selected authority's zero. At the exact mathematical root the canonical zero-rate scene is centered; the two one-sided limits are still separated by 2A. A cached presentation may display the transition later, at adoption, so an exact authority switch is not a measured live-frame switching instant.

For Dmax=D the conservative phase-position separation is **.0832 device pixels at DPR 1 and DPR 2**; in CSS pixels it is .0832 and .0416 respectively. The measured ideal smooth-body equatorial separation in the 25-turn matrix peaks at **.007236 device pixels**. Despite these small geometric values, the healthy normal-material targets differ by up to **12 codes** with native fraction, or **10 codes** with coherent fraction, at each DPR. The viewer receives a discontinuous lighting/terminator target; whether a person notices it has not been tested. A one-code guarantee is refuted.

**Complete proposed narrow R41-PIX wording:**

> For every declared engine, DPR, startup, steady, visibility, source and same-scope-swap cell, run baseline and candidate with the same frozen inputs, initial state, worker-delivery schedule and presentation history. Retain paired card and Moon bytes, independent direction fixtures and time-indexed masks. Outside W, every card pixel must be byte-identical to baseline. Within W, differences may occur only inside M, and the candidate direction must agree with the independent reference under its declared uncertainty convention. The full-magnitude authority switch and its measured discontinuity are explicitly permitted only where these predicates hold. No cache-history or ordinary fraction-model change is implicitly excepted. Main-against-main repeat controls must establish deterministic comparison; a seeded tint outside M, a one-poll exception overrun and a deliberately wrong direction must each fail. Any unqualified cell remains unmet.

This is a falsifiable option, **but the studied Schlyter candidates do not satisfy it**. R contains main-correct instants, the model can remain wrong inside W, and cached histories persist outside W. Coherent ordinary fraction changes violate it as well. Choosing a switch does not by itself solve any of these. The owner would have to choose a wider, explicitly named residual-model/history domain or require another implementation that actually satisfies the narrow row. We do not recommend declaring the narrow row met.

A direct healthy-renderer counterexample is **December 24 01:54:26.101 UTC**: main and DE441 both indicate decreasing illumination, while Schlyter still indicates increasing. It lies 71.607 seconds after the DE441 maximum and 62.192 seconds after the independent-series maximum, outside both retained 60-second allowances. With native fraction fixed, the no-taper Schlyter scene differs from main by **962 pixels at D104** and **2,002 at D208** at integral placement; the maximum is **two codes** at either DPR. Half-device-pixel placements also fail. Thus W-only insufficiency is a measured pixel counterexample, not just a prediction from unequal target geometry. [Direct counterexample](pixels/no-taper-oracle-counterexample.json).

### Alternative B — continuous taper, explicit W union T union H

**Lead rule:** use the declared compact cubic above, with no abrupt sign reversal. A flat-zero stationary variant is a further explicit choice requiring its own cache/pixel qualification. Continuity of the lead does not prove temporal continuity of a minute-held, cached, tiered presenter.

**Complete proposed mixed-scope R41-PIX wording:**

> Preserve the same engine/DPR/startup/transition matrix and deterministic paired histories. Freeze M, the independent reference and its uncertainty convention, the authority digest and rate definition, the taper formula and support T, and the cache-policy/H endpoint before comparison. Outside W union T union H, every card pixel must be byte-identical to baseline. At all instants, changed pixels must lie inside M. Inside the exception, fraction source, exact-instant direction and lead gain must equal the approved formulas; physical-direction disagreement must satisfy the separately approved authority-accuracy/uncertainty rule, and the original geometric/admission/opacity/ordering requirements remain in force. For each H, retain the full adopted/pending scheduling trace and prove durable rejoin within that fixture's predeclared cap; a censored tail fails. Report actual changed-pixel duration, largest channel difference and difference masks, separately from T and H durations. Test an exterior tint, a changed pixel just outside each temporal boundary, an overlong history tail, wrong sign, stale-record admission and an omitted startup receiver as failing seeded defects. Unmeasured cells do not pass.

For the **original** hybrid, the H condition fails: no qualified annual maximum was found. For the **changed rendezvous experiment**, the finite-fixture maximum is **598.5 seconds**; a proposed fixture cap of **600 seconds** is concrete and testable, but has not qualified an online implementation or other latency/footprint/clock histories. The shadow-classifier and job-budget conflicts must also be resolved. Nothing here accepts them as residuals.

For **coherent fraction**, this W/T/H-only row is the wrong specification: normal phase migration is an ongoing intentional change. A separate amendment must permit authority-derived Moon differences throughout the year. If global fraction/light consumers migrate, it must additionally enumerate their outside-M pixel regions and expected equations; saying “differences stay inside the Moon footprint” would be false. A single pair of pixel alternatives therefore cannot silently serve both scopes.

### Annual pixel hours: what is and is not known

| Candidate | Known duration | Known sampled maximum | Actual annual card pixel-hours / global maximum |
|---|---|---|---|
| Mixed switch | 45.705239 h of fresh direction disagreement with exact-minute main; 3,219.686 h of accepted-target disagreement in held-`:37` replay | Full-switch matrix 12/12 codes | **UNVERIFIED / UNVERIFIED** |
| Mixed cubic, original hybrid | T=511.779134 h; accepted targets differ 7,098.519 h | Main-versus-taper matrix 7/18 codes | **UNVERIFIED / UNVERIFIED** |
| Mixed cubic, changed rendezvous | T same; H union=2.455069 h; accepted targets differ 511.783 h | Same fresh taper matrix; selected history witness 3 codes | **UNVERIFIED / UNVERIFIED** |
| Coherent switch or taper | Fresh targets differ at all 525,600 minute samples; annual accepted-target comparison 8,760 h | Fraction-migration matrix 70/101 codes; coherent full switch 10/10 | **UNVERIFIED / UNVERIFIED** |

These quantities cannot be renamed pixel-hours. At the worst rendezvous T exit the accepted targets differ but the controlled initial patch has **zero** changed pixels; 70 seconds later it has **43** changed pixels, maximum **3** codes. It becomes equal at the measured rejoin. That direct counterexample disproves target inequality as a pixel-duration measurement. Furthermore actual clouds, opacity and global phase/light consumers can change whole-card results. [History pixel witnesses](pixels/history-witness-results.json).

## 5. Remaining qualification work

Before treating any alternative as a product candidate, freeze the chosen scope/authority/taper policy and its revised acceptance wording. Then implement the bridge outside the digest-guarded core, share startup/running receivers, and qualify exact boundary fixtures, new/fault/override cases, subminute offsets, all 25 turns, different D/Dmax/DPR values, visibility/resize/seek/latency histories and the original stale/admission/swap guards. The flat-zero variant needs a fresh cache census if selected.

A real annual pixel experiment needs a declared observer/geometry/weather/light history, deterministic initial/refined rendering and delivery history, recorded masks and byte comparisons. It must measure durations rather than infer them from direction, T or record identity. Browser startup and prayer-first-paint costs need actual target engines/devices. None of those missing results is offered as a residual to accept.

## One-page owner decision sheet

**Decision now:** select the intended specification, not approve the current product or mark a row passed. PR 177 remains a research draft; product defaults and filed rows are unchanged.

| Choice | Recommendation | Single strongest reason | What the owner must explicitly amend/accept |
|---|---|---|---|
| **Authority: native / existing Schlyter / new Meeus+VSOP** | **Existing Schlyter** | About **98.4% less effective direction-error time** than native, without a third lunar theory | C1, LE-1, G41-1/R41-OWN and R41-CEN: exact analytic rate, pinned derivative adapter beside the unchanged core, and a stated empirical 2026 accuracy criterion. Its worst observed error is 6 min 37.5 s; ±7 min is not a universal guarantee. Browser startup cost remains to qualify. |
| **Scope: direction only / fraction and rate together** | **Fraction and rate together for a durable phase design**, as an explicit broader scope | The cache then checks the same fraction whose derivative supplies the lead | Amend LE-5/R41-PIX and R41-CTL for ordinary phase changes, plus LE-4/R41-LGT if global light consumers migrate; define new geometry/cost fixtures in R41-VM/STV/CRR/NAT. Accept a measured phase change reaching about 1.98 percentage points and 1.98/3.96 nominal-body device pixels. Footer/Hijri behavior is a separate choice and remains unchanged here. A direction-only choice retains the model conflict. |
| **Turn behavior: full switch / continuous taper** | **Continuous taper** | It removes the full signed-lead discontinuity, whose healthy-renderer reversal exceeds one output code | Amend LE-2/LE-5/R41-PIX for explicitly measured T and policy-specific H; T is about 511.78 h/year. The original hybrid has no qualified annual H maximum. The 598.5 s rendezvous result belongs to a changed, non-production policy with shadow-classifier and workload conflicts. If exact sign-error suppression is required, choose and separately qualify a flat-zero band; the current cubic does not provide it. |

**The choices are coupled.** Coherent fraction cannot use a W/T/H-only identity exception; it needs a model-migration row. A full switch cannot honestly retain W-only identity with the measured Schlyter residuals and cache history. The recommended coherent taper avoids making legacy-history byte identity the design objective, but requires the wider phase/light scope to be approved and tested explicitly.

**Not yet available:** actual annual changed-card-pixel hours, global annual pixel maxima, online forecast/shadow qualification, real refined-tier history and browser startup costs. These remain open measurements. No owner is asked to accept an unmet row as a residual.

## Evidence recovery and reproduction

The local workspace disappeared during packaging. Sources were reconstructed and computations repeated before the final PR update. The minute grid and packed coefficients reproduced their original hashes; cache and pixel recovery receipts compare regenerated results with retained prior-run checkpoints. Current benchmark bytes/timings are from the reconstructed sources, with prior observations identified separately. See [REPRODUCTION.md](REPRODUCTION.md) for the evidence inventory, intermediate-data policy and command order.
