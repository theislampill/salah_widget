# R002F round 8 presentation countermeasures — proposed candidate design

Refs #96. This is an implementation design under the owner's round 8 offline commission, not an accepted visual policy, criterion amendment or closure record. No browser or Windows observation is supplied here.

## Why this work is required

The shared execution block directs the executor to build the recommended option where later work depends on an owner decision. The initial decision sheet recommended repairing long-decode cloud disappearance and held stars, but proposed capture-first sequencing. That sequencing was not an owner exemption from bounded offline engineering. The source review found actionable mechanisms; they are addressed before final qualification. The earlier capture-first proposal and its limited offline-duty inventory remain historical, not evidence that these product obligations were satisfied.

Three source behaviors require distinct countermeasures:

1. `NativeDisplayedSky.pair()` returns full old cloud coverage until the original five-second pair deadline, then zero coverage and a clear Sun mask in one step.
2. An old-job waiting offer returns the committed stellar plane before requesting fresh stellar preparation. Even with a current atmospheric target, a delayed display-worker reply can block newer light already available from that producer. The prepared campaign delays the actual display-worker `prepare` message by 3500 ms; renaming the message or starting the same delayed work earlier is insufficient.
3. A restored bright preview can omit diffuse starlight. The next refined producer's complete diffuse contribution is installed immediately, including at gas weight zero or a same-weather handover that does not start a gas ease.

## Authority and alternatives

The recommendation is to repair these behaviors within the current display owner and existing producers. The owner has authorized building the recommended candidate; the following mechanism choices are the executor's proposals, not owner acceptance of their visible results.

Retaining the behavior and describing it as accepted is unavailable without an explicit owner amendment. Extending the five-second pair deadline, relaxing factual validity or the stellar watermark would violate the present constraints. A second rendering owner, synchronous full-catalogue fallback or new provider timer would expand the architecture unnecessarily. The chosen design reuses current sources, flat records and existing presentation opportunities. All concrete duration and visual-acceptance questions remain on the owner sheet.

## A. Paired cloud withdrawal and recovery

Keep one immutable base cloud RGBA snapshot and one flat, already-decoded obstruction resource. Keep its original capture time and fixed deadline. In full motion, use the existing three-second easing parameter to withdraw its contribution within the final three seconds before that deadline. Late first retention or hidden expiry never moves the deadline; if there is no remaining presentation opportunity, truthful clearing takes precedence over a fabricated smoothness claim. Reduced motion retains its existing withdrawal policy.

