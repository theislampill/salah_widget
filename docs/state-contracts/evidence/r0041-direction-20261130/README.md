# R0041: exact-instant Moon direction and a compatible record cache

**Follow-up:** [Existing Schlyter authority, scope comparison, pixel alternatives and measured cache history](followup/README.md) supersedes the product-authority recommendation and further qualifies taper/history feasibility below. Product defaults and filed acceptance rows remain unchanged.

Research/design report, 2026-11-30. Baseline: `004339e4741a4478c49dc963489f4ad50f3cf20d`.

This branch contains research programs, retained inputs/results and this proposed design. It changes no product source, generated output, existing contract or acceptance row. Nothing here is a production qualification, owner acceptance or proposed waiver of an unmet row. Issue 143's body was read; its comment history was not read. AGENTS.md and the requested parts of the pinned R0041 contract were inspected.

## Findings

- The direction error and the 70-second-job starvation are reproduced.
- The February witness is interpreted as **2026-02-01**. The checked-in R0041 replay actually names 24 November 2026 and 7 January 2027; February is an added witness using its rig, not a literal existing contract fixture.
- The independently implemented series gives maximum geometric illuminated fraction at **22:32:09 UTC** on February 1. JPL DE441 independently brackets it at **22:32:00.937–22:32:01.037 UTC**. The assertion of a maximum near 23:13 is refuted for this definition. Illumination is still increasing at 20:30:37 and at 22:30.
- In calendar 2026, the emitted direction disagrees with the independent series for **47.193796 hours**, comprising **44.993796 hours of opposite sign** and **2.2 hours of emitted zero**. After the current zero-to-waxing fallback, effective lead disagreement is **45.860463 hours**. These do not confirm 41 hours as the unexcluded total.
- The actual secondary bundled model is the Schlyter model in `vendor/real-sky/src/sky-state.mjs`. Its extrema are much closer to the independent model, but it is not accurate enough to substitute blindly for the oracle.
- `phaseDirection=0` currently produces the full historical waxing lead, contrary to the issue body's LE-1 zero/centred rule.
- Strict pixel identity at every instant when main's direction is correct conflicts with a continuous lead that reaches zero at the true turning point. Cache history adds a separate transition-identity problem. This conflict needs an explicit amendment, not residual acceptance.

## 1. Independent astronomical computation

The primary implementation in [astronomy/independent_series.py](astronomy/independent_series.py) evaluates all 60 longitude/range rows and all 60 latitude rows of Meeus, *Astronomical Algorithms*, second edition, chapter 47; eccentricity factors and additive terms; and all 2,425 Earth terms of the original IMCCE VSOP87D coefficient file. It imports neither bundled ephemeris. First and second derivatives are analytic, carried by forward-mode automatic differentiation.

The definition is simultaneous geometric geocentric illuminated fraction of a spherical Moon. It excludes topocentric perspective, apparent-light-time effects, eclipse attenuation, terrain and photometric opposition effects. Conventional New/Full Moon dates use an ecliptic-longitude definition and are not the extrema sought here.

With geocentric unit directions `u_m,u_s`, `c=u_m dot u_s`, distance ratio `x=MoonDistance/SunDistance`, and `g=1+x*x-2*x*c`:

    f = (1 + (x-c)/sqrt(g))/2
    f_dot = [x_dot*(1-c*c) + (x*c-1)*c_dot] / (2*g**1.5)

Both latitude motion and distance motion are retained. TT = UTC + 69.184 seconds for 2026. The primary convention undoes Meeus's stated constant -0.70 arcsecond light-time longitude term; using the printed convention shifts the roots by only 1.177–1.549 seconds and cannot explain 23:13.

Validation reproduces Meeus example 47.a and ten official VSOP87D Earth checkpoints, including analytic velocities. Six-hour and one-hour full-year scans recover the same 25 alternating extrema. JPL calibration uses independent Moon and Sun position/velocity vectors, `CENTER=500@399`, `VEC_CORR=NONE`, `TIME_TYPE=UT`; the responses identify DE441. The calibration uses a different vector-dot-product derivative and retains raw responses and request hashes.

### Error qualification

