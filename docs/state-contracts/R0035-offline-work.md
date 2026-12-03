# R0035 offline closure candidate — qualification open

Refs #102. Base: `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3`.
Branch: `pro/r0035-closure-20261202`. This is the offline implementation
commissioned on 2026-12-01. It is a candidate for evaluation. The required whole-population local gate has
not yet qualified this handoff. It grants no amendment, visual approval, merge
permission or closure authority.

## Work and verification plan

| Obligation | Responsible source | Discriminating evidence | Remaining boundary |
|---|---|---|---|
| Secondary failure and bootstrap continuation | Presentation driver and preview host | Actual joined host fault; original and recovery errors; successor callback; tail restoration; bounded retry | Native engine observation |
| Producer-active join | Both hosts and presentation driver | Startup, first-visible handoff in both directions, full target identity, geometry renewal, pending decode, hidden/offscreen return, repeated publications | Native continuity and visual judgement |
| Mean definition | Pure factor in `native-scintillation.mjs` | Retained 0.005 counterexample and uniform-window bound; four new seeded defects | Fresh visibility, rhythm and performance evidence under the adopted mean criterion |
| Zero synthetic nodes | Registered campaign driver | All descendants of each retired group; insertion/removal negative controls | Fresh Chromium, Firefox and WebKit runs |
| Historical RED | Registered `r0035_baseline_red.cjs` | Exact historical blobs, positive-amplitude and cadence RED, vacuous negatives labelled | No invented historical native observation |
| Complete performance accounting | Optional `native-measurement.mjs` and source spans | Completed call identities, nesting, loss/clock checks, actual source-call controls | Matched native trials and attribution |
| Records | Reconciliation, historical owner sheet, handoff, viewing pack and inert final-record drafts | 115 stable row IDs and repository-form draft checks | Receiving work order, approved delivery and issued records |

Qualification of the integrated source requires the full registered Linux
population, two native builds with an unchanged second run, V1 and pin gates.
The independent V3 assessment is CLEAN on its immutable implementation packet.
Its exact scope and the separately assessed final record/head relation are stated below.
The full registered Linux invocation terminated with literal **FAIL**
(`FINAL_SOURCE_REGISTERED_LINUX_SUITE`). Its 93 command records include an
Errno28 fixture-creation failure, an unchanged aureole timeout and seven
commands not started after that timeout. A separate eight-command supplement
passed (`FINAL_SELECTED_SUPPLEMENT_IF_ANY`); it does not replace the full FAIL.
Final clean build, V1 and pin receipts are
`FINAL_CLEAN_BUILD_V1_PIN_RECEIPTS`. The publication manifest
binds the actual source, any subsequent evidence-only record delta and their
receipts. Until that required local gate qualifies, describe the package as an
unqualified handoff, not completed offline qualification. Hosted qualification
and the Windows native campaign remain separate steps. No browser or Windows
run is claimed by these offline controls.

## Facts, cause and correction

The unchanged parent allowed a canvas patch error to enter recovery, then let
the recovery's own `putImageData` error escape. Bootstrap scheduled its next
animation callback only after `present` returned. The immediate causes were
an unguarded secondary sink and a successor schedule outside `finally`.
The driver now preserves both causes, withdraws optional modulation, latches
the failure and contains the recovery error. Bootstrap always schedules its
successor while still alive. A failed tail repair remains dirty until a later
ordinary full repaint succeeds. A catch alone would leave those pixels stale.

Active joined controls exposed a related ownership problem. Preview and refined
layers previously had independent publication histories. The receiver could
show a base-only star on its first publication, and a covered preview could
retain old patches when later exposed. Release and adoption now exchange only
a recent native presentation sample and depth, fenced by the full accepted
target. Every receiver recomposes its own source pixels and masks. Outgoing
preview patches are restored while covered. Clear withdraws refined state.
No raster, identity, geometry, cloud or Moon data is transferred as a shortcut.

