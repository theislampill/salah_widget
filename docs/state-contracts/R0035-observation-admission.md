# R0035 steady-scene observation admission

This small receiving instrument advances preparation for ES35-i-06 and the scene/UI
portions of i-07/i-08. It does not close those rows. It contains no launcher, server,
network access, file access, timer, renderer write, clock override or publication action.
The caller owns acquisition and its independent qualification. Its public functions are
in [r0035-observation.cjs](../../tools/qa/r0035-observation.cjs); exact synthetic examples
and controls are in [r0035-observation.test.cjs](../../tests/r0035-observation.test.cjs).

## API and declared scope

`admitObservation(plan, record)` is a pure, dependency-free validator. It returns
`admitted`, bounded `errors`, per-capture `joins`, `nativeQualified: false` and
`exactScreenshotPublication: "NOT_ESTABLISHED"`. An admitted record means only that
the supplied observations satisfy this declared steady-scene contract. Inputs must be
detached plain JSON data; accessors, cycles, nonfinite numbers and oversized structures
are refused. This is not a sandbox for hostile in-process Proxy objects.

`evaluatePageObservation` is a self-contained function for
`await page.evaluate(evaluatePageObservation)`. It synchronously reads existing
`qaState()`, `realSkyState()`, the producer selected by `.real-sky-composed`, DOM/CSSOM
geometry, media preference and the existing lexical `TIMESCALE`/`FOLLOW_WALL_CLOCK`.
It neither installs a persistent observer nor polls. The existing `qaState()` includes
canvas readbacks and layout; this observer is not free of acquisition overhead.
Exceptions or ambiguous DOM population are retained as faults, never inferred success.

Admission currently covers **one refined, wall-clock, 1× scenario at DPR 1**. Card
and canvas backing are 325×530. The source's one-pixel border gives a 323×528 canvas
CSS rectangle at card origin + (1,1). A 0.1 CSS-pixel comparison allowance admits normal
layout representation, not changed card dimensions. Preview, retained/error states,
hidden/paused pages, settings overlays, accelerated clocks and unsettled fonts do not
qualify for this slice. The observer records them so the caller can retain refusal.

## Plan and record fields

| Object | Required fields |
|---|---|
| Plan | `schema: "salah-r0035-observation-plan/1"`, `captureCount` (1–120), `maxCaptureMs` (>0, ≤30000), `resources`, `scenario` |
| Planned resource | `path` (root-relative), `sha256` (64 lowercase hex), `mime` (bare media type) |
| Scenario | `id`, exact fragment `hash`, `sceneIdentity`, `generation`, `config`, `utcRange`, `sunElRange`, `wx`, `motion`, `gate` |
| Config | Actual `qaState().config` fields `lat`, `lon`, `tz`, **string** `method` (e.g. `"4"`), `units` |
| Weather | Actual `qaState().wx` fields `code`, `cloud`, `temp`, `rh`, `vis`, `wind`; each explicit finite number or `null` |
| Motion | Media-query `reducedMotion`, fragment `motionFull`, `timeScale: 1` |
| Gate | `active`, `reduced-motion` or `no-detectable-star`; reduced without override requires `reduced-motion` |
| Record | `schema: "salah-r0035-observation/1"`, `scenarioId`, `resources`, `captures` |
| Resource observation | `path`, `sourceSha256`, `responseSha256`, HTTP `status`, `contentType` |
| Capture | Consecutive `index` starting at 0, `beforeHostMs`, `startMs`, `endMs`, `afterHostMs`, `png`, `before`, `after` |
| PNG identity | `sha256`, decoded `width: 325`, decoded `height: 530` |
| Before/after | Unmodified result of `evaluatePageObservation`, schema `salah-r0035-page-observation/1` |

The caller must declare the complete source population it intends to bind before
acquisition; this validator does not discover dependencies. At least `/index.html`
(`text/html`) and `/real-sky/native-sky.css` (`text/css`) are required. Every declared
resource must appear exactly once and have HTTP 200, matching MIME and matching source,
response and prospective expected SHA-256. MIME parameters are permitted. Matching
hash strings are not independent proof that those bytes were served or consumed.