- Numerical root brackets: less than **0.005 seconds**, floating-point bisection brackets, not formal interval-arithmetic proofs.
- Observed independent-series versus DE441 error for all 25 roots: maximum **13.504896 seconds**, RMS **7.145735 seconds**.
- Adopted working allowance: **±60 seconds per 2026 root**, empirically checked against these DE441 roots. This is not a certified physical error bound or a confidence interval, and does not qualify other years or modified coefficients.
- A general rigorous physical-error theorem was **not verified**. The measured model discrepancies and numerical brackets are supplied separately rather than presenting solver precision as astronomical accuracy.

Full details, primary-source bibliography and per-root DE441 brackets are in [astronomy/README.md](astronomy/README.md), [series_results.json](astronomy/series_results.json) and [horizons_comparison.json](astronomy/horizons_comparison.json).

### All 2026 extrema and bundled-model comparison

Times below are the independent series, rounded to seconds, each carrying the qualified ±60-second allowance above. Signed differences are bundled-model extremum minus independent-series extremum. Numerical comparison roots for existing bundles use audit-only finite differences; these are not the proposed production direction function.

| Type | Independent UTC | Native difference (min) | Schlyter difference (min) | Series minus DE441 (s) |
|---|---|---:|---:|---:|
| Maximum | 2026-01-03 10:26:20 | -126.25 | -1.11 | +4.99 |
| Minimum | 2026-01-18 20:23:53 | +106.99 | -1.75 | -3.27 |
| Maximum | 2026-02-01 22:32:09 | -179.55 | -0.80 | +8.06 |
| Minimum | 2026-02-17 12:12:35 | +91.19 | -2.27 | +4.20 |
| Maximum | 2026-03-03 11:34:27 | -222.28 | +1.43 | +5.57 |
| Minimum | 2026-03-19 01:06:18 | +49.95 | -0.48 | +12.99 |
| Maximum | 2026-04-02 01:43:30 | -237.93 | +1.78 | -2.74 |
| Minimum | 2026-04-17 11:27:16 | +9.46 | +1.20 | +13.50 |
| Maximum | 2026-05-01 16:59:39 | -198.18 | -0.97 | +3.31 |
| Minimum | 2026-05-16 19:54:07 | -23.89 | +2.19 | +9.24 |
| Maximum | 2026-05-31 08:52:45 | -95.92 | -1.33 | +6.84 |
| Minimum | 2026-06-15 03:11:13 | -53.81 | +2.07 | +5.31 |
| Maximum | 2026-06-30 00:28:36 | +16.63 | +0.34 | -0.32 |
| Minimum | 2026-07-14 10:08:57 | -86.65 | +0.77 | -2.15 |
| Maximum | 2026-07-29 15:00:36 | +83.73 | -0.06 | +6.12 |
| Minimum | 2026-08-12 17:46:24 | -126.91 | -0.36 | -9.84 |
| Maximum | 2026-08-28 04:13:44 | +106.27 | -0.02 | +9.55 |
| Minimum | 2026-09-11 03:09:50 | -172.27 | -0.36 | -8.39 |
| Maximum | 2026-09-26 16:22:42 | +106.31 | +2.23 | -4.22 |
| Minimum | 2026-10-10 15:21:19 | -205.82 | -0.84 | -0.98 |
| Maximum | 2026-10-26 03:52:37 | +90.52 | +4.99 | -6.38 |
| Minimum | 2026-11-09 06:53:18 | -194.18 | -2.83 | +6.14 |
| Maximum | 2026-11-24 15:00:56 | +53.19 | +6.45 | +10.40 |
| Minimum | 2026-12-09 01:16:27 | -119.83 | -2.96 | +1.63 |
| Maximum | 2026-12-24 01:53:24 | -7.94 | +4.62 | +9.42 |

Native extrema have mean absolute timing error **110.626 minutes**, maximum **237.931 minutes** against the independent series. Schlyter has mean **1.769 minutes**, maximum **6.452 minutes**. Against DE441 directly these are 110.631/237.976 and 1.780/6.626 minutes respectively. Neither bundled model is uniformly inside the independent model's ±60-second working allowance. The Schlyter model is materially closer.

### Year census

The census replays all **525,600 UTC minute bins** of the current source, splitting bins at exact reference roots and exclusion edges. It separately counts the published value and the scene wrapper's effective direction. The published direction is minute-constant; effective fallback counts assume native fraction/limb refreshed at exact UTC minute boundaries. This is a source replay, not recorded browser occupancy.

