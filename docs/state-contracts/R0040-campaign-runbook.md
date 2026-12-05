# R0040 — Windows acquisition runbook

**Prepared software, not a native result. Refs #145.** This branch changes tests,
tools and documents. It does not select a renderer, amend the body, accept the
resource proposal, or qualify Windows, a physical display, people or delivery.
Use Playwright's bundled Chromium, Firefox and WebKit; **WebKit is not Safari**.

## 1. What is ready and what is still a prerequisite

The single entry `tools/qa/r0040/campaign.cjs` has four separately selected
stages, in this order: `instrument`, `phase1`, `research`, `performance`. The first
three campaign families are followed by a scoped P2 timing stage. It owns a fresh child
process and immutable original attempt budget for each cell, a shared native
reservation, source/config/plan binding, failure retention and cell resumption.
`--diagnose` runs the bounded instrument controls in **every selected engine**
despite earlier failures. It does not turn an instrument control into product
acceptance. Ordinary runs stop on the first FAIL or NOT RUN. REVIEW REQUIRED
allows acquisition to continue but leaves acceptance open.

Do not run research acquisition until the owner has settled G-1/G-7/G-9/G-12,
the exact design/parameters/protocol are frozen, and the proposed physical and
layered candidate entries exist with independently checked hashes and their
declared research API. Those qualified models are **not supplied by this branch**.
PR 167's private physical model and failed layered prototype cannot be recovered
from their reported hashes, selected by this driver, or treated as qualifying
models. The retained product is a comparator, not a candidate under §E.

The driver can acquire observations without passing an entire acceptance row.
T2 requires complete actual-pixel evidence after the claim, not just a hidden DOM
element or the two sampled A/B/A comparisons. G1/G2 need an independently pinned
main comparison. C1's literal gain meaning, D5's filed-versus-projected target,
the retained diagnostic/horizon scope, readability and performance thresholds
remain on the [owner sheet](R0040-owner-decisions-proposed.md). Missing required
inputs are NOT RUN; unreviewed visual evidence is REVIEW REQUIRED. Neither is PASS.

## 2. Venue and source preparation

Use the exact independently assessed commit on a clean checkout. Install the
versions recorded by its qualification receipts: Node with `zlib.crc32` support,
Python 3, FFmpeg/ffprobe with FFV1 and Windows `gdigrab`, and Playwright with all
three bundled engines. Record actual executable versions/hashes locally. The
offline regressions exercise synthetic inputs; they do not install or validate
the Windows display backend.

Run one native campaign at a time on the shared display. Keep the browser headed,
foreground, unobscured, at 100% zoom and DPR 1. The browser viewport is 392×610;
the product card remains 325×530. The larger viewport holds the off-card 80×8
frame marker. Measure each engine's **physical desktop viewport origin** and
rectangle after the window is placed; browser chrome is outside that rectangle.
Record operator measurement or a native-window-query receipt, coordinate space
`physical-desktop`, DPR 1, display refresh and scaling. A guessed rectangle is
invalid. A 60 Hz label alone does not qualify cadence or physical playback.

Create a private config outside tracked sources. It has
`schema: r0040-native-config-v1`, `reservationFile`,
`capture: {fps:60, ffmpeg, ffprobe, python}`, and an `engines` mapping for each
of `chromium`, `firefox`, `webkit` containing `desktopRect:{x,y,width:392,height:610}`
and `calibration:{kind:"operator-measured"|"native-window-query",
coordinateSpace:"physical-desktop",dpr:1}`. Paths, desktop coordinates and
machine details are local operator inputs; never copy the private config into
the PR. All selected engines need their own measured rectangle.

For comparison rows, `mainBaseline:{path,sha256}` must pin an independently
recorded JSON document with these fields:

| Field | Required value |
|---|---|
| `schema` | `r0040-native-main-baseline-v1` |
| `sourceCommit` | `2b5c7dd8c2610744680f4dbc80b6ed794641faa1` |
| `productSha256` | `327d3f60996a662b8d6f772904a9a557e8199e3d8b4418c6d1abe1da5bd0a182` (actual pinned main `offline.html`) |
| `entries` | One record per measured cell: `cellId`, `engine`, `dpr:1`, `fixtureSha256`, `geometry`. |

