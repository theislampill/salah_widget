# R002F — round 8 browser campaign

**Execution state: NOT RUN.** This document and the driver were prepared with
Linux offline controls. No Chromium, Firefox, WebKit, Windows, monitor-presented
frame, visual-panel or owner observation is asserted here. Refs #96.

The sole campaign driver is
[`tools/qa/r002f_closure_campaign.cjs`](../../tools/qa/r002f_closure_campaign.cjs).
Its `makePlan()` is the machine-readable cell inventory; `--plan` prints it
without loading Playwright. Its offline controls are
[`tests/r002f-closure-campaign.test.cjs`](../../tests/r002f-closure-campaign.test.cjs).
The registered browser recipe is an exclusion with an executable recipe; the
test belongs to `nativeTestGlob`. The driver is not also a command input or a
declared module. The registered whole-population result remains a separate gate.

## Authority, subjects and what a result means

The adopted round 8 instruction requires one campaign for the facts and display
slices and their integrated successor. The 15 November bounded atmospheric hold
amends the original prohibition on retained atmospheric appearance. Source and
receipt freshness, factual weather claims, accessibility claims and precipitation
permission still expire. The implemented five-second hold is a candidate to
observe; this campaign does not accept its duration or a one-frame disappearance.
The permitted owner amendment retains unexplained footer-text differences, refined-sky identity changes and Firefox/WebKit transition-step excesses as review matters; this tool supplies no waiver or newly inferred numeric threshold.
The accepted no-profile precipitation fallback density is carried forward.
It does not accept a mismatch between particles and an older displayed cloud pair.

| Subject key | Required commit | Purpose |
|---|---|---|
| `red` | `5b84647686c28a3ce557fba2c2e6a801d0c0cb73` | Original pre-renewal RED. Current main cannot replace this control. |
| `main` | `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3` | Current-main factual/return and Sun controls; steady-state pixel control. |
| `pr182` | `1ca9cc10358a4545bb4f4be401ff5ec913d98544` | Immediate-facts slice. |
| `pr186` | `2794a648b9543fbc316b6d6776f287d80f4b8f01` | Displayed-state parent, retained as its own Sun control. |
| `candidate` | Operator-supplied full final commit, descending from the PR 186 pin | Final rebuilt, committed round 8 subject. |

The attempt/reuse boundary verifies the exact Git commit, a clean tracked tree,
generated entry size and SHA-256, and tree identity before either opening a
browser or reusing a receipt. New successes also repeat current-input verification
before admission. Each child independently verifies its subject. Runtime identity
includes Node versions and executable hash, the Playwright package/module,
browser executable hash, Windows version and ffprobe version/executable hash.
A missing control,
wrong revision, dirty generated file, missing entry or changed recipe cannot be
silently substituted. Runtime entries are streamed from a bounded loopback HTTP
server; the large standalone entry is never sent in a DevTools string.

The operational statuses are deliberately distinct:

| Status | Meaning |
|---|---|
| `PASS` | A bounded **diagnostic control** passed. It supplies no visual acceptance. |
| `CAPTURED` | The requested automated exercise and its capture completed. The physical, experiential, composition and owner verdicts remain `NOT RUN`. |
| `FAIL` | An executable assertion, source/input binding or required failure check failed. Preserve the failure and stop the affected claim. |
| `NOT RUN` | The requested observation did not complete: timeout, interruption, non-hit injection, unobserved native route, unstable same-tree pixel control or missing capture. |

These stage outcomes are monotone within an attempt: an already observed required
`FAIL` stays `FAIL` if a later capture/probe/teardown times out. Both reasons remain
in the terminal record. A healthy or incomplete handler followed by a timeout
remains `NOT RUN`; it does not become acceptance.

### Producer exit protocol

The child CLI and the shared evidence reader consume the same declared map:
`PASS → 0`, `CAPTURED → 0`, `FAIL → 1`, `NOT RUN → 2`. A valid child exit 2
is therefore incomplete observation, not an execution failure. The complete
ordinary-exit compatibility table is:

| Complete child payload | Exit 0 | Exit 1 | Exit 2 |
|---|---|---|---|
| `PASS` | PASS, compatible | FAIL, mismatch | FAIL, mismatch |
| `CAPTURED` | CAPTURED, compatible | FAIL, mismatch | FAIL, mismatch |
| `FAIL` | FAIL, mismatch | FAIL, compatible | FAIL, mismatch |
| `NOT RUN` | FAIL, mismatch | FAIL, mismatch | NOT RUN, compatible |

Other ordinary exit codes, an unplanned signal, or an observed ordinary exit
without a complete payload fail the producer protocol. An explicitly recorded
controller deadline cancellation remains `NOT RUN`, independently of the
platform's forced-termination exit representation. An earlier handler/capture
failure still dominates; a recorded spawn or termination error also remains a
failure. No absent exit is inferred. Before producer-completion certification,
missing evidence remains incomplete while every recorded failure is retained.
Normal completion, deadline handling and interrupted recovery use this same rule.

The **outer campaign** has a different exit meaning: captured visual material
still awaiting review returns 2, even though its successful child used exit 0.
The offline suite independently specifies all twelve payload/exit combinations,
executes them through real managed Node processes and the shared reader, and
checks valid exit-2 and mismatched-success companions before and after controller
interruption. Separate controls cover missing payload, unplanned signal,
deadline cancellation and unobserved exit prefixes.

