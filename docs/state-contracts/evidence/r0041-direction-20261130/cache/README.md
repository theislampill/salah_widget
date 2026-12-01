# R0041 cache: source trace and research replay

Source pin: `004339e4741a4478c49dc963489f4ad50f3cf20d`. This folder contains research scripts and their results. Product source, product tests, generated files, the accepted budget, worker admission, and public records were not edited by this task.

## Evidence class and primary result

These are **Node VM control-flow experiments**, using the checked-in `moon/tests/host.test.cjs` rig. The worker is fake: it returns zero-filled arrays with the expected shape and an `empirical-adaptive` label after 70 simulated seconds. The initial receiver is also the rig's fake. The experiments prove request, cancellation, acceptance, and tier-state behavior under the given inputs. They do not measure real refinement time, render real lunar pixels, prove Moon presence or opacity, or qualify a browser.

For the exact fixture **2026-02-01 20:30:37 UTC**, 30 simulated minutes, 104 CSS px, DPR 1, `up=1`, and 70-second jobs:

| Variant | Submissions / final adoptions | Cancellations | Initial renders | Refined-tier gap after first adoption |
|---|---:|---:|---:|---|
| Pinned native source | **2 / 1** | 0 | 1 | 0 s |
| Correct independent direction only; native fraction retained | **30 / 0** | 29 | 30 | Never reached refined |
| Continuous taper; existing signed-drift request policy | 2 / 2 | 0 | 2 | 70 s |
| Continuous taper; quarter-budget capture-angle anchor | 5 / 5 | 0 | 1 | 0 s |
| Continuous taper; 90-second remaining-validity envelope | **3 / 3** | 0 | 1 | **0 s** |
| Coherent exact-instant fraction and rate; same taper/envelope | **2 / 2** | 0 | 1 | **0 s** |

All table rows use the same numerical `0.0416` device-pixel validity limit. Every row has zero `detail.clear()` calls and zero host fallbacks in this rig: the pinned presenter's same-scope successor path prevents that form of withdrawal. That does **not** turn the sign-only row into a successful refinement: it remains on the initial tier throughout.

The unmodified baseline submits at elapsed seconds **0 and 1740**. The first result is adopted at 70; the second is due at 1810, beyond the half-open observation window `[0,1800)`. The mixed-source envelope submits at **0, 930, 1710**, with adoptions at **70, 1000, 1780**. The coherent tapered envelope submits at **0, 880**, with adoptions at **70, 950**. No result in either envelope row is followed by a submission within the next 250 ms.

Primary evidence: `replay.json`, `cache-policy.json`, and their `.log` command outputs. The policy matrix contains 24 rows across the primary witness, the physical-turn neighborhood, and a normal-phase control.

## Exact fixture and the 104 / 109 px distinction

The primary replay extracts `rig()` from `moon/tests/host.test.cjs` without changing that file. Its default diameter is **104** at line 4. `moon/tests/r0041-direction.test.cjs:24–36` supplies the replay recipe: initial receiver, a native fraction/waxing snapshot once per simulated minute, 4 Hz calls to `request()`, and one fake reply after the configured job length. Its own line 25 explicitly chooses **109** px, and its named window fixtures at line 38 are November 24, 2026 and January 7, 2027. It does not contain a February fixture. This work adapts that existing recipe to the explicit February instant.

| Start UTC on 2026-02-01 | Diameter | Native baseline submissions / adoptions | Constant `+1` direction mutant |
|---|---:|---:|---:|
| 20:30:37 | 104 | **2 / 1** | **30 / 0** |
| 20:30:37 | 109 | **2 / 2** | **30 / 0** |
| 20:30:00 | 104 | **1 / 1** | **30 / 0** |
| 22:30:00 | 104 | **3 / 3** | **30 / 0** |

At 109 px the baseline's second job starts at 1680 and completes at 1750. A display width of 108.48 is rounded up to the same 109-device-pixel bound at DPR 1. These are real fixture sensitivities, not contradictory counts.

The constant `+1` row at 22:30 is a deliberate mutation, **not** the correct direction throughout that later 30-minute window: the independent model crosses its maximum during it. With the time-varying independent sign, that row is **6 submissions / 2 adoptions**, with three cancellations. The coherent tapered envelope crosses that neighborhood with **1 submission / 1 adoption** and no refined-tier gap after the first adoption. The coherent full-magnitude sign lead without taper has **2 / 2**, but requires a 70-second return to the initial tier after the pre-turn record expires.

Native-held snapshots in these replays are taken at `start + m*60s`, preserving the start's seconds field, exactly as the existing R0041 test driver does. The direction helper still floors its native minute epoch internally. This is a controlled fixture, not a claim that an actual browser initialized at `:37` will execute every subsequent native snapshot at `:37`.

