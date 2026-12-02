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
