# R0028 G-12 native confirmation on Windows

**Evidence status: NOT RUN on this candidate.** G-12(b), audit row C06, asks whether the documented simulation recipe produces the specified native readback. The retained 2026-11-13 receipt is historical. G-12(a), C04 and C05 retain their separate docs-contract positive, current-source negative and predicate-removal witness. C07 applies only to a confirmed contradiction of the wet recipe.

## Cells

Run headless desktop Chromium, Firefox and Playwright WebKit. WebKit evidence identifies the tested WebKit build. Every cell uses a fresh context, 325 × 530 CSS pixels, DPR 1, reduced motion, en-US locale and Asia/Riyadh. Date is fixed at 2026-09-08 09:30:00 UTC before navigation. Timers can advance. No frame or motion measurement uses this clock.

| Engine | Qualification | Bounded diagnostic control |
| --- | --- | --- |
| Chromium | chromium-wet | chromium-dry |
| Firefox | firefox-wet | firefox-dry |
| WebKit | webkit-wet | webkit-dry |

- Wet entry fragment: `#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&simWx=95&simPrecip=5&qa=1`. Confirm simulation source, preview lane, raw code 95, 5 mm, thunder model category, thunder display condition, card `data-fx=thunder`, and both lightning permissions true.
- Dry control: change only `simPrecip=5` to `simPrecip=0`. Confirm the same source, lane and raw code, 0 mm, a clear/cloud/overcast display and card, and both lightning permissions false. The original model code can remain 95 while the visible condition downgrades.
- Route the 8 September prayer request and optional 9 September prefetch for the exact simulated coordinates, method 4 and school 0 to in-process JSON. Fixture times in local time are Fajr 04:46, sunrise 06:05, Dhuhr 12:19, Asr 15:48, Maghrib/sunset 18:33 and Isha 20:03. `capture.json` must record the current-day fulfilment.
- The Node guard, refusing loopback proxy, HTTP and WebSocket routes, and blocked service workers precede navigation. Every continued network request must stay on the fixture origin. A provider-shaped request may appear as locally fulfilled or aborted. A nonzero allowed-off-loopback count, an isolation escape or missing route evidence makes the capture unusable. Check the full ledger in `events.jsonl`.
- Git streams the exact commit's blobs over the loopback HTTP server. The driver checks the full expected SHA and a clean tracked worktree, records the tree and entry blob, and logs every served blob. Playwright reads the ordinary widget page. The action trace disables DOM snapshots and source capture, so the entry never travels in a single DevTools message.

## PowerShell

Use an already provisioned Windows machine with Git, Node 22 or later, the installed `playwright` package and its matching Chromium, Firefox and WebKit browsers. Use the package's directory (the directory containing its own `package.json`). Keep the reviewed candidate checkout and the capture directories separate. Supply the independently recorded candidate SHA, even when already on its branch.

```powershell
$ErrorActionPreference = 'Stop'
$reviewed = Read-Host 'Full 40-character reviewed candidate SHA'
$pw = (Resolve-Path (Read-Host 'Installed playwright package directory')).Path
$evidence = Read-Host 'Parent directory for G12 evidence outside the checkout'
if ((git rev-parse HEAD).Trim() -ne $reviewed) { throw 'Wrong checkout' }
node --test tests/r0028-g12-campaign.test.cjs
if ($LASTEXITCODE -ne 0) { throw 'G12 offline controls failed' }

$driver = 'tools/qa/r0028_g12b_native.cjs'
$run = Join-Path $evidence ('g12-' + [guid]::NewGuid().ToString('N'))
node $driver --commit $reviewed --playwright $pw --out $run
$exit = $LASTEXITCODE
Get-Content (Join-Path $run 'report.json') -Raw
"Driver exit $exit"
```

Start with the three wet cells, in Chromium, Firefox, WebKit order. The first non-pass stops this pass. Expect roughly **1–3 minutes** on a provisioned desktop, with a 120-second hard worker limit per cell (about six minutes total plus Git/setup time). These are planning estimates. C06 passes only after all three wet cells have complete matching receipts. A single-cell exit zero records only that cell.

After an interruption, keep the original directory. To re-run one NOT RUN cell, use the last campaign directory and a new output directory. The driver rechecks completed results, hashes and identities before copying credited evidence. Existing FAIL rows survive. Repeat with the resulting directory for any remaining NOT RUN cell.

```powershell
$cell = Read-Host 'Exact NOT RUN cell ID from report.json'
$next = Join-Path $evidence ('g12-resume-' + [guid]::NewGuid().ToString('N'))
node $driver --commit $reviewed --playwright $pw --resume $run --cell $cell --out $next
Get-Content (Join-Path $next 'report.json') -Raw
$run = $next
```

On a mismatch, or when an engine has setup trouble, use diagnosis. This starts a new six-cell campaign and attempts the wet and dry cells in each engine despite earlier failures. Expect **2–6 minutes**, with up to about twelve minutes of worker time plus setup. An isolated cell can also run with `--cell webkit-dry` and a new directory for investigation.

```powershell
$diagnosis = Join-Path $evidence ('g12-diagnose-' + [guid]::NewGuid().ToString('N'))
node $driver --diagnose --commit $reviewed --playwright $pw --out $diagnosis
Get-Content (Join-Path $diagnosis 'report.json') -Raw
```

## Reading the evidence

The driver prints one consolidated JSON report and writes it after each cell. After a worker crash or timeout, a completed, validated capture of a contradiction produces **FAIL** in the first report and on resume. Its `interruption` field records the worker termination, and the attempt-bound `interruption.json` preserves that observation. An interrupted positive, incomplete capture or setup error gives **NOT RUN**. The fresh directory and attempt identifier prevent stale captures from supplying evidence. Before retrying, retain the reason, partial trace/logs, previous directory and its report. A complete cell records the browser version, observation, route dispositions, isolation verdict and SHA-256 of its action trace and log. The optional `card.png` has its own hash. Context closure and isolation checks finish before a receipt earns credit.

| Result | Action |
| --- | --- |
| Three valid wet results match | C06 can cite this exact commit, the three browser versions, receipt hashes and route/clock evidence. Record C07 as not applicable. |
| Valid wet observation contradicts the recipe | Preserve the observation, expected field, engine, trace and controls. Stop closure and refer C07 to R002F for its conditional decision. |
| Dry diagnostic contradicts its control | Preserve the control failure and investigate the fixture or renderer. A dry-only finding does not establish a wet-recipe contradiction. |
| Evidence incomplete or environment mismatched | Record NOT RUN, identify the missing prerequisite, and retry the affected cell. Do not infer a product or consumer verdict. |

## Optional viewing pack

The filed G-12 gate measures source, presentation state and permissions. No product pixels change in this order. The five-judge sequential panel, owner visual sign-off and experiential verdict are **N/A**. No lightning flash, visible motion, physical weather observation or performance claim follows from a permitted simulation strike.

If the owner requests a diagnostic viewing, group these stills with the other sky orders in one sitting. Use `--diagnose`. For each engine in the table order, show the wet full-card viewport crop first, then its same-engine dry crop (x 0, y 0, width 325, height 530, DPR 1). Place the fragment, engine/version, source/lane, model amount, display/data-fx and both permission fields beside each crop. Use the actual candidate's `card.png`, hash and attempt. Record missing crops as unavailable. No clip is needed. For each pair, record the machine policy verdict and any visible discrepancy separately, mark physical-observation and experiential verdicts N/A, and route only a confirmed wet policy discrepancy under C07.
