# R002F-A2: displayed-state evidence and assertion inventory

Status: implementation `0e82ae15782f3782af7ac340b1e49855e1075473`, 2026-12-01. The corrected-source build, V1 checks, registration census, generated two-scope regression and isolated Node cost observations are recorded below. The complete registered run is bound to that clean implementation commit; its terminal verdict is **PASS_WITH_DECLARED_FAILURES (10)**, with **87/87 commands** and source stability **true**. The first complete FAIL and the later pre-correction `PASS_WITH_DECLARED_FAILURES (10)` remain separate development evidence. This report does not grant browser, physical-fidelity, experiential-fidelity, merge or deployment qualification. Refs #96.

The implementation contract is [one committed display state](R002F-A2-displayed-state-design.md). This report records the tests, their observation boundaries, the rejected candidate's behavioral failures, and every intentional change to an existing assertion in this delta. Historical and intermediate results below are observations of the identified inputs; they are not a final verdict on later source changes.

## 1. Source identity and ownership

| Role | Exact input |
| --- | --- |
| Rejected easing candidate | `0b0f8f737dc38986c41a6eb2ae9af095737f5934` |
| Initial fallback base, including prerequisite weather facts | `2c2c611eeabada611fff8c6224bbec6633d97238` |
| Incorporated preferred dependency | `1ca9cc10358a4545bb4f4be401ff5ec913d98544`, direct child of the fallback base and direct parent of the implementation commit |
| Implementation branch | `pro/r002f-a2-easing-20261201` |
| Historical main used for unchanged scientific/painter output | `004339e4741a4478c49dc963489f4ad50f3cf20d` |
| Tested implementation commit | `0e82ae15782f3782af7ac340b1e49855e1075473`; clean working tree at runner launch |
| Tested implementation tree | `41174ef57974cf46a93a6df3a084a52fc1c027d2` |
| Generated entry / inventory | `08b17994893fd586125fbc83eed650c6236cdedaece108841efc3bbf79c17b07` / `1d57ba5e69c6b01a64e862d350e683e1a8cba9b2fee53afd28284b1ce6cc0ac9` |
| Evidence-only delivery | Subsequent report/receipt changes are separate from the tested implementation; see section 10 |

The preferred weather-facts branch was absent at intake, so implementation started from the commissioned fallback `2c2c611e`. A later remote check found `claude/r002f-a2-weather-facts-20261201` at `1ca9cc10358a4545bb4f4be401ff5ec913d98544`, containing the small no-profile fallback follow-up described by the owner. That dependency is now incorporated exactly. Its inherited no-profile weather-publication tests and source admissions are dependency changes, not easing assertion changes. The full native DOM comparison now identifies `1ca9cc10` explicitly; its twelve rows were verified identical to the earlier `2c2c611e` rows, and the checked-in factual-state fixture is rebased to the preferred dependency. The complete corrected-source run is attributed to the implementation commit above, rather than to the prerequisite plus a mutable overlay.

The unavailable whole-scene refactor is not a prerequisite. The preview and refined numerical producers remain separate. Their presentation state is shared through [`NativeDisplayedSky`](../../real-sky/native-displayed-state.mjs): actual committed gas/exposure, conservative gas origin time, flat transition endpoints, the stellar publication watermark, and the cloud/Sun-mask pair actually published. A new numerical result or a change of presenter cannot invent a new outgoing image.

Unresolved registered starlight follows the latest accepted refined producer and its ordinary numerical age policy. It is not resampled at the independently fresh direct-star UTC. A fresh bright-preview return can temporarily omit diffuse, followed by the same latest or a newer refined diffuse sample. Latest-request, lifecycle and display-revision fences prevent an older refined diffuse producer from replacing one already superseded. Outgoing diffuse is never blended or selected as a transition source.

The native cloud owner in [`src/native/index.html`](../../src/native/index.html) has a separate, fixed-size fourteen-scalar record. Its painter emits an immutable sample with scene, intention revision and paint serial. The sample travels with captured cloud bytes and their decoded mask. Once composed presentation is active, successful final publication acknowledges the sample as displayed. A hidden native paint is a producer candidate; a held old pair acknowledges its own values and cannot consume a newer candidate's progress. There is one pending progress slot. Eligible replacement advances through three seconds of acknowledged presentation progress; preparation delay pauses that progress. Withdrawal retains its independent absolute five-second grace plus three-second bound, and the pair's shorter deadline can replace it with clear presentation.

The cloud presentation identity is distinct from the population/motion key: it binds runtime generation, the accepted sky scene, authority mode and the existing motion/seed identity. Retarget, withdrawal, reconciliation and final visual admission all enforce it. Incompatible replacement clears the old presentation rather than granting weather-only grace, even during an existing hold. In composed mode, wind integration reads only compatible committed displayed scalars. A velocity-changing acknowledgment closes the preceding interval with its old velocity before installing the new scalars; an unchanged velocity adds no integration call. The native population key, seed and motion equations remain unchanged. These repairs were identified by the first complete population and subsequent ownership review, so earlier source snapshots do not qualify them.

Forced clear is explicit `cloudVisual:null`; an exact held sample that happens to quantize to transparent alpha keeps its fourteen values. Repeated unchanged forced clear reuses its published sample identity, so it cannot invalidate an unrelated pending candidate. A ready mask may join a fresh RGBA/scalar capture with matching alpha while another decode is pending. Producer publication is invalidated before raw-canvas mutation and restored only after a complete native paint, preventing a failed partial paint from inheriting the prior complete sample.

The [native host hooks](../../real-sky/native-host-hooks.js) carry these presentation receipts. They do not replace weather eligibility, prayer publication, precipitation permission, native Sun/Moon geometry, or runtime Moon admission. Display diagnostics explicitly report `none (display only)` authority. Factual weather may advance or become unavailable while bounded outgoing appearance remains visible.

## 2. Observation boundaries

| Instrument | Real operations exercised | Controlled or excluded operations |
| --- | --- | --- |
| [Shared host fixture](../../tests/r002f-display-fixture.cjs) and [host regressions](../../tests/r002f-displayed-state.test.cjs) | Both authored publishers in one window/card; contract and lifecycle; shared coordinator; mask publication; composition/encoding; display client and preparation engine | Numerical producer and catalogue sample in sentinel cases; clock; worker/image transport; DOM/canvas implementation. No browser compositor. |
| [Coordinator invariants](../../tests/real-sky/native-displayed-state.test.mjs) | Actual owner methods, admission, target/record transitions, age and pair guards | Small explicit numerical planes and controlled preparation replies. These isolate state algebra; they do not prove renderer accuracy. |
| [Native cloud presentation](../../tests/r002f-cloud-presentation.test.cjs) | Actual fetch/admission, native loop, scalar owner, painter commands and motion integrator | Contained provider and clock; canvas command recorder. A completed native paint alone does not prove composed publication. |
| [Native cloud publication](../../tests/r002f-cloud-publication.test.cjs) | Actual native scalar owner joined to both actual sky publishers and their publication acknowledgment | Controlled cloud alpha encodes scalar identity; DOM/decode/worker transport. This proves the owner-to-publisher relationship, not cloud aesthetics. |
| [Display worker](../../tests/real-sky/native-display-worker.test.mjs) | Actual `worker_threads`, client/protocol, full pinned catalogue and numerical operators | Browser worker scheduling and rendering are excluded. |
| [Generated scope regression](../../tests/r002f-generated-clear-scope.test.cjs) | Actual shipped composition/owner modules in two independent generated scopes, a shared owner, and actual generated failure handlers in both creator directions | Native authority ports and final visibility sinks are controlled; no browser pixels, requalification of native authority internals or timing claim. |
| [Scientific parity](../../tests/r002f-steady-parity.test.cjs) | Actual numerical preview, `NativeSkyEngine`, pinned catalogue/diffuse assets and authored publishers | Controlled DOM/canvas/decode. Rasters are numerical byte arrays, not browser screenshots. |
| [Native parity](../../tests/r002f-native-steady.test.cjs) | Actual admitted native script, painter commands, motion, DOM and factual state | Contained weather and canvas command recorder; no rasterization/GPU claim. |
| [Native restoration](../../tests/r002f-resume-celestial.test.cjs) and [preview restoration](../../tests/r002f-preview-resume.test.cjs) | Actual restoration handlers, native geometry operators, or actual numerical preview and bright catalogue, as specified below | Controlled event dispatch and transport; observations are before the restoring task returns, not before that task runs. |

The host fixture loads product modules from the repository by default, or from `R2FA2_ROOT`/an explicit root. It has no dependency on a local experiment directory. Instrumentation observes actual publication and exposes local state without replacing admission or scheduling decisions. Every recorded publication contains an independently tagged stellar-plane UTC and gas-array provenance; returned metadata alone cannot satisfy the age/rollback assertions. The optional numerical adapters let the same host fixture run real scientific parity without patching the product source text.

## 3. Historical B1–B4 and named-limit regressions

### Exact rejected-head replay

Run these commands from the implementation checkout, with `OLD_ROOT` naming a clean checkout of the exact rejected commit. The tests remain in the implementation checkout; their product-source selectors point at the old checkout.

```sh
git -C "$OLD_ROOT" rev-parse HEAD
git -C "$OLD_ROOT" diff --exit-code
R2FA2_ROOT="$OLD_ROOT" node --test --test-reporter=tap \
  --test-name-pattern='B[123]:|gas origin:|pair deadline:|raster ancestry:|finite decode:|published invariants' \
  tests/r002f-displayed-state.test.cjs
REVIEW_ROOT="$OLD_ROOT" node --test --test-reporter=tap \
  --test-name-pattern='^B4[ab]:' tests/r002f-cloud-presentation.test.cjs
```

The host replay produced **12 selected tests and 12 intended behavioral failures**, exit 1, against the clean exact old head. They were assertion failures at the intended product boundary, not missing modules, failed imports or fixture setup. The two B4 fetch cases separately produced **2/2 behavioral RED** on that head. Both replay groups are retained in the [evidence packet](evidence/r002f-a2-displayed-state/README.md). The final raw B4 TAP SHA-256 is `9cbde7938b99c77cb9bea302c157a0db70bf59cab4db4c5b1ad326554028c241`; the packet index maps raw logs to path-normalized copies.

The bound host replay used fixture SHA-256 `f71f2ce231369f482f43e9df4f942f0107000bcdcb613818445b7f3ba1e628fd` and test SHA-256 `8281fc0ff88aef806b58817017ce51b0c9b5d0988bd03b6304284c442e29bac5`; both were unchanged during execution. Its TAP SHA-256 is `51641bf2bea9bf8477176d04bf6bbb7ec0c7b2ea8b9163cb263cfa269d5b6e02` (receipt label `historical-final-red`). These identify that replay snapshot, not any subsequently edited helper.

