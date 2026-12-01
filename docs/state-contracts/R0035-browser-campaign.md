# R0035 Windows browser campaign

Refs #102. The subject is the generated standalone widget. Each visual or timing page receives its checkout's original `offline.html` from a streamed loopback HTTP response. The driver never transfers the entry as a DevTools string. The untouched integration parent, the candidate and the instrumented timing control have separate identities. Playwright WebKit establishes evidence for the tested WebKit build. Safari remains unmeasured.

## Prepare candidate and visual baseline checkouts

Use the exact delivery commits and a clean checkout with Git byte conversion disabled. Keep the output and tool installation outside the source trees. The driver streams the visual parent from `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3`. For timing, it reads immutable Git objects from candidate ancestor `bd2e59d14679c56f5c90bdb40d17eda6594ec5e5`, tree `ed997ce89520ed41a80fbaca274fa14c1b26bc70`. It checks the parent and tree, SHA-256 of the manifest, and byte lengths and SHA-256 of all 16 changed files. The fixed identity is the same with or without a separate timing checkout. If using an existing checkout of that exact control, add `--perf-base <control-checkout>` to the shared arguments. The corrected control's focused, V1, build and pin checks passed. Its full registered population is NOT RUN. The superseded control `8323f615000c66a9be080c77e4ae7ade40afe7e6` lacked full producer-span coverage and recorded a full-run FAIL with stale pins, missing retained fixtures and SIGKILLs. The control manifest retains both dispositions. Native observations are pending. [Measurement control](evidence/R0035/closure-offline/measurement-control.json)

Use 64-bit Node 22 or newer, one existing pinned Playwright installation with its *matching* Chromium, Firefox, WebKit and recording binaries, and full FFmpeg with `ffprobe` and the `libvpx` encoder on PATH. A fresh installation can use the following pin documented in this repository. Provision dependencies before isolation. Record versions in the run log. Allow local, interactive headed windows for the lifecycle cells. Disable sleep while the campaign runs and keep other workloads off the measurement host.

```powershell
$Root = (Resolve-Path .\candidate).Path
$Base = (Resolve-Path .\main-baseline).Path
$Driver = Join-Path $Root tools\qa\r0035_closure_campaign.cjs
$Out = Join-Path $PWD r0035-results-01
# For a fresh installation, outside the product checkouts
npm install --prefix .\qa-deps --save-exact playwright@1.62.0
& .\qa-deps\node_modules\.bin\playwright.cmd install chromium firefox webkit
$PW = (Resolve-Path .\qa-deps\node_modules\playwright).Path
node --version
& .\qa-deps\node_modules\.bin\playwright.cmd --version
ffmpeg -version
ffprobe -version
git -C $Base rev-parse HEAD
git -C $Root cat-file -t bd2e59d14679c56f5c90bdb40d17eda6594ec5e5
git -C $Root rev-parse HEAD
$Common = @('--root',$Root,'--base',$Base,'--out',$Out,
            '--playwright',$PW,'--engines','chromium,firefox,webkit','--dpr','1')
node $Driver --self-test
if ($LASTEXITCODE -ne 0) { throw 'Offline controls failed' }
node $Driver @Common --list > .\r0035-cell-inventory.json
node $Driver @Common --diagnose
if ($LASTEXITCODE -ne 0) { throw 'Inspect consolidated results.json and all three worker logs before acquisition' }
```

Each configured engine/DPR receives an independent bounded control even if another launch fails. Controls exercise attempted external fetch and route refusal, fixture fulfilment, loopback fetch, canvas RGBA, real timer/rAF and wall elapsed time, screenshot capture, and the generated product's refined surface. B06 / ES35-ii-03 requires zero descendants of every shape in each of the three retired groups. On the diagnostic page the driver inserts an unpainted SVG path in each actual group, checks counts [1,1,1], removes the paths and checks [0,0,0] before the ordinary product sample. All contexts block service workers and WebSockets. A refusing proxy and a Node network guard back the request routes. Only GET `/offline.html`, `/control` and `/readback` are served. Only the exact HTTPS AlAdhan timings endpoint receives fixture JSON. Every other provider request is blocked. Inspect `evidence.json` for requests, continued, refused, fulfilled and escaped counts. Zero *allowed* off-loopback connections is mandatory. Local synthetic responses are not outbound contacts.

## Stop at the cheapest decisive result

