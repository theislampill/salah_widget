# R002F-A2: displayed-state evidence and assertion inventory

Status: implementation candidate, 2026-12-01. The first complete frozen-input regression run executed all 87 registered commands and returned **FAIL**. Its findings and subsequent repairs are recorded below; the repeated full-source qualification, generated-output and final cost receipts are pending. This report does not grant browser, physical-fidelity, experiential-fidelity, merge or deployment qualification. Refs #96.

The implementation contract is [one committed display state](R002F-A2-displayed-state-design.md). This report records the tests, their observation boundaries, the rejected candidate's behavioral failures, and every intentional change to an existing assertion in this delta. Historical and intermediate results below are observations of the identified inputs; they are not a final verdict on later source changes.

## 1. Source identity and ownership

| Role | Exact input |
| --- | --- |
| Rejected easing candidate | `0b0f8f737dc38986c41a6eb2ae9af095737f5934` |
| Initial fallback base, including prerequisite weather facts | `2c2c611eeabada611fff8c6224bbec6633d97238` |
| Incorporated preferred dependency | `1ca9cc10358a4545bb4f4be401ff5ec913d98544`, direct child of the fallback base; easing remains the candidate overlay |
| Implementation branch | `pro/r002f-a2-easing-20261201` |
| Historical main used for unchanged scientific/painter output | `004339e4741a4478c49dc963489f4ad50f3cf20d` |
| Final candidate commit/tree and generated entry hash | **PENDING final build and retained qualification receipts** |

The preferred weather-facts branch was absent at intake, so implementation started from the commissioned fallback `2c2c611e`. A later remote check found `claude/r002f-a2-weather-facts-20261201` at `1ca9cc10358a4545bb4f4be401ff5ec913d98544`, containing the small no-profile fallback follow-up described by the owner. That dependency is now incorporated exactly. Its inherited no-profile weather-publication tests and source admissions are dependency changes, not easing assertion changes. The full native DOM comparison now identifies `1ca9cc10` explicitly; its twelve rows were verified identical to the earlier `2c2c611e` rows, and the checked-in factual-state fixture is rebased to the preferred dependency. The final frozen-input rerun remains separate.

The unavailable whole-scene refactor is not a prerequisite. The preview and refined numerical producers remain separate. Their presentation state is shared through [`NativeDisplayedSky`](../../real-sky/native-displayed-state.mjs): actual committed gas/exposure, conservative gas origin time, flat transition endpoints, the stellar publication watermark, and the cloud/Sun-mask pair actually published. A new numerical result or a change of presenter cannot invent a new outgoing image.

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

Other actual-host defects exposed during integration were failure retention bypassing pair permission, synchronous refined detail rejection bypassing that failure path, and refined retirement deleting a current preview's CSS Sun mask. Preserved or added assertions exercise worker/detail failures before and after the original five-second pair cap, exact current-preview ownership through retry/disposal/replacement, and pending successor decode in both motion modes. The post-boundary construction/composition/withdrawal run passed **93/93**: 41 construction, 20 composition and 32 withdrawal cases, with ten recorded source/input hashes unchanged during its 10.37-second run. This includes the four final-write cases and both M0 ready-resource rejoins. It predates the final Moon wiring and coordinator failure repair; the registered frozen-source gate remains pending.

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

The corrected coordinator, SHA-256 `d8918702b8036004f592acc4346bac66b8c9e6b9f4f3509a532578506f53a84c`, records a revision/epoch-fenced preparation failure, clears settled pending state and sends one publication notification. A failed revision makes no further preparation attempts. Its already-complete current producer may be offered directly only when the producer's actual stellar UTC is at least the shared floor. It uses real target gas/stars/origin and weight 1; only a successful final commit ends the outstanding ease. Gas-age, actual stellar and cloud-pair admission remain unchanged. A new producer gets a new bounded attempt; late old-revision failure cannot degrade it. No retry loop, synchronous full-catalogue fallback or old-star relabeling is introduced.

Five additive owner cases cover fixed-clock unavailable/error, rejection below the stellar floor and later fresh recovery, old-revision isolation, and a killed `failPreparation` no-op mutant. The two fixed-clock cases were behavioral RED before repair. The maintainer reported these five passing within the 26-case owner population; independent review checked the source policy without rerunning that suite. The [source-bound resolution note](evidence/r002f-a2-displayed-state/review/display-worker-failure-resolution-review.md) records this distinction. Final gate receipt binding remains pending.

