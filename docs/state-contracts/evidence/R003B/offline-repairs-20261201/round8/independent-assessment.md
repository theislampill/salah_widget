# R003B independent offline assessment — original snapshot phase complete

This is an independent read-only assessment dated 2026-12-01. It is not a merge recommendation, a native observation, an owner acceptance, or an issued closure record. The initial immutable-snapshot phase is complete. Later author repairs are not qualified by this report; original findings remain available for their separate exact-identity assessment in the same independent review thread.

## Reviewed identities

| Subject | Commit | Tree | Parent | Disposition so far |
|---|---|---|---|---|
| Original S1 candidate | `6d24b8067472cdde0beccb527b0530e1b93bbca8` | `526b9f12436685a0156c9cd4f9f7979638dec832` | `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3` | OFFLINE ASSESSMENT: BLOCKED by the findings below |
| Historical public donor | `3851194a5bc7c2e358ae4c14be100b4d0f927d59` | `903d0cf748f2fc021f338ee2b696b10321cc0fe7` | `f14dc5ea8a5e83e06c5ccbfe3672aaef3272f026` | Narrow generator donor inspected; historical qualification insufficient for current rows |
| Original S2 candidate | `2cc9368b11dc2ad391b323a7e0c421790a0be64f` | `31dfdd2695cc21cb68f9b413ac0f6e5be2c6067c` | `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3` | OFFLINE ASSESSMENT: BLOCKED by shared and S2-specific findings |

The original S1 worktree was clean at initial inspection. Subsequent original-source review uses the immutable commit. Small original helper snapshots in `independent-original/` preserve the behavioral reproducers after authors revise their worktrees.

Controlling inputs read: repository `AGENTS.md`; issue 125 BODY ONLY (`audit-inputs/issue125.md`, SHA-256 `72146469cbb2187cb82ca7dd7b14f637cc143c3263cec0140ce570a097260178`); owner round-8 SHARED BLOCK and ADDENDUM 7 ONLY; all original S1 R003B contracts, plan, reconciliation, decisions, viewing/runbook, pin receipt and closure drafts; main ISM-SKY-035/036/037, R0034-A1 and closure-index form. No issue comment was read. The owner’s audit-andon discipline was read and used as a bounded diagnosis/repair recommendation discipline, without lifecycle or mutation authority.

## Critical findings

None established in this phase.

## Important findings — blocking original offline qualification

### IA-01 — Compact-source absence is not a Moon opacity proof

**Original locations:** `tools/qa/r003b_s1_capture.cjs:90–94`; `tools/qa/r003b_s1_analysis.cjs:31,36–44`; `tools/qa/r003b_s1_compare.cjs:55–56`.

The acquisition hard-codes an eight-code threshold. The persistent test delegates to strict local maxima: a peak is discarded when an adjacent pixel has equal or greater brightness. A persistent 2×2 bright plateau in a 60-frame disc sequence therefore produces no suspects. A seven-code source also produces no suspects. The comparison can report S1-07 PASS when the sequence is complete, the lone bright-pixel discriminator is detected, and no suspects remain. Disclosing the compact-source model does not establish the filed absence of stars through the disc.

**Reproducer:** `node independent-moon-detector-probe.cjs`. On 20-code background, one persistent 100-code pixel gives one suspect; a 2×2 100-code plateau gives zero; one persistent 27-code pixel gives zero. This uses immutable original source and synthetic pixels only; it is not a native Moon observation.

**Consequence:** wrong no-star-through PASS for plausible subpixel-resampled source shapes and lower-amplitude leaks. Both S1 and the combined campaign import this assay.

**Needed fix:** use actual stellar contribution and opacity controls, with calibrated spatial/subpixel coverage and pixel custody; preserve INCONCLUSIVE whenever the requested absence is not established. Lowering the arbitrary threshold alone is insufficient. Root accepted this finding and routed a redesign.

### IA-02 — Artifact-verification failure erases an already returned required FAIL

**Original location:** `tools/qa/r003b_campaign_common.cjs:344–347` (with aggregation at 80–90 and resume at 421).

After normalizing a collector’s rows, `verifyArtifacts` can throw. The catch replaces all rows with NOT RUN, including an already observed FAIL in another row. The monotonic aggregation can preserve only FAIL rows which survive this replacement. A later successful retry can therefore remove the effect of an earlier required failure.

**Reproducer:** `node independent-worker-failure-probe.cjs`. A browser-free worker returns `R-FAIL=FAIL` and a separate `R-MISSING=PASS` referencing missing.png. The actual worker envelope records both as NOT RUN, with reason `missing evidence capture: missing.png`. The result is retained in `independent-worker-failure-result/worker-result.json`.

**Consequence:** a missing capture or interruption masks an established required failure. This contradicts the explicit owner qualification rule.

**Needed fix:** durable, monotonic failure checkpoints; preserve observed FAIL across evidence verification, cleanup errors, timeout, crash, interruption and resume; mark the remaining uncompleted observations NOT RUN. Root accepted this finding and routed the controller repair.

### IA-03 — Horizon field uses the wrong owner relationship and cannot resolve the filed displacement

**Original locations:** `tools/qa/r003b_s1_capture.cjs:88`; `tools/qa/r003b_s1_analysis.cjs:29,69–81`; `tools/qa/r003b_s1_compare.cjs:15–49`.

The collector fits the `.arc .horizon` row from the host screenshot, which is a DOM/SVG overlay, and the comparator treats its baseline coordinate as a canvas-backed feature transformed by the S1 rectangle change. Separately, the actual horizon fitter returns integer y. Its real four-phase positional calibration gives up to 0.5 px error per measurement; propagated baseline/candidate error permits about 1.002 px residual. This does not demonstrate the proposed subpixel field.

**Reproducer:** `node independent-horizon-field-probe.cjs`. A stationary dashed horizon at y=160, actual S1 rectangles `(1,1,323,528)` to `(0,0,325,530)`, and calibrations generated by the actual fitter produce expected dy `-0.3977272727`, observed dy `0`, fit envelope `1.0018939394`, PASS.

**Consequence:** zero movement can be accepted as the filed approximately -0.4 px field; the advertised “wrong field below one pixel is rejected” claim is not true for the actual horizon estimator.

**Needed fix:** distinguish invariant DOM reference from canvas-backed features; measure the correct relationship with sufficient subpixel sensitivity and retained calibrations/discriminators. If unresolved, the field claim remains INCONCLUSIVE; it cannot be promoted by a large fit-error envelope. Root routed this to the S1 author.

### IA-04 — Headed Firefox row can pass while its required prerequisite rows fail

**Original location:** `tools/qa/r003b_s1_campaign.cjs:78–85`.

S1-12 uses geometry, frozen pixels, the 2 px mutant flag and glass delta. It does not depend on the actual S1-06 comparison verdict or the S1-03 overflow discriminator. The filed S1-12 expectation explicitly requires S1-02/03/06 to hold.

**Reproducer:** `node independent-s1-row-dependency-probe.cjs` executes the original row-selection code. With valid geometry/frozen pixels, a detected 2 px mutant and a measurable glass effect, but an unobserved overflow discriminator and an unattributed interior change, S1-03 and S1-06 are FAIL while S1-12 is PASS.

**Consequence:** false required-row PASS, even though the overall campaign remains FAIL.

**Needed fix:** derive S1-12 from its actual required row dispositions; preserve FAIL ahead of glass INCONCLUSIVE. Root routed the correction.

### IA-05 — Gate C ignores disappearance of an individual optic

**Original location:** `tools/qa/r003b_s2_registration.cjs:123–129` (present in S1 for the combined campaign).

The Gate C assessor compares direct opacity and centers only for candidate optics that remain displayed. It does not compare displayed state, display/visibility or effective opacity to baseline/control. Losing the halo can pass if another optic remains visible and the centre-screen mutant moves that remaining optic.

**Reproducer:** `node independent-gate-c-visibility-probe.cjs`. Baseline/control have four aligned displayed optics; candidate hides the halo with `display:none` but retains its direct opacity and the other three; the mutant offsets the remaining optics by 20 px. Result: PASS, visible=3, “equal physical gates”.

**Consequence:** S2-08/combined can report PASS for a missing required optic.

**Needed fix:** per-optic visibility/display/effective-opacity and direct-opacity agreement under measured controls, plus the required scene stimulus. Root accepted this as in scope and is repairing both branch helpers.

### IA-06 — Stable but mismatched capture clocks are admitted

**Original location:** `tools/qa/r003b_s1_compare.cjs:7` and capture metadata construction at `tools/qa/r003b_s1_capture.cjs:59–60`.

Triplet admission checks clock stability within each capture, but never requires baseline, control and candidate to share the same scene clock. It also lacks an effective fixture/configuration binding in the capture records used by the comparison. Same labels are insufficient for stale or reused captures.

**Reproducer:** `node independent-capture-clock-probe.cjs`: three stable captures at distinct UTC instants 60 seconds apart, with matching cell/scene labels and otherwise complete artifacts, yield `{valid:true}`.

**Consequence:** a stale/mismatched baseline control may define an irrelevant noise envelope or compare a different scene.

**Needed fix:** bind and validate the effective fixture/configuration, target clock and runtime clock relationship across every compared role, including reversal/mutant inputs and reused captures. Root explicitly confirmed reusable/direct comparison is supported and this finding is in scope.

### IA-07 — Natural body comparison mistakes observer scheduling for changed body motion

**Original locations:** S2 `tools/qa/r003b_s2_native.cjs:52–76`; `tools/qa/r003b_s2_campaign.cjs:61–76`; `tools/qa/r003b_s2_registration.cjs:102–107`.

The natural sampler starts while the iframe is paused, before the host scroll triggers the independent IntersectionObserver return. The body comparator aligns its traces by sampler-start elapsed time, not by the actual target-adoption event. Normal scheduling differences between the two runs therefore appear as a changed body trajectory.

**Reproducer:** `node independent-natural-body-alignment-probe.cjs`. Identical 20 px, 2.4 s ease body motion with target adoption one 60 Hz frame later in the candidate produces FAIL with a 0.31772708796 px difference. Aligning the actual target adoption gives PASS with a 1.42e-14 px difference. These are synthetic traces through the exact original comparator, not native observations.

**Consequence:** false S2-05 FAIL in the supported natural return campaign under ordinary host scheduling variation.

**Needed fix:** record and align the actual stimulus/target-adoption event, without fitting away response lag or changing the 0.25 px limit. Keep explicit controls that reject altered body timing after correct event alignment.

### IA-08 — Missing Chromium style measurements can pass performance

**Original locations:** S2 `tools/qa/r003b_s2_campaign.cjs:114–121`.

An empty style-event set makes `styleP95Ms` null. If the candidate is missing samples while the baseline has 2 ms samples, JavaScript coerces `null - 2` to -2 and the comparison passes. If the baseline style p95 is null, style checking is skipped entirely. Neither path withholds the required Chromium style-trace claim.

**Reproducer:** `node independent-s2-performance-admission-probe.cjs` executes the exact original `performanceCell` with cheap acquisition stubs. Baseline/control p95=2 ms, candidate style p95=null and no events, otherwise healthy three trials → S2-12 PASS. A real 20 ms candidate style regression correctly FAILs, isolating the missing-data admission defect.

**Consequence:** missing required trace evidence becomes a performance PASS. This is a tool-admission defect, not proof of a native performance regression.

