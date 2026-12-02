# R003D public display acquisition on Windows

**State: prepared, native observations outstanding.** Observe the owner's viewing-first decision and the D-02/D-03/D-05 stop conditions in the evaluation record. Run diagnostics or collect exploratory public evidence only under the corresponding authorization. The failed filed grain discriminator keeps D-05 and dependent acceptance held. No grain threshold has been adopted. This recipe never supplies a panel, owner decision or adoption verdict.

## Prepare the measured checkout

Use Windows PowerShell, Git, 64-bit Node 22 or newer, Python 3.10+ available as `python`, a local Playwright package with `browserContext.routeWebSocket` (1.48 or newer) and its matching Chromium, Firefox and WebKit installations. Playwright WebKit is distinct from Safari. Install dependencies separately before the isolated run. Use a complete Git checkout with the anchored main commit and the candidate commit available, LF source bytes, an unlocked desktop for headed Firefox, and local storage outside the repository. The decoded input totals about 1.2 GB. Use a local writable volume that supports atomic same-directory rename (ordinary NTFS is suitable; hard links are unnecessary). Allow space for the losslessly gzip-compressed corpus and several GB for PNGs, including room for retained retries. Keep the display scale, monitor, GPU driver and power settings fixed across a comparison. Record those operator-observed settings alongside the local report.

From the candidate repository root, run the following once. The example discovers a global Playwright package. If it is installed elsewhere, assign its local package directory or entry-file path to `$PW`; spaces and a trailing directory separator are supported.

```powershell
$ErrorActionPreference = 'Stop'
$PW = Join-Path ((npm root -g).Trim()) 'playwright'
$Run = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) ('R003D-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $Run | Out-Null
$Corpus = Join-Path $Run 'public corpus'
$Headless = Join-Path $Run 'headless'
$Driver = 'tools/qa/r003d_campaign.mjs'
git rev-parse HEAD
node --version
node --max-old-space-size=256 tools/qa/r003d_corpus.mjs --out "$Corpus" --sequence
if ($LASTEXITCODE -ne 0) { throw 'Public corpus generation failed' }
node --test tools/qa/r003d_campaign_test.mjs
if ($LASTEXITCODE -ne 0) { throw 'Offline campaign tests failed' }
$Common = @('--corpus', $Corpus, '--playwright', $PW)
```

The corpus directory must be new. For diagnostics and stills only, omitting `--sequence` produces the valid 18-frame corpus. A sequence cell or full run requires the 120 sequence frames; use a fresh full-corpus campaign directory when expanding a still-only run. The page fetches the frame components in separate bounded binary requests over loopback; the server supplies the stored gzip encoding and the browser decodes it to the original bytes. Valid raw corpora use the same decoded identities. Preserve `$Run` for restarts. The driver checks every raw artifact against the local manifest and checks the fixture, parity and artifact identities against `docs/state-contracts/evidence/R003D/offline-20261201/corpus-manifest.json`. This also checks the unmodified product sources. A missing or mismatched reference blocks acquisition. Do not substitute raw output from the private viewing kit.

## Run the cheapest decisive cells first

```powershell
node $Driver @Common --out "$Headless" --diagnose --timeout-ms 180000
$DiagnosticExit = $LASTEXITCODE
$ReportFile = Join-Path $Headless 'report.json'
if (Test-Path $ReportFile) { Get-Content $ReportFile -Raw }
$PreflightFile = Join-Path $Headless 'preflight.json'
if (($DiagnosticExit -ne 0) -and (Test-Path $PreflightFile)) { Get-Content $PreflightFile -Raw }
if ($DiagnosticExit -ne 0) { throw 'Inspect preflight.json or report.json and recover the affected cell' }
```

A fatal preflight writes `preflight.json`; no browser launches. After preflight, diagnostics attempt Chromium, Firefox and WebKit even when the first engine fails. Each diagnostic uses the actual native E0 encoder and PNG captures at DPR 1 in the main layout, checks the 4-pixel carrier, ramp, negative controls, repeated E0, glass on/off, and attempts denied HTTP, WebSocket and worker operations. Every page context installs routing before navigation, admits only the exact ephemeral loopback HTTP origin, blocks service workers and sockets, denies dedicated workers, and checks both continued-request origin counts and observed external responses, requiring zero external admissions and responses. The scope is traffic from the isolated page context. No installed-Chrome background-traffic or OS-firewall claim follows.

The full headless inventory has **282 cells**. Start with the diagnostic result. For a short look at both layouts and the resampling discriminator on one engine before expanding acquisition, run:

```powershell
node $Driver @Common --out "$Headless" --resume --cell 'chromium--headless--1.25--main--period4' --timeout-ms 180000
if ($LASTEXITCODE -ne 0) { throw 'Main resampling control failed or did not run' }
node $Driver @Common --out "$Headless" --resume --cell 'chromium--headless--1.25--S1--period4' --timeout-ms 180000
if ($LASTEXITCODE -ne 0) { throw 'S1 control failed or did not run' }
```