| Symmetric exclusion about each reference root | Published mismatch | Effective lead mismatch |
|---|---:|---:|
| None | 47.193796 h | 45.860463 h |
| ±1 min, adopted empirical working allowance | 46.777129 h | 45.443796 h |
| ±15 min, sensitivity only | 41.058296 h | 39.768229 h |
| ±30 min, sensitivity only | 35.516171 h | 34.432838 h |
| ±60 min, sensitivity only | 25.249698 h | 24.266364 h |

Using DE441 roots directly gives **47.195512 h** published and **45.862179 h** effective mismatch. The claimed 41-hour total and 30 hours outside unspecified uncertainty bands are not confirmed. Approximately 41 hours appears only after excluding ±15-minute windows in this experiment; that is not evidence for the earlier calculation's method. The earlier reference and its bands were not supplied.

The actual 2026 experiment is distinct from the issue body's R41-CEN native-model census beginning 16 November 2026. It does not qualify that original row. See [census/comparison.json](census/comparison.json) and [comparison-de441.json](census/comparison-de441.json).

## 2. Current direction paths and consumers

All line numbers below refer to the pinned baseline.

| Path | Exact source | Rule / effect |
|---|---|---|
| Native astronomical fraction and limb | `src/native/index.html:2093–2107` | Low-order SunCalc-style fraction; `waxing=chi<0` is a separate bright-limb sign |
| Mean-cycle fallback and footer phase | `src/native/index.html:2128–2134,2277–2281` | 29.530588853-day cycle; `phase<0.5`; footer normally uses this simplified cycle |
| Native input choice | `src/native/index.html:2318–2325` | `SIM.moon/SIM.wax`, otherwise native astronomy for coercibly finite location, otherwise mean cycle |
| Snapshot timestamp and cadence | `src/native/index.html:2285–2287,2328–2344,3873` | Exact fraction-production instant is dropped when writing `moonSky`; geometry normally held for a minute |
| Running direction | `src/native/index.html:4816–4822` | Minute floor, forward 60-second secant in alpha, 1e-6 rad dead band; memoized by minute and fraction |
| Running capture | `src/native/index.html:4825–4833` | Fresh `simNow()` beside held fraction and minute-derived direction |
| Startup direction and scene | `moon/src/moon-first-paint.mjs:21–44` | Duplicated forward secant from exact startup time, duplicated wrapper |
| Direction admission | `moon/src/moon-native.mjs:33–47` | Missing or -1/0/+1 allowed; explicit nonfinite direction rejected |
| Running scene wrapper | `moon/src/moon-native.mjs:134–144` | ±1 selects lead then restores original limb; zero/missing goes to historical lead |
| Actual lead and quantization | `moon/src/moon-precision.mjs:8–26` | B=.0416 px; nearest q=4B/max(104,D); advancing lead about 2B/Dmax; clamped to [0,pi] |
| Cache drift and currentness | `moon/src/moon-native.mjs:49–56,72–78` | Quantized request key; record-direction signed drift; absolute validity <=B |
| Request skips | `moon/src/moon-native.mjs:284,416–428` | Signed drift <B/4 in both poll and fast path |
| Initial/head/fault/worker consumers | `moon/src/moon-native.mjs:166–180,205–238,285–287` | Consume original or shared scene; worker does not calculate astronomical direction |
| Worker transport and scene echo | `moon/src/moon-worker.mjs:20–34`; `moon/src/moon-native.mjs:347–371` | Preview/result preserves supplied scene and request identity |
| Material limb consumers | `moon/src/moon-initial.mjs:39–47`; `moon/src/moon-engine.mjs:14–17`; `src/native/index.html:2167–2175,2213–2222` | Interpret supplied limb/Sun vector, not f-dot |
| Diagnostics | `moon/src/moon-native.mjs:475` | Exposes accepted scene, bucket, drift and error; not a new authority |
| Secondary bundled ephemeris | `vendor/real-sky/src/sky-state.mjs:11–24` | Schlyter with TT; geocentric phase angle/fraction, no waxing flag; used for sky illumination |