**Needed fix:** require finite, nonempty completed Chromium style samples in each role/trial, with explicit incomplete classification; retain any observed frame, style or long-task FAIL. Firefox/WebKit's filed rAF-only style scope remains distinct.

### IA-09 — Fresh worker acceptance can be confused with fresh canvas publication

**Original locations:** S2 `tools/qa/r003b_s2_native.cjs:141–150`; `tools/qa/r003b_s2_aureole.mjs:23–29,31–38`. Relevant unchanged product order: `real-sky/native-host.mjs:266` versus `170–173`.

The fresh-job assay waits for a new accepted `realSkyFrame` and increased render count. The native owner updates both at acceptance, before its asynchronous composition publishes the pixels. The snapshot then reads the actual old canvas while labelling it with the new accepted raster, and `qualifyAssay` does not inspect its presentation-match field. Even a timestamp check alone cannot distinguish these states for the same frozen scene UTC.

**Reproducer:** `node independent-aureole-publication-probe.cjs` executes the exact collector and qualification function under the native owner's acceptance-before-publication ordering. The after record has `acceptedFrame=new-frame`, `pixelsFrom=old-frame`, `presentationMatchesAccepted=false`, and an increased accepted-render count; the result is PASS.

**Consequence:** the fresh accepted-job control may report an old canvas measurement or route an obsolete offset as a current R0034 result.

**Needed fix:** bind the after read to an actual publication of the distinct accepted frame, preserving the recompose-only control. Test delayed publication, unchanged frozen timestamps, and failure/timeout without promoting unpainted bytes.

### IA-10 — The paired frozen natural-stimulus control is incomplete

**Original location:** S2 `tools/qa/r003b_s2_campaign.cjs:61–76`, against filed S2-02.

`naturalCell` acquires the frozen `simTime` control only on baseline and tests only whether the final target jump is zero. It never acquires the filed candidate frozen control or checks the control's per-frame snap/target residual. The body explicitly calls for both trees. The proposed raw/static measurement clarification can distinguish unavoidable baseline percentage displacement from timing lead, but cannot supply a missing candidate capture or prove the absence of an intermediate lead.

**Reproduction:** static execution-path inspection: the sole frozen acquisition is `traceSubject(...,'baseline',..., n.sampleNatural(...,{frozen:true}))`; the control predicate is the final `nonzeroJump` flag. There is no candidate frozen acquisition and no snap-assessor call on the returned frozen trace. No separate behavioral probe was run for this omission.

**Consequence:** S2-02 can claim its negative control without the required candidate observation or per-frame timing discriminator.

**Needed fix:** acquire and assess both frozen controls, recording the exact raw baseline displacement separately from snap timing and keeping the candidate absolute bound. Retain this measurement ambiguity on the proposed decision sheet rather than silently redefining zero error. Root was notified alongside IA-07.

## Minor findings

No additional minor defect established. The missing native, owner and qualification observations below are mandatory pending gates, not downgraded code defects.

## Bounded historical donor verdict

`3851194a` itself was inspected, not merely its author’s claims. The diff against its historical base `516d8cc8a79ff2b4e3f24fd77f00d962d28278c9` contains the narrow two-canvas generator change, generated CSS/offline/inventory and measurement/docs additions. No scientific, Moon source, V1 or unrelated product change appears in that diff. The generator change is a suitable narrow donor for current-main rebasing; it supplies no current native acceptance.

Historical instrument limits independently confirmed:

- `tools/qa/r003b_s1_compare.py:66–68` silently omits missing candidate cells and permits missing controls; synchronized status is reported rather than admitted fail-closed.
- `tools/qa/r003b_s1_capture.cjs:80` identifies the subject by root basename, not immutable commit/tree; lines 88 and 120–123 use Playwright clock mocking while reporting rAF timing.
- The 325×530 card screenshot at lines 93–104 does not observe the exterior shadow.
- `tools/qa/r003b_s1_dpr_cloud.py:35–43` uses broad corner squares, not the filed 1.5 px inner ring; DPR controls and unexplained interior differences remain acknowledged limits in the historical contract.
- The historical contract’s broad MET table does not cover the present numbered matrix, and its first-paint displacement was expressly unmeasured.

No historical screenshot was promoted to a new capture; no historical suite PASS was promoted to the current candidate. No browser or historical native campaign was run in this assessment.

## Product, contract and source conclusions

S1's authored product change is confined to the two canvas layout rules in `tools/build_native.py`: the -1 px inset and +2 px dimensions, with their explanatory comment. The authored native HTML and generated `index.html` remain identical to the main parent. The generated CSS/offline/inventory changes are consistent with that intended product scope; this read-only review did not run a build.

S2 takes option B with a recorded blend/stack justification. Its authored HTML changes the two typed initial values to the unchanged body fallback, shares the two rounded body pixel strings with the optic anchors, and gives those anchors the body's existing 2.4 s ease including prepared reduced-motion option (i). Body transitions, markup/light-group structure, weather and optical gate ownership, scientific modules and product scheduling calls remain unchanged. The source VM sweep and semantic pin tests retain the original non-anchor-write assertions and add anchor/body equality; the percentage-format assertion is replaced by the correct ownership relationship, not deleted. The complete-source rollback restores the entire parent's authored HTML, including CSS and both anchor writes, and refuses a mismatched candidate hash or an existing destination.

Independently recomputed immutable identities:

| Artifact | Main and S1 | S2 |
|---|---|---|
| Authored native source SHA-256 | `a9545ee8b9a1d1c71422642c0cef9893047f8c9c7ba6c55fbae71d857278afce` | `615587cb72d30d5513e4641a9377faeed349335751102009f6bfff84a582779d` |
| Generated index SHA-256 | `9b9036e443fcaee8bc0f7f2ffd5e78edd433d87136e60672cf13511cdad55b61` | `ca495c330c6573dc1776e6cbe4bc2bce4eac2d2613a0fbc3aac082ea75d54cec` |
| Admitted delegated native body SHA-256 | `12e22c2057eb163e514ec2a1b391bcec205437bb3c64eccf4f4c002efd56243f` | `e3892290dcce4301eddd850984f9d90a0eba0a0e774db18e69e1784ccc53e59d` |

The protected Moon material section is byte-identical in all three: 15,044 UTF-8 bytes, SHA-256 `ff065aad9ebce2d31c34c9983c860d4e8137951bcf700e8cda253cc58bfc90ea`. The exact S2 diff contains no core, Moon authored/binary, V1, or expected-failure-ledger change; `moon/BUILD.json` changes only the recorded native source hash. The protected Moon test's pin is unchanged.

DESIGN/OPTICS describe the candidate and pending native qualification explicitly. IMPLICIT_STATES additions are PROPOSED only; accepted codes and counts are unchanged. Shared reconciliation, owner decisions, sequential ≥5-judge viewing plan, Windows runbook and draft terminal forms retain named pending observations. The historical artifact-pattern observations are not recast as a resolution claim. Source-only assertions and generated pin matches do not certify native interpolation, visual approval or delivery.

## Filed-row instrument coverage examined

This table records review coverage and material issues, not row PASS claims.

| Rows | Actual instrument / boundary examined | Initial finding or remaining observation |
|---|---|---|
| S1-01 | Generator diff, generated CSS/inventory, source custody and parity registration | Narrow source scope; fresh complete local/hosted qualification still pending |
| S1-02…06 | Preview/refined captures, frozen boxes, host exterior/shadow view, fractional DPR/1.5 px corner ring, per-pixel attribution and layout/offset controls | IA-06 capture binding; native/crop/owner results pending |
| S1-07 | Feature fits and calibrations, forced/natural registration, five Moon phases, 60-frame disc sequence and planted source | IA-01 and IA-03; combined imports same paths |
| S1-08 | Four weather fixtures, cloud shift fit/calibration, DOM/baked cloud and rain-origin observations | Collector read; actual ≤0.06 px and mutant observations pending |
| S1-09 | Real-clock 50 ms first-paint series, stage/feature handoff and offset control | Collector read; unavailable/missed cadence must remain incomplete |
| S1-10…11 | Star/Moon sharpness and layout-reversal control; periodicity observations and wording | Source does not provide visual judgment or causal artifact claim |
| S1-12 | Two headed Firefox configurations, glass on/off observation and prerequisite rows | IA-04 |
| S1-13 | Three repetitions, rAF/latency, backing bytes and layer area | Collector read; native timing/memory observations pending |
| S1-14…17 | Registered population, independent review, D-S1, delivery record | Local/hosted/native/owner/delivery gates remain distinct |
| S2-01 | Synthetic actual-target steps, native-rAF samples, exact rounded positional and timing-only models, RED discriminators | Source model read; native RED witnesses pending |
| S2-02…05 | Natural observer return, reduced/full motion, retargeting, absolute registration, body preservation | IA-07 and IA-10; independent candidate raw bounds remain unchanged |
| S2-06 | Actual authored writer sweep, non-anchor writes, rounding mutant, timer/body/markup guards | Source and semantic binding agree; did not rerun the 17,928-case sweep here |
| S2-07 | First paint, explicit clock seek and fast-mode snaps, scope mutant | Collector/source API reviewed; native observations pending |
| S2-08 | Forced halo/sundogs/pillar × three times, natural cirrus/crepuscular, opacity/centre-screen control | IA-05; original caller can also replace FAIL with crepuscular INCONCLUSIVE, which root's repair explicitly addresses |
| S2-09 | Baseline/control/candidate/anchor-reverted screenshots, per-pixel attribution and regions | Collector read; actual healthy pixels pending |
| S2-09b | Option-A blend/z-order matrix | Conditional row not activated by justified option B; unchanged markup still independently checked |
| S2-10 | Windows FFV1 acquisition, owned-window discovery, decoded nonce/index/native-time pixels, cadence and trace coverage | Source/behavioral controls reviewed; no Windows/video acquisition run; final row remains OWNER |
| S2-11 | Actual natural-compose canvas readback, calibrated 2-D source-template fit, eligibility, settled fresh-job control and R0034 routing | IA-09; low-Sun ineligibility remains INCONCLUSIVE, not a substituted settled measurement |
| S2-12 | Three trials, native-rAF and Chromium style events, long-task support | IA-08; unsupported required API observations remain incomplete |
| S2-13…16 | Pin/semantic/source/registration docs, independent assessment, owner motion choice/clips and delivery | Required later gates remain pending |
| Combined S1-07 + S2-08 | Independent combined-source admission, 48-cell inventory and shared collectors | IA-01/02/03/05/06; no single-slice or main identity may stand in for both product changes |
| All native campaigns | Immutable archives, loopback isolation before navigation, real frame clocks, bounded workers, resume binding and row aggregation | IA-02 monotonic failure custody |

## Exact review and execution inventory

All shell invocations used `/bin/bash`, `login:false`, and explicit working directories. Repository and Git object reads were read-only. Only small probes and this report were written under `<WORKSPACE>/r003b-round8/`. No subagent, browser, Windows process, build, full regression, Git mutation, GitHub write, or issue-comment read was performed by this reviewer.

**Read:** AGENTS; the issue body and allowed brief sections identified above; all R003B contracts/shared plans/decisions/runbook/viewing/pin/closure drafts in the original candidates; main registry sections and relevant R0034/closure form; original changed-file diffs and product source boundaries; all campaign/common/capture/comparison/analysis/registration/native/clip/aureole/rollback modules; their new focused test sources and population entries; the changed semantic assertions/admission maps; native composition, host publication and clock API boundaries needed to verify collector assumptions; the historical donor source/contracts/tools; the external memory and loopback diagnosis reports. Shared files equal between the original S1/S2 commits were not treated as independently authored evidence.