`campaign.json` maps every cell to the original acceptance-row IDs, retains its
source and artifact identities, and always has `wholeOrderAccepted:false`.
It is a derived report, not a reuse authority. The immutable `manifest.json` and
each attempt's `pending.json` plus sealed `terminal/receipt.json` and digest are
the authority. The report always contains all 90 declared cells; unrequested
historical results are marked as not checked against current inputs in that
invocation. `requestedCells` identifies which cells determine the process exit.
Exit 1 means a failure; exit 2 means incomplete work or captured material still
requiring review; exit 0 is possible for completed diagnostic controls only.
The panel and owner use the [viewing pack](R002F-viewing-pack.md). Completion of a
capture never edits the closure matrix or grants acceptance.

## Exact inventory: 90 cells

In the table, **E** expands to each of `chromium`, `firefox`, `webkit`. Engines
run sequentially in fresh contexts. WebKit means the named Playwright WebKit
build on Windows; it is not Safari. Unless specified, DPR is 1 and motion is full.
The manifest records every expanded ID, timeout and acceptance mapping.

| IDs, with exact expansion | Count | Subject / motion / DPR | Fixture and required material | Rows |
|---|---:|---|---|---|
| `DIAG-E` | 3 | Candidate / full / 1 | Loopback positive fetch, external deny control, established wet scene, native frame-clock trace and real video finalization. | R2F-14 instrument controls |
| `RETURN-E-main`, `RETURN-E-pr182`, `RETURN-E-candidate` | 9 | Named subject / full / 1 | Rain 24 → admitted Clear 27 while actually hidden; persistent, bounded optional `--mcorona` setter fault prevents main's later successful render from repairing the discriminator; native return, recovery and frame markers. | R2F-03, R2F-06, R2F-14 |
| `SUN-E-S-M`, S = `main`, `pr182`, `pr186`, `candidate`; M = `full`, `reduced` | 24 | All four subjects / both motion modes / 1 | Three sequential Rain → Clear → Rain repeats per cell; rain codes alternate 61/63; full-card video, top 325×210 crops, every-rAF mask-presence trace. | R2F-14, R2F-19; round 8 Sun repeats |
| `LIMIT-E-decode6500` | 3 | Candidate / full / 1 | Delay the actual named solar-mask PNG decode until 6.5 s; retain before, 3.5 s, 5.5 s, 7.5 s and recovery material. Require a nonzero interception hit count. | R2F-03, R2F-09, R2F-14 |
| `LIMIT-E-night-diffuse` | 3 | Candidate / full / 1 | Established clear night, genuine 6.5 s hide/return, twelve-second post-return sequence and recovery. | R2F-03, R2F-06, R2F-09, R2F-14; round 8 diffuse-pop observation |
| `LIMIT-E-held-stars` | 3 | Candidate / full / 1 | Clear night, changed model temperature, actual display-worker `prepare` RPC delayed 3.5 s; native clocks continue; prelude, pending period and recovery. | R2F-03, R2F-09, R2F-14; round 8 held-star observation |
| `PARTICLES-E-full`, `PARTICLES-E-reduced` | 6 | Candidate / both modes / 1 | Current rain changes its completed profile while solar decode is pending 6.5 s; completed column arrays, old published-pair identity, particle styles, full card and 325×240 origin crops. | R2F-03, R2F-19 |
| `POLICY-E-P1-full`, `POLICY-E-P10-full`, `POLICY-E-P25-full`, `POLICY-E-P25-reduced` | 12 | Candidate / specified / 1 | Zero-lag 900 s floor provider; phases 1/10/25 s, plus reduced phase 25. Rain61 at phase1 and rain63 at phases10/25. Continuous boundary −5 s…at least +15 s video, extended through +26 s for P25 to observe its actual poll; per-frame facts/alpha, permissions and identity. | R2F-02, R2F-03, R2F-06, R2F-09 |
| `RED-E-P1`, `RED-E-P25` | 6 | Original `red` / full / 1 | Rain 61 at phase 1, rain 63 at phase 25; continuous boundary −5 s…+60 s clip at ≥4 encoded fps and no native acquisition gap above 250 ms, with per-frame cloud alpha/header measurements and whole-card/header crops. | R2F-01 |
| `LAYOUT-E-DPR100`, `LAYOUT-E-DPR137`, `LAYOUT-E-DPR200` | 9 | Candidate plus nested main steady control / DPR 1, 1.37, 2 | Fixed-scene paired pixels and same-tree controls; day rain, twilight overcast, night clear, night snow; 15 s day/night M0; reduced/full override; inside/outside/old/no-track preview, same-call live return, explicit synthetic-mode metadata omission, local buckle accessibility; HTTP index and HTTP-served standalone entry. | R2F-12, R2F-12a, R2F-12b, R2F-14 |
| `LIFECYCLE-E-visibility`, `LIFECYCLE-E-pagehide`, `LIFECYCLE-E-bfcache` | 9 | Candidate / full / 1 | Actual native visibility; actual navigation pagehide/pageshow; separately require `pageshow.persisted === true` for BFCache. Resume acquisition in the returned document and require at least three seconds of post-return frame/header/alpha/marker evidence, plus accessibility. | R2F-06, R2F-14 |
| `NOTIMETABLE-E` | 3 | Candidate / full / 1 | Aladhan returns 503, weather remains healthy rain63. Dedicated readiness requires the selected Rain 24° header and absent timetable, without requiring an established deck. Continuous 120 s sequence; whole-card, header and deck crops at 0/30/60/90/120 s; per-frame header/alpha/timetable checks. | R2F-13 |

The nested main steady capture in each LAYOUT cell is a comparison input, not an
extra cell counted as an acceptance row. A cell failing its early control stops
that cell; unperformed later observations remain absent. No screenshot is
manufactured to fill the gap.