| Finding | Rejected-head observation | Committed regression and required behavior |
| --- | --- | --- |
| B1, later refined return | Actual gas code jumps from preview 157 at 8400 ms to refined 197 at 8500 ms. Both producers have identical gas endpoints. | `B1: late refinement continues the preview endpoint of an unfinished ease`: both directions of handover use the shared committed gas, including the unfinished preview ease. |
| B2, routine worker acceptance | Replacing accepted-result diagnostics removes the held-pair bridge marker; the maximum observed foreground publication gap is 6100 ms during a finite 10 s decode. | `B2: routine worker acceptance cannot stall foreground publication during finite decode`: current composed foreground continues with maximum gap 200 ms in the controlled 100 ms schedule. The bridge is independent of replaceable `status.last`. |
| B3, ease completion | Completion restores an older actual stellar plane after a newer one was already published. | `B3: ending an ease never restores an older actual stellar plane`: independently tagged actual plane UTC never decreases within the continuous scene. |
| B4a, ordinary eligible fetch | Coverage changes by the old per-render recurrence while tint, wind and speed jump to their targets; the actual painter command changes. | `B4a: ordinary eligible fetch replacement eases coverage, all tint channels and wind from the actual paint`: all fourteen scalars share the completed outgoing sample. |
| B4b, interrupted fetch after short hides | Fourteen short visibility cycles preserve an unfinished ease while the real retry gate elapses. The next actual fetch reuses the old transition origin/start and causes a large coverage/tint/wind step. | `B4b: actual fetch during an unfinished short-hide ease starts from the last paint`: retarget from the last committed sample without resetting population or applying an old transition's progress to a new target. |
| L-GAS-AGE | Fresh successor ownership lets original outgoing gas contribute after 30 accepted seconds; the cap probes still see old gas code 197 where current neutral 85 is required. | Two `gas origin:` cases: refined-only and both presenters with nonzero 50 ms display preparation. Original gas provenance is capped independently of accepted-job age. |
| L-DECODE | Both old publishers retain nonclear alpha 120 past the pair's permitted age. Finite 10 s decode cases do not install an interim clear pair. | Both-lane `pair deadline:` and `finite decode:` cases: zero cloud bytes and clear Sun mask replace the pair at its original deadline; a compatible eventual decode can rejoin a current complete sky. |
| L-MEMORY | Raster ancestry reaches depth 48 under 48 interrupted targets. The old assessment's larger retained-byte observation was a burst, not a claim of permanent leakage. | `raster ancestry:` plus owner/worker bounds: no history-sized frame chain; retained numerical storage is bounded independently of interruptions. Browser image/GPU reclamation is separate. |
| Combined schedules | Both historical seeds fail actual stellar monotonicity after the guaranteed handover prefix. | `published invariants` checks each publication across the full event schedule, not just the latest sampled display. |

### Intermediate correction receipts

The complete 16-case host run before the last bridge-budget correction was **15/16**. Its remaining B2 failure was a 300 ms gap after a successful slow decode: each new decode was being given a fresh 200 ms allowance despite the age of the last publication. The corrected bridge budget uses the elapsed time since the earlier of preparation start and last committed publication, while preserving the same-task ordinary short-decode path. The healthy B2 case and its actual ownership mutant then passed **2/2** (`current-b2-budget-green`, TAP SHA-256 `d22cd9f62fc1b419601838a393b6de19325c855d020127b89bd5e24855ba3c66`).

The earlier coordinator population passed **16/16**, including five killed method mutants (`coordinator-budget-invariants`, TAP SHA-256 `6c70ab1683941d55352a125ea393a1534138a526df8ec94631dc3f3f6c8c1b24`). Final-pair, lazy-plane and resource controls expanded this file to 21 cases; five later preparation-failure cases bring the frozen authored population to **26**. Split intermediate receipts are not combined into a fictional final full-suite PASS. The final registered result belongs in section 9.

## 4. Properties, negative controls and additional boundary defects

### Every-publication host schedules

The two fixed seeds are `0x2f960b1` and `0x2f960b2`. Each begins with a guaranteed six-second-worker refined→preview→refined handover, followed by actual weather expiry and successor arrival. Twenty generated events then interleave weather retargets, decode latency of 0/600/10000 ms or permanent pending, physical worker latency of 300/6000 ms, decode rejection, decode resolution, hides/resumes of 100/4900/6000 ms, explicit expiry, successor arrival, and incompatible scene reset. Both seeds together cover all nine event kinds; the second seed covers all nine itself. Scene replacement uses the builder's public order: preview clear, refined invalidation, then a new request.

The checker examines every newly recorded commit, including multiple commits inside one presentation opportunity. It requires measured stellar UTC to be monotone per scene/generation, its disclosure to match the actual plane, measured gas provenance to remain within 30 accepted seconds, and reported gas origin never to be younger than its data. A clear mask must accompany zero cloud contribution. At visible opportunities an actual presenter and fresh foreground publication must exist; the random schedule permits at most 300 ms between observed publications, while focused B2 uses its tighter 200 ms bound. Paused intervals require no publication and are excluded from cadence sampling. Raster ancestry remains bounded. Only an incompatible scene/clock epoch may reset the stellar floor; changing weather does not.

Additional host cases preserve exact gas and ordinary cadence across at least three unchanged-weather worker renewals, prove that later stellar samples receive held optical attenuation exactly once during expiry, and require exact successor gas/optical endpoints with no intermediate ease under M0. Finite-decode recovery is covered through both publishers after the interim clear replacement.

### Defect seeding

| Population | Injected defect | Discriminator |
| --- | --- | --- |
| Actual host B2 | Restore bridge dependence on a replaceable accepted-result diagnostic marker | The same foreground-publication gap assertion used by the healthy B2 run must fail. |
| Actual coordinator methods | Use target as outgoing origin; renew pair age on reads; bypass final pair permission; restore worker stars at completion; re-date gas origin; retain prior frames as ancestors; ignore settled worker failure | The corresponding unchanged endpoint, deadline, actual-plane, provenance or storage scenario must fail. |
| Final coordinator pair guard | Override final candidate-pair permission to allow everything | Deadline crossing and M0 receipt revocation must both be detected before a nonclear commit. |
| Native scalar owner | Incoming target as origin; reuse previous transition for a new target; adopt an unpainted clock sample in the callback; restart identical-target deadline; consume hidden easing time; apply new wind to the preceding travel interval | Actual native scalar/painter traces, exact completion, hide and integrator assertions must fail. Source matching places a defect; it is not the verdict. |
| Composed native ownership | Incompatible presentation inherits weather grace; hidden producer velocity drives composed motion; newly acknowledged wind acts retroactively | Real native/host publication and motion intervals must reject each defect, including an already-held scene and delayed mask acknowledgment. |
| Existing native adapters | Three immediate-raster withdrawal faults in reduced mode; factual/header/source-clock faults in full mode; incorrect withdrawal-helper states; reordered wind/empty-deck integration | Actual assertion failures remain required. Merely finding the new source anchor does not count as killing a mutant. |

The native scalar property runs seeds `1`, `271828` and `0xdeadbeef`, each with 120 generated retarget/hide/identical-renewal steps and an endpoint drain. It checks all scalar channels, bounded progress, exact endpoint, unchanged population and fixed storage. Its six source mutants have been rerun successfully after scoping the origin mutation to its actual owner. This remains a native-painter proof.

The integrated cloud-publication suite is the separate proof that hidden native production cannot own displayed state. Before acknowledgment, five of its six basic cases failed on the then-current candidate; the short-hide companion already passed. That is a pre-fix candidate RED, not another exact-`0b0f8f73` result. The established population is **25 integrated publication cases plus 17 native cases = 42**. Its focused **42/42** receipt predates the final Moon wiring and coordinator failure repair; it does not qualify those later edits.

The integrated population covers both hosts' slow-decode retarget origins and prevention of invisible completion; handover/hide; two 28-event schedules checking every publication's fourteen values and sample identity; actual provider expiry/successor, decode failure/completion and gas/stellar invariants; two killed ownership mutants; initial clear establishment; naturally transparent positive scalar samples; unchanged forced-clear sample reuse; matching-alpha/fresh-colour pixels; partial-paint failure availability; and four moving-alpha finite-decode recoveries. The two schedules observed 92/80 actual publications and 120/108 acknowledgments. Four independent recovery observations after clear replacement found first nonclear publication at +500/+1200 ms for preview with 300/1000 ms decoding, and +400/+1100 ms for refined. These are controlled finite-latency observations, not a guarantee when every moving-alpha decode exceeds the pair lifetime.

The final ownership review adds seven cases, bringing the current population to **32 integrated plus 17 standalone = 49**. A compatibility property covers ready and already-held generation, coordinates, configured-scene, mode and seed changes, with weather-only grace as its positive control; its source mutant restores the incompatible old hold. Both publishers also exercise delayed-decode wind, interruption and acknowledgment intervals. Two mutants restore hidden-producer velocity and retroactive new-velocity integration. A final control covers the first composed acknowledgment plus absent/incompatible displayed records. The focused seven cases passed on the repaired source; the complete 49-case and registered verdicts are recorded separately, not inferred from the earlier 42-case run.

### Work that crosses the last publication boundary

Read-only review found that successful Moon detail could consume the remaining pair permission after a pair had been selected. A pair selected with 10 ms left could still produce a nonclear framebuffer write after 20 ms of successful composition. The same gap allowed M0's actual factual receipt to be revoked during detail work. Four added [weather-withdrawal host cases](../../tests/real-sky/native-weather-withdrawal.test.mjs), both publishers × deadline/receipt, were **4/4 behavioral RED** on the saved three-module pre-fix source.

The correction checks the exact candidate pair after fallible foreground/Moon preparation, before writing either visible surface, and again at shared commit. If permission has expired or been revoked, the same opportunity must publish zero clouds with the clear Sun mask. The tests preserve current numerical-job and current factual-weather controls and inspect every framebuffer upload; a diagnostic-only rejection is insufficient. Coordinator tests independently reject a pair selected at 4999 ms when commit occurs at 5000 ms, and the equivalent M0 receipt change, then admit the matched clear successor.

Other actual-host defects exposed during integration were failure retention bypassing pair permission, synchronous refined detail rejection bypassing that failure path, and refined retirement deleting a current preview's CSS Sun mask. Preserved or added assertions exercise worker/detail failures before and after the original five-second pair cap, exact current-preview ownership through retry/disposal/replacement, and pending successor decode in both motion modes. The post-boundary construction/composition/withdrawal run passed **93/93**: 41 construction, 20 composition and 32 withdrawal cases, with ten recorded source/input hashes unchanged during its 10.37-second run. This includes the four final-write cases and both M0 ready-resource rejoins. It predates the final Moon wiring and coordinator failure repair; the complete implementation-run result is separately recorded in section 9.

### Delayed work and restoration

The late-preparation owner case offers an unavailable target at 100 ms, delivers its genuinely 100 ms sample at 6100 ms, and keeps original gas provenance at 0. The original pair expires at 5000 ms. A complete gas ease begins when its first prepared endpoint can commit at 6100 ms and completes at 9100 ms, subject to the independent 30-second origin cap. Neither the worker reply nor the new job relabels old stars or renews pair permission. Five seconds is intentional unavailable-weather grace, not a worker completion promise.

The worker suite previously passed 10/10: actual worker threads and all 8921 pinned catalogue records match the real `NativeSkyEngine` direct-star planes byte for byte at tested inputs; cache reuse obeys the actual UTC floor; active/latest requests, two endpoints and one sample are bounded; upgrade/epoch/disposal/error paths fence late work; malformed endpoint replacement is atomic. No error path invokes a synchronous full-catalogue fallback. An added coordinator control makes obsolete lazy producer-plane getters throw, proving that prepared planes can replace them without materializing those discarded full arrays on the presentation path.

The eight native restoration cases previously showed historical RED then candidate GREEN. Visibility, intersection and persisted-pageshow dispatch are tested after 1 ms and eight hours hidden. Actual current Sun and Moon geometry must precede preview restoration within the same task; the order is prayer, weather-before-exposure, Moon request, preview resume, final weather fence. Exactly one Moon request and one native frame are scheduled. Duplicate hides pause both presenters once; a preview exception still releases the deferred gate, publishes the final weather fence and preserves the native clock. Separate preview cases use the real bright catalogue: one fresh sample before resume returns after 1 ms, 1 s or eight hours; disclosed UTC and installed plane agree; short return retains exact outgoing gas; long return drops old gas/pair. Another case covers restoration without a previously decoded pair. None observes a browser frame before the restoration handler executes.