**Executed:** exact commit/tree/parent and protected-path Git checks; SHA-256 computation of authored native source, generated index, actual admitted native script body and protected Moon span for main/S1/S2; the nine external probes listed below; and a small Node SIGINT-listener observation used to reject an incorrect signal-argument hypothesis. Existing author test counts, build receipts and diagnosis outputs were read as their authors' evidence, not rerun or represented as this reviewer's tests.

| External probe (working directory `r003b-round8`) | Observed original behavior |
|---|---|
| `node independent-moon-detector-probe.cjs` | Persistent 2×2 plateau and seven-code source produce zero suspects |
| `node independent-worker-failure-probe.cjs` | Required FAIL overwritten by artifact error as NOT RUN |
| `node independent-horizon-field-probe.cjs` | Wrong stationary field accepted inside ≈1.002 px calibration envelope |
| `node independent-s1-row-dependency-probe.cjs` | S1-12 PASS despite S1-03 and S1-06 FAIL |
| `node independent-gate-c-visibility-probe.cjs` | Missing halo accepted as Gate C PASS |
| `node independent-capture-clock-probe.cjs` | Three different stable UTC clocks admitted as one comparison |
| `node independent-natural-body-alignment-probe.cjs` | Identical body trajectory delayed by one observer frame becomes S2-05 FAIL |
| `node independent-s2-performance-admission-probe.cjs` | Missing candidate Chromium style sample becomes S2-12 PASS |
| `node independent-aureole-publication-probe.cjs` | Fresh acceptance with old displayed pixels becomes S2-11 PASS |

Original helper copies used by the probes are retained in `independent-original/`; the later probes extract their subject functions directly from immutable S2 `2cc9368`. Their source/trace fixtures are disclosed synthetic controls, never browser acceptance evidence. The worker probe's original result is retained at `independent-worker-failure-result/worker-result.json`.

## Behaviors considered but not promoted to findings or judged here

- **Native CSS interpolation, retargeting, first-paint behavior, Moon opacity, visual clouds/stars, Firefox filter/backend operation, and actual clip fidelity:** required but unobserved. Browser/Windows work is explicitly outside this reviewer's authorization; source or metadata cannot replace those pixels. The offline defects above must first be corrected so later measurements are meaningful.
- **Five sequential visual judges and D-S1/D-S2-RM/measurement decisions:** owner/viewing authority is absent. These remain named decisions, not automatically approved or waived.
- **Complete local runner, J1 parity, hosted qualification and exact expected-failure census:** not rerun due explicit host-resource hold. `memory-diagnosis.md` supports concurrent shared-host pressure and a failed cap trial but does not prove individual kernel-kill attribution or a completed memory budget. `loopback-diagnosis.md` supports the child proxy-startup correction and exact fixture restoration; its successful focused controls do not replace the complete run.
- **Build idempotence and publication/delivery:** existing two-build zero-write receipts are author evidence only. No fresh complete postcommit local/hosted qualification, merge, Git bundle publication or served-byte readback is attested here.
- **Malicious token/report forgery, deliberate artifact falsification and adversarial archive contents beyond ordinary supplied Git objects:** outside the owner's honest-operator qualification model. Existing archive/path/binding defenses were read; no malicious-harness attack campaign was added.
- **Arbitrary future Git SHA-256 repositories or a general-purpose CSS parser:** this task qualifies these exact SHA-1 repository candidates and their declared source route. No portability requirement for a different repository or arbitrary rewritten stylesheet was invented. CLI valid-value/equals handling and the actual supported source admission were still examined.
- **Potential SIGINT callback-name bug:** specifically investigated and declined as a finding because Node supplied the expected signal name; the actual failure-loss issue is IA-02.
- **Pure one-frame optical desynchronization below the filed 0.5 px dynamic limit:** the body explicitly documents this blind spot. No stronger numerical criterion was substituted.
- **Low-Sun partial aureole relocation and absent Firefox/WebKit Long Tasks API:** potentially persistent incomplete observations already identified by the instruments. They cannot be called passing, and an owner decision may be needed later; their mere unavailability is not a source defect.
- **S2 option-A wrapper blending experiment:** option B is explicitly permitted with justification and preserves actual markup. No unrequested option-A implementation was required.

## Phase verdict and repair handoff

| Scope | Exact original assessment verdict | Blocking findings |
|---|---|---|
| S1 `6d24b806…` / tree `526b9f12…` | **OFFLINE ASSESSMENT: BLOCKED** | IA-01 through IA-06 (IA-05 is its mandatory combined Gate C helper) |
| S2 `2cc9368b…` / tree `31dfdd26…` | **OFFLINE ASSESSMENT: BLOCKED** | IA-02, IA-05, IA-07 through IA-10; its shared combined instruments also inherit IA-01/03/06 |
| Combined campaign | **OFFLINE ASSESSMENT: BLOCKED** | IA-01/02/03/05/06; no combined native identity or observations qualified |
| Historical donor `3851194a…` | **Bounded source-donor review complete** | Suitable narrow generator donor; historical evidence does not satisfy current matrix |

Ten Important findings are recorded; no Critical or additional Minor defect was established. The initial review is complete and has been returned to root for repair. Root has acknowledged the original S1/common/Gate C/capture defects and is routing the S2 native/stimulus/performance/publication fixes. No uncommitted repair or future commit is declared clean. The next phase must receive each exact repaired commit/tree, inspect the full repair delta, reproduce the corresponding healthy and seeded-defect behavior, and revise the per-slice offline verdict on that identity. Local/hosted/native/owner/delivery constraints remain separately pending even if the future offline assessment becomes clean.

## Intermediate shared repair assessment — 9136a78 (complete, still blocked)

**Scope:** IA-02 failure custody, IA-05 Gate C and the new shared fixture admission only. Exact commit `9136a78ad00332afc2a38d91f23aae5f877d7cbd`, tree `2a38cce3e1a5da124efcd8b003c5db5ea0985a61`, sole parent original S1 `6d24b8067472cdde0beccb527b0530e1b93bbca8`. These identities were independently read from Git. Its six-file delta comprises common/combined/registration modules, common/registration tests and the common fake fixture. Other S1/S2 repairs were not judged from dirty worktrees.

### Bounded repairs independently verified

The Gate C helper now compares each optic's own displayed/display/visibility, direct opacity and effective opacity against its repeated baseline, requires the named physical stimulus and a visible rejected mutant of that optic, and retains an established alignment/appearance failure even if later controls are absent. The exact immutable registration suite passed **10/10**, including its five new Gate C tests. This is bounded helper qualification, not a native Gate C observation.

The common controller now separates durable failure observations from completed artifact authority. The original missing-artifact probe returns the required **FAIL** with its unrelated missing row **NOT RUN**. A separate small real-child probe confirmed that an explicitly recorded failure survives a later collector throw, worker exit 23, timeout and a mutable-input/later-PASS overwrite; a provisional PASS followed by timeout remains NOT RUN. The central repair solves those exercised cases. It does not close the whole IA-02 family because the two windows below remain.

### IA-02 extension A — Combined caller still checkpoints after fallible later work

**Locations at 9136a78:** `tools/qa/r003b_combined_campaign.cjs:67–72,79–80`.

Gate C observations are acquired before screenshots, the later mutant acquisition and subject cleanup. The first Gate C assessment/checkpoint is after those awaits. A measured candidate failure is therefore lost if a screenshot or cleanup fails first.

**Reproducer:** `node independent-combined-checkpoint-probe.cjs`. The exact committed runCell and real repaired Gate C assessor receive a candidate halo 2 px off the body. Both a subsequent screenshot I/O error and a subsequent cleanup error leave `recorded=[]`, although assessing the captured values returns FAIL. With no later error, the same required FAIL is recorded. The probe uses stubs for I/O and makes no image/browser capture.

**Needed fix:** assess and checkpoint partial failure authority immediately after each Gate C observation, before screenshots/later controls/cleanup; do the equivalent for completed S1 registration observations. Partial observations must never grant PASS. Root acknowledged the remaining caller window and has a repair in progress, not qualified here.

### IA-02 extension B — Quick resume can miss a live orphan's later FAIL

**Locations at 9136a78:** `tools/qa/r003b_campaign_common.cjs:419–423,525–532,543–548`.

After a parent crash, resume reads a RUNNING attempt's checkpoint once and marks that attempt INTERRUPTED. It does not first establish that the old worker's observation stream has ended. The fallback deadline eventually kills that orphan, but until then the worker can append a required FAIL after recovery's read. Future resumes inspect only RUNNING attempts, so this later failure is not recovered; a healthy retry can make the row PASS.

**Reproducer:** `node independent-orphan-resume-9136a78-probe.cjs`. A real immutable child worker creates sequence 1 with no failures. The exact checkpoint-reader and incomplete-result helper perform recovery at that point. The child then writes sequence 2 containing a required FAIL before its fallback SIGKILL. The exact aggregate helper, with the recovered INTERRUPTED attempt and a healthy retry, returns **PASS**. This is a bounded real-child plus actual recovery/aggregation-function probe, not a full campaign/archive run.

**Needed fix:** establish terminal ownership/quiescence of the old observation stream before freezing recovery, or continue reconciling its bound failure observations until verified termination. An eventual lifetime bound alone is insufficient. Root confirmed this as a blocking controller-recovery defect requiring redesign rather than another final-verdict patch.

### IA-06 shared admission extensions — Effective Firefox settings and equivalent timezones

**Locations at 9136a78:** `tools/qa/r003b_campaign_common.cjs:228–250,274`.

The new fixture record binds date/clock, weather, viewport, host, URL, prayer fixture and motion settings, and is immutable. However, effective Firefox launch preferences are used at line 274 without entering that record. Hardware (`gfx.webrender.all`) and software (`gfx.webrender.software`) configurations therefore have identical fixture digests, despite being material to filed S1-12 and reused-capture admission.

The timezone checks at lines 230 and 247 also compare raw strings. A context timezone `UTC` and hash `tz=Etc/UTC`, which this runtime's Intl canonicalizes to the same timezone, are rejected as contradictory. That is a valid alternative representation, not a different instant or scene timezone.

**Reproducer:** `node independent-fixture-binding-9136a78-probe.cjs`. Hardware/software overrides both produce digest `7e19bc94bb3f6a21134e54fbc7618a9707ae31068eeb254f6700fed0c2faab29` with no preference field. The equivalent timezone pair throws `contradictory fixture timezone and scene hash`.

**Needed fix:** bind the exact effective Firefox launch preferences used by the subject, and compare valid timezone semantics while retaining the applied URL/configuration in custody. Root accepted these follow-ups and reports uncommitted repairs with RED controls; no such repair is qualified by this immutable review.

### Intermediate checks and disposition

Read all six changed files/diffs, including the new synchronous checkpoint writer, authenticated checkpoint read, timeout/crash/cleanup recovery, RUNNING-attempt resume path, fixture construction/application, combined caller and behavioral tests. Ran only these bounded external checks:

- Exact copied `tests/r003b-s2-registration.test.cjs`: 10 PASS, 0 FAIL.
- `independent-worker-repair-9136a78-probe.cjs`: original artifact-error reproduction corrected to FAIL/NOT RUN.
- `independent-worker-interruption-9136a78-probe.cjs`: four failure-retention cases pass; provisional-PASS timeout stays NOT RUN.
- `independent-combined-checkpoint-probe.cjs`: remaining caller failure-loss window reproduced.
- `independent-orphan-resume-9136a78-probe.cjs`: remaining live-stream recovery loss reproduced.
- `independent-fixture-binding-9136a78-probe.cjs`: preference collision and valid timezone-alias refusal reproduced.