The running producer omits direction on overrides/invalid inputs; consumers retain historical waxing. The zero case is worse: an expressly stationary sample also takes that fallback. For fraction .6, waxing true, timeScale1 and D=Dmax109, absent direction and explicit zero both produce **-0.0415999999584 px** of lead, not zero.

The two timestamp rules also differ observably in source execution: 105 one-second samples from 15:50–16:10 UTC on 24 November have different startup/running direction outputs. This is not a browser visual claim. A coercion detail also survives: `isFinite(+lat)` accepts null as zero, so the running helper's no-location comment is not an exact statement of its guard.

## 3. Proposed single direction function and taper

For the requested minimal direction correction, choose **Meeus chapter 47 plus full VSOP87D Earth**, as independently implemented and checked here. A production port must have its own implementation review and use frozen DE441 fixtures as an independent oracle. Merely calling this research implementation from a test of itself would not establish independent correctness.

One pure function takes the admitted exact UTC instant and returns `{phaseUtcMs, modelId, fraction, fractionRatePerDay, direction}`. `direction=sign(fractionRatePerDay)`; zero is zero. It uses the analytic derivative, no neighboring-time probe, minute floor, previous capture, dead-band direction replacement or waxing fallback. Bad inputs produce an explicit unavailable/error result, not fabricated waxing. Geocentric direction needs no location. Startup and running callers use this same function; their transport times and any held geometry timestamp remain explicit.

Use the compact C1-continuous odd function

    H(x) = 1.5*x - .5*x**3   for |x| < 1
           sign(x)          otherwise

and `lead=-A*H(f_dot/v0)`, where `A=(2B/Dmax)*(1-1e-9)`. The study value is **v0=.01 fraction/day**, a rendering policy to qualify, not an astronomical constant. The lead is exactly zero at a turning point, continuously changes sign, and exactly restores full magnitude outside the rate band. There is no infinite taper tail. The accepted limb remains a separate input.

This removes the lead function's discontinuity. It does **not** prove displayed pixels cannot jump: minute-held fraction, cache replacement, tier changes, sampling and device geometry can still jump. Those are tested at the presenter boundary.

Two scientific scopes must not be conflated:

1. **Minimal direction-only correction (primary bounded proposal):** keep the existing native rendered fraction, limb and light rules; use the accurate function only for physical direction and taper. Explicitly admit that this retains two models: correct physical direction can oppose the native approximation's fraction motion. The cache must validate against the fraction actually rendered. The demonstrated policy below does so. This does not claim the native fraction becomes astronomically accurate.
2. **Coherent fraction-and-rate migration (broader alternative):** feed both rendered fraction and rate from the new function. This removes mixed-model motion, but changes ordinary phase geometry, cadence, job counts and potentially lunar-light consumers. It requires a wider scientific and pixel-scope amendment. It cannot satisfy wrong-direction-only pixel exceptions.

Fixed-clock and synthetic override policy must be explicit. A constant override has zero synthetic rate and centred lead; the real-astronomy function is not secretly replaced by the override's limb flag. Fixed scenes keep their declared quantized representation. Changing today's artificial override lead needs the G41-2 replacement decision. Clock jumps remain invalidations, not direction observations.

## 4. Cache mechanism and proposed policy

The request key is not the validity rule. `key()` includes generation, scene identity, quantized fraction, limb, DPR, profile, reference identity and diameter. `matches()` uses original scope/epoch/current-clock checks plus

    errorPx = D_now/2 * abs(alpha_rendered_now - alpha_record)
    errorPx <= .0416

The continuously generated advancing scene is not the quantized key. Key equality cannot establish currentness; crossing a key bucket is not, by itself, expiry.

At the February witness, the native model is already decreasing fraction, so its alpha increases. Replacing only the direction with +1 moves the target alpha DOWN by nearly the entire budget. Any subsequent native alpha increase makes the absolute error exceed B. With minute-held geometry the next update cancels the job at 60 s, before its 70 s completion, and launches another. This repeats 30 times. Simply widening the tolerance would violate the preserved currentness contract.

The old signed drift also assumes the record was created ahead of the fraction it tracks. With opposite model motion it becomes increasingly negative, so `drift<B/4` keeps suppressing early refresh until absolute expiry. Reducing the lead alone allows jobs to finish but can still drop back to the initial tier on expiry. A global quarter-budget capture-anchor refresh avoids that symptom at substantial ordinary-job cost; it is not the preferred policy.