Geometry refresh now runs at the existing planning boundary even when normal
composition skips identical pixels. While a changed Moon mask awaits decode,
only the still-owned displayed plan can restore its patches. Paused preview
frames immediately enter the existing neutral/hidden path; they do not wait
for the foreground's 100 ms repaint period. These changes address shared
ownership, rather than adding exceptions for individual scenes.

The first 13 joined controls produced 10 failures and 3 passes on the parent,
then 13 passes on the repaired staged source. Fifteen seeded mutations were
killed by behavioral assertions. The integrated suite adds an actual optional
measurement-window control. The source-bound intermediate RED/GREEN packet is
retained as such; its hashes must not be presented as the final candidate's.

## Proposed mean correction: the retained cap is not relaxed

The old 20 Hz half-open window for `hyg:3035`, altitude 3 degrees, starting at
`2026-11-15T20:00:00Z`, has mean deviation `-0.007724296636406622`.
The historical floating-step loop used 1,201 samples and gave
`-0.0075845796281637234`. Both fail the earlier absolute 0.005 test. The later
`0.05 * saturationRms` test admits 0.01 at the selected settings and concealed
that failure. The candidate restores the earlier 0.005 assertion.

Let `q(t)` be the existing four-carrier, phase-wandering surrogate after the
symmetric clamp, so `|q(t)| <= 0.3`. The proposed output is

```text
factor(t) = 1 + (q(t) - q(t - 0.5 seconds)) / 2
```

For fixed altitude, integrating the difference over a window of length `T`
cancels the common interior. Only two half-second boundary pieces remain.
Consequently `abs(mean(factor - 1)) <= 0.3 * 0.5 / T`, or 0.0025 for 60 seconds.
Uniform 10, 20 and 60 Hz grids telescope in the same way. The code remains a
pure function of the native UTC and the same star ID. There is no rolling
mutable mean, fixture-specific normalization, private clock or 60-second loop.
The two bounded terms also preserve the hard 0.3 deviation limit.

This is **not** exact zero for each arbitrary finite window. Nor is the bound
a claim about irregular frame weights, held factors, changing altitude or
encoded pixel means. Those distinctions belong in owner decision 1. Exact
zero over every continuously shifted 60-second window would force a continuous
waveform to repeat after 60 seconds; that conflicts with demanding a nonzero
same-star delta at those exact endpoints. That periodic alternative was
rejected before implementation.

The filter retains the original underlying amplitude parameters 0.08/0.20,
airmass exponent and phase wander, but changes realized RMS and rhythm. Its
frequency response has zeros at 2, 4, … Hz. The coefficient called
`scintillationRms` is now explicitly the **underlying scale**, not the measured
RMS of the final clipped and filtered signal. The former ×4 viewing result
therefore does not approve this waveform. Native motion, perceptual approval
and performance must be repeated. The filter evaluates two times per factor.

`r0035-mean.test.mjs` retains the counterexample, the original 60 IDs and five
altitudes, independent epochs/IDs/grids, the boundary identity, altitude
variance, hard bound and nonzero 10/60-second controls. Removing the filter,
adding final DC, cancelling all motion and doubling the output are rejected.
The existing test's three deterministic factor pins change because the
waveform changed; the independent half-difference values are stated there.
The old bias mutation is applied **after** DC rejection, where a bias is a
defect, rather than demanding that the filter fail to reject input DC.

## Optional timing collector and matched control

The campaign sets `__salahNativeMeasurementEnabled` before navigation. With
that flag absent, the optional collector is disabled. Preview and refinement
share one per-page collector. Pure `read()` copies the observation; explicit
`start()` and `finish()` delimit a measurement window. Every synchronous
`compose` call, including an early return or throw, is counted. Foreground
capture, solar-mask preparation, solar encoding, refined publication and
preview publication have nested spans. The complete source-owned scintillation driver opportunity, including planning, gated returns and caught recovery, has its own span. No native clock value, render input,
return value or thrown product error is changed by the collector.