Immutable source copies and small child results are retained in `independent-repair-9136a78/`. No browser, full suite, build, archive of the product, Git commit/worktree mutation or external service write was performed. The full common 38-test author run was inspected as author evidence and was not rerun by this reviewer; its synthetic Git repository setup was unnecessary for these independent bounded probes.

**Intermediate verdict: OFFLINE SHARED REPAIR ASSESSMENT BLOCKED.** IA-05's repaired helper passes the exercised offline controls; IA-02 remains open for caller timing and orphan-stream recovery, and IA-06 remains open for effective configuration/valid-alias admission. All other original findings await their own immutable repair assessment. This bounded phase has been returned to root, and no final slice is declared clean.

## S1 feature/capture repair assessment — 2bfff9a (complete, still blocked)

**Immutable subject:** commit `2bfff9a7d8ab3d502e3062fe7316c0ad45b45beb`, tree `f644ed7c04481ce6f45df0347ba9de8649a5bad0`, sole parent `9136a78ad00332afc2a38d91f23aae5f877d7cbd`. These identities were independently read from Git. The fourteen-file delta changes six R003B documents, four S1 test files and the four S1 analysis/acquisition/comparison/campaign modules. It changes no product or generated product bytes. Exact immutable copies, rather than the concurrently edited worktree, were used for execution.

**Phase scope:** IA-01, IA-03, IA-04 and the S1 part of IA-06, plus S1 partial failure observation and code/contract alignment. The inherited common controller is still the previously blocked `9136a78` version. Root's dirty preference/alias/combined callbacks and the later core redesign were expressly excluded. This is not the final whole-head qualification.

The four reviewed module SHA-256 identities are:

| Module under `tools/qa/` | SHA-256 |
|---|---|
| `r003b_s1_analysis.cjs` | `b64f70d695a071dff6b4fd515ea1871376b3801d6b60e7edefcfe9b2f3739a24` |
| `r003b_s1_capture.cjs` | `a4203a8c696d2552d8c81d59bd206e201633aef06153532259ad05444e5327dc` |
| `r003b_s1_compare.cjs` | `e4b5caba60d1027fc60685a1f6447da5d4f5d34acb1cbc87f073fe1fb203bdc5` |
| `r003b_s1_campaign.cjs` | `c468662e6dd61d9e34dbd4c59399df680490db6ff423a4b7f5d335a84fe32f43` |

### Important — IA-01 valid opaque presenter input cannot qualify because of ordinary area-arithmetic roundoff

**Locations at 2bfff9a:** `tools/qa/r003b_s1_analysis.cjs:45–58,64–65`; acquisition at `tools/qa/r003b_s1_capture.cjs:90–109`. The unchanged product source responsible for the numerical result is `moon/src/moon-detail.mjs:17–24,111–121`: prefix-integral box averaging yields some covered samples just below one through floating-point arithmetic.

The old morphology-only absence claim is removed correctly: no detected compact source can now establish absence. The replacement seven-arm procedure also exercises the actual public presenter, saves PNGs plus the binary64 encoder inputs, requires a half-coverage response at every evaluated interior pixel, and restores its original surface. However, the new exact-zero linear admission refuses a valid opaque surface even when every compared encoded pixel is identical and its control is fully discriminating.

**Independent reproducer:** `node --max-old-space-size=128 independent-moon-presenter-2bfff9a-probe.cjs`, from this report's directory. Sources come from `independent-s1-repair-2bfff9a/`. The probe executes the exact committed `startMoonDetail`, its real native cloud transfer, native encoder/threshold implementation, the exact interception and the exact seven-arm acquisition function. Only the DOM/canvas boundary and small accepted inputs are doubled; this is not browser rendering evidence. The source Moon dimensions and 0.62 transform are used with a valid constant-opaque surface (`coverage=1`, premultiplied channels 0.2).

Observed results, retained in `independent-moon-presenter-2bfff9a-result.json`:

- All seven arms execute; the original surface and encoded pixels are restored.
- At integral translation, all 2,448 wholly interior pixels show an encoded half-coverage response and no neutral/restoration noise. All normal/off/challenge encoded comparisons are exactly equal.
- Nevertheless 1,452 pixels have stellar-on/off linear differences up to `4.697631172945194e-15`, and uniform-challenge differences up to `7.830541770559307e-14`. The result is **INCONCLUSIVE**, solely through the linear-only path.
- A 0.25 px translation reproduces the refusal: 1,448 of 2,455 interior pixels have linear-only differences, with maximum challenge difference about `1.15e-13` and zero encoded differences.
- A seeded 10% coverage leak in the external presenter copy correctly returns **FAIL** with visible encoded changes. This confirms that the boundary double is exercising the product join and the opacity discriminator.

**Consequence:** the replacement can withhold qualification for valid product-presenter inputs because its numerical condition is stricter than the filed star-through-disc pixel observation and has no source-grounded treatment of the presenter's own arithmetic. A permanently inconclusive healthy control is not a viable replacement for the removed false-PASS detector. Root explicitly ruled this in scope as a blocking valid-input defect, not an excluded input or tolerance waiver.

**Needed fix:** define a numerical admission justified by the exact presenter/encoder calculation and the filed pixel criterion. Distinguish provably irrelevant area-arithmetic roundoff from a genuine unresolved or encoded stellar contribution, retaining the raw inputs, pixel custody, neutral/restoration controls and complete half-coverage response. Do not add an arbitrary epsilon, lower a detection threshold or weaken the filed criterion. Keep a positive test with the actual presenter/encoder and the seeded leakage negative control, including fractional placement.

An extra exploratory arm changes a previously painted boundary-double pixel before the diagnostic recomposition; it demonstrates only that recomposition can change the previous local image. It does **not** establish a new wrong verdict and is not used as a finding. No new claim about a production route for that perturbation is made.

### Important — IA-02 S1 callers still lose completed required failures before persistence or later work

**Locations at 2bfff9a:** `tools/qa/r003b_s1_campaign.cjs:102–105` (weather), `145–149` (handoff), `151` (performance), `152–153` (scintillation); Moon-pair acquisition at `tools/qa/r003b_s1_capture.cjs:137–142`.

The new registration feature callback and comparator callback are useful: they checkpoint an established registration failure before the later mutant or a later feature-calibration failure, and the new focused controls verify these cases. They do not establish a common boundary for every S1 observation. Weather and performance compute their final failure before awaiting `writeJSON`, without calling `recordRows`; if that write fails, the repaired common controller receives an exception with an empty failure checkpoint. Handoff has the same final write window. Scintillation additionally accumulates an observed error before subject cleanup and later-role acquisition without a partial checkpoint.

**Independent exact-driver reproducer:** `node --max-old-space-size=128 independent-s1-caller-checkpoint-2bfff9a-probe.cjs`, from this report's directory. The actual immutable `runCell` uses bounded I/O/measurement doubles; it starts no browser or server. Results are retained in `independent-s1-caller-checkpoint-2bfff9a-result.json`:

| Completed observation | Normal completion | Same observation, subsequent report write throws |
|---|---|---|
| Baked-vs-DOM cloud shift 0.2 px, exceeding the filed 0.06 px bound | S1-08 **FAIL** | Throws; `recordRows=[]` |
| Candidate mean/p95 100/110 ms versus 16/18 ms controls | S1-13 **FAIL** | Throws; `recordRows=[]` |

The handoff and scintillation windows above were established by control-flow inspection, not separately executed. The new Moon contribution path has a related static window: all seven native arms are acquired at line 137, but `archiveMoonProbe` writes them at line 139 before the contribution is adjudicated and checkpointed at line 141. A write failure is caught and added to `opacityErrors`; it can therefore turn an already acquired failing pair into unresolved evidence before its FAIL reaches common failure authority. No separate fault-injected Moon archival run was added after root requested this phase close.

**Consequence:** an artifact/cleanup failure can still erase a required S1 failure. A later retry can then supply only its successful result. This is the accepted IA-02 family in S1 callers, not a newly inferred common-controller defect and not cured by merely checkpointing returned rows.

**Needed fix:** use one explicit acquisition → adjudication → synchronous failure checkpoint → persistence/cleanup boundary across geometry, weather, registration, handoff, performance and scintillation. Assess each conclusive partial observation before later controls, artifact writes, cleanup or role acquisition. Missing siblings must not grant PASS or erase an already established FAIL. Root accepted this structural repair requirement and owns its dispatch. No implementation is qualified here.

### Bounded repairs accepted in this phase

**IA-03, wrong feature owner/insufficient precision:** the comparator derives the filed displacement from actual observed canvas rectangles and backing size, checks calibrated coordinate scales, and refuses an envelope too coarse to distinguish the required field. A residual outside its observed/calibrated envelope remains FAIL even when that precision would not permit a positive claim. The dashed DOM horizon is now an invariant reference, not a canvas-field measurement. Actual canvas-horizon registration remains explicitly unresolved. The current Moon canvas is retained as a separate physical-owner diagnostic; it does not replace the literal filed Moon displacement, and a contradictory measured Moon position retains FAIL. These changes remove the previous false-PASS mechanism. They do not resolve the filed-vs-current owner question: the proposed decision document must be taken to the owner, with no silent acceptance or criterion substitution.

**IA-04, S1-12 dependencies:** the headed Firefox outcome now consumes actual S1-02, S1-03 and S1-06 rows plus both glass-stage observations. Any required FAIL dominates glass INCONCLUSIVE; missing inputs cannot earn PASS. The exact focused tests exercise both failing dependencies and missing inputs.

**IA-06, S1 capture triplets:** canonical fixture configuration, effective URL/native configuration, native clock, accepted/rendered raster clock and a raw capture manifest are now checked and compared across subjects. A reused capture at another stable native instant, a stale rendered timestamp and mismatched effective inputs are rejected by the exact tests. This closes the original S1 cross-clock admission mechanism. Overall IA-06 remains open in this snapshot because its inherited common fixture still omits effective Firefox preferences and rejects equivalent timezone aliases, as already recorded for `9136a78`; dirty repairs were not reviewed.

**Partial registration failure custody:** feature failures can now be observed while candidate registration is being collected, before later acquisitions. The comparator records a proven earlier feature FAIL before reading a later missing calibration artifact. These bounded improvements pass their exact tests, while the caller-family defect above and the inherited orphan/resume race remain open.

### Exact reads, runs and excluded gates

Read all fourteen changed-file diffs and the changed measurement/capture/comparison/campaign functions and tests. Read the actual protected Moon presenter, its public native wrapper/adoption and compose path, native encoder/threshold code, cloud transfer and relevant native frame/publication structures to assess whether the probe can exercise the product API. The new observer is compatible with the actual mutable public presenter object; the actual-source probe confirms adoption, seven compositions and restoration under the bounded DOM model. No product source or protected Moon bytes were modified.

Independently ran the exact immutable copies of these four focused files, serially with Node's 256 MiB heap cap and an external temporary directory: `tests/r003b-s1-acquisition.test.cjs`, `tests/r003b-s1-instruments.test.cjs`, `tests/r003b-s1-custody.test.cjs`, and `tests/r003b-s1-campaign.test.cjs`. Result: **58 tests PASS, 0 FAIL**, approximately 3.34 seconds. Output is `independent-s1-repair-2bfff9a/focused-tests.tap` (Node's textual reporter output despite that filename). The author-reported 64-test receipt is not substituted for these 58 independently executed checks. Also ran the two new independent probes described above; no additional sweep was needed after the decisive findings.