Evidence: `fixture-sensitivity.json`, `replay-109px.json`, `time-sensitivity.json`, and the boundary rows of `cache-policy.json`.

## Source mechanism at the pinned commit

All line references below name source at the pin, not an earlier R0041 study.

| Mechanism | Exact source | Consequence |
|---|---|---|
| Native fraction and minute-memoized forward direction | `src/native/index.html:2102–2107`, `2318–2329`, `4816–4822`, `4825–4833` | The capture carries a stored native fraction and a direction derived from the bundled model's next whole-minute difference. |
| Actual display diameter and maximum presentation diameter | `moon/src/moon-native.mjs:42–47` | The current footprint is rounded upward. The lead uses the maximum presentation diameter, while every currentness check uses the measured current diameter. |
| Job key | `moon/src/moon-native.mjs:49` | Includes the bucketed `physicalFraction`; it is an identity receipt, not a proof that a continuously constructed scene is reusable. |
| Scope | `moon/src/moon-native.mjs:50–53` | Separates observer/epoch authority from phase buckets and small footprint changes. Direction and continuous lead gain are not scope changes. |
| Signed drift and absolute error | `moon/src/moon-native.mjs:54–56` | Drift is signed using the record's creation direction; the absolute value is the geometry error. |
| Read-time validity | `moon/src/moon-native.mjs:72–78` | `matches = sameScope && absolute phase error <= .0416`; `sameScope` includes epoch, scope, pause, and clock-continuity checks. |
| Directed continuous scene | `moon/src/moon-native.mjs:134–145`; `moon/src/moon-precision.mjs:21–26` | During an advancing clock, the scene is the actual supplied alpha plus/minus a lead, not the rounded key's phase. The lit limb is restored separately. |
| Pending cancellation | `moon/src/moon-native.mjs:267–269` | A pending record is cancelled as soon as its original geometry exceeds the absolute bound. A matching key cannot rescue it. |
| Same-scope expiry presentation | `moon/src/moon-native.mjs:271–280` | Expired authority is replaced by the initial tier in the same task before a full fallback is used. This explains zero clears despite starvation. |
| Coalescing and request threshold | `moon/src/moon-native.mjs:283–288` | A still-matching pending job is retained. Otherwise, a refined record skips refresh while its signed drift is below `B/4`. |
| Completion fence and admission | `moon/src/moon-native.mjs:344–369` | Requires the original pending id, current absolute validity, identity receipt, exact scene, valid buffers, and admitted quality before adopting. |
| Fast request path | `moon/src/moon-native.mjs:416–428` | Repeats the same signed-drift scheduling condition; a replacement policy must update both request decisions consistently. |
| Pure measurement | `moon/src/moon-native.mjs:435–442` | `observe()` reads currentness without adopting or publishing. The added replay observations use this API. |
| Head consumer and explicit-zero behavior | `moon/src/moon-first-paint.mjs:23–30`; `moon/src/moon-native.mjs:138–140` | Both current wrappers fall back to the historical scene for `d=0`; this is not the centered-zero behavior required for a continuous taper. The research taper explicitly centers zero. |

`moon/src/moon-precision.mjs:8–18` sets `B=.0416` and `q=4B/max(104,D)`. At D=104 the key quantum is 0.0016 rad. Nevertheless, the sign-only replay submits **30 distinct scene fractions under just two distinct keys**. Coarsening the key, or memoizing by that key alone, cannot correct the cancellation predicate and could return a different continuous scene under the same receipt.

Evidence: `key-and-reserve.json`.

## Why a correct direction alone starves

Let `R=D/2`, `B=.0416`, and `A=2B/Dmax`. At the primary witness the independent phase fraction is increasing, so a leading phase angle should decrease. The legacy native fraction used for geometry instead produces an **increasing** alpha. Replacing only the direction puts the target at approximately `alpha0-A`, while subsequent captures move to `alpha0+delta`.

For this `up=1` fixture, D equals Dmax, so the current error becomes

`error = B*(1-1e-9) + R*delta`.

The nominal spare margin is only `B*1e-9`, approximately **4.16e-11 device pixels**. The first minute's native alpha movement is **2.8164307537e-5 rad**, or **0.00146454399 px at D104**. That greatly exceeds the margin. At each minute the pending job is cancelled before it reaches its 70-second reply; the initial tier is rebuilt with another nearly full-budget wrong-way lead, and the next job repeats the same failure.