### Clear resources across independent generated bundles

The generated product has independent preview and refined module scopes. Their built-in clear-mask objects therefore have different object identities, even though they describe exactly the same gradient with no decoded image. The shared display owner previously recognized only its creating scope’s object. A naturally transparent publication from the other scope could commit normally, then be rejected during a failed successor’s retention check after a cloud-only M0 receipt revocation or after the nonclear pair’s five-second cap. Its numerical identity and gas/star currentness still passed. The direct failure path had no successful fresh capture with which to normalize the resource.

The correction gives this no-decode resource a value contract: the exact built-in clear gradient and `image === null`. Pair admission still checks native visual-sample permission first; a fresh pair still needs a current factual receipt. Nonclear masks retain their original receipt and age fences. Shared commit, preview statistics and decoded-cache acknowledgment use the same predicate. No weather authority, deadline, scalar interpolation or celestial calculation changes.

The committed `tests/r002f-generated-clear-scope.test.cjs` evaluates actual shipped module bytes in two independent scopes, proves that the installers share one owner, and exercises the actual generated failure handlers in both creator directions. The identical final instrument produced **eight intended behavioral failures and two passing nonclear controls** before correction. Rebuilt-source execution and its two regression-mutant tests are recorded in the final receipt. Each mutant first requires healthy M0/deadline controls, then restores strict local identity and must fail the retention assertion, rather than setup. These tests control native authority ports and terminal visibility sinks; they prove publication decisions, not browser pixels.

Four existing source-sliced fixtures add only the actual helper import/binding: `r0041-preview-clear.test.cjs`, `native-preview-host.test.mjs`, `native-preview-lifecycle.test.mjs` and `native-weather-withdrawal.test.mjs`. Their assertions are unchanged. The new file is explicitly registered. This counterexample concerns the replacement implementation’s pre-correction build, not the historical rejected commit.

## 5. Unchanged behavior and scientific parity

| Comparison | Population and oracle | Observed intermediate result and limit |
| --- | --- | --- |
| Scientific published sky | Four times of day × clear/overcast/wet × preview/refined = 24 cells. Actual catalogue, diffuse asset, atmosphere and authored publisher. [Main fixture](../../tests/fixtures/r002f-steady-main.json) pins `004339e4741a4478c49dc963489f4ad50f3cf20d`. | All published-raster history hashes, final rasters, fixture DOM hashes and publication counts equal the oracle; six publications per cell. The later final source still requires the registered rerun. |
| Native painter and motion | Twelve time/weather cells, 151 actual frames each, 1812 total. [Main native fixture](../../tests/fixtures/r002f-native-steady-main.json) pins the same main commit. | Painter command histories and final scalar/motion state are exact. Commands are not browser pixels. |
| Full native DOM and factual state | The same twelve × 151 frame matrix. The [weather-facts fixture](../../tests/fixtures/r002f-native-steady-weather-facts.json) pins preferred dependency `1ca9cc10358a4545bb4f4be401ff5ec913d98544`. | All twelve full native DOM/state/painter rows were verified equal to the preferred dependency, and that dependency's rows equal the earlier `2c2c611e` reference. Fixture rebasing changes attribution, not expected row data. Global native DOM is **not** claimed identical to historical main: prerequisite weather-facts diagnostics and ports intentionally differ. Final frozen-input gate remains pending. |
| Cloud drift | 100 cases × 60 steps through the actual painter and integrator | All 96 admitted-weather trajectories are exact; two full-motion withdrawal trajectories intentionally retain displayed velocity; two reduced-motion trajectories retain inert velocity metadata with zero phase. All 100 life/wander trajectories are exact. See the explicit assertion changes below. |
| Unchanged renewal and factual withdrawal | Host renewals, actual-provider cloud renewal, weather renewal/withdrawal suites | Exact gas/scalars, no restarted ease, unchanged population/integration, immediate factual/particle/header withdrawal, bounded visual withdrawal. Final registered rerun pending. |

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