```powershell
$Entry = @('chromium-d1-night','chromium-d1-motion','chromium-d1-motion-full',
           'chromium-d1-moon-crescent','chromium-d1-broken-night')
foreach ($id in $Entry) {
  node $Driver @Common --resume --cell $id
  if ($LASTEXITCODE -ne 0) { throw "Entry cell $id did not qualify. Preserve its attempt." }
}
node $Driver @Common --resume --cell firefox-d1-night,webkit-d1-night
if ($LASTEXITCODE -ne 0) { throw 'Resolve the remaining engine entry evidence' }
node $Driver @Common --resume
$CampaignExit = $LASTEXITCODE
Get-Content (Join-Path $Out results.json) -Raw | ConvertFrom-Json |
  Select-Object schema,identity,measurementExit,acceptance
```

Run one driver on one host at a time. The first invocation uses an empty directory. Keep engines, DPR, subject and all checkout bytes fixed on resume. `--cell` selects attempts inside this inventory. An engine list narrowed on a resume changes identity. Repeat with `--resume --cell webkit-d1-broken-night` after diagnosing a timeout. Successful earlier attempts are reused. Corrected source, binaries, fixtures or a different inventory require fresh output. Never delete a failed attempt to obtain a green summary. After an interrupted controller, preserve its directory and close any surviving campaign browser process before resuming.

Exit 0 requires complete selected acquisition and no outstanding required failure or recorded attribution review anywhere in this campaign. Every retry is a new acquisition on the same identity. Its latest capture status and the all-attempt adjudicated status appear separately. Selecting a different cell cannot clear an observed failure. A timeout with no required failure can be retried. There is no driver waiver or in-place erasure of an observed failure. Exit 2 covers FAIL, NOT RUN, INCOMPLETE, invalid arguments, identity mismatch and unusable evidence. Every started cell has a durable identity. Interrupted or timed-out workers retain the partial directory and are never counted as PASS. Atomic completion receipts and capture digests bind retries to originals. The summary includes every earlier attempt and the status of unselected cells. For parent comparison cells, read the subject, productObservation and captureStatus separately. A fully captured parent defect remains a literal product FAIL for the parent. Missing comparison video, crops, input controls or source binding blocks comparison release. Candidate product failures always block. A passing run cannot fulfil panel, physical/experiential, attributed performance or owner approval records automatically.

## Cells and clock

`--list` prints every exact ID, fixture fragment, epoch and acceptance-row mapping without launching a browser. IDs are `{engine}-d{dpr}-{scene}`. The default body uses DPR 1, each of Chromium, Firefox and WebKit, at 325×530 CSS pixels. A separate `--dpr 2` campaign or explicit `--dpr 1,2` includes all cells at those DPRs and doubles the relevant inventory. No unsupported engine or DPR inherits another engine's verdict.

