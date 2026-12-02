# R0040 — scoped performance measurement and P2 preparation

**Prepared source instruments, not native qualification. Refs #145.** This document issues no FINAL certificate, changes no acceptance criterion, adopts no G-9 budget and waives no software 1×/4× requirement. The source patch was prepared against local `ef4fc4fd199a72b6d1c005662ac20c48f0b6f708`, whose tree matches the earlier published checkpoint `97c17add3ea395548de365fbc9f3313bd54775bd`. Exact integrated-candidate review and gate receipts belong to [draft PR191](https://github.com/theislampill/salah_widget/pull/191). No browser was launched for this preparation.

## Disposition and measured scope

R40-P2 remains **PARTLY**. The added instrument acquires application rAF callback elapsed time at an actual software setting, reports mean/p95 in milliseconds, and preserves the original rAF intervals separately. It does not measure total frame CPU/GPU cost, all rain update/draw/compose work, worker execution, asynchronous continuation work, or later paint/composition. It must not promote these proxies into a P2 PASS.

The metric is versioned in `tools/qa/r0040/performance.cjs` as `r0040-performance-metric-v1`, ID `application-raf-callback-elapsed`. Its current canonical JSON SHA-256 is `6f35e711af3a2035302190ae3af3a520b3e8d348c8fe6ee59fc6d7c995ab9002`; generate pins from `METRIC_SHA256` in the committed candidate rather than copying a stale literal. Every raw sample packet binds the candidate commit/tree/product/authored/instrument identity, raw config SHA, stable measurement config SHA, ordered campaign/research plan SHAs, current cell and selected source cell, attempt, engine/presentation, actual source and parameter file SHAs, fixture SHA, requested rate, metric SHA, and duration. Performance follow-on packets also bind the independently pinned selection input and derived selection receipt.

Mean is the arithmetic mean of the listed samples. p95 is the ascending nearest-rank sample at `ceil(0.95*n)-1`, without interpolation. The output distinguishes:

| Output | Actual samples |
| --- | --- |
| `callbackElapsedMs` | Original `performance.now()` after each application rAF callback minus the original value before it |
| `perRafCallbackElapsedMs` | Sum of those callback durations for each original frame; frames with no application callback retain a zero |
| `rafIntervalMs` | Original rAF timestamp differences, including the final frame-to-closing-boundary interval |
| `callbackCountsByFrame` | Actual recorded callback count for each selected original frame |

The two clock reads and callback-wrapper dispatch overhead are not subtracted. The sampler's bookkeeping occurs after its closing clock read. Marker, style observer, and other declared acquisition rAF callbacks use the preserved original callback and are excluded from the callback-cost sum. Their presence can still affect the workload/cadence. Research samples explicitly record that they were co-observed with display/marker/style acquisition; the follow-on stage records timing only. The complete-census maximum is therefore a maximum of this scoped research measurement, not a proven maximum of full-frame product cost under every venue or instrumentation load.

Missing/duplicate/reordered records, mismatched bindings, overflow, failed callbacks, nonmonotonic or separate callback clocks, mismatched applied-throttle records, incomplete interval coverage, and an entirely unresolved zero-cost trace refuse summarization. Legitimate idle frames and individual zero-duration callbacks remain in the raw data. A very slow positive callback remains measurable with its literal sample count; no L1 minimum-FPS or 25ms-gap test is imposed on P2 timing. The instrument never multiplies a 1× sample by four. A returned `REVIEW REQUIRED` summary always has `p2Qualified:false`, `nativeQualified:false`, `humanQualified:false`, `ownerAccepted:false`, `fullFrameCostMeasured:false`, and G-9 `PROPOSED` with no threshold applied. Device status stays `OUTSTANDING`.

## Four staged runs and explicit cost

The [Windows runbook](R0040-campaign-runbook.md) describes four staged runs: three campaign families plus a separate P2 follow-on stage. The scheduler supports `--campaign performance` and `--diagnose` retains that stage rather than substituting the instrument stage.

| Stage | Planned cells | Nominal observation windows |
| --- | ---: | ---: |
| `instrument` | 9 | 27s |
| `phase1` | 198 | 2,217s |
| `research` | 600 | 10,620s |
| `performance` | 18 | 1,080s planned; 720s currently supported |

The performance plan has three engines × three presentations × two rates. Each declared timing window is 60 original seconds with the existing 390s attempt budget. Twelve timing windows currently have an implemented route. The six Firefox/WebKit 4× arms remain explicit **NOT RUN** capability records and do not launch a browser or fabricate a delay. Setup, calibration, navigation, retrieval, teardown, and possible real scheduling overshoot add wall time; the table is not a total execution-duration promise.