### Named presentation segments: 27 additions inside 15 existing cells

The top-level inventory remains **90 cells**. All 90 native results and every
added segment are **NOT RUN** until an entitled Windows operator executes them.
The driver adds no new acceptance row. `presentationSegments` is part of each
immutable cell definition, so a recipe change invalidates reuse. A segment has
its own `segment-ID-receipt.json`, native trace and explicit operational status.
A cell cannot become CAPTURED while a required segment is absent. An observed
required failure stops that cell and is sealed through the existing handler and
producer protocol; remaining segments are listed NOT RUN. Missing prerequisites
can be observed in other segments, but they never become acceptance by aggregation.

| Existing cell family | Original segment retained | Added segments per cell | Added count across engines/modes |
|---|---|---|---:|
| `LIMIT-E-decode6500` | `decode-6500`, original 6.5 s delay and original five crops | `night-pending`; `decode-failure-recovery` | 6 |
| `LIMIT-E-held-stars` | `held-stars`, original 3.5 s prepare delay, twelve-second sequence and `night-recovery` | `atmosphere-wait`; `prepare-unavailable` | 6 |
| `LIMIT-E-night-diffuse` | `night-diffuse`, genuine 6.5 s hide, twelve-second return and original recovery | `cold-control`; `interrupted-return`; `reduced-return` | 9 |
| `PARTICLES-E-full/reduced` | `pending-pair-columns`, original 700 ms sampling and crops 1/5/9; extended seven seconds through recovery | `night-particles` | 6 |
| **Total** | Original IDs, pins, intervals and required basenames retained | **27 added segments in 15 cells** | **27** |

The original clear-night fixture remains `2026-09-08T20:00:00Z`. The added
night/Moon/patch trials explicitly use **2026-09-21T18:00:00Z**, Madinah, with the
same independent fixture-UTC offset mechanism. The authored
`real-sky/core/src/sky-state.mjs` computes Sun altitude about −36.721° and Moon
altitude about +41.797° for that input; these are **offline prerequisite
calculations**, not observed browser or lunar-render results. At the original
night input the computed Moon is about −48.161°, so it cannot supply an
above-horizon lunar-consumer control. No synthetic Moon altitude or frame clock
is substituted. Each added consumer scene waits at most 120 s for a current,
visible, partially covered lunar edge. An unavailable real consumer remains
NOT RUN. Active scintillation must actually be observed during a full-motion
intermediate contribution. Reduced motion separately requires the actual
`reduced-motion` withdrawal reason and does not fabricate active scintillation.

Exact additional exercises:

- **Night pending decode:** a narrowly selected solar PNG decode stays pending
  for 12 s. Capture 5.5 s through the old pair deadline, another 3.5 s still
  pending, then 9 s through release and recovery. The original day trial still
  uses exactly 6.5 s. Both have three-second unperturbed preludes.
- **Decode failure/recovery:** only the actual `NativeSolarMaskPublication`
  PNG call rejects while a nine-second injection window is open. Observe 10 s
  through expiry, remove the injection, then observe 9 s of recovery. Ordinary
  image decoding and lunar transport are unchanged.
- **Atmosphere wait:** delay only `kind: 'render'` with `job.native.identity`
  and a native **325×530** view by 3.5 s. The original display wait separately
  delays only `kind: 'prepare'`. Capture 18 s of the atmosphere trial plus 5 s
  after removal. A missing selector hit is NOT RUN.
- **Preparation unavailable:** a separately counted `prepare` transport error
  exercises the product's actual unavailable/fallback path for 32 s, then 5 s
  after removing the injected error. It must disclose its real failure state
  and obey original gas age; it is not forced to invent interpolated frames.
- **Cold control:** open a fresh nested context directly at the declared clear
  night input, with its own source check, continuous video, trace and artifact
  hashes. Its twelve-second watch supplies no restoring-omission credit.
- **Interrupted return:** establish the Moon night, hide for 6.5 s, return,
  wait for an actually committed intermediate diffuse gain, then genuinely
  hide again. The gain is re-read while hidden; a completed gain does not count
  as an interrupted intermediate phase. After 1.5 s hidden, return and retain
  15 s of recovery. Failure to hit that phase is NOT RUN.
- **Reduced return:** use the actual reduced-motion preference, genuine 6.5 s
  hide and twelve-second return. Do not require the full-motion fade or active
  patch from a policy that deliberately withdraws it.
- **Night particles:** repeat the changed profile/older pair comparison at the
  declared Moon input, in each original full/reduced cell. Keep the original
  ten 700 ms observations and add seven seconds of recovery.

### What the component instrument actually observes

Only candidate LIMIT, PARTICLES and LAYOUT contexts install the additional
observer. Historical baseline protocols and their source pins are unchanged.
The observer wraps successful **owner commit** and Moon composition calls while
preserving their original arguments, return values and exceptions. A target,
queued preparation or refused commit cannot supply a display witness. It never
invokes a product offer, composition, pair-selection or Moon-adoption method to
make a test pass. Moon readback uses the public pure `observe()` route; adopting
`surface()`, `state`, `detailEnabled` and host-capture paths are not probe inputs.