The exact native movement over 70 seconds from the witness is **3.2903543104e-5 rad**, or **0.00171098424 px at D104**, **4.11294% of the full budget**. At D109 it is **0.00179324310 px**, **4.31068%**. The minute-held rig has only consumed the 60-second snapshot when its first 70-second result would arrive; the exact 70-second values describe the continuously evaluated source curve, not the held fixture.

For a lead fraction `lambda` opposing the retained native curve, a necessary reserve over horizon H is

`B - R*abs(lead) >= R*sup(abs(alpha_capture(u)-alpha_capture(t0)), u in [t0,t0+H])`.

Over start instants sampled once per elapsed second in the primary 30-minute window, the largest observed exact 70-second movement is **0.00253151354 px at D104**, **6.08537% of B**. A universal 70-second reserve based only on the first instant's 4.11% would therefore already be too small for later jobs. The 90-second sampled maximum is **0.00326046791 px**, **7.83766% of B**. These are sampled results, not certified continuous upper bounds or a general production budget.

The absolute guard is doing its job. The incompatible fraction and direction are the problem. Changing the cache key or weakening `matches` would hide that incompatibility rather than make the geometry safe.

## Experimental taper and two geometry choices

The study uses a compact continuously differentiable signed taper:

`h(x) = 1.5*x - 0.5*x^3` for `abs(x)<1`; otherwise `h(x)=sign(x)`.

With the independent analytic fraction derivative `f_prime` in units per day, the target is

`alpha_target = alpha_capture - (2B/Dmax)*(1-1e-9)*h(f_prime / 0.01)`.

The scale **0.01 per day is an experimental design parameter**, not an astronomical constant or an accepted owner choice. The signed target offset is zero at the derivative's zero, continuous through it, and exactly the full lead outside the taper's support. The separate `waxing` flag remains the pinned native lit-limb input in every replay.

The mixed-source rows retain the minute-held native fraction but use the new analytic rate for direction/taper. They expose the cache issue and a bounded scheduling response, but remain a **scientific compromise**: the rate is not the derivative of their rendered fraction.

The coherent rows supply **both fraction and derivative from the independent analytic model at every exact 250 ms simulation instant**. Their currentness fence has the same mathematical .0416-pixel inequality, now evaluated against that coherent captured fraction. This removes the fraction/rate inconsistency, while changing the phase geometry more broadly. It must not be described as an implementation within the original wrong-direction-only pixel scope.

`reference-slopes.py` evaluates the contemporaneous independent `../astronomy/independent_series.py`, whose model is Meeus chapter 47 plus full VSOP87D Earth with analytic derivatives. It stores exact evaluation inputs/results for the simulated quarter-second grid and a 90-second extension. It does not use the old R0041 study as an oracle. Astronomical accuracy and the comparison to independent external references belong to the astronomy report; the cache experiment assumes this supplied model and does not independently certify it.

## Scheduling: retain immutable records, forecast their usable time

Continuous target evaluation does not require a new worker submission every time that target changes. Keep the original render target and its authority immutable; ask whether that record still covers the current capture. The existing pending coalescing and completion guards are already useful parts of this design.

A production design should separate:

1. **Authority and safety:** original record, scope, epoch, source/model identity, clock continuity, original target angle, and the unchanged absolute displacement bound. A continuous taper value or a phase-bucket crossing grants no new authority.
2. **Request scheduling:** the remaining valid interval of that immutable record under the chosen capture ephemeris, future display footprint bound, and time scale. Use a conservative completion horizon H plus presentation/clock uncertainty, rather than the sign of a near-full-budget lead.
3. **Completion admission:** revalidate the original target against the actual current capture and identity. A forecast is scheduling evidence, not permission to publish an invalid result. Require a useful remaining lifetime if the goal includes avoiding immediately obsolete adoptions.

For a fixed diameter, a record's allowable alpha interval is `[alpha_record-B/R, alpha_record+B/R]`. Find the first future exit of the captured alpha from that interval, accounting for reversals. Start the successor early enough to complete before that exit. A forecast must cover the entire horizon, not only its endpoint: a turning curve can leave and re-enter an interval. The future footprint must use a conservative maximum, and a change of generation, epoch, profile, reference view, pause/visibility, or clock intent still invalidates immediately.

The measured envelope prototype checks every future capture in `[now, now+90s]` of this deterministic replay. For the native-held case it includes every minute boundary; for the coherent case it includes every simulated 250 ms value. It starts a successor when the old record cannot cover that horizon. The real fake-worker duration is 70 seconds, leaving 20 seconds before the forecast boundary on a timely launch. Pending work is still coalesced by the existing absolute `matches`, and completion admission is unmodified.