### Cache design

- Keep one accepted record and at most one pending replacement. Each stores immutable scene bytes/identity, model/policy version, capture instant, actual target alpha, direction and taper coefficient, source/epoch/profile/asset/receiver identity, footprint convention and limb. Do not use direction as a proxy for texture identity.
- Reuse only when authoritative scope is still current and the **unchanged absolute** error bound holds at the actual current footprint. Recheck at completion and every publication/read. A bucket match, a forecast or a rate sign cannot override this.
- Use a shared request-eligibility function for poll and fast path. Outside the taper regime, preserve the existing full-lead scheduling where its actual record geometry supports it. Within the taper regime, schedule before the record's remaining validity is shorter than the admitted worker-latency horizon plus reserve. Choose the regime from the record's actual coefficient as well as the current target; transitions require explicit tests.
- Forecast the displacement of the **rendered** fraction, not the independent direction sign. This is cache planning, not a second direction classifier. Production needs conservative trajectory bounds (including the held sample cadence, footprint growth and accelerated clock) or a certified validity interval. Keep that forecast separate from the mandatory present-time absolute check.
- Coalesce request intent, do not restart a valid pending job because a quantized key changed. If no candidate can remain valid through the admitted completion horizon, do not start an endless cancel/restart loop. Keep the valid ordinary V5 presenter current; reevaluate refinement at the next feasible interval under a stated finite retry/dispatch rule. Do not show the fault-only plain disc merely to solve ordinary performance.
- Do not retain invalid accepted or pending surfaces, relax B, refresh their creation identity, or conceal unavailable refinement as final quality. A successor is adopted and composed before presentation withdrawal under the existing single-presenter rule.

Make the dispatch bound explicit: maintain a monotonic next-dispatch deadline, independent of record/epoch invalidation, and require at least a declared positive interval I between refinement submissions. Then any interval of duration T has at most `1+floor(T/I)` submissions, even if jobs cancel. Coalesced intent is reevaluated at that deadline and still needs a valid prospective target; the deadline never authorizes stale work. For the stated 70-second-job fixture, choosing I=70 seconds gives a ceiling of 26 submissions per 30 minutes and would not alter the measured tapered-envelope request times. This rate limit is a proposed production invariant, not implemented by the replay. Its value and any effect on other normal/invalidation scenes need explicit R41-CTL/LE-2 qualification. A finite dispatch count alone does not prove eventual refinement; target lifetime and feasible latency remain separate obligations.

The research prototype uses a **90-second forecast horizon** for 70-second fake jobs (20 s reserve). Its forecast reads the known deterministic replay trajectory. It forecasts the old accepted record's error; it does not separately certify a prospective target's entire completion horizon. It selects its scheduling regime from the current taper signal, while the production design above requires record provenance too. The measured windows do not cross a taper-support boundary. These are explicit prototype limitations, not qualified production behavior.

The VM result proves feasibility of the scheduling rule for the named trajectories; it does **not** implement or qualify a production conservative forecast. Under this replay, one pending job persists for 70 s, so no cancellation implies a simple maximum of 26 launches in a half-open 30 min window; measured counts below are much smaller. A production no-starvation guarantee additionally needs the declared latency/rate/footprint domain, prospective-target lifetime validation, record-regime transition handling and an inadmissibility/backoff rule.

### Measured replay counts

Primary fixture: 2026-02-01T20:30:37Z; 30 min half-open window; 104 px; DPR 1; up=1; 250 ms polls; native fraction sampled once per 60 s; 70 s fake jobs. The inherited VM recipe updates at 20:31:37, 20:32:37, etc.; it does not reproduce the ordinary browser's next UTC-minute refresh. Fake worker buffers do not measure pixels or real renderer cost. No-gap entries describe refined-tier state after an actual first adoption, not Moon pixel presence.