At approximately 5 Hz the trace captures bounded values from the successful
`SalahSkyDisplay.record`, metadata snapshotted at its successful commit and
`pairRecord`. It keeps epoch/revision, commit identity/time, original gas UTC,
target UTC, actual stellar identity/kind/UTC/quality,
fixed source IDs/positions and small samples of gas, stellar, diffuse and encoded
arrays. The source search is limited to 512 already produced visible sources;
three fixed IDs at most are followed, including a fainter registered source where
present. Nine fixed raster locations and small source neighborhoods are sampled.
Actual source positions belong to `record.stellar`, including raw bright frames
whose `frame.sources` may be absent. A label saying registered light is pending
does not count as an actual registered producer. No catalogue resampling,
full-raster hash or large DevTools HTML readback is used. Preview gas getters are
lazy full-card decoders: the observer reads only already-owned endpoint arrays
and own data properties. Raw preview encoding is its published `frame.rgba`.
A timestamp-only stellar update cannot satisfy the progression control.

The observer snapshots `gasProgress.committed` at the successful commit;
`nativeDisplay.gasIntent` is only a disclosure fallback for earlier frames.
A later offer can change metadata for the same raw frame object and cannot
rewrite the displayed witness. The acknowledged intent is bound to epoch, revision, serial, sequence and
original from/to UTCs. `preparedAtMs` is the frozen intention’s preparation
time, not a freshness timestamp; `committedAtMs` is its last new acknowledgement
and remains fixed after completion, while `record.at` tracks each actual paint.
Its weight is compared with the successfully committed
`state.gasProgress`; pending weight is separately labelled. A gas convergence
claim requires actual intermediate gas **and encoded** sample changes and the
exact final target. Weight one alone cannot pass. The target is the acknowledged
intent's endpoint, bound at commit, not a later pending target. Terminal raw
producer gas is distinguished from an interpolator's inverse-encoded endpoint:
the former may preserve its own unquantized numerical plane. At the nine probes,
both gas and exposure must match the appropriate exact target, as must gas
encoding. Existing produced gas bytes are identified as such; where a raw
linear producer has no gas byte buffer, the explicitly labelled bounded
diagnostic encoding is derived from its committed samples using the authored
scalar arithmetic. It is not a canvas or screen capture. The full composite
may contain newer stars or diffuse light and is not falsely compared with an
older target composite. Actual composite/canvas samples and clips remain
separate required observations. A late response cannot revive lower committed progress.
The bounded `lightJoin` and `gasOperator` timing summaries are retained without
reading or retaining their full internal caches.

Cloud observations preserve the original pair capture, deadline, unattenuated
base samples and committed presentation gain. The actual Sun CSS must encode
that same gain; Moon input gain is recorded only when the real composition
writes and is bound to the subsequently committed frame. Moon coverage comes
from a bounded alpha scan of an already current surface. Active scintillation
has actual patch-pixel samples. Its internal gain argument is not independently
exposed, so the report explicitly says so: paired rendered pixels and the
sequential panel must assess that coupling. Metadata alone cannot supply that
physical or experiential verdict.

Diffuse observations retain raw producer UTC/samples independently from the
committed presentation contribution. The observer records an actual committed
restoring omission, including a brief omission between its scheduled samples.
A cold start cannot substitute for it. Current raw diffuse must remain distinct
from a stale worker's plane, and a settled gain of one cannot revive an old
partial contribution. Full-motion consumer trials require both a partial lunar
edge and an actually active patch during intermediate gain, with corresponding
crop intervals; a missing consumer/crop is NOT RUN.

Every original per-rAF header/cloud-alpha acquisition remains. Component and
pixel acquisitions must span the declared segment boundaries, have strictly
increasing native timestamps and no unexplained visible gap above 250 ms.
Genuine trusted hidden intervals are separately identified and exempted only
for a segment that explicitly requires visibility. Every event is bound to a
fresh capture ID and the inclusive native interval
`performance.timeOrigin + performance.now()`. The same-origin capture record
carries that ID/start through ordinary Back; different documents' local `rt`
values are never compared as one clock. Pagehide/BFCache requires a pageshow
from the actual returned document, and listener-return markers must belong to
the same capture. Earlier trial, other-capture or out-of-window events cannot
supply current route authority. The minimum watch
spans are explicit in `makePlan()`, rather than inferred from encoded video FPS.
The report retains maximum and percentile native gaps, observation overhead,
join timings and capability-qualified long-task observations. **Portable CPU
measurement is unavailable** through these ordinary page APIs. None of this
assigns a native CPU/frame-budget PASS, and Node timings provide no such credit.

The offline population retains all original 54 transport/currentness/custody
criteria and adds eight presentation groups. The healthy legacy lifecycle
fixture adds native capture/event coordinates to exercise the stricter scope;
its original assertions are unchanged. They execute the actual owner,
serialized preload, handlers and validators with controlled numerical/transport
boundaries; they are tool controls, not native observations. The retained RED
shows the old actual handler admitting CAPTURED with no component evidence.
Seeded false-commit, broadened-worker, renewed-deadline, timestamp-only stellar,
static-gas and late-diffuse defects are discriminated behaviorally.

The D successor adds actual-producer/commit-bound readback controls and exact
terminal gas discrimination. Two additional unchanged behavioral controls first
failed against the old collector: an eager lazy-plane read and a weight-only
terminal result. The repair must retain those REDs and its actual final receipt,
including changed fixture data, without relabelling the earlier 62-control run. The exact successor has 68 controls. The author observed 68/68 with actual exit 0, and the independent assessment repeated 68/68 with zero skips and actual exit 0 on unchanged driver `a903db1ddd37deb0674da540acfb217028ad48b236d9973dd2d41e90c1400a36` and test `a2a7e21c8c4be2d4db77366d7ab60cfa334e85702a23e83071f4ea86d15535c4`. The earlier 67/68 attempt remains a failure: the static-gas mutant fixture also changed its terminal target, so its preterminal-only successor isolates the original progression guard. All 62 prior test titles remain in order, with their assertion statements unchanged; three prior fixture lines changed. These are offline instrument observations only. All 90 native cells remain NOT RUN.