This is a **feasibility experiment with known replay inputs**, not a production forecast implementation or a rigorous bound between samples. A real implementation needs a defensible uncertainty envelope, a declared latency horizon, and rejection when a result exceeds either. If no target can remain admissible for the chosen horizon, a scheduler cannot promise both completion and the unchanged bound; it must keep the current truthful tier and report the condition rather than publish stale terrain. No unbounded cache of exact instants is needed: retain the accepted record, one pending successor, and the existing bounded preview slot.

## Why the simple capture-quarter policy is not the recommendation

Replacing both signed skips with `R*abs(alpha_now-alpha_at_request) < B/4` works in the February witness. It also causes **15 jobs instead of 4** in the 30-minute November 18 normal-phase control. That is a measurable normal-operation regression, even though it preserves the displacement bound and produces no VM tier gap.

| November 18 16:30 UTC control, 104 px / 70 s / 30 min | Submissions / adoptions |
|---|---:|
| Native baseline | 4 / 4 |
| Mixed geometry, capture-quarter scheduler | 15 / 15 |
| Mixed geometry, envelope everywhere | 3 / 3 |
| Mixed geometry, envelope only while inside taper support | **4 / 4** |
| Coherent fraction/rate, tapered envelope inside support | **5 / 5** |

For the mixed-source hybrid's control row, an executed assertion confirms exactly the same request times, captured fractions, and numeric scene target fractions/angles as the baseline. This is one control, not a universal pixel identity result.

**Independent review limitation:** the prototype hybrid selects the scheduling rule using the *current* taper signal. The measured windows remain entirely inside or entirely outside the support; none enters or leaves it. A production design must retain scheduling provenance with the record and explicitly qualify the handoff to a record created outside the taper band. Otherwise an old tapered record can inherit the historical scheduling rule just because the new capture left the band. Support-boundary transitions, all DPRs, time scales, changes of footprint, initial-head handoff, and real worker latency remain unqualified here.

Globally centering or halving the lead is a diagnostic control, not a substitute for this design. Besides changing normal scene geometry, it shortens the valid computation window. The accepted 169-second/high-DPR cases in `moon/tests/host.test.cjs:299–315` and `327–339` therefore remain essential gates; this study does not claim those cases pass a new policy.

## Contract implications and qualification still needed

The issue-body LE-1 requires explicit zero to center and one direction authority across head/runtime consumers. The current wrappers' zero fallback does not meet that centered interpretation. A continuous taper adds a magnitude authority that also needs to be common to all those consumers.

The issue body's LE-4 preserves bound, `matches`, scope/key, admission, cancellation, recovery, light, and the head lease. A new implementation should preserve those actual protections. Separating scheduling from signed `phaseDrift`, or changing the captured geometry ephemeris, must be described in an amended contract rather than silently treated as unchanged C1. The original `docs/state-contracts/R0041.md:184–208` describes a minute-forward native direction and outside-interval scene identity; those claims do not establish the new analytic/tapered behavior.

LE-5 / R41-PIX require the owner to address the widened changes. Even a compact taper changes correct-direction instants near an extremum. The coherent fraction/rate option changes native phase geometry wherever the old and new ephemerides differ, including outside the taper support. The old G41-1 selection does not by itself approve either expansion. The coherent option is the stronger scientific design, with explicit scope amendment and new pixel/worker/presence evidence, rather than an accepted residual.

Before production acceptance: exact source and generated-chain integration; one capture model for head/runtime; finite/domain checks; extrema and support-boundary continuity; completion/reversal/stale-result controls; the existing long-worker/DPR population; normal-control job and scene populations; all affected tier and authority transitions; real browser stills/clips and presence/opacity evidence; physical and experiential review. This research does not waive those rows.

## Reproduction

From the repository root, with Node and the Python/numpy environment used by the sibling astronomy model:

```sh
node docs/state-contracts/evidence/r0041-direction-20261130/cache/replay.cjs
python docs/state-contracts/evidence/r0041-direction-20261130/cache/reference-slopes.py
node docs/state-contracts/evidence/r0041-direction-20261130/cache/cache-policy.cjs
node docs/state-contracts/evidence/r0041-direction-20261130/cache/diagnostics.cjs
```

`replay.cjs` asserts the primary baseline 2/1 and sign-only 30/0/29-cancellation discriminator. `cache-policy.cjs` asserts that the normal mixed-source hybrid control has the identical numeric request/scene sequence to baseline. Source-string substitutions are unique-match asserted and apply only inside the isolated VM; they never write product source. `reference-slopes.py` records the independent source hash and refuses a source change during sampling. `diagnostics.cjs` regenerates the diameter/time sensitivity, key counts, and sampled reserve values.

The research instrumentation changes scheduled state only in the explicitly named variants. No full repository regression, native browser, actual lunar renderer, build, or deployment qualification is claimed by these commands.
