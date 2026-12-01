# R002F round 8 documentation successor — pending rendered receipt

**PENDING-BROWSER / PENDING-HOSTED. No fresh rendered PASS, screenshot review, browser execution or hosted run is recorded. Refs #96.**

This successor is required by [R002A §5](../../../R002A.md#5-the-pinned-documentation-receipt-rule-issue-91-43-cited-not-restated) and the R0016 documentation protocol because round 8 changes `README.md`. [receipt.json](receipt.json) binds the exact candidate source inputs and the offline checks that were actually performed. It does not substitute for the renderer's result, three screenshots or independent receiving record.

## Bound source inputs

Required product parent: `2794a648b9543fbc316b6d6776f287d80f4b8f01`. Re-anchored main: `7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3`. Final candidate commit and renderer digest after pin update remain named placeholders in the JSON receipt.

| Input | Bytes | SHA-256 | Relation to parent |
|---|---:|---|---|
| `README.md` | 51,833 | `b343e5e01d16328e5636aeae62f13aa055bcb5f76a76a569e77e06e4170d0a41` | Weather authority/presentation and forecast-preview disclosure corrected |
| `src/native/builder.html` | 38,695 | `8b3e4c0c2580171f4b7007f40533d50f28ac48d2dc5bfee15aa635de5f8ae8a0` | Byte-identical |
| `src/native/config.js` | 30,388 | `685bb0f001502dc9f1afbf03b4eb173a8a5b4aaf35f4b85c16e1565a1335159f` | Byte-identical |

The README pin is an executable assertion in `tools/qualification/installer_preview_docs.cjs`, alongside the unchanged builder/config assertions. The integrator must update that exact README digest to the value above in the same candidate. There is no docs-pin divergence exemption. The documentation worker did not edit or execute that tool; the observed final pin/renderer identity must be added to the receipt after integration.

## Offline observations already made

- The complete README prefix preceding `Current model weather` is byte-identical to the parent. Its SHA-256 is `b1c0387c09d2a12cc3b095f7261d2c1986804a1fd43cdbc506e323cf7661657e`. This includes both review-first commands and all installer preview/normal-mode promises.
- The pinned installer source commit `a4c617ebeedfb507c0cb7a472683cce47ad62522` still occurs exactly four times. Bash/PowerShell review-first variable assignments and URLs are unchanged.
- The renderer's source-text promises remain present and unchanged: download is a separate preparation step; preview creates/overwrites/deletes no files or directories; preview makes no network requests; host-wide absence is not separately proven; normal mode still asks, downloads and stages; the builder route is the published main installer; import remains manual.
- Builder and config bytes match the parent and their existing exact assertions. These comparisons prove unchanged input bytes and sentences, not a newly rendered page or a new installer behavior observation.
- The source update preserves LF documents and the existing uniformly CRLF `R002F.md`. Its original 627 lines and historical results are retained before the appended current-scope section. Registry changes are an appended PROPOSED addendum only.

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