Declined to judge actual browser pixels, actual Windows capture/decoder cadence, native performance, Firefox glass rendering, visual-panel/owner decisions, delivery, hosted CI or a fresh complete local gate: none was observed, and this phase expressly prohibited those runs. The shared-host OOM/full-suite hold remains a missing qualification gate, not a code finding or waiver. Declined to assess mutable final-head work or declare either slice clean: later immutable identities and a whole-head assessment are required. The existing historical-donor verdict above remains historical and is not promoted to current evidence.

**Per-slice disposition for this phase:** S1 at `2bfff9a` is **OFFLINE ASSESSMENT BLOCKED**, with IA-01 numerical valid-input refusal and the IA-02 S1 caller family established above, plus known inherited common blockers. S2 is **not reassessed in this S1-only phase**; its original exact-head blocked disposition and shared-helper results remain as previously recorded. HOST/LOCAL, NATIVE, OWNER and DELIVERY qualification remain separately pending. This report grants no merge, publication, readiness or closure authority.

## S2 owned repair assessment — 55167b9 (complete, still blocked)

**Immutable subject:** commit `55167b90f0b2c3d4b358383225b73e4663de687d`, tree `9de2e6bed30d18a0c5e54ab8847282052ead6911`, sole parent original S2 `2cc9368b11dc2ad391b323a7e0c421790a0be64f`. Git identity and the eight-file delta were independently read. Changes are confined to the S2 contract, aureole/native/registration/campaign helpers and the assay/instruments/registration test files. No product bytes change in this repair delta.

**Scope:** IA-07/08/09/10 and the S2 caller-checkpoint repair. Exact committed blobs were copied into `independent-s2-repair-55167b9/`; dirty shared/core/S1 files were not assessed. This phase grants no final whole-tree qualification. Known inherited common and S1-helper blockers remain separately open.

### Important — IA-02/S2-A: completed natural aureole FAIL is still lost during inner cleanup

**Locations at 55167b9:** `tools/qa/r003b_s2_native.cjs:88–91`; outer observation at `tools/qa/r003b_s2_campaign.cjs:69–78`.

`sampleNatural` publishes its completed motion trace through `onTrace`, then acquires and qualifies the deferred aureole sample set. Its return must pass an awaited browser cleanup in `finally`. The newly completed aureole result is not exposed through a callback before that cleanup. If cleanup throws, the outer driver never receives the result and its S2-11 checkpoint is not reached.

**Exact-helper reproduction:** the same completed, published sample set returns S2-11 FAIL without a cleanup error. With a subsequent cleanup error, the collector throws; its only callback contains the earlier motion trace with no aureole result. This retains the original failure-loss behavior inside a helper despite the repaired outer orchestration.

**Needed fix:** deliver every completed aureole adjudication to synchronous failure authority before the collector performs cleanup or any later operation. A callback carrying only an earlier, different observation does not satisfy that boundary.

### Important — IA-02/S2-B: an acquired fit needs a second browser round trip before failure authority

**Locations at 55167b9:** `tools/qa/r003b_s2_native.cjs:165–166`, with the same ordering at `169–170` and `178–180`.

The collector first receives the complete fitted record from `assayCurrentCanvas`, then sends that record back into the browser solely to run the pure qualifier. A transport failure between those operations reaches the catch with no observed failure, so the helper returns NOT RUN even though the already acquired record satisfies its required FAIL criterion.

**Exact-helper reproduction:** an eligible, published, identifiable fit with calibration error 0.6 px independently returns FAIL from `qualifyPublishedFit`. The exact `assayAureole` receives that record, then its next browser operation throws. Its result is **NOT RUN** and its observation callback list is empty. Cleanup succeeds in this reproduction, so the failure does not depend on the separate cleanup defect.

**Needed fix:** adjudicate each received record synchronously outside another fallible browser round trip and checkpoint any established failure before postwork. Apply the same boundary to before, same-frame recompose and fresh-frame measurements. Merely appending a callback after the extra round trip leaves this window intact.

### Important — IA-02/S2-C: later unavailable compose evidence suppresses an earlier admitted FAIL

**Locations at 55167b9:** `tools/qa/r003b_s2_aureole.mjs:125–134`.

The compose-series qualifier checks the entire set for missing pixels, missing publication or missing fits before evaluating its calibration/identifiability failure rule. A later unavailable sample can therefore convert an earlier independent FAIL to NOT RUN.

**Exact-helper reproduction:** an early eligible, published fit with calibration error 0.6 px followed by a complete healthy fit produces FAIL. Keeping that same first fit, but removing the later sample's pixel readback, produces NOT RUN. Keeping the later pixels but marking that later publication unavailable also produces NOT RUN. The earlier sample remains fully admitted in both cases.

**Needed fix:** preserve failure authority for each independently admitted sample before evaluating incomplete siblings; aggregate conclusive FAIL ahead of missing/unresolved evidence. Do not claim a PASS from a partial series. The inner and outer collectors must expose and checkpoint those sample-level failures before later awaited work.

All three manifestations were accepted by root as blocking. The requested remedy is a shared inner/outer acquisition → adjudication → synchronous checkpoint → postwork design, with fault-injected exact-helper controls, not another collection of final-return callbacks. This is the existing IA-02 family, and none is downgraded to an accepted residual.

**Combined reproduction and receipt:**

- `independent-s2-failure-boundary-55167b9-probe.cjs`
- `independent-s2-failure-boundary-55167b9-result.json`

Run from this directory with `node --max-old-space-size=128 independent-s2-failure-boundary-55167b9-probe.cjs`. The probe runs exact immutable helper/classifier code with bounded transport/data doubles. It invokes no browser, server, video capture or build.

### Repaired owned behaviors independently checked

**IA-07 — target adoption:** natural body comparison now uses independently observed native body-target writes, with before/after target values, rather than sampler start or a fitted response onset. The style-instance wrapper delegates the original `setProperty` call and records changed target values without reading the body's rectangle or forcing a style flush. The exact focused controls pass a one-frame difference in adoption timing and still reject a one-frame delayed body response and changed transition duration. Missing events withhold comparison. This closes the exercised original sampler-origin false-FAIL mechanism.

**IA-08 — performance admission:** every Chromium role/trial requires a completed finite nonempty style trace; raw events and frame gaps must agree with the reported p95 values. Empty/null/nonfinite/incomplete style data no longer pass through numeric coercion. Candidate frame/style regressions and observed long tasks take precedence over missing sibling evidence. The actual code emits intermediate frame and long-task observations before later CDP completion/cleanup. Firefox/WebKit retain the declared style scope and do not claim an unobserved Long Tasks criterion. The exact focused controls pass for the missing-data and surviving-regression cases.

**IA-09 — accepted versus published pixels:** source inspection confirms that the native constructor sets `.real-sky-canvas` before its first context acquisition. The pre-navigation observer can therefore acquire that exact context and immediately restore the prototype method. The native publication guard binds its write to the accepted frame, and `presentationDraws` advances after `putImageData`. The observer's microtask confirms that same frame and advances a write-sequence receipt; equal UTC or an acceptance count alone cannot grant publication.

I independently executed the exact committed bootstrap/observer with the unchanged native constructor, `publishComposition`, compose-skip and clear source in a bounded DOM/owner boundary model. Results:

| Lifecycle case | Observed admission |
|---|---|
| Initial native publication, after its counter-confirming microtask | PASS, frame 1 / write 1 |
| Actual unchanged-frame native compose skip | Retains frame 1 / write 1 |
| Distinct accepted B at the same UTC while canvas still contains A | NOT RUN |
| Actual native publication of B | PASS, distinct frame 2 / write 2 |
| Stale B capture presented after C was accepted | Native guard refuses the publication; NOT RUN |
| Accepted object changes before the confirming microtask | NOT RUN |
| Native write throws | NOT RUN |
| Actual native clear | NOT RUN |

The constructor prototype and exact context method descriptors are restored. No additional publication-admission defect was established in these cases. The existing exact assay tests also exercise bounded delayed publication, stale same-UTC pixels, timeout and preservation of an already checkpointed fit failure. These lifecycle results do not close the remaining failure-custody manifestations above.

This source-grounded probe and receipt are `independent-s2-publication-lifecycle-55167b9-probe.cjs` and `independent-s2-publication-lifecycle-55167b9-result.json`; run with Node and the same 128 MiB heap cap. Its canvas boundary records write identity; it does not claim browser rendering or native visual approval.

**IA-10 — frozen controls:** the natural campaign now acquires frozen controls for both baseline and candidate. `assessFrozenControl` checks every frame's target, body and resolved anchor, records baseline percentage displacement separately and preserves the candidate's absolute bound. A transient body/target defect cannot be hidden by a zero final jump. The body-timing discriminator now contributes to S2-05 itself. Exact focused controls cover these paths.

**Outer family checkpoints:** synthetic/retarget, snap, Gate C, healthy-pixel, performance, aureole and clip branches now checkpoint their delivered adjudications before their outer artifact writes and subject cleanup; Gate C can assess partial-role failures. The exact outer tests exercise these orderings. Their substituted inner helpers do not prove the real inner boundary, as the three independent reproductions demonstrate.

### Reads, runs and phase disposition

Read all eight owned changes, complete changed helpers and tests, the contract revisions, and the relevant unchanged native constructor, acceptance, publication, compose-skip, clear and scintillation ownership paths. Retained exact supporting module copies needed to load the helpers; no branch/worktree files were changed.

Independently ran the three changed focused files serially with an external temporary directory and Node's 256 MiB heap cap: `tests/r003b-s2-assay.test.cjs`, `tests/r003b-s2-instruments.test.cjs` and `tests/r003b-s2-registration.test.cjs`. **42 tests PASS, 0 FAIL**, approximately 1.78 seconds, receipt `independent-s2-repair-55167b9/focused-tests.tap`. The author-reported 51-test receipt is not substituted for the 42 checks executed here. Ran only the two bounded independent probes above; stopped further expansion after root requested this phase return.

No new Critical or Minor finding was established in this phase. The three Important failure-loss manifestations remain blocking. Declined to judge actual Windows/browser pixel output, native timing/performance, complete clips, hosted gates, a full local population, owner approvals, delivery or dirty/future shared repairs, because they were outside this read-only phase and were not observed. The environment hold remains separate from these demonstrated instrument defects.

**Per-slice verdict:** S2 at `55167b9` is **OFFLINE ASSESSMENT BLOCKED**. IA-07/08/09/10's described owned repairs pass the bounded controls, while IA-02 remains open at the real inner/aggregate boundary. S1 is not reassessed here and retains its previously recorded blocked disposition. Inherited common/S1-helper blockers and HOST/LOCAL, NATIVE, OWNER and DELIVERY gates remain separately pending. Final immutable whole-tree qualification is still required; this phase confers no readiness, merge, publication or closure authority.


## Bounded shared redesign assessment — immutable `8428bff` (phase complete)

**Identity:** commit `8428bffde9dc2503332a904ca2b35ebf765698f0`; tree `fc01d2fc2339c5959e90dfbfadf08be23156d72a`; sole parent `2bfff9a7d8ab3d502e3062fe7316c0ad45b45beb`. This phase covers the shared observation lifecycle, root's combined checkpoints, effective fixture options/timezones, Gate C and combined source admission. It does not qualify active S1/S2 author repairs or a future combined tree.

