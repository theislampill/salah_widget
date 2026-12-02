# R002F round 8 documentation successor — pending rendered receipt

**PENDING-BROWSER / PENDING-HOSTED. No fresh rendered PASS, screenshot review, browser execution or hosted run is recorded. Refs #96.**

This successor is required by [R002A §5](../../../R002A.md#5-the-pinned-documentation-receipt-rule-issue-91-43-cited-not-restated) and the R0016 documentation protocol because round 8 changes `README.md`. [receipt.json](receipt.json) binds the exact candidate source inputs and the offline checks that were actually performed. It does not substitute for the renderer's result, three screenshots or independent receiving record.

## Bound source inputs

Required product parent: `2794a648b9543fbc316b6d6776f287d80f4b8f01`. Re-anchored main: `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3`. Documentation preparation was recorded in `a5b78e577c3ad16e34c9e581a5932c111f311a15`; the subsequent local main integration is `8ada34db4ea00cc51e52a1993c3bf5bbbf7784fc`. The exact renderer pin update has now been read back. The final qualification/rendered candidate commit remains a named placeholder.

| Input | Bytes | SHA-256 | Relation to parent |
|---|---:|---|---|
| `README.md` | 51,833 | `b343e5e01d16328e5636aeae62f13aa055bcb5f76a76a569e77e06e4170d0a41` | Weather authority/presentation and forecast-preview disclosure corrected |
| `src/native/builder.html` | 38,695 | `8b3e4c0c2580171f4b7007f40533d50f28ac48d2dc5bfee15aa635de5f8ae8a0` | Byte-identical |
| `src/native/config.js` | 30,388 | `685bb0f001502dc9f1afbf03b4eb173a8a5b4aaf35f4b85c16e1565a1335159f` | Byte-identical |

The README pin is an executable assertion in `tools/qualification/installer_preview_docs.cjs`, alongside the unchanged builder/config assertions. The integrator updated it to the exact README digest above in `a5b78e577c3ad16e34c9e581a5932c111f311a15`. The 7,314-byte renderer has SHA-256 `e2019351c0e111024563446fa62a3078a4c86fe1bd8a23eec00261dd4d079272`, unchanged by the main integration. There is no docs-pin divergence exemption. The documentation worker read those bytes and did not edit or execute the renderer. The original pending-pin observation is preserved separately in the JSON preparation record.

## Offline observations already made

- The complete README prefix preceding `Current model weather` is byte-identical to the parent. Its SHA-256 is `b1c0387c09d2a12cc3b095f7261d2c1986804a1fd43cdbc506e323cf7661657e`. This includes both review-first commands and all installer preview/normal-mode promises.
- The pinned installer source commit `a4c617ebeedfb507c0cb7a472683cce47ad62522` still occurs exactly four times. Bash/PowerShell review-first variable assignments and URLs are unchanged.
- The renderer's source-text promises remain present and unchanged: download is a separate preparation step; preview creates/overwrites/deletes no files or directories; preview makes no network requests; host-wide absence is not separately proven; normal mode still asks, downloads and stages; the builder route is the published main installer; import remains manual.
- Builder and config bytes match the parent and their existing exact assertions. These comparisons prove unchanged input bytes and sentences, not a newly rendered page or a new installer behavior observation.
- The preparation update preserves LF documents and the existing uniformly CRLF `R002F.md`. Its original 627 lines and historical results are retained before the appended current-scope section. The round 8 registry change at that stage is an appended PROPOSED addendum only; main's later insertion is recorded separately below.

## Main integration and subsequent offline readback

The merge `8ada34db4ea00cc51e52a1993c3bf5bbbf7784fc` has parents `a5b78e577c3ad16e34c9e581a5932c111f311a15` and main `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3`; its tree is `10856f33fd37d779ba65e7abc500a9fdb96faebf`. Its five changed paths are the main R0022 registry addition, `docs/real-sky/LUNAR_AUREOLE_FINDING.md`, `tests/real-sky/r0022-aureole-diagnostic.test.mjs`, `tools/qa/r0022_lunar_aureole.mjs` and `tests/regression-population.json`. It changes no product source or expected-failure ledger. The three documentation-renderer input files and the updated renderer remain byte-identical to the preparation commit.

| Registry observation | Bytes | SHA-256 | Exact scope |
|---|---:|---|---|
| Preparation retained in the original receipt | 689,758 | `2a27b28c972202c6b7bcd8967022350d6eaa5fc2b1681f93d91d9050b5b439a7` | Original PR 186 registry bytes were an exact prefix, followed by the round 8 PROPOSED addendum |
| After main integration | 695,174 | `f963658ac8e533cc7eca1d19d44fc3a878353e6359222963952408e35cbe2cb5` | Main inserts 13 lines for proposed ISM-MOON-022, with no removed lines; the round 8 addendum remains byte-identical |

The first prefix claim is a historical preparation observation. It is not a whole-file prefix claim for the integrated registry, because main's addition sits within that file. `receipt.json` retains both observations explicitly. No accepted registry status or count changes follow from this receipt.

The observed `docs-current-green.log` reports **71/71** source/documentation cases, zero failures and `browser: NOT_RUN`; its log SHA-256 is `b1c43ae0ac93094bbf8d7067a9c1772b7dc927c11a3ba5f7c01bbed367ff6e0b`. Every source hash recorded by that run matches the integrated tree. The qualification `pins-preintegration/pins.json` reports **PASS**, with all three documentation input pins equal and both installer source blobs equal. Its exact file hashes bind its inputs; its recorded HEAD/tree precedes the documentation commit and does not identify the then-uncommitted documentation snapshot. It is not relabeled an integrated full-run result. The integrator reports a plan of 88 command groups and all eight historical locators available; full-run and final independent-review receipts remain pending. These observations do not render Markdown, inspect screenshots or change original audit-atom statuses.

### Subsequent inherited expectation correction — R8-REV-1

Independent review then found the obsolete no-track retained-current expectation in `tests/weather-effects-contract.test.cjs` and its asserted active R0040 contract sentence. The product's unavailable behavior already matched the December 1 owner decision. The integrator committed the expectation/contract correction as `d3e59e361fd4b025f4e808493e3ab882cf2e33dd`, retained live missing-interval rejection and added admitted-hourly/explicit-SIM controls for the actual derived quantity kinds, rates and permissions. Adjacent R0040 wording assigns interval derivation to the factual decision rather than provider-acquisition fields. The original failure and a failed first correction remain recorded; the second narrow run reports 1/1 for that selected case only. No product, depiction or expected-failure change follows from this correction.

The separate disposition is now in [R002F §12](../../../R002F.md#additional-inherited-effects-contract-correction-r8-rev-1) and the reconciliation's changed-assertion inventory. The JSON receipt retains the original preparation hash, records the current R002F hash and includes a `postIntegrationCorrections` record with all three actual results and source readback hashes. Final registered-run and independent disposition are pending. This further record edit changes none of the three renderer input hashes or the observed executable README pin, and does not supply a rendered PASS.

## Remaining Windows execution

Use a fresh checkout of the exact final candidate after its pins are coherent. Run from the repository root. Dependency/browser acquisition is preparation; the renderer installs request interception before navigating, fulfills its three documentation pages locally and aborts other page requests. It does not load the widget or contact weather/prayer/radar providers.

Versions below match the retained `.github/workflows/installer-preview-docs.yml`: `playwright@1.62.1` and `marked@17.0.5`. The renderer itself creates its fresh `render` output directory, so do not create that child in advance.

```powershell
$ErrorActionPreference = 'Stop'
$R2fDocsRepo = (Get-Location).Path
$R2fDocsBase = Join-Path $env:TEMP ('r002f-docs-' + [guid]::NewGuid().ToString('N'))
$R2fDocsDeps = Join-Path $R2fDocsBase 'deps'
$R2fDocsRender = Join-Path $R2fDocsBase 'render'
New-Item -ItemType Directory -Path $R2fDocsBase | Out-Null
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $R2fDocsBase 'browsers'

git rev-parse HEAD | Set-Content -LiteralPath (Join-Path $R2fDocsBase 'candidate-commit.txt')
node --version | Set-Content -LiteralPath (Join-Path $R2fDocsBase 'node-version.txt')
npm --version | Set-Content -LiteralPath (Join-Path $R2fDocsBase 'npm-version.txt')
npm install --prefix $R2fDocsDeps --ignore-scripts --no-audit --no-fund playwright@1.62.1 marked@17.0.5
if ($LASTEXITCODE -ne 0) { throw 'Documentation dependencies failed' }
Copy-Item -LiteralPath (Join-Path $R2fDocsDeps 'package-lock.json') -Destination (Join-Path $R2fDocsBase 'package-lock.json')
node (Join-Path $R2fDocsDeps 'node_modules/playwright/cli.js') install chromium
if ($LASTEXITCODE -ne 0) { throw 'Documentation Chromium setup failed' }

node tools/qualification/installer_preview_docs.cjs $R2fDocsRepo $R2fDocsRender (Join-Path $R2fDocsDeps 'node_modules') 1> (Join-Path $R2fDocsBase 'render.stdout') 2> (Join-Path $R2fDocsBase 'render.stderr')
if ($LASTEXITCODE -ne 0) { throw 'Rendered documentation remains FAIL/INCOMPLETE; retain all output' }
Get-Content -LiteralPath (Join-Path $R2fDocsRender 'result.json')
```

Retain the actual dependency lock/setup output, stdout/stderr, `inputs.json`, `result.json`, rendered HTML/text, browser version and the three PNGs. Inspect `readme-review-route.png`, `readme-preview-policy.png` and `builder-install-context.png` for readable complete content and unchanged normal installer context. Verify output input hashes against the table, all checks and source stability, and disclose every error. No old screenshot or receipt becomes a fresh candidate observation through source similarity.

The existing hosted alternative is workflow `installer-preview-docs.yml`, job `render`, triggered by the README/pin path changes or authorized dispatch on the actual candidate. Record its real run ID, exact source commit, literal job/result verdict, artifact identity and independent inspection. A local Windows result is not a hosted result, and neither is widget/browser visual acceptance.

## Status to carry forward

R2F-20's offline pin/sentence preparation and the pending rendered receipt are separate facts. Until the actual rendered outputs and review are received, keep this record PENDING-BROWSER/PENDING-HOSTED and retain the placeholder fields in `receipt.json`. Any further README/builder/config change invalidates the corresponding source binding and requires a new exact successor. Nothing here supplies owner viewing, final acceptance, merge, Pages or issue-action evidence.

## Presentation-repair preparation boundary

At `0aa9c20dd410b68c1b875518f4f1f959007a1f50`, the three renderer inputs and renderer source still match the separately observed pin update. The JSON records their current sizes/hashes without changing historical receipt identities. README did change in round8, so the successor is mandatory; it remains PENDING-BROWSER/PENDING-HOSTED. Final candidate identity, actual current registered census and the renderer's genuine output/exit plus independent screenshot inspection still need their own receipts. Historical88/89 command totals must not be copied as the final count.

**D source checkpoint (separate later observation).** At `ef0e859e091026e7dca1b82cf0fee0f78dca3659`, the three renderer inputs and renderer source are still byte-identical to the hashes above. The 16 D introducing files match their frozen source manifest; their scoped author/independent results do not render documentation or satisfy the required successor. Preserve the original pending-pin/preparation record and this later exact-source observation separately. README already changed, so PENDING-BROWSER/PENDING-HOSTED and the actual rendered/independent/hosted receipt requirements remain.