Existing visual recording windows remain 12,864s (214m24s). Adding all planned timing windows gives 13,944s (232m24s); adding currently supported timing windows gives 13,584s (226m24s). The follow-on stage writes timing JSON and does not add required FFV1 video. Existing research acquisitions also collect 1× callback data during their already planned intervals. After the actual original marker end, the worker retains `performance-interval.json`, raw timing and its summary before recorder stop, raw sealing, cropping or any L1 gate. The completed marker and timing share the same post-navigation page origin and endpoints. The full media log is still read after the recorder closes and must match those independently retained endpoints. A genuine slow clip's L1 refusal or an earlier recorder-stop failure therefore leaves its independently valid scoped timing available; neither creates a visual PASS. The original attempt's FAIL/NOT RUN history remains in its campaign report.

## CPU route, clocks, and restoration

All supported arms use a fresh owned headed browser/context with loopback routing installed before page creation. One combined init script installs the provider fixture and then the callback probe before product scripts. No Playwright clock mock, rAF timestamp replacement, or timer-clock replacement is introduced. The existing fixture Date advances at 1× and is not a CPU throttle.

The 4× Chromium route opens a page CDP session before product navigation, sends `Emulation.setCPUThrottlingRate({rate:1})`, measures fixed-work calibration samples on the original page clock, sends `{rate:4}`, and measures the same fixed workload again. Both command acknowledgements and all calibration samples/checksums are retained. Default calibration is 1,000,000 integer iterations, seed 17,041, five measured samples per arm, with three warmups per batch. The observed elapsed-time ratio is diagnostic, not an invented exact hardware-factor qualification. The target scope is the owned page's main-thread emulation; workers, GPU, and a real low-end device are not established by this route. The 1× route uses the fresh owned browser default; research census records explicitly say paired calibration was not performed there.

After any success or failure, the worker attempts rate1 restoration and session detach before closing its context/browser/server. A restoration or release failure is an observed **instrument FAIL**, synchronously published to the existing exact-request/attempt-bound failure journal before further cleanup awaits. The terminal and parent controller cannot downgrade that failure through deadline expiry, interruption, or a stalled cleanup. A missing/unsupported backend response before the requested setting is established remains NOT RUN unless a separate restoration/release failure is actually observed. A killed negative control is not fabricated from an unsupported arm.

The raw timing is sealed in the page and transferred in at most 128-sample chunks (each host-checked ≤65,536 bytes). The sampler caps its stored census at 65,536 frames and 262,144 callbacks and refuses overflow. The source entry continues to stream through loopback HTTP; it is never sent via `setContent` or a giant DevTools request.

Official API basis, checked 2026-12-01:

- [Playwright BrowserContext.newCDPSession](https://playwright.dev/docs/api/class-browsercontext#browser-context-new-cdp-session): CDP sessions are supported on Chromium-based browsers. Firefox/WebKit need a separately implemented and qualified real external throttle adapter before their 4× arms can run.
- [Chrome DevTools Emulation protocol definition](https://github.com/ChromeDevTools/devtools-protocol/blob/master/pdl/domains/Emulation.pdl): `setCPUThrottlingRate.rate` is the slowdown factor; rate1 means no throttle.
- [Playwright BrowserContext.addInitScript](https://playwright.dev/docs/api/class-browsercontext#browser-context-add-init-script): init scripts run before page scripts; ordering between multiple init scripts is undefined. The worker therefore installs the fixture and probe within one script.

## Extra config requirements

Both research acquisition and performance acquisition now require the following block in the already pinned `r0040-native-config-v1` file. `engineOrder` must equal the exact order used by the campaign CLI, and `metricSha256` must be imported from the candidate's performance module. Research acquisition needs no selection entries. Performance needs one explicit selection for every attempted engine/presentation.

```json
{
  "performance": {
    "schema": "r0040-performance-config-v1",
    "engineOrder": ["chromium", "firefox", "webkit"],
    "metricSha256": "<METRIC_SHA256 from the committed candidate>",
    "selections": {
      "chromium": {
        "retained": {
          "kind": "predeclared-not-empirical",
          "declaration": {
            "path": "<operator-local declaration file>",
            "sha256": "<SHA-256 of those exact file bytes>"
          }
        }
      }
    }
  }
}
```

Repeat the presentation entries for `physical` and `layered`, and engine entries for Firefox/WebKit. The existing `research` block still supplies the pinned external design/protocol, exact candidate source, declared configure/inspect API for physical/layered, and actual per-source-cell parameter files. No absent candidate is replaced with retained product source. The selected cell's parameter bytes must name that research cell and its actual source SHA, with `values.fixture` exactly equal to the planned research fixture. The worker resolves and freshly checks those bytes before browser launch.

The following is the complete shape of a predeclared file. All placeholders require real values; the file does not claim empirical heaviest selection.

```json
{
  "schema": "r0040-performance-predeclared-v1",
  "kind": "predeclared-not-empirical",
  "candidate": {
    "commit": "<40-hex candidate commit>",
    "tree": "<40-hex candidate tree>",
    "productSha256": "<64-hex>",
    "authoredSha256": "<64-hex>",
    "instrumentSha256": "<64-hex>"
  },
  "measurementConfigSha256": "<stable measurement config digest>",
  "engineOrder": ["chromium", "firefox", "webkit"],
  "engine": "chromium",
  "presentation": "retained",
  "researchPlanSha256": "<ordered full research plan digest>",
  "metricSha256": "<current metric digest>",
  "sourceCellId": "<explicit planned research cell ID in this engine/presentation>",
  "reason": "<explicit rationale; no empirical maximum claim>",
  "fullFrameHeaviest": false,
  "p2Qualified": false,
  "nativeQualified": false,
  "humanQualified": false,
  "ownerAccepted": false
}
```

Digest recipes (using `canonical` and `sha256` exported by `performance.cjs`):

```js
const measurementConfigSha256 = sha256(canonical({
  capture: config.capture,
  engines: config.engines,
  research: config.research
}));
const researchPlanSha256 = sha256(JSON.stringify(planCells({
  campaign: 'research', engines: config.performance.engineOrder
})));
```

The stable measurement digest deliberately excludes the entire performance block. A predeclared file must omit `configSha256` and `censusConfigSha256`, preventing a cycle where the containing config pins a file that itself pins that config. The final raw acquisition independently binds the complete raw config file SHA. The plan digest preserves array/engine insertion order; it does not use sorted-key canonical JSON. The fixture digest does use canonical JSON.

## Complete-census alternative

For empirical scoped selection, replace the engine/presentation selection entry with:

```json
{
  "kind": "empirical-callback-census",
  "census": {"path": "<operator-local census file>", "sha256": "<exact file SHA-256>"},
  "rawRoot": "<actual baseline research evidence root>",
  "censusConfigSha256": "<raw config SHA from that baseline research acquisition>"
}
```

The pinned census file has schema `r0040-performance-census-v1`, the same five-field `candidate`, `measurementConfigSha256`, `engineOrder`, `engine`, `presentation`, `researchPlanSha256`, and `metricSha256` as above; `configSha256` is the baseline research config SHA, `evidenceScope` is `native-page-observation` for a real native worker acquisition, and `entries` is a complete array of:

```json
{"cellId":"<planned research cell>","status":"COMPLETE","raw":{"path":"<relative POSIX path to performance-raw.json>","sha256":"<exact raw file SHA-256>"}}
```

`COMPLETE` here means a complete bound raw metric packet, not a successful product/campaign acceptance. Original attempt dispositions and historical failures remain visible in their own campaign report. Native admission refuses mixed/source-control evidence. Native worker code does not promote source-control fixtures into native observations.

Per engine the full applicable strata have 48 retained, 52 physical, and 100 layered cells, including the applicable A1/A2 cells. Missing, duplicate, unfinished, extra, wrong-plan, wrong-engine, wrong-source, wrong-parameter, wrong-fixture, wrong-rate, wrong-duration, repointed-path, changed-byte, and mixed-scope inputs refuse selection. Every raw member is read, hashed, and freshly summarized. The deterministic order is descending per-original-frame callback-sum p95, then mean, then ascending ASCII cell ID. The output retains every raw pin/ranking and explicitly sets `fullFrameHeaviest:false` and `p2Qualified:false`.

The returned `censusSha256`, `selectionSha256`, and `semanticDeclarationSha256` are canonical-JSON semantic digests. Keep the separately pinned input-file SHAs too; they bind original bytes. A saved derived selection is not enough: the worker reruns the selector against the pinned census and actual raw files. The later performance config may differ from the baseline research config because it adds selection pins, while the stable measurement config must match.

Run inventory/all supported and unsupported arms with:

```text
node tools/qa/r0040/campaign.cjs --campaign performance --engines chromium,firefox,webkit --config <PINNED_CONFIG> --out <NEW_EVIDENCE_ROOT> --diagnose
```

Without `--diagnose`, the existing controller stops at the first FAIL/NOT RUN. Resume retains source/config/plan identity and prior attempts; a later successful acquisition does not erase an older failure.

## Retained artifacts and remaining P2 obligations

Performance attempts retain `performance-selection-input.json` (exact input bytes), `performance-selection.json`, archived actual source and parameter/design/protocol bytes, `fixture.json`, `cpu-throttle-applied.json`, `performance-raw.json`, `performance-summary.json`, `performance-qa.json`, `cpu-throttle-final.json`, and the ordinary terminal/request/log/history files. Failures retain the bound failure journal where an actual FAIL was observed. Unsupported arms retain their explicit capability reason and ordinary NOT RUN terminal/request/history.

Further P2 work is explicit: execute the native software arms on the qualified venue; qualify a metric that covers the filed full-frame/draw/compose requirement and its worker/GPU scope; establish the required heaviest cell under that metric; provide real 4× routes for unsupported engines or an authorized disposition; obtain owner adoption of G-9 before applying it; and perform the real low-end-device run, otherwise retain device OUTSTANDING. Existing resource-amendment proposals do not waive these obligations.

## Registration and source evidence

New runtime modules: `tools/qa/r0040/performance.cjs` and `tools/qa/r0040/performance-selection.cjs`. New source-test files: `tests/r0040-performance.cjs` (17 controls) and `tests/r0040-performance-selection.cjs` (17 controls). Existing worker tests gain six controls and campaign tests gain one. Runtime dependencies are Node built-ins and the existing Playwright environment; no new package is required.

The isolated combined source run is 84/84 PASS, zero skips, on official Node24.14.0. It includes the existing 43 worker/controller controls and 41 new controls. The final TAP duration is 2,484.657172ms; command wall time was 2.550101758s. Retained initial feature RED is 10/10 failed; integration RED is seven failures among eleven selected controls. Additional specific REDs cover missing actual throttle binding, a separate callback clock, and refusal of a single very slow complete positive sample. Executed defects for synthetic ×4 multiplication, a no-op 4× protocol command, mean-first heaviest ranking, and bypassed raw file hashes are killed by independent numerical/protocol/file assertions. These are source controls only and do not establish native capability, device performance, or acceptance.

The complete-census ranking includes the declared A1/A2 controls. A causal mutant that ranks highest remains a causal mutant; it is not an adopted candidate or proof of the eventual production heaviest cell. Qualifying the heaviest admissible cell under an owner-adopted full-cost metric remains separate work.

## Independent review and source corrections

The exact `80ade99550fa7b67474532b251b21d821df0024e` checkpoint received a
BLOCKED independent assessment. Its existing focused and hosted tests did not
catch stale inner throttle evidence, timing loss at the earlier crop/stop gate,
or an isolation failure stranded behind cleanup. The
[retained findings](evidence/R0040/round8/source-review-remediation-80ade995.json)
and [repair receipt](evidence/R0040/round8/b1-b2-b3-source-repair.json) preserve
that history; a later passing suite does not erase the earlier defects.

The reader now requires exact equality of the inner throttle binding and raw
measurement binding. The producer and reader share calibration validation,
including the actual clock/scope labels, fixed-work sample population, checksum
and recomputed diagnostic ratio. Research 1x keeps its explicit NOT PERFORMED
calibration; performance 1x and Chromium 4x require their actual paired batches.
Calibration precedes navigation and emits no origin, so it is not equated to the
later measurement page's time origin.

The worker retains valid timing before every media-stop eligibility gate. It
also uses one synchronous isolation-observation hook and a shared environment
disposal boundary: known failures reach the bound journal before any cleanup
await, including late acquired environments and browser-layer unexpected
request completion. Server-close completion remains a separate obligation.
An unobserved cleanup timeout remains NOT RUN; the repair invents no failure.

The bounded repair controls are 100/100 PASS, including the previous 84 controls
and 16 added cases. The initial B1 regression run was 1 PASS/5 FAIL; the initial
worker-boundary run was 1 PASS/9 FAIL. All old assertions and L1 thresholds remain;
positive fixtures gained the actual producer's binding/calibration/marker
metadata. The ten worker controls include the unchanged real Python crop
validator, a real held loopback CONNECT resource and a real parent kill. They
launch no browser or FFmpeg and grant no native/full-frame/device qualification.
The new files are registered with the source controls; exact replacement-head
review and whole local/hosted verdicts are recorded in draft PR191 after execution.