| Scene suffix | Inputs and acquisition |
|---|---|
| `diagnose` | One instance per engine/DPR, before any product evidence counts. |
| `night`, `baseline-night-reference` | Clear 22:00 local night with debugMotion and 76 s acquisition. At 10 s and 60 s, follow the same eligible catalogue star at each publication’s own projected position. Retain both 11×11 canvas readbacks, backing geometry, DPR, real timestamps and overlay readings. Each pair must have different displayed bytes and disjoint inferred stellar-gain intervals. The full sequence covers at least 60 real seconds. Pairs allow ±500 ms for browser scheduling and report their actual elapsed times. An independent repeat of baseline-night supplies base/base noise. |
| `motion`, `motion-full` | Clear night, full → OS reduce → full and OS reduce → full → OS reduce with fragment override, respectively. Each stable segment must show its actual policy and modulated bytes or withdrawal. |
| `moon-crescent`, `moon-half`, `moon-gibbous`, `moon-full` | Clear night, native simulated fractions .08, .50, .82, .98, waxing, altitude 20°, horizontal placement 42. Sixty distinct frame observations and PNGs per phase and arm. The native detail join is separately exercised on each current frame with a synthetic bright stellar field and foreground-gas positive control, then restored synchronously. Real patch-write observation checks the geometric disc. See ordinary limb crops for anti-aliasing and terrain. |
| `broken-night` | 0% and 50% controlled cover, WMO 0 and 2, same 1× epoch and camera azimuth 52°, elevation 5° aimed toward Capella's part of the sky. Identify the actually admitted star and canvas pixel on both arms. Test actual broken pixels against the published frame's stellar/gas/diffuse radiance, channel exposure and captured masked cloud RGBA. Verify reduced contrast and a nonzero proportional display-linear response exceeding byte-rounding uncertainty. Two same-star, same-channel observations in one accepted frame must exhibit different canvas codes and different residuals against their captured unmodulated publication. Missing either witness prevents PASS. |
| `day`, `fajr`, `lifecycle`, `elapsed` | Noon clear, actual pre-sunrise solar elevation at the controlled prayer fixture's 05:30 Fajr, true offscreen via DOM translation plus actual hidden tab and return, and native clock seeks of 0/5/15/60 minutes and one day. No rAF clock is advanced by the harness. Inspect active/resumed producer, repeated publications, prayer/UI crops and the full-session recording. Native fault injection and preview-to-refined geometry handoff are separately qualified by the registered joined-host controls. |
| `sunrise`, `sunset`, `overcast`, `parhelia`, `halo`, `pillar`, `crepuscular`, `anticrepuscular` | 06:45, 17:30 or noon local solar scenes. Use actual UTC/solar elevation in the record. WMO 3/100% for overcast, WMO 2/50% for crepuscular rays; documented native optics flags for sundogs, halo, pillar and anticrep. Presence, placement and appearance require native viewing. |
| `new-moon`, `lunar-corona`, `lunar-halo`, `paraselene`, `rain`, `thunder` | New calendar fraction .01; cloudy lunar optics on November 24 at 22:00 local, near full Moon, 30% cover with applicable native force flag. Precipitation fixtures WMO 63/95, 5 mm, 90%/100% cover. The lunar corona and crepuscular cases use physical-condition fixtures; no unsupported force switch is invented. |
| `perf-clear-day`, `perf-broken`, `perf-overcast`, `perf-clear-night`, `perf-reduced-day` | Matched 60 s windows after 5 s settling, serial baseline → candidate → candidate → baseline. Dedicated instrumented baseline; no video, screenshots or pixel probes in timing windows. |

For the clear night and full-motion segments, each aperture follows the catalogue projection in the published refined frame. Integer crop origins may change during sidereal motion. The record joins each aperture to its unmodulated canvas bytes, accepted frame UTC, subpixel source position, clear foreground, exposure and per-channel stellar and background optical energy. Each RGB byte in the displayed aperture gives an interval of possible stellar gains after display quantization. The unmodulated bytes independently check the reference at gain 1. The judge intersects the available channel intervals, allowing a saturated core to contribute a lower bound while the halo constrains both ends. Each reported witness gives the gain bounds at both endpoints. A fixed gain over a moving point-spread function remains compatible with both measurements and cannot establish modulation. The motion overlay and producer readings corroborate the measured pixels. The viewing panel separately assesses whether the change is visible at ordinary size.

Each visual scene also has a `baseline-` counterpart, except the independent `baseline-night-reference` which is already a parent repeat. Candidate-only Moon evidence is 4×60×3 = 720 samples at DPR 1, including the body minimum of 240 on Chromium and an additional 240 each on Firefox and WebKit to expose different compositor, coverage and colour paths. Baseline comparison captures an additional 720. At one DPR the inventory contains 3 diagnosis, 159 visual and 15 timing cells, 177 total. Timing alone contains 60 independent 60 s windows. Allow approximately 3–6 hours serial at DPR 1, including browser startups, 82 MB navigations, capture/encoding, wait-for-refinement and evidence I/O. Slow machines or retries can take longer. Begin with several GB of free space and monitor actual recording size after the first three cells.

All fixed dates use America's New York timezone and Orlando coordinates (28.5383, −81.3792). The default clear-night anchor is November 13, 2026 at 22:00 local; day anchor is November 13 at noon. Each page boots normally, then the public native clock seeks the test instant and advances at rate 1 by genuine elapsed time. Date, timers, rAF and performance.now retain browser behavior. A capture is controlled clock, weather and prayer evidence; observing its motion at 1× does not turn it into a live forecast or an actual prayer schedule. The four forced native Moon phases do not change the physical sky worker's lunar ephemeris. Their proof concerns the presented disc. Do not infer a matched scientific lunar scattering state. Exact machine-sampled UTC, phase, source authority, fixture, effective motion and solar angle are in the evidence.