The five changed blobs were read from this commit, not from concurrent dirty work. Exact SHA-256 bindings:

| File | SHA-256 |
|---|---|
| `tools/qa/r003b_campaign_common.cjs` | `dba246584cc1defb3c6aa4e33cc5f98197e57076e78fb9e81b71a939e995e1c0` |
| `tools/qa/r003b_combined_campaign.cjs` | `2f95ef1891315549bb296c92d88d294a49878ad65c63c6db76dbd50c12cf3cbf` |
| `tools/qa/r003b_s2_registration.cjs` | `e7fa96d48ac79640e2b18fcdd3cc7e13f921121cd002272d8055ef0339c6460b` |
| `tests/r003b-campaign-common.test.cjs` | `8555c1554950510f23e5d9155747567fb2cf1e97f01e63f19156b4eaa5d749f4` |
| `docs/state-contracts/R003B-windows-campaign-runbook.md` | `64af6c2f93bf53a7ea1da5ef0fcf91b7ee233b9bda536b16338564efdc4b1fc3` |

### Important findings — shared source admission remains blocked

#### IA-11 — Equivalent transition syntax is rejected as missing S2

**Exact location:** `tools/qa/r003b_combined_campaign.cjs:34–35`, reached by `assertCombinedScope` at lines 44–45.

The transition check accepts only a property followed by exactly `2.4s` or `2400ms`, followed by `ease`. In the actual immutable S2 native/index bytes, replace the relevant `--sunvx 2.4s ease`, `--sunvy 2.4s ease` and `transform 2.4s ease` entries with the equivalent `--sunvx ease 2.4s`, `--sunvy ease 2.4s` and `transform ease 2.4s`. The same properties, duration and timing function remain present, including both motion modes. The helper rejects them with `combined subject refuses missing S2 compatible-easing source authority (selected option B)`.

**Consequence:** refused valid source input under the owner qualification rule. This is a source-admission defect, not an observed native rendering failure. Root explicitly ruled the equivalent order/units within the existing transition grammar in scope and owns the repair.

**Needed fix:** parse and normalize the supported transition grammar by meaning, including order and units, before requiring the existing property/duration/easing relationship in both motion modes. Preserve rejection of changed duration, easing, missing properties and stale generated entry; do not weaken the option-B condition.

#### IA-12 — A later effective geometry override is admitted as S1

**Exact location:** `tools/qa/r003b_combined_campaign.cjs:25`, called for generated CSS at lines 40–42.

`geometryRule` reads only the first matching simple-selector rule. Append this valid equal-specificity rule after the immutable S1 generated CSS:

```css
.real-sky-canvas,.real-sky-preview{inset:0;width:100%;height:100%}
```

The later rule cancels the S1 -1 px/+2 px geometry for both canvases. The helper still returns its two-slice source-scope admission. It does not inspect the later declaration or the grouped selector.

**Consequence:** incorrect source admission for effective generated geometry without S1's required layout change. The helper is not a native verdict, and this probe did not run an archive/inventory check or a native campaign. Those separate gates do not make this helper's claimed admission correct. Root explicitly ruled later effective overrides in scope and owns the repair.

**Needed fix:** resolve the supported declarations/cascade for both target selectors, including grouped selectors and later overrides, or refuse unresolved conflicts with a precise incomplete admission. Validate the effective authored/generated geometry and preserve valid supported equivalent syntax. A first-occurrence regex is insufficient.

**Shared reproducer and receipt:** `independent-shared-source-admission-8428bff-probe.cjs` and `independent-shared-repair-8428bff/source-admission-probe-result.json`. Run:

```sh
node --max-old-space-size=128 independent-shared-source-admission-8428bff-probe.cjs
```

The probe reads immutable `8428bff` S1 builder/generated CSS and immutable `55167b9` S2 native/index through read-only `git show`. It constructs a synthetic integration only in memory. Unchanged real product bytes are admitted; substituting main native is refused; the equivalent-order control is wrongly refused; the later-geometry-override control is wrongly admitted. It writes no Git/worktree content and claims no actual integration candidate exists.

### IA-02 lifecycle redesign — bounded positive results

The redesign changes the authority boundary, rather than merely changing the final verdict. An admitted worker holds an exclusive kernel resource until process exit (`common:369–413`). Recovery obtains the same resource before reading the final checkpoint and writing a permanent identity-bound terminal seal (`414–436`). A worker delayed before admission must check that seal under the same fence before any ledger or collector runs. Output ownership uses a separate kernel lease; a stored PID is informational (`595–604`). Resume reads the report only after obtaining output ownership and waits for old observation streams before considering retries (`622–655`). Unverified streams cannot grant PASS in aggregation (`85–101`).

I independently exercised those actual boundaries with real small Node processes, exact common source and the real `runWorker` / `launchWorker`. The external probe exposes private functions without changing their bodies. It does not run the full campaign archive/browser route. Its recorded Git harness identity was the same `8428bff` commit.

| Case | Observed result |
|---|---|
| Kill an owned controller while its actual worker is alive with sequence 1 / empty checkpoint; begin replacement recovery; then release that orphan to acquire a required FAIL | No premature seal. Recovery waited for the worker's independent fallback and kernel release, then sealed sequence 2 with the late FAIL. |
| Actual healthy retry after that recovery | Retry itself PASS; aggregation still FAIL from the recovered old observation. Unfinished sibling row in the old attempt stays NOT RUN. |
| Unrelated live process holds the same observation endpoint | Bounded settlement returns UNVERIFIED; the existing known FAIL is retained; holder remains alive; no terminal seal is written. After voluntary release, settlement becomes TERMINAL. The source resume branch prevents retry while UNVERIFIED. |
| Delayed actual worker starts after a permanent terminal seal exists | Exit 2 with `observation stream is terminal; delayed worker refused`; no observation checkpoint is created. |
| Valid retained terminal proof and artifact | Accepted. |
| Deleted terminal seal, modified terminal content, modified retained artifact bytes | Each refused by the actual retained-evidence verifier. The probe restores its own external test files after each control. |
| Stale PID metadata naming the live probe process | Does not prevent legitimate output ownership and authorizes no signal. A second actual output lease is refused while the first lease is held. |
| Returned required FAIL followed by missing sibling artifact | Required FAIL survives; sibling becomes NOT RUN; terminal proof retained. |
| Required FAIL checkpoint followed by a collector attempt to write reserved `worker-terminal.json` | Reserved custody path refused; required FAIL survives and sibling remains NOT RUN. |

The real orphan case took approximately 2.07 seconds from recovery start through the healthy retry; the complete bounded probe took approximately 3.64 seconds. It exercised the old race with a worker that genuinely acquired its failure after replacement recovery began, rather than preloading the final checkpoint. No stored-PID recovery signal was used.

**Reproducer and receipts:** `independent-shared-lifecycle-8428bff-probe.cjs`, `independent-shared-repair-8428bff/lifecycle-probe-result.json`, and the run directory named in that result. Run:

```sh
NODE_USE_ENV_PROXY=0 node --max-old-space-size=128 independent-shared-lifecycle-8428bff-probe.cjs
```

No new common lifecycle failure was established in these bounded cases. This supports the redesigned Linux ownership/recovery boundary; it does not certify Windows named-pipe/process-tree behavior or every full CLI/resume path.

### IA-05/06 and combined caller boundary — bounded positive results

The effective fixture now canonicalizes timezones semantically and records the actual Firefox launch preference object (`common:236–264`); `createIsolatedSubject` launches with that exact object (`287`). The selected real-helper tests confirmed that hardware/software preferences produce different fixture digests and actual launch arguments, `UTC` / `Etc/UTC` aliases are admitted, contradictory zones are refused, and a different actual navigation or a nonfinite fixture input is refused. These checks use a controlled Playwright boundary; they do not claim a real Firefox launch.

The combined driver now adjudicates partial Gate-C results immediately after each role and mutant acquisition, before screenshot or cleanup awaits (`combined:55,69–74`). It passes the named required scene optics and preserves known FAIL ahead of later missing observations. For S1 registration it passes `recordRows` and an immediate partial `onRegistration` callback before the mutant/later work, then checkpoints the final comparison before artifact persistence (`64–66,78`). Selected tests execute the actual combined caller and real Gate-C assessor with bounded acquisition boundaries; candidate alignment FAIL survives subsequent screenshot, later-control and cleanup errors. No new defect was established in these outer boundaries. The still-active inner S1/S2 repairs are expressly not qualified by these substituted acquisition boundaries.

Gate C's current source requires per-optic direct/effective opacity, categorical display/visibility stability, complete hidden-layer observations, named visible stimulus and its own rejected centre-screen control. Its FAIL precedence is retained with partial later inputs. The shared registration file also mirrors the previously reviewed body-target-adoption and paired-frozen-control helpers; those S2 paths are not independently requalified in this shared phase.

### Exact reads/runs and exclusions

Read all five changed immutable files, the full common ownership/ledger/worker/resume paths, fixture launch path, combined source admission and collection boundaries, current Gate-C helper, and the revised runbook's ownership/deadline/terminal and local-gate semantics. Exact copies needed by probes are retained under `independent-shared-repair-8428bff/`.

Independently ran eight selected registered tests from `tests/r003b-campaign-common.test.cjs`, serially with a 128 MiB Node heap and external temporary directory: combined failure before later work; operator option syntax; unverified-history aggregation; bound Linux/Windows endpoint naming; access-denied lease unavailability; actual Firefox preference/zone binding; navigation/nonfinite admission; and combined checkpoint/required-stimulus wiring. **8 PASS, 0 FAIL**, 596.205 ms, receipt `independent-shared-repair-8428bff/bounded-tests.tap`. The author's 49-test receipt is not represented as an independent full rerun. Also ran the two external probes above; no extra sweep was started after root requested phase return.

No new Critical or Minor finding was established. IA-11 and IA-12 are Important blocking source-admission defects. Deliberately declined native browser/Windows execution, full archive/browser CLI campaigns, full local regression/builds, hosted gates, owner/delivery judgments and dirty/future author repairs because those are outside this phase and unobserved. Malicious seal/hash rewriting or deliberately forged collectors is outside the honest-operator scope; the probes instead exercise stale/missing/changed files, actual interruptions, busy ownership and ordinary source syntax/conflicts. Possible arbitrary operating-system/resource catastrophes were not converted into new code findings without a demonstrated supported-case defect. The existing environment hold remains a separate pending gate.

**Per-slice disposition:** S1 at `8428bff` remains **OFFLINE ASSESSMENT BLOCKED** by IA-11/12 and its separately recorded active inner-instrument repairs. S2 is not reassessed here and retains its previous blocked disposition pending its own final immutable repairs. The shared Linux recovery, fixture and combined outer-callback changes have the bounded positive evidence above. HOST/LOCAL, NATIVE, OWNER and DELIVERY remain independently pending. Final whole-candidate immutable assessment is still required; this phase grants no readiness, merge, publication, acceptance or closure authority.


---

## Whole-candidate review phase — S1 85cf6282 / S2 d0b1718 (BLOCKED)

# R003B independent whole-candidate assessment — blocked review snapshot

This is an independent, read-only offline assessment. It grants no merge, publication, native acceptance, owner acceptance or audit-closure authority. The word “final” in this requested filename identifies the whole-candidate assessment deliverable; **these subjects are BLOCKED and are awaiting a new repaired immutable freeze**. Repairs being made after these commits are not qualified by this report.