`fixtureSha256` hashes recursively key-sorted canonical JSON of that exact
planned `cell.fixture`. `geometry` is the independent native snapshot in selector
order `.c,.h,.buckle,.panel,.times,.arc,.d`: each entry is
`{selector,box:[x,y,width,height],glass}` or `null` for an absent element.
`glass` is computed `backdropFilter`, `webkitBackdropFilter`, or `none`.
A missing cell leaves G1 REVIEW REQUIRED; a wrong main or fixture hash refuses.
The [delivery readback](https://github.com/theislampill/salah_widget/actions/runs/46929321353)
establishes the receiving product identity. Geometry and dry comparisons
require fresh, independently captured records under that identity.
Both initial and final geometry must match. There is no static-card-hash shortcut
for G2: the full-card paired main appearance comparison remains REVIEW REQUIRED.

Research additionally requires this exact configuration shape; symbolic values
below describe external inputs and are not a runnable replacement for them:

```text
research: {
  designFile, designSha256, protocolFile, protocolSha256,
  candidates: {
    retained: {entry, sha256},
    physical: {entry, sha256, api:{global, configure, inspect}},
    layered: {entry, sha256, api:{global, configure, inspect}}
  },
  parameterFiles: { [cellId]: {path, sha256} }
}
```

The design and prospective protocol use the complete schemas in
[R0040-research-pack.md](R0040-research-pack.md). The design binds the complete
campaign-plan digest in selected-engine order, candidate source identity, protocol
hash and every exact cell. Each parameter file is
`{schema:"r0040-cell-parameters-v1",cellId,sourceSha256,values}`;
`values.fixture` equals the complete planned fixture. Retained permits only that
fixture member. Each research family must actually implement its declared
`configure(values)` and `inspect()` API; inspection returns the exact applied
`values`. The worker never replaces a missing family with retained ticks.
Every entry must also expose the retained observation contract (`.c`, `qaState`
and the native sky host where relevant). Missing capability is NOT RUN.
Research and performance now also require the versioned `performance` config
block, metric pin and engine order in [the performance specification](R0040-performance-measurement.md).
Performance requires a pinned predeclared selection or a complete, freshly
verified research timing census per engine/presentation. Those files and exact
digest recipes are specified there; a predeclared cell is not an empirical maximum.
The acquisition records the inputs; it does not adopt the protocol or gate
decisions. The owner receipts and prospective freeze remain prerequisites.

Before a long run, inspect the emitted cell inventory and the independently
pinned input files. Config schema drift is a precondition failure to repair,
not permission to omit checks. Store private output on a volume
with space for the whole retained run, including failed attempts. Measure the
first lossless cell's bytes/second and multiply by the recording totals below,
then allow for the unmodified desktop capture, exact card crop, JSON and failures.
Compressed output size depends heavily on the scene; no small fixed disk bound
is promised.

## 3. PowerShell commands

From the repository root, assign existing private paths to `$Config` and
`$EvidenceRoot`; use a new evidence root for a new identity. These are operator
variables, not literal placeholders to pass to the program.

```powershell
$Config = (Resolve-Path (Read-Host 'Private R0040 config JSON')).Path
$EvidenceRoot = Read-Host 'New private evidence parent directory'
$env:PLAYWRIGHT_PKG = Read-Host 'Installed Playwright package directory'
node --version
python --version
ffmpeg -version
ffprobe -version
git status --short
git rev-parse HEAD
git rev-parse 'HEAD^{tree}'

node tools/qa/r0040/campaign.cjs --campaign instrument --list
node tools/qa/r0040/campaign.cjs --campaign phase1 --list
node tools/qa/r0040/campaign.cjs --campaign research --list
node tools/qa/r0040/campaign.cjs --campaign performance --list

$Instrument = Join-Path $EvidenceRoot 'instrument'
node tools/qa/r0040/campaign.cjs --campaign instrument --config $Config --out $Instrument --diagnose
# Inspect report.json and every failed attempt. Exit 0 is not owner acceptance.

$Phase1 = Join-Path $EvidenceRoot 'phase1'
node tools/qa/r0040/campaign.cjs --campaign phase1 --config $Config --out $Phase1

# Only after the research prerequisites above are independently checked:
$Research = Join-Path $EvidenceRoot 'research'
node tools/qa/r0040/campaign.cjs --campaign research --config $Config --out $Research

# After pinning the explicit selection inputs described in the performance specification:
$Performance = Join-Path $EvidenceRoot 'performance'
node tools/qa/r0040/campaign.cjs --campaign performance --config $Config --out $Performance --diagnose
# Diagnose visits all arms; Firefox/WebKit 4x are explicitly NOT RUN.
```

### G03/G06 point observations

`--campaign observation --list` lists the separate headless observation plan.
It selects nine D5 angle fixtures and the two D8 style fixtures per bundled
engine from the exact Phase 1 plan. It uses the same loopback product and
provider fixture, with a 392×610 viewport at DPR 1. The heavy/10 m/s fixture
also receives the ordinal-only intervention after the healthy measurement.

After review and an authorized quiet Windows slot, use a config with schema
`r0040-native-observation-config-v1`, an absolute `reservationFile` for the
programme's shared `BROWSER.lock`, and `toolchain`. The toolchain contains
absolute `packageRoot` and `browsersRoot`, a reviewed `packageSha256` from
`packageDigest(packageRoot)` in `tools/qa/r0040/observation-playwright.cjs`,
and `executableSha256` with a reviewed digest for each of `chromium`,
`firefox` and `webkit`. Chromium uses the bundled headless shell. The worker
requires Playwright and nested core 1.60.0, the shipped browser revisions,
the exact launched executable and its reported version. Run with Windows
Python and Node from the clean reviewed checkout into a fresh private directory on A:.

```powershell
node tools/qa/r0040/campaign.cjs --campaign observation --config $ObservationConfig --out $ObservationOutput
```

The point receipt binds the method, request, fixture, exact product and
instrument, toolchain and isolation. D5 compares two measured centre positions
on one visible unmasked drop in the same animation iteration. It requires
actual transform movement consistent with the 142 CSS px keyframe span.
D8 checks both slot classes and their cloud mask. Withdrawing the matched
categorical display declarations must hide the previously displayed drops,
and restoring them must restore the original display. The seeded ineffective
duration must produce the expected failure. Physical presentation, full motion,
L1 media and scored playback keep their separate gates.

The controller holds the programme lease from reservation through teardown.
The Python supervisor assigns the suspended worker to an exclusive Windows
job before resuming it. The worker verifies the request, process lineage and
lease before launch and around observation. Retain `job-launch.json` and
`job-teardown.json` alongside the raw point and terminal records. The
controller requires verified worker exit and zero remaining job processes
before release. Forced containment or interruption cannot produce a pass.
If the proof is missing or invalid, the lease remains held for the programme
owner to verify teardown before clearing it. A stopped controller PID alone
cannot clear this hold.

Options accept `--key value` and `--key=value`. Unknown, duplicated or incomplete
options refuse. `--engines chromium,firefox,webkit` is the default; a subset is
a diagnostic slice, never a three-engine result.

To repeat exactly one failed/timed-out cell, read its ID from the retained report:

```powershell
$Cell = Read-Host 'Exact cell ID from the report'
node tools/qa/r0040/campaign.cjs --campaign phase1 --config $Config --out $Phase1 --resume --cell $Cell
```

Resume binds the same commit/tree, product, instruments, config and immutable
plan. Changed inputs require a **new root**; do not edit the old report. Every
repeat appends `attempt-002`, etc. Old FAIL entries remain in
`historicalFailures`, even if the current cell later passes. A timeout, killed
worker or interruption is NOT RUN unless a required failure was already observed
and durably recorded; that failure remains FAIL. The worker publishes
`failure-journal.json` synchronously before another clock read or cleanup await.
It binds the exact request, source/config identity, plan, cell and unique attempt.
The parent and resume reader recover only that bound failure, even without a
terminal file; malformed or mismatched journals are refused, never used as
success evidence. The first failure and earlier attempts remain visible. A shared synchronous
isolation observation records unexpected browser request completion and final
environment failures before any capture, context, browser or server cleanup
await. Late acquired environments use that same boundary. Unfinished disposal
remains a separate cleanup obligation and cannot downgrade a known FAIL.
SIGINT/SIGTERM stop further cells and preserve the attempt. A hard host crash may leave the reservation file: inspect its recorded
owner/PID and contain that exact owned process tree before manually releasing
it. Do not remove another order's reservation.


The failure journal distinguishes the expected result of a negative control
from a separately observed required failure. A killed control remains a
successful assessment; it does not produce a failure journal on its own. A later
isolation or CPU-instrument failure has independent causal provenance and
remains FAIL even when the prior control metadata is present. New v2 journals
bind and hash that first causal event separately from the result snapshot.
The reader still accepts valid existing v1 journals under their original rules.
Both normal parent termination and resumption use this same bound reader.
See the [provenance redesign record](evidence/R0040/round8/source-review-remediation-5ed493c1.json)
for the third-recurrence baseline, controls and remaining qualification.

## 4. Exact population and cheapest decisive order

The checked-in `campaign-plan.cjs` is authoritative; `--list` emits all exact
cell IDs, acceptance IDs, fixtures, durations and attempt budgets. All present
cells use DPR 1. DPR 2 requires a separately qualified extension and is not
claimed by this preparation.

| Stage | Cells in three engines | Recording alone | Realistic planning allowance |
|---|---:|---:|---|
| Instrument | 9: isolation, marker, lossless × 3E | 27 s | 5–15 min plus one-time display calibration; all engines run under diagnose. |
| Remaining phase 1 | 198, 66 per engine | 2,217 s = 36 min 57 s | Roughly 2–4 h with browser startup, verification and review; a first decisive failure stops the ordinary run. |
| Proposed research | 600, 200 per engine | 10,620 s = 177 min | Roughly 8–14 h with startup, sealing and verification; family preparation, owner decisions, human study, real-device session and rework are additional. |
| Scoped performance follow-on | 18: three engines × three presentations × 1×/4× | 1,080 s planned; 720 s supported | Twelve implemented timing windows; six Firefox/WebKit 4× arms are NOT RUN. Allow 30–90 min plus preparation/calibration; no new FFV1 video is required. |

The visual windows total 12,864 s (214 min 24 s). With all planned performance
windows the total is 13,944 s (232 min 24 s); currently supported windows total
13,584 s (226 min 24 s). Setup, retrieval, calibration and actual scheduling
overshoot are additional. Research acquires scoped 1× timing inside its existing
visual windows. It retains timing before a possible L1 media refusal.

These are planning estimates, not measured Windows performance. The immutable
per-attempt budget is 90 s for short cells and 390 s for expiry, horizon and
research, plus a parent containment allowance of 15 s. A budget is not a promise
that a slow machine can complete the cell; timeouts remain visible.

Phase 1 starts with unavailable/zero amount and moonless darkness, then the four
70-second T2 cells (moderate, heavy, provider failure, deliberately continuing
after-expiry mutant). The expiry fixture starts at `2026-11-15T09:14:10Z`, retains
the exact minute source `09:00Z`, and expires 50 s later. The provider-failure
cell extends past the ordinary renewal poll, so an actual failure response must
be observed. An absent request is not the claimed failure experiment.

Then come W/E/N/S × camera azimuth 180/90 plus calm and sign-flip control; the
nine 1.2/5/12 mm/h × 2/5/10 m/s magnitude cells and ordinal-only control;
20 m/s axis and rotation-off control; drizzle/thunder styles; all six regimes
under OS reduce and `motion=full`; twilight/moonlit/moonless/lightning/sky-glow;
both horizon directions through physical and fallback altitude; the live/SIM
positive/zero/null and non-precipitation-null matrix; dry blocks; and 30-second
gust=wind, greater-than-wind and null observations.

Engineering scene blocks are day `2026-11-15T09:00Z`, twilight
`2026-11-15T14:57Z`, moonlit `2026-11-24T19:00Z`, moonless
`2026-11-09T19:00Z`, at 24.47° N / 39.61° E. The driver must verify actual solar
and lunar eligibility in the page, not trust these names. These are advancing
1× fixture Dates; native `performance.now`, rAF and timers measure the evidence.
No Playwright clock mocking is used.

The physical solar crossing estimates are sunrise `03:41:05.280Z` and sunset
`14:30:58.578Z` on 15 November; the fixture timetable's fallback crossings are
`03:18Z`/`14:30Z`. A one-use pre-acquisition fixture-Date anchor puts each crossing
7.5 seconds into a 15-second window. The original performance clock is untouched;
the intervention is recorded. Forced fallback is explicitly labelled. If the
actual two-sided crossing or weather authority is absent, record NOT RUN.
Horizon admission uses only samples inside the original capture interval, with
the required unrounded altitude basis, actual `visualPermissions.rain`, and
finite positive admitted amount and rate throughout those samples. This
moderate/full-motion probe also needs a positive sunlit computed-style-visible
DOM drop count. Below-horizon light suppression and a zero night count remain
legitimate. DOM counts are labelled readouts, not painted pixels; successful
admission stays REVIEW REQUIRED for physical/experiential continuity.

Research has retained/physical/layered presentations × four light blocks ×
calm/windy × six conditions = 144 cells per engine. Four day-windy rates per
presentation have 60-second D1 sequences; the other cells have 15 seconds.
A1 adds 48 layered cells (two rates × dispersion on/off × G=25/100/400 × added
width floor 0/0.6 × stroke rescale 1/7.55). The inadmissible enhancements are
labelled causal mutants, not adopted parameters. A2 adds eight matched cells
(physical/layered × parallel/fanning × exposure 1/60 or 1/15). The prospective
human study uses its five held blocks, separately from this eight-block
engineering coverage. No failed family or cell silently disappears.

## 5. Isolation, timing and media

The loopback origin/proxy is installed before browser launch. Context HTTP and
WebSocket guards exist before the first page. The product is served through
HTTP, never through an 80+ MB DevTools payload. Provider JSON is returned by one
explicit in-page fixture transport; unknown destinations are refused. Browser
attempts are logged, and **zero non-loopback requests allowed** is asserted.
The diagnostic isolation control intentionally attempts a refused foreign URL;
the attempt is retained. No privileged browser page is needed.

Use [original-clock/held-response interfaces](R0040-live-producers.md) for actual
owned-lifecycle observations. A legacy Linux process's original monotonic clock
requires its qualified live witness and namespace; a fresh Windows attempt clock
does not retroactively recover it. A missing namespace/witness refuses. No
clock budget starts again after a timeout.

[Lossless acquisition](R0040-lossless-acquisition.md) records first-generation
FFV1 desktop media, seals it before a crop, and matches every accepted frame ID,
original timestamp and raster to the log. The original marker uses untouched
native rAF even during the labelled product-pose A/B/A microscope. The recorder
stops before its page log is read; marker removal comes last. The independent
reader rejects re-encoding, changed pins, missing/duplicate/reordered IDs,
insufficient cadence and mismatched crops. Synthetic PASS is labelled synthetic.
The current reader requires a one-to-one mapping between original marker/rAF
frames and captured frames, at least 60 per second. A higher-refresh display
captured below its display rate loses required frames. Oversampling a slower
display is authentic media but outside this reader's one-to-one route; repeated
marker IDs produce acquisition refusal, not a product-defect verdict. Equal
nominal display/capture rates do not prove that Windows polling capture meets
the rule. Qualify that on the bounded instrument stage before long acquisition;
if it fails, preserve the result and qualify a display-synchronised backend.

For T2, retain 50 ms authority claims, frame timestamps, the claim frame and the
continuous actual clip. Sampled present/hidden/restored comparisons give raw
pixel differences from the sealed media, require exact A/A′ restoration and
proper expiry sides, and kill the after-expiry continuation. They do **not**
prove every unsampled frame. Finish the whole-clip pixel review, with the actual
frame IDs, before making the complete T2 claim. Reviewer annotations must bind
the original manifest and pixel hashes; never fill `pixels:0` from DOM counts.

## 6. Sealing, viewing and remaining records

Use `research-pack.cjs --seal`/`--verify` with the documented externally pinned
design, protocol, media index and Ed25519 key fingerprint. The private signing
key stays with the owner. Fresh media verification runs before a signature is
accepted; the signature covers identities, dry controls and retained attempt
history, including complete acquisitions still awaiting visual review. It is
custody, not a human, physical or owner verdict. Refer to its interface document
for the exact CLI and adoption/freeze receipt schema.

Then follow the [viewing/device specification](evidence/R0040/round8/viewing-and-device-spec.md),
[new prospective human protocol](evidence/R0040/round8/human-preregistration-proposed.md)
and [private original-pack checklist](evidence/R0040/round8/original-pack-custody.md).
Keep physical and experiential judgments separate. At least five sequential
skeptical judges, at least five independent human participants, the owner and
the real low-end device are distinct requirements unless the owner explicitly
amends the named obligation. Hashes and source tests are not substitutes.

Only after the exact candidate's offline/native/owner requirements are resolved
can the owner's separately commissioned merge, Pages build and served-bytes
readback support the [draft closure records](evidence/R0040/round8/closure-records-proposed.md).
Every pending receipt stays a named placeholder. This runbook is not a closure.

## 6. P2 timing limitations

The follow-on stage applies Chromium CDP 4× to the owned page main thread and
records acknowledgements, paired fixed-work calibration and restoration. It
never multiplies 1× measurements or changes clocks. Firefox/WebKit 4× need a
separately implemented real adapter or an authorized disposition; this prepared
route reports them NOT RUN. A restore/release failure is journaled as FAIL before
cleanup and cannot become a successful or merely absent observation.

The measured callback elapsed sums and rAF intervals are separate quantities.
Neither proves full-frame CPU/GPU/draw/compose cost, the full-frame heaviest cell,
or the owner G-9 budget. Every summary remains REVIEW REQUIRED, P2 unqualified,
G-9 PROPOSED and the real device OUTSTANDING. See the [exact metric, schemas,
selection and remaining obligations](R0040-performance-measurement.md).