The applied handoff file passed **49/49** in 6.94 seconds with all eight recorded inputs unchanged, including authored native SHA-256 `7a2036bd6012dbde0d0fa64626f4f02c8bdf359bfe2ce860f46796f5607f8af7`. Its TAP digest is `970aab2940a787dc821b49f2021c2f701b453207571c98eb312b3f1fbb9b9cea`. The two focused G8 cases passed **2/2** in 17.29 seconds against the rebuilt shipped Moon bundle, with eleven bound inputs unchanged; TAP digest `69895499616790f0090426b2ccb8d28008aae7a4d99e46705666aedf6615ad0f`. These focused results qualify their named cases on those inputs, not the pending complete registered repeat.

### Pins, population and additive files

[`r002f_rebind_pins.cjs`](../../tools/qa/r002f_rebind_pins.cjs) performs an explicit candidate-only rebind after the deterministic build. In [`native-script-contract.js`](../../tests/native-script-contract.js), it updates the first-paint content pin and exactly two isolated candidate admission records: authored native source and retained legacy-Moon structural control. The latter records the exact generated parent hash. Historical admission records stay unchanged. All three **current** split-body pins—first paint, Moon initial and Moon refinement—are explicitly rebound because selected-cloud forwarding changes the current generated Moon bundles. This does not alter the original initial-receiver manifest or historical admissions. The legacy transform removes the two complete Moon inline tags exactly once and appends the existing legacy host/flag. [`r0017-transport.cjs`](../../tests/r0017-transport.cjs) updates only that exact legacy-control digest assertion. Single-block/single-tag/single-pin guards remain; there is no broad source-hash allowance. The exact Moon successor association is separately reviewed above; generated body digests and final admission receipts remain pending the last build.

[`rlgwo-docs-contract.cjs`](../../tests/rlgwo-docs-contract.cjs) rebinds exactly two delegated-source digest assertions: native-body `a2516ba5` to `c95fdfef`, and generated-entry `66788eae` to the current rebuilt entry. Its pinned optic helper, clamp, invocation and executed force-branch assertions remain unchanged. The explicit rebind tool updates these exact pins; it does not broaden accepted source shapes.

[`regression-population.json`](../../tests/regression-population.json) registers every new top-level test, the shared fixture module, and the display-worker/coordinator tests in the explicit real-sky command and input lists. Existing weather-facts tests remain. The new parity fixtures are pinned historical data; the new QA tools measure/replay behavior. Registration is coverage accounting, not a test verdict. The first selected runner-contract/census invocation passed 46 tests with `setupErrors=[]` and `sourceUnchanged=true`; the final census must include the latest added instruments.

## 7. Cost evidence: final measurements pending

L-CPU in the rejected assessment identified synchronous full-catalogue work in the presentation path. The implementation moves full-catalogue sampling and gas preparation into the authored display worker and retains the bounded bright preview for same-task restoration. That structural change is covered by actual worker execution, slot bounds, no synchronous error fallback and the lazy-plane control. It does not establish a frame-rate target.

The reproducible tools are:

```sh
node tools/qa/bench_native_display_host.cjs 12 day
node tools/qa/bench_native_display_host.cjs 12 twilight
node tools/qa/bench_native_display_host.cjs 12 night
node tools/qa/bench_native_display_worker.mjs 24
```

The host tool executes actual authored host bodies in a Node realm with lexical fixture bindings and real numerical operators. It measures steady, transition and handover paths, inclusive/exclusive call cost, publication calls, inline allocation/copy counts and endpoint submission by revision. Actual worker computation is drained outside timed main-host spans; structured-clone submission is inside the measured span. It records full 8921-record worker and 921-record bright-preview sampling separately. “Cold” is the first path call in that process, not an OS-cold machine. Warm per-operation summaries discard the first three calls.

The worker tool uses actual worker threads and the pinned catalogue. It reports request/receive cost, sampled versus cached preparation, round trips, endpoint packets and reachable output-array bytes under controlled 50 ms accepted-clock steps. Earlier shared-load worker and host smoke receipts are not final isolated cost evidence. Final measurements must run after structural source freeze without concurrent test/benchmark load and identify source hashes, Node, CPU, sample count and the measured boundary.