### Selected cloud input for the current Moon

The current Moon detail must use the cloud plane selected for the sky publication when that plane is held, forced clear, or detached from the live producer. Both authored publishers pass the selected RGBA/width/height/row support through the existing Moon wrapper. `startMoonDetail` maps that already-filtered, already-masked plane through the current sky rectangle and device-pixel geometry; it performs no second native blur or mask. One reusable canvas and one borrowed RGBA reference are retained and released by clear/dispose. The ordinary null-input sampling path remains available.

The additive [selected-cloud suite](../../tests/r002f-moon-cloud-display.test.cjs) recorded **12/12 PASS** on its identified authored sources; five selected pre-repair cases were **5/5 behavioral RED**, covering held/clear encoded pixels, dropped wrapper input and both omitted host inputs. Seven cases also passed with the installed actual Node Canvas backend, spanning DPR 1/2, offsets 0/13.25, partial row support, no repeated blur/mask, and ordinary output. The existing projection-cache comparison retained **24 exact ordinary records**. These are source/Node rendering observations; browser interpolation, compositor behaviour and device cost remain separate.

The [independent source-association review](evidence/r002f-a2-displayed-state/review/moon-selected-cloud-source-review.md) binds review SHA-256 `e46564c49e5dd527c8a57edcaa8bbba28b7b08d1160fcc2388dcc4c7957d9816`. All helpers outside `startMoonDetail` match the original manifest source; the 758-byte ordinary cloud-sampling block matches the preferred base. The successor association is `9190736a290aaf0eb72605e28a68cda875f99219c7514f74ad34a4cd3575e9f0`. It changes only the reviewed detail pair and custody metadata, preserving the other two pairs and original manifest `f1184150163bb992279fe7a4f031917cd71d8558b2951b1997bf8dd67a3705f5`. The validator remains an exact allowlist. Source custody does not qualify current rendering or timing.

### Fixed-clock preparation failure and explicit degradation

A later independent actual-coordinator/client probe found a supported transition failure: at fixed UTC, either worker startup unavailability or a preparation error left old gas displayed for 24 hours while a complete current changed-weather target existed. Only one request was made; the unchanged weight/optical-UTC/floor key prevented retry. The accepted-time gas cap correctly stayed infinite at a fixed clock, so it could not repair transition liveness. Unchanged-weather fixed-clock controls remained valid; normal-clock unavailability selected the current target at the original 30-second cap. The [frozen counterexample](evidence/r002f-a2-displayed-state/development/display-worker-failure-red-metadata.json) retains the pre-correction source identities and distinguishes this development RED from the rejected historical head.

The preparation-failure repair was first reviewed at coordinator SHA-256 `d8918702b8036004f592acc4346bac66b8c9e6b9f4f3509a532578506f53a84c`. That policy remains in the implementation coordinator, SHA-256 `af3dbb4f15284c9c023e1d36d656a71c6a373b3831fa5606960e53b953aa8648`, which records a revision/epoch-fenced preparation failure, clears settled pending state and sends one publication notification. A failed revision makes no further preparation attempts. Its already-complete current producer may be offered directly only when the producer's actual stellar UTC is at least the shared floor. It uses real target gas/stars/origin and weight 1; only a successful final commit ends the outstanding ease. Gas-age, actual stellar and cloud-pair admission remain unchanged. A new producer gets a new bounded attempt; late old-revision failure cannot degrade it. No retry loop, synchronous full-catalogue fallback or old-star relabeling is introduced.

Five additive owner cases cover fixed-clock unavailable/error, rejection below the stellar floor and later fresh recovery, old-revision isolation, and a killed `failPreparation` no-op mutant. The two fixed-clock cases were behavioral RED before repair. The maintainer reported these five passing within the 26-case owner population; independent review checked the source policy without rerunning that suite. The [source-bound resolution note](evidence/r002f-a2-displayed-state/review/display-worker-failure-resolution-review.md) records this distinction. The complete implementation-run attribution appears in section 9; the earlier review retains its own source and execution boundary.

### Clear resources across independent generated bundles

The generated product has independent preview and refined module scopes. Their built-in clear-mask objects therefore have different object identities, even though they describe exactly the same gradient with no decoded image. The shared display owner previously recognized only its creating scope’s object. A naturally transparent publication from the other scope could commit normally, then be rejected during a failed successor’s retention check after a cloud-only M0 receipt revocation or after the nonclear pair’s five-second cap. Its numerical identity and gas/star currentness still passed. The direct failure path had no successful fresh capture with which to normalize the resource.

The correction gives this no-decode resource a value contract: the exact built-in clear gradient and `image === null`. Pair admission still checks native visual-sample permission first; a fresh pair still needs a current factual receipt. Nonclear masks retain their original receipt and age fences. Shared commit, preview statistics and decoded-cache acknowledgment use the same predicate. No weather authority, deadline, scalar interpolation or celestial calculation changes.

The committed `tests/r002f-generated-clear-scope.test.cjs` evaluates actual shipped module bytes in two independent scopes, proves that the installers share one owner, and exercises the actual generated failure handlers in both creator directions. The identical final instrument produced **eight intended behavioral failures and two passing nonclear controls** before correction. The rebuilt-source run recorded **12/12 PASS**, including both regression-mutant tests, with seven recorded inputs unchanged. Its [receipt](evidence/r002f-a2-displayed-state/qualification/generated-clear-scope/receipt.json) has raw SHA-256 `c829ab7ea061e9fd10f8f66cf323de997e1bdf46a81b6c59795d83374f501eb8`; the [TAP](evidence/r002f-a2-displayed-state/qualification/generated-clear-scope/current.tap) is `9882baaffd60f1ad3a151e2ae29115fa59cf327a30eb7778eeea306e4b12dae8`. The final instrument SHA-256 is identical before and after correction: `ba6e2e0efdf10f5d2ea8124e19188b1439d6380193eab3721a701abef8af4b61`. The [stronger RED receipt](evidence/r002f-a2-displayed-state/development/generated-clear-scope/final-instrument-red-receipt.json) ran ten selected cases, with eight behavioral failures, two controls passing and no setup failure; only the two identity-mutant tests were filtered while the semantic helper was absent. Each mutant first requires healthy M0/deadline controls, then restores strict local identity and must fail the retention assertion, rather than setup. These tests control native authority ports and terminal visibility sinks; they prove publication decisions, not browser pixels.

Four existing source-sliced fixtures add only the actual helper import/binding: `r0041-preview-clear.test.cjs`, `native-preview-host.test.mjs`, `native-preview-lifecycle.test.mjs` and `native-weather-withdrawal.test.mjs`. Their assertions are unchanged. The new file is explicitly registered. This counterexample concerns the replacement implementation’s pre-correction build, not the historical rejected commit.

## 5. Unchanged behavior and scientific parity

| Comparison | Population and oracle | Observed intermediate result and limit |
| --- | --- | --- |
| Scientific published sky | Four times of day × clear/overcast/wet × preview/refined = 24 cells. Actual catalogue, diffuse asset, atmosphere and authored publisher. [Main fixture](../../tests/fixtures/r002f-steady-main.json) pins `004339e4741a4478c49dc963489f4ad50f3cf20d`. | All published-raster history hashes, final rasters, fixture DOM hashes and publication counts equal the oracle; six publications per cell. Complete corrected-source qualification is separately attributed in section 9. |
| Native painter and motion | Twelve time/weather cells, 151 actual frames each, 1812 total. [Main native fixture](../../tests/fixtures/r002f-native-steady-main.json) pins the same main commit. | Painter command histories and final scalar/motion state are exact. Commands are not browser pixels. |
| Full native DOM and factual state | The same twelve × 151 frame matrix. The [weather-facts fixture](../../tests/fixtures/r002f-native-steady-weather-facts.json) pins preferred dependency `1ca9cc10358a4545bb4f4be401ff5ec913d98544`. | All twelve full native DOM/state/painter rows were verified equal to the preferred dependency, and that dependency's rows equal the earlier `2c2c611e` reference. Fixture rebasing changes attribution, not expected row data. Global native DOM is **not** claimed identical to historical main: prerequisite weather-facts diagnostics and ports intentionally differ. Complete corrected-source qualification is separately attributed in section 9. |
| Cloud drift | 100 cases × 60 steps through the actual painter and integrator | All 96 admitted-weather trajectories are exact; two full-motion withdrawal trajectories intentionally retain displayed velocity; two reduced-motion trajectories retain inert velocity metadata with zero phase. All 100 life/wander trajectories are exact. See the explicit assertion changes below. |
| Unchanged renewal and factual withdrawal | Host renewals, actual-provider cloud renewal, weather renewal/withdrawal suites | Exact gas/scalars, no restarted ease, unchanged population/integration, immediate factual/particle/header withdrawal, bounded visual withdrawal. The complete implementation-run result is recorded in section 9. |

The intermediate scientific receipt SHA-256 is `5f82d269c1adb0f0c22c0e3d8777c0613acb1ff59e94198ec95d8e7a5d6ac353`; the native receipt SHA-256 is `82510699f9af82c7d307b15f92ff4ea39ece77c63c2e78b3db53d9db5ae7b7ca`. Both were independently compared to their checked-in fixture rows. The later 24-cell scientific and 12-cell native comparisons also passed after the structural publication fixes; a native test failure caused solely by VM object prototypes was corrected by comparing complete normalized JSON data, with all hashes and 151-frame histories unchanged. These observations remain tied to their recorded snapshots and do not replace final frozen-input testing.

```sh
node --test --test-concurrency=1 \
  tests/r002f-steady-parity.test.cjs tests/r002f-native-steady.test.cjs
node tools/qa/r002f_steady_parity.cjs
node tools/qa/r002f_native_steady.cjs
```

## 6. Exact changed-existing-assertion inventory

This inventory compares the easing delta to its starting base `2c2c611eeabada611fff8c6224bbec6633d97238`. It separates fixture completion, intentional contract changes, stronger controls and additive tests. The later inherited `1ca9cc10` no-profile fallback tests and pins are not easing changes and must remain separately attributed in the final diff review. No historical oracle is updated merely to make a counterexample pass. No factual eligibility, readiness, precipitation/lightning, header, temperature or source-clock assertion is weakened; permitted outgoing appearance is checked separately through the actual bounded display owner.

### Preview and R0041 adapters

| Existing file | Exact changes |
| --- | --- |
| [`native-preview-host.test.mjs`](../../tests/real-sky/native-preview-host.test.mjs) | 27→29 cases, 139→164 assertion call sites at the applied adapter snapshot. Two existing cases change setup or semantics, detailed below. The other 25 existing cases retain their assertion calls, including no redundant redraw of an already-current preview. |
| [`native-preview-lifecycle.test.mjs`](../../tests/real-sky/native-preview-lifecycle.test.mjs) | Six cases and 36 assertion call sites unchanged. Fixtures bind real identity/currentness, shared owner, calendar/clear-mask helpers and catalogue registration. Jobs gain camera, height, units, exposure and accepted identities. Explicit null coordinates still exercise unavailable input. One comment now describes real coordinate currentness. |
| [`r0041-preview-clear.test.cjs`](../../tests/r0041-preview-clear.test.cjs) | Five cases and 23 assertion call sites unchanged. Four case callbacks and `page()` become async to import real bindings. An always-true currentness stub is replaced by the actual contract/coordinator. Moon owner, same-task presentation, exact record/epoch/generation/source, genuine withdrawal and awaiting-input assertions remain intact. |