The independent start/end counts, contiguous IDs, phase counts, parent bounds,
open spans, capacity loss and clock validity must all agree. Missing, duplicate,
truncated or stale windows cannot produce a qualified summary. Nested time is
counted once in the **instrumented synchronous busy fraction**. It is not total
main-thread utilization. The existing `lastComposeMs` remains a separate
diagnostic; it can include delayed decode elapsed time and is not a complete
call census. Browser Long Tasks support and unresolved whole-task attribution
remain explicit. An actual attributable phase of at least 50 ms fails. An observed whole task without sufficient attribution stays INCOMPLETE. Active-scene evidence must include producer activity and its source-span census; zero counts cannot qualify active work.

The bundle contains a main-derived **measurement-only control commit**, using
the identical collector and wrappers, as an ancestor of the final candidate.
Its rendered calculations are the pinned main's. It is labelled instrumented
control rather than untouched main. Untouched main remains the visual
comparison. The campaign binds all three identities and serves their exact
Git blobs. A candidate-only tap or a wrapper around an exported function would
not capture the closure-local calls and is not used as all-call evidence.

## Historical replay and R0028

The replay targets `5b84647686c28a3ce557fba2c2e6a801d0c0cb73` by exact blob
identities and retained source, not a reconstructed narrative. Its gain is
constant one and its worker cadence is four seconds. Positive modulation and
presentation-rate evaluation are RED. Constant-one determinism, mean, bounds
and negative scalar gates pass vacuously; missing full-layer/native recipes are
NOT RUN. Import failure is never relabelled a behavioral failure.

R0035 supplies D1(i), CP9 worker/synthetic retirement, the real producer's
replacement controls, and the vacuity/disposition record for R17-STAR-04/05 and
the r001d appearance probe. R0028 retains authority over its instruments and
expected-failure ledger. This branch changes neither that ledger nor its
acceptance status. See [the proposed handoff](R0035-r0028-handoff-proposed.md).

## Remaining work