The caller therefore hashes the **actual selected response body**, including any
transformation, independently of its prospective manifest. It must not copy the expected
hash into the observed slot, substitute an on-disk hash for transformed bytes, or call a
DOM load event a client-byte digest. It also hashes the PNG bytes and obtains dimensions
with the canonical qualified decoder. This module does not open/decode PNGs or establish
an alpha/colour policy. Bind the plan, observer source, executable/runtime, fixture bodies,
selected product tree and receipts in the external acquisition record.

## Clocks and the displayed-state join

The caller records the four host timestamps from **one monotonic host clock**: before
the first evaluation, immediately before/after screenshot acquisition, and after the
second evaluation. `beforeHostMs ≤ startMs < endMs ≤ afterHostMs` is required; captures
cannot overlap or reverse. `maxCaptureMs` limits the screenshot interval. Guarded caller
deadlines, process supervision and complete teardown remain separate requirements.

Page `atMs` is `performance.now()`; `wallUtcMs` is the page's `Date.now()`. These clock
domains are never subtracted from host timestamps. Page observations must be monotonic,
within the prospective UTC interval, and agree in elapsed wall/performance time within
the existing native lifecycle's 1000 ms discontinuity boundary. This slice requires
`FOLLOW_WALL_CLOCK === true`, so an advancing Date-only fixture is possible without
replacing timers. A complete Playwright fake-clock fixture is not supplied here.

The join reads `status.displayed.identity`, `status.displayed.utcMs` and
`status.presentationDraws`. It never substitutes `status.last` or `realSkyFrame()` for
the displayed record. The inspected 15-element `nativeIdentity` excludes ticking UTC;
its scene/generation/location/motion/configuration must match the declaration, and its
complete encoded identity must stay equal. UTC and draw count may advance naturally.
Recomposition can increment draws without changing numerical UTC. A UTC advance with
no draw, counter rollback, target swap, retained state or numerical age over the native
30000 ms bound is rejected. These rules apply inside and between capture brackets.

The result distinguishes `stable-display-bracket` from
`advancing-steady-scene-bracket`. **Neither is an exact screenshot/publication receipt.**
Before/after observations cannot exclude an unobserved transient or identify the exact
compositor publication captured. The A2 publication API is not implemented or presumed.
Producer activity/reasons are diagnostics; they are not independently bound pixel writes.

## Positive-evidence ceiling and validation

The geometry checks cover the styled card/canvas, one centered 25×25 buckle, six positive
prayer-row rectangles and a nonempty footer inside the card. Ancestor opacity/display/
visibility are included. Font readiness, selected family and web-font class are retained;
they do not prove particular glyphs, readability, lack of visual occlusion or prayer
correctness. Solar elevation is the rounded native diagnostic, and weather is its current
diagnostic record, not proof of accepted physical inputs for every captured pixel.

No outcome proves visible twinkle, faithful cadence/playback, Moon opacity, physical
display behavior, native multi-engine qualification, genuine human perception or owner
approval. Those rows remain governed by [R0035-completion.md](R0035-completion.md).

Focused verification: `node --test tests/r0035-observation.test.cjs`. Controls include
valid ordinary/reduced/override witnesses; advancing/recomposed frames; separate clock
domains; wrong source/response/MIME/geometry; missing samples; malformed displayed
identity; invalid gate reasons; hidden ancestors; and evaluator read-only behavior in a
VM with no browser. Initial missing-feature failures and later source-facing corrections
were observed before their fixes. These are synthetic instrument tests, not product
acquisition. Root owns registry registration and subsequent integrated qualification;
this bounded implementation does not supply a registered-population verdict.

## Independent review repair

The initial 21-case source admitted nonstandard array prototypes and a hole masked by
a numeric-looking nonindex property. Independent review reproduced an inherited getter,
a response-hash bypass through inherited iteration, and a missing prayer-row observation.
Three added controls failed on the original source (21 PASS / 3 FAIL). Arrays now require
the ordinary Array prototype and exactly every own index plus length. All 24 controls
pass, including rejection before inherited code executes. This repairs input admission;
it does not add native or pixel evidence.