If the owner authorizes the full public acquisition after the stop conditions have been resolved, continue with:

```powershell
node $Driver @Common --out "$Headless" --resume --timeout-ms 900000
if ($LASTEXITCODE -ne 0) { throw 'Review the consolidated acquisition ledger' }
```

| Cells | Population | Acceptance rows with observations |
|---:|---|---|
| 3 | One diagnostic per engine, always attempted | D-05, D-08, D-09 |
| 72 | Ramp, flat and period-4 × three engines × DPR 1, 1.25, 1.5, 2 × main and S1 | D-05 through D-09 where applicable |
| 9 | One 100-repeat encode/skip cell at DPR 1/S1 and two 120-frame sequence cells at DPR 1 (main and S1) per engine | D-05, D-10, D-13 |
| 6 | Public broken-cloud to overcast sequence, three engines × two layouts at DPR 1, 60 frames × E0/E1/E2 | D-06, D-10 exploratory observations |
| 192 | Eight scenes × three engines × four DPRs × two layouts; every cell includes preview and refined frames | D-06 through D-09 |

The natural scene IDs are `owner-clear`, `day`, `twilight-minus3`, `twilight-minus8`, `fajr`, `night`, `broken-cloud` and `overcast`. The controls precede the natural scenes. A missed discriminator or failed acquisition stops subsequent full-run work after the mandatory engine diagnostics. Candidate threshold observations are recorded separately from failures of the measurement apparatus. Each timing cell records 100 actual encodes per variant, native E0 versus fractional conversion plus variant encoding, with median and nearest-rank p95. The repeated-input check tests byte identity and skip eligibility. Sequence cells save 120 consecutive simulated seconds for each of E0/E1/E2/N1/N2/N3, screenshot frames in order, actual rAF timestamps and per-transition pixel counts from **backing RGBA before paint**. The ordered native compositor PNGs are separate evidence for later observation. These numerical counts do not score composited temporal shimmer. Acquisition and screenshot latency may separate samples by multiple refreshes. No clock is mocked. Inspect measured gaps before playback or making a cadence claim. The twilight sequence contains public evolving skies. Six additional cloud-sequence cells use a fixed public daylight sky and the controlled cloud painter transition. They retain 60 frames, 59 one-second input transitions, both layouts and native PNGs. Actual control-state easing and cloud motion advance between frames. The verified generator checks each cloud frame against the retained `cloud-transition.json` reference and serves bounded binary components; only the current input frame is held by the server. This is controlled painter and compositing evidence. It does not exercise the native host weather-renewal lifecycle. Its numeric deltas are backing RGBA; it does not substitute for the filed 120-frame D-10 twilight discriminator.

**Planning estimate.** Budget about 3–10 minutes for the three diagnostics, a few minutes per costly twilight sequence cell, approximately 2–10 minutes per extra cloud-sequence cell and **4–13 hours** for a full sequential run, plus corpus generation. These are estimates, not Windows measurements. Offline Linux public-filter timings were about 2.7 s per 325 × 530 frame and about 0.61/1.15/1.77/2.34 s for a single simulated scored region at the four DPRs. Each paired natural-scene cell takes six full-frame and 24 scored-region measurements. A complete headless run writes 14,610 PNGs. Record wall time for diagnostics and for one natural-scene cell to recalibrate on the actual machine. The timeout bounds **each cell**, including its process and acquisition. A slow machine may need a longer budget for a named cell.

## Headed Firefox glass observation

Run both preferences in separate output directories on the same machine. Each pair captures the public ramp and the owner-clear preview/refined backgrounds at DPR 1, main layout.

```powershell
foreach ($mode in @('hardware','software')) {
    $dest = Join-Path $Run ('headed-firefox-' + $mode)
    node $Driver @Common --out "$dest" --headed-firefox $mode --timeout-ms 900000
    Write-Host "$mode acquisition exit $LASTEXITCODE"
}
```

The launch uses headed Firefox, requests WebRender with `gfx.webrender.all`, and sets `gfx.webrender.software` according to the requested preference. Record browser version, requested preferences, observed page WebGL renderer string or its absence, actual DPR, and paired PNG row differences. A WebGL renderer string cannot certify the browser compositor. D-09 is INCONCLUSIVE wherever the measured glass-on/off mean absolute RGB delta is ≤0.03 code. Preserve the PNG pair and any unexpected preference/renderer combination. No privileged diagnostic page is used.

## Inspect, resume and recover