### Shared fixture values

All ordinary weather cells use `lat=24.47`, `lon=39.61`, label Madinah, method 4,
timezone `Asia/Riyadh`, Celsius and seed 1. The reference boundary is
`2026-09-08T09:00:00Z`, local noon. Rain uses code 61 or 63, 24 °C, 1.5 mm,
cloud cover 95%, low/mid/high cover 90/70/30%, wind 6 m/s from 225°, gust 9 m/s,
RH 80%, dew point 18 °C and visibility 10 km. Current interval is 900 s;
`current.time` is the floor of provider fixture UTC to that interval.
Hourly values cover the surrounding four hours. Prayer responses use the
committed `tests/r0002-ordinary.json` shape with the requested date and zone.
RainViewer returns an empty manifest. Every other external endpoint is denied.
Only the three `NOTIMETABLE-E` cells replace prayer success with HTTP 503. They
start just after the quarter-hour boundary so the two-minute observation retains
healthy current weather. The original wet-scene readiness guard stays intact;
the separate no-timetable guard deliberately does not invent a cloud/timetable
authority or require the product render loop to have started.

Clear uses code 0, 27 °C, no precipitation and zero cloud. Snow uses code 73,
−2 °C and 1.5 mm. LAYOUT fixes twilight at `2026-09-08T15:05:00Z` and night at
`2026-09-08T20:00:00Z`. The held-pair particle trial changes cover to 80%, wind
to 12 m/s from 45° and temperature to 18 °C. Its newer producer columns and
older displayed pair are recorded independently. The six Sun transitions per
cell use actual request/response admission through the product's existing gate.

The temporary acquisition fixture ages `lastWxAt` and the preceding retry receipt
to open the existing ordinary acquisition gate. This is explicitly logged as a
synthetic age offset. It does not relax the product gate or replace the fetch,
normalization, admission or publication functions. Main-return's optional setter
fault and the decode/prepare delays are also declared fixture inputs with hit
counts, bounded durations and recovery. They do not claim naturally occurring
fault rates.

## Native timing, source isolation and capture boundaries

`requestAnimationFrame`, `performance.now`, browser timers and CSS animation
clocks remain native. There is no Playwright clock installation. Only the fixture
UTC offset changes. For boundary cells, an observed ordinary poll anchors the
next two native 30-second intervals, allowing the requested poll phase without
rewriting the frame clock. The report retains actual poll offsets, frame times,
source/receipt timestamps and request starts. The warm-up also preserves real
retry spacing. It cannot be accelerated into a frame-timing claim.

Each context installs routing **before navigation**, blocks service workers and
WebSocket transport, and permits network continuation only to that exact
loopback origin. Recognized provider requests are fulfilled in the route handler.
Suffix lookalikes, credentials, alternate ports, arbitrary endpoints and fixture
failures are denied. `externalContinued` must be zero. The server checks canonical
paths and rejects traversal, Git metadata and symlink escapes. No provider is
contacted by the campaign.

The context records a continuous WebM. `ffprobe` verifies its encoded frame
count, duration and ≥4 fps cadence. Independently, RED/policy acquisition must
span the entire required interval, use strictly increasing native timestamps and
marker sequences, have no acquisition gap above 250 ms, and contain measured
header text and cloud-canvas nonzero alpha on every acquisition. Container FPS,
duplicated encoded frames or a four-sample trace cannot satisfy this requirement.
The actual first post-boundary ordinary poll must be within 250 ms of the declared
phase. P25 policy capture extends to at least B+26 s to measure that poll; the
original B−5…B+15 minimum is retained. A missing span, excessive native gap,
missing alpha or wrong/unobserved phase is `NOT RUN`. The 120 s no-timetable
sequence uses the same cadence and per-acquisition measurement admission.

The instrumentation registers its next observer after the current rendering
opportunity so the ordinary product loop has already registered its next rAF.
It reads that frame's DOM and canvas, and records readback overhead. Its observer
never replaces product rAF, performance or timers. These observations still do
not prove monitor presentation. Every video is retained uncut; warm-up, gaps and
recovery are not hidden by concatenating stills.

A small marker sits outside the 325×530 card in the 405×610 capture viewport.
It carries cell ID, native elapsed time, sequence, document identity and restore
generation. `PRE_HIDE` identifies the surface before hiding; `RESTORE_ENTER` and
`RESTORE_EXIT` distinguish script entry and listener completion. Every-rAF facts
and a compact mask fingerprint are retained. Canvas alpha and cloud phase are
producer/diagnostic observations; they do not replace a visible cloud clip.
No cloud hash is used as motion evidence.

The operator must distinguish two different images on return:

| Actual visible marker | Facts visible beside it | Disposition |
|---|---|---|
| Verified pre-hide marker | Old weather | Browser-held pre-hide surface; record it separately from post-script DOM. |
| `RESTORE_EXIT`, correlated to the trusted native event | Expired/old weather | Stale DOM paint; FAIL the factual claim. |
| `RESTORE_EXIT`, correlated to the event | Current facts/withdrawal | Current post-script surface; physical/experiential review still applies. |
| Marker unreadable or not aligned to an event | Any | First-presentation claim remains NOT RUN. |

Playwright video does not prove the first surface shown by the Windows compositor
or exclude a single approximately 25 ms Sun flash. Use the manual recording
protocol below for those claims. This limitation never turns an unobserved frame
into a pass.

## Windows PowerShell runbook