## Exact subjects and controlling scope

| Subject | Commit | Tree |
|---|---|---|
| S1 | `85cf6282ba24be856a6cba49318f389797e29774` | `3a393799055ada565e43b50cbb5cd379e046ea1b` |
| S2 | `d0b1718ae0597f001b51d5e4f363e7d3e977f979` | `b992f77ba9fa145f882e8d874f0dc5a95d401eaf` |
| Shared baseline | `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3` | Baseline identity remains unchanged from the earlier review phases |

S1 is the test-ownership-only child of `58408e9a0e9c93bed5099b5e4891d3cca6301160`; S2 is the corresponding child of `1dbcc27b72a1506cf9267f06eeac41a265cbe88e`. Those corrections moved the S1-only caller test unchanged from the shared acquisition test into S1's campaign suite. No product or tool implementation changed in that correction. Root's failed `final-checks-001` receipts remain evidence of the integration defect; subsequent focused counts cannot override the behavioral findings below.

The controlling inputs are repository `AGENTS.md`, the issue125 body only in `audit-inputs/issue125.md` (SHA-256 `72146469cbb2187cb82ca7dd7b14f637cc143c3263cec0140ce570a097260178`), and only the SHARED BLOCK plus ADDENDUM7 of `upload/pro-prompts-20261201-round8(5).md`. No issue comment history was consulted. The scope includes honest operators, real product bytes, plausible mistakes, stale or mismatched inputs, valid supported syntax, timeouts, crashes and interruptions. A wrong verdict, lost required FAIL or refused valid input is blocking. Unrun native observations are a different category from an offline tool defect.

The complete historical finding record is `independent-assessment.md`. Exact source copies for these probes are retained in `independent-final-snapshot-s1/` and `independent-final-snapshot-s2/`; each `snapshot.json` names the commit and hashes its retained files. These are external review copies, not modified worktrees. All commands used `/bin/bash`, `login:false`, an explicit work directory, and bounded inputs. No browser, Windows, build, full registered population, child agent, repository edit, commit or GitHub write was performed by this reviewer.

## Disposition

| Slice | Offline assessment | Reason |
|---|---|---|
| S1 | **BLOCKED** | IA-02 archive-comparison failure loss; IA-14 displayed-pixel/replay mismatch and restoration; IA-15 periodicity method mismatch. The viewing acquisition documentation also needs its stated boundary corrected. |
| S2 | **BLOCKED** | IA-13 false FAIL from retarget coverage/incomplete inputs; IA-16 missing required full-override clip acquisition and S2-02/04 evidence dependency. The supplied shared S1 comparison/combined helpers also inherit the applicable IA-02/14 defects. |

No new Critical or Minor finding was established in this phase. The findings below are **Important, blocking**. Root has accepted IA-02, IA-13, IA-14 and IA-15 for repair. Root is routing IA-16 acquisition/dependency repair separately from the broader viewing clarification. Author-reported adjacent clip-clock and sparse-baseline-peak cases are being handled separately; they have not been represented here as independently reproduced conclusions. They must enter the next exact repaired assessment.

## Important findings

### IA-02 recurrence — direct archived comparison discards already admitted failures

**Locations:** `tools/qa/r003b_s1_compare.cjs:91–107`, `:123–131`; `tools/qa/r003b_s1_analysis.cjs`, `moonContribution`'s frame validation/aggregation path. The comparator SHA-256 is `2e70a44849ac885442e0c9073b85f7735304e9b3d25dd1f2bf638ac1d0f7e2ba` in both subjects.

The live collector has early callbacks, but direct/reused archive comparison still validates later artifacts before publishing already conclusive observations. `verifyMoonOpacity` reads all seven arms and all records before returning a role result. `compareRegistration` requires the later discriminator and validates normal-frame siblings before classifying the already admitted feature shift. An ordinary missing file therefore throws out of the comparison without a required failure checkpoint.

The exact comparator and custody helpers produced four retained controls:

| Input | Observed result |
|---|---|
| First admitted stellar pair alone proves a leak | FAIL and a checkpoint, as expected |
| Add a later pair and remove only its `off.f64` | ENOENT; `recordedRows: []`; the preceding admitted FAIL is lost |
| On/repeat/off of the first pair independently proves FAIL; its later `challenge.f64` is missing | ENOENT; no checkpoint for the independently admitted failure |
| Valid calibrated Sun shift exceeds both x/y field envelopes; later mutant is missing | `missing discriminator capture`; no checkpoint for the existing field failure |
| Pure aggregate receives a conclusive failed frame followed by `{on:null}` | Throws `missing or invalid on` instead of retaining the failed aggregate observation |

**Consequence:** a supported direct/reused comparison can report only incomplete work after it already possessed a required failure. This violates monotonic failure authority under ordinary missing/stale artifacts; no malicious forgery is involved.

**Needed fix:** use the same acquisition → admission/adjudication → synchronous failure checkpoint → later input/persistence boundary throughout the archive comparison and its inner aggregators. A later unavailable arm or sibling may withhold completion/PASS, but must not erase an independently admitted failure. Role, feature and per-arm proof must retain its own identity and custody admission.

**Reproducer:** `independent-final-moon-comparison-failure-probe.cjs`; receipt `independent-final-probes/moon-comparison-failure-result.json`. It uses the actual comparator, archived files and fixture helpers with the test runner stubbed out. It does not run a suite or browser.

### IA-13 — retarget classifier turns coverage limits and missing completion into FAIL

**Location:** `tools/qa/r003b_s2_native.cjs:88–94`, `assessRetarget`.

The classifier collapses every `continued.verdict !== 'PASS'` into FAIL even when no continuity or registration violation was observed. A complete, smooth 3.75-second trace with zero discontinuity and zero anchor error passes at 60 Hz. The same exact trajectory with 50 ms observations is INCONCLUSIVE in `assessRegistration` because rendered-frame coverage is unproved, but becomes FAIL in `assessRetarget`. Setting `completed:false` changes the registration result to NOT RUN, yet retarget still returns FAIL. A real 2 px violation correctly remains FAIL even with those gaps.

**Consequence:** the campaign checkpoints a required S2-03/04 failure for an acquisition limitation or unfinished trace. This is a wrong verdict for supported sparse/interrupted evidence, separate from the native product's actual behavior.

**Needed fix:** preserve the child classifier's NOT RUN/INCONCLUSIVE status unless independently admitted continuity, initial alignment or subsequent registration evidence actually establishes FAIL. A known failure must dominate later incomplete siblings. Do not convert missing geometry into an exception that loses already conclusive measurements.

**Reproducer:** `independent-final-retarget-admission-probe.cjs`; receipt `independent-final-probes/retarget-admission-result.json`. Four exact-helper controls distinguish healthy, slow, incomplete and actually violated cases.

### IA-14 — Moon absence uses replacement replay pixels and does not restore entered pixels

**Locations:** `tools/qa/r003b_s1_capture.cjs:122–154`, especially `:146–153`; `tools/qa/r003b_s1_compare.cjs:97–104`.

The assay forces fresh recomposition for `on`, `repeat`, `off` and the challenge arms. Its “restore” is another recomposition from the adopted source. The normal capture link binds identity, time and an artifact reference, but does not prove that the actual entered Moon canvas bytes equal replay `on`. Thus the diagnostic can replace a displayed defect before measuring it and restore the recomputed picture instead of the picture that entered the assay.

A source-grounded probe executes the unchanged product Moon presenter, encoder and cloud transfer through bounded DOM/canvas doubles. Healthy integral and quarter-pixel placement are admitted; a planted 10% opacity leak is rejected. When a 7-code pixel is planted directly into the actual displayed Moon canvas immediately before the probe, `normalMatchesOn` becomes false, the replay removes it, the reported restore matches the recomputed original, and the absence result nevertheless returns PASS.

**Consequence:** absence in the actual displayed image is inferred from a replay that repaired or replaced the entered image. This does not assert that every bright pixel is a star; it proves that replay absence has not established absence in the image under test. It also breaks the diagnostic restoration promise.

**Needed fix:** retain and verify actual entered canvas bytes, bind absence authority to agreement with the replay-on image under the admitted source/frame identity, and restore the exact entered bytes. A mismatch cannot grant absence PASS. Independently admitted encoded stellar contribution must still checkpoint FAIL even if binding or restoration is subsequently incomplete.

**Reproducer:** `independent-final-moon-presenter-probe.cjs`; receipt `independent-final-probes/moon-presenter-result.json`. The defect control edits only the external probe's actual canvas; no repository or product file was edited.

### IA-15 — filed periodicity statistic was changed without a documented semantic transfer

**Locations:** `tools/qa/r003b_s1_analysis.cjs:141`; `tools/qa/r003b_s1_campaign.cjs:45,92–95`; `tests/r003b-s1-instruments.test.cjs:57`; `docs/state-contracts/R003B-S1.md:363`. Filed authority: issue125 S1-11 and exact donor `3851194a5bc7c2e358ae4c14be100b4d0f927d59:tools/qa/r003b_s1_periodicity.py`.

The historical script uses `scipy.ndimage.gaussian_filter(c,3)` with its reflect boundary and truncate4/radius12 kernel, trims four pixels, and reports residual standard deviation and Hann axis amplitudes rounded to three decimals. Current Node `periodicity` uses radius9 with clamped/nearest boundaries and unrounded output. The crop geometry and basic sigma/Hann idea are the same, but the statistic is not. Current contract text does not disclose or justify the change. The retained registered control proves one planted 8 px sinusoid, not equivalence at crop boundaries or the small control envelopes.

The exact historical `analyse` and exact current Node helper were run on 16 tiny 8-bit crops at the filed 48×57 and 180×26 dimensions. For a smooth 180×26 vertical ramp, historical residualStd is 0.451 and current residualStd is 0.3546228997, a difference of 0.0963771 grey levels. A 48×57 quadratic crop differs by 0.0157366. A three-crop synthetic baseline/control/candidate comparison also changes from historical FAIL to current PASS. These controls establish an instrument difference, not a measured browser artifact or its cause.

**Needed fix:** preserve the filed donor statistic in the Node transfer, explicitly document the transfer, and add source-reference controls covering ramps, boundaries and axis spectra/rounding. Root has chosen this repair; no owner amendment or relaxed threshold is inferred. Historical values must not be compared as though both algorithms measured the same quantity.

**Reproducer:** `independent-final-periodicity-probe.py`; receipt `independent-final-probes/periodicity-result.json`. The script reads the exact donor through `git show`, executes its analysis functions, and invokes the frozen Node helper. Run with `OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1` to keep the small probe bounded. The first probe assembly passed Python Infinity in a JSON payload for a flat diagnostic; that test-harness serialization attempt failed before comparison. The retained successful receipt uses only finite image data as Node input and is the reported comparison.

### IA-16 — required natural full-override clips and row dependencies are missing

**Locations:** `tools/qa/r003b_s2_campaign.cjs:19,28,68–80,180–186`; issue125 body S2-02/04/10; `docs/state-contracts/R003B-viewing-pack-proposed.md:3–6,16–19,40–44,52–54`; `docs/state-contracts/R003B-S1.md:313–317`; `docs/state-contracts/R003B-windows-campaign-runbook.md:198–214,289–294`.

