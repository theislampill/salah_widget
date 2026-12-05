# Independent review of the R0041 cache follow-up

## Review identity and recovery status

This review was completed independently of the cache model author before the shared scratch workspace disappeared during final review. Its substantive findings and subject digests survived in the conversation and are restored here. A final read-only review has now rebound the findings to the reconstructed current sources and regenerated results; `cache-review-subject.json` records both generations explicitly.

The originally reviewed final model SHA-256 was `0a626dad293c5e916a4bd2582dab88839f40461c7f15d95da3fb432ae4996de0`. Its annual-results SHA-256 was `d4846fdf26d5e1a10bbb261df79c95eea2e7ad30788a8441083eabbea3e76cb8`. The final model matched all 65 retained exact-VM traces. The review did not perform a new broad annual run and did not modify the cache implementation.

The current model SHA-256 is `dbd22f5c7467bc65a8b058df45e7d80f3379857dff7469c3da9752bd4d9db9d2`; current annual results are `4ef04ac62e2410cf182fc14e2958f804c46312142125ce77f2ad7fbf406df17c`. Current recovery verification matches **89 aggregate assertions** and includes a receipt for **65 fresh exact-host VM cases**. Those are different counts: there are not 89 VM cases. The same separate 13-invalidation fixture exercises I70. Reconstructed source formatting and digest fields differ; old annual-JSON byte identity is not claimed.

The final review reread pending direction/regime equality (`cache/model.mjs:101`), dispatch-opportunity search and exact polling of blocked prospective dispatch (`cache/model.mjs:119,168`), actual adoption before rendezvous disarming (`cache/model.mjs:153`), durable quiet-window rejoin and year censoring (`cache/history-analysis.mjs:22`), and policy-specific `W_S` versus `T` origin. All four concrete corrections listed below survive reconstruction. The regenerated measurements preserve the original conclusions and limits. No new broad execution or expanded qualification was performed by this reviewer.

## Finding

A finite **598.5-second maximum post-taper history** was supported for the newly added shadow-main rendezvous in the specified 2026 fixture. It was not a finite bound for the original hybrid, not a product-wide latency bound, and not a bound on actual card pixel differences. The original mixed current-band hybrid still had two tails right-censored at year end.

The finite result must therefore retain its policy and evidence qualifiers. The rendezvous alters cache dispatch behavior, suppresses ordinary dispatch while armed, and seeks an adoption at a matching baseline request opportunity. It does not follow from a taper function alone.

## Concrete issues resolved before the final annual run

1. **State equality omitted pending classification.** Pending direction and regime were added to equivalence, alongside accepted/pending geometry, tier, due time and rendezvous state. A merely equal currently displayed target is insufficient for durable future equivalence.
2. **Event search mixed opportunity with prospective feasibility.** Prospective feasibility can become true and false within an interval, so using it inside a monotonic binary search could miss an intermediate admissible window. The corrected model locates the first geometry/refresh/deadline opportunity without that predicate, then checks feasibility in the actual step. If blocked, it performs exact 250-millisecond polling until a dispatch is feasible or the next modeled event changes the state.
3. **History origin was implicitly always taper exit.** The final schema distinguishes history after policy forcing exits: `T` for taper policies and `W_S` for the full-lead candidate. It keeps separate taper-exit diagnostic fields. Those are different questions and can produce very different durations.
4. **Candidate-derived forcing was mislabeled as independent oracle scope.** Cache forcing is `W_S`, where main effective direction differs from the selected Schlyter candidate. The independent oracle's `W_DE441` is separate. Relabeling and a separate oracle-domain post-analysis removed this substitution.

## Qualified history definition

The equality state includes accepted and pending targets/tier, pending due time, accepted and pending direction/regime, rendezvous activity, and the operative dispatch deadline. The operative deadline is the maximum of current time, pending completion time and the next admissible dispatch instant; a raw I70 timestamp that is already dominated by an identical pending completion cannot by itself alter future behavior in the fixture.

A rejoin must occur **outside forcing** and persist through the rest of that quiet interval, until the next forcing entry or year end. Fleeting equality inside a later taper interval is not a durable rejoin. For each forcing exit, the history analysis seeks the first such durable equality. If none appears before year end, the tail is right-censored: its observed length is a lower bound, and the largest finite observed result cannot be called a qualified annual maximum.

The original mixed current-band hybrid had 20 of 25 local tails crossing the next taper entry. Twenty-three eventually had durable equality somewhere in the observed year, but two did not. Its largest finite observed tail was 15,362,932 seconds, about 177 days 19 hours. The two December tails had lower bounds of 1,934,985.5 and 656,054 seconds. These are not evidence of a finite original-policy H bound.

The record-band and qualified-dispatch variants had finite observed whole-year rejoin times for all 25 exits, but their maximum was 8,967,090 seconds, about 103 days 18 hours, crossing seven later taper intervals. The mixed full-lead policy's maximum history after its own `W_S` exit was 2,538,315.5 seconds. Its separate taper-exit diagnostic was 6,143,158.5 seconds. Neither number qualifies an independent-oracle W-only exception.