Prerequisites: the reviewed final candidate checkout, the four exact control
commits, Node, Git, the installed Playwright package and all three Windows browser
builds, and `ffprobe` on PATH. Keep the machine awake and the browser unobscured.
Run one campaign and one preview-driving judge at a time. The script launches
fresh headed contexts. It refuses browser execution on a non-Windows host.

The following creates local control worktrees and a private operator config.
The final candidate must already be rebuilt and committed; the driver checks it.

```powershell
$Candidate = (Resolve-Path '.').Path
$FinalCommit = (git rev-parse HEAD).Trim()
$WorkRoot = Join-Path (Split-Path $Candidate -Parent) 'R002F-browser-controls'
New-Item -ItemType Directory -Force $WorkRoot | Out-Null
$Pins = [ordered]@{
  red   = '5b84647686c28a3ce557fba2c2e6a801d0c0cb73'
  main  = '7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3'
  pr182 = '1ca9cc10358a4545bb4f4be401ff5ec913d98544'
  pr186 = '2794a648b9543fbc316b6d6776f287d80f4b8f01'
}
$Subjects = [ordered]@{}
foreach ($Key in $Pins.Keys) {
  $Root = Join-Path $WorkRoot $Key
  git worktree add --detach $Root $Pins[$Key]
  if ($LASTEXITCODE -ne 0) { throw "Worktree preparation failed: $Key" }
  $Subjects[$Key] = @{ root = $Root; commit = $Pins[$Key] }
}
$Subjects['candidate'] = @{ root = $Candidate; commit = $FinalCommit }
$PlaywrightModule = (node -p "require.resolve('playwright')").Trim()
if ($LASTEXITCODE -ne 0) { throw 'Resolve the installed Playwright package first.' }
$FFProbe = (Get-Command ffprobe -ErrorAction Stop).Source
$Config = [ordered]@{
  playwrightModule = $PlaywrightModule
  ffprobe = $FFProbe
  manualLifecycle = $false
  subjects = $Subjects
}
$ConfigFile = Join-Path $WorkRoot 'campaign.json'
$UTF8 = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText($ConfigFile, ($Config | ConvertTo-Json -Depth 8), $UTF8)
$Out = Join-Path $WorkRoot ('captures-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))

node tools/qa/r002f_closure_campaign.cjs --plan
node tools/qa/r002f_closure_campaign.cjs --diagnose --config $ConfigFile --out $Out
$DiagnosticExit = $LASTEXITCODE
if ($DiagnosticExit -ne 0) { Write-Host 'Read the consolidated diagnostics before capture.' }

node tools/qa/r002f_closure_campaign.cjs --run --config $ConfigFile --out $Out --resume --stop-on-failure
$CampaignExit = $LASTEXITCODE
Write-Host "Campaign exit: $CampaignExit (2 means incomplete/captured pending review)."
```

`--diagnose` attempts every engine's bounded controls even when an earlier engine
fails. It writes one consolidated report. Do not run three independent processes
against one output directory. Worktree creation above is a one-time setup; reuse
verified existing worktrees rather than retrying that step blindly.

To rerun one timeout or failed cell, with the same config and recipe:

```powershell
node tools/qa/r002f_closure_campaign.cjs --run --config $ConfigFile --out $Out --resume --cell 'RED-firefox-P25'
$CellExit = $LASTEXITCODE
```

Each attempt gets a fresh subdirectory and producer stdout, stderr and exit
receipt. A timeout is `NOT RUN`; the child process tree is stopped. A rerun keeps
earlier attempts and unrelated results. Terminal records are freshly constructed;
a timeout or failure cannot inherit a prior attempt's observations, artifacts or
success fields. The terminal directory is published atomically and never rewritten.
Resume validates the canonical cell and row mapping, the pending/terminal binding,
receipt digest, current source/runtime fingerprint and canonical artifact paths
and hashes before reuse. A missing, altered or escaped artifact produces a fresh
failure and preserves the earlier receipt. Changed config/driver identity requires
a fresh output directory; changed actual inputs cannot borrow an old PASS.

Initial attempt publication also uses staging and one atomic directory rename:
the complete `pending.json` exists before an `attempt-*` directory becomes
visible. Interrupted empty/truncated staging is preserved as
`incomplete-pending-*`, listed in every later report, and never admitted as a
completed attempt. A sealed `handler/receipt.json` records the handler outcome
before teardown. Terminal stage aggregation preserves an observed failure even
if ffprobe, cleanup or the outer cell deadline later times out.

Normal completion, deadline handling and interrupted recovery all derive their
outcomes through `readAttemptEvidence`. It binds the durable handler, complete
`result.json`, observed `producer-exit.json` and retained artifact identities to
the same pending attempt. After actual process close and log flush, the controller
atomically publishes `producer/receipt.json` with its digest, exit record and
artifact hashes. A subsequent controller crash before terminal publication
cannot erase a completed finalization failure, real exit or flushed log custody.

Earlier interrupted prefixes retain complete result/exit records that actually
exist, while missing producer-completion certification remains `NOT RUN`.
Unsealed files are identified as such; their retention does not certify a log
flush. An exit that was not committed is absent from the result, never inferred
from a dead PID or an unfinished temporary file. Six real-process companions
cover healthy and failed captures interrupted before exit publication, before
producer-completion publication and before terminal publication.

On a deadline, the managed producer is stopped and the queue waits up to 15 s
for actual process close and flushed logs before sealing the terminal receipt or
starting another cell. The observed exit code/signal and late producer output
belong to that same attempt. If shutdown cannot be observed within that bound,
the campaign stops without a terminal receipt; the derived report shows the
incomplete attempt and any durable failure. Resume refuses to overlap a producer
that is still live or whose termination cannot be verified. A later bounded
rerun starts only after that producer has stopped.