The twelve S2-10 cells acquire natural-return normal/reduced halo and sundogs clips across three engines, with **baseline and candidate only**. The filed S2-10 population itself names those two roles. Separately, the proposed common viewing pack promises baseline A, repeated baseline A2 and candidate B; A2 clip acquisition is absent. My first phase wording incorrectly said these clip cells already acquired control; the actual loop at campaign:183 proves otherwise. This report corrects that statement.

This is more than a wording gap. Filed S2-02 requires trace plus clip, and S2-04 explicitly includes OS reduced motion **and `motion=full`**, again with trace plus clip. Current synthetic/natural/retarget traces include full-override mode, but clip inventory:28 excludes it. Clip cells map only S2-10, so S2-02/04 can independently report PASS while the required clip evidence is missing or unqualified. Merely adding the mode to enumeration would also fail: clipCell's explicit hash override at:183 drops the `motion=full` flag created by `overrides()`.

**Needed fix:** prepare natural full-override clip acquisition in the existing synchronized/custodied route, retain the actual full-override stimulus, and make S2-02/04 depend on their qualifying clip evidence. Keep acquisition sufficiency separate from S2-10's OWNER viewing result. Add the promised A2 repeated-baseline role to the acquisition route instead of claiming it is already present. The required modes/roles/row relationships need bounded inventory and actual-caller controls, with known failure checkpointing before later role/capture/cleanup work.

The body does not expressly require a distinct clip for every synthetic or retarget trace. Those supplemental clip types, and the whole-scene 15–60 second watches plus 5m/15m/60m/day deltas, come from the broader proposed viewing/AGENTS preparation. For those remaining assets, distinguish driver output from the concrete external/shared acquisition route and keep observation pending. The frozen viewing introduction's all-assets statement and S1's reference to an external synchronized-capture recipe need correction. An “external” label cannot substitute for preparing the already filed S2-02/04 clip dependency. The five sequential judges and separate physical/experiential/owner verdicts remain correctly identified.

This finding was verified by exact source/body reread after root asked the precise mode, role and row-dependency question. No browser execution is needed to establish the missing preparation.

## Repairs with bounded positive evidence

These findings do not erase earlier improvements. The following conclusions are supported by exact source reads or narrowly replayed controls:

- **Common ownership/recovery:** the final common helper remains byte-identical to independently exercised `8428bff` (`dba246584cc1defb3c6aa4e33cc5f98197e57076e78fb9e81b71a939e995e1c0`). The previous real quick-parent-crash → orphan late FAIL → healthy retry retained FAIL, waited for kernel ownership, and sealed terminal evidence. Busy unrelated ownership remained UNVERIFIED without signaling the holder. Delayed-worker, reserved-file, terminal/content and artifact tamper controls refused invalid custody. These are bounded Linux results, not Windows named-pipe or every CLI-path certification.
- **Gate C and fixtures:** per-optic display/visibility/direct/effective opacity, required scene stimulus, its own rejected centre-screen mutant and FAIL precedence are present. Actual Firefox launch preferences enter the fixture identity; valid UTC aliases are canonicalized. Earlier controlled launch/fixture and combined early-callback results remain applicable to the unchanged helpers.
- **IA-11/12 source admission:** the exact final helper admits the intended joined product bytes and equivalent transition order, refuses main's missing S2 authority, and refuses a later effective S1 geometry override. The parser follows the supported bounded CSS/builder grammar, including units, ordering, relevant cascade and local sheets. Receipt: `independent-final-probes/source-admission-probe-result.json`. This is source admission only.
- **S1 observation architecture:** live captured bytes are admitted and adjudicated synchronously before later writes/cleanup; row dependencies preserve actual S1-02/03/06 failures in S1-12. Geometry, weather, handoff, performance and scintillation acquisition families were read. Calibrated rect-derived field checks replaced the earlier broad ≤1px allowance. The literal Moon field conflict and unmeasured canvas-horizon requirement remain explicitly unresolved; the DOM reference is not presented as canvas-pixel evidence.
- **Moon numerical admission:** the exact presenter at integral and 0.25px placement passes under the source-derived unit-coverage/transparent-cloud binary64 model; the actual encoder remains the byte oracle. The planted 10% leak fails. The earlier roundoff refusal is repaired for these controls. This result does not resolve IA-14's displayed-pixel binding.
- **S2 inner publication:** the previous three demonstrated loss windows are repaired in the exact replay. A failed fit survives later missing or unpublished sibling data; natural fitting checkpoints before pixel transfer, next-sample and cleanup faults; a received standalone failed fit survives the next browser operation failing. Receipt: `independent-final-probes/s2-failure-boundary-result.json`. The actual collector functions and publication helper ran with bounded transport doubles. No native rendering was simulated as evidence.
- **S2 observer and timing architecture:** exact accepted-object/published-write binding, initial context handling, unchanged compose, fresh accepted-and-painted same-UTC frames, supersession, write failure and descriptor restoration were reviewed in the prior source-grounded lifecycle phase. Current source preserves the binding design. Target adoption is read from the actual writer observer rather than the sampler's start. Both baseline and candidate frozen controls are present. Missing Chromium style trace remains an explicit limit. Streamed clip marker decoding checkpoints conclusive failures before later decoder/hash/artifact work. The newly identified IA-13 and separately routed adjacent admission cases still require repair.

## Source, contracts, registry and historical donor

The main-to-candidate product diff remains bounded. S1 changes the two generator canvas rules to `inset:-1px` and `calc(100% + 2px)` and regenerated outputs. S1's authored native source and generated `index.html` remain identical to main. S2 changes the typed anchor initial values to the unchanged body's 24px/14px fallback, both anchor transition definitions to the body's 2.4s ease, and both anchor writes to the exact rounded body pixel strings. No new product timer, rAF loop, body-motion definition, markup/light-group wrapper, scientific source or optical gate was introduced.

Exact static receipt `independent-final-probes/static-source-scope.json` confirms both identities; no `v1/`, `moon/src/` or `real-sky/core/` change; unchanged `AGENTS.md`; and the same 15,044-byte protected Moon material span with SHA-256 `ff065aad9ebce2d31c34c9983c860d4e8137951bcf700e8cda253cc58bfc90ea`. S2's changed `moon/BUILD.json` entry is the generated authored-input digest, not a Moon scientific-source edit.

The S2 exact source/entry/delegated-body/legacy-structural rebindings were read semantically, with their retained failing controls and historical admission entries. The percentage-format assertion is replaced by exact equality to both body target strings, retaining the 20.0px x value, final-writer and transmittance checks. Startup's original key/input comparisons are retained and strengthened with both anchor equalities. The protected-material pin is unchanged. `prepareRollback` prepares the complete pinned-parent authored source, including both percentage writes, defaults and transitions; it requires the exact current source digest, refuses an existing destination and verifies readback. Rebuild and full requalification remain required after applying it.

Population changes only add R003B tests, imported modules and explicit native/rollback recipes. No original native test, command, declaration or expected-failure ledger entry is removed. Registry changes are PROPOSED annotations only; shipped-state facts, acceptance codes and counts are not rewritten. Closure and portfolio text remain drafts with actual terminal-identity/owner/delivery placeholders. The evidence README distinguishes retained historical RED/incomplete runs, redactions, unaltered terminal whitespace and unrun gates; it does not claim that historical receipts certify these heads.

Issue body §8's separate historical-donor review was completed and retained in `independent-assessment.md`: exact donor commit `3851194a5bc7c2e358ae4c14be100b4d0f927d59`, tree `903d0cf748f2fc021f338ee2b696b10321cc0fe7`, parent `f14dc5ea8a5e83e06c5ccbfe3672aaef3272f026`, historical base `516d8cc8a79ff2b4e3f24fd77f00d962d28278c9`. Its source, contract and diff support it as the narrow historical generator donor. Its old capture/control/corner/shadow/identity/clock limitations do not establish current native acceptance. The present periodicity finding uses the donor as the filed instrument definition, not as current browser evidence. No old crop, native measurement or provisional owner response is promoted to current qualification.

## Methods and exact checks run in this whole-candidate phase

Read the immutable changed product/docs/tests and all common, combined, S1 acquisition/analysis/comparison/campaign, S2 publication/native/aureole/clip/campaign/source-admission/rollback paths relevant to the filed rows and earlier findings. Read the current runbook, owner decisions, viewing pack, closure/reconciliation/pin and evidence-boundary documents. Read root's test-ownership correction and retained receipt boundaries. Source reads used exact commit blobs after authors resumed edits.

Independently executed only these small external behavioral probes in this phase:

1. `independent-final-source-admission-probe.cjs` — intended/equivalent-source admission and main/later-override refusal.
2. `independent-final-moon-comparison-failure-probe.cjs` — existing failed observation followed by missing same-pair/later-pair/mutant inputs; pure aggregate failure preservation.
3. `independent-final-retarget-admission-probe.cjs` — healthy, sparse, incomplete and actual-violation retarget classification.
4. `independent-final-moon-presenter-probe.cjs` — actual unchanged presenter/encoder; integral/fractional geometry, source leak and planted entered-canvas pixel controls.
5. `independent-final-s2-failure-boundary-probe.cjs` — old three failure-window controls plus distinct pixel/sibling/cleanup boundaries; all expected failure-retention results observed.
6. `independent-final-periodicity-probe.py` — 16 tiny source-reference crop comparisons and the retained comparison reversal.
7. A static exact-blob digest/population/protected-span comparison, retained as `static-source-scope.json`.

The root's full focused runs are not called independent reviewer reruns. Prior registered and real lifecycle probe counts are preserved in their own exact-head phases; this report carries forward only unchanged-source conclusions with their stated bounds. No full focused sweep was duplicated, and no heavy tests were launched.

## Pending gates and deliberately excluded judgments

**HOST / LOCAL / HOSTED:** the full baseline run stopped at 84 of 88 commands, with retained SIGKILL/resource evidence and setup failures. Stable allocation has not been established. Exact fixture restoration, unchanged V1 bounded PASS, isolated two-build receipts and focused PASS counts do not replace a fresh complete post-commit J1/local population and hosted qualification. No full-run PASS is claimed.

**NATIVE:** actual Windows Chromium/Firefox/WebKit interpolation, capture cadence, compose pixels, backend/glass behavior, process cleanup/named-pipe lifecycle, all campaign cells, combined-tree rerun and clip custody remain unobserved here. Source/VM/transport doubles cannot substitute for these observations. The literal filed Moon field and actual canvas-horizon gap require the stated owner measurement/reference resolution if contradicted, without relabeling a DOM invariant as a pixel test.

**OWNER / DELIVERY:** at least five sequential judges, physical and experiential verdicts, D-S1, D-S2-RM, qualifying clips, any explicitly bounded amendment/disposition, approved separate merges, later-slice combined rerun, hosted/main/Pages success, identical served-byte readback, actual certificates and registry/portfolio terminal updates remain pending. Decline/defer is not counted as delivered success.

Excluded from code-defect claims: malicious rewriting of every hash/seal/manifest; arbitrary unsupported CSS grammar beyond the helper's stated source admission; catastrophic external disk/kernel corruption without a supported reproducible defect; real native pixel/appearance/performance claims from offline doubles; and dirty or future author repairs. These exclusions do not cover ordinary missing files, valid supported CSS/UTC syntax, interrupted workers, stale identity, actual entered pixel mismatches or acquisition limits—the demonstrated cases above are in scope.

**Next qualification boundary:** inspect the new exact commits/trees, verify the repairs against these retained controls and the adjacent owned admission findings, and issue a new bounded whole-candidate disposition. This blocked report must remain historical even if later repairs pass.