| Final cost item | Receipt/value |
| --- | --- |
| Main-host cold/warm steady, transition and handover; day/twilight/night | **PENDING** |
| Main-thread sampling counts, per-revision clones and inline allocation/copy maxima | **PENDING** |
| Actual worker sampled/cached preparation and RPC distributions | **PENDING** |
| Source hashes, runtime/CPU identity and interference statement | **PENDING** |
| Browser main-thread input/paint cadence and memory high-water | **PENDING browser evidence** |

Node CPU time is not browser FPS. These tools omit real image decoding, CSS mask installation, GPU/compositor scheduling, browser garbage collection and device-resolution Moon costs. A controlled simulation clock does not advance during synchronous measured work.

### Generated and authored byte sizes

The rebuilt entry `c486c702b2fa36175fc6930bbec911249fb66abafa002113baea265aa48a0cdb` has the following uncompressed file sizes against preferred dependency `1ca9cc10358a4545bb4f4be401ff5ec913d98544`. The size receipt SHA-256 is `5fc4a608156e76aa331f0d07c55f42e712792694fd5325dbc5397f28924b7094`.

| File or source group | Preferred-base bytes | Candidate bytes | Increase |
| --- | ---: | ---: | ---: |
| `index.html` | 1,765,712 | 2,042,939 | 277,227 (15.701%) |
| `offline.html` | 81,929,677 | 82,239,264 | 309,587 (0.378%) |
| `src/native/index.html` | 486,125 | 498,472 | 12,347 (2.540%) |
| Existing `real-sky/native-worker.js` | 169,865 | 171,504 | 1,639 (0.965%) |
| New `real-sky/native-display-worker.js` | Absent | 215,756 | 215,756 |
| New authored display worker/client/engine modules | Absent | 19,829 | 19,829 |

The new authored group consists of 1,820-byte `native-display-worker.mjs`, 8,628-byte `native-display-client.mjs` and 9,381-byte `native-display-engine.mjs`. The generated display worker is also embedded in delivery assemblies, so these rows must not be summed as independent runtime allocations. The larger entry is a concrete delivery/parse-cost consideration. These measurements establish file bytes; compression, caching, browser parse/worker startup and input latency still require their own observations.

## 8. Disposition of named limitations and browser-only work

| Named limitation | Implemented countermeasure and executable check | Remaining qualification |
| --- | --- | --- |
| L-GAS-AGE | Conservative flat origin UTC, absolute 30 accepted seconds, independently measured provenance; explicit current-target degradation resolves failed changed-weather preparation even when accepted UTC is fixed | Final frozen-source gate; browser continuity at the bounded swap |
| L-DECODE | Original-capture/first-retention five-second pair cap; final candidate-pair guard; same-opportunity clear fallback; exact cloud/Sun/current-Moon selection; compatible ready-resource and finite moving-alpha recovery; fault/M0 tests | Actual CSS mask/compositor application, including a platform decode that never resolves |
| L-MEMORY | Fixed endpoint/result/candidate slots, no raster ancestors, active/latest worker bounds and interrupted-target tests | Browser heap/GPU high-water and reclamation; no claim that the whole product has only two image resources |
| L-DIAGNOSTIC | Shared derived phase/transition state replaces independent stale transition diagnostics; displayed pair statistics/receipt travel with actual bytes; unchanged-renewal and held-preview-statistics controls | Final diagnostic tests/receipt. A readout is not visual-motion proof. |
| L-CPU | Full catalogue and gas work off the presentation thread; prepared encoded tail; no sync fallback; lazy-raster getter control | Final isolated Node numbers and browser input/paint/cadence clips |
| L-LOCAL-REFERENCE | Reusable repository fixture, explicit source-root selectors and repository-relative commands replace the old unpublished probe reference | Final repository hygiene scan and retained receipt locations |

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

The native-glob process took 1082.370 seconds for 1652 cases under the former 1200-second process budget. The declared command budget is increased to 1800 seconds to accommodate the additional identity/motion/companion cases and previously setup-blocked fixtures. No test's component age, pair deadline, factual assertion, mutation obligation or expected-failure entry is relaxed. The repeated runner writes to a capacious external temporary output parent and uses `NODE_USE_ENV_PROXY=0` for its contained loopback servers; these address the observed capacity and proxy failures. Its verdict remains pending until the complete repeat finishes.