| Variant | Submissions / actual adoptions | Cancellations | After first adoption |
|---|---:|---:|---|
| Main | 2 / 1 | 0 | Refined remains current; job 2 starts at 1740 s and would finish at 1810 s, outside the window |
| Correct +1 direction only | 30 / 0 | 29 | Never reaches refined |
| Compact taper, existing scheduling | 2 / 2 | 0 | Returns to initial for 70 s at expiry |
| Taper plus capture-quarter scheduling | 5 / 5 | 0 | No return to initial |
| Taper plus 90 s envelope inside taper regime | **3 / 3** | **0** | No return to initial; starts 0, 930, 1710 s; adopts 70, 1000, 1780 s |
| New fraction and rate, taper/envelope | **2 / 2** | **0** | No return to initial; starts 0, 880 s; adopts 70, 950 s; broader scientific change |

At 22:30, the physical turn is actually crossed: the mixed-model tapered envelope gives 4/4; the coherent fraction/rate variant gives 1/1. A constant +1 over that whole 30 min would be a deliberately wrong test input after the turn.

Fixture sensitivity matters: 109 px gives main 2/2; 20:30:00 at 104 px gives main 1/1. The ordinary control used here is **18 November 16:30, 30 min**: main 4/4; global capture-quarter 15/15; hybrid scheduling 4/4 with identical request times and numeric scene targets. The coherent fraction/rate variant gives 5/5. This one normal control is not the complete R41-CTL population.

See [cache/cache-policy.json](cache/cache-policy.json), [fixture-sensitivity.json](cache/fixture-sensitivity.json), and [cache/README.md](cache/README.md).

## 5. Proposed contract amendments and owner choices

### C1 replacement proposal

> For an admitted astronomical instant t, one named and versioned pure ephemeris function supplies f_ref(t), its analytic derivative, and d(t)=sign(df_ref/dt). Startup and running captures consume that same function at the exact supplied instant. No minute rounding, neighboring-time direction probe, previous-snapshot inference, missing-value waxing default or zero-value waxing substitution is permitted. Zero means stationary. Invalid input is explicitly unavailable.
>
> The physical direction and native lit-limb authority are distinct. One shared bounded compact taper converts the derivative into lead, continuously reaching zero at each stationary point. The model, time scale, rate units, taper shape, scale and zero/override/fixed-clock policies are specified and tested. Scenes record their actual lead and original capture identity.
>
> The chosen scope explicitly states whether rendered fraction remains the legacy native approximation or migrates with the new astronomical authority. Under either choice, cache currentness is tested against the actual rendered geometry within the unchanged 0.0416-device-pixel bound. Scheduling, latency forecasts and key equality never extend record authority. Both request paths use the same cache eligibility rule; presence and opacity survive every same-scope handoff.

Owner acceptance would change the literal forward-minute C1 algorithm and dead-band/fallback semantics, select the astronomical authority and taper, and settle fixed/override behavior. A fraction migration is a separate, broader decision; this report does not infer it from permission to correct direction.

### R41-PIX replacement matching the requested narrow exception

> Pin main 004339e4741a4478c49dc963489f4ad50f3cf20d. Before candidate comparison, derive W from an independent astronomical oracle: instants at which main's actual consumed lead direction is demonstrably opposite to the oracle outside its declared uncertainty bands. Do not use candidate output to define W. At every compared instant outside W, the entire card including the Moon is byte-identical to the matched baseline. Within W, candidate direction agrees with the independent rate, and every changed pixel lies inside the predeclared Moon footprint. Outside that footprint, the difference count is zero. Preserve limb convention, opacity, presence, light eligibility and the currentness bound. Cover cold startup and advancing sequences at all required phases, engines and DPRs. A repeated-main control must establish comparator identity; inability to obtain it makes the cell incomplete. An injected one-code tint inside the Moon outside W, an outside-footprint change within W, and a wrong direction within W must each fail.

This is falsifiable and grants only the requested wrong-direction exception. **The continuous-taper proposal is not shown to meet it and has a structural conflict with it.** At a true turn a continuous lead must tend to zero on both sides; main's nonzero lead is already correctly directed on one side. The new lead necessarily differs on that correct side. Selected equal raster samples cannot justify a universal pixel claim. A direct pure fault-disc calculation also found different opaque pixels between full lead and the centred limit; it is not a healthy-browser result.

The smallest coherent additional amendment for the minimal proposal is to name a **bounded taper domain T on both sides** and a **bounded cache-history/reconvergence domain H**, before testing. Replace W by W union T union H for the inside-Moon exception; retain exact identity outside those domains and zero changed pixels outside the Moon footprint everywhere. T is defined by the approved rate-scale condition, not observed diff locations. H needs an explicit ending condition and maximum duration tied to record lifetimes and accepted latency; it is not an unlimited after-effect permission. That maximum has not yet been qualified.