The shared display owner commits a separate contribution weight `w`, between zero and one. Cloud alpha is evaluated as `w * alpha`; Sun transmission is `1 - w + w * T`. A uniform alpha `(1-w)` gradient over the already decoded transmission mask supplies the source-over mask operator without a new image decode. This follows [CSS Masking Level 1 section 7.8](https://www.w3.org/TR/css-masking-1/#the-mask-composite), which defines the default `add` operator as source-over. Browser implementation and compositor pairing remain unobserved.

The same weight must reach both foreground operators, Sun CSS, the selected-cloud Moon join, both active scintillation patch paths and diagnostic mean/maximum alpha. Preserve ordinary weight-one arithmetic. Never repeatedly quantize or attenuate an already attenuated byte snapshot, wrap a prior derived resource into another resource, or confuse attenuated alpha with a fresh base capture in `pairForCapture()`.

Native scalar receipts and contribution weight are distinct inputs to the actual composed appearance. Do not pretend that multiplying a layer-coverage scalar is equivalent to multiplying final painted alpha: coverage also affects geometry and density. A held pair may acknowledge only its original base receipt, together with the separately committed contribution. It must not acknowledge an unpainted successor or renew capture age. Recovery starts from the last successfully published contribution, including after a failed write; a fresh resource cannot snap it to full strength. The existing scene, generation, receipt, lifetime and final-write fences remain binding. At the original deadline the old nonclear pair is inadmissible and the matched clear contribution is exact.

## B. Current stellar progression during preparation

Use the existing dedicated display worker while the atmospheric producer is pending. A waiting request supplies a real current job and the held gas at its original UTC; it does not select outgoing diffuse as current. Its metadata must distinguish waiting from an atmospheric ease so that merely publishing stars cannot start or finish the latter. Keep one active and one latest pending request, the original lease/gas-age bounds and epoch/revision fences.

While the display RPC itself is delayed, use a genuinely newer, compatible stellar plane already produced by an admitted atmospheric producer when available. Rejoin its actual unblended light with the held gas, carrying its true sample UTC, quality, source positions, physical state and extinction. This does not sample a catalogue on the UI thread and must not re-date either the stars or held gas. The transient use of producer extinction rather than the ideal eased-atmosphere extinction is disclosed and requires native physical/experiential review.

Advancing the stellar watermark must not starve gas convergence. A current-revision worker response whose gas is usable but whose stars are behind the watermark may contribute its gas only after a valid join with the newest admissible producer stellar plane. The worker's older stellar plane cannot publish. Repeated 3500 ms delays must exercise this split and actual convergence, without lowering the watermark or withholding newer stars to manufacture acceptance.

If neither producer supplies newer admitted light, the implementation cannot manufacture new celestial state. Preserve actual age/provenance and the existing expiry/degradation route; claim no universal continuity through arbitrary worker or renderer failure. A repeated bright-catalogue UI fallback is not silently introduced: it can create catalogue-quality changes, cost and watermark starvation.

### B implementation boundary

The candidate implements the two routes in `NativeDisplayedSky` and the bounded,
already-produced component join in `real-sky/native-display-light.mjs`. The
current gas target, stellar sample and diffuse producer may have different UTCs;
the display metadata discloses them separately. A compatible gas goal is retained
only while preparation is outstanding, within the original gas-age and current-job
bounds. Settled failure, scene/optical changes and ordinary adoption after
convergence keep their existing routes. The restoring bright preview reports its
own actual quality instead of inheriting a preceding full-catalogue label.

`tests/r002f-closure-current-stellar.cjs` exercises actual physical-producer arrays
and real display-worker-thread output, including repeated 3500 ms transport delay,
source positions/bytes, current-only diffuse, original-age expiry, scene reset and
six behavioral defect controls. Its delayed schedule can keep gas at weight zero
until a later weight-one response arrives: this control establishes convergence
and current stellar light, **not smooth gas motion under that delay**. The bounded
join also performs measurable full-card UI composition; its Node timings do not
qualify native responsiveness. Temporary producer extinction, physical/experiential
coherence, native timing and owner viewing remain open acceptance observations.

## C. Current-only diffuse appearance

Use a separate, disclosed presentation gain for the current producer's diffuse plane. Keep the physical plane and its producing UTC immutable. Never select an outgoing diffuse image as a transition source, scale the physical plane in place or treat a presentation gain as new physical authority.

The gain must be owned and committed independently of gas weight because same-weather preview/refined handovers can bypass gas easing. It begins from the actually displayed contribution, respects lifecycle and reduced motion, and does not restart on every numerical producer. Every encoded tail, calendar/Moon cutout and scintillation patch consumes the same presented contribution. Weight one preserves ordinary bytes; current physical provenance remains inspectable separately from the presentation operator. Exact duration, scene coherence and the improvement itself remain subject to native viewing.

The implemented trigger is specifically a committed restoring preview that omits diffuse after a prior presentation. A merely offered preview and ordinary cold startup do not establish that omission. One independent pending gain remains latched until the matching publication succeeds; success acknowledges its elapsed progress and starts the next interval. Failed publication and hidden time cannot invisibly consume the remaining return. Target revisions do not restart it. A later actually committed omission establishes a new zero origin, while reduced motion or an incompatible scene selects current light immediately under the existing fences. Current producer light can be rejoined with this gain while the display RPC is pending. This does not claim smoothness when the UI has no presentation opportunities.

Independent source review reproduced a post-completion failure in the first C commit: an outstanding current-revision zero-gain response could restore that old contribution after arrival had reached one. The correction makes inactive diffuse presentation exactly one in both current-producer joining and final normalization, and rejects unowned fractional light at the final admission fence. The registered late-reply control exercises advancing producers and a repeatedly offered producer, checks actual encoded light, and separately discriminates the final fence. The earlier 28-control PASS retains its exact limited subject; it did not cover this path. The expanded instrument has 15 behavior controls and 15 actual child mutants, with fresh qualification required on every later changed subject.

The raw diffuse plane and its actual producing UTC remain separate. Calendar regional/full operators, both scintillation paths, device-resolution lunar detail and the initial head lunar compositor consume the same disclosed gain. Lunar detail includes it in the light-composition cache key; material sampling and projection are unchanged. The head path ordinarily has gain one; its default bytes remain the control. Source fixtures and seeded defects establish these operator and publication properties only, not native visual or frame-budget acceptance.

## D. Delayed gas interpolation — additional bounded countermeasure

The B source control with repeated 3500 ms display-RPC delays observed current stars and eventual gas convergence, but gas weight remained zero until a late weight-one result. That observation does not discharge temporal coherence. A native clip may assess the visible consequence; it cannot establish intermediate states absent from the source trace. The earlier worker-only gas design and B implementation boundary are explicitly superseded for this additional proposed countermeasure. Historical L-CPU observations keep their original subjects; full-catalogue work must still remain off the UI thread.

Factor the exact existing display-engine gas/exposure operator into one reusable authored helper, without changing vendored or copied scientific sources. Reuse only flattened, already admitted from/to gas endpoints and actual current stellar/diffuse arrays in the existing display owner. Preserve exact endpoint arithmetic, exposure and optical interpolation, original oldest gas UTC and the 30-second age fence, scene/mode/currentness checks, and ordinary settled bytes. Keep one bounded cache, with no retained frame ancestry or synchronous catalogue/physical sampling. Delayed worker replies must not regress an already displayed gas contribution. Progress must be acknowledged by actual successful publication, with pending intentions kept stable through refused writes.

This is additional bounded UI composition, not preservation of the old worker-only gas mechanism. Its measured cost and native frame/physical/experiential judgments must be disclosed. Required offline controls are intermediate actual gas and encoded light before the delayed RPC completes, exact shared-operator parity, current-only light/provenance, numerical retargeting, failed publication, hidden/resume, reduced motion, age expiry and cache disposal, with behavioral mutants. Implementation and qualification are pending at this design revision; no gas-step repair or acceptance is claimed here.

## Implementation and qualification sequence

1. Commit this explicit design and extend the existing plan; keep all original acceptance atoms and statuses unchanged.
2. Implement A with source-only behavioral RED, current GREEN and paired-mask/foreground/Moon/scintillation/recovery mutants. Register new instruments in their introducing commit.
3. Implement B with real worker/producer light at distinct accepted UTCs, actual pixel/position checks, repeated-delay convergence and timestamp/plane/provenance mutants.
4. Implement C with current-only physical/presented-plane separation, same-weather handover, interrupted/lifecycle paths and all-consumer gain discriminators.
5. Inventory every changed assertion and source owner. Rebuild canonically twice, discover invalidated pins through the registered commands, and rebind exact generated identities. Preserve the protected native Moon material section; list any separate selected-cloud adapter changes for owner review.
6. Obtain independent exact-candidate assessment and run the complete registered Linux population and required build/V1/pin gates. Earlier focused successes and incomplete full attempts retain their original subjects.
7. Update campaign observations and viewing specifications for the repaired candidate, retaining original/main/182/186 controls. No native cell is marked run here. Carry every remaining owner, Windows/hosted, native, historical-custody, delivery and accepted-record duty.

This design does not itself demonstrate that the countermeasures work. Actual implementation, failed controls, passing controls, independent findings and final population results must be recorded separately.

## D implementation successor — unified publication intent and actual component provenance

This section succeeds the proposed D mechanism above. It records the privately qualified implementation freeze, not issue acceptance or a completed registered/native qualification. The introducing source commit and finalized evidence-package locator must be bound in the evidence record after integration. The exact source overlay is identified by manifest SHA-256 `04977a7751d75a4611b172a21c8ad74ef36d79d94b9ae934e131b130180fd383`; it includes the new instrument and its registration in the same proposed change. Historical worker-only gas prose and B's observed late gas step retain their original subjects.

### One gas intention, one actual stellar tuple

`native-display-gas.mjs` factors the existing display-engine gas/exposure operation into one authored pure operator used by both the worker and displayed-state owner. The UI joins flat already-admitted endpoints with actual produced light; it does no full-catalogue projection or physical sampling. Ordinary settled producer objects and bytes retain their existing path. The cache holds one flat endpoint pair and result, with no frame ancestry, and clears under the existing lifecycle.

One policy selects ease, held or terminal data before fast returns. Every active/terminal output uses the same issued epoch/revision/from-to intention, final tuple guard and successful-commit acknowledgement. A failed write keeps its pending intention without spending hidden elapsed time. Retargeting starts from the last actually displayed gas/exposure and retains the oldest contributing UTC until that contribution is removed. Mode/scene/currentness and the original 30-second gas bound remain. Completed progress remains fenced after in-flight work and the ease clear, so a late worker cannot restore earlier gas. A no-complete-target wait still holds its actual gas while independently produced current stars may advance; no outgoing diffuse is relabelled current.

Logical/requested jobs and actual stellar producers are separate. The committed `record.stellar` tuple contains actual identity, UTC, quality, plane, source positions, physical/optical metadata and producing kind. The owner issues it only at actual producer boundaries and carries it unchanged through gas joins, holds, C wrapping, reprojects and commits. Current-donor selection and the final guard use that tuple, never a wrapper's logical job. Independently current diffuse keeps its own physical plane and source UTC.

The worker retains the actual identity when its existing numerical cache computes a sample. The receiver retains the complete immutable sample tuple; the same sample ID cannot change identity, UTC, quality, positions, physical state, optics, draw count or plane, even when marked `stellarChanged` or received for a superseded request. Validation precedes cache replacement. Missing identity remains unknown and cannot grant current-donor authority. The next actual sample under the unchanged numerical cache keys/cadence can restore known provenance; no extra sampling is forced.

The preview owner exposes its already-produced bright tuple through its existing `preparedFields` owner. Its two existing host calls explicitly transfer that tuple to whichever shared display owner was constructed first. This avoids assuming visibility into another bundle's private map. Missing, mismatched or unprepared tuples confer no inferred currentness. The accessor introduces no sampling, clock, new global control or raster arithmetic.

### Three actual admission-family failures and recurrence decision

The initial gas-step RED is distinct from these implementation-family failures. All failed outputs and preceding scoped successes remain retained; no earlier green result supersedes a later discovered failure.

| Actual retained RED | Observed cause | Disposition |
|---|---|---|
| `combined-fault-red` | A restoring diffuse wrapper made a valid worker-error target fail an object-identity escape path. | Replaced per-path admission exceptions with the common gas policy/intent/guard. |
| `advancing-red` | Advancing mode is outside the native identity, so a same-frame fast return retained an invalid fractional intention. | Evaluate mode/policy before ordinary/same-frame returns; use the same terminal intention. |
| `donor-provenance-red` | After a hold committed under a new logical job, its old-weather stars were incorrectly promoted into a current donor. | Product editing stopped at the third recurrence. Root and independent C review approved the actual component-tuple redesign before implementation resumed. The unchanged original RED must also be replayed independently against the exact final candidate. |

### Exact assertion and fixture dispositions

The full 17-row machine-readable inventory is SHA-256 `a1d7021f4e5a9ae7e6be80fb9636f783c1cb5fa08e45c0bf55ad5fac0f09f78e`. These are mechanism successors, not acceptance concessions.

| Inventory ID | Exact disposition |
|---|---|
| D-SCOPE-01 | Extract one existing gas operator; keep the independent pre-refactor engine oracle and full-catalogue worker boundary. |
| D-RECURRENCE-02 | Bind actual stellar data independently of logical jobs; preserve the third RED and reviewed stop/restart decision. |
| D-CACHE-03 | Retain and validate the complete actual sample tuple, including superseded/changed replies and unknown-source recovery. |
| D-PREVIEW-04 | Transfer the real tuple explicitly; exercise two distinct module instances, both owner construction orders and actual host function. |
| B-GAS-05 | With a complete target, require intermediate actual gas and commit-started progress. The no-target B-WAIT unchanged-gas obligation remains. |
| B-LATE-06 | Observe transport separately from admission. Replace the two obsolete worker-starvation seeds with missing available stars/gas progress; do not count obsolete seeds killed. |
| B-PROVENANCE-07 | Move retag/origin/frozen-diffuse mutations to their current descriptor/operator sites, retaining behavioral discrimination. |
| B-RESTORE-08 | Compare restoring optics/positions/UTC/quality to the actual normalized bright sample, not the caller's atmosphere object reference. |
| C-FIXTURE-09 | Existing 1×1 synthetic component producers explicitly declare controlled tuples; they claim no actual catalogue or native evidence. |
| C-LATE-10 | Keep the fixed-producer current-revision reply control; permit truthful revision rejection after a newer producer retires it, retaining gain1/bytes/UTC/publication checks. |
| C-FENCE-11 | Isolate the diffuse guard using current gas and stellar tuples, explicitly proving the independent gas fence is satisfied. |
| C-MUTANTS-12 | Retarget wrapper/gain mutation sites; require actual issued-intent publication and monotonic arrival rather than setup failures. |
| OWNER-GAS-13 | Compare handover/retarget to the actual committed field, replacing arbitrary fake worker gas 4/5 expectations. Keep exact target 9 and original clock and lifetime assertions. |
| OWNER-MUTANT-14 | The same re-date seed may fail either original-contribution removal or exact target source UTC; both remain mandatory. |
| STELLAR-FINAL-15 | Reproject the issued final gas intention; complete gas before the isolated stellar-expiry observation, explicitly proving gas currentness. Final stellar guards remain after gas completion. |
| FIXTURE-IDENTITY-16 | Controlled host/worker adapters explicitly label their fixture identities/UTC/quality; actual owners remain the tested implementation. |
| REGISTRATION-17 | Add separate `r002f-closure-gas`, its helper inputs and pinned `HISTORY_INPUTS` in the introducing commit; no expected-failure ledger change. |

### Observed offline scope and remaining native cost

The exact named instrument `node --test --test-reporter=tap --test-concurrency=1 tests/r002f-closure-gas.cjs` passed 27/27 (17 behavioral/contract groups and 10 deliberate-defect groups), producer exit 0, with unchanged inputs. Its command wall duration was 121.937 seconds. This is a scoped author observation, not the registered population verdict or independent acceptance.

The 42 full-card numerical/encoded comparisons use the exact pre-refactor engine at `6f33b547fb6447434920f65ed0b6433d39ed12b2:real-sky/native-display-engine.mjs`, SHA-256 `ad4d6a7e44a2a70edd7d0a295b68c22d0b7c9285a9366180283e97f7ed1ffd1c`, retrieved from Git without a current-engine fallback. Thirty receiver-conflict variants discriminate tuple substitution. Actual renderer/worker arrays and source positions underpin the delayed/currentness cases; controlled component fixtures remain separately labelled.

The delay case uses a real Node worker with a 3500 ms **controlled elapsed transport schedule**, not measured wall RPC latency. Five distinct intermediate numerical and encoded gas states were committed before any delayed prepare or response was released. The active traced loop after fixture preparation lasted 3.621 seconds. Its observed maximum offer-and-commit cost was 116.761 ms; the maximum sampled gas-operator cost was 19.085 ms and light join 95.206 ms. The single endpoint-pair preparation cost 19.537 ms; the trace contained seven gas samples and seven light joins. These are Node observations, not native frame-budget PASS. Browser CPU/frame gaps, presentation opportunities, full-scene physical/experiential coherence and owner viewing remain required.

Affected inherited evidence comprises 89 owner/preview/C/final-stellar cases passing, B 12 and actual-worker 10 passing within a mixed command whose eight A cases failed only because a private copied fixture was missing, and a subsequent complete A 35 passing after that exact fixture was supplied. The mixed failed command retains its failed terminal result; no setup failure counts as a semantic mutant kill. Fresh registered census/build/full-population gates, exact independent review, Windows/native/owner/delivery and closure-record obligations remain pending. All 396 original atoms and their original 19 NAs are preserved. The separate records review adds one current conditional NA (20 current NAs); all 90 native cells remain NOT RUN.

### Author evidence custody

| Receipt name | SHA-256 |
|---|---|
| `combined-fault-red.receipt.json` | `faad6af9ded773b6b347b494895935f08ad3f46b7dcf808ad1bf7a84db717c6f` |
| `advancing-red.receipt.json` | `e42576f5f32dd0663d43c94648e855e4034940b8c264beb2ab17b3e01a741758` |
| `donor-provenance-red.receipt.json` | `31600bab370637fd543dd70d2347e4491f30a9a8da72067dc7d315b869ab2ecb` |
| `final-D27.receipt.json` | `800e324c68f762137e378aeba73641f710ab268aaaf3945a27c2a66962309b1a` |

Independent unchanged donor replay subsequently passed 1/1, actual exit 0, in 10.113 seconds. The exact D27 independently passed 27/27, zero skips, actual exit 0, in 88.303 seconds under an explicit 384 MiB old-space envelope (result SHA-256 `d4d8010e9d982423dba24cbbe521434161cde8ac7c60120d41ae71f5c712e5a8`). A preceding unbounded-envelope execution ended with SIGKILL before a terminal D population; its exit 1 and complete output remain retained, with cause unestablished. It is neither an assertion defect nor a passing run. These bounded independent executions do not supply native performance, pixels, hosted or Windows qualification.