### Pre-correction repeat: retained declared-pass verdict

The second full run completed all **87/87** registered commands and returned exactly **`PASS_WITH_DECLARED_FAILURES (10)`**, with `sourceUnchanged=true` and `setupErrors=[]`. Its raw receipt SHA-256 is `223be4eaaf41eae5c7f428748b21372d4b9696678b60c96648fa235f7fc814b7`. Native-glob counts were 1,672 pass, zero fail and four existing TODOs out of 1,676; the real-sky module population passed 443/443. The expected-failure ledger was unchanged. That run preceded the generated-clear-scope correction and is development evidence, not the final corrected-source verdict.

The same final generated-scope instrument then passed **12/12** against the rebuilt corrected product, including the two healthy-control-first mutant tests. Four affected preview fixture groups plus the coordinator passed **98/98**. Successful builder recovery after a filesystem-capacity interruption wrote two remaining outputs; the next build wrote zero of 118. The three outputs completed before the interruption and the recovery are separately recorded. No generated file was hand-edited. The final full run will bind a clean implementation commit; the completed report and receipts will be added in an evidence-only follow-up.

### Repeated full qualification

All commands below run from the candidate repository. `RECEIPTS` names a chosen evidence output parent, and each runner output directory must be new. This is the final verification recipe, not a statement that the commands have completed.

```sh
python tools/build_native.py
node tools/qa/r002f_rebind_pins.cjs
python tools/build_native.py
python tools/verify_v1.py
NODE_USE_ENV_PROXY=0 python tools/cp9/run_native_regressions.py \
  --output "$RECEIPTS/final-census" --select native-runner-contract
NODE_USE_ENV_PROXY=0 python tools/cp9/run_native_regressions.py \
  --output "$RECEIPTS/final-registered"
```

Focused replay, useful for locating a failure but not a substitute for the registered verdict:

```sh
node --test --test-reporter=tap --test-concurrency=1 \
  tests/r002f-displayed-state.test.cjs \
  tests/r002f-cloud-presentation.test.cjs \
  tests/r002f-cloud-publication.test.cjs \
  tests/r002f-preview-resume.test.cjs \
  tests/r002f-resume-celestial.test.cjs \
  tests/r002f-moon-cloud-display.test.cjs \
  tests/real-sky/native-displayed-state.test.mjs \
  tests/real-sky/native-display-worker.test.mjs \
  tests/real-sky/native-construction-ownership.test.mjs \
  tests/real-sky/native-host-composition.test.mjs \
  tests/real-sky/native-weather-withdrawal.test.mjs
```

| Final obligation | Result to fill from the frozen-source receipt |
| --- | --- |
| Candidate commit/tree; authored and generated input hashes; source unchanged during run | **PENDING** |
| Final generated build pair, inventory coherence, exact write/stale counts | **PENDING**; earlier zero-write builds predate cloud acknowledgment |
| Three current split-body pins and two candidate source admissions; unchanged historical admissions and original Moon manifest | **PENDING final build/admission receipt** |
| Frozen V1 verification | **PENDING** |
| Complete registration census, including final cloud publication properties | **PENDING** |
| Registered regression verdict, exact counts/exclusions and ledger declarations | **PENDING**; quote the runner's verdict verbatim, including `PASS_WITH_DECLARED_FAILURES (n)` if applicable |
| Current 16 host, 26 coordinator, 49 cloud, 93 legacy-host and 12 Moon populations, plus worker/resume and repaired older fixture suites | **PENDING final frozen-source receipts**; earlier focused totals are not combined into a later gate verdict |
| Scientific/native steady parity and unchanged renewal on final inputs, including preferred dependency `1ca9cc10` | **PENDING** |
| Final isolated host/worker costs | **PENDING** |
| Browser/owner clips and independent physical/experiential assessment | **PENDING** |
| Durable receipt paths/digests associated with this final candidate | **PENDING** |

The historical RED evidence establishes that the regressions discriminate the rejected implementation. The intermediate GREEN results establish specific corrections on their recorded snapshots. Final qualification requires the last source/build identity and the complete retained evidence above; neither kind of earlier result substitutes for it.