Owner acceptance would permit these specific inside-Moon changes at some correctly directed instants, and would amend LE-5 consistently. If the owner requires the literal W-only rule, the present continuous-taper design remains blocked; it must not be accepted with a residual. Migrating the fraction is wider still: ordinary phase and possibly light differences need separately bounded approval or a different compatibility objective.

G41-1 must bind the selected complete direction+taper+cache design and exact evidence subject. R41-CTL/LE-2 must also be amended if the selected policy intentionally changes their normal job-count requirement; the one passing ordinary control does not authorize that generally. Existing presence/currentness gates remain requirements.

## 6. Risk-proportionate test plan

1. **Astronomical fixtures:** all 25 series roots plus independent DE441 brackets, and times at ±60 s, ±1 s, the root, and relevant legacy roots; February 20:30:37 and 22:30 explicitly. Preserve the primary definition and uncertainty classification. At model-resolution zero, test stationary semantics without pretending that a rounded UTC string is the exact root.
2. **Year census:** 525,600 bins plus split boundaries, separate published sign, effective lead and stationary output; compare the independent rate outside its declared allowance. Repeat with several subminute geometry-production offsets and direct head/running identical-input comparisons. No blanket qualification from one annual count.
3. **Boundaries:** true maxima/minima; old approximate-model extrema; minute rollovers; taper saturation edges; alpha 0/pi clamps; exact zero; nonfinite input; no location; fixed/override scenes; clock seeks and large acceleration; DPR/footprint growth; limb changes and scope A-B-A. Tests must keep each field's instant explicit.
4. **Cache fixtures:** primary 104 px and 109 px sensitivity, both up=0/1, the 22:30 crossing, existing November/January windows, four ordinary mid-phase controls, 70 s and boundary-duration jobs. Assert actual adoption, no geometry cancellation while admitted horizon holds, absolute bound at each read, one-pending cap, bounded submission schedule with a dispatch deadline that survives invalidation, original identity, current healthy initial when refinement is inadmissible, and zero post-adoption tier gaps where promised.
5. **Seeded defects:** minute-floor time; duplicated head-only rule; sign inversion; chi-as-rate; zero-to-waxing; omission of a periodic/latitude/distance-rate term; incorrect UTC/TT; step lead; constant nonzero lead; key-only validity; inflated tolerance; dropped epoch; changed-regime treatment of an old record; both re-request sites disagree; unbounded cancel/restart; forecast granting validity; clear-before-adopt; stale late result; one-code tint and outside-footprint pixel.
6. **Pixel and transition qualification:** only after the amendment is fixed, deterministic main-to-main controls and matched candidate comparisons in Chromium/Firefox/WebKit, DPR 1/2 and relevant full/reduced motion. Test actual healthy V5, initial/refined transitions and genuine fault fallback separately. Use clips/frame sequences around all materially distinct boundary families, verify Moon presence/opacity and zero outside-footprint differences, and retain separate physical/experiential judgments. No human or Safari result is claimed here.
7. **Integration:** for a subsequent product implementation, affected registered regressions, original accepted currentness/lit-side/presence rows, reproducible build/readback and independent exact-tree review. Research-only scripts here do not justify rerunning the entire product suite or claiming its result.

## Evidence limits and next engineering step

Verified: independent literature-series computation; complete 2026 numerical root census; independent DE441 calibration; current source maps and zero fallback; source-based year counts; deterministic VM starvation and candidate scheduling feasibility.

Not verified: a rigorous global physical error theorem; original claimed 41-hour calculation and its uncertainty construction; native/browser pixels or timing for the proposed policy; healthy V5 byte identity; no-jump presentation; full R41-CTL/LE-2 populations; all original acceptance rows; a production conservative forecast; universal submission/adoption bounds outside the replay's explicit latency/clock/footprint domain; human evaluation.

The next engineering step is the smallest implementation of the **selected** direction/taper/cache scope after C1 and the incompatible pixel scope are explicitly settled, then qualify its exact source. No unmet row is proposed for residual acceptance.