For the added shadow-main rendezvous, all 25 taper exits rejoined before the next taper interval. The maximum was 598.5 seconds; the annual union of these post-taper tails was 2.455069444 hours. The worst case was January 19, with taper exit at 08:04:48.500 UTC, matching baseline launch at 08:13:37 and adoption at 08:14:47.

## Event-driven equivalence and currentness

The annual model represents a regular 250-millisecond polling fixture, with event jumps across periods in which modeled predicates cannot change. Native snapshots are held from minute :37, direction is the shipped whole-minute memo classification, scene forecasts use 90 seconds, worker completion is exactly 70 seconds, and I70 uses a monotonic performance clock. The year begins cold on January 1; the initial held native sample is from December 31 at 23:59:37. Diameter and maximum diameter are 104, DPR is 1 and the Moon is up. There is no seek, hidden-tab pause, cadence drift, profile change, DPR change, or arbitrary worker jitter in the annual fixture.

The review found the fixed-fixture record-currentness guards and one-logical-pending behavior preserved. I70 survives invalidation/clear; the separate stress fixture invalidated 13 times at ten-second intervals and launched at 0, 70 and 140 seconds without adopting an invalidated result. This is useful rate-limit evidence. I70 alone is not a liveness proof, and repeated invalidation can prevent adoption.

The final source matched 27 retained original-policy VM windows, 36 boundary windows, and two rendezvous windows. Those 65 traces validate representative event paths against the actual host logic. They do not prove every event-jump premise for every future ephemeris or every browser timing regime. The corrected prospective-feasibility handling closes the concrete missed-window defect identified in review.

## Shadow-main rendezvous is an additional policy

The research implementation has a complete precomputed baseline request stream. An online implementation must reproduce relevant baseline opportunities without access to that future stream. It must retain currentness, one pending job, I70 and forecast availability while doing so. The annual evidence is not an implementation of that online mechanism.

The hypothetical literal shadow also uses the legacy neighboring-minute direction classifier. It leaves the published candidate direction under Schlyter, but there are then two temporal classification algorithms in the system. This conflicts with a strict requirement for one direction function and no neighboring-time probe anywhere in the production mechanism. The owner must either authorize that narrow counterfactual mechanism or require another rendezvous design. H cannot hide this architectural difference.

Rendezvous added two annual submissions and 1,710 seconds of initial-tier residence compared with the qualified-dispatch variant. There were 15 initial-tier replacements, with at most one per measured H and up to 310 seconds initial residence in a tail. Two taper-plus-history intervals exceeded baseline job counts; the largest was 215 submissions versus 172, a difference of 43. Annual net work counts and a quiet-month control do not qualify every filed per-interval job-count promise.

## Independent oracle scope

Let `W_DE441` be the intervals where baseline effective direction is wrong against the independent root schedule, `R` the intervals where Schlyter is wrong against that schedule, and `W_S` where the candidate differs from baseline. Away from root-uncertainty intervals, `W_S = W_DE441 xor R`.

The final quarter-second cache post-analysis measured approximately 45.653958333 hours of `W_S`, 45.810763889 hours of midpoint-oracle `W_DE441`, and 0.741805556 hours of midpoint-oracle `R`. When root-bracket uncertainty samples were excluded, Schlyter was definitely wrong while main was correct for 0.292291667 hours, or 17 minutes 32.25 seconds. The integration agent's later continuous interval calculation refined that overlap to 0.292462100 hours; the small difference follows from sampling and bracket conventions.

Thus an independent-oracle W-only exception is already insufficient for the full-lead Schlyter switch before cache history is considered. A bound measured after `W_S` exits cannot repair that scope mismatch. The taper domain `T` was predeclared from the candidate rate and contains the observed oracle disagreement intervals, but accepting `T` is a separate policy choice. It is not permission to choose a mask after seeing the pixel difference.

## Pixels and history are separate measurements

The annual model records behavioral state and target identity, using fake result buffers. It does not execute an annual renderer/compositor census. Target-difference hours are not pixel-difference hours; equal targets under controlled conditions can support a limited equivalence argument, but unequal targets can still yield equal quantized pixels at a particular instant.

The mixed current-band annual target-difference duration was 7,098.519236 hours. Added rendezvous reduced this to 511.783333 hours, close to taper support, while coherent phase policies differed all 8,760 hours. None of these numbers is a measured annual card-pixel duration or a global channel maximum. A coherent policy changes the underlying fraction outside every turn interval, so its ordinary phase differences cannot be categorized as post-turn history.

## Remaining decision and qualification gaps

- The original hybrid has no qualified finite annual H in this observation; the finite rendezvous result belongs to changed policy.
- The 598.5-second observation supports a proposed 600-second cap only for the specified fixture until an online mechanism and expanded timing/state qualification are supplied.
- A literal legacy shadow needs a decision under the strict one-direction-function/no-probe requirement.
- Per-interval work promises remain unqualified where the model submits more jobs than baseline.
- Annual actual full-card pixel durations, global output-channel maxima, and real refined-buffer history remain unverified.
- A coherent fraction/rate scope needs explicit year-round phase-pixel and possibly light-consumer allowance; `W/T/H` alone cannot describe it.

These are boundaries on the claim, not acceptance, approval or production readiness decisions.