One exclusive writer lock protects each output. A live writer is refused. After
a process crash, `--resume` may recover the lock only when the recorded PID is
observed dead. An unsealed attempt receives an interruption stage before a new
attempt begins: the terminal stays `FAIL` when durable evidence contains a
required failure, and otherwise stays `NOT RUN`. A damaged or mismatched immutable receipt
is refused rather than silently repaired; use a fresh directory and retain the
old output for diagnosis. The offline suite kills a real child process to verify
this recovery route. PowerShell UTF-8 with or without a BOM is supported.

### Manual native routes and presentation capture

For each required native-window recording, start a 60 fps or faster window-area
recording before invoking the single cell. Capture the complete card and the
marker gutter; retain the original recording, exact frame rate, dimensions,
SHA-256 and source cell/attempt. Use the same Windows display scaling recorded by
the cell. Do not omit the pre-hide frame, white frame or dropped-frame interval.

If the automatic page activation does not produce trusted hidden/visible events,
set `manualLifecycle` to `true` in a **new** config/output campaign. The driver
prints `R002F MANUAL` instructions and waits up to 45 s at each required switch.
Use the actual tab strip or Ctrl+Tab to hide the widget, leave it hidden until
`RETURN NOW`, then return. The driver still checks `isTrusted`, state order and
markers. A synthetic `visibilitychange`, an overwritten visibility property or
an automation-active flag alone cannot satisfy the route.

For pagehide/BFCache, the driver navigates to its ordinary loopback destination
and uses browser Back. On Chromium's BFCache cell it removes the disabling default
launch argument. Record whether the returned document is the same document and
whether `pageshow.persisted` is true. If the engine does not retain the page, the
BFCache cell stays `NOT RUN`. To finish manually, use the same fixture and source
on the owner's actual browser build, record the forward navigation and native
Back, and export the observed trusted event/marker sequence from the ordinary
widget document. Retain a separate receipt with commit/entry hash, engine/version,
fixture values, `pagehide.persisted`, `pageshow.persisted`, document marker,
event times, recording hash and any interventions. An ordinary reload is not a
BFCache result. No unimplemented automated fallback is promised.

Ordinary Back may create a new document whose instrumentation starts with capture
disabled. The driver explicitly resumes capture in that document without
replacing its native restore marker. Event metadata alone cannot qualify the
cell: it requires at least three post-return seconds, per-frame cloud alpha and
header measurements, native cadence, matching document identity and a trusted
restore-completion marker. The pre-route trace is retained separately. This
post-return acquisition does not establish the first monitor-presented surface.

Chromium's normal document accessibility tree is captured through its public
debugging protocol. The portable ARIA snapshot captures computed names where the
installed Playwright exposes it. If Firefox/WebKit cannot expose computed
descriptions, use the engine's accessibility inspector on the normal widget page
and retain before/after captures for `#wi` and the local-mode `.buckle`, their
names, descriptions and `#weather-information` association. Unobserved computed
descriptions remain `NOT RUN`; raw DOM attributes alone do not pass them.

The standalone entry is served over HTTP in the LAYOUT sequence. Neither that
exercise nor this recipe claims `file://`, installer, OS-sleep or actual Safari
coverage. Any still-applicable additional route is separately named in the owner
scope decision and remains unexecuted until observed.

## Decisive ordering, cost and abnormality handling

Default order is diagnostics → paired return → Sun repeats → decode/night/star
limitations → pending-decode particles → final policy → original RED → layout,
preview and accessibility → real lifecycle routes → two-minute no-timetable preservation. First run all three
diagnostics. The smallest useful visual discriminator is main versus final
return in one engine, followed by that engine's full/reduced main versus final
Sun cells. A missing main failure makes the central control nondiscriminating;
it cannot establish the repair. An observed candidate failure stops that claim
before the long historical RED captures.

The expanded 90-cell serial run is estimated at **110–180 minutes**, including
native poll warm-ups, 27 added segments and nested main/cold controls, on a
responsive Windows host. This replaces the former unmeasured 80–130 minute
estimate. The added fixed watches/preludes/recovery total about **11.6 minutes**;
fifteen Moon-readiness waits can add up to 30 minutes, and fresh contexts,
additional source checks, crop/video finalization and manual switches add more.
These are unmeasured scheduling allowances, not measured native performance. Slow worker startup, manual switches,
timeouts and reruns add time. Native-window recording, accessibility inspection,
five sequential judges and owner viewing add a separate session. Keep enough
space for fresh media and the control worktrees; retain failed attempts as well
as successful captures.

Affected whole-cell process ceilings are 420 s for decode/particles, 540 s for
held stars and 720 s for diffuse. The fixed capture spans alone are about 57 s,
85 s and 85 s respectively before readiness, acquisition, genuine tab switches,
media and cleanup; particle cells retain about 34 s of fixed capture/prelude.
These process ceilings bound incomplete work; they are not presentation
thresholds and do not certify that every slow readiness path will finish. A
process timeout remains NOT RUN with actual producer shutdown/exit custody.
Use the existing one-cell resume route after resolving the named cause, with a
new recipe identity if a process ceiling changes. No original watch is shortened
to fit a time budget. Run the decisive one-engine controls before the expanded
night trials and inspect any supported failure before commissioning a full pack.

The instrument applies the bounded audit-andon discipline:

| Observed abnormality | First actionable cause / scope | Countermeasure and next evidence |
|---|---|---|
| Old recipe used thunder, mocked rAF/performance and JSON samples as its “4 fps” record | Instrument/qualification mechanism; it could not produce the requested rain/native timing clip | New rain fixtures, native frame clocks, continuous video and independent video cadence proof. Native execution still required. |
| Resume trusted changed acceptance labels beside a saved cell digest | Systemic receipt validation defect, reproduced by an offline failing control | Validate the actual cell fields and row mapping against the definition before reuse; seeded label-trust mutant must fail. |
| Artifact attempt path could escape the output root | Local path guard with evidence-custody impact, reproduced offline | Reject absolute/parent attempts, canonicalize paths and rehash retained artifacts before skipping completed cells. |
| Forced rerun retained a prior PASS's observations/artifacts; successful resume skipped actual current-input verification | Repeated failures in the shared attempt/reuse mechanism; field-by-field repair was stopped | Replaced mutable report authority with immutable canonical attempts, atomic sealed terminals, fresh outcomes and one validation path for new/reused evidence; preserve failing-before receipts and run stale-result, changed-input, changed-runtime, producer-failure and actual interruption controls. |
| Sparse native acquisition or the wrong observed phase still produced CAPTURED | Measurement admission checked container video and endpoints but not the required native interval | Per-acquisition alpha/header measurements, native maximum-gap/order/span checks and actual poll-phase admission; sparse, missing-alpha and phase-shift mutants must fail. A timeout during ffprobe finalization is NOT RUN. |
| R2F-13 only had historical credit, with no current failing-Aladhan route | Missing current candidate preservation cell; normal wet readiness could not reach the requested scene | Add three explicit 120 s cells and a separate weather-ready/timetable-absent guard, with real trace/crop artifacts and no fabricated result. |
| R8-REV-2: preview collector refused valid current-product metadata | Instrument integration defect: the collector read the legacy decision cache, while metadata belongs to the public factual diagnostic | Read `qaState().wxTruth.previewTrack`. Execute the collector's actual expression against the authored native runtime across inside, both outside ranges, old/no-track, live and explicit-SIM states. Preserve its failing-before control and the legacy-expression mutant. |
| A later teardown timeout erased an observed handler failure; outer timeout could precede flushed producer receipts | Systemic execution-stage boundary defect | Seal the handler outcome before teardown; combine same-attempt stages monotonically; wait for actual managed-producer close before terminal publication or the next cell. Real delayed-shutdown and still-live-producer controls verify custody and non-overlap. |
| Recovery ignored a completed finalization failure and exit after a controller crash immediately before terminal publication | Recovery used less evidence than normal completion within the same custody boundary | Use one same-attempt evidence reader for completion, deadlines and recovery. Atomically seal producer completion after log flush; verify its artifact hashes and actual exit. Preserve observed failures through partial prefixes and leave absent exits unclaimed. The failing-before process control and six healthy/failed interruption companions exercise this boundary. |
| R8-REV-5: valid NOT RUN payload with the declared child exit 2 became FAIL | Child and evidence-reader exit semantics were separate authorities | Declare one child status-to-exit map used by the CLI and reader, distinct from the outer campaign's exit meaning. Qualify the complete compatibility table and interrupted prefixes, including real exit-2, mismatched success, signal and missing-payload controls. |
| Crash after attempt directory creation exposed absent or truncated pending metadata | Initial publication was weaker than terminal publication | Stage complete pending metadata, atomically expose the attempt, and retain incomplete staging separately across resumes. Actual process-exit controls cover both before and during pending write. |
| Explicit SIM waited for a lane the native product never publishes; ordinary Back could admit an empty frame trace | Runtime integration/readiness defects | Use the actual public `preview` lane plus `record.src === 'sim'`, exercised against authored source. Resume acquisition after navigation and require a measured post-return span, document identity and native marker; zero-frame and short/wrong-document controls fail. |
| Old LIMIT/PARTICLES handler admitted a trace with no successful-display component evidence | Instrument coverage gap, reproduced against the actual old handler | Bind immutable named segments to successful commits, bounded rendered samples and actual injection/crop coverage; absent evidence remains NOT RUN. Preserve the original54 criteria and qualify the added8 groups. |
| Cumulative prior visibility/pagehide events qualified a later capture | Native event records lacked a capture-scoped authority boundary; both actual validator failures are retained | One helper requires the current capture ID, native global interval and returned-document pageshow. Test the actual serialized preload across document origins, old/foreign/future events and the healthy original lifecycle route. |
| A fresh cloud capture reused a decoded mask and was misread as renewal of the earlier hold | The guard grouped by decoded resource without the actual RGBA identity | Bind each held-pair series to both resource and cloud-buffer identities; preserve capture time and deadline within that pair. The real owner confirms valid mask reuse, and a repeated-capture control rejects the former false failure. |
| Native visibility/BFCache or a named fault was not reached | Unsupported or nondiscriminating observation, not product success | Record `NOT RUN`, preserve the attempt, execute the concrete manual route or redesign the fixture before retry. |
| Sun flash, one-frame cloud disappearance, diffuse pop, held stars or profile/pair mismatch is visible | Product/display behavior; exact causal scope requires the observed trace | Preserve the whole clip and separate physical/experiential findings. Return to the owner/source owner with a bounded countermeasure. Do not soften a threshold, conceal the frame or accept the residual. |

The offline controls exercise real route classification, a real loopback server,
temporary Git repositories, durable resume receipts, timeout behavior, PNG pixel
decoding and seeded defects. They provide tool qualification only. The requested
native campaign, visual acceptance, final independent candidate assessment,
publication, delivery and closure records remain separate evidence obligations.