`campaign.json` binds the complete inventory to the candidate commit, actual instrument digests, reference and generated manifests, installed engine executables, package and host configuration. `report.json` includes both this invocation and the whole campaign ledger. A single successful cell leaves the full campaign INCOMPLETE while any required cells are missing. MEASURED records acquisition only. `<cell-id>/result.json` holds the acceptance IDs, measurements, environmental observations, per-file SHA-256 and the active attempt directory. Each numbered `attempt-*` directory retains its immutable start, worker evidence, terminal disposition and process-scope records, with lossless PNGs and durable observations of any negative controls that failed before the worker stopped. The worker seals its complete cell context, input binding and attempt identity and records the actual Playwright engine, loaded frames, layout and DPR. The controller verifies that receipt against the attempt on disk even for timing cells without PNGs. The mutable `result.json` is the latest-attempt index. The report includes the latest status and the history of observed failures. A later timeout or successful acquisition cannot erase an earlier contradiction on the same evidence binding. Timeouts, worker crashes and interrupted acquisition remain NOT RUN. Previously completed cells are revalidated on resume, including PNG digests and observed control outcomes. For a missing, failed or damaged cell, copy its ID from the ledger and run it by itself. Example:

```powershell
$Cell = 'firefox--headless--1--S1--sequence'
node $Driver @Common --out "$Headless" --resume --cell $Cell --timeout-ms 1800000
if ($LASTEXITCODE -ne 0) { throw 'The selected cell still failed or did not run' }
node $Driver @Common --out "$Headless" --resume --timeout-ms 900000
```

Use a new output directory when the candidate, instrument bytes, release, corpus or engine configuration changes. The supervisor creates an owned process scope before it starts native work. On Windows it assigns the waiting worker to a kill-on-close Job Object. On Linux a child subreaper adopts any detached descendants. Timeout and interruption wait for an empty scope before another cell may launch. A normal Ctrl+C records the interruption. A failed cleanup confirmation retains both `campaign.lock` and `active-scope.json` and blocks subsequent launches, including another invocation. Inspect the recorded attempt and scope evidence. An unverified scope requires the operator to establish that its processes have ended before proceeding; preserve its failure record and use a fresh campaign directory for recovery. After a controller hard kill the surviving supervisor publishes its own identity-bound `scope-proof.json` after verified cleanup. With a dead controller and a matching verified proof, `--resume` reclaims the lock automatically. If proof is missing, the driver refuses to launch. Inspect `campaign.lock` and use `Get-Process -Id (Get-Content $Lock)` with `$Lock = Join-Path $Headless 'campaign.lock'` to check the recorded PID. Confirm the original run and its child/browser processes have exited before starting a fresh bound campaign in another directory. Preserve the original lock, its evidence and the missing-proof disposition. Retain prior attempts. Explicit single-cell recovery archives an invalid receipt as `rejected-*.json` and starts a fresh attempt. A changed input binding requires a new campaign folder.

## Read the capture coordinates and limits

The border box is 325 × 530 CSS px. Each native RGBA frame has a 325 × 530 backing store. Main displays it at (1,1) with a 323 × 528 CSS-px padding-box rectangle. S1 displays it at (0,0) across the full 325 × 530 border box. The harness copies the complete authored `.p` rule from `src/native/index.html` verbatim. Its SHA-256 without the line ending is `b8756566543d8691eb0fc4e2fb14e777fb11cf5b864d01d5a3953f51b8e9c10b`. The isolated row positions and blank row contents are controlled fixtures. Glass-off preserves row backgrounds, borders and shadows and removes the backdrop filter.

- `*-card.png` is the full border box at native screenshot scale.
- `*-rows.png` is the fixed card-space rectangle x=[100,300), y=[380,500). `*-source.png` maps that **backing-store** rectangle through the measured canvas DOM rectangle. The two coordinates differ on main. Inspect `environment.clips` for actual CSS rectangles and each metric for actual PNG dimensions after DPR rounding.
- Per-region comparisons use matched E0 and measured compositor PNGs. The FFT structure convention is PROPOSED and diagnostic. The filed 3× ratio remains unchanged; the owner has not adopted this specific FFT convention. The exploratory contour/structure estimate uses a local horizontal linear fit to the matched E0 pixels as its continuous reference. This assumption can include scene texture and glass effects. Preserve results per DPR, mode, region and variant. The unquantized frame is available as the separate reference for the backing-store metric. Neither statistic decides visible improvement.
- Period-4 phase is measured on the compositor PNG against a 4 CSS-px carrier in two windows. The 323-px layout predicts 2 px drift over the width and S1 predicts 0, with the filed 0.3 px tolerance. E1/E2 comparisons additionally report signed-pattern correlation across three local x windows, including ambiguous ties or absent signal. The raw card and row PNGs allow independent rescoring.
- The owner's private 236-trial single-observer viewing kit, with 48 exact identical pairs, per-session secret commitment and clean-pixel mask, remains under its own custody and a separate independent check. Public corpus acquisition contains no private input, secret, response or trial assignment. The ≥5-judge sequential panel and owner review are still separate pending observations.