Use the [single Windows campaign](R0035-browser-campaign.md) and
[viewing pack](R0035-viewing-pack.md) under the [recorded owner criteria](R0035-source-anchors.md#receiving-candidate-criteria-and-source-bindings).
The [proposal sheet](R0035-owner-decisions-proposed.md) preserves the earlier alternatives. Baseline product
failures remain visible in the comparison record; they are not candidate
failures, and missing baseline captures still block comparison evidence.
Candidate failure, missing observation and unapproved proposal never become
PASS merely because a command finished. Final certificate, closure-index and
registry drafts are inert [proposals](R0035-final-records-proposed.md).

The owner adopted point-star core and halo wording for AGENTS gate I. The R0036 order and historical PR 171
approval use a receipt-first route with bounded exceptions where the receipts are unavailable. Fresh exact-candidate
visual approval remains required. Fresh hosted qualification, approved merge, Pages build,
served-byte readback, final records and authorized issue action remain after
offline preparation.

## Independent assessment corrections

The first immutable offline packet was **BLOCKED**, with three reproduced defects
in the evidence machinery. The retained assessment records that verdict; it is not
superseded by relabelling it PASS.

- The controller previously reduced a cell to its latest attempt. A passing retry
  could hide a prior candidate failure, and interruption between a finish receipt
  and its journal could demote an observed failure. An all-attempt reducer now
  keeps known required failures independently of acquisition completion and index
  integrity. A later complete capture does not clear them. Unselected failed cells
  remain visible and blocking in the campaign record.
- The original tap omitted the actual scintillation driver, and the campaign omitted
  preview and unmatched whole-task attribution. Both candidate and the matched
  main control now time the full driver opportunity. Actual-source controls require
  six observed publication calls and standalone frame work. Removing the real span
  fails the census. Every observed task of at least 50 ms is attributed or left open;
  unsupported whole-task visibility requires the native trace procedure in the runbook.
- The original night judge accepted changing producer telemetry over static captured
  star pixels. The first correction required captured 11×11 patch differences but
  wrongly held integer coordinates fixed. The second assessment reproduced that
  valid-input refusal on an actual projected catalogue star. The observing mechanism
  now joins each aperture to its own accepted publication and catalogue projection,
  validates unmodulated bytes, and reconstructs quantization-bounded gain intervals
  from actual RGB bytes and optical inputs. Disjoint intervals at both 10 s and 60 s
  establish gain change despite subpixel drift. A constant gain remains feasible
  across the drifting PSF and cannot qualify. Producer gain is not used to fit it.

These are systemic evidence-completeness corrections. They change the verdict
model and its required observations, rather than weakening an acceptance row.
The second immutable assessment remains BLOCKED on its original source. The
redesigned observation accepts its actual HYG1065 fixture and rejects moving
constant gains 0.82, 1 and 1.19, static actual pixels and background-only changes.
A saturated core remains admissible through observed halo pixels. The source-bound
[replay packet](evidence/R0035/closure-offline/campaign-drift-red-green.json) retains
both the old rejection and the repaired result. The independently attributed
V3 assessment is **CLEAN** on the 43-file packet with SHA-256
`7a1431d79d1056c427a4dd7a5847fa314ed6202f8a910730295ef4b0f954d11a`.
Its source hashes matched at the beginning and end. It independently replayed
the actual moving star, fixed-gain/static-pixel negatives, failure-history
controls and current timing/attribution controls. It reviewed the fixture-owner
corrections by direct diff and independent subreview, verified their retained
evidence and input hashes, and ran no new fixture tests. Neither original
BLOCKED report is relabelled. The retained external receipts are
`THIRD_INDEPENDENT_ASSESSMENT_MARKDOWN`, `THIRD_INDEPENDENT_ASSESSMENT_JSON`
and `THIRD_INDEPENDENT_PACKET`. The independently attributed nine-record assessment is CLEAN in
`FINAL_RECORD_DELTA_ASSESSMENT`. Its approved final derived statuses and actual
containing head/tree are verified separately in the external final record readback
and `FINAL_COMMIT_INPUT_RELATION`; V3 retains its original source scope. No native Windows, hosted or visual result is inferred.

The [complete acceptance matrix](R0035-acceptance-matrix.md) preserves all 115
matrix rows (112 issue-body obligations plus three repository closure duties).
Its final counts must be derived from the observed per-row evidence,
with `115 total / 20 MET / 14 MET ON AN UNMERGED BRANCH / 32 PARTLY MET / 21 NOT MET / 28 NOT APPLICABLE; audit-row-status.json SHA-256 371d6652e01a4db3941fd171103fec6e9e91fbee9a43e6d8a2fa060b051f9dff` identifying the original offline snapshot. Its [historical source anchors](R0035-source-anchors.md#historical-offline-source-anchors)
identify observed source bytes from that time. The [receiving source bindings](R0035-source-anchors.md#receiving-candidate-criteria-and-source-bindings) cover the adopted prose and affected source anchors.

## Registered-population integration findings

The completed first integrated run had literal verdict **FAIL**, with unchanged
source and no setup-census errors. Its real-sky MJS population passed 380/380 and
Moon population 248/248. It also found a missing driver in the extracted R000B
withdrawal fixture and a missing direct timing-module dependency in the R0036
mutation copy. Those fixtures now use the actual driver and the complete import
dependencies. The mutation runner requires a healthy unmutated suite before
counting any kill, including a focused `--only` run. The corrected controls pass
9/9 withdrawal cases and four healthy suites with 24/24 killed mutants. A seeded
missing dependency yields INCOMPLETE and zero kills. See the
[fixture record](evidence/R0035/closure-offline/fixture-qualification.json).

The local Node 24 process started with an EnvHttpProxyAgent already initialized.
The loopback-fetch control failed with UND_ERR_SOCKET despite no guard refusal;
ordinary HTTP loopback succeeded. Starting the hermetic check with
`NODE_USE_ENV_PROXY=0` yielded all four isolation controls passing, including
non-loopback HTTP, fetch, socket and DNS refusal. The repository guard is unchanged.
These environment and fixture corrections are established by focused controls;
they do not themselves qualify the complete registered population.

The earlier integrated run's R0022 aureole diagnostic exceeded its unchanged
180-second bound, leaving the final seven commands unrun. The unrestricted-CPU replay of the
original selected command also timed out. The original test remains SHA-256
`19af5fd62af89b53721c4f7f68d09bb8abf458a221b4f8e91aa30c9e03253344`;
the diagnostic remains
`339bcefc63408eae48ba3b26a6f60392c26bac777913712fdd42c7b6f81b7be5`.
Measured scratch diagnosis found progressing serial CPU work: approximately
47 actual full-raster derivations, including 33 fresh CLI processes. It did
not establish a network wait, a stuck command or an R0035 product regression.

Two- and three-slot asynchronous test experiments also returned INCOMPLETE at
the same bound. Neither experiment is integrated. The original case population,
registered command, bound, diagnostic, core and failure ledger remain unchanged.
The scratch experiments are failed-to-qualify research, not a delivered repair
or a substitute gate. The external `AUREOLE_TIMEOUT_DIAGNOSIS_REPORT` retains
their identities, literal results and measurement limitations.

A separate owned-process probe established that killing the direct Node test
parent alone did not prove descendant termination: its worker continued for
650 ms until the owned process group was terminated. This finding does not
establish that stale workers caused the earlier timeouts. The terminal full-run
outer launcher receipt confirms that its owned process group was absent after
cleanup, without changing repository code
(`FINAL_SOURCE_REGISTERED_LINUX_LAUNCHER_RECEIPT`). This containment result
is separate from the suite's qualification result.

The final registered Linux invocation has literal **FAIL**, `sourceUnchanged:
true`, `setupErrors: []`, 93 planned commands and 93 command records
(`FINAL_SOURCE_REGISTERED_LINUX_SUITE`). Of those records, 79 are PASS and five
are PASS_WITH_DECLARED_FAILURES: 84 qualified commands. Generator atomicity is
FAIL because its child fixture copy/write exhausted the shared workspace with
Errno28 (No space left on device); the empty runner setup-error census does not
erase that later child failure. The unchanged R0022 aureole diagnostic is
INCOMPLETE at 180.0105 seconds against its 180-second bound. The final seven
command records are INCOMPLETE because their execution state is not-started.
These failures and non-executions remain literal in the full result and logs.

A separate registered selected invocation on independent output storage has
literal **PASS**, `sourceUnchanged: true`, `setupErrors: []` and eight completed
commands (`FINAL_SELECTED_SUPPLEMENT_IF_ANY`). It passed generator atomicity
12/12, R0034 aureole lattice 7/7, scintillation 72/72, measurement 11/11,
joined-host 14/14 and mean 10/10, plus the baseline RED instrument's one declared
case and the campaign controller's one declared case. Passing the RED instrument
confirms its retained counterexample; it does not make pinned-main product
behavior satisfy the rejected mean assertion. The supplement's environment and
launcher records preserve its separate storage, selection and process cleanup.
It supplies only these bounded observations and does not relabel the full FAIL,
complete the unchanged aureole command or supply the full-population gate.

The remaining prerequisite is adequate disk and CPU execution capacity for the
entire unchanged registered Linux population, followed separately by hosted
qualification after publication. No criterion, registered command, timeout or
failure ledger was weakened. This remains an unqualified handoff; the capacity
boundary is not an accepted residual or completed offline qualification.