## Performance interpretation and packet review

For every arm keep real refined `lastComposeMs` samples at roughly 250 ms and their distinct-value p50/p95/max, directly comparable to R0034's published method. Repeated or missed calls make this a sampled scalar. The opt-in timing control also records each synchronous refined compose call, foreground capture, dated solar-mask work and publication within the true elapsed window. Validate its sealed event IDs, counts, boundaries, nesting, loss and window ID. The complete event p95 supplies the proposed same-engine/same-scene candidate-minus-control paired p95 delta for each repeat. The median of two paired deltas has a **proposed** maximum of +2 ms. The decision sheet owns adoption. Any candidate synchronous phase lasting at least 50 ms is attributable blocking work. The recorded phase inventory includes preview compose and the full stellar producer. A clear-night timing arm must observe an advancing active producer and record scintillation spans. Zero producer spans without an active witness may be legitimate in reduced daytime. For each whole task lasting at least 50 ms, compute the union of its intersecting phase spans and deduplicate nested work. Whole browser Long Tasks API support, count/max, overlap evidence and busy fraction must be identified per engine. The union of measured synchronous spans is the instrumented work's busy fraction. It cannot measure every other main-thread activity. Preserve putImageData and data-URL timings/encodes per minute, timer lateness, raw events and full-window attribution limits.

A whole task lasting at least 50 ms with less than 50 ms of recorded phase coverage needs review, including a task with **zero** overlapping spans. An unsupported Long Tasks API leaves the arm's whole-task verdict **INCOMPLETE** even when every measured synchronous phase is short. Keep the complete phase timing, busy fraction, acquisition result and task records. An ordinary `--resume` can complete a capture but cannot resolve an unattributed task or change engine support.

**Manual attribution on Windows.** For the selected engine/DPR/scene, start the engine profiler or operating-system trace **before** the measurement worker starts and keep it running through the selected arm. Chromium's DevTools Performance trace, Firefox Profiler's main-thread event-delay/stack recording, or Windows Performance Recorder/Analyzer with WebKit's content-process thread scheduling and resolvable call stacks are possible sources. The reviewer must establish that the selected recorder actually covers main-thread task boundaries and the code being attributed. A Windows CPU-sampling trace with missing task boundaries or unresolved stacks is insufficient. A separate profiled replay can explain a mechanism; it cannot supply a missing trace for a different recorded task. Keep its perturbed timings separate from the clean paired benchmark.

For each attribution receipt, record:

- Candidate or measurement-control commit/tree and generated-entry hash, campaign identity, cell/attempt, arm/repeat, browser build, engine, DPR and fixture.
- Raw profile type, profiler version/options and SHA-256, process/thread ID and role, start/end UTC, measurement window ID, `performance.timeOrigin` and measured start/end in page time. Record how the trace clock aligns to the arm's UTC/page-clock anchors and the alignment uncertainty.
- Every ≥50 ms task in the measured window, its interval/duration, stack or trace locator, linked raw phase IDs and deduplicated overlap. Give an attributed non-R0035 cause with evidence, an attributable R0035 failure, or an unresolved observation. Record coverage across the entire window if claiming an absence.
- Reviewer, date, signed row verdict and any required follow-up. Keep the original automated acquisition/adjudication unchanged and cross-reference the receipt from the closure record.

Where whole-task evidence is unavailable or ambiguous, ES35-i-09 stays open unless the owner records a **prospective amendment** specifying the alternative evidence they will accept, its engines/scope and the resulting claim. The proposed +2 ms comparison alone cannot resolve this decision.

Inspect `campaign.json`, `results.json`, then `attempts/<cell>/<attempt>/evidence.json`, `worker.log` and the immutable finish receipt. The original real-time session is `session.webm`; the 15–60 s viewing extract is `clip.webm`. Actual observation times and crop rectangles are recorded with the run. The clear-night star crop is `star.png`. Broken night adds `clear-card.png` and `clear-star.png`. Moon crops are `moon-001.png` through `moon-060.png`. Compare the 325×530 full card before zooming the header, glass and footer. The panel's sequence, quantitative versus human judgments, residuals and owner receipt are specified in [the viewing pack](R0035-viewing-pack.md). For sequential playback on Windows, serve the captured output locally, after timing has stopped.

```powershell
python -m http.server 8755 --bind 127.0.0.1 --directory $Out
```