The changed preview case is renamed from “an unresolved preview decode cannot block the owner after its prepared job expires” to “an unresolved preview resource can join a fresh producer after its original sky expires.” It removes exactly these assertions:

```js
assert.equal(h.pendingCount,2,'expired pending job is revoked and fresh preparation starts');
assert.equal(h.draws.length,0,'late expired completion stays private');
```

It completes the original compatible decode once, rather than discarding it and completing a second request. It retains exactly `assert.equal(h.state.status,'ready')` and `assert(h.state.utcMs>=31000)`. It adds:

```js
assert.equal(h.draws.length,0,'an expired sky cannot publish while its compatible resource is pending');
assert.equal(h.state.displayed.stellarUtcMs,h.state.utcMs);
assert(h.now-h.state.displayed.gasOriginUtcMs<=30000);
assert(h.draws.every(at=>at>=31000),'only a current replacement reaches the canvas');
```

This implements independent resource currentness: an expired original producer cannot publish, while its still-compatible decoded mask can join genuinely current sky. Requiring an arbitrary second request would reinstate the ownership coupling under repair. The additive 28th case contributes seven assertions: a newer shared refined record really commits; the covered old preview is expired; failed handoff hides that old canvas, reports pending/non-retained state, performs no new upload, and preserves the newer shared record. Fixture-only additions supply complete accepted snapshots, real `nativeJob`, initial linear/exposure fields and the actual refined clear helper's shared owner/resource bindings. No skip was added.

The later full-population run exposed a second obsolete setup: the existing failed-successor retention control used a 21000 ms old decoded pair, beyond the independent five-second pair cap. Its valid-retention setup now uses 1000 ms, with an actual newly admitted catalogue forcing a fresh numerical producer. The original exact visible pixels, frame identity, UTC, draw count, retained state, age disclosure and complete-retry assertions remain; the retry is at 1100 ms. Added assertions preserve the original pair capture time and verify its remaining permission. A 29th companion keeps the original 21000 ms scenario, proves the numerical job is still current but the pair is not retainable, requires no failed upload and a hidden/null old preview, then verifies current recovery at the original 21100 ms retry. This separates numerical currentness from pair permission without extending either bound.

### Real-sky admission, composition and lifecycle adapters

| Existing file | Exact retained and changed obligations |
| --- | --- |
| [`native-weather-withdrawal.test.mjs`](../../tests/real-sky/native-weather-withdrawal.test.mjs) | Original 17 cases become 32. Immediate zero-raster legacy rows explicitly use reduced motion; visibility, zero alpha, target/readiness, receipt/raw-cloud withdrawal and factual assertions stay. Full-motion authority/pure-read and healthy replacement controls are added rather than substituted. A stale decode must make zero uploads; the next ordinary presentation opportunity installs clear without another decode. Post-detail revocation rejects every nonclear upload. The same-byte refined case changes its obsolete zero-upload expectation to **exactly one matched-clear upload in the rejecting opportunity**, with a clear CSS Sun mask and the original receipt still invalid; the next ordinary opportunity must add no upload. Original M0 worker/detail-failure assertions stay. Fifteen additive cases comprise full-motion foreground +1, second-mode authority +1, second-mode healthy replacement +2, genuinely distinct pending successor mask across both hosts/modes +4, original-capture failure deadline +3, and final-write deadline/M0 receipt +4. Before cap, full mode preserves exact A bytes/receipt/capture time; at cap it withdraws despite current numerical job. M0 replaces revoked A immediately with matching clear. Before B rejoins under M0, a real native paint must establish a current nonclear visual sample. The already-decoded B mask then joins that sample without another decode and installs B's receipt; the original positive-success assertion is unchanged. The controlled canvas now serializes actual supplied alpha and compares all bytes over the actual upload height. |
| [`native-host-composition.test.mjs`](../../tests/real-sky/native-host-composition.test.mjs) | Twenty cases use real jobs/snapshots/owner. The old “old numerical job therefore clears” expectation becomes B2's current complete successor over an independently bounded old pair; old-job expiry, new-job currentness, unchanged pair capture/deadline and identical factual weather object are asserted. Its pending B capture now has genuinely different alpha so those unchanged deadline assertions exercise the held-pair path; equal-alpha resources may correctly join fresh colour/scalars. Frame/job pointer replacement alone no longer invalidates a compatible mask; completion must join the newest complete frame/job/stellar UTC. Scene/generation change, absent admissible sky, age, pause and disposal still prohibit uploads. Mid-preparation expiry advances actual UTC by 30001 ms instead of stubbing `lifecycle.current`; zero publication/unchanged pixels remain and real currentness is asserted. A diagnostic reason string is removed as an authority oracle. Two exact three-resource-root retirement rows explicitly select full motion; roots=3, revoked B rejection, original framebuffer, cancellation/disposal counts and late-callback rejection stay exact. Existing encoding counts, exact arrays, nonfinite rejection, single cloud application, immutable capture and alpha-scan mutation assertions remain. |
| [`native-construction-ownership.test.mjs`](../../tests/real-sky/native-construction-ownership.test.mjs) | Forty-one cases bind the real owner. Leak counts, unrelated DOM, reverse release, primary exceptions, registries, timers/listeners/workers/URLs and late callbacks retain their exact obligations. Retirement-error setup first advances to an incompatible generation; pagehide setup calls the actual preview pause port. Six existing immediate-handoff request assertions are unchanged, with setup now UTC+30001 and `preview.frame.current() === false`: pagehide/pageshow, invalidation, retry, disposal, replacement and hidden/resumed-loader handoff. Five complementary current-preview controls preserve exact frame/record/pair/CSS mask/ready/status with no extra decode/upload. Three failed-installation controls preserve the live preview client and ownership; restoring constructor-time `display.upgrade(pack)` must fail. |
| [`native-lunar-component.test.mjs`](../../tests/real-sky/native-lunar-component.test.mjs) | Three admission fixtures bind real shared display, pack and `displayPackAdmitted`; successful validated admission additionally installs the pack. Exact physical/lunar output arrays, raw inputs, boundaries and expensive UI-call counts remain. |
| [`native-worker-lunar-display.test.mjs`](../../tests/real-sky/native-worker-lunar-display.test.mjs) | Two admission fixtures use real display. Valid worker output must install its pack; unprepared deep-night output must throw before upgrade. Exact H1 arrays, detached transfer buffers, no UI lunar recomputation and original input/error guards remain. |
| [`native-geometry-census.test.mjs`](../../tests/real-sky/native-geometry-census.test.mjs) | Exact literal census adds `native-display-engine.mjs:[1,1]`; host `[11,14]→[13,15]`, preview `[9,8]→[12,10]`, star preview `[10,11]→[11,12]`. Other entries and 325×530 dimensions stay exact. No wildcard or mismatch tolerance is introduced. |

### Native cloud, authority, renewal and motion adapters

| Existing file/helper | Exact changed expectation or setup |
| --- | --- |
| [`r0024-cloud-expiry.test.cjs`](../../tests/r0024-cloud-expiry.test.cjs) | Instantaneous-raster fixture explicitly uses reduced motion. Healthy admitted-clear control changes coverage `[.92,.92,.92]→[0,0,0]`, next `[.8464,.8464,.8464]→[0,0,0]`, fills `>0→0`, density `>0→0`. Selected weather, ready=true, model code 0, temperature 20, target zero, population and phase assertions remain. The per-render `.08` recurrence is superseded by the time-based owner; full mode is covered separately. |
| [`r000b-remaining.test.cjs`](../../tests/r000b-remaining.test.cjs) | B13 M3 runs both motion modes. The unavailable helper uses `cloudWithdrawal` for permitted outgoing pixels. Header em dash, temperature null, rain opacity zero and thunder=false assertions remain. |
| [`weather-no-timetable-fixture.cjs`](../../tests/weather-no-timetable-fixture.cjs) | Read adds actual presentation/clock/ease state. `cloudWithdrawal` always requires zero targets and ready=false. Positive coverage is allowed only for the actual full-motion `toNone` owner: unavailable/key=null/zero target, withdrawn receipt, finite clock inside original five-plus-three interval, coverage equal to displayed owner, finite nonnegative coverage no greater than origin. Otherwise coverage/density must be zero; `withdrawn` also requires zero raster fills. A `toNone` flag alone cannot pass. |
| [`weather-renewal-fixture.cjs`](../../tests/weather-renewal-fixture.cjs) and [`weather-renewal-state.test.cjs`](../../tests/weather-renewal-state.test.cjs) | Fixture exposes owner/receipt read-only. Per-frame unselected/ready=false, no precipitation/lightning, unavailable header, null temperature and em-dash icon remain immediate. Immediate zero coverage/density is replaced by the strict bounded withdrawal helper, adjacent-frame no-rebound assertion and independent zero deadline at first observed withdrawal+8000 ms+one frame. |
| [`weather-withdrawal-mutations.test.cjs`](../../tests/weather-withdrawal-mutations.test.cjs) | Only three immediate-raster mutation discriminators use reduced mode. Factual/header/source-clock faults remain full mode. Added negative controls require the withdrawal helper to reject expired presentation, available=true, growing coverage and an eligible receipt. |
| [`r0025-continuity.cjs`](../../tests/r0025-continuity.cjs) | Old-velocity integration ordering is strengthened to receipt at both 0 and 1000 ms. Clear-deck setup uses actual `applyCloudState` target admission instead of writing the coverage mirror; exact trace/lifecycle assertions remain. |
| [`r0025-lifecycle.cjs`](../../tests/r0025-lifecycle.cjs) | Clear-scene setup likewise admits a clear target. Existing no-puff/no-density and continuing hidden motion assertions are unchanged. |
| [`r0025-mutations.cjs`](../../tests/r0025-mutations.cjs) | Wind-order mutant now installs the painter's next velocity before integrating the preceding interval; empty-deck mutant moves the real early return before integration. These mutate actual behavior under the new owner. Their existing behavioral assertions must fail; changed literal anchors alone are not success. |
| [`r003a-cloud-wind-truth.test.cjs`](../../tests/r003a-cloud-wind-truth.test.cjs) and [drift tool](../../tools/qa/r003a_drift_matrix.cjs) | Census excludes only regression-population metadata in addition to its old exclusions, includes untracked authored candidates, and removes the no-longer-present mutation literal from its exact hit list. Exact producer/reader/copy-site assertions remain. Drift adapter paints the actual owner each step and initializes only admitted scalar presentation, leaving motion axes alone. The old whole-result digest is reproduced exactly on base. Current assertion splits 96 unchanged admitted rows, two intended full-withdrawal rows, two reduced rows with inert velocity metadata/zero phase, and exact life/wander for all 100. |

Additional exact adapters in this group:

| Existing file | Exact retained and changed obligations |
| --- | --- |
| [`r0003-ownership.test.cjs`](../../tests/r0003-ownership.test.cjs) | The elapsed-rebase mutant follows the actual assignment `_cloudMotion.lastRt=now` instead of the previous `_RAFNOW()` spelling. It still corrupts that assignment to zero. Every original behavioral assertion remains. |
| [`r0011-fixture.cjs`](../../tests/r0011-fixture.cjs) | The sliced cloud fixture loads the actual `cloudSceneIdentity` helper in addition to its existing clock and sky identity helpers. No assertion or authority stub is changed. |
| [`r002f-weather-publication.test.cjs`](../../tests/r002f-weather-publication.test.cjs) | The existing throwing-clear expiry case explicitly selects reduced motion, where an immediate raster clear is required. Its exception, unavailable facts and completed-publication assertions remain. A new full-motion companion inspects actual last receipts throughout hold, half ease, deadline and a throwing later clear: selected weather stays null, readiness false, receipt withdrawn, lightning off, publication complete with no pending facts, and its real-UTC sample current. It also requires the failed painter to expose no completed producer sample and verifies subsequent recovery. No factual assertion is weakened. |

The retained drift digests are explicit: original whole output `a6602501cca37a05ddef40a9b0477c9d307521bd0b62df7906dee044e2cf8e6d`; 96 admitted rows `1394c60a6a6139ee6467bf69bfb941c704d73fff53737dc6250d80a11831c1a2`; two full-withdrawal rows `f56c97f134847b107ecae8519d50d6ae28d203a7155037b110dcfee57fc1511f`; two reduced rows `c19ecd6146ee2d1b70dc7be8ff9cc06cd85673fb2a5c94cf6fc3fc6a0bd94818`; all life/wander `a8249f24a1bcee656c4a68532e77e817bf3dfd7ab317152ba5e456e071a129c0`. This exposes the intentional motion difference rather than claiming the old whole digest still passes on the candidate.

### Adapters identified by the complete registered run

The first full run reached older fixture populations that the earlier focused groups did not exercise. These changes are explicit; the first full result remains **FAIL**, and applying an adapter is not a passing verdict.

| Existing file | Exact retained and changed obligations |
| --- | --- |
| [`weather-no-timetable-handoff.test.cjs`](../../tests/weather-no-timetable-handoff.test.cjs) | The 36 original F01/F02 cases gain 13 full-motion companions. All original factual eligibility, exact ages, raw record identity, consumed receipt identity/currentness, evidence identity, targets/readiness, source metadata and population assertions remain. The generation/coordinates/scene/mode block, all three consumer mutants and both pending solar-decode cases remain byte-for-byte unchanged. The intentional visual changes are enumerated below. |
| [`r0041-phase-disc.test.cjs`](../../moon/tests/r0041-phase-disc.test.cjs), G8 fixture only | The two G8 callbacks become async so their authored `setVis` slice runs with the actual complete native dependency closure. The existing shipped Moon runtime, receiver, phase-disc producer and deliberate throwing-request fault remain. Every actual Moon adoption, source, presentability, precision, publication-count, receiver/render-count and no-extra-frame assertion remains, as does the exact prayer/weather publication sequence. Only the static scheduling-shape assertions change to the current restoration stages; new current-geometry and released-gate assertions strengthen the task-end observation. |
| [`r000b-sky-withdrawal.test.mjs`](../../tests/r000b-sky-withdrawal.test.mjs) | All nine original tests and all 26 original assertion statements remain. Source-sliced preview functions now receive actual jobs/currentness, the shared owner, snapshot/clock/host ports and mask slots. Invalid-preview cases supply a genuinely unavailable successor; absent-frame cases supply neither a producer nor a displayed preview. Current-preview controls at ages 0 and 30000 add no-replacement-update assertions. Receipt permission is exact equality, not an always-true stub. |
| [`r0022-baseline-balance.cjs`](../../tests/r0022-baseline-balance.cjs), material/source-custody adapter | The historical startup commit and `ff065aad` material pin remain. The entire current material section has its own exact `6eaa9be0` pin. Exactly two declared resume scheduling seams are reversed before comparing the complete section to its adopted source: `renderMoon` delegates to `paintNativeMoon`, and `prepareSurface` gates the existing PBR/fallback invocation. No phase, geometry, Earthshine or material equation is excluded. The Earthshine counterfactual uses the current exact pin. Only the independently reviewed detail presentation-source hash changes from `c5f336a5` to `bb7cc615`; surface, calendar, precision, kernel, WASM, asset and pre-cache pins remain. |
| [`r0036-mutations.cjs`](../../tests/r0036-mutations.cjs) | One exact source-injection anchor follows the resume-aware capture declaration. The replacement still sets `cloudAuthority` to null, and unchanged R36-07 requires actual ordinary capture to reconcile before reading/drawing cloud bytes. The first full run had 23 killed mutants and one missing-anchor setup case, not a surviving behavioral mutant. |
| [`native-head-handoff.cjs`](../../tests/real-sky/native-head-handoff.cjs) | All six original case predicates remain. Actual `_RAFNOW`, `skySceneIdentity` and `cloudSceneIdentity` execute against controlled accepted clock/coordinate/zone/query inputs. The Moon rig obtains its scene identity from the actual native helper before rendering its one-use head; one setup assertion requires an accepted initial scene. Render counts, epoch, acquisition, retained-head and handoff assertions are unchanged. |
| [`r0034-a1-aureole-lattice.test.mjs`](../../tests/real-sky/r0034-a1-aureole-lattice.test.mjs) | The source-sliced accept fixture binds an actual shared owner, an admitted pack and `displayPackAdmitted=false`. Successful admission must set the flag and install that exact pack. Existing step-8/step-6 dimensions, altitude/azimuth/registration independence, four-field ownership, 1e-12 background agreement, preview-grid pins, deep-night exclusion and 1.5-code ridge bound remain. |

The handoff adapter removes exactly two original assertion-bearing lines, both encoding the superseded per-paint `.08` coverage recurrence:

```js
actual.cov.forEach((v,i)=>assert(Math.abs(v-expected[i])<1e-12,'one ordinary healthy easing step at layer '+i));
after.cov.forEach((v,i)=>assert(Math.abs(v-(state==='wet'?before.cov[i]:before.cov[i]*.92))<1e-12,'ordinary same-record replacement keeps one easing step'));
```

Every other original assertion-bearing line remains verbatim. The healthy F01 capture-before-render/render-before-capture cases and F02 same-record replacement now require the exact displayed origin at unchanged native time, then drive the actual painter at 750, 1500, 2250 and 3000 ms. Expected smoothstep weights are respectively `5/32`, `1/2`, `27/32` and `1`; population, readiness and target assertions remain exact. This changes the obsolete recurrence oracle to the commissioned elapsed-time operator.

The thirteen weather-only immediate-zero cases explicitly use reduced motion, retaining their original zero-raster expectations. Their added full-motion companions use the same missing-model, already-withdrawn, expired/future source or receipt, failed-renewal, simulated-weather and same-record evidence sequences. Each companion requires immediate rejection of the old factual receipt without mutating the stored deck on a pure read, then verifies the real owner's bounded outgoing appearance: exact initial coverage, unavailable/zero-target state, unchanged population and deadline, no growth, and native paints at first withdrawal +4999/+6500/+8000 ms with hold/half/zero coverage. Final capture must be clear. The generation and coordinate failures were genuine runtime defects, not weather-only adapter mismatches; their full-motion zero-pixel assertions remain unchanged and require the shared presentation-identity repair.

For G8, the old static regex required the Moon call to immediately follow `if(on) start(); else stop();` and placed final factual publication inside the Moon-only `finally`. The current checks require exactly one guarded Moon request and the ordered real stages: prayer then weather facts, cloud rebase, deferred geometry gate, pause release, loop start/stop, native current-body preparation, Moon request/sky update, layout, preview resume, and outer final weather publication/gate release. The exact dynamic sequence remains `['prayer-resume','resume-before-exposure','resume-final']`, including the injected Moon exception. The native geometry UTC must additionally equal restoring UTC, and both the deferred flag and `sky-resuming` class must be released before the task returns. Boot, hide and already-visible observations still prohibit extra Moon calls or factual resume publication.

The applied handoff file passed **49/49** in 6.94 seconds with all eight recorded inputs unchanged, including authored native SHA-256 `7a2036bd6012dbde0d0fa64626f4f02c8bdf359bfe2ce860f46796f5607f8af7`. Its TAP digest is `970aab2940a787dc821b49f2021c2f701b453207571c98eb312b3f1fbb9b9cea`. The two focused G8 cases passed **2/2** in 17.29 seconds against the rebuilt shipped Moon bundle, with eleven bound inputs unchanged; TAP digest `69895499616790f0090426b2ccb8d28008aae7a4d99e46705666aedf6615ad0f`. These focused results qualify their named cases on those inputs; they do not substitute for the complete registered result in section 9.

### Pins, population and additive files

[`r002f_rebind_pins.cjs`](../../tools/qa/r002f_rebind_pins.cjs) performs an explicit candidate-only rebind after the deterministic build. In [`native-script-contract.js`](../../tests/native-script-contract.js), it updates the first-paint content pin and exactly two isolated candidate admission records: authored native source and retained legacy-Moon structural control. The latter records the exact generated parent hash. Historical admission records stay unchanged. All three **current** split-body pins—first paint, Moon initial and Moon refinement—are explicitly rebound because selected-cloud forwarding changes the current generated Moon bundles. This does not alter the original initial-receiver manifest or historical admissions. The legacy transform removes the two complete Moon inline tags exactly once and appends the existing legacy host/flag. [`r0017-transport.cjs`](../../tests/r0017-transport.cjs) updates only that exact legacy-control digest assertion. Single-block/single-tag/single-pin guards remain; there is no broad source-hash allowance. The exact Moon successor association is separately reviewed above; the completed build and exact current admissions are recorded in section 9.

[`rlgwo-docs-contract.cjs`](../../tests/rlgwo-docs-contract.cjs) rebinds exactly two delegated-source digest assertions: native-body `a2516ba5` to `c95fdfef`, and generated-entry `66788eae` to the current rebuilt entry. Its pinned optic helper, clamp, invocation and executed force-branch assertions remain unchanged. The explicit rebind tool updates these exact pins; it does not broaden accepted source shapes.

[`regression-population.json`](../../tests/regression-population.json) registers every new top-level test, the shared fixture module, and the display-worker/coordinator tests in the explicit real-sky command and input lists. Existing weather-facts tests remain. The new parity fixtures are pinned historical data; the new QA tools measure/replay behavior. Registration is coverage accounting, not a test verdict. The corrected-source runner-contract/census passed **46 checks**, with `setupErrors=[]` and `sourceUnchanged=true`; its [receipt](evidence/r002f-a2-displayed-state/qualification/census/results.json), raw SHA-256 `62c2dd9ad238b1b40f72898a92c95004c34f46b4e890ce8d73f959f40d7178ef`, includes the generated two-scope instrument. The population declares 37 modules and 58 explicit exclusions. This census was issued before the implementation commit and retains its original working-overlay identity; it is not relabelled as a clean-commit execution.

## 7. Isolated Node host and worker cost observations

The measured sources are the corrected generated-clear implementation. The [full cost interpretation](evidence/r002f-a2-displayed-state/cost/native-display-host-cost-clear-final.md), [host raw receipt](evidence/r002f-a2-displayed-state/cost/native-display-host-cost-clear-final.json), [host execution window](evidence/r002f-a2-displayed-state/cost/native-display-host-cost-clear-final.run.json), [host source binding](evidence/r002f-a2-displayed-state/cost/native-display-host-cost-clear-final.interpretation.sources.json), [worker raw receipt](evidence/r002f-a2-displayed-state/cost/worker-cost-clear-final.json) and [worker binding](evidence/r002f-a2-displayed-state/cost/worker-cost-clear-final-binding.json) retain the full reported timing statistics, sample counts and scope. Earlier shared-load and pre-correction timings are not used for the current numbers.

Reproduce the two independently timed workloads from the repository:

```sh
node tools/qa/bench_native_display_host.cjs 12
node tools/qa/bench_native_display_worker.mjs 24
```

The fresh isolated host run measured warm refined composition medians of **13.463–14.412 ms** with steady weather and **15.160–16.053 ms** during a ready gas transition. Complete cold preview handover cost **96.527–266.461 ms**. These are material main-path costs. The independent worker run keeps full-catalogue preparation off the main presentation path, but preparation latency and endpoint-copy spikes remain material and are reported separately.

These receipts qualify measured Node source/RPC costs for the corrected cross-bundle clear-resource implementation. They do not establish browser frame rate, visual smoothness, whole-device-frame latency, or a universal deadline. Earlier source runs and overlapping attempts are not used below.

### Recorded runs and source binding

Host command: `node tools/qa/bench_native_display_host.cjs 12`; `2026-12-01T11:01:56.609484+00:00` to `2026-12-01T11:02:26.646523+00:00`; 30.037 s; exit 0.
Worker command: `node tools/qa/bench_native_display_worker.mjs 24`; `2026-12-01T11:02:56.882215+00:00` to `2026-12-01T11:03:20.046095+00:00`; 23.164 s; exit 0.

Each window had one team numerical workload, with other team tests/builds/benchmarks stopped. Other host infrastructure was not controlled. The two benchmarks ran separately and must not be treated as one simultaneous browser pipeline.
Environment: v24.22.3; AMD EPYC 9V74 80-Core Processor.

All 71 host-bound inputs and 64 worker-bound inputs were unchanged during their recorded runs and matched again during interpretation. All 60 shared inputs match exactly between receipts. Native source: `7a2036bd6012dbde0d0fa64626f4f02c8bdf359bfe2ce860f46796f5607f8af7`. Host tool: `77bcc2671bd445615c480f78a132bbe70567be817ed5111baace645dafaacdf0`. Worker tool: `768e744c8beeb89b28fc3aa0860e20baccdf04ef320fc415a86d35e3fcd432a7`.

| Artifact | SHA-256 |
|---|---|
| Host raw receipt | `b5cc84a54d9f0e0a4e7d2fda4eed3d67e6fa47b7ef82adf42cca170d91cbf074` |
| Host run metadata | `f56d046806423d1fca608bd5cfb72cb6f953d9630974aecb16e89ef35dfd2609` |
| Worker raw receipt | `b6bf6016909cebe4d9b24b997bdcb38915f7d5c2035bb799d194af5f41c286c5` |
| Worker binding | `e5886df51b6ac7672d0ac01a1761ff28e535e43a56b15efb7e8175a2a6d93366` |

### Refined main-path composition

Times are median / p95 / maximum in milliseconds. Cold is the first call of that path in this process, not an OS-cold process.

| Scene | Cold first compose | Steady median / p95 / max | Transition median / p95 / max | First transition compose |
|---|---:|---:|---:|---:|
| day | 33.342 | 13.463 / 23.158 / 23.158 | 16.053 / 21.602 / 29.420 | 21.998 |
| twilight | 31.980 | 14.412 / 36.264 / 36.264 | 15.395 / 23.544 / 25.363 | 33.822 |
| night | 41.183 | 13.595 / 19.582 / 19.582 | 15.160 / 21.229 / 25.101 | 19.628 |

Each scene made 15 steady compositions and 30 transition compositions. After discarding the first three calls of each operation, the reported populations are n=12 and n=27. All 30 transition compositions built exactly once. Worker completion adds an additional publication opportunity, so the transition has twice the compose count in this scenario; similar per-call cost does not imply equal aggregate work.

Each scene wrote 15 leading-row steady results (3,607,500 bytes total). The transition wrote 30 results, including 16 full frames (14,391,000 bytes total). The prepared-result callback is inclusive of the publication it invokes; its median/p95/max was 16.196 / 21.678 / 21.678 ms (day), 15.462 / 21.343 / 21.343 ms (twilight), 15.632 / 25.189 / 25.189 ms (night). Nested operation timings overlap and must not be added.

There were **zero full 8,921-source numerical samples inside the measured main host spans**. An assertion keeps actual display-worker preparation outside those spans; the controlled host run recorded seven full-catalogue worker-handler samples per scene. The main preview catalogue contains 921 sources. This does not mean zero main-thread work: existing preview atmosphere production, bright-source work, foreground joins, encoding, publication, and transport remain explicit costs. Accepted baseline producer setup is outside the timed host span.

The sample sizes are small. Under nearest-rank reporting, p95 at n=12 or n=5 is the sample maximum. These observations are not percentile or responsiveness guarantees.

### Host submission and clone costs

| Scene | First 12.402 MB endpoint clone | 4.823 MB handover endpoint clone | Endpoint clone amortized over 16 requests | Small request median / p95 / max | Boot clone min / max |
|---|---:|---:|---:|---:|---:|
| day | 34.285 | 2.191 | 2.280 | 0.037 / 0.071 / 0.071 | 4.218 / 16.119 |
| twilight | 5.836 | 1.072 | 0.432 | 0.038 / 0.073 / 0.073 | 15.438 / 16.051 |
| night | 3.036 | 3.114 | 0.384 | 0.036 / 0.043 / 0.043 | 2.659 / 3.047 |

Each scene sent two endpoint packets, once per worker/epoch/revision, plus 14 small prepare-request packets. The tool asserts endpoint uniqueness. The maximum observed initial endpoint clone was **34.285 ms**. Its cause was not profiled. Clone cost remains main-thread transport work; a worker-ready callback may dispatch it outside the first compose span. It must not be assumed included in every cold compose number or hidden by amortization.

### Complete preview handover and hydration

| Scene | Cold complete update | Numerical preview inside it | Bright 921-source render | First borrowed-raster view | First hydration | Warm complete update median / p95 / max |
|---|---:|---:|---:|---:|---:|---:|
| day | 266.461 | 201.094 | 10.392 | 13.422 | 0.434 | 8.614 / 12.082 / 12.082 |
| twilight | 202.659 | 135.155 | 13.781 | 12.261 | 0.353 | 8.193 / 10.674 / 10.674 |
| night | 96.527 | 30.117 | 19.888 | 13.323 | 0.253 | 8.770 / 8.898 / 8.898 |

| Scene | Warm borrowed view median / p95 / max | Warm hydration median / p95 / max |
|---|---:|---:|
| day | 0.011 / 0.019 / 0.019 | 0.006 / 0.010 / 0.010 |
| twilight | 0.009 / 0.014 / 0.014 | 0.003 / 0.004 / 0.004 |
| night | 0.012 / 0.019 / 0.019 | 0.005 / 0.005 / 0.005 |

Preserved preview cadence produced eight warm updates per scene, with five retained observations after the first three were discarded. Cold handover performed one measured bright-catalogue render per scene; the warm phase performed none. Hydration registers existing arrays and source associations and is only a small part of the complete update.

Borrowed raw full/gas raster conversion occurs once per immutable raster; the tool asserts that warm handover does not repeat a full-frame encode. Current foreground regional encoding still occurs. Warm handover made 16 canvas writes, including eight full frames, so no repeated full-frame encoding does not mean no full-frame writes.

### Actual displayed-wind acknowledgment

The main steady/gas comparison keeps cloud wind constant. A separate section measures the actual native scalar admission/acknowledgment owner, compatible-scene identity, and original motion integrator with alternating wind/speed targets. Each of 15 acknowledgments per scene changes displayed velocity and closes a positive 37 ms interval using the previous displayed velocity before installing the new record. Independent phase assertions check that ordering. Three initial calls are discarded, leaving n=12.

| Scene | First changed-wind acknowledgment | Warm median / p95 / max | Actual changed acknowledgments |
|---|---:|---:|---:|
| day | 0.020742 | 0.006050 / 0.011978 / 0.011978 | 15 |
| twilight | 0.093111 | 0.005728 / 0.018248 / 0.018248 | 15 |
| night | 0.010206 | 0.005568 / 0.007021 / 0.007021 | 15 |

The scalar acknowledgment copies 14 numbers, not a raster. Native puff rasterization is excluded. This separately warmed microtiming is not added to or subtracted from inclusive host totals, and its different JIT/allocation context does not establish that changing wind is cheaper than unchanged wind. Ordinary transition acknowledgment median/p95/max was 0.021322 / 0.084517 / 0.107843 ms (day), 0.024246 / 0.032700 / 0.044487 ms (twilight), 0.026420 / 0.037256 / 0.076626 ms (night).

### Actual worker-thread latency

The worker benchmark uses real Node worker threads and the pinned full catalogue. Each scene runs 24 hold requests and 24 ease requests, awaiting each response. Accepted UTC advances by a controlled 50 ms step; this is not a 20 FPS wall-clock load test. No initial samples are discarded in this benchmark. The hold phase includes the first request and worker startup. The client uses one active request and one newest pending request; this serial benchmark does not measure sustained overload or coalescing throughput.

| Scene / phase | Main request median / p95 / max | Round trip median / p95 / max | Requests |
|---|---:|---:|---:|
| day / hold | 0.071 / 0.136 / 0.268 | 35.524 / 149.683 / 1001.520 | 24 |
| day / ease | 0.071 / 0.096 / 0.113 | 33.968 / 150.279 / 367.565 | 24 |
| twilight / hold | 0.059 / 0.102 / 0.131 | 25.790 / 132.142 / 865.558 | 24 |
| twilight / ease | 0.058 / 0.117 / 0.177 | 34.892 / 165.543 / 166.342 | 24 |
| night / hold | 0.059 / 0.092 / 0.124 | 19.978 / 126.800 / 749.001 | 24 |
| night / ease | 0.076 / 0.112 / 0.139 | 32.838 / 141.642 / 149.953 | 24 |

The cold-containing hold maxima were 1,001.520 ms (day), 865.558 ms (twilight), and 749.001 ms (night). These are complete response latencies, not main-thread blocking durations. The benchmark does not separately attribute their startup, compute, and scheduling components. Ease round-trip p95 values remain 150.279 / 165.543 / 141.642 ms; moving computation off the main thread does not remove the latency.

| Scene / phase | Fresh full sample + compose: n; median / p95 / max | Cached-stars compose: n; median / p95 / max |
|---|---:|---:|
| day / hold | 2; 145.864 / 618.074 / 618.074 | 22; 33.415 / 72.795 / 78.926 |
| day / ease | 10; 107.673 / 365.071 / 365.071 | 14; 28.655 / 37.801 / 37.801 |
| twilight / hold | 2; 129.947 / 561.228 / 561.228 | 22; 23.338 / 57.549 / 61.155 |
| twilight / ease | 10; 127.768 / 163.410 / 163.410 | 14; 31.529 / 35.063 / 35.063 |
| night / hold | 2; 124.881 / 495.415 / 495.415 | 22; 18.345 / 54.754 / 54.882 |
| night / ease | 10; 102.789 / 147.936 / 147.936 | 14; 29.003 / 39.307 / 39.307 |

Every scene performed two fresh full-catalogue samples during hold and ten during ease: 12 actual samples across 48 requests, with cached stellar planes used for the other 36 responses. Those engine timings include the associated numerical gas/plane composition. They exclude client-side final foreground/publication and do not themselves include the complete RPC round trip.

| Scene | Worker postMessage median / p95 / max | Result handler median / p95 / max | Endpoint packets / requests | Largest 2 ms heartbeat gap |
|---|---:|---:|---:|---:|
| day | 0.043 / 0.072 / 19.307 | 0.053 / 0.163 / 0.227 | 1 / 48 | 20.102 |
| twilight | 0.038 / 0.090 / 20.346 | 0.031 / 0.050 / 0.222 | 1 / 48 | 22.373 |
| night | 0.046 / 0.089 / 1.874 | 0.033 / 0.057 / 0.124 | 1 / 48 | 4.860 |

The actual-thread transport submits its endpoint pair once per scene and carries request metadata on later messages. postMessage maxima were 19.307 / 20.346 / 1.874 ms; small main-request medians do not erase these dispatch spikes, including dispatch initiated by worker readiness. The heartbeat runs without concurrent host composition, DOM or device-Moon work; its gap is not a browser responsiveness or FPS result.

### Memory and copy boundaries

At 325×530, one Float64 RGB plane is 4,134,000 bytes and one RGBA plane is 689,000 bytes. A 185-row foreground uses 1,443,000-byte RGB planes and 240,500-byte RGBA planes.

- Each refined composition allocates a 1,443,000-byte calendar-region RGB result and a 1,443,000-byte foreground RGB result, plus a 481,000-byte calendar mask. Controlled cloud and Moon captures each provide 240,500 RGBA bytes.
- A steady unchanged full sky allocates/writes the 240,500-byte leading RGBA result. A changed prepared full sky allocates 689,000 output bytes, encodes the leading region, and copies the 448,500-byte already encoded tail. A borrowed pair can require another leading cloud-RGBA copy. There is no repeated full-catalogue sampling in this presentation path.
- Main endpoint submission clones flat numerical arrays once per worker/epoch/revision. The worker validates/copies two gas endpoints, precomputes their light planes once, and retains current target diffuse data and one cached direct-star plane. No recursive old frame/transition ancestry is retained by these endpoint slots.
- Worker preparation allocates current gas, full linear output, and (when diffuse light is present) combined background planes, then two encoded RGBA planes. In the measured diffuse case, these per-result planes account for 13,780,000 bytes. The worker transfers their buffers. It copies/transfers one additional 4,134,000-byte stellar plane only when the stellar sample changes; cached replies reuse the client’s previous stellar plane. Target diffuse remains available through the client’s endpoint reference.
- The measured maximum unique typed-array bytes reachable from one returned raster was **22,048,000 bytes** in every worker phase. That includes reused target diffuse and cached stellar planes. It is neither 22 MB freshly allocated per reply nor a bound on process peak memory. Catalogue objects, source lists, validated endpoints, worker caches, host records, in-flight transfer overlap, and garbage-collection retention are outside that metric.
- Source structure retains two endpoint gas/light pairs, one target diffuse plane, and one direct-star plane in this diffuse worker scene: six RGB planes, or 24,804,000 bytes, before transient result arrays and non-raster data. Validation temporarily constructs replacements before discarding old endpoints. No heap/RSS high-water mark was measured.
- Preview hydration registers existing planes and source associations. Inline host counters observe authored typed-array allocations/copies; imported numerical operators report result sizes separately. They are not a complete heap profile, and a zero inline counter does not mean an entire operation allocates nothing.

### Scope and exclusions

Actual authored host bodies run in the Node realm with lexical fixture bindings to avoid contextified-VM global-proxy lookup distortion. Numerical algorithms are the authored implementations. Scene/time, accepted-frame production, foreground capture, canvas writes, mask readiness, and worker transport are controlled host boundaries. The host uses the actual display-worker handler on a queue and asserts preparation is outside measured host spans. The separate worker run uses real Node worker threads.

Excluded from host timings: browser paint/compositing, GPU upload/readback, CSS-mask PNG encode/decode, native cloud puff rasterization, browser worker startup/scheduling, and device-resolution Moon composition including selected-cloud upload/projection. The worker timing includes Node thread startup in the cold-containing phase, but not browser worker behavior. Neither receipt includes simultaneous actual browser host/worker/device-Moon contention.

The bounded ownership and correctness claims rely on their separate functional and mutation evidence. These measurements add cost observations; they do not qualify pixels or prove a universal browser deadline.

### Generated and authored byte sizes

The coherent rebuilt entry is `08b17994893fd586125fbc83eed650c6236cdedaece108841efc3bbf79c17b07`. The [size receipt](evidence/r002f-a2-displayed-state/qualification/generated-size.json), raw SHA-256 `150d60ecfc991e4b99f7a022dc3702d222df5c8372cfc8cf7bc2cf3cdca7da4f`, measures uncompressed files against preferred dependency `1ca9cc10358a4545bb4f4be401ff5ec913d98544`.

| File or source group | Preferred-base bytes | Candidate bytes | Increase |
| --- | ---: | ---: | ---: |
| `index.html` | 1,765,712 | 2,043,487 | 277,775 (15.732%) |
| `offline.html` | 81,929,677 | 82,240,085 | 310,408 (0.379%) |
| `src/native/index.html` | 486,125 | 498,472 | 12,347 (2.540%) |
| `real-sky/native-worker.js` | 169,865 | 171,504 | 1,639 (0.965%) |
| `real-sky/native-display-worker.js` | Absent | 216,027 | 216,027 |
| New authored display worker/client/engine modules | Absent | 19,829 | 19,829 |

The new authored group consists of 1,820-byte `native-display-worker.mjs`, 8,628-byte `native-display-client.mjs` and 9,381-byte `native-display-engine.mjs`. The generated display worker is also embedded in delivery assemblies, so these rows must not be summed as independent runtime allocations. The larger entry is a concrete delivery/parse-cost consideration. File sizes do not measure compression, caching, browser parse/worker startup, transfer cost or input latency.

## 8. Disposition of named limitations and browser-only work

| Named limitation | Implemented countermeasure and executable check | Remaining qualification |
| --- | --- | --- |
| L-GAS-AGE | Conservative flat origin UTC, absolute 30 accepted seconds, independently measured provenance; explicit current-target degradation resolves failed changed-weather preparation even when accepted UTC is fixed | Complete registered result in section 9; browser continuity at the bounded swap |
| L-DECODE | Original-capture/first-retention five-second pair cap; final candidate-pair guard; same-opportunity clear fallback; exact cloud/Sun/current-Moon selection; compatible ready-resource and finite moving-alpha recovery; fault/M0 tests | Actual CSS mask/compositor application, including a platform decode that never resolves |
| L-MEMORY | Fixed endpoint/result/candidate slots, no raster ancestors, active/latest worker bounds and interrupted-target tests | Browser heap/GPU high-water and reclamation; no claim that the whole product has only two image resources |
| L-DIAGNOSTIC | Shared derived phase/transition state replaces independent stale transition diagnostics; displayed pair statistics/receipt travel with actual bytes; unchanged-renewal and held-preview-statistics controls | Complete diagnostic/source result in section 9; a readout is not visual-motion proof. |
| L-CPU | Full catalogue and gas work off the presentation thread; prepared encoded tail; no sync fallback; lazy-raster getter control | Measured Node costs and transport/latency limits in section 7; browser input/paint/cadence clips remain separate |
| L-LOCAL-REFERENCE | Reusable repository fixture, explicit source-root selectors and repository-relative commands replace the old unpublished probe reference | Concrete local-reference detector with a positive control, exact-old-head RED, retained repository-relative evidence paths and final registered attribution |

The implementation and tests address these source-contract failures; “resolved” at this boundary must not be read as completed product qualification. Browser-only obligations remain: actual Sun obstruction and cloud-mask continuity at handover; any pre-script restoration frame; real visibility, off-screen and BFCache behavior; device-resolution Moon presence/opacity/texture and scintillation; live 15–60 second motion; M0/full override without flash; input/paint responsiveness; memory high-water; and separate physical/experiential judgments over representative day, twilight and night weather transitions. The [repository gates](../../AGENTS.md) and [Moon qualification](../moon/QUALIFICATION.md) still apply. No new browser run is claimed here.

## 9. Final receipt ledger and replay commands

### First complete run: retained FAIL

The first complete registered run executed **87 of 87 planned commands** on unchanged bound sources. Its verdict is exactly `FAIL`, with `sourceUnchanged=true` and runner `setupErrors=[]`. The raw `results.json` SHA-256 is `62709a4ceed124c6fad6f5bcb9f33a0c3888334749901e8514d84888a201a379`. Eleven commands returned unexpected failures. Existing declared failures and TODOs keep their prior ledger status; none of the new findings is waived or added to that ledger.

| Command | Observed unexpected failures | Disposition before the repeated full run |
| --- | --- | --- |
| `native-test-glob` | 29 of 1652 cases; 1619 passed and four remained TODO | Eighteen handoff findings split into three obsolete recurrence expectations, thirteen weather-only visual-zero setups, and two genuine generation/coordinate runtime defects. Remaining findings include the elapsed-rebase discriminator, five missing tracked delivery receipts, optional-clear and two mutation fixtures, the exact wind-reader census, and the loopback transport environment. Each retains its own repair or restoration; this is not a blanket stale-test classification. |
| `r0022-baseline-balance` | 3 of 37 case lines | Exact reviewed material/presentation-source custody and six declared deck aliases; whole scientific equations and physical constants remain protected. |
| `native-test-glob-mjs` | 9 of 19 | Complete the sliced preview fixture's real snapshot/host/shared-owner dependencies; all nine case assertions remain. |
| `r0036-mutations` | One missing mutation anchor | Move the exact injector to the current declaration; keep the actual reconciliation discriminator. |
| `real-sky-mjs` | 1 of 442 | Split inside-cap failure retention from the original 21000 ms expired-pair scenario, preserving strict withdrawal and 21100 ms recovery in its companion. |
| `real-sky-native-head-handoff` | Setup failed before case lines | Bind actual accepted clock and native scene helpers, including `_RAFNOW`; keep all six original case predicates. |
| `moon-tests-cjs` | 3 of 246 | Restore the exact tracked retained quality fixture and complete the two G8 native restoration fixtures without replacing the actual Moon runtime. |
| `py-real-sky-generator_atomicity_test` | 4 of 12 | Three builder-copy failures were `ENOSPC`; the other identified a newly duplicated inline-script escaping site. Reuse the existing escaping helper instead of widening the substitution census. |
| `py-test_r0007_public_delivery` | Import/setup failure | Restore the exact tracked delivery request template. |
| `py-test_verify_v1_pages` | 21 fixture-loading failures | Restore the exact tracked deployed-Pages evidence. |
| `real-sky-r0034-a1-aureole-lattice` | 6 of 7 | Bind the actual display owner/admitted pack and verify its admission flag; preserve numerical/lattice bounds. |

Exact sparse tracked evidence is restored from the identified repository objects; it is not regenerated to new expectations. The builder repair moves the existing `inline_js` definition before display-worker boot assembly and calls it from that assembly, replacing the duplicated `json.dumps(...).replace(...)`. It preserves generated bytes and the existing explicit substitution-census exemption. No generator-atomicity assertion changes.

The native-glob process took 1082.370 seconds for 1652 cases under the former 1200-second process budget. The declared command budget is increased to 1800 seconds to accommodate the additional identity/motion/companion cases and previously setup-blocked fixtures. No test's component age, pair deadline, factual assertion, mutation obligation or expected-failure entry is relaxed. The repeated runner writes to a capacious external temporary output parent and uses `NODE_USE_ENV_PROXY=0` for its contained loopback servers; these address the observed capacity and proxy failures. The pre-correction repeat completed with the verdict recorded next; the later corrected-source run has its own identity and result.

### Pre-correction repeat: retained declared-pass verdict

The second full run completed all **87/87** registered commands and returned exactly **`PASS_WITH_DECLARED_FAILURES (10)`**, with `sourceUnchanged=true` and `setupErrors=[]`. Its raw receipt SHA-256 is `223be4eaaf41eae5c7f428748b21372d4b9696678b60c96648fa235f7fc814b7`. Native-glob counts were 1,672 pass, zero fail and four existing TODOs out of 1,676; the real-sky module population passed 443/443. The expected-failure ledger was unchanged. That run preceded the generated-clear-scope correction and is development evidence, not the final corrected-source verdict.

The same final generated-scope instrument then passed **12/12** against the rebuilt corrected product, including the two healthy-control-first mutant tests. Four affected preview fixture groups plus the coordinator passed **98/98**. Successful builder recovery after a filesystem-capacity interruption wrote two remaining outputs; the next build wrote zero of 118. The three outputs completed before the interruption and the recovery are separately recorded. No generated file was hand-edited. The complete corrected-source run binds clean implementation `0e82ae15782f3782af7ac340b1e49855e1075473`. This report and the retained receipts belong to a subsequent evidence-only update; section 10 keeps those identities distinct. The [98-case focused output](evidence/r002f-a2-displayed-state/qualification/focused/clear-fixture-owner-green.tap) is retained without inventing a separate execution-time source-hash receipt. The [interrupted-build record](evidence/r002f-a2-displayed-state/development/generated-clear-build-interruption.json) preserves the capacity error and builder recovery chronology.

### Corrected-source build, admission and census

The successful complete builder wrote **2 outputs, left 116 unchanged and removed 0**. This followed an `ENOSPC` interruption after `real-sky/native-display-worker.js`, `real-sky/native-sky.js` and `index.html` had been published; the interrupted attempt did not publish the inventory and its partial sibling was removed. The successful recovery is therefore not described as a pristine first attempt. The immediate next builder run wrote **0 outputs, left 118 unchanged and removed 0**. Both complete receipts agree on entry `08b17994893fd586125fbc83eed650c6236cdedaece108841efc3bbf79c17b07` and inventory `1d57ba5e69c6b01a64e862d350e683e1a8cba9b2fee53afd28284b1ce6cc0ac9`. The generated files were rebuilt through their owner; none was hand-edited.

| Completed obligation | Recorded result and retained source |
| --- | --- |
| Coherent build and repeat | [First complete receipt](evidence/r002f-a2-displayed-state/qualification/build/build-first.json), raw SHA `380a60bea87851866e1c93afa3324c97722d9ae885491f13676340482f9d8ad3`; [zero-write second receipt](evidence/r002f-a2-displayed-state/qualification/build/build-second.json), raw SHA `af66ce99af8e38db8c9800c03224500e00baa51da1224d090a74eabba6066c00` |
| Exact candidate admission and pins | [Pin receipt](evidence/r002f-a2-displayed-state/qualification/build/pins.json), raw SHA `cd637bab25d02111f58333d8a3e22b7ae4ada989c740535b097379eee0ddcb01`; authored native `7a2036bd6012dbde0d0fa64626f4f02c8bdf359bfe2ce860f46796f5607f8af7`; legacy control `b5552c2a14c9d9231b10b0a8ace48af491a7ae4ac695f0a69a612d83e71adef3`; generated parent `08b17994893fd586125fbc83eed650c6236cdedaece108841efc3bbf79c17b07` |
| Three current split pins | First paint `40cbb7430a42f61d55945812b9f42c783a4752ec39c9f0e4917fcef34fb585de`; Moon initial `471dbff21797a6f06a08debb33e7f3bc6e15edda5c51c1904ebfdaaefb04ea6e`; Moon refinement `3add7a35314739791cc72fb81803112e6fe5a75447e001b1e92f9a7479838441`. Historical admissions and the original Moon manifest remain separately protected. |
| Frozen V1 / Pages prerequisite / negative control | Three PASS lines in the [V1 receipt](evidence/r002f-a2-displayed-state/qualification/build/verify-v1.txt), raw SHA `c5967cdda99e71a4e605de899a61216d93dda81e525e8548c3a8a725dcf47dd3`. The Pages check is an inclusion/configuration preflight, not a deployed-site check. The disposable altered V1 file is rejected. |
| Complete registration census | PASS, **46 checks**, `sourceUnchanged=true`, `setupErrors=[]`; [receipt](evidence/r002f-a2-displayed-state/qualification/census/results.json), raw SHA `62c2dd9ad238b1b40f72898a92c95004c34f46b4e890ce8d73f959f40d7178ef`. Its original pre-commit overlay identity is retained. |
| Corrected generated bundle scopes | **12/12 PASS**, including both identity mutants, identical instrument before/after and seven source/input hashes unchanged; [receipt](evidence/r002f-a2-displayed-state/qualification/generated-clear-scope/receipt.json) |
| Affected fixtures and coordinator | **98/98 PASS** in the [focused output](evidence/r002f-a2-displayed-state/qualification/focused/clear-fixture-owner-green.tap); final-source execution attribution comes from the complete registered run below |
| Isolated costs | Fresh host **71-input** binding and worker **64-input** binding, all unchanged and 60 shared inputs equal; numerical costs and exclusions are in section 7 |

The original Moon source manifest is `f1184150163bb992279fe7a4f031917cd71d8558b2951b1997bf8dd67a3705f5`; its reviewed successor association is `9190736a290aaf0eb72605e28a68cda875f99219c7514f74ad34a4cd3575e9f0`. The full-source evidence does not broaden those exact allowlists or grant browser rendering qualification.

### Complete registered qualification on the implementation commit

The full run uses clean implementation `0e82ae15782f3782af7ac340b1e49855e1075473`, tree `41174ef57974cf46a93a6df3a084a52fc1c027d2`, directly on `1ca9cc10358a4545bb4f4be401ff5ec913d98544`. Its launch receipt records `workingChanges=[]`. The terminal [registered receipt](evidence/r002f-a2-displayed-state/qualification/registered/results.json) must be read with its exact verdict, per-command counts, declared exclusions and source identity:

| Final complete-run field | Recorded value |
| --- | --- |
| Verdict | **PASS_WITH_DECLARED_FAILURES (10)** — exact terminal runner verdict |
| Executed / planned commands | **87/87** |
| Command dispositions and counts | 82 PASS commands and five commands carrying existing declared entries; native glob 1,684 pass, zero fail and four TODOs out of 1,688; real-sky module population 443/443; Moon population 248/248; no unexpected failure, nonexecution or pass |
| Source unchanged throughout execution | `true` |
| Runner setup errors | `[]` |
| Raw terminal receipt SHA-256 | `48e0f54cc8142bc01691b0416c036ff61c419ac67394e7f9f3b886a9322ac4ad` |
| Expected-failure ledger | `tests/expected-failures.json`, SHA-256 `6e952b6b73be6589a8e8433b82420a67666ec11abd4dd159292894a68b34d968`; terminal declarations/exclusions: six declared nonexecutions (`R28-L01`–`R28-L04`, `R28-L08`, `R28-L09`) and four expected failures (`R28-L10`, `R28-L13`, `R28-L15`, `R28-L16`); zero unexpected dispositions. The five affected commands are `native-test-glob`, `r0022-lunar-consumers`, `r001d-mutations`, `r0022-lunar-consumers-direct` and `vendor-scientific` |
| Builder atomicity in this run | 12/12 PASS, zero failures or nonexecutions in the [actual registered command log](evidence/r002f-a2-displayed-state/qualification/registered/py-real-sky-generator_atomicity_test.log); no extra optional re-execution |
| Scientific/native parity and unchanged renewal | The 24 scientific cells, 12 native cells and unchanged-renewal controls passed within `native-test-glob` (1,684 pass, zero fail, four existing TODOs); real-sky owner/worker companions passed within `real-sky-mjs` (443/443). The parity scopes and hash oracles remain those in section 5; this row identifies their containing registered commands |

Counts from overlapping focused and registered populations are never added into a unique-test total. The 16-case host, 26-case coordinator, 49-case cloud, 93-case legacy-host, 12-case selected-Moon and 12-case generated-scope populations retain their individual instruments and earlier snapshot scopes. The complete runner adjudicates the current registered set; earlier GREEN observations do not substitute for it. Both earlier complete runs remain retained: the original FAIL and the pre-correction declared-pass verdict.

### Replay commands

All commands run from a complete candidate checkout. `RECEIPTS` names a chosen output parent; each runner directory must be new. These commands describe the recorded build/gate operations and do not launch new work merely because the report is opened.

```sh
python tools/build_native.py
node tools/qa/r002f_rebind_pins.cjs
python tools/build_native.py
python tools/verify_v1.py --check-pages --negative-control
NODE_USE_ENV_PROXY=0 python tools/cp9/run_native_regressions.py \
  --output "$RECEIPTS/final-census" --select native-runner-contract
NODE_USE_ENV_PROXY=0 python tools/cp9/run_native_regressions.py \
  --output "$RECEIPTS/final-registered"
```

Focused replay locates a failure but does not replace the complete registered verdict:

```sh
node --test --test-reporter=tap --test-concurrency=1 \
  tests/r002f-displayed-state.test.cjs \
  tests/r002f-cloud-presentation.test.cjs \
  tests/r002f-cloud-publication.test.cjs \
  tests/r002f-preview-resume.test.cjs \
  tests/r002f-resume-celestial.test.cjs \
  tests/r002f-moon-cloud-display.test.cjs \
  tests/r002f-generated-clear-scope.test.cjs \
  tests/r002f-transition-boundaries.test.cjs \
  tests/real-sky/native-displayed-state.test.mjs \
  tests/real-sky/native-display-worker.test.mjs \
  tests/real-sky/native-construction-ownership.test.mjs \
  tests/real-sky/native-host-composition.test.mjs \
  tests/real-sky/native-weather-withdrawal.test.mjs
```

## 10. Tested implementation and evidence-only delivery

The implementation tested by the complete runner is **`0e82ae15782f3782af7ac340b1e49855e1075473`**, tree **`41174ef57974cf46a93a6df3a084a52fc1c027d2`**. The later commit containing completed report text and retained evidence is a delivery record, not the runtime/test tree the runner executed. Neither this report nor the packet rewrites the runner's recorded HEAD to that later commit.

Delivery carries a separate protected-tree comparison against the tested implementation; the draft PR identifies the later exact head and its final comparison. Its permitted changes are the agreed report/documentation and retained-evidence paths only; runtime sources, numerical assets, tests, fixtures, build tools, generated delivery files, pins and registration must remain identical. Any change outside that set requires new relevant qualification. The [protected-tree comparison](evidence/r002f-a2-displayed-state/qualification/evidence-only-delivery-currentness.json) records the exact unchanged entries. The draft PR identifies the subsequent documentation/evidence-only commit and its advisory Pages git-tree projection. No built or deployed site is claimed. The tested commit can be stated in a committed report without inventing a self-referential hash for the report's own delivery commit.

The packet index gives raw and path-normalized SHA-256 values separately. Embedded original execution digests retain their original meaning; repository-relative retained locations replace machine-specific origins. Its README opening, index status and final qualification fields must agree with the terminal runner verdict. Historical/development source limitations remain explicit after final receipts are added.

Browser and owner acceptance, integration with the weather-facts prerequisite and main, merge, and deployment remain separate gates. The completed source/Node record does not replace representative transition clips, device/compositor behavior, or independent physical and experiential assessment.
